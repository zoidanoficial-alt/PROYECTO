'use strict';
/* =====================================================================
 *  51.1 · Corregir sin perder nada
 *  - Quitar series y ejercicios del entreno, con Deshacer.
 *  - Reabrir un entreno terminado: seguirlo el mismo día o corregir uno de otro día.
 *  Mientras está reabierto, s.reop guarda sus horas originales. Salir nunca lo borra.
 * ===================================================================== */
const coOld = s => !!s.reop && s.date !== todayStr();
/** Hora para una serie nueva. En un entreno de otro día sigue a la última de ese día: así no se vuelve "la más reciente". */
function sessNow(s) { return coOld(s) ? Math.max(s.reop.start, ...DB.lifts.filter(l => l.sid === s.id).map(l => l.t || 0)) + 1000 : Date.now(); }

/* ---------- Foto del entreno antes de tocarlo, para Deshacer ---------- */
function coSnap(s) {
  const L = DB.lifts.filter(l => l.sid === s.id);
  return { s: JSON.stringify(s), L: L.map(l => ({ ...l })), A: DB.achievements.filter(a => L.some(l => a.id.startsWith('pr-' + l.id))), draft: JSON.stringify(SESS_UI.draft || {}) };
}
function coBack(s, sn) {
  const now = DB.lifts.filter(l => l.sid === s.id);
  Object.keys(s).forEach(k => delete s[k]); Object.assign(s, JSON.parse(sn.s));
  DB.achievements = sn.A.concat(DB.achievements.filter(a => !now.some(l => a.id.startsWith('pr-' + l.id)) && !sn.A.some(b => b.id === a.id)));
  DB.lifts = DB.lifts.filter(l => l.sid !== s.id).concat(sn.L); SESS_UI.draft = JSON.parse(sn.draft); saveData();
}
/** Hace el cambio, redibuja y ofrece Deshacer mientras el entreno siga abierto. */
function coDo(s, msg, fn) {
  const sn = coSnap(s); fn(); saveData(); vibrate(25); keepScroll(() => renderSession(s));
  snack(msg, 'Deshacer', () => { if (activeSession() !== s) { toast('Ese entreno ya se cerró'); return; } coBack(s, sn); keepScroll(() => renderSession(s)); });
}
function coDropLift(s, id) { const l = DB.lifts.find(x => x.id === id); DB.lifts = DB.lifts.filter(x => x.id !== id); rgUndoPR(id); if (l && REST.repeat && REST.repeat.ex === l.ex) stopRest(); }

/* ---------- Quitar series ---------- */
/** Quita la serie p pendiente; sin p, la última. Si ya no hay pendientes, quita la última guardada. */
function coDelSet(s, i, p) {
  const e = sessionExercises(s)[i], done = rgSets(s, e[0]), left = Math.max(0, e[1] - done.length), set = n => { s.sets = s.sets || {}; s.sets[i] = n; };
  if (left && e[1] > 1) return coDo(s, 'Serie quitada', () => { const D = (SESS_UI.draft || {})[i]; if (D) D.splice(p != null ? p : left - 1, 1); SESS_UI.rirOpen = null; set(e[1] - 1); });
  if (done.length > 1) return coDelLift(s, i, done[done.length - 1].id);
  snack('Es la única serie de ' + e[0], 'Quitar ejercicio', () => { if (activeSession() === s) coDelEx(s, i); });
}
function coDelLift(s, i, id) {
  const e = sessionExercises(s)[i], l = DB.lifts.find(x => x.id === id), u = unitFor(e[0]);
  coDo(s, `Serie quitada: ${wFmt(l.w, u)} × ${l.r}`, () => { coDropLift(s, id); s.sets = s.sets || {}; s.sets[i] = Math.max(1, rgSets(s, e[0]).length, e[1] - 1); });
}
/* ---------- Quitar un ejercicio: solo de este entreno ---------- */
const CO_IDX = ['swaps', 'adapt', 'sets', 'ss', 'missions', 'missionOk', 'st', 'pain', 'skip', 'warm', 'tpx'];
/** La rutina del día, copiada en la sesión, para poder quitarle ejercicios sin tocar la rutina. */
function coOwn(s) {
  if (s.base || s.routine === 'libre') { s.base = s.base || []; return; }
  let d = null; try { d = getRoutine(s.routine).days.find(x => x.id === s.dayId); } catch (e) {}
  d = d || workoutById(s.dayId); s.base = d && d.ex ? d.ex.map(e => e.slice()) : [];
}
/** Saca un ejercicio de la sesión y recorre todo lo que va por posición. */
function coRmEx(s, i) {
  const n = sessionExercises(s).length; s.ord = sessOrder(s, n).filter(k => k !== i).map(k => k > i ? k - 1 : k);
  coOwn(s); if (i < s.base.length) s.base.splice(i, 1); else s.extra.splice(i - s.base.length, 1);
  const shift = o => { const r = {}; Object.keys(o).forEach(k => { const x = Number(k); if (x !== i) r[x > i ? x - 1 : x] = o[k]; }); return r; };
  CO_IDX.forEach(k => { if (s[k] && typeof s[k] === 'object') s[k] = shift(s[k]); });
  ['draft', 'rir', 'more', 'n'].forEach(k => { if (SESS_UI[k]) SESS_UI[k] = shift(SESS_UI[k]); });
}
function coDelEx(s, i) {
  const name = sessionExercises(s)[i][0];
  coDo(s, name + ' quitado de este entreno', () => {
    if (!sessionExercises(s).some((e, k) => k !== i && e[0] === name)) { rgSets(s, name).forEach(l => coDropLift(s, l.id)); if (s.wu) delete s.wu[name]; }
    coRmEx(s, i);
    SESS_UI.prog = {}; SESS_UI.tips = {}; SESS_UI.rirOpen = null; SESS_UI.open = sessNext(s, sessionExercises(s), Math.max(0, i - 1));
  });
}

/* ---------- Reabrir un entreno terminado ---------- */
let CO_SN = null;   // cómo estaba antes de reabrirlo
function coReopen(id) {
  const s = DB.sessions.find(x => x.id === id), a = activeSession(); if (!s || !s.end) return;
  if (a) { toast('Primero termina el entreno que tienes en curso: ' + a.dayName); return; }
  CO_SN = { id, sn: coSnap(s) }; s.pathBefore = pathState().doneN;
  s.reop = { start: s.start, end: s.end, at: Date.now() };
  s.start = Date.now() - (s.end - s.start); s.end = null; s.open = null; s.adjustDone = true; s.painAsked = true; s.extra = s.extra || []; coOwn(s);
  // Todo lo que anotaste aparece, aunque la rutina haya cambiado o el entreno venga de otra app.
  const L = DB.lifts.filter(l => l.sid === id), has = sessionExercises(s).map(e => e[0]);
  [...new Set(L.map(l => l.ex))].filter(x => !has.includes(x)).forEach(x => { s.extra.push(exDefaults(x)); s.sets = s.sets || {}; s.sets[s.base.length + s.extra.length - 1] = L.filter(l => l.ex === x).length; });
  DB.active = id; SESS_UI.sid = null; saveData(); keepScreenOn(true); closeModal(true); showTab('train'); render('train'); window.scrollTo(0, 0);
}
/** Cierra el entreno reabierto. La pausa entre terminarlo y reabrirlo no cuenta en la duración. */
function coClose(s) {
  const r = s.reop, L = DB.lifts.filter(l => l.sid === s.id), old = coOld(s), more = !old && L.some(l => l.t > r.at);
  if (!L.length) {
    if (!confirm('Quitaste todas las series. ¿Borrar este entreno de tu historial?')) return;
    DB.sessions = DB.sessions.filter(x => x.id !== s.id); closeSession(); renderTrain(); return;
  }
  s.start = r.start; s.end = more ? r.end + (Date.now() - r.at) : r.end; delete s.reop; delete s.open;
  day(s.date).trained = true; CO_SN = null;
  unlock.quiet = true; try { checkMilestones(s); } finally { unlock.quiet = false; }
  closeSession();
  if (more) { showTab('home'); openSessionSummary(s); } else { render('train'); window.scrollTo(0, 0); toast('✓ Cambios guardados'); }
}

window.addEventListener('load', () => {
  const f = finishSession; finishSession = function () { const s = activeSession(); return s && s.reop ? coClose(s) : f.apply(this, arguments); };
  const x = exitSession; exitSession = function () { const s = activeSession(); return s && s.reop ? coClose(s) : x.apply(this, arguments); };   // la flecha guarda: nunca borra un entreno terminado
  const rs = renderSession; renderSession = function (s) {
    const r = rs.apply(this, arguments), v = $('#view-train'); if (!s.reop || !v) return r;
    const h = $('.sess-head .grow .muted', v); if (h) h.textContent = coOld(s) ? 'Corrigiendo · ' + shortDate(s.date) : 'Reabierto · ' + Math.round((Date.now() - s.start) / 60000) + ' min';
    const b = $('#ss-back', v), rt = $('#ss-reset', v), c = $('#ss-cancel', v), fi = $('#ss-finish', v);
    if (b) { b.setAttribute('aria-label', 'Guardar y salir'); b.title = 'Guardar y salir'; } if (rt) rt.remove(); if (fi) fi.textContent = 'Guardar entreno';
    if (c) { if (CO_SN && CO_SN.id === s.id) { c.textContent = 'Dejarlo como estaba'; c.onclick = () => { const sn = CO_SN.sn; CO_SN = null; coBack(s, sn); closeSession(); render('train'); window.scrollTo(0, 0); toast('Quedó como estaba'); }; } else c.remove(); }
    return r;
  };
  // Al terminar: la salida para quien lo apretó sin querer.
  const sum = openSessionSummary; openSessionSummary = function (s) {
    const r = sum.apply(this, arguments), ok = $('#sum-ok');
    if (ok && s.end && s.date === todayStr()) { ok.insertAdjacentHTML('afterend', '<button class="ghost block" id="sum-re" style="margin-top:6px">¿Te faltó algo? Seguir o corregir</button>'); $('#sum-re').onclick = () => coReopen(s.id); }
    return r;
  };
  // Entrenar: el entreno de hoy, a un toque, dentro de la tarjeta de la semana.
  const tr = renderTrain; renderTrain = function () {
    const r = tr.apply(this, arguments);
    try {
      const sw = $('#view-train #sw'), T = DB.sessions.filter(s => s.end && s.date === todayStr() && DB.lifts.some(l => l.sid === s.id));
      if (sw && !activeSession() && !$('.co-row', sw)) T.slice(-2).forEach(s => {
        sw.insertAdjacentHTML('beforeend', `<button class="co-row" data-co="${s.id}">${ico('check', 16)}<span class="grow"><b>${esc(s.dayName)}</b> · ${DB.lifts.filter(l => l.sid === s.id).length} series</span><em>Ver o editar</em>${ico('chevron-right', 16)}</button>`);
        $(`[data-co="${s.id}"]`, sw).onclick = () => openSessionDetail(s.id);
      });
    } catch (e) { console.error(e); }
    return r;
  };
  if (currentTab === 'train') render('train');
});
