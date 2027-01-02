'use strict';
/* =====================================================================
 *  78.0 · ENTRENAR Y RECUPERARTE A TU RITMO (FIERRO 100, fase 3)
 *  1. Cada ejercicio dice Sube, Suma reps, Mantén o Más ligero, y por qué, con tu historia en ese ejercicio:
 *     dolor reciente, semanas sin hacerlo, cómo llegas hoy, si cumples cuando subes y de cuánto son tus saltos.
 *  2. "¿Estoy avanzando?": todos tus ejercicios en una sola respuesta, de 8 semanas.
 *  3. Recuperación por músculo según lo que a ti te funciona, solo si aceptas la propuesta.
 *  4. Poco tiempo hoy: recorta la sesión a 20, 30 o 45 minutos sin tocar tu rutina.
 *  Son sugerencias: el peso lo pones tú. Umbrales de criterio propio (21 y 42 días, 1 de 3 subidas, 5 sesiones).
 *  Se guarda en DB.profile.rqM = { músculo: { h, at } } y sesión.tm = minutos.
 * ===================================================================== */
/** Qué pasa cuando subes de peso en un ejercicio: ¿llegas al mínimo de tu rango? Y de cuánto son tus saltos. */
function rtRaise(n) {
  const H = fiIdx().H[n] || [], lo = repRange(repsFor(n))[0], J = []; let ok = 0, k = 0; for (let i = 1; i < H.length; i++) { const d = H[i].w - H[i - 1].w; if (!(H[i - 1].w > 0) || d <= 0.01) continue; J.push(d); k++; if (H[i].r >= lo) ok++; } return { n: k, ok, rate: k ? ok / k : null, jump: J.length >= 3 ? fiMed(J) : null, lo };
}
const rtTired = s => { const r = (DB.days[todayStr()] || {}).rec; return (s && (s.adjust === 'reducir' || s.fiCk === 'mal')) || !!(r && r.energy != null && r.energy <= 2); };
/** v: up sube · rep suma repeticiones · hold mantén · low más ligero */
const RT_V = { up: 'Sube', rep: 'Suma', hold: 'Mantén', low: 'Más ligero' };
function rtKind(r) { if (r.v) return r.v; const w = fromKg(r.last.top.w, r.u), e = 0.3; return r.a.w > w + e ? 'up' : r.a.w < w - e ? 'low' : r.a.r > r.last.top.r ? 'rep' : 'hold'; }
const rtLabel = r => RT_V[rtKind(r)];
function rtFix(n, reps, r) {
  if (!r || !r.last || r.last.back || isDeload() || dlwActive() || b6On()) return r; const L = r.last, t = L.top, u = r.u, st = stepFor(n, u), w = fromKg(t.w, u), same = Math.round(w * 10) / 10, [lo, hi] = repRange(reps), gap = daysBetween(L.date, todayStr());
  const P = recentPain(n, 14); if (P) return Object.assign({}, r, { v: 'hold', a: { w: same, r: Math.min(t.r, hi) }, b: t.w > 0 ? { w: Math.max(st, roundTo(w * 0.9, st)), r: Math.min(t.r, hi) } : null, why: 'Aquí marcaste dolor hace poco: no busques marca. Si vuelve a doler, cámbialo.' });
  if (gap >= 21 && t.w > 0) { const f = gap >= 42 ? 0.8 : 0.9; return Object.assign({}, r, { v: 'low', a: { w: Math.max(st, roundTo(w * f, st)), r: Math.max(lo, Math.min(t.r, hi)) }, b: null, why: `Llevas ${Math.round(gap / 7)} semanas sin hacerlo. Vuelve con ${f === 0.8 ? 20 : 10} % menos: lo recuperas rápido.` }); }
  if (rtTired(activeSession())) return Object.assign({}, r, { v: 'hold', a: { w: same, r: t.r }, b: null, why: 'Hoy llegas cansado: igualar tu última vez ya cuenta.' });
  if (hdDef() || !(t.w > 0)) return r;
  const R = rtRaise(n), o = Object.assign({}, r), up = x => x && x.w > w + 0.3;
  if (R.jump) { const j = fromKg(R.jump, u); if (j > st * 1.4) { const big = j / w > 0.1001, to = Math.round((w + j) * 10) / 10; if (up(o.a) && big && t.r < Math.max(15, hi + 3)) { o.b = { w: to, r: lo }; o.a = { w: same, r: t.r + 1 }; o.why = `Tu siguiente peso aquí es ${wFmt(toKg(to, u), u)}: un salto grande. Primero suma repeticiones.`; } else { if (up(o.a)) o.a = { w: to, r: o.a.r }; if (up(o.b)) o.b = { w: to, r: o.b.r }; } } }   // tus saltos de verdad: no todas las máquinas suben de 5 en 5
  if (R.n >= 3 && R.rate <= 0.34 && up(o.a) && t.r < hi + 2 && !(t.rir >= 3)) { o.b = o.a; o.a = { w: same, r: t.r + 1 }; o.why = `Cuando subes aquí te quedas debajo de ${R.lo} reps ${R.n - R.ok} de ${R.n} veces. Primero llega a ${hi + 2}.`; }
  else if (R.n >= 3 && R.rate >= 0.75 && rtKind(o) === 'rep' && up(o.b) && t.r >= (lo + hi) / 2) o.why = `Cuando subes aquí, cumples ${R.ok} de ${R.n} veces. Si te sientes bien, ve por ${wFmt(toKg(o.b.w, u), u)}.`;
  return o;
}

/* ---------- ¿Estoy avanzando? ---------- */
function rtAvance() {
  const P = fiModel().P.filter(([n]) => EX[n]), def = hdDef(), G = { up: [], flat: [], down: [] }; P.forEach(([n, p]) => G[p.st].push([n, p])); G.up.sort((a, b) => b[1].pw - a[1].pw); G.down.sort((a, b) => a[1].pw - b[1].pw);
  const ok = G.up.length + (def ? G.flat.length : 0), t = addDays(todayStr(), -28), few = Object.keys(fiIdx().H).filter(n => !P.some(x => x[0] === n) && fiIdx().H[n].some(x => x.d >= t)); return { G, n: P.length, ok, def, few };
}
function rtVer(A) { if (!A.n) return ['Todavía no hay con qué medir', 'Necesito 4 sesiones del mismo ejercicio en al menos 3 semanas.']; const r = A.ok / A.n; return A.def ? r >= 0.7 ? ['Sí: estás conservando tu fuerza', 'En déficit, sostener tus pesos es la meta.'] : ['Estás perdiendo fuerza', 'Revisa si bajas de peso muy rápido, tu proteína y tu sueño.'] : r >= 0.6 ? ['Sí, estás avanzando', 'La mayoría de tus ejercicios suben.'] : r >= 0.3 ? ['Avanzas en una parte', 'Unos ejercicios suben y otros se detuvieron.'] : ['Estás estancado', 'Casi nada sube. Conviene encontrar la causa antes de cambiar todo.']; }
function openAvance(back) {
  const A = rtAvance(), V = rtVer(A), row = ([n, p]) => { const s = fiStep(n); return `<button class="rt-r" data-rta="${esc(n)}">${exIcon(n, 44)}<span class="grow"><b>${esc(n)}</b><small>${p.n} sesiones${s ? ` · subes ${s.every === 1 ? 'casi siempre' : `cada ${s.every}`}` : ''}</small></span><em class="${p.st}">${Math.abs(p.pw) < 0.05 ? '0 %' : fiP(p.pw)}</em></button>`; }, sec = (t, L) => L.length ? `<div class="ds-h">${t}</div>${L.map(row).join('')}` : '';
  openModal(`<div class="fi rt"><h3>¿Estoy avanzando?</h3>${A.n ? `<div class="rt-big"><b>${A.ok}</b><span>de ${A.n} ejercicios ${A.def ? 'se sostienen o suben' : 'suben'}</span></div>` : ''}<p><b>${V[0]}.</b> ${V[1]}</p>
    ${sec('Suben', A.G.up)}${sec(A.def ? 'Se sostienen' : 'Igual', A.G.flat)}${sec('Bajan', A.G.down)}${A.few.length ? `<p class="small muted" style="margin-top:14px">Con pocas sesiones para decirlo: ${esc(A.few.slice(0, 5).join(', '))}${A.few.length > 5 ? ` y ${A.few.length - 5} más` : ''}.</p>` : ''}
    ${A.n && A.ok / A.n < 0.6 && !A.def ? '<button class="secondary block" id="rt-why" style="margin-top:12px">Buscar la causa</button>' : ''}<p class="small muted">Cambio por semana de tu fuerza estimada, en 8 semanas. Las semanas de descarga no cuentan.</p><button class="ghost block" id="rt-x">${back ? '← Volver' : 'Cerrar'}</button></div>`, m => {
    m.scrollTop = 0; $('#rt-x', m).onclick = () => back ? back() : closeModal(); $$('[data-rta]', m).forEach(b => b.onclick = () => techniqueSheet(b.dataset.rta, () => openAvance(back), 'prog')); const w = $('#rt-why', m); if (w) w.onclick = () => { const n = [...A.G.down, ...A.G.flat].map(x => x[0]).find(x => stallInfo(x)); n ? openFreno(n, () => openAvance(back)) : openFrList(() => openAvance(back)); };
  });
}
/** Lo que se sabe de ti en un ejercicio. */
function rtExHtml(n) {
  const p = fiProg(n), s = fiStep(n), R = rtRaise(n), L = []; if (!p) return ''; const d = hdDef();
  if (s) L.push(s.every === 1 ? 'Subes de peso casi en cada sesión.' : `Subes de peso cada ${s.every} sesiones. Con el de ahora llevas ${s.now}.`); if (R.n >= 3) L.push(`Al subir cumples el mínimo de ${R.lo} reps ${R.ok} de ${R.n} veces.`);
  return `<div class="rt-e ${p.st}"><b>${p.st === 'up' ? 'Avanzas' : p.st === 'flat' ? d ? 'Te sostienes' : 'Estás igual' : 'Vas bajando'}: ${fiP(p.pw)} por semana</b>${L.map(x => `<small>${x}</small>`).join('')}</div>`;
}

/* ---------- Recuperación a tu medida ---------- */
/** Mover un entreno para separar los días de un músculo. Devuelve la semana nueva o null. */
function rtSpread(g) {
  if (DB.profile.routine !== 'custom') return null; const C = (DB.plan || []).map(id => { const w = workoutById(id); return w ? w.ex.reduce((a, e) => a + (exInfo(e[0]).g === g ? Number(e[1]) || 0 : 0), 0) : 0; }), min = (P, f) => { const D = P.map((x, i) => f(x) ? i : -1).filter(i => i >= 0); return D.length < 2 ? 7 : Math.min(...D.map((d, i) => i ? d - D[i - 1] : d + 7 - D[D.length - 1])); };
  const I = [0, 1, 2, 3, 4, 5, 6], m0 = min(I, k => C[k] >= 3); if (m0 >= 3) return null; const mus = k => { const w = workoutById(DB.plan[k]); return new Set(w ? w.ex.map(e => exInfo(e[0]).g) : []); }, M = I.map(mus), tight = P => P.reduce((a, k, i) => { const n = M[P[(i + 1) % 7]]; return a + [...M[k]].filter(x => n.has(x)).length; }, 0); let best = null;
  for (let i = 0; i < 7; i++) for (let j = i + 1; j < 7; j++) { if (!DB.plan[i] && !DB.plan[j]) continue; const P = I.slice(); P[i] = j; P[j] = i; if (min(P, k => C[k] >= 3) < 3) continue; const c = tight(P); if (c <= tight(I) && (!best || c < best.c)) best = { c, P: P.map(k => DB.plan[k]) }; } return best && best.P;
}
function rtProps() {
  const O = [], M = fiModel(), t = todayStr(); (M.gap || []).filter(x => !fiOff('gap-' + x.g)).forEach(x => {
    const g = x.g, nm = GROUPS[g], low = nm.toLowerCase(), mine = (DB.profile.rqM || {})[g]; const data = [`Comparé ${x.n} veces que lo entrenaste. Diferencia: ${fmt(x.df, 1)} %.`, 'Es una coincidencia en tus datos, no una prueba.'];
    if (x.more) { const P = rtSpread(g); if (P) O.push({ k: 'move-' + g, p: 60, ico: 'calendar', t: `Separar tus días de ${low}`, why: 'Rindes mejor con 3 o más días entre uno y otro.', data, does: 'Cambia dos días de lugar. Los ejercicios son los mismos.', see: () => P.map((id, i) => [WEEKDAYS[i], (workoutById(id) || {}).name || 'Descanso']), due: 42, base: { g }, fn: () => { DB.plan = P; mrSyncDays(); } }); }
    if (!mine) O.push({ k: 'rest-' + g, p: 54, ico: 'timer', t: x.more ? `Un día más para recuperar ${low}` : `${nm} listo un poco antes`, why: x.more ? 'Te avisaré que está listo un día después que ahora.' : 'A ti te va bien con menos descanso. Te lo marcaré listo 12 horas antes.', data, does: 'Cambia el aviso de recuperación, no tu rutina.', due: 42, base: { g }, fn: () => { (DB.profile.rqM = DB.profile.rqM || {})[g] = { h: x.more ? 24 : -12, at: t }; } });
  }); return O;
}

/* ---------- Poco tiempo hoy ---------- */
const rtLeft = s => sessionExercises(s).map((e, i) => ({ i, e, n: DB.lifts.filter(l => l.sid === s.id && l.ex === e[0]).length })), rtMin = (s, pc) => rtLeft(s).reduce((a, x) => a + Math.max(0, x.e[1] - x.n) * ((x.e[3] == null ? 90 : x.e[3]) + 45), 0) / 60 * pc;
function rtTrim(s, min) {
  const pc = fiPace(), from = Math.round(rtMin(s, pc)); coDo(s, `Listo: unos ${min} minutos`, () => {
    s.sets = s.sets || {}; let g = 80; const comp = x => exInfo(x.e[0]).t === 'c';
    while (rtMin(s, pc) > min + 2 && g--) {
      const L = rtLeft(s).reverse(), cut = (f, lo) => { const x = L.find(q => f(q) && q.e[1] > Math.max(lo, q.n)); if (x) s.sets[x.i] = x.e[1] - 1; return !!x; };
      if (cut(x => !comp(x), 2)) continue; const d = L.find(x => !comp(x) && !x.n); if (d && L.length > 2) { coRmEx(s, d.i); s.sets = s.sets || {}; continue; }
      if (cut(comp, 2)) continue; const c = L.find(x => !x.n); if (c && L.length > 2) { coRmEx(s, c.i); s.sets = s.sets || {}; continue; } break;
    } s.tm = min;
  }); return from;
}
const rtTimes = s => { const n = Math.round(rtMin(s, fiPace())); return [20, 30, 45].filter(x => x < n - 4); };
function openTime(s) { const T = rtTimes(s), n = Math.round(rtMin(s, fiPace()) / 5) * 5; openModal(`<div class="fi"><h3>¿Cuánto tiempo tienes?</h3><p>Lo que falta te toma unos ${n} minutos.</p>${T.length ? `<div class="rt-t">${T.map(x => `<button class="secondary" data-rtt="${x}">${x} min</button>`).join('')}</div><p class="small muted">Quito primero series de accesorios. Lo pesado se queda. Tu rutina no cambia.</p>` : '<p class="small muted">Ya es una sesión corta.</p>'}<button class="ghost block" id="rt-x">Cerrar</button></div>`, m => { $('#rt-x', m).onclick = () => closeModal(); $$('[data-rtt]', m).forEach(b => b.onclick = () => { closeModal(); rtTrim(s, Number(b.dataset.rtt)); }); }); }

/* ---------- Conexión ---------- */
{ const a = rqNeed; rqNeed = function (g, m) { const r = a.apply(this, arguments), x = (DB.profile.rqM || {})[g]; if (x && r.h && m.d >= 2) { r.h = Math.max(24, Math.min(96, r.h + x.h)); r.why.push(x.h > 0 ? 'a ti te va mejor con un día más' : 'a ti te va bien con menos descanso'); } return r; }; }
{ const a = fiModel; fiModel = function () {
  const I = fiIdx(); if (I.m) return I.m; const M = a.apply(this, arguments), off = fiS().off, add = (k, g, t, d, n, conf) => M.F.push({ k, a: g, t, d, n, conf, est: true, off: !!off[k] }); let n = 0, ok = 0; Object.keys(I.H).forEach(x => { const R = rtRaise(x); n += R.n; ok += R.ok; });
  if (n >= 8) add('raise', 'Tu fuerza', `Cuando subes de peso, cumples ${Math.round(ok / n * 10)} de cada 10 veces`, ok / n >= 0.75 ? 'Tus subidas suelen salir bien.' : ok / n < 0.5 ? 'Te conviene sumar más repeticiones antes de subir.' : 'A veces te adelantas un poco.', `${n} subidas`, n >= 20 ? 'alta' : 'media');
  const lo = [], hi = []; Object.values(I.H).forEach(H => { for (let i = 2; i < H.length; i++) { const e = ((DB.days[H[i].d] || {}).rec || {}).energy; if (e == null) continue; const c = (H[i].v / ((H[i - 1].v + H[i - 2].v) / 2) - 1) * 100; (e <= 2 ? lo : e >= 4 ? hi : []).push(c); } });
  if (lo.length >= 8 && hi.length >= 8) { const df = fiMed(hi) - fiMed(lo); M.tired = { df, n: lo.length }; add('tired', 'Tu recuperación', df >= 1.5 ? 'Cuando llegas cansado, rindes menos' : 'Aunque llegues cansado, rindes casi igual', `${fmt(Math.abs(df), 1)} % de diferencia. Coincidencia, no prueba.`, `${lo.length + hi.length} comparaciones`, lo.length >= 16 ? 'media' : 'baja'); } return M;
}; }
{ const a = fiProposals; fiProposals = function () { const O = a.apply(this, arguments); rtProps().forEach(x => { if (!fiNo(x.k) && !fiRun(x.k) && !O.some(y => y.k === x.k)) O.push(x); }); const re = O.some(x => x.k === 'days' || x.k === 'block'); return O.filter(x => !(re && /^move-/.test(x.k))).sort((p, q) => q.p - p.p); }; }
window.addEventListener('load', () => {
  const sg = suggestion; suggestion = function (n, reps) { const r = sg.apply(this, arguments); try { return rtFix(n, reps, r); } catch (e) { console.error(e); return r; } };
  const xh = exProgHtml; exProgHtml = function (n) { return rtExHtml(n) + xh.apply(this, arguments); };
  const rs = renderSession; renderSession = function (s) {
    const r = rs.apply(this, arguments); try { const v = $('#view-train'), c = $('.fi-ck .fi-cq', v), d = $('details.rg-pre', v), T = s && !s.end && rtTimes(s); if (!T || !T.length || s.reop) return r; if (c && !$('#rt-tm', c)) { c.querySelector('b').insertAdjacentHTML('afterend', '<button id="rt-tm">Poco tiempo</button>'); $('#rt-tm', c).onclick = () => openTime(s); }
      if (d && !$('.rt-row', d)) { $('summary', d).insertAdjacentHTML('afterend', `<div class="rt-row"><span>Hoy tengo</span>${T.map(x => `<button class="chip-btn ${s.tm === x ? 'on' : ''}" data-rtt="${x}">${x} min</button>`).join('')}</div>`); $$('[data-rtt]', d).forEach(b => b.onclick = () => rtTrim(s, Number(b.dataset.rtt))); const l = $('summary small', d); if (l) l.textContent += ' · tu tiempo'; } } catch (e) { console.error(e); } return r;
  };
  const ft = fiTap; fiTap = function (s, v) { const r = ft.apply(this, arguments), T = v === 'mal' && fiModel().tired, b = T && !fiOff('tired') && $('#fi-si'); if (b) b.closest('.fi-b').insertAdjacentHTML('beforebegin', `<p class="small muted">${T.df >= 1.5 ? `Tus días cansados rindes ${fmt(T.df, 1)} % menos.` : 'Tus días cansados has rendido casi igual.'}</p>`); return r; };
  const or = openReview; openReview = function () { const r = or.apply(this, arguments), k = $('#fi-know'); if (k && !$('#rt-go')) { k.insertAdjacentHTML('beforebegin', `<button class="kit-item" id="rt-go" style="width:100%;margin-bottom:8px">${ico('trending-up', 20)}<span class="grow"><b>¿Estoy avanzando?</b><small>${(A => A.n ? `${A.ok} de ${A.n} ejercicios ${A.def ? 'se sostienen' : 'suben'}` : 'Todavía sin datos suficientes')(rtAvance())}</small></span>${ico('chevron-right', 16)}</button>`); $('#rt-go').onclick = () => openAvance(openReview); } return r; };
  const rp = renderProgress; renderProgress = function () { const r = rp.apply(this, arguments), a = $('#pg-logros'); if (a && !$('#rt-pg') && doneSessions()) { const A = rtAvance(); a.insertAdjacentHTML('beforebegin', `<button class="pf-row" id="rt-pg">${ico('trending-up', 20)}<span class="grow"><b>¿Estoy avanzando?</b><small>${A.n ? `${A.ok} de ${A.n} ejercicios ${A.def ? 'se sostienen o suben' : 'suben'}` : 'Aquí sale cuando juntes 3 semanas'}</small></span>${ico('chevron-right', 16)}</button>`); $('#rt-pg').onclick = () => openAvance(); } return r; };
});
