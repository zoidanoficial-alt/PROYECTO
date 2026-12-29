// Los números del método de 4 pasos. Son reglas generales del libro, no promesas.
import { raiz } from './texto.js';

export const EMERGENCIA = 'fondo de emergencia';
export const RETIRO = 'retiro';
export const GASTO_MAX = 80; // % del ingreso; el libro da 80-90 a ingresos bajos y 70-75 al resto
export const MESES_EMERGENCIA = 6; // el libro da de 6 a 12
export const RETIRO_MIN = 10; // % del ingreso; el libro compara 10 y 20
const VECES_LIBERTAD = 29; // costo anual, al suponer que después rinde 3.5%
const RENDIMIENTO = 0.07; // anual, mientras se junta

export const patrimonioLibre = (costoMensual) => costoMensual * 12 * VECES_LIBERTAD;

/** Años para juntarlo desde cero invirtiendo `ahorro`% del ingreso y viviendo del resto. */
export function aniosParaLibertad(ahorro) {
  const r = RENDIMIENTO / 12;
  const veces = (12 * VECES_LIBERTAD * (100 - ahorro)) / ahorro;
  return Math.round(Math.log(1 + veces * r) / Math.log(1 + r) / 12);
}

/** "mi fondo para emergencias" y "emergencia" son lo mismo; igual con el retiro. */
export function nombreMeta(dicho) {
  const r = raiz(dicho);
  if (/\bemergencia\b/.test(r)) return EMERGENCIA;
  if (/\b(retiro|jubilacion|jubilarme|retirarme|vejez)\b/.test(r)) return RETIRO;
  return String(dicho).toLowerCase().trim().replace(/^(mi|mis|el|la|los|las|un|una|unos|unas) (?=.)/, '');
}
