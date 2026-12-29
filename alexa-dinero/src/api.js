import { CATEGORIAS, OTROS } from './categorias.js';
import { CONSEJOS } from './consejos.js';
import { diasEntre, periodoMes, sumarMeses } from './fechas.js';
import { patrimonioLibre } from './plan.js';

/**
 * Sube cuando cambia lo que trae `estado`, junto con VERSION en web/app.js: una pantalla
 * abierta con la versión anterior se recarga sola, y descarta lo que tenía guardado.
 */
export const VERSION = 2;
const MAX_CENTAVOS = 100_000_000_00;
const TODAS = [...Object.keys(CATEGORIAS), OTROS];

export class DatoInvalido extends Error {}
const exigir = (ok, motivo) => {
  if (!ok) throw new DatoInvalido(motivo);
};

const texto = (v, que = 'el nombre') => {
  const t = typeof v === 'string' ? v.replace(/[\u0000-\u001f\u007f]+/g, ' ').trim() : '';
  exigir(t && t.length <= 80, `Escribe ${que}`);
  return t;
};
const dinero = (v, { cero = false, negativo = false } = {}) => {
  exigir(Number.isSafeInteger(v) && Math.abs(v) <= MAX_CENTAVOS, 'Revisa la cantidad');
  exigir((cero || v !== 0) && (negativo || v >= 0), 'Revisa la cantidad');
  return v;
};
const fecha = (v) => {
  exigir(/^\d{4}-\d\d-\d\d$/.test(v) && new Date(v).toJSON()?.startsWith(v), 'Revisa la fecha');
  return v;
};
const categoria = (v) => {
  exigir(TODAS.includes(v), 'Elige una categoría');
  return v;
};
const clave = (v) => {
  exigir(v === undefined || /^[\w-]{8,64}$/.test(v), 'Clave inválida');
  return v ?? null;
};

/** Lo que usan la página y la app: `estado(mes)` para leer y `ejecutar(orden)` para escribir. */
/** El mes anterior, hasta el mismo día si el mes no ha terminado: así se compara parejo. */
function mismosDias(mes, hoy) {
  const previo = periodoMes(sumarMeses(`${mes}-01`, -1).slice(0, 7));
  return hoy.startsWith(mes) ? { ...previo, hasta: sumarMeses(hoy, -1) } : previo;
}

export function crearApi({ libro, cuentas }) {
  function estado(mes = cuentas.hoy().slice(0, 7)) {
    exigir(/^\d{4}-(0[1-9]|1[0-2])$/.test(mes), 'Revisa el mes');
    const hoy = cuentas.hoy();
    const p = periodoMes(mes);
    const costo = cuentas.costoDeVida();
    return {
      version: VERSION,
      hoy,
      mes,
      categorias: TODAS,
      saldo: libro.saldo(),
      conSaldo: libro.tieneSaldoInicial(),
      entro: libro.total('ingreso', p),
      gasto: libro.total('gasto', p),
      porCategoria: libro.porCategoria(p),
      meses: [-5, -4, -3, -2, -1, 0].map((n) => {
        const m = sumarMeses(`${mes}-01`, n).slice(0, 7);
        const r = periodoMes(m);
        return { mes: m, entro: libro.total('ingreso', r), gasto: libro.total('gasto', r) };
      }),
      movimientos: libro.entre(p).map(({ clave: _, ...m }) => m),
      metas: cuentas.metas(),
      limites: cuentas.limites(p),
      pagos: cuentas.pagos(),
      sueldo: cuentas.sueldo(),
      curva: libro.curva(sumarMeses(hoy, -12)),
      antes: libro.porCategoria(mismosDias(mes, hoy)),
      deudas: Object.entries(libro.deudas()).map(([persona, centavos]) => ({ persona, centavos })),
      paso: cuentas.paso(),
      costo,
      libertad: patrimonioLibre(costo),
      consejo: CONSEJOS[Math.abs(diasEntre('2026-01-01', hoy)) % CONSEJOS.length],
    };
  }

  const ordenes = {
    anotar(o) {
      exigir(['gasto', 'ingreso'].includes(o.tipo), 'Tipo inválido');
      const m = { centavos: dinero(o.centavos), concepto: texto(o.concepto, 'en qué fue'), dia: fecha(o.dia), clave: clave(o.clave) };
      if (o.tipo === 'ingreso') cuentas.cobrar(m);
      else {
        if (o.categoria) m.categoria = categoria(o.categoria);
        if (!o.apartado) return void cuentas.gastar(m);
        if (libro.existe(m.clave)) return;
        const apartado = texto(o.apartado, 'el apartado');
        exigir(m.centavos <= (libro.apartado()[apartado] ?? 0), 'En ese apartado no hay tanto dinero');
        cuentas.gastarDe(apartado, m);
      }
    },
    ahorro(o) {
      const centavos = dinero(o.centavos, { negativo: true });
      const meta = cuentas.meta(texto(o.meta, 'la meta'));
      if (libro.existe(clave(o.clave))) return;
      exigir(centavos > 0 || -centavos <= (libro.apartado()[meta] ?? 0), 'Ahí no hay tanto dinero');
      libro.anotar({ tipo: 'ahorro', centavos, concepto: meta, dia: cuentas.hoy(), clave: clave(o.clave) });
    },
    prestamo(o) {
      exigir(['prestamo', 'deuda'].includes(o.tipo), 'Tipo inválido');
      libro.anotar({
        tipo: o.tipo,
        centavos: dinero(o.centavos, { negativo: true }),
        concepto: cuentas.persona(texto(o.persona, 'la persona')),
        dia: cuentas.hoy(),
        clave: clave(o.clave),
      });
    },
    editar(o) {
      const m = libro.uno(Number(o.id));
      exigir(m && ['gasto', 'ingreso'].includes(m.tipo), 'Ese movimiento ya no se puede editar');
      const datos = {
        centavos: dinero(o.centavos),
        concepto: texto(o.concepto, 'en qué fue'),
        categoria: m.tipo === 'gasto' ? categoria(o.categoria) : m.categoria,
        dia: fecha(o.dia),
      };
      exigir(cuentas.corregir(m, datos.centavos), 'En ese apartado no hay tanto dinero');
      libro.editar(m.id, datos);
    },
    sueldo(o) {
      const centavos = dinero(o.centavos, { cero: true });
      const siguiente = o.siguiente === undefined ? undefined : fecha(o.siguiente);
      exigir(!siguiente || Math.abs(diasEntre(cuentas.hoy(), siguiente)) <= 31, 'La próxima quincena debe estar cerca de hoy');
      cuentas.fijarSueldo(centavos, siguiente);
    },
    cobrar(o) {
      const s = libro.sueldo();
      exigir(s, 'Primero pon cuánto ganas');
      cuentas.cobrar({ centavos: s.centavos, concepto: 'quincena', dia: cuentas.hoy(), clave: clave(o.clave) });
    },
    borrar: (o) => void cuentas.borrar(Number(o.id)),
    saldo: (o) => void cuentas.fijarSaldo(dinero(o.centavos, { cero: true, negativo: true })),
    costo: (o) => libro.ajustar('costo', dinero(o.centavos, { cero: true })), // cero: volver al promedio
    meta(o) {
      const limite = fecha(o.limite);
      exigir(limite > cuentas.hoy(), 'La fecha debe ser futura');
      libro.fijarMeta({ nombre: cuentas.meta(texto(o.nombre, 'la meta')), centavos: dinero(o.centavos), limite });
    },
    borrarMeta: (o) => void libro.borrarMeta(texto(o.nombre)),
    limite: (o) => libro.fijarLimite(categoria(o.categoria), dinero(o.centavos, { cero: true })),
    pago(o) {
      exigir(Number.isInteger(o.dia) && o.dia >= 1 && o.dia <= 31, 'El día va del 1 al 31');
      cuentas.fijarPago({ nombre: texto(o.nombre, 'qué pago es'), centavos: dinero(o.centavos), dia: o.dia });
    },
    pagar(o) {
      const p = cuentas.pagos().find((x) => x.nombre === o.nombre);
      exigir(p, 'Ese pago ya no existe');
      cuentas.gastar({ centavos: p.centavos, concepto: p.nombre, dia: cuentas.hoy(), clave: clave(o.clave) });
    },
    borrarPago: (o) => void libro.borrarPago(texto(o.nombre)),
  };

  return {
    estado,
    ejecutar(o) {
      exigir(Object.hasOwn(ordenes, o?.orden ?? ''), 'Orden desconocida');
      ordenes[o.orden](o);
    },
    todos: () => libro.entre({ desde: '0000', hasta: '9999' }).map(({ clave: _, pago: __, ...m }) => m),
    /**
     * Pagos que vencen en dos días o menos, para las notificaciones de la app. Con
     * `sueldo`, también la quincena por confirmar (la app 1.0 no la sabe mostrar).
     */
    avisos({ sueldo = false } = {}) {
      const lista = cuentas.pagos().filter((p) => p.dias <= 2)
        .map(({ nombre, centavos, dias, vence }) => ({ tipo: 'pago', nombre, centavos, dias, vence }));
      const s = sueldo && cuentas.sueldo();
      if (s && s.dias <= 0) lista.push({ tipo: 'sueldo', nombre: 'quincena', centavos: s.centavos, dias: s.dias, vence: s.siguiente });
      return lista;
    },
  };
}
