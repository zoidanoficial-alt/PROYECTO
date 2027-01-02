'use strict';
/* =====================================================================
 *  80.0 y 81.0 · FIERRO INTELLIGENCE
 *  cerebro.js propone y ritmo.js decide cada ejercicio. Aquí se unen:
 *   - inFilter(): motor central. Quita lo que se contradice y dice por qué espera. Un solo cambio de rutina a la vez.
 *   - inLearn(): aprende del resultado y del motivo de un "no". Aceptar no es lo mismo que servir.
 *   - inExplain(): qué vio, con qué datos, por qué, qué propone, qué tan seguro es y qué falta.
 *   - rcTrend(): recuperación contra TU normal (mediana de 4 semanas), nunca con una sola medición.
 *   - lsFacts(): horarios, actividades y hábitos que sí sostienes.
 *   - inMain(): la recomendación principal de hoy. openIntel(): la pantalla.
 *  Reglas: todo es local y determinista; nada cambia sin aceptar; sin reloj funciona igual; sin datos, lo dice.
 *  Los umbrales son criterio de FIERRO, no ciencia probada.
 *  DB.profile.fi.rej = [{ k, t, at, w, d }] rechazos con su motivo · log[].d = datos que motivaron lo aceptado
 * ===================================================================== */
const inFam = k => String(k).split('-')[0];
const inRej = () => { const S = fiS(); return S.rej = S.rej || []; };
const IN_WHY = { luego: ['Ahora no', 14], gusto: ['No me gusta', 180], falso: ['Eso no es cierto', 180], tiempo: ['No tengo tiempo o equipo', 60] };
const IN_FACT = { days: 'days', time: 'dur', calib: 'burn', move: 'gap', rest: 'gap', steps: 'steps' };   // el dato que se apaga cuando dices que no es cierto

/* ---------- Aprender de lo que pasó ---------- */
function inLearn(k) {
  const f = inFam(k), t = todayStr(), L = fiS().log.filter(e => inFam(e.k) === f && e.res), R = inRej().filter(r => inFam(r.k) === f && daysBetween(r.at, t) <= 180);
  const si = L.filter(e => e.res.v === 'si').length, no = L.filter(e => e.res.v === 'no').length; return { si, no, rej: R.length, adj: Math.max(-30, Math.min(12, si * 4 - no * 12 - R.length * 6)) };
}
/** Espera según lo que contestaste o cómo te fue la última vez. */
function inWait(k) {
  const t = todayStr(), r = inRej().filter(x => x.k === k).pop(), bad = fiS().log.filter(e => e.k === k && e.res && e.res.v === 'no').pop();
  return !!(r && daysBetween(r.at, t) < (r.w ? IN_WHY[r.w][1] : 42)) || !!(bad && daysBetween(bad.at, t) < (bad.due || 0) + 90);
}

/* ---------- Recuperación contra tu normal ---------- */
const inMad = (L, m) => fiMed(L.map(x => Math.abs(x - m))) * 1.48;
function rcSeries(k) { const t = todayStr(), now = [], base = [], src = { watch: 0, you: 0 }; for (let i = 0; i <= 34; i++) { const r = (DB.days[addDays(t, -i)] || {}).rec; if (!r || r[k] == null) continue; (i < 7 ? now : base).push(Number(r[k])); src[(r.src || {})[k] === 'watch' ? 'watch' : 'you']++; } return { now, base, src, n: now.length + base.length }; }
/** Necesita 4 de los últimos 7 días y 10 días anteriores. Menos que eso no es una tendencia. */
function rcOne(k) {
  const s = rcSeries(k); if (s.now.length < 4 || s.base.length < 10) return Object.assign({ ok: false }, s); const m = fiMed(s.now), b = fiMed(s.base), sd = inMad(s.base, b), d = m - b;
  const lim = k === 'sleepH' ? Math.max(0.7, sd) : k === 'rhr' ? Math.max(3, 1.2 * sd) : Math.max(b * 0.1, sd); return Object.assign({ ok: true, m, b, d, flag: k === 'rhr' ? d >= lim : d <= -lim, good: k === 'rhr' ? d <= -lim : d >= lim }, s);
}
function rcLoad() { const t = todayStr(), W = [0, 0, 0, 0, 0]; DB.lifts.forEach(l => { const i = Math.floor(daysBetween(l.date, t) / 7); if (i >= 0 && i < 5) W[i]++; }); const P = W.slice(1).filter(Boolean); if (P.length < 3 || !W[0]) return null; const b = fiMed(P); return { now: W[0], b, flag: W[0] > b * 1.35 && W[0] - b >= 12 }; }
/** Áreas independientes: cuerpo, sueño, cómo te sientes, fuerza y carga. lvl: falta | bien | ojo | alto */
function rcTrend() {
  const S = rcOne('sleepH'), P = rcOne('rhr'), V = rcOne('hrv'), t = todayStr(), hits = [], need = []; let areas = 0;
  if (P.ok || V.ok) { areas++; if (P.flag) hits.push({ k: 'body', t: `Tu pulso en reposo subió: ${Math.round(P.m)} esta semana, ${Math.round(P.b)} es tu normal.` }); else if (V.flag) hits.push({ k: 'body', t: `Tu variabilidad bajó: ${Math.round(V.m)} ms esta semana, ${Math.round(V.b)} es tu normal.` }); } else need.push('pulso en reposo');
  if (S.ok) { areas++; if (S.flag) hits.push({ k: 'sleep', t: `Duermes menos que tu normal: ${fmt(S.m, 1)} h, antes ${fmt(S.b, 1)}.` }); } else need.push('sueño');
  let fe = 0, low = 0; for (let i = 0; i < 7; i++) { const r = (DB.days[addDays(t, -i)] || {}).rec; if (!r || (r.energy == null && r.soreness == null)) continue; fe++; if (r.energy <= 2 || r.soreness >= 4) low++; } if (fe >= 2) { areas++; if (low >= 2 && low >= fe / 2) hits.push({ k: 'feel', t: `Llegaste cansado ${low} de ${fe} veces esta semana.` }); } else need.push('cómo llegas a entrenar');
  const dn = doneSessions() >= 6 ? strengthAlerts() : null; if (dn) { areas++; if (dn.length >= 2) hits.push({ k: 'str', t: `Tu fuerza bajó en ${dn.length} ejercicios.` }); }
  const ld = rcLoad(); if (ld) { areas++; if (ld.flag) hits.push({ k: 'load', t: `Hiciste más series que de costumbre: ${ld.now}, lo normal son ${Math.round(ld.b)}.` }); }
  return { lvl: areas < 2 ? 'falta' : hits.length >= 3 ? 'alto' : hits.length === 2 ? 'ojo' : 'bien', hits, areas, need, S, P, V, ld };
}

/* ---------- Tu vida: horarios, actividades y hábitos ---------- */
const lsH = h => { const x = Math.floor(h), m = h - x >= 0.5 ? ':30' : ''; return `${x % 12 || 12}${m} ${x < 12 ? 'a.m.' : 'p.m.'}`; };
function lsFacts() {
  const t = todayStr(), F = [], off = fiS().off, add = (k, a, x, d, n, conf, est) => F.push({ k, a, t: x, d, n, conf, est: !!est, off: !!off[k] });
  const H = DB.sessions.filter(s => s.end && s.start && s.date > addDays(t, -60)).map(s => { const d = new Date(s.start); return d.getHours() + d.getMinutes() / 60; }); if (H.length >= 6) { const m = fiMed(H), near = H.filter(h => Math.abs(h - m) <= 1.5).length, p = near / H.length; add('hour', 'Tu ritmo', p >= 0.6 ? `Sueles entrenar cerca de las ${lsH(m)}` : 'Entrenas a horas distintas', p >= 0.6 ? 'Sirve para calcular cuándo estás recuperado.' : 'No hay un horario fijo, y está bien.', `${near} de ${H.length} entrenos`, H.length >= 12 ? 'alta' : 'media'); }
  const A = {}; (DB.activities || []).forEach(a => { if (a.date > addDays(t, -28) && a.type !== 'reto' && a.type !== 'fuerza') (A[a.type] = A[a.type] || new Set()).add(a.date); }); (DB.runs || []).forEach(r => { if (r.date > addDays(t, -28)) (A.correr = A.correr || new Set()).add(r.date); });
  Object.keys(A).filter(k => A[k].size >= 4 && ACTIVITY_TYPES[k]).sort((a, b) => A[b].size - A[a].size).slice(0, 2).forEach(k => add('act-' + k, 'Tu vida', `${ACTIVITY_TYPES[k][1]}: ${A[k].size} veces en 4 semanas`, '', `${A[k].size} registros`, A[k].size >= 8 ? 'alta' : 'media'));
  const stp = []; let wt = 0; for (let i = 1; i <= 28; i++) { const e = DB.days[addDays(t, -i)]; if (e && e.steps) { stp.push(e.steps); if ((e.wx || {}).steps && e.wx.steps.v === e.steps) wt++; } } if (stp.length >= 10) add('steps', 'Tu vida', `Caminas unos ${nKcal(Math.round(fiMed(stp) / 100) * 100)} pasos al día`, `Tu meta es ${nKcal(DB.profile.steps || 0)}.`, `${stp.length} días${lsSrc(wt, stp.length)}`, stp.length >= 20 ? 'alta' : 'media');
  const S = rcSeries('sleepH'), all = S.now.concat(S.base); if (all.length >= 10) add('sleepn', 'Tu recuperación', `Duermes unas ${fmt(fiMed(all), 1)} horas`, 'Con esto comparo tus noches, no con un número igual para todos.', `${all.length} noches${lsSrc(S.src.watch, all.length)}`, all.length >= 20 ? 'alta' : 'media');
  const P = rcSeries('rhr'), pa = P.now.concat(P.base); if (pa.length >= 10) add('rhrn', 'Tu recuperación', `Tu pulso en reposo normal es ${Math.round(fiMed(pa))}`, '', `${pa.length} días${lsSrc(P.src.watch, pa.length)}`, pa.length >= 20 ? 'alta' : 'media');
  const tg = nOn() ? targets().protein : 0, D = []; for (let i = 1; i <= 21; i++) { const d = addDays(t, -i), x = nIntake(d); D.push([d, x]); } const lg = D.filter(x => x[1]); if (tg && lg.length >= 10) { const ok = lg.filter(x => x[1].p >= tg * 0.9).length; add('prot', 'Tu comida', `Llegas a tu proteína ${ok} de cada ${lg.length} días`, ok / lg.length >= 0.7 ? 'Es un hábito que ya sostienes.' : 'Es lo que más te ayudaría cuidar.', `${lg.length} días de comida`, lg.length >= 17 ? 'alta' : 'media'); }
  const we = D.filter(x => weekdayIdx(x[0]) >= 5), wd = D.filter(x => weekdayIdx(x[0]) < 5), rt = L => L.filter(x => x[1]).length / L.length; if (lg.length >= 8 && rt(wd) - rt(we) >= 0.4) add('wkend', 'Tu comida', 'Los fines de semana casi no anotas comida', 'Por eso tu promedio puede salir más bajo de lo real.', '3 semanas', 'media');
  const yes = fiS().log.length, rj = inRej().length; if (yes + rj >= 3) add('accept', 'Tus decisiones', `Aceptaste ${yes} de ${yes + rj} propuestas`, 'Las que rechazas seguido bajan de prioridad.', `${yes + rj} respuestas`, yes + rj >= 8 ? 'alta' : 'media');
  return F;
}
const lsSrc = (w, n) => !w ? ', anotados por ti' : w >= n ? ', de tu reloj' : `: ${w} de tu reloj y ${n - w} tuyos`;
/** Una meta de pasos que nunca se alcanza no sirve. Propone una cercana a lo que ya haces. */
function lsProps() {
  const t = todayStr(), g = Number(DB.profile.steps) || 0, L = []; for (let i = 1; i <= 21; i++) { const e = DB.days[addDays(t, -i)]; if (e && e.steps) L.push(e.steps); } if (!g || L.length < 14 || fiOff('steps') || hdDef()) return [];
  const m = fiMed(L), hit = L.filter(x => x >= g).length, to = Math.round((m + 1000) / 500) * 500; if (hit > L.length * 0.15 || to > g - 1000) return [];
  return [{ k: 'steps', p: 38, ico: 'footprints', t: `${nKcal(to)} pasos al día, no ${nKcal(g)}`, why: 'Una meta a la que sí llegas te ayuda más. Después la subimos.', data: [`Caminas unos ${nKcal(Math.round(m / 100) * 100)} al día.`, `Llegaste a tu meta ${hit} de ${L.length} días.`], does: 'Cambia tu meta de pasos. Tu comida y tu rutina quedan igual.', due: 21, base: { to }, n: L.length, fn: () => { DB.profile.steps = to; } }];
}

/* ---------- Motor central ---------- */
const IN_PLAN = ['days', 'time', 'block', 'swap', 'skip', 'move'];   // tocan tu rutina
const inLess = x => (x.k === 'kcal' || x.k === 'calib') && x.dir < 0;
/** L = propuestas de todos los módulos. Devuelve las que tienen sentido juntas hoy; las demás quedan en IN_HELD con su razón. */
let IN_HELD = [];
function inFilter(L) {
  const R = rcTrend(), t = todayStr(), out = [], held = [], tired = R.lvl === 'alto' || R.lvl === 'ojo' || L.some(x => x.k === 'deload'), down = !!dlwActive(), run = fiS().log.filter(e => !e.res && e.due && t < addDays(e.at, e.due)), rp = run.find(e => IN_PLAN.includes(inFam(e.k))), rk = run.find(e => e.k === 'kcal' || e.k === 'calib'), pain = Object.keys(DB.days).filter(d => d > addDays(t, -14) && (DB.days[d].pain || []).length).length; let plan = null;
  L.map(x => Object.assign(x, { p: x.p + inLearn(x.k).adj })).sort((a, b) => b.p - a.p).forEach(x => {
    const f = inFam(x.k), no = w => held.push({ k: x.k, t: x.t, w });
    if (tired && inLess(x)) return no('Hay señales de cansancio. Comer menos ahora te frenaría la recuperación.');
    if ((tired || down) && (f === 'stall' || f === 'block' || f === 'move')) return no(down ? 'Estás en semana ligera. Lo vemos cuando termine.' : 'Primero recupérate: el cansancio puede ser la causa.');
    if (pain >= 2 && f === 'stall') return no('Tuviste molestias estas semanas. Primero que no duela.');
    if (rk && (f === 'kcal' || f === 'calib')) return no(`Todavía estoy viendo si sirvió: ${rk.t}.`);
    if (IN_PLAN.includes(f) && rp) return no(`Todavía estoy viendo si sirvió: ${rp.t}. Si muevo otra cosa, no sabríamos cuál fue.`);
    if (IN_PLAN.includes(f)) { if (plan) return no(`Un cambio de rutina a la vez. Primero: ${plan}.`); plan = x.t; }
    out.push(x);
  }); IN_HELD = held; return out;
}
/** Qué tan seguro es y qué falta. Cuenta datos; no adivina. */
function inExplain(x) {
  const f = inFam(x.k), M = fiModel(), miss = []; let c = 'media', w = '';
  if (f === 'calib' || f === 'kcal') { const o = nObserved(), C = cxCheck(); c = o.ok && o.logged >= 17 && o.weighs >= 12 ? 'alta' : 'media'; w = o.ok ? `${o.logged} días de comida y ${o.weighs} pesajes` : ''; if (!o.ok || o.logged < 17) miss.push('más días con la comida completa'); if (C.ok && C.fit) { c = 'alta'; w += '. Tu reloj coincide'; } else if (C.ok && !C.fit && !(cxS().cal)) miss.push('saber si anotas todo lo que comes'); }
  else if (f === 'deload') { c = x.data.length >= 3 ? 'alta' : 'media'; w = `${x.data.length} señales`; const R = rcTrend(); if (!R.S.ok) miss.push('tu sueño'); if (!R.P.ok && !R.V.ok) miss.push('tu pulso en reposo'); }
  else if (f === 'days') { c = M.days && M.days.W.length >= 6 ? 'alta' : 'media'; w = M.days ? `${M.days.W.length} semanas` : ''; }
  else if (f === 'time') { c = M.dur && M.dur.n >= 9 ? 'alta' : 'media'; w = M.dur ? `${M.dur.n} sesiones` : ''; }
  else if (f === 'move' || f === 'rest') { c = 'baja'; w = 'coincidencia en tus datos'; miss.push('más semanas para confirmarlo'); }
  else if (f === 'block') { c = 'baja'; w = 'regla general de 4 semanas, no un patrón tuyo'; }
  else if (f === 'steps') { c = x.n >= 18 ? 'alta' : 'media'; w = `${x.n} días`; }
  else if (f === 'skip' || f === 'swap') { c = 'alta'; w = 'lo repetiste varias veces'; }
  else w = 'tu historial de ese ejercicio';
  const L = inLearn(x.k); return { c, w, miss, past: L.si + L.no ? `Este tipo de cambio te sirvió ${L.si} de ${L.si + L.no} ${L.si + L.no === 1 ? 'vez' : 'veces'}.` : '' };
}
const inConfHtml = E => `<p class="in-c ${E.c}"><i></i><span><b>${FI_CONF[E.c]}</b>${E.w ? ' · ' + esc(E.w) : ''}${E.miss.length ? `<small>Me falta: ${esc(E.miss.join(' y '))}.</small>` : ''}${E.past ? `<small>${esc(E.past)}</small>` : ''}</span></p>`;
{ const a = fiNo; fiNo = function (k) { return inWait(k) || a.apply(this, arguments); }; }
{ const a = fiProposals; fiProposals = function () { const L = a.apply(this, arguments); lsProps().forEach(x => { if (!fiNo(x.k) && !fiRun(x.k)) L.push(x); }); return inFilter(L); }; }
{ const a = fiModel; fiModel = function () { const M = a.apply(this, arguments); if (M.ls && M.lsO === JSON.stringify(fiS().off) && Date.now() - M.ls < 1500) return M; M.ls = Date.now(); M.lsO = JSON.stringify(fiS().off); M.F = M.F.filter(f => !f.ls).concat(lsFacts().map(f => Object.assign(f, { ls: 1 }))); return M; }; }
{ const a = fiEval; fiEval = function (e) {
  const r = a.apply(this, arguments); if (!r || e.k !== 'steps') return r; const t = todayStr(), L = []; for (let i = 1; i <= 21; i++) { const d = addDays(t, -i), x = DB.days[d]; if (d > e.at && x && x.steps) L.push(x.steps); }
  if (L.length < 10) return { v: 'nose', d: 'Hay pocos días con pasos.' }; const h = L.filter(x => x >= e.base.to).length; return { v: h >= L.length * 0.5 ? 'si' : 'no', d: `Llegaste ${h} de ${L.length} días.` };
}; }
{ const a = dlwSignals; dlwSignals = function () { const o = a.apply(this, arguments), b = rcTrend().hits.find(h => h.k === 'body'); if (b) o.push({ k: 'body', ico: 'heart-pulse', t: b.t.replace(/\.$/, '') }); return o; }; }

/* ---------- La recomendación de hoy ---------- */
const inAsked = r => !!r && (r.q || r.energy != null || r.soreness != null || r.sleepQ != null);
/** Siempre hay una sola. go: a dónde lleva; act: cambio que requiere tu toque. */
function inMain() {
  const t = todayStr(), d = DB.days[t] || {}, r = d.rec || {}, T = rcTrend(), s = activeSession(), done = DB.sessions.some(x => x.end && x.date === t), C = (c, w, miss) => ({ c, w, miss: miss || [], past: '' });
  if (fiReady()) { const n = Math.min(fiProposals().length, isBeginner() ? 1 : 3), e = fiDue().length; if (n || e) return { k: 'rev', ico: 'brain', t: 'Tu revisión de la semana', why: [n && `${n} ${n === 1 ? 'propuesta' : 'propuestas'}`, e && `${e} ${e === 1 ? 'resultado' : 'resultados'}`].filter(Boolean).join(' y ') + '. Tú decides qué cambia.', data: [], b: 'Ver', go: () => openReview() }; }
  const short = r.sleepH != null && (r.sleepH < 5 || (T.S.ok && r.sleepH < T.S.b - 1.5 && r.sleepH < 7));
  const tr = s || (x => x && x.ex && x.ex.length)(dayPlan(t)), tired = T.lvl === 'alto' || T.lvl === 'ojo';
  if (!done && !tr && tired) return { k: 'rest', ico: 'moon', t: 'Hoy descansa bien', why: 'No te toca entrenar y te cae bien. Cuida tu sueño; mañana lo volvemos a ver.', data: T.hits.map(h => h.t), conf: C(T.lvl === 'alto' ? 'alta' : 'media', `${T.hits.length} señales`, T.need) };
  if (tr && !done && !dlwActive() && !d.plan && !inAsked(r) && (T.lvl === 'alto' || T.lvl === 'ojo' || short)) { const data = (short ? [`Hoy dormiste ${fmt(r.sleepH, 1)} h${(r.src || {}).sleepH === 'watch' ? ', según tu reloj' : ''}.`] : []).concat(T.hits.map(h => h.t)); return { k: 'light', ico: 'bed', t: 'Hoy conviene ir más ligero', why: 'Una serie menos en cada ejercicio y el mismo peso. Así entrenas sin sumar cansancio.', data, conf: C(T.lvl === 'alto' ? 'alta' : T.lvl === 'ojo' ? 'media' : 'baja', T.lvl === 'bien' || T.lvl === 'falta' ? 'solo una noche' : `${T.hits.length} señales`, T.need), b: 'Más ligero', act: () => { day(t).plan = 'reducir'; if (s) { s.adjust = 'reducir'; s.adjustDone = true; } }, no: () => { day(t).plan = 'mantener'; } }; }
  const nd = !done && !s && dayPlan(t); if (nd && nd.ex && nd.ex.length && d.plan !== 'reducir' && d.plan !== 'modificar') { const up = nd.ex.map(e => [e[0], coachFor(e[0], e[2])]).find(x => x[1].kind === 'subir' && x[1].sug.a.w); if (up) { const g = up[1].sug.a; return { k: 'up', ico: 'trending-up', t: `Hoy sube en ${up[0]}`, why: `${g.w} ${up[1].u} × ${g.r}. ${up[1].text}`, data: [], conf: C((fiIdx().H[up[0]] || []).length >= 6 ? 'alta' : 'media', `${(fiIdx().H[up[0]] || []).length} sesiones de ese ejercicio`), b: 'Ir a entrenar', go: () => { closeModal(); showTab('train'); } }; } }
  const pf = nOn() && lsFacts().find(f => f.k === 'prot' && !f.off); if (pf && /cuidar/.test(pf.d)) return { k: 'prot', ico: 'utensils', t: 'Cuida tu proteína', why: 'Es el hábito que más le falta a tu plan. Agrega una porción en la comida donde menos comes.', data: [pf.t + '.'], conf: C(pf.conf, pf.n), b: 'Ver mi comida', go: () => { closeModal(); showTab('food'); } };
  if (doneSessions() < 6) return { k: 'new', ico: 'sprout', t: 'Te estoy conociendo', why: `Llevas ${doneSessions()} ${doneSessions() === 1 ? 'entreno' : 'entrenos'}. Con 6 empiezo a ver patrones, y con 3 o 4 semanas ya te propongo cambios.`, data: [] };
  return { k: 'ok', ico: 'check', t: 'Vas bien, no cambies nada', why: dlwActive() ? 'Estás en tu semana ligera. Síguela tranquilo.' : 'No veo nada que corregir hoy. Seguir igual también es una decisión.', data: [], conf: C(T.areas >= 4 ? 'alta' : 'media', `revisé ${T.areas} ${T.areas === 1 ? 'área' : 'áreas'}`, T.need) };
}
function inDo(x, yes, after) {
  const t = todayStr(), B = JSON.stringify(DB.days[t] || null), s = activeSession(), b = s && [s.adjust, s.adjustDone]; (yes ? x.act : x.no)(); saveData(); render(currentTab); if (after) after();
  snack(yes ? 'Listo: una serie menos en cada uno' : 'Va normal', 'Deshacer', () => { const o = JSON.parse(B); if (o) DB.days[t] = o; else delete DB.days[t]; if (s) [s.adjust, s.adjustDone] = b; saveData(); render(currentTab); if ($('#in-x')) openIntel(); });
}

/* ---------- Pantalla ---------- */
function inTrends() {
  const T = rcTrend(), A = rtAvance(), O = [], W = tpTrend(21), M = fiModel(), k = n => signed(n, 1); const put = (i, a, b, c, go) => O.push({ i, a, b, c, go });
  put('trending-up', 'Fuerza', A.n ? `${A.ok} de ${A.n} ejercicios ${A.def ? 'se sostienen o suben' : 'suben'}` : 'Aquí sale cuando juntes 3 semanas', A.n ? A.ok >= A.n * 0.6 ? 'up' : 'eq' : '', () => openAvance(openIntel));
  if (M.days) put('calendar', 'Constancia', `${fmt(M.days.md, M.days.md % 1 ? 1 : 0)} días por semana, planeas ${M.days.plan}`, M.days.md >= M.days.plan ? 'up' : M.days.md <= M.days.plan - 1.5 ? 'bad' : 'eq');
  if (W && W.span >= 13) put('user', 'Peso', `${signed(W.perDay * 7, 2)} kg por semana`, '');
  if (T.S.ok) put('moon', 'Sueño', `${fmt(T.S.m, 1)} h esta semana, ${fmt(T.S.b, 1)} es tu normal`, T.S.flag ? 'bad' : T.S.good ? 'up' : 'eq'); if (T.P.ok) put('heart-pulse', 'Pulso en reposo', `${Math.round(T.P.m)} esta semana, ${Math.round(T.P.b)} es tu normal`, T.P.flag ? 'bad' : T.P.good ? 'up' : 'eq'); if (T.V.ok) put('gauge', 'Variabilidad', `${Math.round(T.V.m)} ms esta semana, ${Math.round(T.V.b)} es tu normal`, T.V.flag ? 'bad' : T.V.good ? 'up' : 'eq');
  if (cxBurn(addDays(todayStr(), -1)) || cxBurn(todayStr())) { const C = cxCheck(); put('utensils', 'Comido y gastado', C.ok ? C.fit ? 'Tu reloj y tu peso coinciden' : cxS().cal ? 'Ya corregido contigo' : 'No coinciden. Ayúdame a saber por qué' : 'Comparando tu reloj con tu peso', C.ok && !C.fit && !cxS().cal ? 'bad' : 'eq', openBalance); } return O;
}
const IN_LV = { falta: ['Recuperación: me faltan datos', ''], bien: ['Recuperación: normal para ti', 'up'], ojo: ['Recuperación: dos señales de cansancio', 'bad'], alto: ['Recuperación: cansancio acumulado', 'bad'] };
function openIntel() {
  FIC.m = null; const X = inMain(), T = rcTrend(), P = fiProposals(), S = fiS(), R = { si: 'Sirvió', no: 'No sirvió', nose: 'No se pudo saber' }, V = IN_LV[T.lvl], nx = S.last && daysBetween(S.last, todayStr()) < 7 ? addDays(S.last, 7) : null;
  const hist = S.log.map(e => ({ at: e.at, t: e.t, s: e.res ? R[e.res.v] + (e.res.d ? '. ' + e.res.d : '') : e.due ? `Aceptado. Lo reviso el ${shortDate(addDays(e.at, e.due))}.` : 'Aceptado.', d: e.d })).concat(inRej().map(r => ({ at: r.at, t: r.t, s: 'Dijiste que no' + (r.w ? `: ${IN_WHY[r.w][0].toLowerCase()}.` : '.'), d: r.d }))).sort((a, b) => a.at < b.at ? 1 : -1).slice(0, 15);
  const D = (id, t, s, h) => `<details class="cx-d" id="${id}"><summary><span><b>${t}</b><small>${s}</small></span></summary><div>${h}</div></details>`;
  openModal(`<div class="fi in"><div class="hx-eyebrow">FIERRO INTELLIGENCE</div>
    <section class="fi-p in-m"><div class="fi-h">${ico(X.ico, 24)}<b>${esc(X.t)}</b></div><p>${esc(X.why)}</p>${X.data.length ? `<ul>${X.data.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}${X.conf ? inConfHtml(X.conf) : ''}${X.act ? `<div class="fi-b"><button id="in-y">${X.b}</button><button class="secondary" id="in-n">Igual</button></div>` : X.go ? `<button class="block" id="in-go">${X.b}</button>` : ''}</section>
    <div class="ds-h">Cómo vas</div>${inTrends().map((x, i) => `<${x.go ? 'button' : 'div'} class="cx-r" ${x.go ? `data-int="${i}"` : ''}>${ico(x.i, 20)}<span class="grow"><b>${x.a}</b><small>${esc(x.b)}</small></span>${x.c ? `<em class="in-${x.c}">${{ up: 'Bien', eq: 'Igual', bad: 'Ojo' }[x.c]}</em>` : ''}</${x.go ? 'button' : 'div'}>`).join('')}
    ${D('in-rc', V[0], T.hits.length ? T.hits.length === 1 ? '1 señal. Una sola no basta para cambiar nada' : `${T.hits.length} señales` : T.areas ? `Revisé ${T.areas} ${T.areas === 1 ? 'área' : 'áreas'}` : 'Registra cómo llegas a entrenar', `${T.hits.length ? `<ul>${T.hits.map(h => `<li>${esc(h.t)}</li>`).join('')}</ul>` : '<p class="small">Nada fuera de tu normal esta semana.</p>'}${T.need.length ? `<p class="small muted">Me falta: ${T.need.join(', ')}. Funciona sin reloj: lo puedes anotar en tu chequeo.</p>` : ''}<p class="small muted">Comparo tus últimos 7 días con tus 4 semanas anteriores. No es un diagnóstico médico.</p>`)}
    ${IN_HELD.length ? D('in-hd', 'En espera', `${IN_HELD.length} ${IN_HELD.length === 1 ? 'idea que hoy no conviene' : 'ideas que hoy no convienen'}`, IN_HELD.map(h => `<div class="fi-s"><b>${esc(h.t)}</b><small>${esc(h.w)}</small></div>`).join('')) : ''}
    ${hist.length ? D('in-hs', 'Historial', `${hist.length} ${hist.length === 1 ? 'recomendación' : 'recomendaciones'} y cómo te fue`, hist.map(h => `<div class="fi-s"><b>${esc(h.t)}</b><small>${shortDate(h.at)} · ${esc(h.s)}</small>${(h.d || []).length ? `<small>${esc(h.d.join(' '))}</small>` : ''}</div>`).join('')) : ''}
    <button class="kit-item in-k" id="in-know">${ico('brain', 20)}<span class="grow"><b>Lo que sé de ti</b><small>${fiModel().F.length} ${fiModel().F.length === 1 ? 'dato' : 'datos'}. Apaga los que no sean ciertos</small></span>${ico('chevron-right', 16)}</button>
    ${doneSessions() >= 3 && X.k !== 'rev' ? `<button class="kit-item in-k" id="in-rev">${ico('calendar', 20)}<span class="grow"><b>Revisión de la semana</b><small>${nx ? `La próxima es el ${shortDate(nx)}` : P.length ? 'Lista' : 'Sin propuestas por ahora'}</small></span>${ico('chevron-right', 16)}</button>` : ''}
    <p class="small muted">Son cálculos con tus registros, dentro de tu teléfono. Nada cambia si no lo aceptas.</p><button class="ghost block" id="in-x">Cerrar</button></div>`, m => {
    m.scrollTop = 0; const L = inTrends(); $$('[data-int]', m).forEach(b => b.onclick = () => L[b.dataset.int].go()); const on = (i, f) => { const b = $('#' + i, m); if (b) b.onclick = f; };
    on('in-y', () => inDo(X, true, openIntel)); on('in-n', () => inDo(X, false, openIntel)); on('in-go', () => X.go()); on('in-know', () => openKnow(openIntel)); on('in-rev', () => openReview()); on('in-x', closeModal);
  });
}
/** "No": se guarda al momento; el motivo es opcional y cambia cuándo vuelve. */
function inReject(x) {
  const S = fiS(), e = { k: x.k, t: x.t, at: todayStr(), w: null, d: (x.data || []).slice(0, 3) }; inRej().push(e); S.rej = S.rej.slice(-60); saveData(); let off = null;
  openModal(`<div class="fi"><h3>Listo, no lo cambio</h3><p>¿Por qué no? Me sirve para no insistir.</p><div class="in-w">${Object.keys(IN_WHY).map(k => `<button class="secondary block" data-inw="${k}">${IN_WHY[k][0]}</button>`).join('')}</div><button class="ghost block" id="iw-x">Prefiero no decir</button></div>`, m => {
    const end = w => { e.w = w; if (w === 'falso') { const f = x.k.startsWith('move-') || x.k.startsWith('rest-') ? 'gap-' + x.k.split('-')[1] : IN_FACT[inFam(x.k)]; if (f && !S.off[f]) { S.off[f] = 1; off = f; } } FIC.m = null; saveData(); openReview(); snack(w === 'luego' ? 'Te pregunto en 2 semanas' : off ? 'Dejo de usar ese dato' : `No insisto en ${Math.round((w ? IN_WHY[w][1] : 42) / 7)} semanas`, 'Deshacer', () => { S.rej = S.rej.filter(r => r !== e); if (off) delete S.off[off]; FIC.m = null; saveData(); if ($('.fi')) openReview(); }); };
    $$('[data-inw]', m).forEach(b => b.onclick = () => end(b.dataset.inw)); $('#iw-x', m).onclick = () => end(null);
  });
}
/* En Nutrición, el mismo criterio: cansado no se baja comida, y lo que aceptes ahí también se revisa después. */
let IN_FOOD = false;
{ const a = nAdvice; nAdvice = function () { const r = a.apply(this, arguments); if (!IN_FOOD || !r || r.st !== 'adjust' || r.delta >= 0) return r; const T = rcTrend(); return T.lvl === 'ojo' || T.lvl === 'alto' ? Object.assign({}, r, { st: 'check', delta: 0, title: 'Primero recupérate', text: `Tu peso pide un ajuste, pero hay señales de cansancio: ${T.hits[0].t} Comer menos ahora te frenaría. Lo vemos cuando se normalice.` }) : r; }; }
window.addEventListener('load', () => {
  const rf = renderFood; renderFood = function () {
    IN_FOOD = true; try { return rf.apply(this, arguments); } finally { IN_FOOD = false; const b = $('#ns-apply'), f = b && b.onclick; if (f && !b.inl) { b.inl = 1; b.onclick = function () { const x = nAdvice(); if (x) { fiS().log.push({ id: uid(), k: 'kcal', t: `${Math.abs(x.delta)} kcal ${x.delta > 0 ? 'más' : 'menos'} al día`, at: todayStr(), due: 21, base: null, d: (x.why || []).slice(0, 3) }); } return f.apply(this, arguments); }; } }
  };
  const or = openReview; openReview = function () {
    const r = or.apply(this, arguments), m = $('.fi'), k = $('#fi-know'); if (!m) return r; $$('[data-fip]', m).forEach(c => { const x = FI_LIST[c.dataset.fip], d = $('.fi-d', c); if (x && d) d.insertAdjacentHTML('afterend', inConfHtml(inExplain(x))); }); $$('[data-fin]', m).forEach(b => b.onclick = () => inReject(FI_LIST[b.dataset.fin]));
    if (k) { const g = $('#rt-go', m); if (g) g.remove(); k.id = 'fi-int'; $('b', k).textContent = 'FIERRO Intelligence'; $('small', k).textContent = IN_HELD.length ? `Cómo vas, y ${IN_HELD.length} ${IN_HELD.length === 1 ? 'idea' : 'ideas'} en espera` : 'Cómo vas, tu historial y lo que sé de ti'; k.onclick = openIntel; } return r;
  };
  const rh = renderHome; renderHome = function () {
    const r = rh.apply(this, arguments); try { const v = $('#view-home'), h = v && $('.hero', v); if (h && !$('#fi-row', v) && !$('#in-row', v)) { const X = inMain(); if (X.k === 'light' || X.k === 'up' || X.k === 'prot') { h.insertAdjacentHTML('afterend', `<button class="kit-item fi-row" id="in-row">${ico(X.ico, 22)}<span class="grow"><b>${esc(X.t)}</b><small>${esc(X.k === 'light' ? X.data[0] || X.why : X.k === 'up' ? X.why.split('. ')[0] : X.data[0])}</small></span>${ico('chevron-right', 16)}</button>`); $('#in-row', v).onclick = openIntel; } } } catch (e) { console.error(e); } return r;
  };
  const pm = renderMore; renderMore = function () { const r = pm.apply(this, arguments), b = $('#pf-fi'); if (b) { $('b', b).textContent = 'FIERRO Intelligence'; $('small', b).textContent = 'Qué te conviene, cómo vas y por qué'; b.onclick = openIntel; } return r; };
  if (currentTab === 'home') renderHome();
});
