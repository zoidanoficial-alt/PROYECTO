'use strict';
/* =====================================================================
 *  75.0 · CADA FECHA TIENE SU PROPIO PLAN
 *  Pedido del dueño, con video: puso un entreno un sábado y se repitió todo el mes.
 *  - Lo que pones al tocar un día es solo de ese día. Repetirlo cada semana es un interruptor.
 *  - Al tocar un día del calendario sale el menú de ejercicios, sin bajar hasta "Mi rutina".
 *  - Deslizar un ejercicio a la izquierda muestra Eliminar: en el día, en el editor y en la sesión.
 *  DB.profile.dd = { 'AAAA-MM-DD': 0 (descanso) | copia del entreno }. DB.plan sigue siendo la semana que se repite.
 * ===================================================================== */
const fdAll = () => DB.profile.dd = DB.profile.dd || {}, fdHas = d => (DB.profile.dd || {})[d] !== undefined, fdCopy = w => Object.assign(JSON.parse(JSON.stringify(w)), { id: uid() });
const fdW = d => WEEKDAYS[weekdayIdx(d)].toLowerCase(), fdShort = d => `${WEEKDAYS[weekdayIdx(d)]} ${parseDate(d).getDate()}`, fdLong = d => `${fdShort(d)} de ${parseDate(d).toLocaleDateString('es-MX', { month: 'long' })}`;
const fdCustom = () => DB.profile.routine === 'custom';
/** ¿Lo que toca ese día viene de tu semana que se repite? */
const fdWeekly = d => fdCustom() && !fdHas(d) && !!workoutById((DB.plan || [])[weekdayIdx(d)]);
/** Pone un entreno solo en esa fecha; null = descanso. */
function fdPut(d, w) { const o = fdAll(); if (w) o[d] = w; else if (!fdCustom() || workoutById((DB.plan || [])[weekdayIdx(d)])) o[d] = 0; else delete o[d]; }
/** Cambia solo esa fecha aunque su entreno venga de la semana: trabaja sobre una copia. */
function fdEdit(d, msg, fn, re) { mrDo(msg, () => { const p = clPlan(d), w = fdHas(d) && fdAll()[d] ? fdAll()[d] : fdCopy({ name: p.name, ex: p.ex }); fn(w); ssClean(w.ex); fdPut(d, w.ex.length ? w : null); }, re); }
function fdRepeat(d, on, re) {
  const k = weekdayIdx(d), p = clPlan(d); if (!p) return;
  mrDo(on ? `Se repite cada ${fdW(d)}` : `Ahora solo el ${fdLong(d).toLowerCase()}`, () => {
    const goal = DB.profile.weeklyTarget, c = fdCopy(p);
    if (on) { DB.workouts.push(c); DB.plan[k] = c.id; delete fdAll()[d]; } else { DB.plan[k] = null; fdAll()[d] = c; }
    mrSyncDays(); if (!on) DB.profile.weeklyTarget = goal;
  }, re);
}
/** Editor para una fecha: trabaja en borrador y solo guarda en ese día. */
function fdEditor(d, back) { const p = clPlan(d); if (!p) return openDayPick(d, back); const x = { id: uid(), isNew: false, date: d, rep: fdWeekly(d) ? 1 : 0, rep0: fdWeekly(d) ? 1 : 0, name: p.name, ex: p.ex.map(e => e.slice()), days: Array(7).fill(false) }; lvBase(x); WO_BACK = back || null; openWorkoutEditor(x.id, x); }
function fdSave(x) {
  const d = x.date, k = weekdayIdx(d), s0 = mrSnap(), old = fdHas(d) && fdAll()[d] || {}, w = Object.assign({}, old, { id: x.id, name: x.name.trim(), ex: x.ex });
  if (x.rep && fdCustom()) { const t = x.rep0 && workoutById(DB.plan[k]); if (t && DB.plan.filter(i => i === t.id).length === 1) { t.name = w.name; t.ex = w.ex; } else { DB.workouts.push(w); DB.plan[k] = w.id; } delete fdAll()[d]; mrSyncDays(); }
  else { if (x.rep0) { const goal = DB.profile.weeklyTarget; DB.plan[k] = null; mrSyncDays(); DB.profile.weeklyTarget = goal; } fdPut(d, w); }
  saveData(); return [`"${w.name}": ${x.rep ? 'cada ' + fdW(d) : 'solo el ' + fdLong(d).toLowerCase()}`, () => { mrRestore(s0); mrRefresh(); toast('Listo, como estaba'); }];
}
/** 82.1 · Empieza el plan de una fecha. Si es de otro día, se hace hoy y al terminar pregunta si lo quita de allá. */
function fdStart(d) {
  const p = clPlan(d); if (!p) return; if (p.dayId) startSession(DB.profile.routine, p.dayId); else startSession('custom', null, p.id); const s = activeSession(); if (!s) return;
  s.from = d; saveData(); showTab('train'); window.scrollTo(0, 0);
}
function fdMoved(s) {
  const d = s.from, p = d && d > s.date && clPlan(d); if (!p || p.hyrox || p.dayId || !fdHas(d) || p.name !== s.dayName) return;
  setTimeout(() => snack(`Ya hiciste el del ${fdW(d)}`, `Quitarlo del ${fdW(d)}`, () => mrDo(`${fdShort(d)}: sin pesas`, () => fdPut(d, null)), 15000), 900);
}
/** El menú de un día. */
function openDate(d, back) {
  const p = clPlan(d), xs = dxOf(d); if (!p && !xs.length) return openDayPick(d, back); const t = todayStr(), re = () => { const y = $('#modal').scrollTop; openDate(d, back); $('#modal').scrollTop = y; }, wk = fdWeekly(d), E = (p && p.ex) || [], hx = p && p.hyrox;
  openModal(`<div class="fd"><h3>${d === t ? 'Hoy, ' + fdLong(d).toLowerCase() : fdLong(d)}</h3>${p ? `${xs.length ? `<div class="ds-h dx-h"><i class="k${hx ? 'h' : 'g'}"></i>${hx ? 'HYROX' : 'Gym'}</div>` : ''}<p class="fd-n"><b>${esc(p.name)}</b>${E.length ? `<span>${E.length} ${E.length === 1 ? 'ejercicio' : 'ejercicios'} · ~${dpMin(E)} min</span>` : ''}</p>
    ${hx && d !== t ? '' : `<button class="block" id="fd-go">${hx ? 'Ir a HYROX' : `${ico('play', 18)}Iniciar entrenamiento`}</button>${d === t ? '' : `<p class="small muted fd-hoy">Lo haces hoy, aunque está en tu ${fdW(d)}.</p>`}`}` : ''}
    ${hx || !p ? '' : `<div class="fd-l">${E.map((e, i) => `<div class="fd-r" data-fdx="${i}"><button class="fd-b" data-fdh="${i}">${exIcon(e[0], 48)}<span class="grow"><b>${esc(e[0])}</b><small>${e[1]} × ${esc(String(e[2]))}</small></span></button><button class="icon-btn fd-t" data-fdt="${i}" aria-label="Eliminar ${esc(e[0])}">${ico('trash-2', 18)}</button></div>`).join('')}</div>
    `}${p && !hx ? '' : dxHtml(d)}<p class="small muted fd-tip">Desliza a la izquierda para eliminar.</p>
    <div class="fd-2">${hx ? '' : p ? `<button class="secondary" id="fd-add">${ico('plus', 18)}Ejercicios</button>` : `<button class="secondary" id="fd-gym">${ico('plus', 18)}Gym</button>`}<button class="secondary" id="fd-ca">${ico('plus', 18)}Cardio</button></div>
    ${p && fdCustom() ? `<label class="fd-rep"><span class="grow"><b>Repetir ${xs.length ? 'las pesas ' : ''}cada ${fdW(d)}</b><small>${wk ? 'Apágalo para dejarlo solo este día' : 'Ahora es solo de este día'}</small></span><input type="checkbox" role="switch" id="fd-rep" ${wk ? 'checked' : ''}></label>` : ''}
    ${p && !hx ? dxHtml(d) : ''}<div class="kit-list">${hx || !p ? '' : `<button class="kit-item" id="fd-ed">${ico('pencil', 20)}<span class="grow"><b>Cambiar series, reps u orden</b></span>${ico('chevron-right', 16)}</button>`}${p ? `<button class="kit-item" id="fd-ch">${ico('calendar', 20)}<span class="grow"><b>Poner otro entreno</b></span>${ico('chevron-right', 16)}</button>` : ''}<button class="kit-item" id="fd-rs">${ico('moon', 20)}<span class="grow"><b>Descansar este día</b></span></button></div>
    <button class="ghost block" id="fd-x">${back ? '← Volver' : 'Cerrar'}</button></div>`, m => {
    LV.cur = null; m.scrollTop = 0; dxBind(m, d, re); const on = (id, f) => { const b = $('#' + id, m); if (b) b.onclick = f; }; on('fd-x', () => back ? back() : closeModal());
    on('fd-go', () => { closeModal(true); if (hx) return showTab('hyrox'); fdStart(d); });
    $$('[data-fdh]', m).forEach(b => b.onclick = () => techniqueSheet(E[b.dataset.fdh][0], re)); $$('[data-fdt]', m).forEach(b => b.onclick = () => fdDel(Number(b.dataset.fdt)));
    on('fd-add', () => openExercisePicker2({ multi: true, title: fdShort(d) + ': añade ejercicios', onCancel: re, onDone: N => fdEdit(d, `${N.length} ${N.length === 1 ? 'ejercicio añadido' : 'ejercicios añadidos'}`, w => N.forEach(n => w.ex.push(exDefaults(n))), re) }));
    const r = $('#fd-rep', m); if (r) r.onchange = () => fdRepeat(d, r.checked, re); on('fd-ed', () => fdEditor(d, re)); on('fd-ch', () => openDayPick(d, re)); on('fd-gym', () => openDayPick(d, re)); on('fd-ca', () => dxPick(d, re, 'c'));
    on('fd-rs', () => { closeModal(true); mrDo(`${fdShort(d)}: descanso`, () => { fdPut(d, null); dxPut(d, []); }); });
  }); FD.d = d; FD.re = re;
}
const FD = { d: null, re: null };
function fdDel(i) { const p = clPlan(FD.d), e = p && p.ex[i]; if (e) fdEdit(FD.d, `${e[0]} eliminado del ${fdShort(FD.d).toLowerCase()}`, w => w.ex.splice(i, 1), FD.re); }
/** Tocar un día del calendario: menú directo, salvo si ya entrenaste o ya pasó. */
function fdTap(d) { if (d < todayStr() || activeSession() || DB.sessions.some(s => s.date === d && s.end)) return false; openDate(d); return true; }

/* ---------- Deslizar para eliminar ---------- */
const SD = { row: null, x: null }, SD_W = 104;
const SD_K = [['.fd-r[data-fdx]', r => fdDel(Number(r.dataset.fdx))], ['.wo-ex', r => $('[data-wodel]', r).click()], ['#view-train .ex-card[data-card]', r => { const s = activeSession(); if (s) coDelEx(s, Number(r.dataset.card)); }]];
function sdClose() { const r = SD.row; SD.row = null; if (!r) return; r.style.transform = ''; const b = $('.sd-del', r), h = r.parentElement; setTimeout(() => { if (SD.row === r) return; if (b) b.remove(); r.classList.remove('sd'); if (h && !$('.sd', h)) h.classList.remove('sd-h'); }, 180); }
document.addEventListener('touchstart', e => {
  if (e.touches.length > 1 || !e.target.closest || e.target.closest('.sd-del')) return; SD.x = null; let hit = null; for (const [q, f] of SD_K) { const r = e.target.closest(q); if (r) { hit = [r, f]; break; } } if (!hit || (hit[0].classList.contains('ex-card') && !e.target.closest('.ex-head'))) return;
  SD.x = e.touches[0].clientX; SD.y = e.touches[0].clientY; SD.c = hit[0]; SD.f = hit[1]; SD.go = 0; SD.o = SD.row === hit[0] ? -SD_W : 0; SD.p = SD.o;
}, { passive: true });
document.addEventListener('touchmove', e => {
  if (SD.x == null) return; const dx = e.touches[0].clientX - SD.x, dy = e.touches[0].clientY - SD.y, r = SD.c;
  if (!SD.go) { if (Math.abs(dy) > 12 && Math.abs(dy) > Math.abs(dx)) { SD.x = null; return; } if (Math.abs(dx) < 12 || Math.abs(dx) < Math.abs(dy) * 1.5 || (dx > 0 && !SD.o)) return; SD.go = 1; if (SD.row && SD.row !== r) sdClose(); r.classList.add('sd'); r.parentElement.classList.add('sd-h');
    if (!$('.sd-del', r)) { const b = document.createElement('button'), f = SD.f; b.type = 'button'; b.className = 'sd-del'; b.innerHTML = ico('trash-2', 20) + '<span>Eliminar</span>'; b.onclick = v => { v.stopPropagation(); SD.row = null; r.style.transform = ''; b.remove(); r.classList.remove('sd'); vibrate(15); f(r); }; r.appendChild(b); } r.style.transition = 'none'; }
  SD.p = Math.max(-SD_W - 24, Math.min(0, SD.o + dx)); r.style.transform = `translateX(${SD.p}px)`;
}, { passive: true });
const sdEnd = () => { if (SD.x == null) return; SD.x = null; if (!SD.go) return; const r = SD.c; r.style.transition = ''; SD.t = Date.now(); SD.row = r; if (SD.p < -SD_W / 2) r.style.transform = `translateX(${-SD_W}px)`; else sdClose(); };
document.addEventListener('touchend', sdEnd, { passive: true }); document.addEventListener('touchcancel', sdEnd, { passive: true });
/* Con Eliminar a la vista, un toque en otro lado solo lo esconde. */
document.addEventListener('click', e => { if (SD.row && !SD.row.isConnected) SD.row = null; if (!SD.row || e.target.closest('.sd-del')) return; e.preventDefault(); e.stopPropagation(); if (Date.now() - SD.t > 350) sdClose(); }, true);

/* ---------- Conexión ---------- */
/** La secuencia de una rutina de la app, sin contar lo que pusiste en una fecha. */
const fdNext = nextDay;
nextDay = function (key, ahead) {
  const d = addDays(todayStr(), ahead || 0); if (key !== DB.profile.routine || (!fdHas(d) && key !== 'custom')) return fdNext.apply(this, arguments);
  if (key === 'custom') return wkDay(weekdayIdx(d), dayPlan(d)); const w = dayPlan(d); return w ? { id: 'dd', name: w.name, ex: w.ex, wid: w.id, hyrox: w.hyrox } : { id: 'dd', name: 'Descanso', rest: true, ex: [] };
};
window.addEventListener('load', () => {
  const fs = finishSession; finishSession = function () { const s = activeSession(), r = fs.apply(this, arguments); if (s && s.end) try { fdMoved(s); } catch (e) { console.error(e); } return r; };
  const o = DB.profile.dd; if (o) { const a = addDays(todayStr(), -120); Object.keys(o).forEach(d => { if (d < a) delete o[d]; }); }
  const ss = startSession; startSession = function (key, id) { if (id === 'dd') { const w = dayPlan(todayStr()); return w ? ss.call(this, 'custom', null, w.id) : undefined; } return ss.apply(this, arguments); };
  /* Tarjeta de tu rutina: cada día abre su fecha */
  const od = openRoutineDay; openRoutineDay = function (k) {
    const t = todayStr(); if (k === 'dd') return openDate(t); if (!fdCustom()) return od.apply(this, arguments); let d = addDays(weekKey(t), Number(k));
    if (d < t) { if (swDay(d).length) { CL.d = d; CL.m = clM(d); CL.all = 0; renderTrain(); return clSee(); } d = addDays(d, 7); } if (d === t && DB.sessions.some(s => s.date === t && s.end)) { CL.d = t; CL.m = clM(t); renderTrain(); return clSee(); } openDate(d);
  };
  if (currentTab === 'train') renderTrain();
});
