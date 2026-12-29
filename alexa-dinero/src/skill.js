import Alexa from 'ask-sdk-core';
import { CONSEJOS } from './consejos.js';
import { diaDicho, diaLocal, mesesHasta, periodo, sumarDias, sumarMeses } from './fechas.js';
import {
  aniosParaLibertad, EMERGENCIA, GASTO_MAX, MESES_EMERGENCIA, nombreMeta, patrimonioLibre, RETIRO, RETIRO_MIN,
} from './plan.js';
import { categoriaDe, categoriaNombrada, dinero, hablable, normalizar, raiz } from './texto.js';

const MAX_CENTAVOS = 100_000_000_00;
const GASTO = 'GastoIntent';
const INGRESO = 'IngresoIntent';
const SALIR = ['AMAZON.StopIntent', 'AMAZON.CancelIntent', 'AMAZON.NavigateHomeIntent'];
const AYUDA =
  'Puedes decir: gasté 200 en gasolina, me pagaron 5000, cuánto gasté esta semana, cuánto dinero tengo, en qué paso voy, o dame un consejo.';

export function crearSkill({ skillId, libro, zona, ahora = Date.now }) {
  const hoy = () => diaLocal(ahora(), zona);
  const sesion = (h) => h.attributesManager.getSessionAttributes();
  const tipo = (h) => Alexa.getRequestType(h.requestEnvelope);
  const intent = (h) => (tipo(h) === 'IntentRequest' ? Alexa.getIntentName(h.requestEnvelope) : null);
  const slot = (h, nombre) => {
    const v = h.requestEnvelope.request.intent.slots?.[nombre]?.value;
    return v && v !== '?' ? v : null;
  };

  const preguntar = (h, texto, repregunta = '¿Qué más anoto?') =>
    h.responseBuilder.speak(texto).reprompt(repregunta).withShouldEndSession(false).getResponse();
  const despedir = (h, texto) => h.responseBuilder.speak(texto).withShouldEndSession(true).getResponse();

  /** Si lo pidió de corrido ("dile a mi dinero que..."), contesta y termina. */
  const contestar = (h, texto) =>
    h.requestEnvelope.session?.new ? despedir(h, texto) : preguntar(h, `${texto} ¿Algo más?`);

  function monto(h) {
    const pesos = slot(h, 'monto');
    const extra = slot(h, 'centavos') ?? '0';
    if (!/^\d+(\.\d{1,2})?$/.test(pesos ?? '') || !/^\d{1,2}$/.test(extra)) return null;
    const total = Math.round(Number(pesos) * 100) + Number(extra);
    return total > 0 && total <= MAX_CENTAVOS ? total : null;
  }

  /** Pregunta un dato que faltó, conservando lo que ya se dijo. */
  function pedirDato(h, dato, texto) {
    const { name, slots } = h.requestEnvelope.request.intent;
    const conservar = Object.fromEntries(
      Object.entries(slots ?? {}).map(([k, s]) => [
        k,
        { name: k, confirmationStatus: 'NONE', ...(k !== dato && slot(h, k) && { value: s.value }) },
      ]),
    );
    return h.responseBuilder
      .speak(texto)
      .reprompt(texto)
      .addElicitSlotDirective(dato, { name, confirmationStatus: 'NONE', slots: conservar })
      .withShouldEndSession(false)
      .getResponse();
  }

  const nombrar = (m) => {
    if (m.tipo === 'ajuste') return `un ajuste de saldo de ${dinero(m.centavos)}`;
    if (m.tipo === 'ahorro') return `${dinero(m.centavos)} ${m.centavos < 0 ? 'que sacaste de' : 'apartados para'} ${hablable(m.concepto)}`;
    return `${dinero(m.centavos)} ${m.tipo === 'gasto' ? 'de gasto en' : 'de ingreso por'} ${hablable(m.concepto)}`;
  };
  const cuando = (dia) => (dia === hoy() ? '' : dia === diaDicho('ayer', hoy()) ? ' de ayer' : ' de otro día');
  const saldoHablado = () => {
    const s = libro.saldo();
    return s < 0 ? `vas abajo por ${dinero(s)}` : `tienes ${dinero(s)}`;
  };
  const mes = () => periodo('este mes', hoy());
  /** Entero hacia arriba; 0 si no hay con qué comparar. */
  const porciento = (parte, total) => (total > 0 ? Math.ceil((parte * 100) / total) : 0);

  /** Lo que cuesta vivir un mes: lo que dijo, o el promedio de sus últimos meses completos. */
  function costoDeVida() {
    const dicho = libro.ajuste('costo');
    if (dicho) return dicho;
    const inicio = libro.primerDia();
    const totales = [];
    let p = periodo('el mes pasado', hoy());
    while (inicio && p.desde >= inicio && totales.length < 3) {
      totales.push(libro.total('gasto', p));
      p = periodo('el mes pasado', p.desde);
    }
    return totales.length ? Math.round(totales.reduce((a, b) => a + b) / totales.length) : 0;
  }
  const pedirCosto = (h) =>
    preguntar(h, 'Me falta saber cuánto te cuesta vivir un mes. Dime, por ejemplo: mi costo de vida es 10000 pesos.', '¿Cuánto te cuesta vivir un mes?');

  // --- Acciones -------------------------------------------------------------

  function inicio(h) {
    if (!libro.ultimos().length) {
      return preguntar(
        h,
        'Hola. Aquí llevamos tu dinero. Para empezar, dime cuánto tienes ahorita. Por ejemplo: tengo 3000 pesos.',
        'Di, por ejemplo: tengo 3000 pesos.',
      );
    }
    const gastado = libro.total('gasto', periodo('hoy', hoy()));
    const llevas = gastado ? `Hoy llevas ${dinero(gastado)} de gasto.` : 'Hoy no has anotado gastos.';
    return preguntar(h, `${llevas} ¿Qué anoto?`, AYUDA);
  }

  function anotar(h, clase) {
    const centavos = monto(h);
    const esGasto = clase === 'gasto';
    if (!centavos) return pedirDato(h, 'monto', esGasto ? '¿Cuánto gastaste?' : '¿Cuánto recibiste?');
    let concepto = slot(h, 'concepto');
    if (!concepto) return pedirDato(h, 'concepto', esGasto ? '¿En qué lo gastaste?' : '¿De qué fue?');

    // Alexa a veces mete el día dentro del concepto: "gasolina ayer".
    const pegado = / (hoy|ayer|antier|anteayer)$/i.exec(concepto);
    if (pegado) concepto = concepto.slice(0, pegado.index);
    const dia = diaDicho(slot(h, 'dia') ?? pegado?.[1], hoy());
    libro.anotar({
      tipo: clase, centavos, concepto, dia, categoria: esGasto ? categoriaDe(concepto) : 'Ingreso',
    });
    const que = `${dinero(centavos)} ${esGasto ? 'en' : 'por'} ${hablable(concepto)}${cuando(dia)}`;
    if (!esGasto) {
      return contestar(h, `Anoté que entraron ${que}.${libro.tieneSaldoInicial() ? ` Ahora ${saldoHablado()}.` : ''}`);
    }
    const gastado = libro.total('gasto', mes());
    const p = porciento(gastado, libro.total('ingreso', mes()));
    const ojo = p > GASTO_MAX ? ` Ojo: ya es el ${p} por ciento de lo que te entró.` : '';
    return contestar(h, `Anoté ${que}. Este mes llevas ${dinero(gastado)}.${ojo}`);
  }

  function saldo(h) {
    if (!libro.tieneSaldoInicial()) {
      return preguntar(h, 'Todavía no sé con cuánto empezaste. Dime, por ejemplo: tengo 3000 pesos.', '¿Cuánto tienes ahorita?');
    }
    const s = saldoHablado();
    const aparte = Object.values(libro.apartado()).reduce((a, b) => a + b, 0);
    return contestar(h, `${s[0].toUpperCase()}${s.slice(1)}${aparte > 0 ? `, y aparte ${dinero(aparte)} guardados` : ''}.`);
  }

  function fijarSaldo(h) {
    // Aquí sí vale cero: "tengo cero pesos".
    const centavos = monto(h) ?? (slot(h, 'monto') === '0' ? 0 : null);
    if (centavos === null) return pedirDato(h, 'monto', '¿Cuánto dinero tienes ahorita?');
    libro.anotar({ tipo: 'ajuste', centavos: centavos - libro.saldo(), concepto: 'ajuste de saldo', dia: hoy() });
    return contestar(h, `Listo, ${saldoHablado()}. De aquí voy sumando y restando.`);
  }

  /** null si dijo un periodo que no se reconoce: mejor preguntar que dar otra cifra. */
  function periodoPedido(h) {
    const dicho = slot(h, 'periodo');
    return dicho ? periodo(dicho, hoy()) : mes();
  }
  const sinPeriodo = (h) =>
    preguntar(h, 'No entendí de qué fechas. Di hoy, ayer, esta semana, este mes, el mes pasado o este año.', '¿De qué fechas?');

  function cuantoGaste(h) {
    const p = periodoPedido(h);
    if (!p) return sinPeriodo(h);
    const dicho = slot(h, 'concepto');
    const categoria = dicho && categoriaNombrada(dicho);
    const total = libro.total('gasto', p, categoria ? { categoria } : { concepto: dicho && normalizar(dicho) });
    const en = dicho ? ` en ${hablable(dicho)}` : '';
    return contestar(h, total ? `Gastaste ${dinero(total)}${en} ${p.nombre}.` : `No tengo gastos anotados${en} ${p.nombre}.`);
  }

  function cuantoGane(h) {
    const p = periodoPedido(h);
    if (!p) return sinPeriodo(h);
    const total = libro.total('ingreso', p);
    return contestar(h, total ? `Te entraron ${dinero(total)} ${p.nombre}.` : `No tengo ingresos anotados ${p.nombre}.`);
  }

  function resumen(h) {
    const p = periodoPedido(h);
    if (!p) return sinPeriodo(h);
    const entro = libro.total('ingreso', p);
    const gasto = libro.total('gasto', p);
    if (!entro && !gasto) return contestar(h, `No hay nada anotado ${p.nombre}.`);
    const neto = entro - gasto;
    const balance = neto >= 0 ? `quedaron ${dinero(neto)} a favor` : `gastaste ${dinero(neto)} más de lo que entró`;
    const top = libro.porCategoria(p).slice(0, 3).map((c) => `${c.categoria}, ${dinero(c.total)}`);
    const nombre = p.nombre[0].toUpperCase() + p.nombre.slice(1);
    return contestar(
      h,
      `${nombre}: entraron ${dinero(entro)}, gastaste ${dinero(gasto)}, y ${balance}.` +
        (top.length ? ` En lo que más gastaste: ${top.join('; ')}.` : ''),
    );
  }

  function ultimos(h) {
    const lista = libro.ultimos(3);
    if (!lista.length) return contestar(h, 'Todavía no hay nada anotado.');
    return contestar(h, `Lo último: ${lista.map((m) => nombrar(m) + cuando(m.dia)).join('; ')}.`);
  }

  function borrar(h) {
    const [m] = libro.ultimos();
    if (!m) return contestar(h, 'No hay nada que borrar.');
    sesion(h).borrar = m.id;
    return preguntar(h, `Lo último es ${nombrar(m)}${cuando(m.dia)}. ¿Lo borro?`, '¿Lo borro?');
  }

  function corregir(h) {
    const [m] = libro.ultimos();
    if (!m) return contestar(h, 'No hay nada que corregir.');
    if (m.tipo === 'ahorro') return preguntar(h, 'Lo último fue un ahorro. Di: borra el último, y luego dilo otra vez.');
    if (m.tipo === 'ajuste') return preguntar(h, 'Lo último fue tu saldo. Di: tengo, y la cantidad correcta.');
    const centavos = monto(h);
    if (!centavos) return pedirDato(h, 'monto', '¿Cuánto era?');
    libro.corregir(m.id, centavos);
    return contestar(h, `Corregido: ${nombrar({ ...m, centavos })}. Antes decía ${dinero(m.centavos)}.`);
  }

  // --- El método de 4 pasos ---------------------------------------------------

  /** Meta ya conocida que se parezca a lo dicho, o un nombre nuevo. */
  function metaDe(dicho) {
    const nombre = nombreMeta(dicho);
    const conocidas = [...libro.metas().map((m) => m.nombre), ...Object.keys(libro.apartado())];
    return conocidas.find((c) => raiz(c) === raiz(nombre)) ?? nombre;
  }

  function fijarCosto(h) {
    const centavos = monto(h);
    if (!centavos) return pedirDato(h, 'monto', '¿Cuánto te cuesta vivir un mes, con todo?');
    libro.ajustar('costo', centavos);
    return contestar(h, `Listo, tu costo de vida es de ${dinero(centavos)} al mes. Tu fondo de emergencia debería ser de ${dinero(centavos * MESES_EMERGENCIA)}.`);
  }

  function apartar(h) {
    const centavos = monto(h);
    if (!centavos) return pedirDato(h, 'monto', '¿Cuánto apartas?');
    const dicho = slot(h, 'meta');
    if (!dicho) return pedirDato(h, 'meta', '¿Para qué? Por ejemplo: para emergencias.');
    if (libro.tieneSaldoInicial() && centavos > libro.saldo()) {
      return preguntar(h, `No lo aparté, porque ${saldoHablado()}. ¿Algo más?`);
    }
    const meta = metaDe(dicho);
    libro.anotar({ tipo: 'ahorro', centavos, concepto: meta, dia: hoy() });
    return contestar(h, `Aparté ${dinero(centavos)} para ${hablable(meta)}. ${avance(meta)}`);
  }

  function sacar(h) {
    const centavos = monto(h);
    if (!centavos) return pedirDato(h, 'monto', '¿Cuánto sacaste?');
    const dicho = slot(h, 'meta');
    if (!dicho) return pedirDato(h, 'meta', '¿De qué ahorro?');
    const meta = metaDe(dicho);
    const hay = libro.apartado()[meta] ?? 0;
    if (centavos > hay) return preguntar(h, `En ${hablable(meta)} solo hay ${dinero(hay)}, así que no moví nada. ¿Algo más?`);
    libro.anotar({ tipo: 'ahorro', centavos: -centavos, concepto: meta, dia: hoy() });
    const nota = meta === EMERGENCIA ? ' Recuerda reponerlo: es para cuando falte tu ingreso.' : '';
    return contestar(h, `Saqué ${dinero(centavos)} de ${hablable(meta)}. Ahí quedan ${dinero(hay - centavos)}.${nota}`);
  }

  /** "Llevas 3000 de 20000 pesos..." */
  function avance(nombre) {
    const lleva = libro.apartado()[nombre] ?? 0;
    const meta = libro.metas().find((m) => m.nombre === nombre);
    const objetivo = meta?.centavos ?? (nombre === EMERGENCIA ? costoDeVida() * MESES_EMERGENCIA : 0);
    if (!objetivo) return `Llevas ${dinero(lleva)}.`;
    if (lleva >= objetivo) return `Llevas ${dinero(lleva)}. ¡Ya completaste la meta!`;
    const falta = objetivo - lleva;
    const llevas = `Llevas ${dinero(lleva)} de ${dinero(objetivo)}.`;
    if (!meta) return llevas;
    if (meta.limite <= hoy()) return `${llevas} Ya se cumplió la fecha y faltan ${dinero(falta)}.`;
    return `${llevas} Para llegar a tiempo, aparta ${dinero(porMes(falta, meta.limite))} al mes.`;
  }
  /** Redondeado a pesos hacia arriba, para que sí alcance. */
  const porMes = (falta, limite) => Math.ceil(falta / mesesHasta(hoy(), limite) / 100) * 100;

  function fijarMeta(h) {
    const centavos = monto(h);
    if (!centavos) return pedirDato(h, 'monto', '¿Cuánto quieres juntar?');
    const dicho = slot(h, 'meta');
    if (!dicho) return pedirDato(h, 'meta', '¿Para qué lo quieres juntar?');
    const entero = (n) => (/^\d{1,3}$/.test(slot(h, n) ?? '') ? Number(slot(h, n)) : 0);
    const meses = entero('meses') + 12 * entero('anios');
    if (!meses || meses > 1200) return pedirDato(h, 'meses', '¿En cuántos meses lo quieres juntar?');
    const nombre = metaDe(dicho);
    const limite = sumarMeses(hoy(), meses);
    libro.fijarMeta({ nombre, centavos, limite });
    const falta = Math.max(0, centavos - (libro.apartado()[nombre] ?? 0));
    const partes = [`Meta guardada: ${dinero(centavos)} para ${hablable(nombre)} en ${meses} ${meses === 1 ? 'mes' : 'meses'}.`];
    if (falta) partes.push(`Aparta ${dinero(porMes(falta, limite))} al mes.`);
    if (meses <= 24) partes.push('Como es a corto plazo, no lo arriesgues.');
    if (libro.metas().length > 3) partes.push('Ya tienes más de tres metas; es más fácil ir por pocas a la vez.');
    return contestar(h, partes.join(' '));
  }

  function metas(h) {
    const nombres = [...new Set([...libro.metas().map((m) => m.nombre), ...Object.keys(libro.apartado())])];
    if (!nombres.length) return contestar(h, 'Todavía no tienes metas. Di, por ejemplo: quiero juntar 20000 para un viaje.');
    const dicho = slot(h, 'meta');
    if (dicho) {
      const meta = metaDe(dicho);
      return contestar(h, nombres.includes(meta) ? `Para ${hablable(meta)}: ${avance(meta)}` : `No tengo una meta de ${hablable(meta)}.`);
    }
    return contestar(h, nombres.slice(0, 4).map((n) => `Para ${hablable(n)}: ${avance(n)}`).join(' <break time="400ms"/> '));
  }

  function borrarMeta(h) {
    const dicho = slot(h, 'meta');
    if (!dicho) return pedirDato(h, 'meta', '¿Qué meta quito?');
    const meta = metaDe(dicho);
    if (!libro.borrarMeta(meta)) return contestar(h, `No tengo una meta de ${hablable(meta)}.`);
    const hay = libro.apartado()[meta] ?? 0;
    return contestar(h, `Quité la meta de ${hablable(meta)}.${hay ? ` Lo que apartaste, ${dinero(hay)}, sigue guardado.` : ''}`);
  }

  /** En qué paso va y qué sigue, con sus números. */
  function paso(h) {
    // El mes pasado solo cuenta si se anotó completo; si no, lo que va de este.
    const pasado = periodo('el mes pasado', hoy());
    const completo = (libro.primerDia() ?? hoy()) <= pasado.desde && libro.total('ingreso', pasado) > 0;
    const p = completo ? pasado : mes();
    const entro = libro.total('ingreso', p);
    const gasto = libro.total('gasto', p);
    if (!entro) {
      return preguntar(h, 'Vas en el paso uno: gastar menos de lo que ganas. Para calcularlo, anota lo que te entra. Di, por ejemplo: me pagaron 5000 de la quincena.');
    }
    const pct = porciento(gasto, entro);
    if (pct > GASTO_MAX) {
      const sobra = gasto - Math.floor((entro * GASTO_MAX) / 100);
      const [mayor] = libro.porCategoria(p);
      return contestar(
        h,
        `Vas en el paso uno: gastar menos de lo que ganas. ${completo ? 'El mes pasado' : 'En lo que va del mes'} se te fue el ${pct} por ciento de lo que entró, y la meta es máximo ${GASTO_MAX}. ` +
          `Hay que bajar ${dinero(sobra)}. Donde más gastas es en ${mayor.categoria}, con ${dinero(mayor.total)}.`,
      );
    }
    const bien = `Bien: gastas el ${pct} por ciento de lo que te entra.`;
    const costo = costoDeVida();
    if (!costo) return pedirCosto(h);
    const guardado = libro.apartado();
    const fondo = guardado[EMERGENCIA] ?? 0;
    if (fondo < costo * MESES_EMERGENCIA) {
      return contestar(
        h,
        `${bien} Vas en el paso dos: tu fondo de emergencia. Llevas ${dinero(fondo)} de ${dinero(costo * MESES_EMERGENCIA)}, que son ${MESES_EMERGENCIA} meses de tu vida. Di, por ejemplo: aparta 500 para emergencias.`,
      );
    }
    if (!libro.metas().some((m) => ![EMERGENCIA, RETIRO].includes(m.nombre))) {
      return contestar(h, `${bien} Tu fondo de emergencia está completo. Sigue el paso tres: ponle nombre y fecha a tus planes. Di, por ejemplo: quiero juntar 20000 para un viaje en 10 meses.`);
    }
    if (!guardado[RETIRO]) {
      return contestar(h, `${bien} Ya tienes fondo y metas. Sigue el paso cuatro: tu retiro. Empieza con el ${RETIRO_MIN} por ciento de lo que ganas, que son ${dinero(Math.round((entro * RETIRO_MIN) / 100))} al mes.`);
    }
    return contestar(h, `${bien} Ya vas en los cuatro pasos. Mantenlo cada mes, y pregúntame cuánto necesitas para tu libertad financiera.`);
  }

  function libertad(h) {
    const dicho = Number(slot(h, 'porcentaje') ?? NaN);
    if (dicho >= 1 && dicho <= 90) {
      return contestar(h, `Si inviertes el ${dicho} por ciento de lo que ganas, empezando de cero, tardarías unos ${aniosParaLibertad(dicho)} años en vivir de tus inversiones. Es un cálculo con 7 por ciento de ganancia al año, y eso nadie lo garantiza.`);
    }
    const costo = costoDeVida();
    if (!costo) return pedirCosto(h);
    return contestar(h, `Para vivir de tus inversiones con ${dinero(costo)} al mes, necesitas juntar unos ${dinero(Math.round(patrimonioLibre(costo) / 100_000) * 100_000)}. Es una guía, no una garantía. Pregúntame: si invierto el 20 por ciento, cuánto tardo.`);
  }

  /** Antes de comprar: cuánto queda y cuántos días de ingreso cuesta. */
  function compra(h) {
    const centavos = monto(h);
    if (!centavos) return pedirDato(h, 'monto', '¿Cuánto cuesta?');
    const partes = [];
    if (libro.tieneSaldoInicial()) {
      const queda = libro.saldo() - centavos;
      partes.push(queda < 0 ? `No te alcanza: te faltan ${dinero(queda)} sin tocar tus ahorros.` : `Te alcanza, y te quedarían ${dinero(queda)}.`);
    }
    const ultimos30 = { desde: sumarDias(hoy(), -29), hasta: hoy() };
    const porDia = libro.total('ingreso', ultimos30) / 30;
    if (porDia) {
      const dias = Math.max(1, Math.round(centavos / porDia));
      partes.push(`Te cuesta ${dias === 1 ? 'como un día' : `unos ${dias} días`} de lo que ganas.`);
    }
    if (!partes.length) return preguntar(h, 'Para ayudarte necesito saber cuánto tienes. Di, por ejemplo: tengo 3000 pesos.');
    return contestar(h, `${partes.join(' ')} No lo anoté; si lo compras, dímelo.`);
  }

  function consejo(h) {
    const n = (libro.ajuste('consejo') ?? 0) % CONSEJOS.length;
    libro.ajustar('consejo', n + 1);
    return contestar(h, CONSEJOS[n]);
  }

  const acciones = {
    CostoVidaIntent: fijarCosto,
    ApartarIntent: apartar,
    SacarIntent: sacar,
    MetaIntent: fijarMeta,
    MetasIntent: metas,
    BorrarMetaIntent: borrarMeta,
    PasoIntent: paso,
    LibertadIntent: libertad,
    CompraIntent: compra,
    ConsejoIntent: consejo,
    [GASTO]: (h) => anotar(h, 'gasto'),
    [INGRESO]: (h) => anotar(h, 'ingreso'),
    SaldoIntent: saldo,
    FijarSaldoIntent: fijarSaldo,
    CuantoGasteIntent: cuantoGaste,
    CuantoGaneIntent: cuantoGane,
    ResumenIntent: resumen,
    UltimosIntent: ultimos,
    BorrarIntent: borrar,
    CorregirIntent: corregir,
  };

  function siNo(h) {
    const { borrar: id } = sesion(h);
    delete sesion(h).borrar;
    const si = intent(h) === 'AMAZON.YesIntent';
    if (id === undefined) return si ? preguntar(h, 'Dime qué anoto.', AYUDA) : despedir(h, 'Hasta luego.');
    if (!si) return preguntar(h, 'De acuerdo, lo dejo. ¿Algo más?');
    const m = libro.borrar(id);
    return preguntar(h, m ? `Borré ${nombrar(m)}. ¿Algo más?` : 'Ese ya estaba borrado. ¿Algo más?');
  }

  return Alexa.SkillBuilders.custom()
    .withSkillId(skillId)
    .addRequestHandlers(
      { canHandle: (h) => tipo(h) === 'SessionEndedRequest', handle: (h) => h.responseBuilder.getResponse() },
      { canHandle: (h) => tipo(h) === 'LaunchRequest', handle: inicio },
      { canHandle: (h) => ['AMAZON.YesIntent', 'AMAZON.NoIntent'].includes(intent(h)), handle: siNo },
      { canHandle: (h) => SALIR.includes(intent(h)), handle: (h) => despedir(h, 'Hasta luego.') },
      {
        canHandle: (h) => Object.hasOwn(acciones, intent(h) ?? ''),
        handle(h) {
          delete sesion(h).borrar; // cambiar de tema cancela el borrado pendiente
          return acciones[intent(h)](h);
        },
      },
      {
        canHandle: () => true,
        handle: (h) =>
          sesion(h).borrar === undefined
            ? preguntar(h, `${intent(h) === 'AMAZON.HelpIntent' ? '' : 'No te entendí. '}${AYUDA}`, AYUDA)
            : preguntar(h, '¿Lo borro? Di sí o no.', '¿Lo borro?'),
      },
    )
    .addErrorHandlers({
      canHandle: () => true,
      handle(h, error) {
        console.error('Error en la skill:', error);
        return preguntar(h, 'Algo falló y no sé si quedó anotado. Di: qué fue lo último.');
      },
    })
    .create();
}
