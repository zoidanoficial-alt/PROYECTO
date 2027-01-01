'use strict';
/* =====================================================================
 *  73.0 · TU ENTRENO EN UN CALENDARIO
 *  Pedido del dueño, con video de su teléfono: un calendario normal y, al tocar un día, qué entrenaste ese día.
 *  - En Entrenar ocupa el lugar de la tira de la semana. Se puede plegar a una semana.
 *  - Pesas, cardio y HYROX con su color. Los días que vienen muestran tu plan con borde punteado.
 *  - El detalle sale abajo, sin ventana: cada ejercicio con sus series y su mejor serie.
 *  Lee lo que ya existe (sesiones, cardio, HYROX). Solo guarda si lo pliegas: DB.profile.calW.
 * ===================================================================== */
ICONS_L['chevron-left'] = ICONS_L['chevron-left'] || '<path d="m15 18-6-6 6-6"/>';   // Lucide, licencia ISC
const CL = { m: null, d: null, all: 0 };
const clM = d => d.slice(0, 7), clDay = d => parseDate(d).getDate();
/** Entreno planeado en una fecha de hoy en adelante, o null si descansas. */
function clPlan(d) {
  const t = todayStr(), n = daysBetween(t, d); if (n < 0) return null; const key = DB.profile.routine; if (key === 'custom' || fdHas(d)) return dayPlan(d);
  const nd = fdNext(key), D = getRoutine(key).days; if (!nd) return null; const done = DB.sessions.some(s => s.routine === key && s.end && s.date === t); if (done && !n) return null;
  const x = D[(D.indexOf(nd) + n - (done ? 1 : 0)) % D.length]; return x.rest ? null : { name: x.name.split('·').pop().trim(), ex: x.ex || [], dayId: x.id, hyrox: x.hyrox };
}
/** Días con actividad y de qué tipo, de un vistazo: { fecha: { g, c, h } }. */
function clMarks() {
  const M = {}, add = (d, k) => { if (d) (M[d] = M[d] || {})[k] = 1; }; DB.sessions.forEach(s => { if (s.end) add(s.date, 'g'); }); caLog().forEach(x => add(x.date, x.src === 'hx' || x.disc === 'hyrox' ? 'h' : x.disc === 'spartan' ? 'e' : 'c'));
  if (DB.hyrox) (DB.hyrox.results || []).forEach(r => add(r.date, 'h')); ((typeof evState === 'function' ? evState() : {}).results || []).forEach(x => { if (/spartan/i.test(`${x.sport} ${x.name}`)) add(x.date, 'e'); }); (DB.activities || []).forEach(a => { if (!CARDIO.has(a.type)) add(a.date, 'c'); }); return M;
}
const CL_N = { g: 'gym', c: 'cardio o actividad', h: 'HYROX', e: 'Spartan' };
function clHtml() {
  const t = todayStr(); CL.d = CL.d || t; CL.m = CL.m || clM(CL.d); const wk = DB.profile.calW, M = clMarks(), first = CL.m + '-01', F = parseDate(first), last = new Date(F.getFullYear(), F.getMonth() + 1, 0).getDate(), a = wk ? weekKey(CL.d) : weekKey(first), n = wk ? 7 : Math.ceil((weekdayIdx(first) + last) / 7) * 7;
  const D = Array.from({ length: n }, (_, i) => addDays(a, i)), inM = Object.keys(M).filter(d => clM(d) === CL.m), g = inM.filter(d => M[d].g).length, c = inM.filter(d => M[d].c).length, hs = [['h', 'HYROX'], ['e', 'Spartan']].map(([k, n]) => { const q = inM.filter(d => M[d][k]).length; return q ? ` · ${q}\u00a0${n}` : ''; }).join(''); let plan = 0;
  /* 76.0: el círculo lleva el color del deporte; si hay más de uno, los demás son puntos. Punteado = te toca. */
  const cell = d => { const K = dxKinds(d, M[d]), m = K.done[0] || K.plan[0], o = !wk && clM(d) !== CL.m, dots = K.done.slice(1).map(x => `<s class="k${x}"></s>`).concat((K.done.length ? K.plan : K.plan.slice(1)).map(x => `<s class="k${x} v"></s>`)); if (K.plan.length) plan = 1; return `<button data-cld="${d}" class="${m ? `${K.done.length ? 'f' : 'p'} k${m}` : ''}${d === t ? ' hoy' : ''}${d === CL.d ? ' on' : ''}${o ? ' out' : ''}" aria-pressed="${d === CL.d}" aria-label="${longDate(d)}${K.done.length ? ': ' + K.done.map(x => CL_N[x]).join(' y ') : ''}${K.plan.length ? `${K.done.length ? ', y' : ':'} te toca ` + K.plan.map(x => CL_N[x]).join(' y ') : ''}"><i>${clDay(d)}</i>${dots.length ? `<em>${dots.join('')}</em>` : ''}</button>`; }, cells = D.map(cell).join('');
  const nm = F.toLocaleDateString('es-MX', { month: 'long' }), yr = F.getFullYear();
  return `<section class="cl" id="sw"><div class="cl-h"><button data-cls="-1" aria-label="${wk ? 'Semana' : 'Mes'} anterior">${ico('chevron-left', 20)}</button><button class="cl-t" id="cl-hoy" aria-label="Ir a hoy"><b>${swCap(nm)}${yr === new Date().getFullYear() ? '' : ' ' + yr}</b><small>${g ? `${g} ${g === 1 ? 'día' : 'días'} de gym` : clM(t) === CL.m ? 'Todavía sin gym' : 'Sin gym'}${c ? ` · ${c} de cardio` : ''}${hs}</small></button><button data-cls="1" aria-label="${wk ? 'Semana' : 'Mes'} siguiente">${ico('chevron-right', 20)}</button></div>
    <div class="cl-g" role="grid">${['L', 'M', 'M', 'J', 'V', 'S', 'D'].map(x => `<span>${x}</span>`).join('')}${cells}</div>
    <div class="cl-f"><span class="cl-l">${['g', 'c', 'h', 'e'].map(x => `<i class="k${x}"></i>${DX_N[x]}`).concat(plan ? '<i class="p"></i>Te toca' : []).filter(Boolean).map(x => `<em>${x}</em>`).join('')}</span><button id="cl-w" aria-label="${wk ? 'Ver el mes' : 'Ver solo la semana'}">${wk ? 'Ver el mes' : 'Ver semana'}</button></div>
    <div class="cl-d" id="cl-d" aria-live="polite">${clDetail(CL.d)}</div></section>`;
}
/** Qué hiciste (o qué te toca) un día. */
function clDetail(d) {
  const t = todayStr(), S = DB.sessions.filter(s => s.date === d && s.end), W = WEEKDAYS[weekdayIdx(d)], head = (b, s) => `<div class="cl-dh"><small>${d === t ? 'Hoy' : W} ${clDay(d)} de ${parseDate(d).toLocaleDateString('es-MX', { month: 'long' })}</small>${b ? `<b>${esc(b)}</b>` : ''}${s ? `<span>${s}</span>` : ''}</div>`, out = [];
  const PR = (DB.achievements || []).filter(x => x.pr).map(x => x.id), isPr = l => PR.some(x => x.startsWith('pr-' + l.id));
  S.forEach(s => {
    const L = DB.lifts.filter(l => l.sid === s.id), c = {}, by = {}; L.forEach(l => { const g = exInfo(l.ex).g; c[g] = (c[g] || 0) + 1; (by[l.ex] = by[l.ex] || []).push(l); }); const m = swMuscles(c), N = Object.keys(by), cut = CL.all || N.length <= 5 ? N : N.slice(0, 4), min = Math.round((s.end - s.start) / 60000), vol = Math.round(sessionVolume(s.id));
    out.push(head(m ? m.label : s.dayName, [min > 0 && min < 600 && `${min} min`, `${L.length} ${L.length === 1 ? 'serie' : 'series'}`, vol && `${nKcal(vol)} kg movidos`].filter(Boolean).join(' · ')) + cut.map(ex => { const A = by[ex], b = arTop(A, A.every(l => !l.w)), rec = A.some(isPr); return `<div class="cl-x">${exIcon(ex, 40)}<span class="grow"><b>${esc(ex)}</b><small>${A.length} ${A.length === 1 ? 'serie' : 'series'} · mejor ${esc(setTxt(b, unitFor(ex)))}</small></span>${rec ? '<em>Récord</em>' : ''}</div>`; }).join('')
      + (N.length > cut.length ? `<button class="cl-m" id="cl-all">Ver los ${N.length} ejercicios</button>` : '') + `<button class="secondary block" data-cle="${s.id}">Ver series o corregir</button>`);
  });
  const C = caLog().filter(x => x.date === d), O = (DB.activities || []).filter(a => a.date === d && !CARDIO.has(a.type)), H = swDay(d).filter(x => x.k === 'hyrox' && !C.some(q => q.src === 'hx'));
  const ex = C.map(x => `<div class="cl-x">${CA_M[x.q] ? caPic(x.q) : `<span class="ca-pic d">${ico(x.src === 'hx' ? 'timer' : 'footprints', 20)}</span>`}<span class="grow"><b>${esc(x.n)}</b><small>${[`${Math.round(x.min)} min`, caDist(x, CA_M[x.q]), CA_SES[x.ses] && CA_SES[x.ses].n !== 'Libre' && CA_SES[x.ses].n].filter(Boolean).map(esc).join(' · ')}</small></span></div>`).concat(O.map(a => `<div class="cl-x"><span class="ca-pic d">${ico('activity', 20)}</span><span class="grow"><b>${esc((ACTIVITY_TYPES[a.type] || [])[1] || a.type)}</b><small>${a.min} min</small></span></div>`), H.map(x => `<div class="cl-x"><span class="ca-pic d">${ico('timer', 20)}</span><span class="grow"><b>HYROX</b><small>${(x.det || []).map(esc).join(' · ')}</small></span></div>`));
  if (ex.length) out.push((S.length ? '<div class="cl-s">Cardio y más</div>' : head(C.length === 1 && !O.length ? C[0].n : 'Cardio y actividad', '')) + ex.join(''));
  if (out.length) return out.join('');
  const p = clPlan(d); if (p) return head((d === t ? 'Te toca ' : 'Plan: ') + (p.hyrox ? 'HYROX' : swWorkoutLabel(p).label.toLowerCase()), p.ex.length ? `${p.ex.length} ${p.ex.length === 1 ? 'ejercicio' : 'ejercicios'}` : '') + (d === t ? '<button class="block" id="cl-go">Empezar</button><button class="cl-m" id="cl-ch">Ver o cambiar ejercicios</button>' : `${p.ex.slice(0, CL.all ? 99 : 4).map(e => `<div class="cl-x">${exIcon(e[0], 40)}<span class="grow"><b>${esc(e[0])}</b><small>${e[1]} × ${esc(String(e[2]))}</small></span></div>`).join('')}${!CL.all && p.ex.length > 4 ? `<button class="cl-m" id="cl-all">Ver los ${p.ex.length} ejercicios</button>` : ''}<button class="secondary block" id="cl-ch">Cambiar este día</button>`);
  return head('Descanso', d < t ? 'No registraste nada este día.' : 'Recuperar también es entrenar.') + (d >= t ? '<button class="cl-m" id="cl-ch">Poner un entreno este día</button>' : '');
}
/** El detalle queda a la vista aunque la pantalla sea corta. */
function clSee() { const c = $('#view-train .cl'), d = $('#cl-d'); if (!c || !d) return; const b = innerHeight - 100, r = d.getBoundingClientRect(); if (Math.min(r.bottom, r.top + 220) > b) window.scrollBy({ top: Math.min(Math.min(r.bottom, r.top + 220) - b, c.getBoundingClientRect().top - 120), behavior: 'smooth' }); }
function clBind(v) {
  const r = $('.cl', v); if (!r) return; const re = () => { const y = window.scrollY; r.outerHTML = clHtml(); clBind(v); window.scrollTo(0, y); }, on = (id, f) => { const b = $('#' + id, r); if (b) b.onclick = f; };
  $$('[data-cld]', r).forEach(b => b.onclick = () => { CL.d = b.dataset.cld; CL.all = 0; if (!DB.profile.calW) CL.m = clM(CL.d); re(); vibrate(10); if (!fdTap(CL.d)) clSee(); });
  const step = n => { CL.all = 0; if (DB.profile.calW) { CL.d = addDays(CL.d, 7 * n); CL.m = clM(CL.d); } else { const f = parseDate(CL.m + '-01'), x = new Date(f.getFullYear(), f.getMonth() + n, 1); CL.m = clM(dateStr(x)); const t = todayStr(), L = Object.keys(clMarks()).filter(d => clM(d) === CL.m).sort(); CL.d = clM(t) === CL.m ? t : L.length ? L[L.length - 1] : CL.m + '-01'; } re(); };
  $$('[data-cls]', r).forEach(b => b.onclick = () => step(Number(b.dataset.cls))); on('cl-hoy', () => { CL.d = todayStr(); CL.m = clM(CL.d); CL.all = 0; re(); }); on('cl-w', () => { DB.profile.calW = !DB.profile.calW; CL.m = clM(CL.d); saveData(); re(); }); on('cl-all', () => { CL.all = 1; re(); });
  $$('[data-cle]', r).forEach(b => b.onclick = () => openSessionDetail(b.dataset.cle)); on('cl-go', () => { const p = clPlan(CL.d); if (!p) return; if (p.hyrox) return showTab('hyrox'); if (p.dayId) startSession(DB.profile.routine, p.dayId); else startSession('custom', null, p.id); renderTrain(); window.scrollTo(0, 0); }); on('cl-ch', () => fdTap(CL.d));
  const g = $('.cl-g', r); let x0 = null, y0 = 0; g.addEventListener('touchstart', e => { x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; }, { passive: true }); g.addEventListener('touchend', e => { if (x0 == null) return; const dx = e.changedTouches[0].clientX - x0, dy = e.changedTouches[0].clientY - y0; x0 = null; if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 2) step(dx < 0 ? 1 : -1); }, { passive: true });
}
window.addEventListener('load', () => {
  const rt = renderTrain; renderTrain = function () {
    const r = rt.apply(this, arguments);
    try { const v = $('#view-train'), s = v && $('.sw#sw', v); if (s && !activeSession()) { if (CL.t !== todayStr()) { CL.t = todayStr(); CL.d = CL.m = null; } s.outerHTML = clHtml(); clBind(v); const q = $('#qs-go', v), w = q && (q.parentElement === v ? q : q.parentElement), c = $('.cl', v); if (w && c) { w.classList.add('qs-mini'); c.before(w); } } } catch (e) { console.error(e); }
    return r;
  };
  const st = showTab; showTab = function (k) { if (k === 'train' && currentTab !== 'train') { CL.d = CL.m = null; CL.all = 0; } return st.apply(this, arguments); };
  // La tira de Hoy: "Descanso" no cabía; el guion ya lo dice
  const sh = swStripHtml; swStripHtml = function () { return sh.apply(this, arguments).replace(/<b>—<\/b><em>[^<]*<\/em>/g, '<b>—</b>'); };
  if (currentTab === 'train') renderTrain();
});
