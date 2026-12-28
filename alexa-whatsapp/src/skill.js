import Alexa from 'ask-sdk-core';
import { normalizar } from './contactos.js';

const LOTE = 3;
const MAX_TEXTO = 400;
const MAX_FALLOS_PIN = 5;
const BLOQUEO_MS = 10 * 60_000;
const ESPERA_ENVIO_MS = 6000; // Alexa corta a los 8 s
const ENVIAR = 'EnviarMensajeIntent';

/** Prepara texto ajeno para SSML: sin enlaces largos ni etiquetas inyectadas. */
export function hablable(texto) {
  let t = String(texto)
    .replace(/https?:\/\/\S+/gi, 'un enlace')
    .replace(/[\u0000-\u001f\u007f]+/g, ' ')
    .trim();
  const letras = [...t];
  if (letras.length > MAX_TEXTO) t = `${letras.slice(0, MAX_TEXTO).join('')}... y sigue`;
  return Alexa.escapeXmlCharacters(t);
}

const plural = (n) => (n === 1 ? 'un mensaje nuevo' : `${n} mensajes nuevos`);

const TEXTOS = {
  desconocido: (quien) => `No tengo a ${quien} en tus contactos autorizados.`,
  sinPermiso: 'Esa persona no está en tus contactos autorizados, así que no puedo responderle.',
  desconectado: 'Ojo: WhatsApp está desconectado.',
};

/**
 * `contactos` = { buscar(dicho), porTelefono(chat) }: a quién se puede escribir.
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
  function pedirDato(h, dato, texto, contacto = null) {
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
          mensaje: { name: 'mensaje', confirmationStatus: 'NONE' },
        },
      })
      .getResponse();
  }

  function resolverContacto(h, dicho) {
    let hallados = contactos.buscar(dicho);
    if (hallados.length > 1) {
      // Dos chats con el mismo nombre: gana el que se acaba de leer.
      const reciente = contactos.porTelefono(sesion(h).ultimoChat ?? '');
      if (hallados.includes(reciente) && normalizar(reciente.nombre) === normalizar(dicho)) {
        hallados = [reciente];
      }
    }
    if (hallados.length === 1) return { contacto: hallados[0] };
    if (!hallados.length) {
      return { error: `${textos.desconocido(hablable(dicho))} ¿A quién?` };
    }
    const nombres = hallados.slice(0, 4).map((c) => hablable(c.nombre)).join(', o ');
    return { error: `Tengo varios: ${nombres}. ¿Cuál?` };
  }

  // --- Acciones -----------------------------------------------------------

  function inicio(h) {
    const n = bandeja.listar().length;
    const aviso = whatsapp.conectado ? '' : `${textos.desconectado} `;
    if (!n) {
      return preguntar(h, `${aviso}No tienes mensajes nuevos. Puedes decir: envía un mensaje.`);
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
      const hallados = contactos.buscar(dicho);
      const q = normalizar(dicho);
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

  function redactar(h, { dicho = null, mensaje = null } = {}) {
    if (!dicho) return pedirDato(h, 'contacto', '¿A quién se lo envío?');
    const { contacto, error } = resolverContacto(h, dicho);
    if (error) return pedirDato(h, 'contacto', error);
    const nombre = hablable(contacto.nombre);
    if (!mensaje) return pedirDato(h, 'mensaje', `¿Qué le digo a ${nombre}?`, contacto.nombre);

    const texto = mensaje.charAt(0).toUpperCase() + mensaje.slice(1);
    sesion(h).espera = { tipo: 'enviar', telefono: contacto.telefono, texto };
    return preguntar(h, `Para ${nombre}: ${hablable(texto)}. ¿Lo envío?`, '¿Lo envío? Di sí o no.');
  }

  function responder(h) {
    const { ultimoChat } = sesion(h);
    if (!ultimoChat) {
      return preguntar(h, 'No sé a quién responder. Di: envía un mensaje a, y el nombre.');
    }
    const contacto = contactos.porTelefono(ultimoChat);
    if (!contacto) {
      return preguntar(h, textos.sinPermiso);
    }
    return redactar(h, { dicho: contacto.nombre });
  }

  async function enviar(h, { telefono, texto }) {
    const contacto = contactos.porTelefono(telefono);
    if (!contacto) return preguntar(h, 'Ese contacto ya no está autorizado.');
    let reloj;
    const limite = new Promise((resolve) => {
      reloj = setTimeout(resolve, ESPERA_ENVIO_MS, 'lento');
    });
    const envio = whatsapp.enviar(contacto, texto).then(
      () => 'ok',
      (e) => {
        console.error('Falló el envío:', e.message);
        return 'error';
      },
    );
    const resultado = await Promise.race([envio, limite]);
    clearTimeout(reloj);
    const nombre = hablable(contacto.nombre);
    if (resultado === 'ok') return preguntar(h, `Enviado a ${nombre}. ¿Algo más?`);
    if (resultado === 'lento') {
      return preguntar(
        h,
        `WhatsApp está tardando y no sé si salió. Revisa el chat de ${nombre} antes de repetirlo.`,
      );
    }
    return preguntar(h, `No pude enviar el mensaje a ${nombre}. ¿Algo más?`);
  }

  const acciones = { inicio, leer, redactar, responder };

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
      case 'ResponderIntent':
        return { accion: 'responder' };
      default:
        return null;
    }
  }

  // --- Handlers -----------------------------------------------------------

  const manejaAcciones = {
    canHandle: (h) => accionDe(h) !== null,
    handle(h) {
      delete sesion(h).espera; // cambiar de tema cancela una confirmación pendiente
      const { accion, datos } = accionDe(h);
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
        return si ? enviar(h, espera) : preguntar(h, 'De acuerdo, no lo envié. ¿Algo más?');
      }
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
          ? 'No te entendí. ¿Envío el mensaje? Di sí o no.'
          : 'Puedes decir: qué mensajes tengo, mensajes de Ana, envía un mensaje a Ana, o responde.';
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
