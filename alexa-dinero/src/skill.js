import Alexa from 'ask-sdk-core';
import { CONSEJOS } from './consejos.js';
import { diaDicho, frecuencia, periodo, sumarDias, sumarMeses } from './fechas.js';
import { aniosParaLibertad, EMERGENCIA, GASTO_MAX, MESES_EMERGENCIA, patrimonioLibre } from './plan.js';
import { categoriaDe, categoriaNombrada, dinero, hablable, normalizar, sinArticulo } from './texto.js';

const MAX_CENTAVOS = 100_000_000_00;
const GASTO = 'GastoIntent';
const INGRESO = 'IngresoIntent';
const SALIR = ['AMAZON.StopIntent', 'AMAZON.CancelIntent', 'AMAZON.NavigateHomeIntent'];
const AYUDA =
  'Puedes decir: gasté 200 en gasolina, me pagaron 5000, cuánto gasté esta semana, cuánto dinero tengo, en qué paso voy, o dame un consejo.';

const PREGUNTA_COBRO = '¿Ya te cayó la quincena?';

export function crearSkill({ skillId, libro, cuentas }) {
  const { hoy, esteMes: mes, porciento, costoDeVida } = cuentas;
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
    if (m.tipo === 'prestamo') return `${dinero(m.centavos)} que ${m.centavos < 0 ? 'te dio' : 'le diste a'} ${hablable(m.concepto)}`;
    if (m.tipo === 'deuda') return `${dinero(m.centavos)} que ${m.centavos < 0 ? 'le debes a' : 'te debe'} ${hablable(m.concepto)}`;
    return `${dinero(m.centavos)} ${m.tipo === 'gasto' ? 'de gasto en' : 'de ingreso por'} ${hablable(m.concepto)}`;
  };
  const cuando = (dia) => (dia === hoy() ? '' : dia === diaDicho('ayer', hoy()) ? ' de ayer' : ' de otro día');
  const saldoHablado = () => {
    const s = libro.saldo();
    return s < 0 ? `vas abajo por ${dinero(s)}` : `tienes ${dinero(s)}`;
  };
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
    const s = cuentas.sueldo();
    if (s && s.dias <= 0) {
      sesion(h).cobro = s.siguiente;
      return preguntar(h, `${llevas} ¿Ya te cayó la quincena de ${dinero(s.centavos)}?`, PREGUNTA_COBRO);
    }
    const toca = cuentas.pagos().find((p) => p.dias <= 3);
    return preguntar(h, `${llevas}${toca ? ` Recuerda: ${pagoHablado(toca)}.` : ''} ¿Qué anoto?`, AYUDA);
  }

  const enDias = (n) => {
    if (n < 0) return n === -1 ? 'venció ayer' : `venció hace ${-n} días`;
    return n === 0 ? 'es hoy' : n === 1 ? 'es mañana' : `es en ${n} días`;
  };
  const pagoHablado = (p) => `${hablable(p.nombre)}, ${dinero(p.centavos)}, ${enDias(p.dias)}`;

  function anotar(h, clase) {
    const esGasto = clase === 'gasto';
    // "Ya pagué la renta": la cantidad sale del pago fijo.
    const fijo = esGasto && slot(h, 'concepto') && cuentas.buscarPago(slot(h, 'concepto'));
    const centavos = monto(h) ?? (fijo && !h.requestEnvelope.request.intent.slots.monto?.value ? fijo.centavos : null);
    if (!centavos) return pedirDato(h, 'monto', esGasto ? '¿Cuánto gastaste?' : '¿Cuánto recibiste?');
    const dato = esGasto ? 'concepto' : 'origen'; // Amazon exige un nombre por tipo de slot
    let concepto = slot(h, dato);
    if (!concepto) return pedirDato(h, dato, esGasto ? '¿En qué lo gastaste?' : '¿De qué fue?');

    // Alexa a veces mete el día dentro del concepto: "gasolina ayer".
    const pegado = / (hoy|ayer|antier|anteayer)$/i.exec(concepto);
    if (pegado) concepto = concepto.slice(0, pegado.index);
    const dia = diaDicho(slot(h, 'dia') ?? pegado?.[1], hoy());
    const m = esGasto
      ? cuentas.gastar({ centavos, concepto, dia })
      : cuentas.cobrar({ centavos, concepto, dia });
    const que = `${dinero(centavos)} ${esGasto ? 'en' : 'por'} ${hablable(concepto)}${cuando(dia)}`;
    if (!esGasto) {
      return contestar(h, `Anoté que entraron ${que}.${libro.tieneSaldoInicial() ? ` Ahora ${saldoHablado()}.` : ''}`);
    }
    const gastado = libro.total('gasto', mes());
    const p = porciento(gastado, libro.total('ingreso', mes()));
    const ojo = p > GASTO_MAX ? ` Ojo: ya es el ${p} por ciento de lo que te entró.` : '';
    const pagado = m.pago ? ' Ese pago fijo ya queda pagado.' : '';
    const l = cuentas.limites().find((x) => x.categoria === m.categoria);
    const queda = l ? ` ${limiteHablado(l)}.` : '';
    return contestar(h, `Anoté ${que}.${pagado} Este mes llevas ${dinero(gastado)}.${queda}${ojo}`);
  }

  // --- Quincena ---------------------------------------------------------------

  const fechaHablada = (dia) =>
    new Intl.DateTimeFormat('es-MX', { day: 'numeric', month: 'long', timeZone: 'UTC' }).format(new Date(dia));

  function fijarSueldo(h) {
    const centavos = monto(h);
    if (!centavos) return pedirDato(h, 'monto', '¿Cuánto ganas cada quincena?');
    const alMes = frecuencia(slot(h, 'frecuencia')) === 'mes';
    const cada = alMes ? Math.round(centavos / 2) : centavos;
    cuentas.fijarSueldo(cada);
    const s = cuentas.sueldo();
    const cuando = s.dias < 0 ? 'fue' : 'es';
    return contestar(
      h,
      `Listo: ${dinero(cada)} cada quincena, los días 15 y último. La que sigue por cobrar ${cuando} el ${fechaHablada(s.siguiente)}. ` +
        'Todavía no lo sumo a tu saldo; lo sumo cuando me digas que ya te cayó.',
    );
  }

  function cobrar(h) {
    const s = cuentas.sueldo();
    if (!s) return preguntar(h, 'Todavía no sé cuánto ganas. Di, por ejemplo: gano 5000 a la quincena.');
    const m = cuentas.cobrar({ centavos: s.centavos, concepto: 'quincena', dia: hoy() });
    if (!m.pago) {
      cuentas.borrar(m.id);
      return preguntar(h, `La que sigue es hasta el ${fechaHablada(s.siguiente)}. Si te entró otro dinero, di: me pagaron, la cantidad, y de qué.`);
    }
    return contestar(h, `¡Qué bien! Anoté ${dinero(s.centavos)} de tu quincena.${libro.tieneSaldoInicial() ? ` Ahora ${saldoHablado()}. ${porDiaHablado()}` : ''}`);
  }

  function porDiaHablado() {
    const { porDia, faltan, hasta, fijos } = cuentas.sueldo();
    const aparte = fijos ? `, ya apartados ${dinero(fijos)} de pagos fijos` : '';
    const dias = faltan === 1 ? 'Mañana es quincena' : `Faltan ${faltan} días para tu quincena del ${fechaHablada(hasta)}`;
    return porDia ? `${dias}: puedes gastar hasta ${dinero(porDia)} al día${aparte}.` : `${dias} y no te queda para gastar${aparte}.`;
  }

  function porDia(h) {
    const s = cuentas.sueldo();
    if (!s) return preguntar(h, 'Para calcularlo dime cuánto ganas. Por ejemplo: gano 5000 a la quincena.');
    if (s.porDia === null) return preguntar(h, 'Me falta saber cuánto tienes. Di, por ejemplo: tengo 3000 pesos.');
    return contestar(h, `${s.dias < 0 ? 'No me has confirmado tu última quincena. ' : ''}${porDiaHablado()}`);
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
    cuentas.fijarSaldo(centavos);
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
    if (['ahorro', 'prestamo', 'deuda'].includes(m.tipo)) {
      return preguntar(h, `Lo último fue ${nombrar(m)}. Di: borra el último, y luego dilo otra vez.`);
    }
    if (m.tipo === 'ajuste') return preguntar(h, 'Lo último fue tu saldo. Di: tengo, y la cantidad correcta.');
    const centavos = monto(h);
    if (!centavos) return pedirDato(h, 'monto', '¿Cuánto era?');
    if (!cuentas.corregir(m, centavos)) return preguntar(h, 'En ese apartado no hay tanto dinero, así que lo dejé igual. ¿Algo más?');
    return contestar(h, `Corregido: ${nombrar({ ...m, centavos })}. Antes decía ${dinero(m.centavos)}.`);
  }

  // --- El método de 4 pasos ---------------------------------------------------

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
    if (!dicho) return pedirDato(h, 'meta', '¿En qué apartado? Por ejemplo: emergencias, o coche.');
    if (libro.tieneSaldoInicial() && centavos > libro.saldo()) {
      return preguntar(h, `No lo aparté, porque ${saldoHablado()}. ¿Algo más?`);
    }
    const meta = cuentas.meta(dicho);
    libro.anotar({ tipo: 'ahorro', centavos, concepto: meta, dia: hoy() });
    const queda = libro.tieneSaldoInicial() ? ` Ya no cuentan en tu total: ahora ${saldoHablado()}.` : '';
    return contestar(h, `Aparté ${dinero(centavos)} para ${hablable(meta)}. ${avance(meta)}${queda}`);
  }

  function sacar(h) {
    const centavos = monto(h);
    if (!centavos) return pedirDato(h, 'monto', '¿Cuánto sacaste?');
    const dicho = slot(h, 'meta');
    if (!dicho) return pedirDato(h, 'meta', '¿De qué apartado?');
    const meta = cuentas.meta(dicho);
    const hay = libro.apartado()[meta] ?? 0;
    if (centavos > hay) return preguntar(h, `En ${hablable(meta)} solo hay ${dinero(hay)}, así que no moví nada. ¿Algo más?`);
    libro.anotar({ tipo: 'ahorro', centavos: -centavos, concepto: meta, dia: hoy() });
    const nota = meta === EMERGENCIA ? ' Recuerda reponerlo: es para cuando falte tu ingreso.' : '';
    return contestar(h, `Regresé a tu saldo ${dinero(centavos)} de ${hablable(meta)}. Ahí quedan ${dinero(hay - centavos)}.${nota}`);
  }

  function gastarApartado(h) {
    const centavos = monto(h);
    if (!centavos) return pedirDato(h, 'monto', '¿Cuánto gastaste?');
    const dicho = slot(h, 'meta');
    if (!dicho) return pedirDato(h, 'meta', '¿De qué apartado?');
    const meta = cuentas.meta(dicho);
    const hay = libro.apartado()[meta] ?? 0;
    if (centavos > hay) return preguntar(h, `En el apartado de ${hablable(meta)} solo hay ${dinero(hay)}, así que no anoté nada. ¿Algo más?`);
    const concepto = slot(h, 'concepto') ?? meta;
    cuentas.gastarDe(meta, { centavos, concepto, dia: hoy() });
    return contestar(h, `Anoté ${dinero(centavos)} en ${hablable(concepto)}, del apartado de ${hablable(meta)}. Ahí quedan ${dinero(hay - centavos)}, y tu saldo no cambió.`);
  }

  /** "Llevas 3000 de 20000 pesos..." */
  function avance(nombre) {
    const { lleva, objetivo, falta, limite, alMes } = cuentas.avance(nombre);
    if (!objetivo) return `Llevas ${dinero(lleva)}.`;
    if (!falta) return `Llevas ${dinero(lleva)}. ¡Ya completaste la meta!`;
    const llevas = `Llevas ${dinero(lleva)} de ${dinero(objetivo)}.`;
    if (!limite) return llevas;
    if (!alMes) return `${llevas} Ya se cumplió la fecha y faltan ${dinero(falta)}.`;
    return `${llevas} Para llegar a tiempo, aparta ${dinero(alMes)} al mes.`;
  }

  function fijarMeta(h) {
    const centavos = monto(h);
    if (!centavos) return pedirDato(h, 'monto', '¿Cuánto quieres juntar?');
    const dicho = slot(h, 'meta');
    if (!dicho) return pedirDato(h, 'meta', '¿Para qué lo quieres juntar?');
    const entero = (n) => (/^\d{1,3}$/.test(slot(h, n) ?? '') ? Number(slot(h, n)) : 0);
    const meses = entero('meses') + 12 * entero('anios');
    if (!meses || meses > 1200) return pedirDato(h, 'meses', '¿En cuántos meses lo quieres juntar?');
    const nombre = cuentas.meta(dicho);
    libro.fijarMeta({ nombre, centavos, limite: sumarMeses(hoy(), meses) });
    const { alMes } = cuentas.avance(nombre);
    const partes = [`Meta guardada: ${dinero(centavos)} para ${hablable(nombre)} en ${meses} ${meses === 1 ? 'mes' : 'meses'}.`];
    if (alMes) partes.push(`Aparta ${dinero(alMes)} al mes.`);
    if (meses <= 24) partes.push('Como es a corto plazo, no lo arriesgues.');
    if (libro.metas().length > 3) partes.push('Ya tienes más de tres metas; es más fácil ir por pocas a la vez.');
    return contestar(h, partes.join(' '));
  }

  function metas(h) {
    const nombres = cuentas.metas().map((m) => m.nombre);
    if (!nombres.length) return contestar(h, 'Todavía no tienes apartados ni metas. Di, por ejemplo: aparta 100 para transporte.');
    const dicho = slot(h, 'meta');
    if (dicho) {
      const meta = cuentas.meta(dicho);
      return contestar(h, nombres.includes(meta) ? `Para ${hablable(meta)}: ${avance(meta)}` : `No tengo una meta de ${hablable(meta)}.`);
    }
    return contestar(h, nombres.slice(0, 4).map((n) => `Para ${hablable(n)}: ${avance(n)}`).join(' <break time="400ms"/> '));
  }

  function borrarMeta(h) {
    const dicho = slot(h, 'meta');
    if (!dicho) return pedirDato(h, 'meta', '¿Qué meta quito?');
    const meta = cuentas.meta(dicho);
    if (!libro.borrarMeta(meta)) return contestar(h, `No tengo una meta de ${hablable(meta)}.`);
    const hay = libro.apartado()[meta] ?? 0;
    return contestar(h, `Quité la meta de ${hablable(meta)}.${hay ? ` Lo que apartaste, ${dinero(hay)}, sigue guardado.` : ''}`);
  }

  /** En qué paso va y qué sigue, con sus números. */
  function paso(h) {
    const p = cuentas.paso();
    if (p.falta === 'ingresos') {
      return preguntar(h, 'Vas en el paso uno: gastar menos de lo que ganas. Para calcularlo, anota lo que te entra. Di, por ejemplo: me pagaron 5000 de la quincena.');
    }
    if (p.falta === 'costo') return pedirCosto(h);
    const bien = `Bien: gastas el ${p.pct} por ciento de lo que te entra.`;
    const textos = {
      1: () =>
        `Vas en el paso uno: gastar menos de lo que ganas. ${p.completo ? 'El mes pasado' : 'En lo que va del mes'} se te fue el ${p.pct} por ciento de lo que entró, y la meta es máximo ${p.tope}. ` +
        `Hay que bajar ${dinero(p.bajar)}. Donde más gastas es en ${p.mayor.categoria}, con ${dinero(p.mayor.total)}.`,
      2: () =>
        `${bien} Vas en el paso dos: tu fondo de emergencia. Llevas ${dinero(p.fondo)} de ${dinero(p.objetivo)}, que son ${p.meses} meses de tu vida. Di, por ejemplo: aparta 500 para emergencias.`,
      3: () =>
        `${bien} Tu fondo de emergencia está completo. Sigue el paso tres: ponle nombre y fecha a tus planes. Di, por ejemplo: quiero juntar 20000 para un viaje en 10 meses.`,
      4: () =>
        `${bien} Ya tienes fondo y metas. Sigue el paso cuatro: tu retiro. Empieza con el ${p.minimo} por ciento de lo que ganas, que son ${dinero(p.alMes)} al mes.`,
      5: () =>
        `${bien} Ya vas en los cuatro pasos. Mantenlo cada mes, y pregúntame cuánto necesitas para tu libertad financiera.`,
    };
    return contestar(h, textos[p.paso]());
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

  // --- Límites, pagos fijos y deudas ------------------------------------------

  const limiteHablado = ({ categoria, centavos, gastado }) =>
    gastado > centavos
      ? `Ojo: ya te pasaste ${dinero(gastado - centavos)} de tu límite de ${categoria}`
      : `Te quedan ${dinero(centavos - gastado)} de tu límite de ${categoria}`;

  function fijarLimite(h) {
    const dicho = slot(h, 'concepto');
    if (!dicho) return pedirDato(h, 'concepto', '¿Límite para qué? Por ejemplo: comida.');
    const categoria = categoriaNombrada(dicho) ?? categoriaDe(dicho);
    const centavos = monto(h);
    if (!centavos) return pedirDato(h, 'monto', `¿Cuánto quieres gastar al mes en ${categoria}?`);
    libro.fijarLimite(categoria, centavos);
    const l = cuentas.limites().find((x) => x.categoria === categoria);
    return contestar(h, `Listo, tu límite de ${categoria} es de ${dinero(centavos)} al mes. ${limiteHablado(l)}.`);
  }

  function limites(h) {
    const lista = cuentas.limites().sort((a, b) => b.gastado / b.centavos - a.gastado / a.centavos).slice(0, 4);
    if (!lista.length) return contestar(h, 'No tienes límites. Di, por ejemplo: mi límite de comida es 2000.');
    return contestar(h, `${lista.map(limiteHablado).join('. ')}.`);
  }

  function quitarLimite(h) {
    const dicho = slot(h, 'concepto');
    if (!dicho) return pedirDato(h, 'concepto', '¿Qué límite quito?');
    const categoria = categoriaNombrada(dicho) ?? categoriaDe(dicho);
    if (!libro.limites().some((l) => l.categoria === categoria)) return contestar(h, `No tienes límite de ${categoria}.`);
    libro.fijarLimite(categoria, 0);
    return contestar(h, `Quité el límite de ${categoria}.`);
  }

  function fijarPago(h) {
    const dicho = slot(h, 'pago');
    if (!dicho) return pedirDato(h, 'pago', '¿Qué pagas cada mes?');
    const centavos = monto(h);
    if (!centavos) return pedirDato(h, 'monto', `¿Cuánto pagas de ${hablable(sinArticulo(dicho))}?`);
    const dia = Number(slot(h, 'numero'));
    if (!Number.isInteger(dia) || dia < 1 || dia > 31) return pedirDato(h, 'numero', '¿Qué día del mes? Del 1 al 31.');
    cuentas.fijarPago({ nombre: sinArticulo(dicho), centavos, dia });
    return contestar(h, `Listo: ${pagoHablado(cuentas.buscarPago(dicho))}. Cuando lo pagues, di: ya pagué ${hablable(dicho)}.`);
  }

  function pagos(h) {
    const lista = cuentas.pagos();
    if (!lista.length) return contestar(h, 'No tienes pagos fijos. Di, por ejemplo: agrega un pago fijo de renta.');
    const pronto = lista.filter((p) => p.dias <= 31);
    const total = pronto.reduce((t, p) => t + p.centavos, 0);
    return contestar(h, `${lista.slice(0, 5).map(pagoHablado).join('; ')}. En los próximos 31 días son ${dinero(total)}.`);
  }

  function quitarPago(h) {
    const dicho = slot(h, 'pago');
    if (!dicho) return pedirDato(h, 'pago', '¿Qué pago fijo quito?');
    const p = cuentas.buscarPago(dicho);
    if (!p) return contestar(h, `No tengo un pago fijo de ${hablable(sinArticulo(dicho))}.`);
    libro.borrarPago(p.nombre);
    return contestar(h, `Quité el pago fijo de ${hablable(p.nombre)}.`);
  }

  function deudaHablada(persona) {
    const d = libro.deudas()[persona] ?? 0;
    if (!d) return `Tú y ${hablable(persona)} están a mano`;
    return d > 0 ? `${hablable(persona)} te debe ${dinero(d)}` : `Le debes ${dinero(d)} a ${hablable(persona)}`;
  }

  /** `signo` positivo: a favor mío. Un préstamo mueve el saldo; una deuda solo se apunta. */
  const conPersona = (tipo, signo) => (h) => {
    const centavos = monto(h);
    if (!centavos) return pedirDato(h, 'monto', '¿Cuánto?');
    const dicho = slot(h, 'persona');
    if (!dicho) return pedirDato(h, 'persona', '¿Con quién?');
    const persona = cuentas.persona(dicho);
    libro.anotar({ tipo, centavos: signo * centavos, concepto: persona, dia: hoy() });
    return contestar(h, `Anotado. ${deudaHablada(persona)}.`);
  };

  function deudas(h) {
    const dicho = slot(h, 'persona');
    if (dicho) return contestar(h, `${deudaHablada(cuentas.persona(dicho))}.`);
    const lista = Object.keys(libro.deudas());
    return contestar(h, lista.length ? `${lista.slice(0, 5).map(deudaHablada).join('. ')}.` : 'Nadie te debe y no le debes a nadie.');
  }

  const acciones = {
    SueldoIntent: fijarSueldo,
    CobreIntent: cobrar,
    PorDiaIntent: porDia,
    LimiteIntent: fijarLimite,
    LimitesIntent: limites,
    QuitarLimiteIntent: quitarLimite,
    PagoFijoIntent: fijarPago,
    PagosIntent: pagos,
    QuitarPagoIntent: quitarPago,
    DiIntent: conPersona('prestamo', 1),
    MeDioIntent: conPersona('prestamo', -1),
    MeDebeIntent: conPersona('deuda', 1),
    LeDeboIntent: conPersona('deuda', -1),
    DeudasIntent: deudas,
    CostoVidaIntent: fijarCosto,
    ApartarIntent: apartar,
    SacarIntent: sacar,
    GastoApartadoIntent: gastarApartado,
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

  function olvidarPregunta(h) {
    delete sesion(h).borrar;
    delete sesion(h).cobro;
  }

  function siNo(h) {
    const { borrar: id, cobro } = sesion(h);
    olvidarPregunta(h);
    const si = intent(h) === 'AMAZON.YesIntent';
    if (cobro) {
      if (!si) return preguntar(h, 'De acuerdo, luego te pregunto. ¿Qué anoto?', AYUDA);
      // Pudo confirmarse mientras tanto desde la app.
      return libro.sueldo()?.siguiente === cobro ? cobrar(h) : preguntar(h, 'Esa ya estaba anotada. ¿Qué anoto?', AYUDA);
    }
    if (id === undefined) return si ? preguntar(h, 'Dime qué anoto.', AYUDA) : despedir(h, 'Hasta luego.');
    if (!si) return preguntar(h, 'De acuerdo, lo dejo. ¿Algo más?');
    const m = cuentas.borrar(id);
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
          olvidarPregunta(h); // cambiar de tema cancela lo que se preguntó
          return acciones[intent(h)](h);
        },
      },
      {
        canHandle: () => true,
        handle: (h) =>
          sesion(h).cobro
            ? preguntar(h, `${PREGUNTA_COBRO} Di sí o no.`, PREGUNTA_COBRO)
            : sesion(h).borrar === undefined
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
