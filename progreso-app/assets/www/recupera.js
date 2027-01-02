'use strict';
/* =====================================================================
 *  53.0 · DESCANSO Y RECUPERACIÓN POR MÚSCULO
 *  Base: PDF "Hipertrofia acelerada". Con el historial de series, repeticiones y peso:
 *  1. Descanso entre series: se ajusta a lo pesada que fue la serie (Singer 2024: más de 60 s; en
 *     compuestos pesados, 1–3 min). Se mueve alrededor del descanso de tu rutina, no lo reemplaza.
 *  2. Recuperación por músculo: guía práctica de 48–72 h; al fallo se suman 24 h.
 *  3. Sugerencia del siguiente entreno: solo sugiere. Nunca cambia tu rutina.
 *  Los horarios son estimaciones por reglas: ningún reloj ni app mide si un músculo ya se recuperó.
 *  Persistencia: DB.profile.rest = {off, fix:{ejercicio: segundos}} · DB.profile.rqSnz · sesión.due
 * ===================================================================== */
const RQ_H = 36e5;
/** Músculos que también trabajan (media serie), por patrón de movimiento. */
const RQ_ALSO = { 'empuje-h': ['triceps', 'hombro'], 'empuje-inc': ['hombro', 'triceps'], fondos: ['triceps', 'hombro'], 'empuje-v': ['triceps'], 'triceps-c': ['pecho'], remo: ['biceps'], jalon: ['biceps'], 'deltoide-post': ['espalda'], sentadilla: ['gluteo'], zancada: ['gluteo'], bisagra: ['gluteo', 'espalda'], gluteo: ['femoral'], lumbar: ['gluteo'] };
const rqAlso = x => (RQ_ALSO[x.p] || []).concat(x.fa ? ['antebrazo'] : []).filter(g => g !== x.g);
const RQ_SEC = /plancha|plank|isom[eé]tric|hollow|l-sit|colgad[oa] (activ|muert)|pared|granjero/i;
const rqKg = n => Math.round(n).toLocaleString('es-MX');
const rqAnd = L => L.length > 1 ? L.slice(0, -1).join(', ') + ' y ' + L[L.length - 1] : L[0] || '';
const rqL = g => ['espalda', 'pantorrilla'].includes(g) ? 'lista' : 'listo';
const rqN = n => fmt(n, n % 1 ? 1 : 0);
const rqLow = g => (GROUPS[g] || g).toLowerCase();

/* ------------------------------------------------------------------ *
 *  1. Historial por músculo
 * ------------------------------------------------------------------ */
/** Series (medias incluidas), reps y kg de un músculo entre dos fechas. Las reps y los kg son solo del trabajo directo. */
function rqTotals(g, from, to) {
  const o = { sets: 0, half: 0, reps: 0, kg: 0, days: new Set() };
  DB.lifts.forEach(l => {
    if ((from && l.date < from) || (to && l.date > to) || !(l.r > 0)) return;
    const x = exInfo(l.ex);
    if (x.g === g) { o.sets++; if (!RQ_SEC.test(l.ex)) { o.reps += l.r; o.kg += liftKg(l); } o.days.add(l.date); }
    else if (rqAlso(x).includes(g)) o.half += 0.5;
  });
  return o;
}
/** Un registro por entreno con lo que recibió cada músculo (últimas 6 semanas). */
function rqLoads() {
  const from = addDays(todayStr(), -42), by = {}, end = {}, out = [];
  DB.sessions.forEach(s => { end[s.id] = s.end || 0; });
  DB.lifts.forEach(l => {
    if (l.date < from || !(l.r > 0)) return;
    const k = l.sid || l.date, b = by[k] || (by[k] = { date: l.date, at: 0, g: {} }), x = exInfo(l.ex), t = l.t || parseDate(l.date).getTime() + 18 * RQ_H;
    b.at = Math.max(b.at, t);
    const add = g => b.g[g] || (b.g[g] = { d: 0, half: 0, fail: 0, reps: 0, kg: 0 });
    const m = add(x.g); m.d++; if (l.rir === 0) m.fail++; if (!RQ_SEC.test(l.ex)) { m.reps += l.r; m.kg += liftKg(l); }
    rqAlso(x).forEach(g => { add(g).half += 0.5; });
  });
  Object.keys(by).forEach(k => out.push(by[k]));
  /* Carrera larga y HYROX también cansan las piernas */
  const legs = (date, h, why) => { if (date >= addDays(todayStr(), -4)) out.push({ date, at: parseDate(date).getTime() + 18 * RQ_H, cardio: h, why, g: { pierna: {}, femoral: {}, gluteo: {}, pantorrilla: {} } }); };
  (DB.runs || []).forEach(r => { if ((r.km || 0) >= 8) legs(r.date, 24, `una carrera de ${fmt(r.km, 1)} km`); });
  if (DB.hyrox) (DB.hyrox.sessions || []).forEach(s => legs(s.date, 36, 'tu sesión de HYROX'));
  return out.sort((a, b) => a.at - b.at);
}
/** Horas que necesita un músculo después de un entreno y por qué. avg = kg promedio de tus entrenos anteriores de ese músculo. */
function rqNeed(g, m, avg, sleep) {
  const n = m.d + m.half, why = [];
  if (n < 2) return { h: 0, why };
  let h;
  if (m.d < 2) { h = 24; why.push(`solo ayudó en otros ejercicios (${rqN(n)} series)`); }
  else {
    h = n <= 3 ? 36 : n < 10 ? 48 : n < 15 ? 60 : 72;
    why.push(`${m.d} ${m.d === 1 ? 'serie' : 'series'}${m.half ? ` y ${rqN(m.half)} de ayuda` : ''}`);
    if (m.d >= 2 && m.fail / m.d >= 0.5) { h += 24; why.push('la mitad o más al fallo'); }
    if (avg && m.kg > avg * 1.25) { h += 12; why.push(`moviste ${Math.round((m.kg / avg - 1) * 100)} % más kilos que de costumbre`); }
  }
  if (sleep != null && sleep < 6) { h += 12; why.push(`dormiste ${fmt(sleep, 1)} h`); }
  return { h: Math.min(h, ['abdomen', 'pantorrilla'].includes(g) ? 48 : 96), why };
}
/** Estado de cada músculo. ready = momento estimado en que está listo; p = avance 0–1 al momento "at". */
function rqState(at) {
  const L = rqLoads(), now = at || Date.now(), out = {}, night = d => { const e = DB.days[addDays(d, 1)]; return e && e.rec && e.rec.sleepH != null ? e.rec.sleepH : null; };
  Object.keys(GROUPS).forEach(g => {
    const S = L.filter(x => x.g[g]), o = { g, ready: 0, at: 0, need: 0, why: [], last: null };
    S.forEach((x, i) => {
      const m = x.g[g];
      if (!x.cardio && m.d) o.last = { at: x.at, date: x.date, ...m };
      if (now - x.at > 120 * RQ_H) return;
      let r;
      if (x.cardio) r = { h: x.cardio, why: [x.why] };
      else { const prev = S.slice(0, i).filter(y => !y.cardio && y.g[g].d >= 2 && y.g[g].kg > 0).slice(-6); r = rqNeed(g, m, prev.length >= 3 && prev.reduce((a, y) => a + y.g[g].kg, 0) / prev.length, night(x.date)); }
      if (r.h && x.at + r.h * RQ_H > o.ready) Object.assign(o, { ready: x.at + r.h * RQ_H, at: x.at, need: r.h, why: r.why });
    });
    o.p = o.need ? Math.max(0, Math.min(1, (now - o.at) / (o.need * RQ_H))) : 1; o.ok = o.ready <= now;
    out[g] = o;
  });
  return out;
}
/** "hoy por la noche", "mañana por la tarde", "el viernes por la mañana". */
function rqWhen(ts) {
  const d = new Date(ts), h = d.getHours(), k = daysBetween(todayStr(), rqDate(ts)), part = h < 12 ? 'por la mañana' : h < 19 ? 'por la tarde' : 'por la noche';
  return `${k <= 0 ? 'hoy' : k === 1 ? 'mañana' : 'el ' + WEEKDAYS[(d.getDay() + 6) % 7].toLowerCase()} ${part}`;
}
function rqDate(ts) { const d = new Date(ts), z = n => String(n).padStart(2, '0'); return `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}`; }

/* ------------------------------------------------------------------ *
 *  2. Qué conviene entrenar hoy o mañana
 * ------------------------------------------------------------------ */
/** Series directas por músculo de un entreno planeado. */
function rqPlan(ex) { const c = {}; (ex || []).forEach(e => { const g = exInfo(e[0]).g; if (GROUPS[g]) c[g] = (c[g] || 0) + (Number(e[1]) || 1); }); return c; }
/** Hora a la que sueles entrenar (mediana de tus últimos 10 entrenos). */
function rqHour() {
  const h = DB.sessions.filter(s => s.end).sort((a, b) => b.start - a.start).slice(0, 10).map(s => new Date(s.start).getHours() + new Date(s.start).getMinutes() / 60).sort((a, b) => a - b);
  return h.length ? h[Math.floor(h.length / 2)] : 18;
}
const rqName = d => d.name.split('·').pop().trim();
/** Entrenos de tu rutina actual, sin descansos ni repetidos. */
function rqOptions() {
  const p = DB.profile, seen = {}, L = p.routine === 'custom'
    ? planBase().map(id => workoutById(id)).filter(w => w && !w.hyrox && (w.ex || []).length).map(w => ({ wid: w.id, name: w.name, ex: w.ex }))
    : getRoutine(p.routine).days.filter(d => !d.rest && d.ex.length).map(d => ({ id: d.id, name: rqName(d), ex: d.ex }));
  return L.filter(o => { const c = rqPlan(o.ex), k = o.name + JSON.stringify(c); if (seen[k] || !Object.keys(c).length) return false; seen[k] = 1; return true; });
}
/** Compara un entreno con tu recuperación a cierta hora. Se da un margen de 6 h: 42 o 48 h es la misma decisión. */
function rqFit(o, st, at) {
  const c = rqPlan(o.ex), tot = Object.values(c).reduce((a, n) => a + n, 0) || 1;
  const tired = Object.keys(c).filter(g => st[g].ready - 6 * RQ_H > at).sort((a, b) => c[b] - c[a]), hit = tired.reduce((a, g) => a + c[g], 0) / tot;
  const rested = Object.keys(c).reduce((a, g) => a + c[g] * Math.min(240, st[g].last ? (at - st[g].last.at) / RQ_H : 240), 0) / tot;
  return { ...o, c, tired, hit, rested, bad: hit >= 0.35 };
}
/** Sugerencia para hoy (ahead 0) o mañana (1). kind: 'rest' (tu plan dice descanso), 'plan' (va bien), 'swap' (te conviene otro), 'off' (mejor descansa). */
function rqNext(ahead) {
  const p = DB.profile, t = addDays(todayStr(), ahead), h = rqHour(), at = ahead ? parseDate(t).getTime() + h * RQ_H : Date.now();
  let due = null;
  if (p.routine === 'custom' || fdHas(t)) { const w = dayPlan(t); if (w && w.hyrox) return null; due = w ? { wid: w.id, name: w.name, ex: w.ex } : null; }
  else { const d = nextDay(p.routine, ahead); due = d && !d.rest ? { id: d.id, name: rqName(d), ex: d.ex || [] } : null; }
  const st = rqState(at), opts = rqOptions().map(o => rqFit(o, st, at));
  if (!due) return { kind: 'rest', at, st, opts, ahead };
  const d = rqFit(due, st, at), base = { due: d, at, st, ahead, opts };
  if (!d.bad) return { kind: 'plan', pick: d, ...base };
  const alt = opts.filter(o => !o.bad && o.name !== d.name).sort((a, b) => a.hit - b.hit || b.rested - a.rested)[0];
  return alt ? { kind: 'swap', pick: alt, ...base } : { kind: 'off', ...base };
}
const rqTired = d => { const g = d.tired.slice(0, 2); return { g, t: rqAnd(g.map(rqLow)) }; };
/** Frases para la sugerencia: título y razón. */
function rqText(n) {
  const w = n.ahead ? 'Mañana' : 'Hoy';
  if (n.kind === 'rest') return [`${w}: descanso`, 'Así está en tu plan. Los músculos crecen mientras descansas.'];
  if (n.kind === 'plan') return [`${w}: ${n.pick.name}`, n.pick.tired.length ? `Casi todo está recuperado. ${swCap(rqTired(n.pick).t)} todavía no: ve con calma ahí.` : 'Esos músculos ya estarán recuperados.'];
  const x = rqTired(n.due), rd = rqWhen(Math.max(...x.g.map(g => n.st[g].ready))), who = `${x.g.length > 1 ? swCap(x.t) + ' se recuperan' : 'Tu ' + x.t + ' se recupera'} ${rd}`;
  return n.kind === 'swap' ? [`${w} te conviene: ${n.pick.name}`, `Tu plan dice ${n.due.name}, pero ${who.charAt(0).toLowerCase() + who.slice(1)}.`] : [`${w} te conviene descansar`, `${who}. Camina o haz movilidad.`];
}
/** Empezar uno distinto al que tocaba: el pendiente se recorre, no se pierde. */
function rqStart(o, due) {
  closeModal(true);
  if (o.wid) startSession('custom', null, o.wid); else startSession(DB.profile.routine, o.id);
  const s = activeSession(); if (s && due && due.id && o.id && due.id !== o.id) { s.due = due.id; saveData(); }
  showTab('train'); window.scrollTo(0, 0);
}
function rqPick(ahead) { const a = ahead != null ? ahead : DB.sessions.some(s => s.end && s.date === todayStr()) ? 1 : 0; return rqNext(a); }

function openRqNext(ahead, back) {
  const n = rqPick(ahead); if (!n) return openRqMus(back);
  const [T, D] = rqText(n), today = !n.ahead && !activeSession(), due = n.due, isDue = o => due && (o.wid ? o.wid === due.wid : o.id === due.id);
  const row = o => { const txt = o.bad ? `Aún no: ${rqTired(o).t}` : o.tired.length ? `Listo, menos ${rqTired(o).t}` : 'Listo'; return `<button class="kit-item" data-rqo="${esc(o.wid || o.id)}">${ico(o.bad ? 'timer' : 'check', 20)}<span class="grow"><b>${esc(o.name)}${isDue(o) ? ' · tu plan' : ''}</b><small>${esc(txt)}</small></span>${ico('chevron-right', 18)}</button>`; };
  openModal(`<div class="rq"><div class="hx-eyebrow">SUGERENCIA</div><h3 style="margin:2px 0 4px">${esc(T)}</h3><p class="small muted" style="margin:0 0 12px">${esc(D)}</p>
    ${today && n.pick ? `<button class="block" id="rq-go">Empezar ${esc(n.pick.name)}</button>` : ''}
    ${today && n.kind === 'swap' ? `<button class="secondary block" id="rq-due" style="margin-top:8px">Seguir mi plan: ${esc(n.due.name)}</button><p class="small muted" style="margin:8px 0 0">${n.due.id ? `Si cambias, ${esc(n.due.name)} queda para la próxima.` : 'Tu semana no se modifica.'}</p>` : ''}
    ${n.opts.length ? `<div class="ds-h">Los entrenos de tu rutina</div><div class="kit-list">${n.opts.slice().sort((a, b) => a.bad - b.bad || a.hit - b.hit || b.rested - a.rested).map(row).join('')}</div>` : ''}
    <button class="secondary block" id="rq-mus" style="margin-top:10px">Ver mis músculos</button>
    <button class="ghost block" id="rq-x">← Volver</button></div>`, m => {
    m.scrollTop = 0; const again = () => openRqNext(ahead, back);
    const g = $('#rq-go', m), d = $('#rq-due', m); if (g) g.onclick = () => rqStart(n.pick, n.due); if (d) d.onclick = () => rqStart(n.due);
    $$('[data-rqo]', m).forEach(b => b.onclick = () => openRqWork(n, n.opts.find(o => (o.wid || o.id) === b.dataset.rqo), again));
    $('#rq-mus', m).onclick = () => openRqMus(again); $('#rq-x', m).onclick = () => back ? back() : closeModal();
  });
}
/** Un entreno de la rutina: ejercicios y músculos. */
function openRqWork(n, o, back) {
  openModal(`<div class="rq"><h3 style="margin:0 0 4px">${esc(o.name)}</h3><p class="small muted" style="margin:0 0 10px">${esc(Object.keys(o.c).sort((a, b) => o.c[b] - o.c[a]).map(g => `${GROUPS[g]}: ${rqL(g)}${o.tired.includes(g) ? ' ' + rqWhen(n.st[g].ready) : ''}`).join(' · '))}</p>
    <div class="fr-l">${o.ex.map(e => `<div class="fr-r">${exIcon(e[0], 40)}<span><b>${esc(e[0])}</b><small>${e[1]} × ${esc(e[2])}</small></span></div>`).join('')}</div>
    ${activeSession() ? '' : '<button class="block" id="rq-go">Empezar ahora</button>'}<button class="ghost block" id="rq-x">← Volver</button></div>`, m => {
    m.scrollTop = 0; const g = $('#rq-go', m); if (g) g.onclick = () => rqStart(o, n.ahead ? null : n.due); $('#rq-x', m).onclick = back;
  });
}

/* ------------------------------------------------------------------ *
 *  3. Mis músculos: recuperación e historial
 * ------------------------------------------------------------------ */
function rqMusHtml() {
  const st = rqState(), from = addDays(todayStr(), -6), G = Object.keys(GROUPS).sort((a, b) => st[b].ready * !st[b].ok - st[a].ready * !st[a].ok);
  if (!DB.lifts.length) return '<div class="empty">Registra tu primer entreno y aquí verás cada músculo.</div>';
  return `<div class="rq-l">${G.map(g => { const s = st[g], w = rqTotals(g, from);
    return `<button class="rq-m${s.ok && s.last ? ' ok' : ''}" data-rqm="${g}"><span class="rq-t"><b>${GROUPS[g]}</b><em>${!s.ok ? swCap(rqL(g)) + ' ' + rqWhen(s.ready) : s.last ? swCap(rqL(g)) : 'Sin entrenos recientes'}</em></span>${s.last || !s.ok ? `<i class="rq-bar"><i style="width:${Math.round(s.p * 100)}%"></i></i>` : ''}<small>7 días: ${w.sets} ${w.sets === 1 ? 'serie' : 'series'} · ${rqKg(w.reps)} reps · ${rqKg(w.kg)} kg</small></button>`; }).join('')}</div>`;
}
function rqBindMus(el, back) { $$('[data-rqm]', el).forEach(b => b.onclick = () => openRqMuscle(b.dataset.rqm, back)); }
function openRqMus(back) {
  openModal(`<div class="rq"><h3 style="margin:0 0 4px">Mis músculos</h3><p class="small muted" style="margin:0 0 10px">Cuándo está listo cada uno y cuánto lo has trabajado. Es una estimación: si te sigue doliendo, dale más tiempo.</p>
    ${rqMusHtml()}<button class="ghost block" id="rq-x">← Volver</button></div>`, m => { m.scrollTop = 0; rqBindMus(m, () => openRqMus(back)); $('#rq-x', m).onclick = () => back ? back() : closeModal(); });
}
function openRqMuscle(g, back) {
  const s = rqState()[g], t = todayStr(), wk = weekKey(t), P = [['7 días', rqTotals(g, addDays(t, -6))], ['4 semanas', rqTotals(g, addDays(t, -27))], ['Total', rqTotals(g)]];
  const W = [7, 6, 5, 4, 3, 2, 1, 0].map(i => { const a = addDays(wk, -7 * i); return [a, rqTotals(g, a, addDays(a, 6)).sets]; }), by = {};
  DB.lifts.forEach(l => { if (exInfo(l.ex).g === g && l.date >= addDays(t, -27) && l.r > 0) by[l.ex] = (by[l.ex] || 0) + 1; });
  const top = Object.keys(by).sort((a, b) => by[b] - by[a]).slice(0, 4), tr = (n, f) => `<tr><td>${n}</td>${P.map(x => `<td class="num">${f(x[1])}</td>`).join('')}</tr>`;
  openModal(`<div class="rq"><h3 style="margin:0 0 4px">${GROUPS[g]}</h3>
    <div class="rq-box${s.ok ? ' ok' : ''}">${ico(s.ok ? 'check' : 'timer', 20)}<span><b>${s.ok ? (s.last ? swCap(rqL(g)) + ' para entrenar' : 'Sin entrenos recientes') : `${swCap(rqL(g))} ${rqWhen(s.ready)}`}</b>${s.ok ? (s.last ? `<small>Último entreno: ${esc(shortDate(s.last.date))}, ${s.last.d} ${s.last.d === 1 ? 'serie' : 'series'}.</small>` : '') : `<small>Le calculo ${s.need} h desde el ${esc(shortDate(rqDate(s.at)))}: ${esc(rqAnd(s.why))}.</small>`}</span></div>
    <table class="small rq-tb"><thead><tr><th></th>${P.map(x => `<th class="num">${x[0]}</th>`).join('')}</tr></thead><tbody>${tr('Series', o => rqKg(o.sets))}${tr('Repeticiones', o => rqKg(o.reps))}${tr('Kilos movidos', o => rqKg(o.kg))}${tr('Días', o => o.days.size)}</tbody></table>
    ${W.some(x => x[1]) ? `<div class="ds-h">Series por semana</div>${pvBars(W.map(x => x[1]), { fmt: v => String(v), dates: W.map(x => shortDate(x[0])), aria: 'Series por semana de ' + rqLow(g) })}` : ''}
    ${top.length ? `<div class="ds-h">Con qué lo trabajas</div><div class="kit-list">${top.map(e => `<button class="kit-item" data-rqe="${esc(e)}">${exIcon(e, 40)}<span class="grow"><b>${esc(e)}</b><small>${by[e]} ${by[e] === 1 ? 'serie' : 'series'} en 4 semanas</small></span>${ico('chevron-right', 18)}</button>`).join('')}</div>` : ''}
    <p class="small muted">Kilos movidos = peso × repeticiones. Con peso corporal solo cuento las repeticiones.${P[1][1].half ? ` Además ayudó en otros ejercicios: ${rqN(P[1][1].half)} series en 4 semanas.` : ''}</p>
    <button class="ghost block" id="rq-x">← Volver</button></div>`, m => {
    m.scrollTop = 0; $$('[data-rqe]', m).forEach(b => b.onclick = () => techniqueSheet(b.dataset.rqe, () => openRqMuscle(g, back), 'prog')); $('#rq-x', m).onclick = () => back ? back() : closeModal();
  });
}

/* ------------------------------------------------------------------ *
 *  4. Descanso automático entre series
 * ------------------------------------------------------------------ */
const rqRestSt = () => DB.profile.rest || (DB.profile.rest = {});
/** Calcula el descanso tras una serie. plan = segundos de la rutina. → {sec, why, mode: 'auto'|'fix'|'plan'} */
function rqRest(ex, l, plan, s) {
  const st = DB.profile.rest || {}, base = plan || 90;
  if (st.fix && st.fix[ex]) return { sec: st.fix[ex], why: ['Lo fijaste tú para este ejercicio'], mode: 'fix' };
  if (st.off) return { sec: base, why: ['Uso el descanso de tu rutina'], mode: 'plan' };
  if (base < 60) return { sec: base, why: ['Tu rutina pide descansos cortos a propósito'], mode: 'plan' };
  if (!l || !(l.r > 0) || RQ_SEC.test(ex)) return { sec: base, why: ['Uso el descanso de tu rutina'], mode: 'plan' };
  const comp = exInfo(ex).t === 'c', from = addDays(todayStr(), -90), old = DB.lifts.filter(x => x.ex === ex && x.date >= from && x.sid !== l.sid && x.w > 0 && x.r > 0), why = [];
  let lv;
  if (l.w > 0 && new Set(old.map(x => x.date)).size >= 2) {
    const pc = l.w / Math.max(...old.map(x => e1rm(x.w, x.r)), e1rm(l.w, l.r));
    lv = pc >= 0.8 ? 2 : pc >= 0.67 ? 1 : 0; why.push(`${['Serie ligera', 'Serie media', 'Serie pesada'][lv]}: ${Math.round(pc * 100)} % de tu máximo estimado`);
  } else { const n = l.r + (l.rir == null ? 2 : l.rir); lv = n <= 6 ? 2 : n <= 12 ? 1 : 0; why.push(`${l.r} repeticiones: ${['serie ligera', 'serie media', 'serie pesada'][lv]}`); }
  let sec = (comp ? [90, 120, 180] : [75, 90, 120])[lv]; why.push(comp ? 'Mueve varios músculos' : 'Trabaja un solo músculo');
  if (l.rir === 0) { sec += 30; why.push('Llegaste al fallo'); }
  const drop = (a, b) => Math.abs(a.w - b.w) <= Math.max(0.5, a.w * 0.02) ? a.r - b.r : 0, seq = L => L.slice().sort((a, b) => (a.t || 0) - (b.t || 0));
  const now = seq(DB.lifts.filter(x => x.ex === ex && x.sid === l.sid && x.r > 0)), i = now.findIndex(x => x.id === l.id), fell = i > 0 ? drop(now[i - 1], l) : 0;
  if (fell >= 3) { sec += 30; why.push(`Perdiste ${fell} repeticiones contra la serie anterior`); }
  else {
    const by = {}; old.forEach(x => (by[x.sid || x.date] = by[x.sid || x.date] || []).push(x));
    const ds = Object.values(by).map(seq).filter(L => L.length > 1).sort((a, b) => (b[0].t || 0) - (a[0].t || 0)).slice(0, 3).map(L => drop(L[0], L[1]));
    if (ds.length === 3 && ds.reduce((a, b) => a + b, 0) / 3 >= 3) { sec += 30; why.push('En tus últimos 3 entrenos perdiste 3 o más repeticiones de la primera a la segunda serie'); }
  }
  sec = Math.max(60, Math.max(base - 30, Math.min(base + 90, sec, 240)));
  return { sec: Math.round(sec / 15) * 15, why, mode: 'auto' };
}
/** Descanso de un ejercicio de la sesión: con tu última serie de hoy o, si no hay, con la de la vez pasada. */
function rqRestFor(s, e) {
  const L = DB.lifts.filter(x => x.ex === e[0]).sort((a, b) => (b.t || 0) - (a.t || 0)), mine = L.find(x => x.sid === s.id);
  return rqRest(e[0], mine || L[0], e[3], s);
}
function openRqRest(ex, back) {
  const s = activeSession(), e = s && sessionExercises(s).find(x => x[0] === ex) || [ex, 3, '', 90], r = rqRestFor(s || { id: null }, e), st = rqRestSt(), fx = st.fix && st.fix[ex];
  const mode = fx ? 'fix' : st.off ? 'plan' : 'auto';
  openModal(`<div class="rq"><div class="hx-eyebrow">DESCANSO ENTRE SERIES</div><h3 style="margin:2px 0 4px">${esc(ex)}</h3>
    <div class="rq-box">${ico('timer', 20)}<span><b>${mmss(r.sec)}</b><small>${r.why.map(esc).join('. ')}.</small></span></div>
    <div class="kit-list"><button class="kit-item${mode === 'auto' ? ' on' : ''}" data-rqr="auto">${ico(mode === 'auto' ? 'check' : 'zap', 20)}<span class="grow"><b>Automático</b><small>Según tu peso, tus repeticiones y qué tan cerca quedaste del fallo.</small></span></button>
    <button class="kit-item${mode === 'plan' ? ' on' : ''}" data-rqr="plan">${ico(mode === 'plan' ? 'check' : 'calendar', 20)}<span class="grow"><b>El de mi rutina</b><small>${mmss(e[3] || 90)} en este ejercicio. Aplica a todos.</small></span></button></div>
    <div class="ds-h">Fijo solo para este ejercicio</div><div class="chips">${[60, 90, 120, 150, 180, 240].map(x => `<button class="chip-btn${fx === x ? ' on' : ''}" data-rqf="${x}">${mmss(x)}</button>`).join('')}</div>
    <p class="small muted">Para crecer conviene descansar más de 1 minuto. En ejercicios pesados, de 2 a 3 ayudan a no perder repeticiones.</p>
    <button class="ghost block" id="rq-x">← Volver</button></div>`, m => {
    m.scrollTop = 0; const set = f => { f(); saveData(); openRqRest(ex, back); };
    $$('[data-rqr]', m).forEach(b => b.onclick = () => set(() => { if (st.fix) delete st.fix[ex]; if (b.dataset.rqr === 'plan') st.off = true; else delete st.off; }));
    $$('[data-rqf]', m).forEach(b => b.onclick = () => set(() => { const v = Number(b.dataset.rqf); st.fix = st.fix || {}; if (st.fix[ex] === v) delete st.fix[ex]; else st.fix[ex] = v; }));
    $('#rq-x', m).onclick = () => { if (back) back(); else closeModal(); if (activeSession() && currentTab === 'train') keepScroll(() => renderSession(activeSession())); };
  });
}

/* ------------------------------------------------------------------ *
 *  5. El ciclo avanza: descansos y entrenos recorridos
 * ------------------------------------------------------------------ */
/** Igual que antes, y además: (a) un día de descanso pasa solo al día siguiente; (b) si hiciste otro en lugar del que tocaba,
 *  el que tocaba queda para la próxima y el adelantado no se repite. ahead = 1 para saber qué toca mañana. */
nextDay = function (key, ahead) {
  const r = getRoutine(key), D = r.days, t = addDays(todayStr(), ahead || 0);
  if (key === 'custom') return D[weekdayIdx(t)];
  if (!D.length) return null;
  const S = DB.sessions.filter(s => s.routine === key && s.end).sort((a, b) => b.start - a.start), last = S[0];
  if (!last) return D[0];
  const at = id => D.findIndex(d => d.id === id);
  if (last.due && last.due !== last.dayId && at(last.due) >= 0) return D[at(last.due)];
  let i = (at(last.dayId) + 1) % D.length;
  const h = S.slice(0, D.length).findIndex(s => s.due);
  if (h > 0 && D[i].id === S[h].dayId && !S.slice(0, h).some(s => s.dayId === S[h].dayId)) i = (i + 1) % D.length;
  let skip = daysBetween(last.date, t) - 1;
  while (skip > 0 && D[i].rest && D.some(d => !d.rest)) { i = (i + 1) % D.length; skip--; }
  return D[i];
};

/* ------------------------------------------------------------------ *
 *  6. Ganchos
 * ------------------------------------------------------------------ */
window.addEventListener('load', () => {
  /* Descanso: todas las series pasan por startRest con la etiqueta "Descanso · ejercicio" */
  let restoring = false;
  const rr = restoreRest; restoreRest = function () { restoring = true; try { return rr.apply(this, arguments); } finally { restoring = false; } };
  const sr = startRest; startRest = function (sec, label, rep) {
    if (typeof SE_RST === 'number' && SE_RST && !(rqRestSt().fix || {})[(label || '').replace('Descanso · ', '')]) return sr.call(this, SE_RST, label, rep);   // 82.0: el tipo de serie trae su propia pausa
    const ex = /^Descanso · (.+)$/.exec(label || ''), s = !restoring && ex && activeSession();
    if (s) try { const E = sessionExercises(s), i = E.findIndex(x => x[0] === ex[1]); if (i >= 0 && ssGroup(s, i).length < 2) sec = rqRestFor(s, E[i]).sec; } catch (err) { console.error(err); }
    return sr.call(this, sec, label, rep);
  };
  const wg = typeof wgGymNow === 'function' && wgGymNow; if (wg) wgGymNow = function () { const g = wg.apply(this, arguments), s = activeSession(); if (g && s && !g.done) { const e = sessionExercises(s)[g.i]; if (e && ssGroup(s, g.i).length < 2) g.rest = rqRestFor(s, e).sec; } return g; };
  const lb = $('#tb-label'); if (lb) { lb.setAttribute('role', 'button'); lb.onclick = () => { const x = /^Descanso · (.+)$/.exec(REST.label || ''); if (x) openRqRest(x[1]); }; }
  const ec = exerciseCard; exerciseCard = function (s, e, i) {
    let h = ec.apply(this, arguments);
    try {
      if (ssGroup(s, i).length > 1) return h;
      const r = rqRestFor(s, e), old = mmss(e[3] || 90);
      h = h.replace(`${ico('timer', 12)} ${old}`, `<button class="rq-rest" data-rqrest="${esc(e[0])}" aria-label="Descanso ${mmss(r.sec)}, ajustar">${ico('timer', 12)} ${mmss(r.sec)}${r.mode === 'auto' ? ' auto' : ''}</button>`).replace(`empieza tu descanso de ${old}`, `empieza tu descanso de ${mmss(r.sec)}`);
    } catch (err) { console.error(err); }
    return h;
  };
  const bindRest = v => $$('[data-rqrest]', v).forEach(b => b.onclick = ev => { ev.stopPropagation(); openRqRest(b.dataset.rqrest); });
  const rs = renderSession; renderSession = function () { const r = rs.apply(this, arguments); bindRest($('#view-train')); return r; };

  /* Sugerencia: un renglón en Entrenar. Hoy solo si tu plan choca con tu recuperación; al terminar, qué sigue mañana. */
  const row = () => {
    if (!DB.lifts.length || activeSession()) return '';
    const t = todayStr(), done = DB.sessions.some(s => s.end && s.date === t), snz = DB.profile.rqSnz; if (snz && snz > t) return '';
    const n = rqNext(done ? 1 : 0); if (!n || (!done && !['swap', 'off'].includes(n.kind))) return '';
    const [T, D] = rqText(n);
    return `<div class="fr-soft rq-soft"><button class="dlw-soft" data-rqn="${done ? 1 : 0}">${ico(n.kind === 'rest' || n.kind === 'off' ? 'bed' : 'calendar', 18)}<span><b>${esc(T)}</b><small>${esc(D)}</small></span></button><button class="fr-hide" data-rqz aria-label="Ocultar una semana">${ico('x', 16)}</button></div>`;
  };
  const bindRow = v => {
    $$('[data-rqn]', v).forEach(b => b.onclick = () => openRqNext(Number(b.dataset.rqn)));
    $$('[data-rqz]', v).forEach(b => b.onclick = () => { DB.profile.rqSnz = addDays(todayStr(), 7); saveData(); keepScroll(() => render(currentTab)); snack('Oculto una semana. Está en Progreso → Gimnasio → Músculos.', 'Deshacer', () => { delete DB.profile.rqSnz; saveData(); render(currentTab); }); });
  };
  const dc = dlwCard; dlwCard = function () { const h = dc.apply(this, arguments); try { if (/dlw-card|Ya hay resultado/.test(h)) return h; return row() || h; } catch (e) { console.error(e); return h; } };
  const db = dlwBind; dlwBind = function (v) { const r = db.apply(this, arguments); bindRow(v); return r; };
  const rh = renderHome; renderHome = function () {
    const r = rh.apply(this, arguments);
    try { const v = $('#view-home'), a = $('.hero', v), t = todayStr(); if (a && !DB.sessions.some(s => s.date === t) && !$('.rq-soft', v) && !(typeof dlwActive === 'function' && dlwActive())) { const h = row(); if (h) { a.insertAdjacentHTML('afterend', h); bindRow(v); } } } catch (e) { console.error(e); }
    return r;
  };
  /* Al terminar: qué músculos trabajaste, cuándo están listos y qué sigue */
  const os = openSessionSummary; openSessionSummary = function (s) {
    const r = os.apply(this, arguments), m = $('#modal'), ok = $('#sum-ok', m); if (!ok || s.date !== todayStr()) return r;
    try {
      const st = rqState(), G = Object.keys(rqPlan(DB.lifts.filter(l => l.sid === s.id).map(l => [l.ex, 1]))).filter(g => !st[g].ok).sort((a, b) => st[b].ready - st[a].ready), n = rqNext(1); if (!n || !G.length) return r;
      const [T, D] = rqText(n), by = {}; G.forEach(g => { const w = rqWhen(st[g].ready); (by[w] = by[w] || []).push(rqLow(g)); });
      const h = `<div class="rq-box rq-sum">${ico('calendar', 20)}<span><b>${esc(T)}</b><small>${esc(D)}</small><small>${Object.keys(by).map(w => `<b>${esc(swCap(rqAnd(by[w])))}</b>: ${by[w].length > 1 ? 'listos' : rqL(Object.keys(GROUPS).find(g => rqLow(g) === by[w][0]))} ${w}`).join('<br>')}</small><button class="linkish" id="rq-sum">Ver por qué</button></span></div>`;
      const w = $('.rs-when', m), hs = $$('.rs-h', m).pop(); if (w) w.outerHTML = h; else (hs || ok).insertAdjacentHTML(hs ? 'afterend' : 'beforebegin', h);
      $('#rq-sum', m).onclick = () => openRqNext(1, () => openSessionSummary(s));
    } catch (e) { console.error(e); }
    return r;
  };
  /* Progreso → Gimnasio → Músculos */
  const gym = PROG_SECS.find(x => x.k === 'gym'); if (gym && !gym.views.some(v => v[0] === 'musc')) gym.views.splice(1, 0, ['musc', 'Músculos']);
  PS_EXTRA.musc = el => { el.innerHTML = `<p class="small muted" style="margin:4px 0 10px">Cuándo está listo cada músculo y cuánto lo has trabajado. Es una estimación.</p>${rqMusHtml()}${DB.lifts.length ? '<button class="secondary block" id="rq-n" style="margin-top:10px">¿Qué me conviene entrenar?</button>' : ''}`; rqBindMus(el); const b = $('#rq-n', el); if (b) b.onclick = () => openRqNext(); };
  if (['train', 'home', 'progress'].includes(currentTab)) render(currentTab);
});
