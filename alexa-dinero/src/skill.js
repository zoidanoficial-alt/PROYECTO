import Alexa from 'ask-sdk-core';
import { diaDicho, diaLocal, periodo } from './fechas.js';
import { categoriaDe, categoriaNombrada, dinero, hablable, normalizar } from './texto.js';

const MAX_CENTAVOS = 100_000_000_00;
const GASTO = 'GastoIntent';
const INGRESO = 'IngresoIntent';
const SALIR = ['AMAZON.StopIntent', 'AMAZON.CancelIntent', 'AMAZON.NavigateHomeIntent'];
const AYUDA =
  'Puedes decir: gasté 200 en gasolina, me pagaron 5000, cuánto gasté esta semana, cuánto dinero tengo, o borra el último.';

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
    return `${dinero(m.centavos)} ${m.tipo === 'gasto' ? 'de gasto en' : 'de ingreso por'} ${hablable(m.concepto)}`;
  };
  const cuando = (dia) => (dia === hoy() ? '' : dia === diaDicho('ayer', hoy()) ? ' de ayer' : ' de otro día');
  const saldoHablado = () => {
    const s = libro.saldo();
    return s < 0 ? `vas abajo por ${dinero(s)}` : `tienes ${dinero(s)}`;
  };
  const mes = () => periodo('este mes', hoy());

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
    return contestar(h, `Anoté ${que}. Este mes llevas ${dinero(libro.total('gasto', mes()))}.`);
  }

  function saldo(h) {
    if (!libro.tieneSaldoInicial()) {
      return preguntar(h, 'Todavía no sé con cuánto empezaste. Dime, por ejemplo: tengo 3000 pesos.', '¿Cuánto tienes ahorita?');
    }
    const s = saldoHablado();
    return contestar(h, `${s[0].toUpperCase()}${s.slice(1)}.`);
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
    if (m.tipo === 'ajuste') return preguntar(h, 'Lo último fue tu saldo. Di: tengo, y la cantidad correcta.');
    const centavos = monto(h);
    if (!centavos) return pedirDato(h, 'monto', '¿Cuánto era?');
    libro.corregir(m.id, centavos);
    return contestar(h, `Corregido: ${nombrar({ ...m, centavos })}. Antes decía ${dinero(m.centavos)}.`);
  }

  const acciones = {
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
