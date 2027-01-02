'use strict';
/* =====================================================================
 *  49.0 · COMIDA MÁS FÁCIL (ideas de lo que contaron usuarios de otras apps de comida)
 *  - Buscador: sinónimos, plurales, errores de dedo, cantidades ("9 tenders") y plato en una línea.
 *  - Crear alimento sin código de barras y macros a mano sin perder el plato ni el horario.
 *  - Mi cocina: eliges lo que te gusta y consigues; el plan usa solo eso.
 *  - El plan se palomea alimento por alimento (Plan y Hoy). Igual cada día, o variado.
 *  - Porciones en gramos o con la mano, lista del súper, calendario de colores y rango del día.
 *  - Aviso si te estancas (el ajuste lo aceptas tú).
 *  Todo queda en DB.nutri y DB.days; lo palomeado es una comida normal con pl = "horario|papel".
 * ===================================================================== */

/* ---------- Buscador ---------- */
const NF_SYN = { jitomate: 'tomate', camote: 'batata boniato', ejote: 'judias verdes', champinon: 'hongos setas', cacahuate: 'mani', crema_cac: 'mantequilla de mani peanut butter', platano: 'banana', pina: 'ananas', papa: 'patata',
  elote: 'maiz', huevo: 'blanquillo', bistec: 'carne asada', whey: 'proteina en polvo', refresco: 'coca cola soda', pl_papas: 'papas a la francesa french fries patatas', aguacate: 'palta guacamole', calabacita: 'zucchini', fresa: 'frutilla',
  catsup: 'ketchup salsa de tomate', pl_hotcakes: 'pancakes', pl_dona: 'donut', tilapia: 'mojarra', frijol_n: 'judias alubias', pan_i: 'bimbo', pan: 'bimbo', pl_nuggets: 'fingers', pl_alitas: 'wings', griego: 'yoghurt', yogur: 'yoghurt', leche_d: 'light' };
const NF_STOP = new Set(['de', 'del', 'la', 'las', 'el', 'los', 'a', 'al', 'con', 'en', 'y', 'un', 'una', 'unos', 'unas']);
/* Los alimentos básicos de siempre salen antes que sus variantes ("huevo" antes que "huevo duro"). */
const NF_BASE = new Set(NF.slice(0, NF.findIndex(f => f[6] === 'rest' || f[6] === 'pla' || f[6] === 'emp')).map(f => f[0]).filter(id => !NF_MORE.some(f => f[0] === id)));
const nfNorm = s => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const nfStem = w => w.length < 5 ? w : w.endsWith('ces') ? w.slice(0, -3) + 'z' : w.replace(/es$|s$/, '');
const NF_QTY = /^\s*(\d+\s+\d\/\d|\d\/\d|\d+\s*½|\d+(?:[.,]\d+)?|½|medi[oa])\s*(g|gr|grs|gramos?|ml|pzas?|piezas?|tiras?|tazas?|cucharaditas?|cdtas?|cucharadas?|cdas?|rebanadas?|vasos?|latas?|scoops?|puños?|órdenes|orden(?:es)?|porción|porcion(?:es)?|unidades?)?(?![\wáéíóúñ])\s*(?:de\s+)?(.+)$/i;
/** "9 tenders" → { n: 9, u: '', q: 'tenders' } · "50g papas" → { n: 50, u: 'g', q: 'papas' } */
function nfQty(q) {
  const m = NF_QTY.exec(q || ''); if (!m) return null;
  const n = String(m[1]).replace('½', ' 1/2').replace(/medi[oa]/i, '1/2').trim().split(/\s+/).reduce((a, x) => { const [i, j] = x.replace(',', '.').split('/'); return a + (j ? i / j : Number(i)); }, 0); if (!(n > 0)) return null;
  let u = nfNorm(m[2]);
  u = /^(g|gr|grs|gramos?|ml)$/.test(u) ? 'g' : /^(pza|pieza|tira|unidad)/.test(u) ? 'pieza' : /^(cdta|cucharadita)/.test(u) ? 'cucharadita' : /^(cda|cucharada)/.test(u) ? 'cucharada' : u.replace(/ciones$/, 'cion').replace(/denes$/, 'den').replace(/s$/, '');
  return { n, u, q: m[3].trim() };
}
/** Cantidad escrita → unidad del alimento. */
function nfSel(f, Q) {
  if (f[9] && f[9].nu) return rsSel(f, Q);
  const U = Object.keys(f[8] || {}), has = re => U.find(k => re.test(nfNorm(k)));
  let u = null;
  if (Q.u === 'g') u = 'g';
  else if (Q.u === 'pieza') u = has(/pieza|tira/) || U[0];
  else if (Q.u) u = has(new RegExp('^' + Q.u + '(?![a-z])')) || has(new RegExp(Q.u + '(?![a-z])')) || U[0];
  else u = Q.n >= 20 ? 'g' : has(/^(pieza|tira|taco|rebanada|filete|bistec|scoop|lata|vaso|galleta)/) || U[0];
  if (!u) { u = 'g'; if (Q.u !== 'g' && Q.n < 20) return { id: f[0], u, n: 100 }; }
  return { id: f[0], u, n: Q.n };
}
function nfNear(a, b) {   // ¿a una letra de distancia?
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0, j = 0, d = 0;
  while (i < a.length && j < b.length) { if (a[i] === b[j]) { i++; j++; continue; } if (++d > 1) return false; if (a.length > b.length) i++; else if (b.length > a.length) j++; else if (a[i] === b[j + 1] && a[i + 1] === b[j]) { i += 2; j += 2; } else { i++; j++; } }
  return d + (a.length - i) + (b.length - j) <= 1;
}
function nfRank(q) {
  const raw = nfNorm(q).split(/[^a-z0-9ñ%/]+/).filter(Boolean), words = raw.filter(w => !NF_STOP.has(w)).map(nfStem); if (!words.length) return [];
  const s = nState(), known = new Set(s.favs.concat(s.recents.slice(0, 12).map(r => r.id))), full = raw.join(' ');
  const run = fuzzy => {
    const out = [];
    NF.forEach(f => {
      const name = nfNorm(f[1]), nt = name.split(/[^a-z0-9ñ%/]+/), al = nfNorm(((NF_X[f[0]] || [])[3] || '') + ' ' + (NF_SYN[f[0]] || '')), at = al.split(/\s+/), extra = nfNorm(f[7] + ' ' + NF_CATS[f[6]]);
      let sc = 0, viaAl = false;
      for (const w of words) {
        const v = nt.some(t => t.startsWith(w)) ? 3 : at.some(t => t.startsWith(w)) ? 2.6 : name.includes(w) ? 1 : extra.includes(w) ? 0.3 : fuzzy && w.length >= 5 && nt.concat(at).some(t => nfNear(w, nfStem(t))) ? 1.5 : 0;
        if (!v) return; if (v === 2.6) viaAl = true; sc += v;
      }
      sc = sc / words.length * 3;
      if (nfStem(nt[0]) === words[0]) sc += 2; else if (viaAl && at.some(t => nfStem(t) === words[0])) sc += 1.2;
      if (viaAl && al.includes(full)) sc += 1.5; if (name === full) sc += 3;
      if (f[6] === 'rest') sc -= 2.5; if (NF_BASE.has(f[0])) sc += 2.4; if (f[7] === 'crudo' && !/crud/.test(full)) sc -= 0.8; if (known.has(f[0])) sc += 1.5;
      out.push([sc - Math.min(1, name.length / 60), f]);
    });
    return out.sort((a, b) => b[0] - a[0]).map(x => x[1]);
  };
  const r = run(false); return r.length ? r : run(true);
}
nfSearch = function (q) {
  if (!nfNorm(q).trim()) return NF.slice();
  const last = String(q).split(',').map(x => x.trim()).filter(Boolean).pop() || '';
  const Q = nfQty(last); if (Q) { const r = nfRank(Q.q); if (r.length) return r; }
  return nfRank(last);
};
/** Plato en una línea: "9 tenders, 50 g papas a la francesa, 4 cucharadas bbq". */
function nfLine(q) {
  const P = String(q || '').split(',').map(x => x.trim()).filter(Boolean); if (P.length < 2) return null;
  return P.map(t => { const Q = nfQty(t), f = nfRank(Q ? Q.q : t)[0]; if (!f) return { t }; const sel = Q ? nfSel(f, Q) : { id: f[0], u: Object.keys(f[8] || {})[0] || 'g', n: Object.keys(f[8] || {})[0] ? 1 : 100 }; const g = Math.round((flUnits(f)[sel.u] || 1) * sel.n); return { t, f, sel, g, m: nfMacros(f, g) }; });
}

/* ---------- Etiquetas del alimento ---------- */
function nfTags(f) {
  const x = NF_X[f[0]], out = [], na = x ? x[1] : f[9] && f[6] === 'emp' ? f[9].na : f[9] && f[6] === 'rest' ? f[9].na == null || rsNoG(f) ? null : f[9].na * 100 / (Object.values(f[8])[0] || 100) : null;
  if (f[2] > 0 && f[3] * 4 / f[2] >= 0.2 && f[3] >= 5) out.push(['ok', 'Alto en proteína']);
  if (x && x[0] >= 6) out.push(['ok', 'Alto en fibra']);
  if (na != null && na >= 300) out.push(['warn', 'Alto en sodio']);
  return out;
}

/* ---------- Mi cocina ---------- */
/* id · en qué horarios va mejor: d desayuno, c comida, n cena, s snack */
const KC = {
  P: ['Proteínas', 'huevo:dcn clara:d pollo:cn muslo:cn pavo_p:cn jamon_pv:dns res_m:cn bistec:cn arrachera:c cerdo:cn tilapia:cn salmon:cn atun:cns sardina:cn camaron:cn panela:dns cottage:dns griego:ds whey:ds tofu:cn tempeh:cn'],
  C: ['Carbohidratos', 'avena:d tortilla:dcn tortilla_h:dcn pan_i:dn bolillo:dcn arroz:cn arroz_i:cn pasta:cn pasta_int:cn quinoa:cn papa:cn camote:cn frijol_n:dcn frijol_p:dcn lenteja:cn garbanzo:cn elote:cn granola:ds cereal_av:d arroz_inf:s'],
  V: ['Verduras', 'nopal:cn calabacita:cn brocoli:cn espinaca:cn ejote:cn lechuga:cn jitomate:cn zanahoria:cn pepino:cn champinon:cn coliflor:cn esparrago:cn chayote:cn jicama:cn pimiento:cn acelga:cn'],
  R: ['Frutas', 'platano:ds manzana:ds fresa:ds papaya:ds naranja:ds mango:ds pina:ds sandia:ds melon:ds uva:ds guayaba:ds arandano:ds pera:ds kiwi:ds durazno:ds mandarina:ds'],
  F: ['Grasas', 'aguacate:dcn aceite:cn almendra:ds cacahuate:ds nuez:ds crema_cac:ds pistache:ds nuez_ind:ds pepita:dcns chia:ds']
};
const KC_G = {}; Object.keys(KC).forEach(k => { KC_G[k] = KC[k][1].split(' ').map(x => x.split(':')).filter(([id]) => NF_BY[id]); });
['muslo', 'pavo_p', 'jamon_pv', 'sardina'].forEach(x => PLAN_MEAT.add(x));
['pasta_int', 'cereal_av'].forEach(x => NP_GLUTEN.add(x));
const KC_S = { des: 'd', com: 'c', cen: 'n', sna: 's' };
const kcSel = () => { const s = nState(); if (!Array.isArray(s.cocina)) s.cocina = []; return s.cocina; };
const kcBad = id => { const p = nState().plan.prefs || []; return (p.includes('veg') && PLAN_MEAT.has(id)) || (p.includes('nolac') && PLAN_DAIRY.has(id)) || (p.includes('nopork') && id === 'cerdo') || (p.includes('gluten') && NP_GLUTEN.has(id)) || (p.includes('lactosa') && NP_LACTOSE.has(id)); };
/** Opciones del plan con lo que marcaste; null si de ese grupo no marcaste nada. */
function kcOps(slot, role) {
  if (role === 'V' && slot === 'sna') return null;
  const sel = kcSel(); if (!sel.length) return null;
  const g = role === 'V' ? (slot === 'des' ? KC_G.R : KC_G.V) : role === 'C' && slot === 'sna' ? KC_G.R.concat(KC_G.C.filter(x => x[1].includes('s'))) : KC_G[role];
  const mine = g.filter(([id]) => sel.includes(id) && !kcBad(id)); if (!mine.length) return null;
  const fit = mine.filter(x => x[1].includes(KC_S[slot])); return (fit.length ? fit : mine).map(x => x[0]);
}
function openKitchen(back) {
  const sel = new Set(kcSel()), done = () => { const s = nState(); s.cocina = [...sel]; s.planOv = {}; saveData(); };
  openModal(`<div class="kc"><h3 style="margin:0 44px 4px 0">Mi cocina</h3><p class="small muted" style="margin:0 0 10px">Marca lo que te gusta y consigues fácil. Tu plan usará solo eso.</p>
    ${Object.keys(KC).map(k => `<div class="kc-h"><b>${KC[k][0]}</b><button class="linkish" data-kcall="${k}">Todas</button></div><div class="chips kc-c">${KC_G[k].map(([id]) => `<button class="chip-btn ${sel.has(id) ? 'on' : ''}" data-kc="${id}" aria-pressed="${sel.has(id)}">${esc(NF_BY[id][1].replace(/ \(.*\)| cocid[ao]| en hojuelas| de olla/g, ''))}</button>`).join('')}</div>`).join('')}
    <p class="small muted">Si dejas un grupo vacío, FIERRO propone por ti.</p>
    <button class="block" id="kc-ok">Listo</button><button class="ghost block" id="kc-x">← Volver</button></div>`, m => {
    const paint = () => $$('[data-kc]', m).forEach(b => { const on = sel.has(b.dataset.kc); b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
    $$('[data-kc]', m).forEach(b => b.onclick = () => { const id = b.dataset.kc; sel.has(id) ? sel.delete(id) : sel.add(id); paint(); });
    $$('[data-kcall]', m).forEach(b => b.onclick = () => { const L = KC_G[b.dataset.kcall].map(x => x[0]), all = L.every(x => sel.has(x)); L.forEach(x => all ? sel.delete(x) : sel.add(x)); paint(); });
    $('#kc-ok', m).onclick = () => { done(); toast('Tu plan ya usa tu cocina'); back ? back() : closeModal(); render(currentTab); };
    $('#kc-x', m).onclick = () => back ? back() : closeModal();
  });
}

/* ---------- Plan que se palomea ---------- */
const kcFix = date => nState().plan.fix || date;
function kcPlan(date) {
  const s = nState(), tg = targets(), slots = planSlots(s.plan.meals), W = { des: 0.25, com: 0.35, cen: 0.25, sna: 0.15 }, sum = slots.reduce((a, k) => a + W[k], 0);
  const n = {};
  return slots.map((k, i) => { const m = planMeal(k, i, W[k] / sum, tg, kcFix(date)); n[k] = (n[k] || 0) + 1; m.k = k + (n[k] > 1 ? n[k] : ''); return m; });
}
const kcKey = (m, it) => m.k + '|' + it.r;
const kcDone = (date, key) => ((DB.days[date] || {}).meals || []).find(x => x.pl === key);
const KC_HAND = {}; PL_HAND.forEach(([, L], i) => L.forEach(([id, , g]) => { KC_HAND[id] = [g, [['palma', 'palmas'], ['puño', 'puños'], ['puño', 'puños'], ['pulgar', 'pulgares']][i], i === 2 ? 2 : 1]; }));
/** "2 ⅓ piezas" (dos tercios) se leía como dos piezas y un tercio. */
function kcFrac(t) { return String(t).replace(/^(\d+) ([⅓½]) ([a-záéíóú]+?)s?$/, (_, n, f, u) => { const d = f === '½' ? 2 : 3, w = Math.floor(n / d), k = n % d; return `${w || ''}${k ? (d === 2 ? '½' : k === 1 ? '⅓' : '⅔') : ''} ${u}${n > d ? 's' : ''}`; }); }
/** "150 g" o "1½ palmas", según lo que elegiste. Lo que va por pieza se queda por pieza. */
function kcLabel(it) {
  const h = KC_HAND[it.id]; if (nState().plan.units !== 'mano' || !h || !/ g$/.test(it.label)) return it.label;
  const n = Math.max(0.5, Math.round(it.g / h[0] * h[2] * 2) / 2), w = Math.floor(n), t = (w || '') + (n % 1 ? '½' : '');
  return `${t} ${n > 1 ? h[1][1] : h[1][0]}`;
}
function kcAdd(date, m, it) {
  const e = day(date), f = NF_BY[it.id], s = nState(); e.meals = e.meals || [];
  e.meals.push({ name: `${nfName(f)} · ${it.label}`, p: it.m.p, c: it.m.c, f: it.m.f, s: 0, kcal: it.m.kcal, slot: m.slot, fid: it.id, g: it.g, t: Date.now(), pl: kcKey(m, it) });
  s.recents = [{ id: it.id, u: 'g', n: it.g, g: it.g }].concat(s.recents.filter(r => r.id !== it.id)).slice(0, 30);
}
function kcToggle(date, m, it) {
  const x = kcDone(date, kcKey(m, it));
  if (x) DB.days[date].meals.splice(DB.days[date].meals.indexOf(x), 1); else kcAdd(date, m, it);
  saveData(); vibrate(15);
}
function kcAll(date, m) {
  const left = m.items.filter(it => !kcDone(date, kcKey(m, it))); if (!left.length) return;
  left.forEach(it => kcAdd(date, m, it)); saveData();
  const keys = left.map(it => kcKey(m, it));
  snack(`✓ ${SLOTS[m.slot]} registrad${m.slot === 'sna' || m.slot === 'des' ? 'o' : 'a'}`, 'Deshacer', () => { const e = day(date); e.meals = e.meals.filter(x => !keys.includes(x.pl)); saveData(); renderFood(); });
}
const kcBox = (on, attr, name) => `<button class="kc-ck ${on ? 'on' : ''}" ${attr} role="checkbox" aria-checked="${!!on}" aria-label="${esc(name)}">${on ? ico('check', 16) : ''}</button>`;
/** Hoy: la comida que sigue, lista para palomear. */
function kcNow() {
  const t = todayStr(), L = kcPlan(t), ms = (DB.days[t] || {}).meals || [], now = slotNow(), ord = ['des', 'com', 'sna', 'cen'];
  const open = L.filter(m => m.items.some(it => !kcDone(t, kcKey(m, it))) && !ms.some(x => x.slot === m.slot && !x.pl));
  const m = open.find(x => x.slot === now) || open.find(x => ord.indexOf(x.slot) > ord.indexOf(now)) || null; if (!m) return '';
  return `<section class="nu-pmeal kc-now" data-kcm="${m.idx}"><div class="row spread"><h2>Tu plan · ${SLOTS[m.slot]}</h2><span class="small muted">${nKcal(m.tot.kcal)} kcal</span></div>
    ${m.items.map(it => { const x = kcDone(t, kcKey(m, it)); return `<div class="nu-pi ${x ? 'kc-on' : ''}">${kcBox(x, `data-kck="${kcKey(m, it)}"`, nfName(NF_BY[it.id]))}<span><b>${esc(x ? x.name.split(' · ')[0].replace(' (cocido)', '') : NF_BY[it.id][1])}</b><small>${x ? x.kcal : it.m.kcal} kcal</small></span><b class="kc-q">${esc(kcLabel(it))}</b></div>`; }).join('')}
    <div class="row kc-f"><button class="ghost" id="kc-plan">Ver mi plan</button><button class="secondary" id="kc-all">Comí todo</button></div></section>`;
}

/* ---------- Lista del súper ---------- */
/* De cocido a lo que compras (rendimiento típico de cocina). */
const KC_RAW = { arroz: 0.35, arroz_i: 0.38, pasta: 0.42, pasta_int: 0.42, quinoa: 0.36, frijol_n: 0.4, frijol_p: 0.4, lenteja: 0.4, garbanzo: 0.4 };
function kcShop(days) {
  const t = todayStr(), acc = {};
  for (let i = 0; i < days; i++) kcPlan(addDays(t, i)).forEach(m => m.items.forEach(it => { acc[it.id] = (acc[it.id] || 0) + it.g; }));
  const grp = id => Object.keys(KC_G).find(k => KC_G[k].some(x => x[0] === id)) || (NF_BY[id][6] === 'fru' ? 'R' : NF_BY[id][6] === 'ver' ? 'V' : NF_BY[id][6] === 'gra' ? 'F' : NF_BY[id][6] === 'cer' || NF_BY[id][6] === 'leg' ? 'C' : 'P');
  return Object.keys(acc).map(id => {
    const f = NF_BY[id], k = f[7] === 'cocido' ? KC_RAW[id] || (f[6] === 'prot' ? 1.35 : 1.1) : 1, g = acc[id] * k, pc = Object.entries(f[8] || {}).find(([u]) => /^(pieza|rebanada|scoop|lata)/.test(u));
    const q = pc && (/huevo|tortilla|pan|clara|atun|aguacate|sardina/.test(id) || f[6] === 'fru') ? `${Math.ceil(acc[id] / pc[1])} ${pc[0].split(' ')[0]}${Math.ceil(acc[id] / pc[1]) > 1 ? 's' : ''}` : g >= 1000 ? `${fmt(Math.ceil(g / 100) / 10, 1)} kg` : `${Math.ceil(g / 50) * 50} g`;
    return { id, n: f[1].replace(/ asada| cocida| \(escurrido\)/g, ''), q, k: grp(id), raw: k !== 1 };
  });
}
function openShop(back) {
  const s = nState(); let days = (s.lista && s.lista.days) || 7;
  const make = () => { s.lista = { t: todayStr(), days, items: kcShop(days), ok: {} }; saveData(); };
  const old = () => !s.lista || !Array.isArray(s.lista.items) || daysBetween(s.lista.t, todayStr()) >= s.lista.days;
  if (old()) make();
  const draw = () => openModal(`<div class="kc"><h3 style="margin:0 44px 4px 0">Lista del súper</h3><p class="small muted" style="margin:0 0 10px">Lo que pide tu plan desde el ${esc(shortDate(s.lista.t))}, para una persona.</p>
    <div class="seg">${[3, 7, 14].map(n => `<button data-shd="${n}" class="${s.lista.days === n ? 'on' : ''}">${n} días</button>`).join('')}</div>
    ${Object.keys(KC).map(k => { const L = s.lista.items.filter(x => x.k === k); return L.length ? `<div class="kc-h"><b>${KC[k][0]}</b></div>${L.map(x => `<div class="nu-pi ${s.lista.ok[x.id] ? 'kc-on' : ''}">${kcBox(s.lista.ok[x.id], `data-sh="${x.id}"`, x.n)}<span><b>${esc(x.n)}</b>${x.raw ? '<small>en crudo, aproximado</small>' : ''}</span><b class="kc-q">${esc(x.q)}</b></div>`).join('')}` : ''; }).join('')}
    <div class="row" style="gap:8px;margin-top:12px"><button class="secondary" id="sh-new" style="flex:1">Rehacer</button><button id="sh-copy" style="flex:1">Compartir</button></div><button class="ghost block" id="sh-x">← Volver</button></div>`, m => {
    $$('[data-shd]', m).forEach(b => b.onclick = () => { days = Number(b.dataset.shd); make(); draw(); });
    $$('[data-sh]', m).forEach(b => b.onclick = () => { const id = b.dataset.sh; if (s.lista.ok[id]) delete s.lista.ok[id]; else s.lista.ok[id] = 1; saveData(); const on = !!s.lista.ok[id]; b.classList.toggle('on', on); b.setAttribute('aria-checked', on); b.innerHTML = on ? ico('check', 16) : ''; b.closest('.nu-pi').classList.toggle('kc-on', on); });
    $('#sh-new', m).onclick = () => { make(); draw(); toast('Lista rehecha con tu plan de hoy'); };
    $('#sh-copy', m).onclick = () => {
      const text = 'Lista del súper\n' + s.lista.items.filter(x => !s.lista.ok[x.id]).map(x => `- ${x.n}: ${x.q}`).join('\n');
      if (navigator.share) navigator.share({ title: 'Lista del súper', text }).catch(() => {});
      else if (navigator.clipboard) navigator.clipboard.writeText(text).then(() => toast('Lista copiada: pégala en un mensaje'), () => toast('No se pudo copiar'));
      else toast('Este teléfono no deja copiar desde aquí');
    };
    $('#sh-x', m).onclick = () => back ? back() : closeModal();
  });
  draw();
}

/* ---------- Calendario de colores ---------- */
const KC_IN = 0.1, KC_NEAR = 0.2;
const kcRange = tg => [Math.round(tg.kcal * (1 - KC_IN) / 10) * 10, Math.round(tg.kcal * (1 + KC_IN) / 10) * 10];
function kcDay(d) {
  const x = nIntake(d); if (!x) return { d, k: 'no' };
  const mt = typeof mtRaw === 'function' && mtRaw(d), q = x.kcal / (mt ? mt.k : typeof mtBase === 'function' ? mtBase(targets).kcal : targets().kcal), r = Math.abs(q - 1); if (d === todayStr() && q < 1 - KC_IN) return { d, x, k: 'cur' }; return { d, x, k: r <= KC_IN ? 'in' : r <= KC_NEAR ? 'near' : 'far' };
}
let KC_M = 0, KC_SET = false;
function kcCal() {
  const t = todayStr(), b = parseDate(t.slice(0, 8) + '01'); b.setMonth(b.getMonth() + KC_M);
  const y = b.getFullYear(), mo = b.getMonth(), n = new Date(y, mo + 1, 0).getDate(), pad = (b.getDay() + 6) % 7, key = i => `${y}-${String(mo + 1).padStart(2, '0')}-${String(i).padStart(2, '0')}`;
  const D = Array.from({ length: n }, (_, i) => key(i + 1)).map(d => d > t ? { d, k: 'fut' } : kcDay(d)), c = k => D.filter(x => x.k === k).length;
  const name = b.toLocaleDateString('es-MX', { month: 'long', year: 'numeric' }), W = { in: 'en tu rango', near: 'cerca', far: 'lejos', no: 'sin registro', cur: 'en curso' };
  return `<div class="kc-cal"><div class="row spread"><button class="ghost" data-kcmo="-1" aria-label="Mes anterior">${ico('chevron-right', 18, 'kc-prev')}</button><b>${esc(name[0].toUpperCase() + name.slice(1))}</b><button class="ghost" data-kcmo="1" aria-label="Mes siguiente"${KC_M >= 0 ? ' disabled' : ''}>${ico('chevron-right', 18)}</button></div>
    <div class="kc-grid">${['L', 'M', 'M', 'J', 'V', 'S', 'D'].map(x => `<small>${x}</small>`).join('')}${'<i></i>'.repeat(pad)}${D.map(x => x.k === 'fut' ? `<span>${Number(x.d.slice(8))}</span>` : `<button class="${x.k}${x.d === t ? ' hoy' : ''}" data-kcd="${x.d}" aria-label="${esc(shortDate(x.d))}: ${W[x.k]}">${Number(x.d.slice(8))}</button>`).join('')}</div>
    <div class="kc-leg"><span><i class="in"></i>En rango ${c('in')}</span><span><i class="near"></i>Cerca ${c('near')}</span><span><i class="far"></i>Lejos ${c('far')}</span><span><i class="no"></i>Sin registro ${c('no')}</span></div>
    <p class="small muted" style="margin:8px 0 0">En rango es ±10 % de tu meta actual; cerca, ±20 %. Un día suelto no cambia nada: cuenta la semana.</p></div>`;
}
function openKcDay(d) {
  const x = nIntake(d), ms = (DB.days[d] || {}).meals || [], w = (DB.days[d] || {}).weight;
  openModal(`<h3 style="margin:0 44px 4px 0">${esc(d === todayStr() ? 'Hoy' : longDate(d))}</h3><p class="small muted" style="margin:0 0 10px">${x ? `${nKcal(x.kcal)} kcal · P ${Math.round(x.p)} · C ${Math.round(x.c)} · G ${Math.round(x.f)}` : 'Sin comidas registradas'}${w != null ? ` · ${fmt(w)} kg` : ''}</p>
    ${Object.keys(SLOTS).concat('otro').map(k => { const L = ms.filter(m => (m.slot || 'otro') === k); return L.length ? `<div class="kc-h"><b>${SLOTS[k] || 'Sin horario'}</b></div>${L.map(m => `<div class="nu-pi"><span><b>${esc(m.name)}</b></span><small>${m.kcal != null ? m.kcal : Math.round(cmKcal(m))} kcal</small></div>`).join('')}` : ''; }).join('')}
    <button class="secondary block" id="kd-add" style="margin-top:12px">Agregar comida a este día</button><button class="ghost block" id="kd-x">← Volver</button>`, m => {
    $('#kd-add', m).onclick = () => openFoodLog(d, slotNow()); $('#kd-x', m).onclick = () => closeModal();
  });
}

/* ---------- Macros a mano, sin perder el plato ---------- */
function openHandMacros() {
  const back = () => openModal('<div id="fl-root"></div>', flRender);
  openModal(`<h3 style="margin:0 44px 4px 0">Macros a mano</h3><p class="small muted" style="margin:0 0 10px">Se suma a tu plato de ${SLOTS[FL.slot].toLowerCase()}. Si lo comes seguido, mejor crea el alimento.</p>
    <label>Nombre<input id="hm-n" maxlength="50" value="${esc(FL.q)}" placeholder="Ej. Comida de restaurante"></label>
    <div class="grid2"><label>Proteína (g)<input id="hm-p" inputmode="decimal"></label><label>Carbohidratos (g)<input id="hm-c" inputmode="decimal"></label><label>Grasa (g)<input id="hm-f" inputmode="decimal"></label><label>Kcal (opcional)<input id="hm-k" inputmode="numeric"></label></div>
    <button class="block" id="hm-ok" style="margin-top:10px">Agregar al plato</button><button class="ghost block" id="hm-x">← Volver</button>`, m => {
    $('#hm-x', m).onclick = back;
    $('#hm-ok', m).onclick = () => {
      const v = k => Math.max(0, num($('#hm-' + k, m).value) || 0), p = v('p'), c = v('c'), f = v('f'), k = v('k') || Math.round(p * 4 + c * 4 + f * 9);
      if (!k) { toast('Escribe macros o kcal'); return; }
      FL.basket.push({ id: null, g: 0, u: 'g', n: 1, m: { kcal: Math.round(k), p, c, f }, label: $('#hm-n', m).value.trim() || 'Comida a mano' }); FL.q = ''; back();
    };
  });
}

/* ---------- Aviso si te estancas ---------- */
NOTIF_TYPES.plan = { ico: '🎯', name: 'Ajuste de tu plan', desc: 'Si tu peso no avanza como toca y conviene ajustar tus calorías', time: '10:00' };
NOTIF_ORDER.push('plan'); NOTIF_IDS.plan = 112;
/** Un aviso por propuesta; la misma no se repite antes de 14 días. */
function kcAdviceNotif(now) {
  const N = notifCfg(), T = N.types.plan; if (!N.on || !T.on || !nOn()) return null;
  const a = nAdvice(); if (!a || a.st !== 'adjust' || !a.delta) return null;
  const s = nState(), t = todayStr(), no = s.log.filter(l => l.applied === false).slice(-1)[0], fresh = N.advFor === a.title && N.advAt;
  if (no && no.why.endsWith(a.title) && daysBetween(no.date, t) < 14) return null;
  let at;
  if (fresh && N.advAt > now) at = N.advAt;
  else { if (fresh && now - N.advAt < 14 * 864e5) return null; at = atTime(t, T.time); if (at <= now + 60000) at = atTime(addDays(t, 1), T.time); }
  return inQuiet(at) ? null : { at, nid: NOTIF_IDS.plan, type: 'plan', title: '🎯 ' + a.title, text: `Propongo ${a.delta > 0 ? 'subir' : 'bajar'} ${Math.abs(a.delta)} kcal. Ábrelo y decide tú.`, tab: 'food', key: a.title };
}

/* ---------- Ganchos ---------- */
window.addEventListener('load', () => {
  const po = planOptions; planOptions = function (slot, role) { return kcOps(slot, role) || po.apply(this, arguments); };

  const pm = planMeal; planMeal = function () { const m = pm.apply(this, arguments); m.items.forEach(it => { it.label = kcFrac(it.label); }); return m; };
  const nq = nuQty; nuQty = function (u, n) { const t = nq.apply(this, arguments); return n === 1 ? t : t.replace(/ (chica|grande|mediana)$/, ' $1s'); };
  const rf = renderFood; renderFood = function () {
    const r = rf.apply(this, arguments), v = $('#view-food'), b = $('#nu-body', v);
    if (nutTab === 'plan' && b) ['#cd-open', '#beb-open'].forEach(q => { const e = $(q, v); if (e) b.append(e); });
    return r;
  };

  const br = buildReminders; buildReminders = function (now) {
    const out = br.apply(this, arguments);
    try { const x = kcAdviceNotif(now || Date.now()); if (x) { out.push(x); out.sort((a, b) => a.at - b.at); } } catch (e) { console.error(e); }
    return out;
  };
  const sr = syncReminders; syncReminders = function () {
    try { if (notifBridge()) { const x = kcAdviceNotif(Date.now()), N = notifCfg(); if (x && (N.advFor !== x.key || N.advAt !== x.at)) { N.advFor = x.key; N.advAt = x.at; saveData(); } } } catch (e) { console.error(e); }
    return sr.apply(this, arguments);
  };

  /* Registro */
  const fr = flRender; flRender = function () {
    const r = fr.apply(this, arguments), root = $('#fl-root'); if (!root) return r;
    const Q = FL.q && nfQty(String(FL.q).split(',').pop());
    if (Q) $$('[data-fid]', root).forEach(b => b.onclick = () => { FL.sel = nfSel(NF_BY[b.dataset.fid], Q); flRender(); });
    const L = nfLine(FL.q), ok = L && L.filter(x => x.f), list = $('.fl-list', root);
    if (L && list && !FL.sel) {
      list.insertAdjacentHTML('beforebegin', `<div class="fl-basket kc-line"><b>Entendí esto</b>${L.map(x => `<div class="fl-bi"><span>${x.f ? `${esc(nfName(x.f))} · ${esc(nuQty(x.sel.u, x.sel.n, x.g))}` : `No encontré «${esc(x.t)}»`}</span><small>${x.f ? x.m.kcal + ' kcal' : ''}</small></div>`).join('')}
        ${ok.length ? `<button class="block" id="kc-line">Agregar ${ok.length === 1 ? 'al plato' : `los ${ok.length} al plato`} · ${nKcal(ok.reduce((a, x) => a + x.m.kcal, 0))} kcal</button>` : ''}</div>`);
      const go = $('#kc-line', root); if (go) go.onclick = () => { ok.forEach(x => flAdd(x.sel.id, x.sel.u, x.sel.n)); FL.q = ''; flRender(); };
    }
    if (FL.sel) { const f = NF_BY[FL.sel.id], T = f ? nfTags(f) : [], pv = $('.fl-prev', root); if (T.length && pv) pv.insertAdjacentHTML('afterend', `<div class="kc-tags">${T.map(([k, n]) => `<span class="${k}">${n}</span>`).join('')}</div>`); }
    const man = $('#fl-manual', root);
    if (man) {
      man.textContent = 'Escribir macros a mano'; man.onclick = openHandMacros;
      man.insertAdjacentHTML('beforebegin', `<button class="secondary block" id="fl-new">${ico('plus', 18, 'lead')}Crear alimento</button>`);
      $('#fl-new', root).onclick = () => { const q = FL.q && !L ? (Q ? Q.q : FL.q) : ''; FL.q = ''; bcForm('mio_' + uid(), { n: q ? q[0].toUpperCase() + q.slice(1) : '' }, 'Copia los datos de la etiqueta. Queda en Mis productos y sale en el buscador.'); };
    }
    const q = $('#fl-q', root); if (q && !rsIn()) q.placeholder = 'Ej. 9 tenders, 50 g papas, bbq';
    const e = $('.fl-list > p', root); if (e && FL.q) e.textContent = 'Sin resultados. Prueba otra palabra, escanéalo o créalo aquí abajo.';
    if (FL.basket.some(b => !b.id)) { const k = $('#fl-keep', root); if (k) k.remove(); }
    return r;
  };
  const fc = flCommit; flCommit = function () { const r = fc.apply(this, arguments), s = nState(), n = s.recents.length; s.recents = s.recents.filter(x => x.id); if (s.recents.length !== n) saveData(); return r; };

  /* Plan */
  const np = nuPlan; nuPlan = function (el) {
    const date = todayStr(), s = nState(); np.call(this, el, kcFix(date)); if (!nOn()) return;
    const L = kcPlan(date), again = () => nuPlan(el), sum = $('.nu-sum', el), nSel = kcSel().length;
    let got = 0; L.forEach(m => m.items.forEach(it => { const x = kcDone(date, kcKey(m, it)); if (x) got += x.kcal; }));
    if (sum) sum.insertAdjacentHTML('afterend', `<div class="kc-prog"><span class="td-bar"><i style="--w:${Math.min(100, got / Math.max(1, targets().kcal) * 100)}%"></i></span><small>${got ? `Palomeado: ${nKcal(got)} kcal` : 'Palomea lo que vayas comiendo y se registra solo'}</small></div>
      <div class="kc-top"><button class="kit-item" id="kc-open">${ico('utensils', 22)}<span class="grow"><b>Mi cocina</b><small>${nSel ? nSel + ' alimentos' : 'Lo que te gusta'}</small></span></button>
      <button class="kit-item" id="kc-shop">${ico('clipboard-list', 22)}<span class="grow"><b>Súper</b><small>Tu lista</small></span></button></div>
      <details class="kc-set"${KC_SET ? ' open' : ''}><summary>Ajustar mi plan<small>${s.plan.meals} comidas · ${s.plan.units === 'mano' ? 'con la mano' : 'en gramos'} · ${s.plan.fix ? 'igual cada día' : 'distinto cada día'}</small></summary><div class="kc-setb">
        <div class="seg"><button data-kcu="g" class="${s.plan.units !== 'mano' ? 'on' : ''}">Gramos</button><button data-kcu="mano" class="${s.plan.units === 'mano' ? 'on' : ''}">Con la mano</button></div>
        <div class="seg"><button data-kcf="0" class="${s.plan.fix ? '' : 'on'}">Distinto cada día</button><button data-kcf="1" class="${s.plan.fix ? 'on' : ''}">Igual cada día</button></div></div></details>`);
    const set = $('.kc-setb', el); $$('.kc-set ~ *', el).some(x => { if (x.matches('.nu-pmeal')) return true; set.append(x); }); $('.kc-set', el).ontoggle = e => { KC_SET = e.target.open; };
    $('#kc-open', el).onclick = () => openKitchen(); $('#kc-shop', el).onclick = () => openShop();
    $$('[data-kcu]', el).forEach(b => b.onclick = () => { s.plan.units = b.dataset.kcu; saveData(); again(); });
    $$('[data-kcf]', el).forEach(b => b.onclick = () => { if (b.dataset.kcf === '1') { s.plan.fix = s.plan.fix || date; } else if (s.plan.fix) { s.planOv[date] = s.planOv[s.plan.fix] || {}; delete s.plan.fix; } saveData(); again(); });
    $$('.nu-pmeal', el).forEach((sec, i) => {
      const m = L[i]; if (!m) return; let left = 0;
      $$('.nu-pi', sec).forEach(row => {
        const sw = $('[data-swap]', row), role = sw && sw.dataset.swap.split('|')[1], it = m.items.find(x => x.r === role); if (!it) return;
        const x = kcDone(date, kcKey(m, it)); if (!x) left++;
        row.insertAdjacentHTML('afterbegin', kcBox(x, `data-kck="${kcKey(m, it)}"`, nfName(NF_BY[it.id])));
        if (x) { row.classList.add('kc-on'); const P = x.name.split(' · '); $('span b', row).textContent = P[0].replace(' (cocido)', ''); $('span small', row).textContent = `${ROLE_N[it.r]} · ${x.kcal} kcal`; sw.remove(); $('.nu-g', row).outerHTML = `<b class="kc-q">${esc(P.slice(1).join(' · '))}</b>`; }
        else { const f = NF_BY[it.id]; $('.nu-g b', row).textContent = kcLabel(it); $('span b', row).textContent = f[1]; $('span small', row).textContent = `${it.m.kcal} kcal${f[7] ? ' · ' + f[7] : ''}`; }
        $('[data-kck]', row).onclick = () => { kcToggle(date, m, it); keepScroll(again); };
      });
      const all = $('[data-plog]', sec); if (all) { all.textContent = left ? (left < m.items.length ? 'Registrar lo que falta' : 'Registrar esta comida') : '✓ Registrada'; all.disabled = !left; all.onclick = () => { kcAll(date, m); keepScroll(again); }; }
    });
  };

  /* Hoy */
  const ht = nuHoyTop; nuHoyTop = function () {
    let h = ht.apply(this, arguments); if (!nOn()) return h;
    try {
      const tg = targets(), [lo, hi] = kcRange(tg), k = dayTotals(todayStr()).kcal;
      h = h.replace(`objetivo ${nKcal(tg.kcal)}`, k >= lo && k <= hi ? 'ya estás en tu rango' : `<span style="white-space:nowrap">tu rango ${nKcal(lo)}–${nKcal(hi)}</span>`);
      h = h.replace(/<div class="nu-focus /, kcNow() + '<div class="nu-focus ');
    } catch (e) { console.error(e); }
    return h;
  };
  const bt = nuBindTop; nuBindTop = function (v) {
    const r = bt.apply(this, arguments), c = $('.kc-now', v);
    if (c) {
      const t = todayStr(), m = kcPlan(t).find(x => x.idx === Number(c.dataset.kcm));
      $$('[data-kck]', c).forEach(b => b.onclick = () => { kcToggle(t, m, m.items.find(it => kcKey(m, it) === b.dataset.kck)); keepScroll(renderFood); });
      $('#kc-all', c).onclick = () => { kcAll(t, m); keepScroll(renderFood); };
      $('#kc-plan', c).onclick = () => { nutTab = 'plan'; renderFood(); window.scrollTo(0, 0); };
    }
    return r;
  };

  /* Historial */
  const nh = nuHistorial; nuHistorial = function (el) {
    const r = nh.apply(this, arguments), a = $('.nu-row3', el); if (a) a.insertAdjacentHTML('afterend', kcCal());
    $$('[data-kcmo]', el).forEach(b => b.onclick = () => { KC_M = Math.min(0, KC_M + Number(b.dataset.kcmo)); keepScroll(() => nuHistorial(el)); });
    $$('[data-kcd]', el).forEach(b => b.onclick = () => openKcDay(b.dataset.kcd));
    return r;
  };
});
