import { DIAS, FRECUENCIAS, PERIODOS } from './categorias.js';
import { normalizar } from './texto.js';

const DIA_MS = 86_400_000;
const iso = (d) => d.toISOString().slice(0, 10);

/** Fecha local "AAAA-MM-DD": un gasto de las 11 de la noche es de hoy, no de mañana en UTC. */
export function diaLocal(ms, zona) {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat('en-US', { timeZone: zona, year: 'numeric', month: '2-digit', day: '2-digit' })
      .formatToParts(ms)
      .map(({ type, value }) => [type, value]),
  );
  return `${p.year}-${p.month}-${p.day}`;
}

export const sumarDias = (dia, n) => iso(new Date(Date.parse(dia) + n * DIA_MS));

export const diasEntre = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / DIA_MS);

/** Mismo día (o el `d` pedido) `n` meses después; el 31 cae en el último día si el mes es corto. */
export function sumarMeses(dia, n, d = Number(dia.slice(8))) {
  const [a, m] = dia.split('-').map(Number);
  const ultimo = new Date(Date.UTC(a, m + n, 0)).getUTCDate();
  return iso(new Date(Date.UTC(a, m - 1 + n, Math.min(d, ultimo))));
}

/** La quincena que sigue a `dia`: los 15 y el último de cada mes. */
export function quincena(dia) {
  const ultimo = sumarMeses(dia, 0, 31);
  if (Number(dia.slice(8)) < 15) return `${dia.slice(0, 7)}-15`;
  return dia < ultimo ? ultimo : sumarMeses(dia, 1, 15);
}

/** El mes "AAAA-MM" completo. */
export const periodoMes = (mes) => ({ desde: `${mes}-01`, hasta: sumarMeses(`${mes}-01`, 0, 31) });

/** Meses que quedan, contando el empezado; nunca menos de uno. */
export function mesesHasta(desde, hasta) {
  let n = 1;
  while (sumarMeses(desde, n) < hasta) n += 1;
  return n;
}

/** Busca lo dicho en { nombre: [sinónimos] }. */
function reconocer(tabla, dicho) {
  const q = normalizar(dicho);
  return Object.keys(tabla).find((k) => [k, ...tabla[k]].some((v) => normalizar(v) === q)) ?? null;
}

export const frecuencia = (dicho) => reconocer(FRECUENCIAS, dicho);

/** "ayer" -> su fecha; cualquier otra cosa es hoy. */
export function diaDicho(dicho, hoy) {
  const atras = { ayer: 1, antier: 2 }[reconocer(DIAS, dicho)] ?? 0;
  return sumarDias(hoy, -atras);
}

/** Rango de fechas, ambas incluidas. null si no se reconoce lo dicho. */
export function periodo(dicho, hoy) {
  const nombre = reconocer(PERIODOS, dicho);
  const [a, m] = hoy.split('-').map(Number);
  const lunes = sumarDias(hoy, -((new Date(hoy).getUTCDay() + 6) % 7));
  const rangos = {
    hoy: [hoy, hoy],
    ayer: [sumarDias(hoy, -1), sumarDias(hoy, -1)],
    'esta semana': [lunes, hoy],
    'la semana pasada': [sumarDias(lunes, -7), sumarDias(lunes, -1)],
    'este mes': [`${hoy.slice(0, 7)}-01`, hoy],
    'el mes pasado': [iso(new Date(Date.UTC(a, m - 2, 1))), iso(new Date(Date.UTC(a, m - 1, 0)))],
    'este año': [`${a}-01-01`, hoy],
  };
  return nombre && { nombre, desde: rangos[nombre][0], hasta: rangos[nombre][1] };
}
