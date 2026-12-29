import Alexa from 'ask-sdk-core';
import { limpiar, normalizar } from './contactos.js';

const LOTE = 3;
const MAX_TEXTO = 400; // al leer mensajes ajenos
const MAX_ENVIO = 500;
const MAX_FALLOS_PIN = 5;
const BLOQUEO_MS = 10 * 60_000;
const ESPERA_ENVIO_MS = 6000; // Alexa corta a los 8 s
const ENVIAR = 'EnviarMensajeIntent';

/** Prepara texto ajeno para SSML: sin enlaces largos ni etiquetas inyectadas. */
export function hablable(texto, max = MAX_TEXTO) {
  let t = String(texto)
    .replace(/https?:\/\/\S+/gi, 'un enlace')
    .replace(/[\u0000-\u001f\u007f]+/g, ' ')
    .trim();
  const letras = [...t];
  if (letras.length > max) t = `${letras.slice(0, max).join('')}... y sigue`;
  return Alexa.escapeXmlCharacters(t);
}

const mayuscula = (t) => t.charAt(0).toUpperCase() + t.slice(1);
const unir = (a, b) => `${a}${/[.!?…]$/.test(a) ? '' : '.'} ${mayuscula(b)}`;
const cabe = (t) => [...t].length <= MAX_ENVIO;

const plural = (n) => (n === 1 ? 'un mensaje nuevo' : `${n} mensajes nuevos`);

const TEXTOS = {
  desconocido: (quien) => `No tengo a ${quien} en tus contactos autorizados.`,
  sinPermiso: 'Esa persona no está en tus contactos autorizados, así que no puedo responderle.',
  desconectado: 'Ojo: WhatsApp está desconectado.',
};

/**
 * `contactos` = { buscar(dicho), porTelefono(chat) }: a quién se puede escribir.
 * Opcional: `buscarAgenda(dicho)` da contactos del teléfono con `nuevo: true`; a
 * esos no se les envía, `whatsapp.preparar` deja el mensaje listo para tocar enviar.
 * `apodos` = { resolver(dicho), guardar(apodo, nombre) }: "mi mamá" -> "Gaby".
 * `candado` cuenta los PIN fallidos entre sesiones: reabrir la skill no da más
 * intentos. Quien llama puede guardarlo para que sobreviva reinicios.
 * `nombres()` devuelve nombres para que Alexa los reconozca mejor.
 */
export function crearSkill({
  skillId,
  pin,
  contactos,
  bandeja,
  whatsapp,
  ahora = Date.now,
  candado = { fallos: 0, bloqueadoHasta: 0 },
  textos = TEXTOS,
  nombres = null,
  apodos = null,
}) {

  const sesion = (h) => h.attributesManager.getSessionAttributes();
  const nombreIntent = (h) =>
    Alexa.getRequestType(h.requestEnvelope) === 'IntentRequest'
      ? Alexa.getIntentName(h.requestEnvelope)
      : null;
  const slot = (h, nombre) => {
    const v = h.requestEnvelope.request.intent.slots?.[nombre]?.value;
    return v && v !== '?' ? v : null;
  };
  const preguntar = (h, texto, repregunta = '¿Qué quieres hacer?') =>
    h.responseBuilder.speak(texto).reprompt(repregunta).getResponse();
  const despedir = (h, texto) =>
    h.responseBuilder.speak(texto).withShouldEndSession(true).getResponse();

  /** Pide un dato de EnviarMensajeIntent, aunque vengamos de otro intent. */
  function pedirDato(h, dato, texto, { contacto = null, mensaje = null } = {}) {
    return h.responseBuilder
      .speak(texto)
      .reprompt(texto)
      .addElicitSlotDirective(dato, {
        name: ENVIAR,
        confirmationStatus: 'NONE',
        slots: {
          contacto: {
            name: 'contacto',
            confirmationStatus: 'NONE',
            ...(contacto && { value: contacto }),
          },
          mensaje: {
            name: 'mensaje',
            confirmationStatus: 'NONE',
            ...(mensaje && { value: mensaje }),
          },
        },
      })
      .getResponse();
  }

  async function resolverContacto(h, pedido) {
    const dicho = apodos?.resolver(pedido) ?? pedido;
    let hallados = contactos.buscar(dicho);
    const esExacto = (c) => normalizar(c.nombre) === normalizar(dicho);
    if (contactos.buscarAgenda && !hallados.some(esExacto)) {
      const agenda = await contactos.buscarAgenda(dicho);
      const ya = new Set(hallados.map((c) => normalizar(c.nombre)));
      const exactos = agenda.filter(esExacto);
      hallados = exactos.length
        ? exactos
        : [...hallados, ...agenda.filter((c) => !ya.has(normalizar(c.nombre)))];
    }
    if (hallados.length > 1) {
      // Dos chats con el mismo nombre: gana el que se acaba de leer.
      const reciente = contactos.porTelefono(sesion(h).ultimoChat ?? '');
      if (hallados.includes(reciente) && normalizar(reciente.nombre) === normalizar(dicho)) {
        hallados = [reciente];
      }
    }
    if (hallados.length === 1) return { contacto: hallados[0] };
    if (!hallados.length) {
      return { falta: true, error: `${textos.desconocido(hablable(dicho))} ¿Con qué nombre está guardado?` };
    }
    const nombres = hallados.slice(0, 4).map((c) => hablable(c.nombre)).join(', o ');
    return { error: `Tengo varios: ${nombres}. ¿Cuál?` };
  }

  // --- Acciones -----------------------------------------------------------

  function inicio(h) {
    const n = bandeja.listar().length;
    const aviso = whatsapp.conectado ? '' : `${textos.desconectado} `;
    if (!n) {
      return preguntar(h, `${aviso}No tienes mensajes nuevos. Puedes decir: dile a, el nombre, que, y tu mensaje.`);
    }
    // Se pregunta en vez de sugerir "lee mis mensajes": con "Alexa" delante, esa
    // frase la atiende la mensajería propia de Amazon y no esta skill.
    sesion(h).espera = { tipo: 'seguir', chat: null };
    return preguntar(h, `${aviso}Tienes ${plural(n)}. ¿${n === 1 ? 'Te lo leo' : 'Te los leo'}?`, '¿Te leo los mensajes?');
  }

  function leer(h, { dicho = null, chat = null } = {}) {
    const s = sesion(h);
    if (dicho) {
      // Busca entre los pendientes: quien escribe puede no estar en contactos.json.
      const real = apodos?.resolver(dicho) ?? dicho;
      const hallados = contactos.buscar(real);
      const q = limpiar(real);
      chat = bandeja.listar().find(
        (m) =>
          hallados.includes(contactos.porTelefono(m.chat)) ||
          ` ${normalizar(m.nombre)} `.includes(` ${q} `),
      )?.chat;
      if (!chat) return preguntar(h, `No tienes mensajes nuevos de ${hablable(dicho)}.`);
    }
    const lote = bandeja.tomar(LOTE, chat);
    if (!lote.length) return preguntar(h, 'No tienes mensajes nuevos.');

    let anterior = null;
    const partes = lote.map((m) => {
      const quien = m.nombre === anterior ? 'También' : `${hablable(m.nombre)} dice`;
      anterior = m.nombre;
      return `${quien}: ${hablable(m.texto)}.`;
    });
    const texto = partes.join(' <break time="500ms"/> ');
    const ultimo = lote.at(-1);
    s.ultimoChat = ultimo.grupo ? null : ultimo.chat;
    s.lectura = texto;

    const quedan = bandeja.listar(chat).length;
    if (quedan) {
      s.espera = { tipo: 'seguir', chat };
      return preguntar(h, `${texto} Quedan ${quedan}. ¿Sigo?`, '¿Sigo leyendo?');
    }
    return preguntar(h, `${texto} Eso es todo. Puedes decir: responde.`, 'Di responde, o salir.');
  }

  async function redactar(h, { dicho = null, mensaje = null } = {}) {
    const { previo } = sesion(h);
    delete sesion(h).previo;
    // Lo ya dictado se conserva mientras se aclara a quién va.
    if (!dicho) return pedirDato(h, 'contacto', '¿A quién se lo envío?', { mensaje });
    const { contacto, error, falta } = await resolverContacto(h, dicho);
    if (falta) sesion(h).apodo = limpiar(dicho);
    if (error) return pedirDato(h, 'contacto', error, { mensaje });
    const nombre = hablable(contacto.nombre);
    sesion(h).destino = contacto.nombre;
    if (!mensaje) {
      return pedirDato(h, 'mensaje', `¿Qué le digo a ${nombre}?`, { contacto: contacto.nombre });
    }

    const { telefono, nuevo = false } = contacto;
    const espera = { tipo: 'enviar', telefono, texto: mayuscula(mensaje), ...(nuevo && { nuevo: contacto.nombre }) };
    if (previo?.destino === contacto.nombre) {
      return agregar(h, { mensaje, espera: { ...espera, texto: previo.texto } });
    }
    if (!cabe(mensaje)) {
      return pedirDato(h, 'mensaje', `Es muy largo: caben ${MAX_ENVIO} letras. Díctalo más corto.`, {
        contacto: contacto.nombre,
      });
    }
    return confirmar(h, espera, `Para ${nombre}: ${hablable(espera.texto, MAX_ENVIO)}.`);
  }

  function confirmar(h, espera, texto) {
    sesion(h).espera = espera;
    const pregunta = espera.nuevo ? '¿Lo dejo listo en tu teléfono?' : '¿Lo envío?';
    return preguntar(h, `${texto} ${pregunta}`, `${pregunta} Di sí, no, agrega, o cámbialo.`);
  }

  /** "Agrega...": Alexa corta en cada pausa, así que lo largo se dicta por partes. */
  function agregar(h, { mensaje = null, espera = null } = {}) {
    const s = sesion(h);
    if (espera?.tipo !== 'enviar') return preguntar(h, 'No hay ningún mensaje al que agregarle.');
    if (!mensaje) {
      s.previo = { destino: s.destino, texto: espera.texto };
      return pedirDato(h, 'mensaje', '¿Qué le agrego?', { contacto: s.destino });
    }
    const texto = unir(espera.texto, mensaje);
    if (!cabe(texto)) {
      return confirmar(h, espera, `Ya no cabe: el límite son ${MAX_ENVIO} letras. Se queda sin lo último.`);
    }
    return confirmar(h, { ...espera, texto }, `Agregué: ${hablable(mensaje, MAX_ENVIO)}.`);
  }

  /** "Recuerda que mi mamá es Gaby", en cualquier orden. */
  async function apodar(h, { contacto: a, apodo: b }) {
    if (!apodos || !a || !b) {
      return preguntar(h, 'Di, por ejemplo: recuerda que mi mamá es Gaby, con el nombre que tienes guardado.');
    }
    for (const [quien, apodo] of [[a, b], [b, a]]) {
      const { contacto, falta, error } = await resolverContacto(h, quien);
      if (contacto) return guardarApodo(h, { apodo: limpiar(apodo), nombre: contacto.nombre });
      if (!falta) return preguntar(h, error);
    }
    return preguntar(h, `${textos.desconocido(hablable(a))} Dilo como está guardado en tu teléfono.`);
  }

  function guardarApodo(h, { apodo, nombre }) {
    apodos.guardar(apodo, nombre);
    return preguntar(h, `Listo. Cuando digas ${hablable(apodo)}, será ${hablable(nombre)}. ¿Algo más?`);
  }

  /** "Cámbialo": vuelve a dictar para la misma persona. */
  function corregir(h) {
    const { destino } = sesion(h);
    if (!destino) return preguntar(h, 'No hay ningún mensaje que cambiar.');
    return pedirDato(h, 'mensaje', `Dime el mensaje para ${hablable(destino)}.`, { contacto: destino });
  }

  function responder(h, { mensaje = null } = {}) {
    const { ultimoChat } = sesion(h);
    if (!ultimoChat) {
      return preguntar(h, 'No sé a quién responder. Di: dile a, el nombre, que, y tu mensaje.');
    }
    const contacto = contactos.porTelefono(ultimoChat);
    if (!contacto) {
      return preguntar(h, textos.sinPermiso);
    }
    return redactar(h, { dicho: contacto.nombre, mensaje });
  }

  async function enviar(h, { telefono, texto, nuevo }) {
    const contacto = nuevo ? { telefono, nombre: nuevo } : contactos.porTelefono(telefono);
    if (!contacto) return preguntar(h, 'Ese contacto ya no está autorizado.');
    let reloj;
    const limite = new Promise((resolve) => {
      reloj = setTimeout(resolve, ESPERA_ENVIO_MS, 'lento');
    });
    const envio = (nuevo ? whatsapp.preparar(contacto, texto) : whatsapp.enviar(contacto, texto)).then(
      () => 'ok',
      (e) => {
        console.error('Falló el envío:', e.message);
        return 'error';
      },
    );
    const resultado = await Promise.race([envio, limite]);
    clearTimeout(reloj);
    const nombre = hablable(contacto.nombre);
    if (resultado === 'ok') {
      const s = sesion(h);
      const { apodo } = s;
      delete s.destino;
      delete s.apodo;
      const hecho = nuevo
        ? `Listo. Toca el aviso en tu teléfono y envíalo a ${nombre}.`
        : `Enviado a ${nombre}.`;
      // Primero lo pidió con otro nombre que no encontré: ofrece aprenderlo.
      if (!apodos || !apodo) return preguntar(h, `${hecho} ¿Algo más?`);
      s.espera = { tipo: 'apodo', apodo, nombre: contacto.nombre };
      return preguntar(h, `${hecho} ¿Quieres que ${hablable(apodo)} sea ${nombre} la próxima vez?`);
    }
    if (resultado === 'lento') {
      return preguntar(
        h,
        `WhatsApp está tardando y no sé si salió. Revisa el chat de ${nombre} antes de repetirlo.`,
      );
    }
    return preguntar(h, `No pude enviar el mensaje a ${nombre}. ¿Algo más?`);
  }

  const acciones = { inicio, leer, redactar, responder, corregir, agregar, apodar };

  // --- PIN ----------------------------------------------------------------

  const manejaPin = {
    canHandle: (h) =>
      Boolean(pin) &&
      !sesion(h).autorizado &&
      Alexa.getRequestType(h.requestEnvelope) !== 'SessionEndedRequest' &&
      !['AMAZON.StopIntent', 'AMAZON.CancelIntent', 'AMAZON.NavigateHomeIntent'].includes(
        nombreIntent(h),
      ),
    handle(h) {
      const s = sesion(h);
      if (ahora() < candado.bloqueadoHasta) {
        return despedir(h, 'Demasiados intentos fallidos. Prueba más tarde.');
      }
      if (nombreIntent(h) !== 'PinIntent') {
        const pedida = accionDe(h);
        if (pedida || !s.pendiente) s.pendiente = pedida ?? { accion: 'inicio' };
        return preguntar(h, 'Dime tu PIN de cuatro dígitos.', '¿Cuál es tu PIN?');
      }
      if (slot(h, 'pin') !== pin) {
        candado.fallos += 1;
        if (candado.fallos >= MAX_FALLOS_PIN) {
          candado.fallos = 0;
          candado.bloqueadoHasta = ahora() + BLOQUEO_MS;
          return despedir(h, 'Demasiados intentos fallidos. Prueba más tarde.');
        }
        return preguntar(h, 'Ese PIN no es correcto. Inténtalo otra vez.', '¿Cuál es tu PIN?');
      }
      candado.fallos = 0;
      s.autorizado = true;
      const { accion, datos } = s.pendiente ?? { accion: 'inicio' };
      delete s.pendiente;
      return acciones[accion](h, datos);
    },
  };

  /** Traduce la petición a { accion, datos }, o null si no es una acción. */
  function accionDe(h) {
    if (Alexa.getRequestType(h.requestEnvelope) === 'LaunchRequest') return { accion: 'inicio' };
    switch (nombreIntent(h)) {
      case 'LeerMensajesIntent':
        return { accion: 'leer' };
      case 'LeerDeContactoIntent':
        return { accion: 'leer', datos: { dicho: slot(h, 'contacto') } };
      case ENVIAR:
        return {
          accion: 'redactar',
          datos: { dicho: slot(h, 'contacto'), mensaje: slot(h, 'mensaje') },
        };
      case 'DecirleIntent':
        return {
          accion: 'redactar',
          datos: { dicho: slot(h, 'contacto'), mensaje: slot(h, 'recado') },
        };
      case 'ResponderIntent': {
        const mensaje = slot(h, 'mensaje');
        const s = sesion(h);
        // "No, dile que..." antes de confirmar corrige ese mensaje, no otro chat.
        if (mensaje && s.espera?.tipo === 'enviar') {
          return { accion: 'redactar', datos: { dicho: s.destino, mensaje } };
        }
        return { accion: 'responder', datos: { mensaje } };
      }
      case 'AgregarMensajeIntent':
        return {
          accion: 'agregar',
          datos: { mensaje: slot(h, 'mensaje'), espera: sesion(h).espera ?? null },
        };
      case 'ApodoIntent':
        return { accion: 'apodar', datos: { contacto: slot(h, 'contacto'), apodo: slot(h, 'apodo') } };
      case 'CambiarMensajeIntent':
        return { accion: 'corregir' };
      default:
        return null;
    }
  }

  // --- Handlers -----------------------------------------------------------

  const manejaAcciones = {
    canHandle: (h) => accionDe(h) !== null,
    handle(h) {
      const { accion, datos } = accionDe(h);
      delete sesion(h).espera; // cambiar de tema cancela una confirmación pendiente
      return acciones[accion](h, datos);
    },
  };

  const manejaSiNo = {
    canHandle: (h) => ['AMAZON.YesIntent', 'AMAZON.NoIntent'].includes(nombreIntent(h)),
    handle(h) {
      const s = sesion(h);
      const { espera } = s;
      delete s.espera; // se consume antes de actuar: un "sí" nunca envía dos veces
      const si = nombreIntent(h) === 'AMAZON.YesIntent';
      if (!espera) {
        return si
          ? preguntar(h, 'Puedes decir: qué mensajes tengo, o envía un mensaje.')
          : despedir(h, 'Hasta luego.');
      }
      if (espera.tipo === 'enviar') {
        return si ? enviar(h, espera) : preguntar(h, 'De acuerdo, no lo envié. Di cámbialo para dictarlo otra vez, o salir.');
      }
      if (espera.tipo === 'apodo' && si) return guardarApodo(h, espera);
      return si ? leer(h, { chat: espera.chat }) : preguntar(h, 'De acuerdo. ¿Algo más?');
    },
  };

  const manejaRepetir = {
    canHandle: (h) => nombreIntent(h) === 'AMAZON.RepeatIntent',
    handle: (h) => preguntar(h, sesion(h).lectura ?? 'No hay nada que repetir.'),
  };

  const manejaSalir = {
    canHandle: (h) =>
      ['AMAZON.StopIntent', 'AMAZON.CancelIntent', 'AMAZON.NavigateHomeIntent'].includes(
        nombreIntent(h),
      ),
    handle: (h) => despedir(h, 'Hasta luego.'),
  };

  const manejaFinSesion = {
    canHandle: (h) => Alexa.getRequestType(h.requestEnvelope) === 'SessionEndedRequest',
    handle: (h) => h.responseBuilder.getResponse(),
  };

  // Ayuda, Fallback, PIN repetido y cualquier otra cosa.
  const manejaResto = {
    canHandle: () => true,
    handle: (h) => {
      const texto =
        sesion(h).espera?.tipo === 'enviar'
          ? 'No te entendí. Di sí para enviarlo, no, agrega, o cámbialo.'
          : 'Puedes decir: qué mensajes tengo, dile a Ana que ya voy, o responde.';
      return preguntar(h, texto);
    },
  };

  return Alexa.SkillBuilders.custom()
    .withSkillId(skillId)
    .addRequestHandlers(
      manejaPin,
      manejaAcciones,
      manejaSiNo,
      manejaRepetir,
      manejaSalir,
      manejaFinSesion,
      manejaResto,
    )
    .addResponseInterceptors({
      // Enseña a Alexa los nombres actuales, una vez por sesión y ya con PIN.
      process(h, respuesta) {
        const s = sesion(h);
        if (!nombres || !respuesta || respuesta.shouldEndSession) return;
        if (respuesta.directives?.length || s.nombresEnviados || (pin && !s.autorizado)) return;
        const valores = [...new Set(nombres().map(normalizar))].filter(Boolean).slice(0, 100);
        if (!valores.length) return;
        s.nombresEnviados = true;
        respuesta.directives = [
          {
            type: 'Dialog.UpdateDynamicEntities',
            updateBehavior: 'REPLACE',
            types: [{ name: 'CONTACTO', values: valores.map((value) => ({ name: { value } })) }],
          },
        ];
      },
    })
    .addErrorHandlers({
      canHandle: () => true,
      handle(h, error) {
        console.error('Error en la skill:', error);
        return preguntar(h, 'Algo falló. Inténtalo otra vez.');
      },
    })
    .create();
}
