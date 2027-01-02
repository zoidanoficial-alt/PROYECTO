'use strict';
/* =====================================================================
 *  63.0 · Restaurantes: 1,179 productos más (investigación del equipo, 30 dic 2026)
 *  - restmx.js trae los datos por porción; aquí se convierten al formato de foods.js.
 *  - Cada producto dice de dónde sale: oficial de México, oficial de otro país o aproximado.
 *  - Si el restaurante no publica gramos, se registra por porción: nunca se muestra un peso inventado.
 *  - McDonald's y Domino's pasan de EE. UU. a México. Lo de EE. UU. que sí hace falta se queda con su etiqueta;
 *    lo demás sale de las listas, pero sigue en NF_BY para que tus registros y favoritos viejos funcionen.
 * ===================================================================== */
const RS_K = [['mx', 'Oficial México'], ['ext', 'Oficial de otro país'], ['est', 'Aproximado'], ['gen', 'Genérico']];
Object.assign(RST_SRC, {
  "McDonald's": "McDonald's México, datos de cada producto en mcdonalds.com.mx (dic. 2026). Los que dicen EE. UU. son de USDA: su dato mexicano tiene errores o no existe.",
  "Domino's": "Domino's México, calculadora nutrimental oficial (dic. 2026).",
  'Burger King': 'Comida: USDA, producto de EE. UU. Bebidas: aproximado. Burger King México solo publica calorías, sin proteína, y registrarlas así te descuadraría el día.',
  'Dairy Queen': 'Dairy Queen de EE. UU.: México no publica datos. Tamaño y receta pueden variar.',
  'Tim Hortons': 'Tim Hortons de Canadá: México no publica datos. Tamaño y receta pueden variar.',
  'Little Caesars': 'Little Caesars de EE. UU.: México no publica datos. La receta puede variar.',
  'Casa de Toño': 'Aproximado: el restaurante no publica datos. Se calculó por ingredientes con porciones supuestas y puede fallar 30 % o más.',
  'Sushi Roll': 'Aproximado: el menú sí publica gramos, pero no calorías. Se calculó por ingredientes y puede fallar 30 % o más.',
  'Mr. Sushi': 'Aproximado: no publica gramos ni calorías. Se usó una porción supuesta y puede fallar 30 % o más.',
  'La BTK': 'Aproximado: el menú (2022) publica casi todos los gramos, pero no calorías. Puede fallar 30 % o más.',
  'Cassava Roots': 'Muy aproximado: no publica nada, ni el tamaño del vaso. Úsalo solo como idea.'
});
/* Nombres nuevos de las listas que ya había. */
const RS_REN = { "Burger King (EE. UU.)": 'Burger King', "McDonald's (EE. UU.)": "McDonald's", "Domino's (EE. UU.)": "Domino's", 'Casa de Toño (genérico)': 'Tipo fonda (genérico)', 'Mr Sushi / Sushi Roll (genérico)': 'Sushi (genérico)', 'Monkeys Papas (genérico)': 'Papas (genérico)', 'Dairy Queen (genérico)': 'Helados (genérico)', "Chili's (genérico)": "Tipo Chili's (genérico)" };
/* De EE. UU. solo se queda lo que México no trae bien. */
const RS_SEC = { rmcd_filet_o_fish: 'Pollo', rmcd_quarter_pounder: 'Hamburguesas', rmcd_quarter_pounder_con_queso: 'Hamburguesas', rmcd_mcchicken_sandwich: 'Pollo', rmcd_huevo_mcmuffin: 'Desayunos', rmcd_mcflurry_con_oreo: 'Postres' };
const RS_US = new Set(Object.keys(RS_SEC));
{
  const drop = new Set();
  RST.forEach(f => {
    const old = f[9].ch, nu = RS_REN[old];
    f[9].k = /gen.rico/.test(old) ? 3 : /EE\. UU/.test(old) ? 1 : 0;
    if (!f[9].sec && RS_SEC[f[0]]) f[9].sec = RS_SEC[f[0]]; else if (old === 'Burger King (EE. UU.)') f[9].sec = 'Comida (EE. UU.)';
    if (nu) { if (!RST_SRC[nu]) RST_SRC[nu] = RST_SRC[old]; f[9].ch = nu; }
    if (/^rdom_/.test(f[0]) || (/^rmcd_/.test(f[0]) && !RS_US.has(f[0]))) drop.add(f);
  });
  for (const L of [NF, RST]) for (let i = L.length - 1; i >= 0; i--) if (drop.has(L[i])) L.splice(i, 1);
  Object.keys(RSX).forEach(ch => RSX[ch].forEach(([id, name, tag, sec, U, w, kcal, p, c, g, k, na, fb, nt]) => {
    const base = U[0][1], per = v => Math.round(v * 1e4 / base) / 100;
    const f = [id, ch + ' · ' + name, per(kcal), per(p), per(c), per(g), 'rest', tag, Object.fromEntries(U), { ch, sec, na, k, w, nt, nu: 1, fb: fb == null ? null : per(fb) }];
    RST.push(f); NF.push(f); NF_BY[id] = f;
  }));
}
RST_CHAINS.splice(0, RST_CHAINS.length, "McDonald's", "Domino's", 'Subway', "Carl's Jr.", 'Burger King', 'Casa de Toño', 'Sushi Roll', 'Mr. Sushi', 'La BTK', 'Little Caesars', 'Panda Express', 'Tim Hortons', 'Dairy Queen', 'Cassava Roots', 'Tipo fonda (genérico)', 'Sushi (genérico)', 'Papas (genérico)', 'Helados (genérico)', "Tipo Chili's (genérico)");

/* ---------- Porciones sin gramos y bebidas en ml ---------- */
const rsNoG = f => !!(f && f[9] && f[9].w === 0), rsMl = f => !!(f && f[9] && f[9].w === 2);
/** " (218 g)", " (355 ml)" o nada, si el restaurante no publica peso. */
const rsW = (f, g) => rsNoG(f) ? '' : `${Math.round(g)} ${rsMl(f) ? 'ml' : 'g'}`;
/** Lo guardado en gramos → la unidad correcta de este alimento. */
function rsUnit(f, u, n) {
  if (u !== 'g' || !f) return [u, n];
  return rsNoG(f) ? [Object.keys(f[8])[0], Math.round(n / Object.values(f[8])[0] * 100) / 100] : rsMl(f) ? ['ml', n] : [u, n];
}
const rsKind = f => f && f[9] && f[9].k != null ? `<em class="rx-k ${RS_K[f[9].k][0]}">${RS_K[f[9].k][1]}</em>` : '';
/** Cantidad escrita ("9 nuggets", "2 california roll") → unidad de un producto de restaurante. */
function rsSel(f, Q) {
  const K = Object.keys(f[8]), G = Object.values(f[8]), one = K.length > 1 ? K[1] : null, r = (u, n) => ({ id: f[0], u, n });
  if (Q.u === 'g') return rsNoG(f) ? r(K[0], 1) : r(rsMl(f) ? 'ml' : 'g', Q.n);
  if (Q.u === 'pieza') return r(one || K[0], Q.n);
  if (Q.u) return r(K.find(k => nfNorm(k).startsWith(Q.u)) || K[0], Q.n);
  if (one && Q.n > G[0] / G[1] / 3) return r(one, Q.n);
  return Q.n >= 20 ? (rsNoG(f) ? r(K[0], 1) : r(rsMl(f) ? 'ml' : 'g', Q.n)) : r(K[0], Q.n);
}

/* ---------- Pantallas (las usa nutriui.js) ---------- */
const rsOf = ch => RST.filter(f => f[9].ch === ch).sort((a, b) => (a[9].k === 1) - (b[9].k === 1));   // lo de México, primero
/** Dentro del restaurante no hace falta repetir su nombre en cada fila. */
const rsName = f => rsIn() && f[9] && f[9].ch === FL.chain ? nfName(f).replace(/^.*? · /, '') : nfName(f);
const rsSecs = L => [...new Set(L.map(f => f[9].sec))];
/** Lista de restaurantes: un toque y entras. */
function rsGrid() {
  return `<div class="rx-g">${RST_CHAINS.map(c => { const L = rsOf(c), k = [0, 0, 0, 0]; L.forEach(f => k[f[9].k]++); return `<button data-flc="${esc(c)}"><b>${esc(c.replace(' (genérico)', ''))}</b><small>${L.length} productos</small>${`<em class="rx-k ${RS_K[k.indexOf(Math.max(...k))][0]}">${RS_K[k.indexOf(Math.max(...k))][1]}</em>`}</button>`; }).join('')}</div>`;
}
/** Encabezado dentro de un restaurante: volver y secciones. */
function rsHead() {
  const S = rsSecs(rsOf(FL.chain));
  return `<div class="rx-h"><button class="ghost" id="rs-back" aria-label="Ver todos los restaurantes">${ico('arrow-left', 18)}</button><b>${esc(FL.chain)}</b></div>${!FL.q && S.length > 1 ? `<div class="chips fl-chains rs-secs" data-hscroll>${S.map(s => `<button class="chip-btn ${rsSec() === s ? 'on' : ''}" data-rss="${esc(s)}">${esc(s)}</button>`).join('')}</div>` : ''}`;
}
const rsSec = () => { const S = rsSecs(rsOf(FL.chain)); return S.includes(FL.sec) ? FL.sec : S[0]; };
const rsIn = () => FL.list === 'rest' && !!FL.chain;
