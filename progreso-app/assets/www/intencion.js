'use strict';
/* =====================================================================
 *  58.0 · ENTRENA CON INTENCIÓN
 *  1. Una misión por entreno: una sola meta clara, sacada de tu historial. Modo Zeus: superar tu mejor marca.
 *  2. Al terminar: ¿salió? y qué mejoras la próxima. Lo que contestas te sale la siguiente vez que toque ese día.
 *  3. Tu punto débil: el músculo que menos trabajas, con un reto de 4 semanas y medida al inicio y al final.
 *  Todo se puede ignorar: no abre ventanas al empezar ni bloquea nada.
 *  Seguridad: con dolor, descarga o cansancio la misión es cuidarte, y el Modo Zeus no se ofrece.
 *  Se guarda en sesión.it = {k, ex, w, r, z, ok}, sesión.itn y DB.profile.it = {wk, hist, snz}.
 * ===================================================================== */
const itSt = () => DB.profile.it = DB.profile.it || { wk: null, hist: [], snz: null };
const itWk = () => (DB.profile.it && DB.profile.it.wk) || null;
const IT_FIX = { desc: 'Descansar más', tec: 'Mi técnica', foco: 'Mi concentración', ener: 'Mi energía', peso: 'Más peso', nada: 'Voy bien' };
const itSets = (s, ex) => DB.lifts.filter(l => l.sid === s.id && (!ex || l.ex === ex));
const itHit = (l, w, r) => (l.w || 0) >= w - 0.05 && l.r >= r;
const itVal = (it, u) => setTxt({ w: it.w, r: it.r }, u || unitFor(it.ex));

/* ---------- 1. La misión ---------- */
const itCare = s => s.adjust === 'modificar' || s.adjust === 'reducir' || isDeload() || !!dlwActive();
/** Meta de hoy en un ejercicio: lo que ya te recomienda FIERRO. null si no hay historial, hay dolor o toca bajar. */
function itGoal(s, e) {
  if (recentPain(e[0])) return null;
  const c = coachFor(e[0], e[2]); if (!c.sug) return null;
  const w = toKg(c.sug.a.w || 0, c.u), r = c.sug.a.r, t = c.sug.last && c.sug.last.top;
  if (t && w < (t.w || 0) * 0.96) return null;   // toca bajar; menos que eso es solo el redondeo de kg a lb
  return r > 0 && !(t && itHit(t, w, r) && c.kind !== 'estancado' && !c.sug.last.back) ? { k: 'goal', ex: e[0], w, r } : null;
}
/** Modo Zeus: una repetición más que tu mejor serie de los últimos 4 meses. */
function itZeus(s, ex) {
  if (isBeginner() || itCare(s) || recentPain(ex)) return null;
  const L = DB.lifts.filter(l => l.ex === ex && l.sid !== s.id && l.r > 0 && l.date >= addDays(todayStr(), -120)); if (L.length < 3) return null;
  const bw = L.every(l => !l.w), top = L.reduce((a, l) => (bw ? l.r > a.r : e1rm(l.w, l.r) > e1rm(a.w, a.r)) ? l : a);
  return top.r + 1 <= (bw ? 50 : 15) ? { k: 'goal', z: 1, ex, w: top.w || 0, r: top.r + 1 } : null;
}
const itPrev = s => DB.sessions.filter(x => x.end && x.id !== s.id && x.dayName === s.dayName && x.start < s.start).sort((a, b) => b.start - a.start)[0] || null;
/** Opciones en orden: punto débil → lo que quedó pendiente → compuestos → el resto. */
function itOptions(s) {
  const p = itPrev(s), pend = p && p.it && p.it.k === 'goal' && !p.it.ok ? p.it.ex : null, wk = itWk();
  return sessionExercises(s).map((e, i) => { const g = itGoal(s, e); return g && Object.assign(g, { sc: (wk && exInfo(e[0]).g === wk.g ? 100 : 0) + (e[0] === pend ? 50 : 0) + (exInfo(e[0]).t === 'c' ? 20 : 0) - i }); })
    .filter(Boolean).sort((a, b) => b.sc - a.sc).map(({ sc, ...g }) => g);
}
function itPick(s) {
  const E = sessionExercises(s); if (!E.length) return null;
  if (itCare(s)) return { k: 'care' };
  const o = itOptions(s)[0]; if (o) return o;
  const n = E.find(e => !lastTime(e[0], s.id) && !recentPain(e[0])); return n ? { k: 'start', ex: n[0] } : { k: 'care' };
}
function itMet(s) {
  const it = s.it; if (!it) return false;
  const L = itSets(s, it.k === 'care' ? null : it.ex); if (!L.length) return false;
  return it.k === 'goal' ? L.some(l => itHit(l, it.w, it.r)) : it.k === 'start' ? true : !!s.end && L.every(l => l.rir == null || l.rir >= 2);
}
const itText = it => it.k === 'care' ? 'Técnica limpia y con reserva' : it.k === 'start' ? `Encuentra tu peso en ${it.ex}` : it.df && !it.z ? `Iguala ${itVal(it)} en ${it.ex}` : `${it.ex} · ${itVal(it)}`;
/** Elige la misión si falta, o la cambia si ese ejercicio ya no está en el entreno. Devuelve true si se acaba de cumplir. */
function itSync(s) {
  const names = sessionExercises(s).map(e => e[0]);
  if (!s.reop && s.date === todayStr() && (!s.it || (s.it.k === 'care') !== itCare(s) && !(s.it.k !== 'care' && s.it.ok) || (s.it.ex && !names.includes(s.it.ex) && !itSets(s, s.it.ex).length))) { const n = itPick(s); if (JSON.stringify(n) !== JSON.stringify(s.it || null)) { s.it = n; saveData(); } }
  if (!s.it) return false; const ok = itMet(s), was = !!s.it.ok; if (ok !== was) { s.it.ok = ok; saveData(); } return ok && !was;
}
function itLine(s) {
  const it = s.it, p = itPrev(s), n = p && p.itn && p.itn !== 'nada' ? IT_FIX[p.itn] : null;
  return `<button class="it-line${it.ok ? ' ok' : ''}${it.z ? ' z' : ''}" id="it-open">${ico(it.ok ? 'check' : it.z ? 'zap' : 'target', 18)}<span><small>${it.ok ? 'Misión cumplida' : it.z ? 'Modo Zeus' : 'Tu misión de hoy'}</small><b>${esc(itText(it))}</b>${n ? `<small>La vez pasada anotaste: ${esc(n.toLowerCase())}</small>` : ''}</span>${ico('chevron-right', 16)}</button>`;
}
function openIntent() {
  const s = activeSession(); if (!s || !s.it) return; const it = s.it, care = itCare(s), O = care ? [] : itOptions(s).slice(0, 4), z = it.ex && it.k === 'goal' ? itZeus(s, it.ex) : null;
  const same = g => it.k === g.k && it.ex === g.ex && !it.z === !g.z, L = O.some(same) || it.z || it.k !== 'goal' ? O : [it].concat(O).slice(0, 4), zz = z && !L.some(g => g.ex === z.ex && g.w >= z.w - 0.05 && g.r >= z.r) ? z : it.z ? it : null;
  const set = g => { s.it = Object.assign({}, g); delete s.it.ok; itSync(s); saveData(); closeModal(); keepScroll(() => renderSession(s)); };
  openModal(`<div class="it"><h3 style="margin:0 44px 4px 0">Tu misión de hoy</h3>
    <p class="small muted" style="margin-top:0">${care ? 'Hoy toca cuidarte: técnica limpia y termina cada serie con 2 o 3 repeticiones de reserva. Eso también es ir en serio.' : it.k === 'start' ? 'Primera vez con este ejercicio. Encuentra un peso que controles bien: desde ahí medimos todo.' : 'Una sola meta. Si sale, el entreno ya valió.'}</p>
    ${L.length ? `<div class="kit-list">${L.map((g, i) => `<button class="kit-item${same(g) ? ' on' : ''}" data-itg="${i}">${ico('target', 20)}<span class="grow"><b>${esc(g.ex)}</b><small>${esc(itVal(g))}${itWk() && exInfo(g.ex).g === itWk().g ? ' · tu punto débil' : ''}</small></span>${same(g) ? ico('check', 18) : ''}</button>`).join('')}</div>` : ''}
    ${zz ? `<button class="it-z${it.z ? ' on' : ''}" id="it-z">${ico('zap', 22)}<span><b>Modo Zeus</b><small>${esc(zz.ex)}: ${esc(itVal(zz))}. Superas tu mejor marca de los últimos meses. Solo si la técnica aguanta.</small></span>${it.z ? ico('check', 18) : ''}</button>` : ''}
    <div class="ds-h">¿Qué necesitas antes de empezar?</div>
    <div class="grid2"><button class="secondary" id="it-fire">${ico('flame', 18, 'lead')}Prenderme</button><button class="secondary" id="it-calm">${ico('wind', 18, 'lead')}Calmarme</button></div>
    <button class="ghost block" id="it-x" style="margin-top:8px">← Volver al entreno</button></div>`, m => {
    $$('[data-itg]', m).forEach(b => b.onclick = () => set(L[Number(b.dataset.itg)]));
    const zb = $('#it-z', m); if (zb) zb.onclick = () => it.z ? closeModal() : set(zz);
    $('#it-fire', m).onclick = async () => { closeModal(); vibrate(60); if (!await fxPlay('inicio')) toast('No pude tocar la música'); };
    $('#it-calm', m).onclick = () => openBreath(openIntent, 1);
    $('#it-x', m).onclick = () => closeModal();
  });
}

/* ---------- 2. Al terminar ---------- */
const itCount = () => DB.sessions.filter(s => s.end && s.it && s.it.ok).length;
function itSumHtml(s) {
  const it = s.it, n = itCount(), L = it.k === 'goal' ? itSets(s, it.ex) : [], best = L.length ? L.reduce((a, l) => (l.w || 0) > (a.w || 0) || (l.w === a.w && l.r > a.r) ? l : a) : null;
  const wk = itWeakHint();
  return `<div class="it-sum${it.ok ? ' ok' : ''}">${ico(it.ok ? (it.z ? 'zap' : 'check') : 'target', 20)}<span><b>${it.ok ? (it.z ? 'Modo Zeus cumplido' : 'Misión cumplida') : 'Tu misión sigue en pie'}</b><small>${esc(itText(it))}.${it.ok ? ` ${n === 1 ? 'Es la primera.' : `Van ${n}.`}` : it.k === 'goal' ? ` ${best ? `Hoy: ${esc(setTxt(best, unitFor(it.ex)))}. ` : ''}Te la guardo para la próxima.` : ''}</small></span></div>
    <div class="it-q">¿Qué mejoras la próxima vez?</div><div class="chips it-chips">${Object.keys(IT_FIX).map(k => `<button class="chip-btn${s.itn === k ? ' on' : ''}" data-itn="${k}">${IT_FIX[k]}</button>`).join('')}</div>
    ${wk ? `<button class="kit-item it-hint" id="it-wk">${ico('crosshair', 20)}<span class="grow"><b>Tu punto débil: ${GROUPS[wk.g].toLowerCase()}</b><small>Hazlo tu reto de 4 semanas</small></span>${ico('chevron-right', 16)}</button>` : ''}`;
}

/* ---------- 3. Punto débil ---------- */
ICONS_L.crosshair = ICONS_L.crosshair || '<circle cx="12" cy="12" r="10"/> <path d="M22 12h-4"/> <path d="M6 12H2"/> <path d="M12 6V2"/> <path d="M12 22v-4"/>';   // Lucide, licencia ISC
const IT_DAYS = 28, IT_G = ['pecho', 'espalda', 'hombro', 'biceps', 'triceps', 'pierna', 'femoral', 'gluteo', 'pantorrilla'];
const IT_DEF = { pecho: ['Press inclinado con mancuernas', 'Chest press (máquina)'], espalda: ['Jalón al pecho', 'Remo con mancuerna'], hombro: ['Elevaciones laterales'], biceps: ['Curl martillo', 'Curl predicador'], triceps: ['Extensión de tríceps en polea', 'Press francés'], pierna: ['Prensa 45°', 'Sentadilla goblet con mancuerna'], femoral: ['Curl femoral sentado', 'Peso muerto rumano'], gluteo: ['Hip thrust', 'Puente de glúteo con barra'], pantorrilla: ['Elevación de talones de pie', 'Elevación de talones sentado'] };
const itN = v => fmt(v, Math.round(v * 10) % 10 ? 1 : 0);
/** Mejor marca en un rango: 1RM estimado, o repeticiones si es con tu peso. */
function itBest(ex, a, b) { const L = DB.lifts.filter(l => l.ex === ex && l.date >= a && l.date <= b && l.r > 0 && !l.odd); if (!L.length) return null; const bw = L.every(l => !l.w); return { bw, v: Math.max(...L.map(l => bw ? l.r : l.w > 0 ? e1rm(l.w, Math.min(l.r, 15)) : 0)) }; }
/** El ejercicio con el que se mide el músculo: el que más haces; si hay empate, un compuesto. */
function itMainEx(g) {
  const from = addDays(todayStr(), -41), n = {}; DB.lifts.forEach(l => { if (l.date >= from && exInfo(l.ex).g === g) n[l.ex] = (n[l.ex] || 0) + 1; });
  return Object.keys(n).sort((a, b) => n[b] + (exInfo(b).t === 'c' ? 2 : 0) - n[a] - (exInfo(a).t === 'c' ? 2 : 0))[0] || IT_DEF[g].find(x => EX[x] && okForMe(x)) || null;
}
/** Lectura por músculo de las últimas 4 semanas. null si todavía no hay datos suficientes. */
function itScan() {
  const t = todayStr(), a = addDays(t, -27), L = DB.lifts.filter(l => l.date <= t); if (!L.length) return null;
  const days = new Set(L.filter(l => l.date >= a).map(l => l.date)).size, first = L.reduce((m, l) => l.date < m ? l.date : m, t); if (days < 6 || first > addDays(t, -20)) return null;
  const st = tpStrength();
  return IT_G.map(g => { const v = frSets(g, a, t), goal = frGoal(g), pct = st[g] ? st[g].pct : null, pain = L.some(l => l.date >= addDays(t, -14) && exInfo(l.ex).g === g && recentPain(l.ex)); return { g, v, goal, pct, pain, sc: Math.max(0, 1 - v / goal) * 100 + (pct != null && pct < -2 ? 15 : 0) }; }).sort((x, y) => y.sc - x.sc);
}
const itWeak = () => { const S = itScan(); return S ? S.find(x => !x.pain && x.sc >= 20 && itMainEx(x.g)) || null : null; };
/** Una sola invitación al terminar, y si no te interesa no vuelve en 3 semanas. */
function itWeakHint() { const t = itSt(); if (isBeginner() || itWk() || dlwActive() || (t.snz && t.snz > todayStr())) return null; return itWeak(); }
function itStart(g) {
  const t = todayStr(), a = addDays(t, -27), ex = itMainEx(g), b = itBest(ex, a, t), tp = tpState(), S = itSt();
  S.wk = { g, ex, start: t, end: addDays(t, IT_DAYS), v0: Math.round(frSets(g, a, t) * 10) / 10, e0: b ? b.v : null, bw: b ? b.bw : false };
  if (tp && tp.on && tp.goal === 'fisico' && !(tp.prio || []).includes(g)) { tp.prio = (tp.prio || []).concat(g); S.wk.pr = true; }   // con Temporada, ella reparte las series
  saveData(); tpSync();
}
function itStop() { const S = itSt(), w = S.wk; if (!w) return null; S.wk = null; const tp = DB.profile.tp; if (w.pr && tp) tp.prio = (tp.prio || []).filter(x => x !== w.g); saveData(); tpSync(); return w; }
/** Función de lectura: cómo va (o cómo quedó) el reto entre su inicio y la fecha dada. */
function itRead(w, to) {
  const d = Math.max(1, daysBetween(w.start, to)), L = DB.lifts.filter(l => l.date >= w.start && l.date <= to && exInfo(l.ex).g === w.g), days = new Set(L.map(l => l.date)).size;
  const half = addDays(w.start, 13), e0 = w.e0 != null ? w.e0 : (x => x && x.v)(itBest(w.ex, w.start, addDays(w.start, 6))), b = itBest(w.ex, d > 14 ? half : w.start, to), v = d < 7 ? null : frSets(w.g, w.start, to);
  const up = e0 && b && b.bw === !!(w.e0 != null ? w.bw : b.bw) ? (w.bw || b.bw ? { reps: b.v - e0 } : { pct: (b.v / e0 - 1) * 100 }) : null;
  return { days, v, up, txt: up ? (up.reps != null ? `${up.reps >= 0 ? '+' : '−'}${Math.abs(Math.round(up.reps))} reps` : `${up.pct >= 0 ? '+' : '−'}${itN(Math.abs(Math.round(up.pct * 10) / 10))} %`) : '—' };
}
function itTick() {
  const w = itWk(); if (!w || todayStr() <= w.end) return; const r = itRead(w, w.end); itStop();
  const win = r.days >= 6 && (r.up ? (r.up.reps != null ? r.up.reps >= 1 : r.up.pct >= 2) : false);
  itSt().hist = (itSt().hist || []).concat({ g: w.g, ex: w.ex, start: w.start, end: w.end, v0: w.v0, v: r.v, days: r.days, txt: r.txt, win, news: true }).slice(-20); saveData();
}
/** Al empezar un entreno: una serie más para ese músculo, o el ejercicio que falta si tu semana no lo trae (máx. 2 veces por semana). */
function itApply(s) {
  const w = itWk(); if (!w || !s.base || !s.base.length || s.adjust || s.routine === 'libre' || isDeload() || dlwActive() || todayStr() > w.end) return false;
  const c = frCur(); if (c && c.g === w.g && c.n > 0) return false;   // ya estás probando más series ahí
  const i = s.base.findIndex((e, j) => exInfo((s.swaps && s.swaps[j]) || e[0]).g === w.g);
  if (i >= 0) { const tp = tpState(); if (tp && tp.on && tp.goal === 'fisico') return false; const v = Number(s.base[i][1]) || 0; if (v >= 5) return false; s.base[i] = [s.base[i][0], v + 1].concat(s.base[i].slice(2)); s.itx = 'set'; return true; }
  if ((tpPlanned().by[w.g] || 0) > 0 || !okForMe(w.ex)) return false;
  const wk = weekKey(todayStr()); if (new Set(DB.lifts.filter(l => weekKey(l.date) === wk && exInfo(l.ex).g === w.g).map(l => l.date)).size >= 2) return false;
  const d = exDefaults(w.ex); s.extra = (s.extra || []).concat([[d[0], 3].concat(d.slice(2))]); s.itx = 'ex'; return true;
}
function itCard() {
  const w = itWk(), h = (itSt().hist || []).find(x => x.news);
  if (h) return `<div class="card it-card">${itNews(h)}<button class="block" data-ithk>Entendido</button></div>`;
  if (w) { const r = itRead(w, todayStr()), d = Math.min(IT_DAYS, daysBetween(w.start, todayStr()) + 1); return `<button class="card it-card it-btn" data-itw>${ico('crosshair', 22)}<span><b>Reto: ${GROUPS[w.g].toLowerCase()}</b><small>Día ${d} de ${IT_DAYS} · ${r.days} ${r.days === 1 ? 'entreno' : 'entrenos'}${r.up ? ` · ${esc(w.ex)}: ${r.txt}` : ''}</small><i class="it-bar"><i style="width:${d / IT_DAYS * 100}%"></i></i></span>${ico('chevron-right', 16)}</button>`; }
  if (isBeginner()) return '';
  const k = itWeak(); return `<button class="card it-card it-btn" data-itw>${ico('crosshair', 22)}<span><b>Tu punto débil${k ? `: ${GROUPS[k.g].toLowerCase()}` : ''}</b><small>${k ? `${itN(k.v)} series por semana; te conviene llegar a ${k.goal}` : 'Encuentra qué músculo te está frenando'}</small></span>${ico('chevron-right', 16)}</button>`;
}
const itNews = h => `<h2>${h.win ? 'Punto débil vencido' : 'Terminó tu reto'} <small>· ${GROUPS[h.g].toLowerCase()}</small></h2><div class="it-two"><span><small>Fuerza en ${esc(h.ex)}</small><b>${h.txt}</b></span><span><small>Series por semana</small><b>${itN(h.v0)} → ${itN(h.v || 0)}</b></span></div><p class="small">${h.win ? 'Lo atacaste y se movió. Ese es el camino: ahora busca el siguiente.' : h.days < 6 ? `Lo entrenaste ${h.days} ${h.days === 1 ? 'día' : 'días'} en 4 semanas: faltó tiempo para saber si funciona. Puedes repetirlo.` : 'Todavía no se nota en la fuerza. Es normal: el músculo tarda más de 4 semanas en verse. Puedes repetirlo.'}</p>`;
function itBindCard(root, again) {
  $$('[data-itw]', root).forEach(b => b.onclick = () => openWeak());
  $$('[data-ithk]', root).forEach(b => b.onclick = () => { itSt().hist.forEach(x => { delete x.news; }); saveData(); again(); });
}
let IT_SEL = null;
function openWeak(back) {
  itTick(); const w = itWk(), S = itScan(), k = itWeak(), X = b => `<button class="ghost block" id="iw-x">${back ? '← Volver' : 'Cerrar'}</button>`;
  const end = m => { $('#iw-x', m).onclick = () => back ? back() : closeModal(); };
  if (w) {
    const r = itRead(w, todayStr()), d = Math.min(IT_DAYS, daysBetween(w.start, todayStr()) + 1);
    return openModal(`<div class="it"><h3 style="margin:0 44px 4px 0">Tu reto: ${GROUPS[w.g].toLowerCase()}</h3><p class="small muted" style="margin-top:0">Día ${d} de ${IT_DAYS}. Termina el ${esc(shortDate(w.end))}.</p>
      <div class="it-two"><span><small>Fuerza en ${esc(w.ex)}</small><b>${r.txt}</b></span><span><small>Series por semana</small><b>${itN(w.v0)} → ${r.v == null ? '…' : itN(r.v)}</b></span></div>
      <p class="small">${w.pr ? 'Tu Temporada ya le da más series a este músculo.' : 'Cada entreno que lo incluye trae una serie más. Si tu semana no lo trae, te agrego un ejercicio.'} Tu misión del día también le da prioridad.</p>
      <button class="secondary block" id="iw-stop">Terminar el reto</button>${X()}</div>`, m => { end(m); $('#iw-stop', m).onclick = () => { const o = itStop(); closeModal(); render(currentTab); snack('Reto terminado', 'Deshacer', () => { itSt().wk = o; const tp = DB.profile.tp; if (o.pr && tp) tp.prio = (tp.prio || []).concat(o.g); saveData(); tpSync(); render(currentTab); }); }; });
  }
  const g = IT_SEL || (k && k.g), row = S && g ? S.find(x => x.g === g) : null, ex = g && itMainEx(g);
  openModal(`<div class="it"><h3 style="margin:0 44px 4px 0">Tu punto débil</h3>
    <p class="small muted" style="margin-top:0">${!S ? 'Necesito unas 3 semanas de entrenos para encontrarlo solo. Si ya sabes cuál es, elígelo.' : k ? 'Los mejores no esconden su punto débil: lo entrenan. Este es el que menos trabajas.' : 'Vas parejo: no veo ninguno claro. Si quieres mejorar uno, elígelo.'}</p>
    <div class="chips it-chips">${IT_G.map(x => `<button class="chip-btn${x === g ? ' on' : ''}" data-iwg="${x}">${GROUPS[x]}</button>`).join('')}</div>
    ${g ? `<div class="rq-box" style="margin-top:12px">${ico('crosshair', 20)}<span><b>${GROUPS[g]}</b>${row ? `<small>${itN(row.v)} series por semana en el último mes; te conviene llegar a ${row.goal}.${row.pct != null ? Math.abs(row.pct) < 0.5 ? ' Tu fuerza ahí sigue igual.' : ` Tu fuerza ahí ${row.pct > 0 ? 'subió' : 'bajó'} ${itN(Math.abs(Math.round(row.pct * 10) / 10))} %.` : ''}</small>` : ''}${ex ? `<small>Lo medimos con ${esc(ex)}.</small>` : ''}</span></div>
      ${row && row.pain ? '<p class="small"><b>Anotaste dolor ahí hace poco.</b> Primero que se calme; este reto suma trabajo.</p>' : dlwActive() ? '<p class="small">Estás en semana de descarga. Empieza el reto cuando termine.</p>' : ex ? `<div class="ds-h">Reto de 4 semanas</div><ul class="tp-list ok"><li>Una serie más en los entrenos que lo incluyen</li><li>Tu misión del día le da prioridad</li><li>Al final comparas tu fuerza con la de hoy</li></ul><button class="block" id="iw-go">Empezar el reto</button>` : '<p class="small">Con tu equipo y tus molestias no encontré un ejercicio para medirlo.</p>'}` : ''}
    ${k && !IT_SEL ? '<button class="ghost block" id="iw-no">Ahora no</button>' : ''}${X()}</div>`, m => {
    end(m); $$('[data-iwg]', m).forEach(b => b.onclick = () => { IT_SEL = b.dataset.iwg; openWeak(back); });
    const go = $('#iw-go', m); if (go) go.onclick = () => { IT_SEL = null; itStart(g); const n = GROUPS[g].toLowerCase(); if (back) back(); else { closeModal(); render(currentTab); } toast(`Empieza tu reto de ${n}`); };
    const no = $('#iw-no', m); if (no) no.onclick = () => { itSt().snz = addDays(todayStr(), 21); saveData(); if (back) back(); else closeModal(); };
  });
}

/* ---------- La filosofía, en Aprende ---------- */
function openIntentGuide(back) {
  const n = itCount();
  openModal(`<div class="it"><h3 style="margin:0 44px 4px 0">Entrena con intención</h3><p class="small muted" style="margin-top:0">Ir por ir no es lo mismo que ir por algo. Así se hacen los mejores.</p>
    <div class="tp-rules"><div><b>1 · Una misión por entreno</b><small>Sabes qué vas a superar antes de tocar el primer peso. ${n ? `Llevas ${n} ${n === 1 ? 'misión cumplida' : 'misiones cumplidas'}.` : ''}</small></div>
      <div><b>2 · Haz lo básico, siempre</b><small>Lo que funciona casi nunca es lo nuevo. Repítelo mejor cada semana.</small></div>
      <div><b>3 · Estudia lo que hiciste</b><small>Al terminar, una respuesta: qué mejoras la próxima. FIERRO te la recuerda ese día.</small></div>
      <div><b>4 · Ataca tu punto débil</b><small>Lo que evitas es lo que te frena.</small><button class="secondary" id="ig-wk">Ver mi punto débil</button></div>
      <div><b>5 · Compite contra tu mejor marca</b><small>El Modo Zeus es para los días buenos: una repetición más que tu mejor serie.</small></div>
      <div><b>6 · Recuperarte es parte del trabajo</b><small>Con dolor no se compite, se cambia el plan. Duerme de 7 a 9 horas; si dormiste mal, una siesta de 15 a 20 minutos ayuda, pero no la reemplaza.</small></div></div>
    <button class="ghost block" id="ig-x">← Volver</button></div>`, m => { $('#ig-wk', m).onclick = () => openWeak(() => openIntentGuide(back)); $('#ig-x', m).onclick = () => back ? back() : closeModal(); });
}

/* ---------- Medallas ---------- */
const itCat0 = mdCatalog; MD_CAT = null;
mdCatalog = function () {
  if (MD_CAT) return MD_CAT;
  const out = itCat0(), add = (fam, list, stat, sub, n, d) => list.forEach((x, i) => out.push({ id: `${fam}-${x}`, n: n(x), d: d(x), lab: String(x), sub, stat, goal: x, score: x, ord: i, dir: 'up', tier: Math.min(5, Math.floor(i / list.length * 6)), cat: 'const', fam, ico: MD_CATS.const.ico }));
  const N = { 1: 'Primera misión', 10: 'Enfoque total', 25: 'Imparable', 50: 'Leyenda', 100: 'Zeus', 200: 'Olimpo' };
  add('itm', [1, 10, 25, 50, 100, 200], 'itN', 'MISIONES', x => N[x], x => `Cumple la misión de ${x} ${x === 1 ? 'entreno' : 'entrenos'}.`);
  add('itz', [1, 5, 10, 25, 50], 'itZ', 'MODO ZEUS', x => `Modo Zeus · ${x}`, x => `Supera tu mejor marca en Modo Zeus ${x} ${x === 1 ? 'vez' : 'veces'}.`);
  add('itw', [1, 2, 3, 5, 9], 'itW', 'VENCIDOS', x => x === 1 ? 'Punto débil vencido' : `${x} puntos débiles vencidos`, x => `Gana fuerza en ${x} ${x === 1 ? 'reto' : 'retos'} de punto débil.`);
  return MD_CAT = out;
};
const itCtx0 = mdCtx; mdCtx = function () { const c = itCtx0(), D = DB.sessions.filter(s => s.end && s.it && s.it.ok); c.itN = D.length; c.itZ = D.filter(s => s.it.z).length; c.itW = ((DB.profile.it && DB.profile.it.hist) || []).filter(x => x.win).length; return c; };
const itFam0 = vtFamName; vtFamName = (f, m) => f === 'itm' ? 'Misiones del entreno' : f === 'itz' ? 'Modo Zeus' : f === 'itw' ? 'Puntos débiles' : itFam0(f, m);

/* ---------- Ganchos ---------- */
window.addEventListener('load', () => {
  const ss = startSession; startSession = function () { const was = DB.active; itTick(); const r = ss.apply(this, arguments), s = activeSession(); try { if (s && DB.active !== was && itApply(s)) { saveData(); if (currentTab === 'train' && $('#view-train .sess-head')) renderSession(s); } } catch (e) { console.error(e); } return r; };
  const rs = renderSession; renderSession = function (s) {
    let now = false; try { now = itSync(s); } catch (e) { console.error(e); }
    const r = rs.apply(this, arguments);
    try {
      const c = $('#view-train .sess-head'), card = c && c.closest('.card'); if (s.it && card && !$('.it-line', card)) { const x = $('.xp-msg', card), k = x && x.nextElementSibling; if (x && !itSets(s).length) { x.remove(); if (k && /^0 kg movidos$/.test(k.textContent.trim())) k.remove(); }   // al empezar no dicen nada: ese lugar es de la misión
         card.insertAdjacentHTML('beforeend', itLine(s)); $('#it-open').onclick = openIntent; }
      if (now && s.it.k === 'goal') setTimeout(() => { vibrate(120); toast(s.it.z ? `Modo Zeus cumplido: ${itText(s.it)}` : `Misión cumplida: ${itText(s.it)}`); }, 1100);
    } catch (e) { console.error(e); }
    return r;
  };
  const os = openSessionSummary; openSessionSummary = function (s) {
    try { if (s.it) { const ok = itMet(s); if (ok !== !!s.it.ok) { s.it.ok = ok; saveData(); } } } catch (e) { console.error(e); }
    const r = os.apply(this, arguments), m = $('#modal');
    try {
      const h = $('.rs-stats', m); if (!s.it || !h) return r;
      h.insertAdjacentHTML('afterend', `<div class="it">${itSumHtml(s)}</div>`);
      $$('[data-itn]', m).forEach(b => b.onclick = () => { s.itn = s.itn === b.dataset.itn ? null : b.dataset.itn; saveData(); vibrate(15); $$('[data-itn]', m).forEach(x => x.classList.toggle('on', x.dataset.itn === s.itn)); });
      const w = $('#it-wk', m); if (w) w.onclick = () => openWeak(() => openSessionSummary(s));
      const hp = $('[data-help]', m); if (hp) { const ch = hp.parentElement, lb = ch.previousElementSibling, d = document.createElement('details'); d.className = 'fr-alt'; d.innerHTML = `<summary>${lb.textContent}</summary>`; lb.replaceWith(d); d.appendChild(ch); }   // dos preguntas seguidas cansan: la otra queda plegada
    } catch (e) { console.error(e); }
    return r;
  };
  const mu = PS_EXTRA.musc; PS_EXTRA.musc = el => { itTick(); mu(el); if (!DB.lifts.length) return; el.insertAdjacentHTML('afterbegin', itCard()); itBindCard(el, () => PS_EXTRA.musc(el)); };
  if (!APR_ITEMS.some(x => x[0] === 'it')) {
    APR_ITEMS.splice(1, 0, ['it', 'crosshair', 'Entrena con intención', 'Tu misión, tu punto débil y el Modo Zeus']);
    const oa = openAprende; openAprende = function () { const r = oa.apply(this, arguments), a = $('[data-apr="it"]'); if (a) a.onclick = () => openIntentGuide(openAprende); return r; };
  }
  if (currentTab === 'train' && activeSession()) render('train');
});
