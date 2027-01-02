'use strict';
/* =====================================================================
 *  77.0 · FIERRO APRENDE DE TI (FIERRO 100, fase 2)
 *  Lo que pidió el dueño: que los consejos se sientan suyos, con el porqué, y que NADA cambie sin su permiso.
 *  1. fiModel(): lo que se sabe de ti, sacado de tus registros. Cada dato dice cuántas veces se vio y qué tan seguro es.
 *  2. fiProposals(): propuestas con su porqué y sus datos. Una revisión por semana; aceptas o rechazas.
 *  3. fiEval(): semanas después revisa si el cambio aceptado sirvió. Si no alcanza el dato, lo dice.
 *  4. Un toque antes de entrenar: Bien, Regular o Cansado.
 *  Reglas: nunca decide con una sola sesión; un patrón es coincidencia, no causa; lo que marques como falso se ignora.
 *  Los umbrales son criterio práctico de FIERRO, no ciencia probada.
 *  DB.profile.fi = { last, log: [{ id, k, t, at, due, base, res }], no: { k: fecha }, off: { dato: 1 } }
 * ===================================================================== */
const fiS = () => { const f = DB.profile.fi = DB.profile.fi || {}; f.log = f.log || []; f.no = f.no || {}; f.off = f.off || {}; return f; };
const fiMed = L => { const a = L.slice().sort((x, y) => x - y), n = a.length; return n ? n % 2 ? a[(n - 1) / 2] : (a[n / 2 - 1] + a[n / 2]) / 2 : null; };
const fiP = (v, d = 1) => `${v >= 0 ? '+' : ''}${fmt(v, d)} %`, fiW = n => n === 1 ? 'día' : 'días';
const FI_CONF = { alta: 'Seguro', media: 'Probable', baja: 'Con pocos datos' };
/** Pendiente de Theil-Sen: un día raro no la mueve. P = [[x, y]] */
function fiSlope(P) { const s = []; for (let i = 0; i < P.length; i++) for (let j = i + 1; j < P.length; j++) if (P[j][0] !== P[i][0]) s.push((P[j][1] - P[i][1]) / (P[j][0] - P[i][0])); return fiMed(s); }
/** Índice: mejor marca de cada ejercicio por día, sin descargas ni días ligeros. Se arma una vez por cambio. */
const FIC = {};
function fiIdx() {
  const D = DB.lifts, last = D[D.length - 1], k = [D.length, last && last.id, DB.sessions.length, todayStr(), JSON.stringify(DB.profile.dlwHist || 0)].join('|'); if (FIC.k === k && FIC.ref === D) return FIC;
  const from = addDays(todayStr(), -180), light = (DB.profile.dlwHist || []).concat(DB.profile.dlw || []), easy = new Set(DB.sessions.filter(s => s.adjust === 'modificar' || s.adjust === 'reducir').map(s => s.id)), ex = {}, mus = {};
  D.forEach(l => { if (l.date < from || !(l.r > 0) || !EX[l.ex]) return; if (l.odd) { const g0 = exInfo(l.ex).g; (mus[g0] = mus[g0] || {})[l.date] = (mus[g0][l.date] || 0) + 1; return; } const g = exInfo(l.ex).g; (mus[g] = mus[g] || {})[l.date] = (mus[g][l.date] || 0) + 1; if (easy.has(l.sid) || light.some(w => l.date >= w.start && l.date <= w.end) || rmTimed(l.ex) || l.ex === FA_SEC) return; const v = l.w ? e1rm(l.w, l.r) : l.r, o = (ex[l.ex] = ex[l.ex] || {}), c = o[l.date]; if (!c || v > c.v) o[l.date] = { d: l.date, v, w: l.w || 0, r: l.r }; });
  const H = {}; Object.keys(ex).forEach(n => { H[n] = Object.values(ex[n]).sort((a, b) => a.d < b.d ? -1 : 1); }); Object.assign(FIC, { k, ref: D, H, mus, m: null }); return FIC;
}
/** Cómo avanza en un ejercicio: % por semana en 8 semanas. */
function fiProg(n) { const H = (fiIdx().H[n] || []).filter(x => x.d >= addDays(todayStr(), -56)); if (H.length < 4 || daysBetween(H[0].d, H[H.length - 1].d) < 21) return null; const b = fiMed(H.map(x => x.v)), s = fiSlope(H.map(x => [daysBetween(H[0].d, x.d) / 7, x.v])) / b * 100; return { n: H.length, pw: s, st: s > 0.25 ? 'up' : s < -0.5 ? 'down' : 'flat' }; }
/** Cada cuántas sesiones sueles subir de peso en un ejercicio, y cuántas llevas con el de ahora. */
function fiStep(n) { const H = fiIdx().H[n] || []; if (H.length < 6) return null; const runs = []; let c = 1; for (let i = 1; i < H.length; i++) { if (H[i].w > H[i - 1].w + 0.01) { runs.push(c); c = 1; } else c++; } return runs.length >= 3 ? { every: Math.max(1, Math.round(fiMed(runs))), now: c, n: runs.length } : null; }
/** ¿Rindes mejor con más días entre sesiones de un músculo? Compara tus propios cambios. */
function fiGap(g) {
  const I = fiIdx(), days = Object.keys(I.mus[g] || {}).filter(d => I.mus[g][d] >= 3).sort(), A = [], B = [];
  Object.keys(I.H).filter(n => exInfo(n).g === g).forEach(n => { const H = I.H[n]; if (H.length < 6) return; const ch = []; for (let i = 1; i < H.length; i++) ch.push((H[i].v / H[i - 1].v - 1) * 100); const md = fiMed(ch); ch.forEach((c, i) => { const d = H[i + 1].d, p = days.filter(x => x < d).pop(); if (!p) return; const gap = daysBetween(p, d); if (gap <= 2) A.push(c - md); else if (gap <= 6) B.push(c - md); }); });
  if (A.length < 5 || B.length < 5) return null; const df = fiMed(B) - fiMed(A); return Math.abs(df) < 1.5 ? null : { g, more: df > 0, df: Math.abs(df), n: A.length + B.length, conf: A.length >= 10 && B.length >= 10 ? 'media' : 'baja' };
}
const fiPlanned = () => { const n = DB.profile.routine === 'custom' ? (DB.plan || []).filter(id => workoutById(id)).length : 0; return n || weekTarget(); };
/** Semanas completas con al menos un entreno. Las semanas en pausa o en blanco no cuentan en tu contra. */
function fiWeeks(n, before) { const wk = weekKey(before || todayStr()), P = new Set((DB.pauses || []).map(p => typeof p === 'string' ? p : p && p.week)), H = new Set(DB.hardWeeks || []), by = {}; DB.sessions.forEach(s => { if (!s.end) return; const k = weekKey(s.date); if (k < wk) (by[k] = by[k] || new Set()).add(s.date); }); const out = []; for (let i = 1; i <= n; i++) { const k = addDays(wk, -7 * i); if (by[k] && !P.has(k) && !H.has(k)) out.push([...by[k]]); } return out; }
const fiDur = n => DB.sessions.filter(s => s.end && s.start && !s.tm && s.end - s.start > 6e5 && s.end - s.start < 108e5 && s.date > addDays(todayStr(), -60)).sort((a, b) => b.start - a.start).slice(0, n).map(s => Math.round((s.end - s.start) / 6e4));
const fiMinP = () => Number((DB.profile.plan || {}).min) || Number(DB.profile.minutes) || 0;

/** Lo que se sabe de ti. */
function fiModel() {
  const I = fiIdx(); if (I.m) return I.m; const t = todayStr(), off = fiS().off, F = [], add = (k, a, x, d, n, conf, est) => { F.push({ k, a, t: x, d, n, conf, est: !!est, off: !!off[k] }); }, M = { F, need: [] };
  const W = fiWeeks(8); if (W.length >= 3) { const md = fiMed(W.map(w => w.length)), c = {}; W.flat().forEach(d => { const k = weekdayIdx(d); c[k] = (c[k] || 0) + 1; }); const wd = Object.keys(c).filter(k => c[k] >= W.length * 0.6).map(Number).sort((a, b) => a - b); M.days = { md, W, wd, plan: fiPlanned() }; add('days', 'Tu ritmo', `Entrenas ${fmt(md, md % 1 ? 1 : 0)} ${fiW(md)} por semana`, wd.length ? `Casi siempre ${rqAnd(wd.map(k => WEEKDAYS[k].toLowerCase()))}.` : 'Los días cambian de una semana a otra.', `${W.length} semanas`, W.length >= 6 ? 'alta' : 'media'); }
  else M.need.push(['calendar', 'Tu ritmo', `Me faltan ${3 - W.length} ${3 - W.length === 1 ? 'semana completa' : 'semanas completas'} de entrenos.`]);
  const D = fiDur(10); if (D.length >= 5) { M.dur = { md: fiMed(D), n: D.length, plan: fiMinP() }; add('dur', 'Tu tiempo', `Tus sesiones duran unos ${Math.round(M.dur.md)} minutos`, M.dur.plan ? `Planeaste ${M.dur.plan}.` : '', `${D.length} sesiones`, D.length >= 8 ? 'alta' : 'media'); }
  const P = Object.keys(I.H).map(n => [n, fiProg(n)]).filter(x => x[1]), up = P.filter(x => x[1].st === 'up').sort((a, b) => b[1].pw - a[1].pw), fl = P.filter(x => x[1].st !== 'up').sort((a, b) => a[1].pw - b[1].pw); M.P = P;
  if (up[0]) add('up', 'Tu fuerza', `Donde más avanzas: ${up[0][0]}`, `${fiP(up[0][1].pw)} por semana en 8 semanas. Subes en ${up.length} de ${P.length} ejercicios.`, `${up[0][1].n} sesiones`, up[0][1].n >= 8 ? 'alta' : 'media', 1);
  if (fl[0] && P.length >= 3) add('flat', 'Tu fuerza', `Donde menos: ${fl[0][0]}`, `${fiP(fl[0][1].pw)} por semana.${hdDef() ? ' En déficit, sostenerlo ya es ganar.' : ''}`, `${fl[0][1].n} sesiones`, fl[0][1].n >= 8 ? 'alta' : 'media', 1); if (!P.length) M.need.push(['trending-up', 'Tu fuerza', 'Necesito 4 sesiones del mismo ejercicio en al menos 3 semanas.']);
  const use = {}; DB.lifts.forEach(l => { if (l.date > addDays(t, -90) && EX[l.ex]) (use[l.ex] = use[l.ex] || new Set()).add(l.date); }); const fav = Object.keys(use).sort((a, b) => use[b].size - use[a].size).slice(0, 3); if (fav[0] && use[fav[0]].size >= 4) { M.fav = fav; add('fav', 'Tus ejercicios', `Los que más haces: ${rqAnd(fav.map(n => n.toLowerCase()))}`, 'Los pongo primero cuando armo una rutina.', `${use[fav[0]].size} días`, 'alta'); }
  M.gap = Object.keys(I.mus).map(fiGap).filter(Boolean).sort((a, b) => b.df - a.df).slice(0, 2); M.gap.forEach(x => add('gap-' + x.g, 'Tu recuperación', `${GROUPS[x.g]}: rindes mejor con ${x.more ? '3 o más días' : 'solo 1 o 2 días'} entre sesiones`, `Diferencia de ${fmt(x.df, 1)} %. Es una coincidencia en tus datos, no una prueba.`, `${x.n} comparaciones`, x.conf, 1));
  /* Sueño: cada sesión contra tu propia tendencia */
  const lo = [], hi = []; Object.values(I.H).forEach(H => { for (let i = 2; i < H.length; i++) { const r = ((DB.days[H[i].d] || {}).rec || {}).sleepH; if (r == null) continue; const c = (H[i].v / ((H[i - 1].v + H[i - 2].v) / 2) - 1) * 100; (r < 6.5 ? lo : r >= 7 ? hi : []).push(c); } });
  if (lo.length >= 8 && hi.length >= 8) { const df = fiMed(hi) - fiMed(lo); if (df >= 1.5) add('sleep', 'Tu recuperación', 'Con menos de 6.5 horas de sueño rindes menos', `${fmt(df, 1)} % de diferencia contra tus noches de 7 o más. Coincidencia, no prueba.`, `${lo.length + hi.length} comparaciones`, lo.length >= 16 ? 'media' : 'baja', 1); }
  const o = nObserved(); if (o.ok) { M.obs = o; add('burn', 'Tu comida', `Gastas cerca de ${nKcal(Math.round(o.v / 10) * 10)} kcal al día`, `Sale de lo que registraste (${nKcal(o.avgIntake)} de promedio) y de cómo cambió tu peso.`, `${o.logged} días de comida`, o.logged >= 17 ? 'media' : 'baja', 1); } else M.need.push(['utensils', 'Tu comida', `Para saber cuánto gastas: 10 días de comida y 6 pesajes en 3 semanas. Llevas ${o.logged} y ${o.weighs}.`]);
  return I.m = M;
}
const fiOff = k => !!fiS().off[k];

/* ---------- Propuestas ---------- */
const fiGoal = () => { const g = (DB.profile.plan || {}).goal; return hdDef() ? 'perder' : g || 'masa'; };
const fiAiOn = () => DB.profile.routine === 'custom' && (DB.plan || []).some(id => (workoutById(id) || {}).ai) && !hdDef();
function fiNo(k, d = 42) { const x = fiS().no[k]; return !!x && daysBetween(x, todayStr()) < d; }
const fiRun = k => fiS().log.some(e => e.k === k && !e.res);
/** Rutina nueva con tus datos, sin tocar la tuya todavía. */
function fiPlanFor(days, min) { const pl = DB.profile.plan || {}; return aiGymPlan({ goal: fiGoal(), days: Math.max(2, Math.min(6, days)), min: min || fiMinP() || 60, level: pl.level || 'intermedio' }); }
function fiInstall(days, min) {   // la de antes queda en Rutinas guardadas, con tus ediciones
  mrKeepPrev('Antes'); DB.workouts.forEach(w => { if (w.ai) { w.ai = false; w.was = 1; } }); const pl = planState(), r = aiApply({ goal: fiGoal(), days, min: min || fiMinP() || 60, level: (pl || {}).level || 'intermedio' });
  const M = fiModel(), wd = M.days && !fiOff('days') ? M.days.wd : []; if (wd.length >= days) { const ids = DB.plan.filter(Boolean), P = Array(7).fill(null); wd.slice(0, days).forEach((d, i) => { P[d] = ids[i]; }); DB.plan = P; } pl.days = days; if (min) pl.min = min; mrSyncDays(); return r;
}
/** Recorta a tus minutos: primero series de accesorios, después el último accesorio. Los básicos no se tocan. */
function fiTrim(ex, min, pace) { const E = ex.map(e => e.slice()), T = () => dpMin(E) * pace, acc = i => exInfo(E[i][0]).t !== 'c'; let g = 60; while (T() > min + 5 && g--) { let i = -1; for (let j = E.length - 1; j >= 0; j--) if (acc(j) && E[j][1] > 2) { i = j; break; } if (i >= 0) { E[i][1]--; continue; } for (let j = E.length - 1; j >= 0; j--) if (acc(j)) { i = j; break; } if (i < 0 || E.length <= 3) break; E.splice(i, 1); } return E; }
function fiPace() { const L = DB.sessions.filter(s => s.end && s.base && s.base.length && s.end - s.start > 6e5 && s.end - s.start < 108e5 && s.date > addDays(todayStr(), -60)).slice(-10).map(s => (s.end - s.start) / 6e4 / dpMin(s.base)); return L.length >= 5 ? Math.max(0.6, Math.min(2.5, fiMed(L))) : 1; }
function fiProposals() {
  const t = todayStr(), M = fiModel(), S = fiS(), O = [], put = x => { if (!fiNo(x.k) && !fiRun(x.k)) O.push(x); }, mine = [...new Set((DB.plan || []).filter(Boolean))].map(id => workoutById(id)).filter(w => w && w.ex && w.ex.length && !w.hyrox), custom = DB.profile.routine === 'custom';
  /* Descarga */
  if (!dlwActive() && !(dlwLastEnd() && daysBetween(dlwLastEnd(), t) < 21) && !hdDef()) { const s = dlwSignals(); if (dlwNeeded(s)) { const o = dlwPick(s); put({ k: 'deload', p: 90, ico: 'bed', t: 'Una semana más ligera', why: 'Hay señales de que tu cuerpo no alcanza a recuperarse.', data: s.map(x => x.t), does: `7 días: ${DLW_OPT[o].n ? DLW_OPT[o].n.toLowerCase() : 'menos carga'}. Tu rutina vuelve sola.`, due: 21, fn: () => dlwStart(o, s.map(x => x.k)) }); } }
  /* Calorías: primero cuánto gastas de verdad; si eso ya está al día, el ajuste por cómo va tu peso */
  const N = nState(); if (N.mode) {
    const now = targets().kcal, o = nObserved(); let hit = 0;
    if (o.ok && DB.profile.autoMacros !== false && !fiOff('burn')) { const k = nCalc(Object.assign(nInputs(), { tdeeObs: { v: o.v, w: o.w } })).kcal; if (Math.abs(k - now) >= 100) { hit = 1; put({ k: 'calib', dir: k - now, p: 82, ico: 'utensils', t: `${nKcal(k)} kcal en lugar de ${nKcal(now)}`, why: k > now ? 'Gastas más de lo que dice la fórmula.' : 'Gastas menos de lo que dice la fórmula.', data: [`Comiste ${nKcal(o.avgIntake)} kcal de promedio en ${o.logged} días registrados.`, `Tu peso se movió ${signed(o.trend.perDay * 7, 2)} kg por semana (${o.weighs} pesajes).`], does: 'Cambia tu meta de calorías. La proteína se queda igual.', due: 21, fn: () => { N.calOk = { v: o.v, w: o.w, at: t }; } }); } }
    if (!hit) { const a = nAdvice(); if (a && a.st === 'adjust' && a.delta) put({ k: 'kcal', dir: a.delta, p: 80, ico: 'utensils', t: `${Math.abs(a.delta)} kcal ${a.delta > 0 ? 'más' : 'menos'} al día`, why: a.text, data: a.why, does: `Tu meta pasa de ${nKcal(now)} a ${nKcal(now + a.delta)} kcal.`, due: 21, fn: () => nApply(a.delta, [a.title]) }); }
  }
  /* Días: lo que planeas contra lo que de verdad vas */
  const D = M.days; if (D && D.W.length >= 4 && !fiOff('days')) { const met = D.W.filter(w => w.length >= D.plan).length, n = Math.max(2, Math.round(D.md)); if (n < D.plan && (D.plan - D.md >= 1.5 || met <= D.W.length * 0.25)) { const ai = fiAiOn(); put({ k: 'days', p: 76, ico: 'calendar', t: `Una semana de ${n} días, no de ${D.plan}`, why: `Así cada músculo se entrena completo los días que sí vas. Hoy se te queda parte del plan sin hacer.`, data: [`Planeas ${D.plan} ${fiW(D.plan)} y vas ${fmt(D.md, D.md % 1 ? 1 : 0)}.`, `Cumpliste tu plan en ${met} de ${D.W.length} semanas.`], does: ai ? 'Te armo la rutina de nuevo. La de ahora queda en Rutinas guardadas.' : `Tu meta semanal pasa a ${n}. Tu rutina no cambia: tú eliges qué días quitar.`, see: ai ? () => fiPlanFor(n).workouts.map(w => [w.name, `${w.ex.length} ejercicios · ~${w.min} min`]) : null, due: 28, base: { n }, fn: () => { if (ai) fiInstall(n); else DB.profile.weeklyTarget = n; } }); } }
  /* Tiempo */
  if (M.dur && M.dur.plan && M.dur.n >= 6 && M.dur.md > M.dur.plan + 15 && custom && mine.length && !fiOff('dur')) { const pc = fiPace(), ch = mine.map(w => [w, fiTrim(w.ex, M.dur.plan, pc)]).filter(([w, e]) => JSON.stringify(e) !== JSON.stringify(w.ex)), c = w => w.reduce((a, e) => a + Number(e[1]), 0); if (ch.length) put({ k: 'time', p: 52, ico: 'timer', t: `Sesiones de ${M.dur.plan} minutos`, why: `Quito series de ejercicios accesorios. Los básicos se quedan completos.`, data: [`Planeaste ${M.dur.plan} minutos y tardas ${Math.round(M.dur.md)}.`], does: `Cambia ${ch.length} ${ch.length === 1 ? 'entreno' : 'entrenos'}.`, see: () => ch.map(([w, e]) => [w.name, `De ${c(w.ex)} a ${c(e)} series${e.length < w.ex.length ? ` y ${w.ex.length - e.length} ${w.ex.length - e.length === 1 ? 'ejercicio menos' : 'ejercicios menos'}` : ''}`]), due: 28, base: { min: M.dur.plan }, alt: [`Mi tiempo real son ${Math.round(M.dur.md / 5) * 5} min`, () => { const m = Math.round(M.dur.md / 5) * 5; DB.profile.minutes = m; if (DB.profile.plan) DB.profile.plan.min = m; }], fn: () => ch.forEach(([w, e]) => { w.ex = e; }) }); }
  /* Ejercicios que siempre cambias o nunca haces */
  if (custom) {
    const ses = DB.sessions.filter(s => s.end && s.base && s.date > addDays(t, -60)).sort((a, b) => b.start - a.start), sw = {}, sk = {}, has = n => mine.some(w => w.ex.some(e => e[0] === n)); const did = {}; DB.lifts.forEach(l => { if (l.date > addDays(t, -60)) (did[l.sid] = did[l.sid] || new Set()).add(l.ex); });
    ses.forEach(s => s.base.forEach((e, i) => { const to = s.swaps && s.swaps[i], dd = did[s.id]; if (!dd || !has(e[0])) return; if (to && to !== e[0] && !(s.adapt && s.adapt[i]) && dd.has(to)) { const k = e[0] + '|' + to; sw[k] = (sw[k] || 0) + 1; } else if (!to) { const c = sk[e[0]] = sk[e[0]] || [0, 0]; if (c[1] < 5) { c[1]++; if (!dd.has(e[0])) c[0]++; } } }));
    const b = Object.keys(sw).sort((a, c) => sw[c] - sw[a])[0]; if (b && sw[b] >= 3) { const [a, c] = b.split('|'); put({ k: 'swap-' + a, p: 62, ico: 'refresh-cw', t: `${c} en lugar de ${a}`, why: 'Lo cambias casi siempre. Mejor que ya venga puesto.', data: [`Hiciste ese cambio ${sw[b]} veces en 60 días.`], does: 'Cambia ese ejercicio en tu rutina. Series y repeticiones igual.', due: 28, base: { ex: c }, fn: () => mine.forEach(w => w.ex.forEach(e => { if (e[0] === a && !w.ex.some(q => q[0] === c)) e[0] = c; })) }); }
    const q = Object.keys(sk).find(n => sk[n][1] >= 5 && sk[n][0] >= 4); if (q) { const al = smartSubs(q).filter(n => !has(n))[0]; put({ k: 'skip-' + q, p: 56, ico: 'x', t: `Quitar ${q}`, why: 'Casi nunca lo haces. Una rutina que sí terminas vale más.', data: [`Lo dejaste en ${sk[q][0]} de tus últimas ${sk[q][1]} sesiones donde tocaba.`], does: 'Sale de tu rutina. Lo puedes volver a poner cuando quieras.', due: 0, alt: al ? [`Cambiarlo por ${al}`, () => mine.forEach(w => w.ex.forEach(e => { if (e[0] === q) e[0] = al; }))] : null, fn: () => mine.forEach(w => { if (w.ex.length > 2) { w.ex = w.ex.filter(e => e[0] !== q); ssClean(w.ex); } }) }); }
    const st = !frCur() && !hdDef() && mine.flatMap(w => w.ex.map(e => e[0])).find(n => { const x = stallInfo(n); return x && !rmTimed(n); }); if (st) put({ k: 'stall-' + st, p: 46, ico: 'search', t: `Revisar por qué no sube ${st}`, why: 'Llevas 3 semanas sin superar tu marca.', data: [`Tu mejor marca es del ${shortDate(stallInfo(st).date)}.`], does: 'Busca la causa en tu sueño, comida y series, y te propone una prueba de 3 semanas.', due: 0, open: () => openFreno(st, () => openReview()) });
    /* Renovar la rutina cada 4 semanas: antes se hacía sola y borraba lo que habías editado */
    const pl = DB.profile.plan || {}; if (fiAiOn() && pl.ai && pl.goal && daysBetween(pl.ai.at, t) >= 28 && doneSessions() - (pl.ai.sess || 0) >= 6 && !O.some(x => x.k === 'days')) { const r = fiPlanFor((DB.plan || []).filter(Boolean).length), old = new Set(mine.flatMap(w => w.ex.map(e => e[0]))), nw = [...new Set(r.workouts.flatMap(w => w.ex.map(e => e[0])))].filter(n => !old.has(n)); put({ k: 'block', p: 40, ico: 'sparkles', t: 'Renovar tu rutina', why: 'Ya pasaron 4 semanas. Conservo los ejercicios donde avanzas y cambio los que se frenaron.', data: [nw.length ? `${nw.length} ${nw.length === 1 ? 'ejercicio nuevo' : 'ejercicios nuevos'}: ${nw.slice(0, 4).join(', ')}.` : 'Los mismos ejercicios, con las series ajustadas.'], does: 'La de ahora queda en Rutinas guardadas, con tus cambios.', see: () => r.workouts.map(w => [w.name, w.ex.map(e => e[0]).slice(0, 3).join(', ') + '…']), due: 28, fn: () => fiInstall((DB.plan || []).filter(Boolean).length) }); }
  }
  return O.sort((a, b) => b.p - a.p);
}

/* ---------- ¿Sirvió? ---------- */
const fiStr = (a, b) => { const H = fiIdx().H, o = {}; Object.keys(H).forEach(n => { const x = H[n].filter(q => q.d >= a && q.d <= b); if (x.length) o[n] = Math.max(...x.map(q => q.v)); }); return o; };
/** null si todavía no toca. v: si | no | nose */
function fiEval(e) {
  const t = todayStr(); if (e.res || !e.due || t < addDays(e.at, e.due)) return null; const nose = d => ({ v: 'nose', d }), at = e.at;
  if (e.k === 'days') { const W = fiWeeks(4).filter(w => w.some(d => d >= at)); if (W.length < 3) return nose('Hubo pocas semanas de entreno para comparar.'); const m = W.filter(w => w.length >= e.base.n).length; return m >= W.length * 0.7 ? { v: 'si', d: `Cumpliste ${m} de ${W.length} semanas.` } : { v: 'no', d: `Cumpliste ${m} de ${W.length} semanas.` }; }
  if (e.k === 'time') { const L = DB.sessions.filter(s => s.end && s.date > at && s.end - s.start > 6e5 && s.end - s.start < 108e5).map(s => (s.end - s.start) / 6e4); if (L.length < 5) return nose('Hacen falta al menos 5 sesiones.'); const m = Math.round(fiMed(L)); return { v: m <= e.base.min + 10 ? 'si' : 'no', d: `Ahora tardas ${m} minutos.` }; }
  if (e.k === 'kcal' || e.k === 'calib') { const a = nAdvice(); if (!a || a.st === 'wait' || /adherencia/i.test(a.title)) return nose('Faltan pesajes o días de comida para saberlo.'); return a.st === 'adjust' ? { v: 'no', d: a.title + '.' } : { v: 'si', d: a.title + '.' }; }
  if (/^swap-/.test(e.k)) { const n = new Set(DB.lifts.filter(l => l.ex === e.base.ex && l.date > at).map(l => l.date)).size; return n >= 3 ? { v: 'si', d: `Lo has hecho ${n} veces.` } : nose(`Solo lo has hecho ${n} ${n === 1 ? 'vez' : 'veces'}.`); }
  const a = fiStr(addDays(at, -21), at), b = fiStr(addDays(t, -14), t), K = Object.keys(a).filter(n => b[n]); if (K.length < 3) return nose('Hay pocos ejercicios en común para comparar.'); const m = fiMed(K.map(n => (b[n] / a[n] - 1) * 100)); return m >= 1 ? { v: 'si', d: `Tu fuerza cambió ${fiP(m)} en ${K.length} ejercicios.` } : m <= -2 ? { v: 'no', d: `Tu fuerza cambió ${fiP(m)} en ${K.length} ejercicios.` } : nose(`Tu fuerza quedó casi igual: ${fiP(m)}.`);
}
const fiDue = () => fiS().log.map(e => [e, fiEval(e)]).filter(x => x[1]);

/* ---------- La revisión de la semana ---------- */
const fiReady = () => doneSessions() >= 3 && !activeSession() && (!fiS().last || daysBetween(fiS().last, todayStr()) >= 7);
function fiWeekTxt() { const t = todayStr(), a = addDays(t, -6), n = new Set(DB.sessions.filter(s => s.end && s.date >= a).map(s => s.date)).size, pr = new Set((DB.achievements || []).filter(x => x.pr && x.date >= a).map(x => String(x.title).split(' · ').pop())).size, T = tpTrend(21), L = [[n, n === 1 ? 'día de gym' : 'días de gym']]; if (pr) L.push([pr, pr === 1 ? 'récord' : 'récords']); const c = caMin(a, t); if (c) L.push([c, 'min de cardio']); if (T && T.span >= 13) L.push([signed(T.perDay * 7, 2), 'kg por semana']); return L.slice(0, 3); }
/** Algo que conviene saber y que no es un cambio: por ejemplo, que tu comida registrada no coincide con tu meta. */
function fiNote() { if (!nState().mode) return null; const a = nAdvice(); const P = fiModel().P, up = P.filter(x => x[1].st === 'up').length; if (a && /fuerza/i.test(a.title) && P.length >= 3 && up >= P.length / 2) return null;   // tus propios ejercicios dicen lo contrario
  return a && a.st === 'check' && !fiOff('burn') ? [a.title, a.text] : null; }
let FI_LIST = [];
function openReview() {
  const M = fiModel(), E = fiDue(), all = fiProposals(), P = FI_LIST = all.slice(0, isBeginner() ? 1 : 3), V = { si: ['Sirvió', 'check'], no: ['No sirvió', 'x'], nose: ['No se puede saber', 'search'] }, N = fiWeekTxt();
  openModal(`<div class="fi"><h3>Tu revisión de la semana</h3><div class="fi-n">${N.map(([a, b]) => `<div><b>${a}</b><small>${b}</small></div>`).join('')}</div>
    ${E.length ? `<div class="ds-h">Lo que cambiamos</div>${E.map(([e, r], i) => `<div class="fi-e ${r.v}">${ico(V[r.v][1], 20)}<span class="grow"><b>${V[r.v][0]}: ${esc(e.t)}</b><small>${esc(r.d)}</small></span><button class="ghost" data-fie="${i}">Entendido</button></div>`).join('')}` : ''}
    <div class="ds-h">${P.length ? 'Te propongo' : 'Esta semana'}</div>
    ${P.length ? P.map((x, i) => `<section class="fi-p" data-fip="${i}"><div class="fi-h">${ico(x.ico, 22)}<b>${esc(x.t)}</b></div><p>${esc(x.why)}</p><ul>${x.data.map(d => `<li>${esc(d)}</li>`).join('')}</ul><p class="fi-d">${esc(x.does)}</p>${x.see ? `<details class="fr-alt"><summary>Ver cómo quedaría</summary>${x.see().map(([a, b]) => `<div class="fi-s"><b>${esc(a)}</b><small>${esc(b)}</small></div>`).join('')}</details>` : ''}<div class="fi-b"><button data-fiy="${i}">${x.open ? 'Revisar' : 'Aceptar'}</button><button class="secondary" data-fin="${i}">No</button></div>${x.alt ? `<button class="ghost block" data-fia="${i}">${esc(x.alt[0])}</button>` : ''}</section>`).join('') : `<p>${M.F.length ? 'Nada que cambiar. Con lo que registraste, lo que haces va bien.' : 'Todavía te estoy conociendo. Sigue anotando tus series.'}</p>`}
    ${(n => n ? `<div class="fi-e">${ico('utensils', 20)}<span class="grow"><b>${esc(n[0])}</b><small>${esc(n[1])}</small></span></div>` : '')(fiNote())}<p class="small muted" style="margin-top:12px">Nada cambia si no lo aceptas.</p><button class="kit-item" id="fi-know" style="width:100%">${ico('brain', 20)}<span class="grow"><b>Lo que FIERRO sabe de ti</b><small>${M.F.length} ${M.F.length === 1 ? 'dato' : 'datos'}, y de dónde salen</small></span>${ico('chevron-right', 16)}</button><button class="block" id="fi-ok" style="margin-top:12px">Listo por esta semana</button></div>`, m => {
    m.scrollTop = 0; $('#fi-know', m).onclick = () => openKnow(openReview); $('#fi-ok', m).onclick = () => { E.forEach(([e, r]) => { e.res = r; }); fiS().last = todayStr(); saveData(); closeModal(); render(currentTab); };
    $$('[data-fie]', m).forEach(b => b.onclick = () => { const [e, r] = E[b.dataset.fie]; e.res = r; saveData(); openReview(); }); const go = (x, f, alt) => hdDo(alt ? alt : x.t, () => { f(); fiS().log.push({ id: uid(), k: x.k, t: alt || x.t, at: todayStr(), due: alt ? 0 : x.due, base: x.base || null, d: (x.data || []).slice(0, 3) }); fiS().log = fiS().log.slice(-40); FIC.k = ''; }, openReview);
    $$('[data-fiy]', m).forEach(b => b.onclick = () => { const x = P[b.dataset.fiy]; if (x.open) return x.open(); go(x, x.fn); }); $$('[data-fia]', m).forEach(b => b.onclick = () => { const x = P[b.dataset.fia]; go(x, x.alt[1], x.alt[0]); });
    $$('[data-fin]', m).forEach(b => b.onclick = () => { const x = P[b.dataset.fin]; fiS().no[x.k] = todayStr(); saveData(); openReview(); snack('No te lo propongo en 6 semanas', 'Deshacer', () => { delete fiS().no[x.k]; saveData(); if ($('.fi')) openReview(); }); });
  });
}
function openKnow(back) {
  const M = fiModel(), G = [...new Set(M.F.map(f => f.a))], log = fiS().log.slice().reverse().slice(0, 8), R = { si: 'sirvió', no: 'no sirvió', nose: 'no se pudo saber' };
  openModal(`<div class="fi"><h3>Lo que FIERRO sabe de ti</h3><p class="small muted" style="margin-top:0">Sale de lo que registras y se queda en tu teléfono. Si algo no es cierto, apágalo y deja de usarlo.</p>
    ${G.map(a => `<div class="ds-h">${a}</div>${M.F.filter(f => f.a === a).map(f => `<label class="fi-k${f.off ? ' off' : ''}"><span class="grow"><b>${esc(f.t)}</b>${f.d ? `<small>${esc(f.d)}</small>` : ''}<em>${FI_CONF[f.conf]} · ${esc(f.n)}${f.est ? ' · estimado' : ''}</em></span><input type="checkbox" role="switch" data-fik="${f.k}" aria-label="Usar este dato" ${f.off ? '' : 'checked'}></label>`).join('')}`).join('')}
    ${M.need.length ? `<div class="ds-h">Lo que me falta</div>${M.need.map(([i, a, d]) => `<div class="fi-e">${ico(i, 20)}<span class="grow"><b>${a}</b><small>${esc(d)}</small></span></div>`).join('')}` : ''}
    ${log.length ? `<div class="ds-h">Cambios que aceptaste</div>${log.map(e => `<div class="fi-s"><b>${esc(e.t)}</b><small>${shortDate(e.at)}${e.res ? ' · ' + R[e.res.v] : e.due ? ` · lo reviso el ${shortDate(addDays(e.at, e.due))}` : ''}</small></div>`).join('')}` : ''}
    <button class="ghost block" id="fi-x">${back ? '← Volver' : 'Cerrar'}</button></div>`, m => { m.scrollTop = 0; $('#fi-x', m).onclick = () => back ? back() : closeModal(); $$('[data-fik]', m).forEach(c => c.onchange = () => { const k = c.dataset.fik; if (c.checked) delete fiS().off[k]; else fiS().off[k] = 1; FIC.m = null; saveData(); c.closest('.fi-k').classList.toggle('off', !c.checked); }); });
}

/* ---------- Un toque antes de entrenar ---------- */
const fiAsk = s => s && !s.end && !s.adjustDone && !s.fiCk && !inAsked((DB.days[todayStr()] || {}).rec) && !DB.lifts.some(l => l.sid === s.id);
function fiRec(o) { const d = day(todayStr()); d.rec = Object.assign({}, d.rec, o, { q: 1 }); }
function fiTap(s, v) {
  const done = () => { s.fiCk = v; s.adjustDone = true; saveData(); SESS_UI.prog = {}; if ($('#modal-bg').classList.contains('open')) closeModal(); keepScroll(() => renderSession(s)); };
  if (v !== 'mal') { fiRec({ energy: v === 'bien' ? 4 : 3 }); return done(); }
  let c = null; openModal(`<div class="fi"><h3>¿Qué pasa hoy?</h3><div class="chips">${[['sueno', 'Dormí mal'], ['musc', 'Me duelen los músculos'], ['stress', 'Mucho estrés'], ['x', 'Solo estoy cansado']].map(([k, n]) => `<button class="chip-btn" data-fic="${k}">${n}</button>`).join('')}</div><p style="margin:16px 0 10px"><b>¿Hacemos hoy una serie menos en cada ejercicio?</b> El peso se queda igual.</p><div class="fi-b"><button id="fi-si">Sí, más ligero</button><button class="secondary" id="fi-no">No, igual</button></div><button class="ghost block" id="fi-dol">Me duele una articulación</button></div>`, m => {
    m.scrollTop = 0; $$('[data-fic]', m).forEach(b => b.onclick = () => { c = b.dataset.fic; $$('[data-fic]', m).forEach(x => x.classList.toggle('on', x === b)); }); const rec = () => fiRec(Object.assign({ energy: 2 }, c === 'sueno' ? { sleepQ: 2 } : c === 'musc' ? { soreness: 4 } : c === 'stress' ? { stress: 4 } : {}));
    $('#fi-si', m).onclick = () => { rec(); day(todayStr()).plan = 'reducir'; s.adjust = 'reducir'; done(); toast('Listo: una serie menos en cada uno'); }; $('#fi-no', m).onclick = () => { rec(); day(todayStr()).plan = 'mantener'; done(); }; $('#fi-dol', m).onclick = () => { rec(); day(todayStr()).plan = 'mantener'; done(); const d = [...document.querySelectorAll('#view-train details')].find(x => /Ajustar el entreno/.test(x.textContent)); if (d) { d.open = true; d.scrollIntoView({ block: 'start', behavior: 'smooth' }); } };
  });
}

/* ---------- Conexión ---------- */
/* Tus calorías ya no se mueven solas: la actividad y el gasto observado quedan fijos hasta que aceptes la propuesta. */
{ const a = nnAf; nnAf = function () { const s = nState(), v = a.apply(this, arguments); if (s.af) return v; const f = DB.sessions.reduce((m, x) => x.end && (!m || x.date < m) ? x.date : m, ''); if (!f || f > addDays(todayStr(), -28)) { s.afOk = v; return v; } return s.afOk || (s.afOk = v); }; }
{ const a = nInputs; nInputs = function () { const r = a.apply(this, arguments), s = nState(); if (s.calOk === undefined) s.calOk = r.tdeeObs ? { v: r.tdeeObs.v, w: r.tdeeObs.w, at: todayStr() } : null; r.tdeeObs = s.calOk; return r; }; }
window.addEventListener('load', () => {
  aiMaybeRefresh = () => false;   // renovar la rutina ahora es una propuesta
  const sg = suggestion; suggestion = function (n) { const r = sg.apply(this, arguments); if (r && /^Una rep más/.test(r.why)) { const x = fiStep(n); if (x && x.now > x.every) r.why = `Sueles subir ${x.every === 1 ? 'en cada sesión' : `cada ${x.every} sesiones`} y con este peso llevas ${x.now}.`; } return r; };
  const rh = renderHome; renderHome = function () {
    const r = rh.apply(this, arguments); try { const v = $('#view-home'), h = v && $('.hero', v); if (h && !$('#fi-row', v) && fiReady()) { const P = fiProposals().length, E = fiDue().length, n = Math.min(P, isBeginner() ? 1 : 3); h.insertAdjacentHTML('afterend', `<button class="kit-item fi-row" id="fi-row">${ico('brain', 22)}<span class="grow"><b>Tu revisión de la semana</b><small>${[n && `${n} ${n === 1 ? 'propuesta' : 'propuestas'}`, E && `${E} ${E === 1 ? 'resultado' : 'resultados'}`].filter(Boolean).join(' · ') || 'Cómo te fue, en un minuto'}</small></span>${ico('chevron-right', 16)}</button>`); $('#fi-row', v).onclick = openReview; } } catch (e) { console.error(e); } return r;
  };
  const rs = renderSession; renderSession = function (s) {
    const r = rs.apply(this, arguments); try { const v = $('#view-train'); if (fiAsk(s) && !$('.fi-ck', v)) { const d = [...v.querySelectorAll('details')].find(x => /Ajustar el entreno/.test(x.textContent)), c = d || $('.ex-card', v); if (c) { if (d) d.hidden = true; const io = $('#it-open', v); if (io) io.hidden = true;   // mientras contestas: la misma meta ya sale en el ejercicio, y así la palomita queda a la vista
        c.insertAdjacentHTML('beforebegin', `<div class="fi-ck"><div class="fi-cq"><b>¿Cómo llegas?</b>${d ? '<button id="fi-aj" aria-label="Molestias y dónde entrenas">Ajustar</button>' : ''}</div><div class="fi-cb">${[['bien', 'Bien'], ['regular', 'Regular'], ['mal', 'Cansado']].map(([k, n]) => `<button class="secondary" data-fit="${k}">${n}</button>`).join('')}</div></div>`); $$('[data-fit]', v).forEach(b => b.onclick = () => fiTap(s, b.dataset.fit)); const aj = $('#fi-aj', v); if (aj) aj.onclick = () => { $('.fi-ck', v).remove(); d.hidden = false; const q = $('#it-open', v); if (q) q.hidden = false; d.open = true; s.fiCk = 'x'; saveData(); }; } } } catch (e) { console.error(e); } return r;
  };
  const pm = renderMore; renderMore = function () { const r = pm.apply(this, arguments), l = $('#pf-menu'); if (l && !$('#pf-fi', l)) { l.insertAdjacentHTML('afterbegin', `<button class="pf-row" id="pf-fi">${ico('brain', 20)}<span class="grow"><b>Lo que FIERRO sabe de ti</b><small>Tus datos, tus cambios y tu revisión</small></span>${ico('chevron-right', 16)}</button>`); $('#pf-fi', l).onclick = () => doneSessions() >= 3 ? openReview() : openKnow(); } return r; };
  if (currentTab === 'home') renderHome();
});
