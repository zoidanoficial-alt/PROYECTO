import { diaLocal, diasEntre, mesesHasta, periodo, quincena, sumarDias, sumarMeses } from './fechas.js';
import { EMERGENCIA, GASTO_MAX, MESES_EMERGENCIA, nombreMeta, RETIRO, RETIRO_MIN } from './plan.js';
import { categoriaDe, contiene, raiz, sinArticulo } from './texto.js';

const COBRO = 'quincena ';
const APARTADO = 'apartado ';
const ES_SUELDO = ['quincena', 'sueldo', 'nómina', 'salario'];
const ADELANTO = 5; // días antes de la fecha en que un ingreso ya cuenta como esa quincena
const AVISAR_PAGO = 15; // días antes desde los que un gasto cuenta como ese pago

/** Lo que Alexa y la app calculan igual sobre el mismo libro. */
export function crearCuentas({ libro, zona, ahora = Date.now }) {
  const hoy = () => diaLocal(ahora(), zona);
  const esteMes = () => periodo('este mes', hoy());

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

  // --- Pagos fijos ----------------------------------------------------------

  const vence = (p) => sumarMeses(`${p.siguiente}-01`, 0, p.dia);
  const pagos = () => libro.pagos().map((p) => ({ ...p, vence: vence(p), dias: diasEntre(hoy(), vence(p)) }));
  const buscarPago = (dicho) => {
    const q = sinArticulo(dicho);
    return pagos().find((p) => raiz(p.nombre) === raiz(q)) ?? pagos().find((p) => contiene(q, p.nombre)) ?? null;
  };
  const correrPago = (p, n) =>
    libro.fijarPago({ ...p, siguiente: sumarMeses(`${p.siguiente}-01`, n).slice(0, 7) });

  /** Si el día ya pasó este mes, se empieza a contar desde el próximo. */
  function fijarPago({ nombre, centavos, dia }) {
    const previo = libro.pagos().find((p) => raiz(p.nombre) === raiz(nombre));
    const h = hoy();
    const siguiente = previo?.siguiente ?? (dia < Number(h.slice(8)) ? sumarMeses(`${h.slice(0, 7)}-01`, 1) : h).slice(0, 7);
    libro.fijarPago({ nombre: previo?.nombre ?? nombre, centavos, dia, siguiente });
  }

  // --- Movimientos ----------------------------------------------------------

  /** Anota un gasto; si es un pago fijo que ya toca, además lo da por pagado. */
  function gastar({ centavos, concepto, dia, categoria = categoriaDe(concepto), clave }) {
    if (libro.existe(clave)) return null;
    const pago = buscarPago(concepto);
    const toca = pago && pago.dias <= AVISAR_PAGO;
    const m = libro.anotar({ tipo: 'gasto', centavos, concepto, categoria, dia, clave, pago: toca ? pago.nombre : null });
    if (toca) correrPago(pago, 1);
    return m;
  }

  // --- Quincena ---------------------------------------------------------------

  /** La que sigue; si esta cayó antes por ser fin de semana (el 29), no es la del 31. */
  const siguienteQuincena = (dia) => quincena(sumarDias(dia, ADELANTO));

  /** Anota un ingreso; si es la quincena que toca, la da por cobrada. */
  function cobrar({ centavos, concepto, dia, clave }) {
    if (libro.existe(clave)) return null;
    const s = libro.sueldo();
    const toca = s && ES_SUELDO.some((x) => contiene(concepto, x)) && diasEntre(hoy(), s.siguiente) <= ADELANTO;
    const m = libro.anotar({
      tipo: 'ingreso', centavos, concepto, categoria: 'Ingreso', dia, clave, pago: toca ? COBRO + s.siguiente : null,
    });
    if (toca) libro.fijarSueldo(s.centavos, siguienteQuincena(s.siguiente));
    return m;
  }

  /** La primera por cobrar es la de hoy, si hoy toca. */
  const fijarSueldo = (centavos, siguiente = libro.sueldo()?.siguiente ?? quincena(sumarDias(hoy(), -1))) =>
    libro.fijarSueldo(centavos, siguiente);

  /**
   * { centavos, siguiente, dias, hasta, faltan, fijos, porDia }. `porDia` es lo que se
   * puede gastar cada día hasta la próxima quincena, ya apartados los pagos fijos que
   * vencen antes; null si no se sabe el saldo.
   */
  function sueldo() {
    const s = libro.sueldo();
    if (!s) return null;
    let hasta = s.siguiente;
    while (hasta <= hoy()) hasta = siguienteQuincena(hasta);
    const faltan = diasEntre(hoy(), hasta);
    const fijos = pagos().filter((p) => p.vence < hasta).reduce((t, p) => t + p.centavos, 0);
    const libre = Math.max(0, libro.saldo() - fijos);
    const porDia = libro.tieneSaldoInicial() ? Math.floor(libre / faltan / 100) * 100 : null;
    return { ...s, dias: diasEntre(hoy(), s.siguiente), hasta, faltan, fijos, porDia };
  }

  // --- Apartados ----------------------------------------------------------------

  /**
   * Gasta dinero que ya estaba apartado: sale de ahí y el saldo no cambia. Son dos
   * movimientos enlazados, para que borrar o corregir el gasto también mueva el apartado.
   */
  function gastarDe(apartado, { centavos, concepto, dia, categoria = categoriaDe(concepto), clave }) {
    if (libro.existe(clave)) return null;
    const saca = libro.anotar({ tipo: 'ahorro', centavos: -centavos, concepto: apartado, dia });
    return libro.anotar({ tipo: 'gasto', centavos, concepto, categoria, dia, clave, pago: APARTADO + saca.id });
  }
  const apartadoDe = (m) => (m?.pago?.startsWith(APARTADO) ? libro.uno(Number(m.pago.slice(APARTADO.length))) : null);

  /** false si el apartado no alcanza para la nueva cantidad. */
  function corregir(m, centavos) {
    const saca = apartadoDe(m);
    if (saca) {
      if (centavos + saca.centavos > (libro.apartado()[saca.concepto] ?? 0)) return false;
      libro.corregir(saca.id, -centavos);
    }
    libro.corregir(m.id, centavos);
    return true;
  }

  function borrar(id) {
    const saca = apartadoDe(libro.uno(id));
    if (saca) libro.borrar(saca.id);
    const m = libro.borrar(id);
    const s = libro.sueldo();
    if (s && m?.pago?.startsWith(COBRO)) libro.fijarSueldo(s.centavos, m.pago.slice(COBRO.length));
    const pago = m?.pago && libro.pagos().find((p) => p.nombre === m.pago);
    if (pago) correrPago(pago, -1);
    return m;
  }

  const fijarSaldo = (centavos) =>
    libro.anotar({ tipo: 'ajuste', centavos: centavos - libro.saldo(), concepto: 'ajuste de saldo', dia: hoy() });

  /** El nombre ya usado que se parezca, o el nuevo. */
  const conocido = (nombre, lista) => lista.find((c) => raiz(c) === raiz(nombre)) ?? nombre;
  const persona = (dicho) => conocido(sinArticulo(dicho).replace(/(^| )\p{L}/gu, (l) => l.toUpperCase()), libro.personas());
  const meta = (dicho) =>
    conocido(nombreMeta(dicho), [...libro.metas().map((m) => m.nombre), ...Object.keys(libro.apartado())]);

  // --- Metas y límites --------------------------------------------------------

  /** { nombre, lleva, objetivo, limite, falta, alMes }; objetivo 0 si no se fijó. */
  function avance(nombre) {
    const lleva = libro.apartado()[nombre] ?? 0;
    const fijada = libro.metas().find((m) => m.nombre === nombre);
    const objetivo = fijada?.centavos ?? (nombre === EMERGENCIA ? costoDeVida() * MESES_EMERGENCIA : 0);
    const falta = Math.max(0, objetivo - lleva);
    const limite = fijada?.limite ?? null;
    // Redondeado a pesos hacia arriba, para que sí alcance.
    const alMes = falta && limite > hoy() ? Math.ceil(falta / mesesHasta(hoy(), limite) / 100) * 100 : 0;
    return { nombre, lleva, objetivo, limite, falta, alMes };
  }
  const metas = () =>
    [...new Set([...libro.metas().map((m) => m.nombre), ...Object.keys(libro.apartado())])].map(avance);

  const limites = (p = esteMes()) =>
    libro.limites().map((l) => ({ ...l, gastado: libro.total('gasto', p, { categoria: l.categoria }) }));

  // --- Método de 4 pasos --------------------------------------------------------

  /** En qué paso va y con qué números; `falta` dice qué dato no se ha dado. */
  function paso() {
    // El mes pasado solo cuenta si se anotó completo; si no, lo que va de este.
    const pasado = periodo('el mes pasado', hoy());
    const completo = (libro.primerDia() ?? hoy()) <= pasado.desde && libro.total('ingreso', pasado) > 0;
    const p = completo ? pasado : esteMes();
    const entro = libro.total('ingreso', p);
    if (!entro) return { paso: 1, falta: 'ingresos' };
    const gasto = libro.total('gasto', p);
    const pct = porciento(gasto, entro);
    if (pct > GASTO_MAX) {
      const [mayor] = libro.porCategoria(p);
      return { paso: 1, pct, tope: GASTO_MAX, completo, bajar: gasto - Math.floor((entro * GASTO_MAX) / 100), mayor };
    }
    const costo = costoDeVida();
    if (!costo) return { paso: 2, pct, falta: 'costo' };
    const guardado = libro.apartado();
    const fondo = guardado[EMERGENCIA] ?? 0;
    const objetivo = costo * MESES_EMERGENCIA;
    if (fondo < objetivo) return { paso: 2, pct, fondo, objetivo, meses: MESES_EMERGENCIA };
    if (!libro.metas().some((m) => ![EMERGENCIA, RETIRO].includes(m.nombre))) return { paso: 3, pct };
    if (!guardado[RETIRO]) return { paso: 4, pct, minimo: RETIRO_MIN, alMes: Math.round((entro * RETIRO_MIN) / 100) };
    return { paso: 5, pct };
  }

  return {
    hoy, esteMes, porciento, costoDeVida, pagos, buscarPago, fijarPago, gastar, gastarDe, corregir, cobrar, sueldo, fijarSueldo, borrar, fijarSaldo, persona, meta,
    avance, metas, limites, paso,
  };
}
