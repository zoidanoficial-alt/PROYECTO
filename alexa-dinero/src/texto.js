import Alexa from 'ask-sdk-core';
import { CATEGORIAS, OTROS } from './categorias.js';

/** Minúsculas, sin acentos ni signos: "¡Súper!" -> "super" */
export const normalizar = (t) =>
  String(t ?? '')
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();

/** Forma para comparar: además ignora el plural ("taco" = "tacos"). */
export const raiz = (t) =>
  normalizar(t)
    .split(' ')
    .map((p) => (p.length > 3 ? p.replace(/s$/, '') : p))
    .join(' ');

/** "la renta" -> "renta" */
export const sinArticulo = (t) =>
  String(t).toLowerCase().trim().replace(/^(mi|mis|el|la|los|las|un|una|unos|unas) (?=.)/, '');

export const contiene = (frase, termino) => ` ${raiz(frase)} `.includes(` ${raiz(termino)} `);

const TERMINOS = Object.entries(CATEGORIAS)
  .flatMap(([categoria, terminos]) => terminos.map((termino) => ({ categoria, termino })))
  .sort((a, b) => b.termino.length - a.termino.length);

export const categoriaDe = (concepto) =>
  TERMINOS.find(({ termino }) => contiene(concepto, termino))?.categoria ?? OTROS;

/** "en comida" -> "Comida", solo si nombraron la categoría misma. */
export const categoriaNombrada = (dicho) =>
  [...Object.keys(CATEGORIAS), OTROS].find((c) => raiz(c) === raiz(dicho)) ?? null;

export const hablable = (t) => Alexa.escapeXmlCharacters([...String(t)].slice(0, 80).join(''));

/** Centavos -> "1500 pesos con 50 centavos" */
export function dinero(centavos) {
  const abs = Math.abs(centavos);
  const pesos = Math.floor(abs / 100);
  const resto = abs % 100;
  const de = pesos >= 1e6 && pesos % 1e6 === 0 ? ' de' : '';
  const p = `${pesos}${de} ${pesos === 1 ? 'peso' : 'pesos'}`;
  if (!resto) return p;
  const c = `${resto} ${resto === 1 ? 'centavo' : 'centavos'}`;
  return pesos ? `${p} con ${c}` : c;
}
