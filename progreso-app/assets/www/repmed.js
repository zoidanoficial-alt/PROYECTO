'use strict';
/* =====================================================================
 *  67.0 · MEDALLAS POR REPETICIONES, CON MUCHO O CON POCO PESO
 *  Pedido del dueño: "entre más repeticiones, con mucho o poco peso, también debe haber medalla" y "son pocas".
 *  Había 1,810, pero casi todas salían de 21 ejercicios. Ahora CUALQUIER ejercicio que hagas (también los tuyos) tiene:
 *   · Reps en una serie, con el peso que sea · Reps en total · Las veces que superas tus propias reps.
 *  Y por músculo: series pesadas (8 reps o menos), medias (9–15) y ligeras (16 o más). Valen lo mismo, porque el músculo
 *  crece parecido si la serie termina cerca del límite (López 2021, Currier 2023). Por eso una serie que te sobró no cuenta.
 *  Las de un solo día o semana tienen tope: no se premia pasarse.
 *  2) Bajar de grasa usa las mismas repeticiones que ganar músculo (Carlson 2022; PDF "Peso o repeticiones", 30 dic 2026).
 *  3) Si te sobraron 4 reps o más, la sesión te lo dice en la siguiente serie, no hasta otro día.
 * ===================================================================== */
const RM_HARD = 3, RM_ZN = { p: ['pesadas', '8 repeticiones o menos'], m: ['medias', 'de 9 a 15 repeticiones'], l: ['ligeras', '16 repeticiones o más'] };
const RM_SET = [10, 12, 15, 20, 25, 30, 35, 40, 50, 60, 75, 100], RM_TOT = [50, 100, 250, 500, 1000, 2500, 5000, 10000], RM_UP = [1, 3, 5, 10, 20, 30, 50];
const rmZone = r => r <= 8 ? 'p' : r <= 15 ? 'm' : 'l';
const rmSlug0 = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const RM_SL = {}; let RM_SN = 0;
/** Nombre corto y único: dos ejercicios que solo cambian en paréntesis no comparten medallas. */
function rmSlug(n) {
  const K = Object.keys(EX); if (K.length !== RM_SN) { const seen = {}; K.forEach(x => { const k = rmSlug0(x); seen[k] = (seen[k] || 0) + 1; RM_SL[x] = seen[k] > 1 ? k + '-' + seen[k] : k; }); RM_SN = K.length; }
  return RM_SL[n] || rmSlug0(n);
}
const rmTimed = n => /^(plancha|hollow|l-sit)/i.test(n);   // se miden en segundos, no en reps
const rmOk = l => l.r > 0 && !rmTimed(l.ex) && (l.rir == null || l.rir <= RM_HARD);
const rmN = n => n.toLocaleString('es-MX');

MD_CATS.rpx = { n: 'Reps por ejercicio', ico: 'repeat', shape: 'circle', rib: '#c6f432' };
MD_CATS.zona = { n: 'Pesado, medio y ligero', ico: 'layers', shape: 'oct', rib: '#7dd3fc' };
MD_CATS.rses = { n: 'Reps en un día y en la semana', ico: 'flame', shape: 'star', rib: '#ff7a59' };
if (typeof ICONS_L === 'object' && !ICONS_L.repeat) ICONS_L.repeat = '<path d="m17 2 4 4-4 4"/><path d="M3 11v-1a4 4 0 0 1 4-4h14"/><path d="m7 22-4-4 4-4"/><path d="M21 13v1a4 4 0 0 1-4 4H3"/>';
(SHELVES.find(x => x.k === 'gym') || { cats: [] }).cats.unshift('rpx', 'zona', 'rses');

/** Ejercicios con medallas propias: los que ya hiciste y los de tu semana o tu sesión. */
const RM = { key: '', list: [] };
function rmList() {
  const L = DB.lifts, plan = planBase().map(id => workoutById(id)).filter(Boolean), s = activeSession();
  const key = [L.length, L.length ? L[L.length - 1].id : '', plan.map(w => w.id + w.ex.length).join(), s ? sessionExercises(s).map(e => e[0]).join() : ''].join('|');
  if (key !== RM.k0) { RM.k0 = key; RM.list = [...new Set(L.map(l => l.ex).concat(plan.flatMap(w => w.ex.map(e => e[0])), s ? sessionExercises(s).map(e => e[0]) : []))].filter(n => EX[n] && !rmTimed(n)).sort(); RM.key = RM.list.join('|'); }
  return RM.list;
}
const rmCat0 = mdCatalog; MD_CAT = null;
mdCatalog = function () {
  const names = rmList(); if (MD_CAT && RM.built === RM.key) return MD_CAT;
  MD_CAT = null; const out = rmCat0(); RM.built = RM.key;
  const add = (cat, fam, list, mk) => list.forEach((x, i) => out.push(Object.assign({ cat, fam, goal: x, score: x, ord: i, dir: 'up', tier: Math.min(5, Math.floor(i / list.length * 6)), ico: MD_CATS[cat].ico, lab: x >= 1000 ? x / 1000 + 'k' : String(x) }, mk(x))));
  names.forEach(n => { const k = rmSlug(n), low = n.toLowerCase();
    if (!mxBw(n)) add('rpx', 'xs-' + k, RM_SET, x => ({ id: `xs-${k}-${x}`, n: `${n} · ${x} reps en una serie`, d: `Haz ${x} repeticiones seguidas de ${low}, con el peso que sea, terminando a ${RM_HARD} o menos de no poder más.`, sub: 'SEGUIDAS', stat: 'rmSet', arg: n }));
    add('rpx', 'xt-' + k, RM_TOT, x => ({ id: `xt-${k}-${x}`, n: `${n} · ${rmN(x)} reps en total`, d: `Suma ${rmN(x)} repeticiones de ${low}, con mucho o con poco peso.`, sub: 'EN TOTAL', stat: 'rmTot', arg: n }));
    add('rpx', 'xu-' + k, RM_UP, x => ({ id: `xu-${k}-${x}`, n: `${n} · superaste tus reps ${x === 1 ? 'una vez' : x + ' veces'}`, d: `En ${x} ${x === 1 ? 'entreno' : 'entrenos'}, haz más repeticiones que tu mejor marca con ese mismo peso en ${low}.`, lab: '+' + x, sub: 'SUPERADAS', stat: 'rmUp', arg: n }));
  });
  Object.keys(GROUPS).forEach(g => Object.keys(RM_ZN).forEach(z => add('zona', `z${z}-${g}`, [5, 15, 30, 60, 120, 250, 500], x => ({ id: `z${z}-${g}-${x}`, n: `${GROUPS[g]} · ${x} series ${RM_ZN[z][0]}`, d: `Suma ${x} series de ${GROUPS[g].toLowerCase()} de ${RM_ZN[z][1]}, terminadas a ${RM_HARD} o menos de no poder más.`, sub: RM_ZN[z][0].toUpperCase(), stat: 'rmZona', arg: z + g }))));
  add('zona', 'zall', [1, 3, 5, 8, 10], x => ({ id: `zall-${x}`, n: `Todoterreno · ${x} ${x === 1 ? 'músculo' : 'músculos'}`, d: `Haz 5 series pesadas, 5 medias y 5 ligeras en ${x} ${x === 1 ? 'músculo' : 'músculos distintos'}.`, sub: 'TODOTERRENO', stat: 'rmAll' }));
  add('rses', 'rday', [75, 100, 150, 200, 250, 300, 400, 500], x => ({ id: `rday-${x}`, n: `${x} reps en un entreno`, d: `Haz ${x} repeticiones en un solo entreno, sumando todos los ejercicios.`, sub: 'EN UN DÍA', stat: 'rmDay' }));
  add('rses', 'rweek', [200, 300, 500, 750, 1000, 1250, 1500, 2000], x => ({ id: `rweek-${x}`, n: `${rmN(x)} reps en una semana`, d: `Haz ${rmN(x)} repeticiones de lunes a domingo.`, sub: 'EN LA SEMANA', stat: 'rmWeek' }));
  add('rses', 'rup', [1, 5, 10, 25, 50, 100, 250, 500], x => ({ id: `rup-${x}`, n: `Superaste tus reps ${x === 1 ? 'por primera vez' : x + ' veces'}`, d: `Suma ${x} ${x === 1 ? 'vez' : 'veces'} en que haces más reps que antes con el mismo peso, en cualquier ejercicio.`, lab: '+' + x, sub: 'SUPERADAS', stat: 'rmUpAll' }));
  return MD_CAT = out;
};
const rmCtx0 = mdCtx;
mdCtx = function () {
  const c = rmCtx0(), set = {}, tot = {}, up = {}, zona = {}, day = {}, week = {}, best = {}; let upAll = 0;
  const L = DB.lifts.filter(l => l.r > 0 && !l.odd && !rmTimed(l.ex)).sort((a, b) => a.t - b.t), by = {};
  L.forEach(l => {
    const sid = l.sid || l.date, wk = addDays(l.date, -weekdayIdx(l.date));
    tot[l.ex] = (tot[l.ex] || 0) + l.r; day[sid] = (day[sid] || 0) + l.r; week[wk] = (week[wk] || 0) + l.r;
    if (rmOk(l)) { set[l.ex] = Math.max(set[l.ex] || 0, l.r); const k = rmZone(l.r) + exInfo(l.ex).g; zona[k] = (zona[k] || 0) + 1; }
    const e = by[l.ex] = by[l.ex] || []; let q = e[e.length - 1]; if (!q || q.sid !== sid) e.push(q = { sid, s: [] }); q.s.push(l);
  });
  Object.keys(by).forEach(ex => { const top = [];   // [peso, reps] de entrenos anteriores
    by[ex].forEach(q => { const won = q.s.some(l => { const p = top.reduce((a, [w, r]) => w >= (l.w || 0) - 0.01 ? Math.max(a, r) : a, 0); return p > 0 && l.r > p; }); if (won) { up[ex] = (up[ex] || 0) + 1; upAll++; }
      q.s.forEach(l => { const t = top.find(x => Math.abs(x[0] - (l.w || 0)) < 0.01); if (t) t[1] = Math.max(t[1], l.r); else top.push([l.w || 0, l.r]); }); }); });
  const mx = o => Object.values(o).reduce((a, x) => Math.max(a, x), 0);
  Object.assign(c, { rmSet: set, rmTot: tot, rmUp: up, rmZona: zona, rmDay: mx(day), rmWeek: mx(week), rmUpAll: upAll, rmAll: Object.keys(GROUPS).filter(g => ['p', 'm', 'l'].every(z => (zona[z + g] || 0) >= 5)).length });
  return c;
};
const rmGrp0 = vtGroupOf; vtGroupOf = m => m.cat === 'rpx' ? exInfo(m.arg).g : m.cat === 'zona' ? m.arg ? m.arg.slice(1) : 'gen' : rmGrp0(m);
const rmFam0 = vtFamName; vtFamName = (f, m) => m.cat === 'zona' ? m.arg ? `Series ${RM_ZN[m.arg[0]][0]} · ${RM_ZN[m.arg[0]][1]}` : 'Todoterreno' : m.cat === 'rpx' ? { xs: 'En una serie, con el peso que sea', xt: 'En total', xu: 'Más reps que antes con el mismo peso' }[f.slice(0, 2)] : rmFam0(f, m);

/* ---------- La siguiente medalla de cada ejercicio ---------- */
const rmNext0 = mxNext;
mxNext = function (name) {
  const L = rmNext0(name).filter(r => !/^rw-/.test(r.m.fam)), X = mxCtx(), k = rmSlug(name), nx = f => { const F = X.fam[f], m = F && F.find(x => !X.st.got[x.id]); return m ? { m, p: mdProgress(m, X.c), v: mdVal(m, X.c) || 0, ex: name } : null; };
  const R = ['xs-', 'xu-', 'xt-'].map(f => nx(f + k)).filter(Boolean).sort((a, b) => b.p - a.p)[0]; if (!R) return L.slice(0, 2);
  const main = L[0]; if (!main) return [R];
  return main.m.cat === 'esf' || R.p > main.p ? [R, main] : [main, R];   // primero la que tienes más cerca
};
const rmMiss0 = mxMiss;
mxMiss = function (r) {
  const s = r.m.stat, d = Math.max(1, r.m.goal - (r.v || 0)), f = d === 1 ? 'falta' : 'faltan', u = (a, b) => `${f} ${rmN(d)} ${d === 1 ? a : b}`;
  if (s === 'rmSet') return r.v ? u('rep', 'reps') : 'anota tu primera serie';
  if (s === 'rmTot') return u('rep', 'reps'); if (s === 'rmUp') return u('vez', 'veces'); if (s === 'rmZona') return u('serie', 'series');
  return rmMiss0(r);
};

/* ---------- Todas las medallas de un ejercicio ---------- */
function rmExMedals(name) { const k = mxKey(name), b = mxBw(name); return mdCatalog().filter(m => (m.cat === 'rpx' && m.arg === name) || (k && m.arg === k && ['eq', 'fuerza', 'rel', 'prog'].includes(m.cat)) || (b && m.cat === 'peso_c' && m.arg === b)); }
const rmBar = (a, b) => `<span class="td-bar"><i style="--w:${b ? Math.round(a / b * 100) : 0}%"></i></span>`;
function openExMedals(name, back) {
  const L = rmExMedals(name), st = mdState(), c = mdCtx(), got = L.filter(m => st.got[m.id]).length, F = [];
  L.forEach(m => { let f = F.find(x => x.f === m.fam); if (!f) F.push(f = { f: m.fam, l: [] }); f.l.push(m); });
  F.sort((a, b) => (b.l[0].cat === 'rpx') - (a.l[0].cat === 'rpx'));
  openModal(`<div class="rm-x"><div class="rm-h">${exIcon(name, 52)}<div class="grow"><h3>${esc(name)}</h3><small>${got} de ${L.length} medallas</small></div></div>${rmBar(got, L.length)}
    ${F.map(f => { const n = f.l.filter(m => st.got[m.id]).length, nx = f.l.sort((a, b) => a.ord - b.ord).find(m => !st.got[m.id]), r = nx && { m: nx, p: mdProgress(nx, c), v: mdVal(nx, c) || 0, ex: name };
      return `<div class="vt-fam"><span>${esc(vtFamName(f.f, f.l[0]))}</span><small>${n}/${f.l.length}</small></div><div class="sh-grid">${f.l.map(m => vtMedal(m, st, c, 52)).join('')}</div>${r && r.p > 0 ? `<p class="small muted rm-nx">Siguiente: <b>${esc(r.m.lab)}</b> · ${esc(mxMiss(r))}</p>` : ''}`; }).join('')}
    <button class="ghost block" id="rm-b">← Volver</button></div>`, m => {
    m.scrollTop = 0; $('#rm-b', m).onclick = back || closeModal;
    $$('[data-md]', m).forEach(b => b.onclick = () => { openMedal(b.dataset.md); const x = $('#md-x'); if (x) { x.textContent = '← Volver'; x.onclick = () => openExMedals(name, back); } });
  });
}
/** En el estante de cada músculo: un renglón por ejercicio, en vez de cientos de medallas seguidas. */
function rmShelf(L, st) {
  const by = {}; L.forEach(m => { (by[m.arg] = by[m.arg] || []).push(m); });
  return Object.keys(by).map(n => [n, by[n].filter(m => st.got[m.id]).length, by[n].length]).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(([n, a, b]) => `<button class="dp-r" data-rmx="${esc(n)}">${exIcon(n, 44)}<span class="grow"><b>${esc(n)}</b><small>${a} de ${b} medallas</small>${rmBar(a, b)}</span>${ico('chevron-right', 18)}</button>`).join('');
}

/* ---------- Entrenar: lo que puedes ganar hoy ---------- */
function rmToday() {
  const s = activeSession(), nd = s ? null : nextDay(DB.profile.routine), ex = s ? sessionExercises(s) : nd && !nd.rest ? nd.ex : [];
  const seen = new Set(), out = []; ex.forEach(e => { if (seen.has(e[0]) || !EX[e[0]]) return; seen.add(e[0]); const r = mxNext(e[0])[0]; if (r) { r.ex = e[0]; out.push(r); } });
  return out.sort((a, b) => b.p - a.p);
}
const rmWeekGot = () => { const st = mdState(), t = todayStr(), w = addDays(t, -weekdayIdx(t)); return mdCatalog().filter(m => st.got[m.id] && !st.got[m.id].retro && st.got[m.id].d >= w).sort((a, b) => st.got[b.id].t - st.got[a.id].t); };
function rmRow() {
  const L = rmToday(), W = rmWeekGot(); if (!L.length && !W.length) return '';
  const r = L[0], m = r ? r.m : W[0], near = r && r.p >= 0.7;
  return `<button class="rm-row" id="rm-go">${mdSvg(m, !r || near, 44)}<span class="grow"><b>${r ? near ? 'Medalla a tu alcance' : 'Medallas de hoy' : 'Tus medallas'}</b><small>${r ? `${esc(m.n)}: ${esc(mxMiss(r))}` : ''}${W.length ? `${r ? ' · ' : ''}<em>${W.length} esta semana</em>` : ''}</small></span>${ico('chevron-right', 18)}</button>`;
}
function openTodayMedals() {
  const L = rmToday(), W = rmWeekGot(), st = mdState(), c = mdCtx(), G = mdCatalog(), got = G.filter(m => st.got[m.id]).length;
  openModal(`<div class="rm-x"><h3>Medallas de hoy</h3>
    ${L.length ? `<p class="small muted" style="margin:0 0 8px">Cuentan con mucho o con poco peso, si terminas la serie cerca de tu límite.</p>${L.map(r => `<button class="dp-r" data-rmx="${esc(r.ex)}">${mdSvg(r.m, r.p >= 0.7, 48)}<span class="grow"><b>${esc(r.m.n)}</b><small>${esc(mxMiss(r))}</small><span class="td-bar"><i style="--w:${Math.round(r.p * 100)}%"></i></span></span>${ico('chevron-right', 18)}</button>`).join('')}` : '<p class="small muted">Hoy te toca descanso. Mañana seguimos.</p>'}
    ${W.length ? `<div class="ds-h">Ganadas esta semana · ${W.length}</div><div class="sh-grid">${W.slice(0, 15).map(m => vtMedal(m, st, c, 52)).join('')}</div>` : ''}
    <button class="secondary block" id="rm-all" style="margin-top:14px">Ver toda la vitrina · ${rmN(got)} de ${rmN(G.length)}</button><p class="small muted" style="text-align:center;margin:6px 0">Cada ejercicio nuevo que hagas abre unas 25 más.</p>
    <button class="ghost block" id="rm-b">Cerrar</button></div>`, m => {
    m.scrollTop = 0; $('#rm-b', m).onclick = closeModal; $('#rm-all', m).onclick = () => openGymGroups();
    $$('[data-rmx]', m).forEach(b => b.onclick = () => openExMedals(b.dataset.rmx, openTodayMedals));
    $$('[data-md]', m).forEach(b => b.onclick = () => { openMedal(b.dataset.md); const x = $('#md-x'); if (x) { x.textContent = '← Volver'; x.onclick = openTodayMedals; } });
  });
}
/** Medallas ganadas en la sesión abierta: se ven ahí mismo, sin tapar nada. */
function rmSess(s) { const st = mdState(), L = mdCatalog().filter(m => (s.mdNews || []).includes(m.id)); return L.length ? `<button class="rm-now" id="rm-now"><span class="rm-pile">${L.slice(-4).map(m => mdSvg(m, true, 34)).join('')}</span><span class="grow"><b>${L.length} ${L.length === 1 ? 'medalla ganada' : 'medallas ganadas'} hoy</b></span>${ico('chevron-right', 16)}</button>` : ''; }

/* ---------- Bajar de grasa: las mismas repeticiones que para ganar músculo ---------- */
const RM_OLD = { ai: { '8–12|75': ['6–10', 120], '12–15|45': ['10–15', 75] }, auto: { '10–12|90': ['8–12', 120], '12–15|60': ['10–12', 75] } };
const RM_WHY = 'Bajar grasa → mismas repeticiones y descansos que para ganar músculo. Cambia la comida: la meta es mantener el peso en la barra.';
/** Una sola vez: pone al día la rutina que armó la app para bajar grasa. Lo que tú cambiaste no se toca. */
function rmFixGoal() {
  const p = DB.profile; if (p.rm67 || !p.onboarded || DB.active) return; p.rm67 = { at: todayStr() };
  const snap = JSON.stringify({ w: DB.workouts, why: p.planWhy || null }); let n = 0;
  DB.workouts.forEach(w => { const T = w.ai && p.plan && p.plan.goal === 'perder' ? RM_OLD.ai : w.auto && !w.ai && p.phase === 'definicion' ? RM_OLD.auto : null; if (!T) return;
    w.ex.forEach(e => { const x = T[`${e[2]}|${e[3]}`]; if (!x) return; if (w.stBase && w.stBase[e[0]] && w.stBase[e[0]][1] === e[2]) w.stBase[e[0]][1] = x[0]; e[2] = x[0]; e[3] = x[1]; n++; }); });
  if (n) { p.rm67.n = n; p.rm67.snap = snap; if (p.planWhy) p.planWhy = p.planWhy.map(t => /^(Perder grasa →|Bajar de peso:)/.test(t) ? RM_WHY : t); }
  saveData();
}
function rmNote() {
  const x = DB.profile.rm67; if (!x || !x.n) return '';
  return `<div class="rm-note" id="rm-note"><b>Cambié las repeticiones de ${x.n} ${x.n === 1 ? 'ejercicio' : 'ejercicios'}</b><p>Para bajar grasa ya usas las mismas que para ganar músculo. Hacer muchas con poco peso no quema más.</p><div><button class="linkish" id="rm-why">Por qué</button><button class="linkish" id="rm-undo">Deshacer</button><button class="linkish" id="rm-okn">Entendido</button></div></div>`;
}

/* ---------- Te sobraron reps: dilo en la siguiente serie ---------- */
function rmSpare(s, i) {
  const e = sessionExercises(s)[i]; if (!e || rgIsSec(e[2]) || isDeload() || b6On() || stCur() === 'pico') return null;
  const D = rgSets(s, e[0]), l = D[D.length - 1]; if (!l || !(l.rir >= 4) || l.tech || D.length >= e[1]) return null;
  const u = unitFor(e[0]), w = rgW(l.w, u), st = stepFor(e[0], u), up = w > 0 && st / w <= 0.1001 ? roundTo(w + st, st) : 0;
  return up ? { t: `Te sobraron 4 o más. Sube el peso.`, w: up, r: l.r, lab: `${up} ${u} × ${l.r}` } : { t: 'Te sobraron 4 o más. Haz más repeticiones.', w, r: l.r + 3, lab: w > 0 ? `${w} ${u} × ${l.r + 3}` : `${l.r + 3} reps` };
}

window.addEventListener('load', () => {
  try { const st = mdState(); if (!st.rm67) { st.rm67 = 1; st.first = true; medalScan({ silent: true }); } } catch (e) { console.error(e); }   // tu historial cuenta, sin lluvia de avisos
  const sg = suggestion; suggestion = function () { const r = sg.apply(this, arguments); if (r && DB.profile.phase === 'definicion' && /^Una rep más/.test(r.why)) r.why = 'A dieta, igualar tu última vez ya es avanzar.'; return r; };   // en lugar de, no además: no empuja el ✓
  const rt = renderTrain; renderTrain = function () {
    try { rmFixGoal(); } catch (e) { console.error(e); } const r = rt.apply(this, arguments);
    try { const v = $('#view-train'); if (v && !activeSession() && gamify() && !$('#rm-go', v)) {
      const a = $('.plan-card', v) || $('.routine-card', v); if (a) { const h = rmNote() + rmRow(); if (h) a.insertAdjacentHTML('afterend', h); const g = $('#rm-go', v); if (g) g.onclick = openTodayMedals;
        const n = $('#rm-note', v), x = DB.profile.rm67, done = () => { delete x.n; delete x.snap; saveData(); n.remove(); };
        if (n) { $('#rm-okn').onclick = done; $('#rm-why').onclick = () => openMyths(); $('#rm-undo').onclick = () => { const o = JSON.parse(x.snap); DB.workouts = o.w; if (o.why) DB.profile.planWhy = o.why; done(); renderTrain(); toast('Listo, como estaba'); }; } } } } catch (e) { console.error(e); }
    return r;
  };
  const rs = renderSession; renderSession = function (s) {
    const r = rs.apply(this, arguments);
    try { const v = $('#view-train'); if (v && gamify()) { const c = $('.sess-head', v), card = c && c.closest('.card'); if (card && !$('#rm-now', v)) { card.insertAdjacentHTML('afterend', rmSess(s)); const b = $('#rm-now', v); if (b) b.onclick = openTodayMedals; } }
      if (v) $$('.ex-card.open', v).forEach(c => { const i = Number(c.dataset.card), x = rmSpare(s, i), t = $('.rg-tools', c); if (x && t) { t.insertAdjacentHTML('beforebegin', `<div class="rm-up">${ico('trending-up', 16)}<span>${esc(x.t)}</span><button class="chip-btn" data-rmu="1">${esc(x.lab)}</button></div>`); $('[data-rmu]', c).onclick = () => { rgDraft(i, 0, { w: x.w, r: x.r, rir: 2 }); vibrate(15); keepScroll(() => renderSession(s)); }; }
        const mx = $('.mx', c), n = sessionExercises(s)[i]; if (mx && n && gamify()) { mx.insertAdjacentHTML('beforeend', `<button class="linkish rm-l">Ver las medallas de este ejercicio</button>`); $('.rm-l', mx).onclick = ev => { ev.stopPropagation(); openExMedals(n[0]); }; } }); } catch (e) { console.error(e); }
    return r;
  };
  /* Al ganarla en la sesión se dice cuál fue, sin tapar la pantalla. */
  const mc = mdCelebrate; mdCelebrate = function (news) { const s = activeSession(), had = s && (s.mdNews || []).length, r = mc.apply(this, arguments); if (s && news.length) { const t = news.slice().sort((a, b) => (b.cat === 'rpx') - (a.cat === 'rpx') || b.tier - a.tier)[0]; toast(`Medalla: ${t.n}${news.length > 1 ? ` y ${news.length - 1} más` : ''}`); if ($('#view-train .sess-head') && currentTab === 'train' && !(document.activeElement && /^(INPUT|TEXTAREA)$/.test(document.activeElement.tagName))) keepScroll(() => renderSession(s)); } return r; };
  const pg = exProgHtml; exProgHtml = function (n) { const L = rmExMedals(n); return pg.apply(this, arguments) + (gamify() && L.length ? `<button class="secondary block rm-p" style="margin-top:12px">${ico('medal', 17, 'lead')}Medallas de este ejercicio · ${L.filter(m => mdState().got[m.id]).length} de ${L.length}</button>` : ''); };
  const pb = exProgBind; exProgBind = function (m, n, re) { const r = pb.apply(this, arguments), b = $('.rm-p', m); if (b) b.onclick = () => openExMedals(n, () => techniqueSheet(n)); return r; };
  if (currentTab === 'train') renderTrain();
});
