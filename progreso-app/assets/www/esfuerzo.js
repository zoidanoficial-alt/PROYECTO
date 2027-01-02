'use strict';
/* =====================================================================
 *  56.1 · LAS REPETICIONES TAMBIÉN CUENTAN
 *  Comentario de testers: las medallas por ejercicio solo miraban los kilos.
 *  1) "Peso × reps" por ejercicio: un nivel que se gana igual con mucho peso y pocas reps
 *     que con menos peso y más reps. Nivel = peso × (1 + (reps − 1) / 30), hasta 30 reps.
 *     Es una equivalencia para comparar series, no tu 1RM.
 *  2) "Series con esfuerzo" por músculo: series a 0–3 reps del fallo (RIR anotado).
 *     Llegar al fallo no vale más que dejar 3: así no se premia pasarse.
 *  3) El % de mejora también se gana en series de más de 12 reps, comparadas entre sí.
 *  4) El récord de reps tiene su pantalla (también en peso corporal, que nunca la tenía).
 *  Va después de vitrina.js: amplía el catálogo antes de armarlo.
 * ===================================================================== */
const EQ_MAX = 30, EQ_HARD = 3;
const eqLvl = (w, r) => (w || 0) * (1 + (Math.min(r, EQ_MAX) - 1) / 30);
/** Reps que hacen falta con w kg para llegar al nivel K (null si pasan de 30). */
function eqReps(w, K) { if (!(w > 0)) return null; const r = Math.max(1, Math.ceil(30 * (K / w - 1) + 1 - 1e-6)); return r <= EQ_MAX ? r : null; }
const eqKg = (r, K) => K / (1 + (Math.min(r, EQ_MAX) - 1) / 30);
const eqKey = ex => Object.keys(MD_LIFTS).find(k => MD_LIFTS[k].ex.includes(ex));

MD_CATS.eq = { n: 'Peso × reps', ico: 'zap', shape: 'hex', rib: '#ff7a59' };
MD_CATS.esf = { n: 'Series con esfuerzo', ico: 'flame', shape: 'oct', rib: '#ffb84d' };
// Arriba en el estante: son las que se ganan con cualquier rango de reps.
{ const c = (SHELVES.find(x => x.k === 'gym') || { cats: [] }).cats; c.splice(c.indexOf('fuerza'), 0, 'esf', 'eq'); }
MD_CAT = null;

const eqCat0 = mdCatalog;
mdCatalog = function () {
  if (MD_CAT) return MD_CAT;
  const out = eqCat0(), add = (list, mk) => list.forEach((x, i) => out.push(Object.assign({ tier: Math.min(5, Math.floor(i / list.length * 6)), ord: i, dir: 'up', goal: x, score: x }, mk(x))));
  Object.keys(MD_LIFTS).forEach(k => { const L = MD_LIFTS[k];
    add(L.kg, kg => ({ id: `eq-${k}-${kg}`, n: `${L.n} · nivel ${kg}`, d: `Una serie de ${L.n.toLowerCase()} que valga ${kg} contando peso y repeticiones${L.per ? ' (peso ' + L.per + ')' : ''}.`, lab: String(kg), sub: 'PESO×REPS', stat: 'eqMax', arg: k, cat: 'eq', fam: 'eq-' + k, ico: MD_CATS.eq.ico })); });
  Object.keys(GROUPS).forEach(g => add([10, 25, 50, 100, 250, 500, 1000, 2000], n => ({ id: `esf-${g}-${n}`, n: `${GROUPS[g]} · ${n.toLocaleString('es-MX')} series con esfuerzo`, d: `Suma ${n.toLocaleString('es-MX')} series de ${GROUPS[g].toLowerCase()} que terminaste con ${EQ_HARD} reps o menos en reserva, según el esfuerzo que anotas.`, lab: n >= 1000 ? n / 1000 + 'k' : String(n), sub: 'CON ESFUERZO', stat: 'hardMg', arg: g, cat: 'esf', fam: 'esf-' + g, ico: MD_CATS.esf.ico })));
  return out;
};

const eqCtx0 = mdCtx;
mdCtx = function () {
  const c = eqCtx0(), t = todayStr(), old = addDays(t, -84), recent = addDays(t, -28), of = {}, hiOld = {}, hiNow = {};
  Object.keys(MD_LIFTS).forEach(k => MD_LIFTS[k].ex.forEach(e => { of[e] = k; }));
  c.eqMax = {}; c.hardMg = {};
  DB.lifts.forEach(l => {
    if (!(l.r > 0)) return;
    if (l.rir != null && l.rir <= EQ_HARD) { const g = exInfo(l.ex).g; c.hardMg[g] = (c.hardMg[g] || 0) + 1; }
    const k = of[l.ex]; if (!k) return;
    const v = eqLvl(l.w, l.r); c.eqMax[k] = Math.max(c.eqMax[k] || 0, v);
    if (l.r > 12) { if (l.date <= old) hiOld[k] = Math.max(hiOld[k] || 0, v); if (l.date > recent) hiNow[k] = Math.max(hiNow[k] || 0, v); }
  });
  // Mejora en reps altas: solo contra otras series de más de 12, para no comparar peras con manzanas
  Object.keys(hiOld).forEach(k => { if (hiOld[k] && hiNow[k]) c.liftGain[k] = Math.max(c.liftGain[k] || 0, (hiNow[k] / hiOld[k] - 1) * 100); });
  return c;
};

const eqGrp0 = vtGroupOf; vtGroupOf = m => m.cat === 'eq' ? MD_LIFTS[m.arg].mg || 'gen' : m.cat === 'esf' ? m.arg : eqGrp0(m);
const eqFam0 = vtFamName; vtFamName = (f, m) => m.cat === 'eq' ? MD_LIFTS[m.arg].n + ' · peso y reps juntos' : m.cat === 'esf' ? 'A 3 reps o menos del fallo' : eqFam0(f, m);

/** Última serie de cualquiera de los ejercicios de la familia (para decir "te faltan 2 reps con 60 kg"). */
function eqLast(k, ex) { let b = null; DB.lifts.forEach(l => { if ((ex ? l.ex === ex : MD_LIFTS[k].ex.includes(l.ex)) && l.w > 0 && l.r > 0 && !l.odd) { if (!b || l.date > b.date || (l.date === b.date && eqLvl(l.w, l.r) > eqLvl(b.w, b.r))) b = l; } }); return b; }
/** Lo que falta, en reps si están a la mano y si no en peso. */
function eqMiss(m, ex) {
  const l = eqLast(m.arg, ex); if (!l) return 'anota tu primera serie';
  const u = unitFor(l.ex), n = eqReps(l.w, m.goal);
  if (n && n <= l.r) return `con ${wFmt(l.w, u)} × ${n}`;
  if (n && n - l.r <= 8) return `${n - l.r === 1 ? 'falta 1 rep' : `faltan ${n - l.r} reps`} con ${wFmt(l.w, u)}`;
  const st = u === 'lb' ? 5 : 2.5; return `${wFmt(toKg(Math.ceil(fromKg(eqKg(l.r, m.goal), u) / st - 1e-6) * st, u), u)} × ${l.r}`;
}
/** Combinaciones que ganan la medalla: todas valen lo mismo. */
function eqTable(m) {
  const l = eqLast(m.arg), u = l ? unitFor(l.ex) : unitFor(MD_LIFTS[m.arg].ex[0]), st = u === 'lb' ? 5 : m.goal < 30 ? 1 : 2.5, seen = new Set();
  return [1, 5, 8, 12, 15, 20].map(r => { const w = Math.ceil(fromKg(eqKg(r, m.goal), u) / st - 1e-6) * st, k = toKg(w, u); if (seen.has(w)) return ''; seen.add(w); return `<span><b>${wFmt(k, u)}</b><small>× ${r}</small></span>`; }).join('');
}

/** Récord de reps: la misma fiesta que el de fuerza. */
function openRepsPR(set) {
  const u = unitFor(set.ex), id = EX_PHOTO[set.ex], by = {}, bw = !(set.w > 0), u0 = set.w - 0.01;
  const sec = typeof RQ_SEC !== 'undefined' && RQ_SEC.test(set.ex), un = sec ? 'segundos' : 'reps';
  DB.lifts.filter(l => l.ex === set.ex && l.w >= u0 && l.r > 0 && !l.odd && l.t <= set.t).forEach(l => { by[l.date] = Math.max(by[l.date] || 0, l.r); });
  const pts = Object.keys(by).sort().slice(-12).map(d => ({ date: d, y: by[d] })), prev = Math.max(0, ...DB.lifts.filter(l => l.ex === set.ex && l.id !== set.id && l.w >= u0 && !l.odd && l.t < set.t).map(l => l.r));
  openModal(`<div class="pr-cel"><div class="pr-rays"></div>
    <div class="eq-badge">${ico('trophy', 46)}</div>
    <h3>¡Nuevo récord de ${un}!</h3>
    <div class="pr-box" ${id ? `style="--bg:url(img/ex/${id}-1.webp)"` : ''}>
      <div class="pr-ex">${esc(set.ex.toUpperCase())}</div><div class="small" style="opacity:.85">${bw ? 'Con tu peso corporal' : 'Con ' + wFmt(set.w, u)}</div>
      <div class="pr-val"><b>${set.r}</b><span>${un}${prev ? ` · antes ${prev}` : ''}</span></div>
      ${pts.length > 1 ? '<canvas class="chart" id="pr-chart" style="height:150px"></canvas>' : ''}
    </div><button class="block" id="pr-ok" style="margin-top:14px">¡Vamos! 💪</button></div>`, m => {
    $('#pr-ok', m).onclick = closeModal;
    setTimeout(() => { const c = $('#pr-chart', m); if (c) drawChart(c, { series: [{ points: pts, color: pal().b, dots: true, r: 4, width: 3 }], yDec: 0, minPad: 2 }); burst($('#modal')); }, 80);
  });
  vibrate(200);
}
/** El récord que enseña el resumen: el de reps si la serie fue de 8 o más, o si no hubo de fuerza. */
function eqBestPR(sets) {
  const A = DB.achievements.filter(a => a.pr).map(a => ({ k: a.id.split('-').pop(), l: sets.find(l => a.id.startsWith('pr-' + l.id + '-')) })).filter(x => x.l);
  const reps = A.filter(x => x.k === 'reps').sort((a, b) => b.l.r - a.l.r), str = A.find(x => x.k === '1rm') || A.find(x => x.k === 'peso');
  const r = reps.find(x => x.l.r >= 8) || (!str && reps[0]);
  return r ? { reps: true, l: r.l } : str ? { l: str.l } : null;
}

window.addEventListener('load', () => {
  // Lo que ya habías ganado con tu historial se guarda sin lluvia de avisos.
  try { const st = mdState(); if (!st.eq561) { st.eq561 = 1; st.first = true; } } catch (e) { console.error(e); }
  const om = openMedal; openMedal = function (id) {
    om(id); const m = mdCatalog().find(x => x.id === id), p = $('#modal .md-detail > p'); if (!m || !p) return;
    if (m.cat === 'eq') p.insertAdjacentHTML('afterend', `<div class="eq-tbl"><small>CUALQUIERA DE ESTAS SERIES LA GANA</small><div>${eqTable(m)}</div></div>${mdState().got[m.id] ? '' : `<p class="small muted" style="margin:6px 0 14px">Tu última serie: ${esc(eqMiss(m))}.</p>`}`);
    if (m.cat === 'esf') p.insertAdjacentHTML('afterend', '<p class="small muted" style="margin:6px 0 14px">Cuentan igual al fallo que con 3 en reserva, con poco o mucho peso.</p>');
  };
  const mr = mdRecords; mdRecords = function (el) {
    const r = mr(el); if (!mdRecEx) return r;
    const L = DB.lifts.filter(l => l.ex === mdRecEx && l.r > 0 && l.w > 0 && !l.odd), b = L.reduce((a, l) => !a || eqLvl(l.w, l.r) > eqLvl(a.w, a.r) ? l : a, null), box = $('.nu-row3', el);
    if (b && box) box.insertAdjacentHTML('afterend', `<p class="small eq-best">${ico('zap', 15)}<span>Tu mejor serie contando peso y reps: <b>${wFmt(b.w, unitFor(b.ex))} × ${b.r}</b> · ${shortDate(b.date)}</span></p>`);
    return r;
  };
});
