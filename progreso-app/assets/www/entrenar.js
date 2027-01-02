'use strict';
/* =====================================================================
 *  47.7 · Entrenar sin fricción (comentarios de testers)
 *  1) Cambiar de disciplina en un toque: sin el asistente ni el Coach IA.
 *  2) Selector de ejercicios grande: tarjetas con foto, filtros por músculo y equipo.
 *  3) Entreno rápido: eliges ejercicios y empiezas. Entreno nuevo: primero los ejercicios.
 * ===================================================================== */

/* ---------- 1) Disciplina en un toque ---------- */
const DQ_SPORT = { hyrox: 'hyrox', run: 'run', spartan: 'spartan', cardio: 'run' };
function dqSet(k) {
  const p = DB.profile, pl = planState() || {};
  p.plan = Object.assign(p.plan || {}, { disc: k, comp: pl.comp || 'ex', days: pl.days || 3, level: pl.level || 'intermedio', auto: false });
  p.trainMode = k === 'run' ? 'running' : 'fuerza';
  if (DQ_SPORT[k] && typeof SPORTS === 'object' && SPORTS[DQ_SPORT[k]]) p.sport = DQ_SPORT[k];
  else if (k === 'gym') p.sport = p.plan.goal === 'fuerza' ? 'fuerza' : 'fisico';
  else p.sport = undefined;
  planWz = null; saveData(); closeModal(true);
  toast('Ahora entrenas: ' + DISC[k].n);
  if (k === 'hyrox') { showTab('hyrox'); if (typeof hxOn === 'function' && !hxOn() && typeof openHxSetup === 'function') openHxSetup(() => { closeModal(); render('hyrox'); }); }
  else { showTab('train'); renderTrain(); }
  window.scrollTo(0, 0);
}
function dqCur() { const pl = planState(); return pl && pl.disc || 'gym'; }
function openDiscSwitch() {
  const cur = dqCur();
  openModal(`<div class="dq"><div class="row spread"><h3 style="margin:0">¿Qué entrenas hoy?</h3><button class="ghost" id="dq-x">Cerrar</button></div>
    <p class="small muted" style="margin:4px 0 12px">Cambia cuando quieras. Tu rutina, tus récords y tu historial se quedan igual.</p>
    <div class="dq-grid">${Object.keys(DISC).map(k => `<button class="dq-opt${k === cur ? ' on' : ''}" data-dq="${k}">${ico(DISC[k].ico, 24)}<b>${DISC[k].n}</b>${k === cur ? '<small>Ahora</small>' : ''}</button>`).join('')}</div>
    ${cur === 'gym' ? `<button class="ghost block" id="dq-ai" style="margin-top:10px">${ico('sparkles', 16, 'lead')}Rehacer mi rutina con el Coach IA</button>` : ''}</div>`, m => {
    $('#dq-x', m).onclick = () => closeModal();
    $$('[data-dq]', m).forEach(b => b.onclick = () => { if (b.dataset.dq === cur) { closeModal(); return; } dqSet(b.dataset.dq); });
    const ai = $('#dq-ai', m); if (ai) ai.onclick = () => {
      closeModal(true); const pl = planState();
      planWz = { step: 2, edit: true, disc: 'gym', comp: pl.comp || 'ex', goal: pl.goal || null, days: pl.days || 3, min: pl.min || 60, level: pl.level || 'intermedio', gym: DB.profile.gym && GYM_PRESETS[DB.profile.gym] ? DB.profile.gym : 'completo' };
      showTab('train'); renderTrain(); window.scrollTo(0, 0);
    };
  });
}
// "Cambiar" ya no abre el asistente de 4 pasos.
bindPlanHead = function (v) { const b = $('#pn-change', v); if (b) b.onclick = openDiscSwitch; };

/* En el Centro HYROX también se puede volver al gimnasio sin buscar en Perfil. */
function dqHxHead() {
  const v = $('#view-hyrox'); if (!v || $('#dq-hx', v) || dqCur() !== 'hyrox') return;
  v.insertAdjacentHTML('afterbegin', `<div class="pn-head" id="dq-hx">${ico('timer', 22)}<span><b>HYROX</b><small>Tu disciplina ahora</small></span><button class="ghost" id="dq-hx-b">Cambiar</button></div>`);
  $('#dq-hx-b', v).onclick = openDiscSwitch;
}

/* ---------- 2) Selector grande ---------- */
let PK2E = 'all';
const P2_EQ_ORDER = ['maq', 'polea', 'manc', 'barra', 'smith', 'corporal', 'fija'];
function p2Card(n, on, browse) {
  const x = EX[n], iss = typeof exIssues === 'function' ? exIssues(n) : [];
  return `<div class="p2c${on ? ' on' : ''}${iss.length ? ' dim' : ''}">
    <button class="p2c-main" data-p2="${esc(n)}" aria-pressed="${on}"><span class="p2c-pic">${exIcon(n, 160)}</span>
      <b>${esc(n)}</b>${EX_AKA[n] ? `<em>${esc(EX_AKA[n][0])}</em>` : ''}<small>${esc(GROUPS[x.g] || x.g)} · ${esc(EQUIP[x.e] || '')}</small>
      ${browse ? '' : `<span class="p2c-check" aria-hidden="true">${on ? '✓' : '＋'}</span>`}</button>
    <button class="p2c-info" data-p2i="${esc(n)}" aria-label="Ver cómo se hace ${esc(n)}">${ico('info', 18)}</button></div>`;
}
function openExercisePicker2(opts) {
  opts = opts || {};
  const done1 = names => { lvClear(); opts.onDone(names); };
  const quit = () => {   // cerrar sin añadir: lo elegido se puede recuperar
    const n = sel.slice(); if (!opts.onCancel) return closeModal(); lvClear(); opts.onCancel();
    if (n.length) snack(`No añadiste ${n.length === 1 ? 'el ejercicio que elegiste' : 'los ' + n.length + ' que elegiste'}`, 'Añadir', () => { if (LV.cur && LV.cur.sync) LV.cur.sync(); done1(n); }, 8000);
  };
  const sel = opts.pre || (opts.pre = []), browse = !!opts.browse;   // 51.0: la selección sobrevive a la foto del aparato y a la ficha
  const draw = (m, q) => {
    const ql = (q || '').toLowerCase().trim();
    const list = Object.keys(EX).filter(n => (PK2.g === 'all' || EX[n].g === PK2.g || (PK2.g === 'pecholibre' && typeof EX_META === 'object' && EX_META[n]))
        && (PK2E === 'all' || EX[n].e === PK2E) && (!PK2.mine || hasEquip(n))
        && (!ql || exHit(n, ql) || n.toLowerCase().includes(ql) || (EQUIP[EX[n].e] || '').toLowerCase().includes(ql) || /^(cable|poleas?)$/.test(ql) && EX[n].e === 'polea' || (typeof EX_META === 'object' && EX_META[n] && EX_META[n].en.toLowerCase().includes(ql))))
      .sort((a, b) => (okForMe(b) - okForMe(a)) || (!!EX_PHOTO[b] - !!EX_PHOTO[a]));
    $('#p2-n', m).textContent = list.length + ' ejercicio' + (list.length === 1 ? '' : 's');
    $('#p2-list', m).innerHTML = list.length ? list.map(n => p2Card(n, sel.includes(n), browse)).join('')
      : `<div class="empty" style="grid-column:1/-1">Sin resultados.${PK2.mine ? ' Prueba quitando "Mi equipo".' : ''}</div>`;
    $$('[data-p2]', m).forEach(b => b.onclick = () => {
      const n = b.dataset.p2;
      if (browse) { openExerciseInfo(n); return; }
      if (!opts.multi) { done1([n]); return; }
      const i = sel.indexOf(n); if (i >= 0) sel.splice(i, 1); else sel.push(n);
      const on = sel.includes(n), card = b.closest('.p2c');
      card.classList.toggle('on', on); b.setAttribute('aria-pressed', on); const c = $('.p2c-check', card); if (c) c.textContent = on ? '✓' : '＋';
      upd(m);
    });
    $$('[data-p2i]', m).forEach(b => b.onclick = () => { opts.y = m.scrollTop; techniqueSheet(b.dataset.p2i, () => openExercisePicker2(opts)); });
    upd(m);
  };
  const upd = m => { const d = $('#p2-done', m); if (d) { d.textContent = sel.length ? `Añadir ${sel.length} ejercicio${sel.length > 1 ? 's' : ''}` : 'Toca los ejercicios que quieras'; d.disabled = !sel.length; } };
  const chips = [['all', 'Todos']].concat(Object.keys(GROUPS).filter(g => Object.values(EX).some(x => x.g === g)).map(g => [g, GROUPS[g]])).concat(typeof EX_META === 'object' ? [['pecholibre', 'Pecho peso libre']] : []);
  const eqs = [['all', 'Todo el equipo']].concat(P2_EQ_ORDER.filter(e => EQUIP[e] && Object.values(EX).some(x => x.e === e)).map(e => [e, EQUIP[e]]));
  openModal(`<div class="p2 p2g">
    <div class="row spread"><h3 style="margin:0">${esc(opts.title || (browse ? 'Ejercicios y máquinas' : 'Elige ejercicios'))}</h3><button class="ghost" id="p2-x">Cerrar</button></div>
    <input id="p2-q" placeholder="Buscar: press, remo, polea…" autocomplete="off">
    <div class="p2-lbl">Músculo</div>
    <div class="p2-chips">${chips.map(([k, t]) => `<button class="chip-btn ${PK2.g === k ? 'on' : ''}" data-p2g="${k}">${esc(t)}</button>`).join('')}</div>
    <div class="p2-lbl">Equipo</div>
    <div class="p2-chips">${eqs.map(([k, t]) => `<button class="chip-btn ${PK2E === k ? 'on' : ''}" data-p2e="${k}">${esc(t)}</button>`).join('')}<button class="chip-btn ${PK2.mine ? 'on' : ''}" id="p2-mine">Solo lo que hay en mi gym</button></div>
    <div class="small muted" id="p2-n"></div>
    <div id="p2-list" class="p2-grid"></div>
    ${opts.multi ? '<div class="p2-foot"><button class="block" id="p2-done" disabled>Toca los ejercicios que quieras</button></div>' : ''}
    <button class="ghost block" id="p2-new">＋ Crear un ejercicio que no está</button></div>`, m => {
    if (!browse) LV.cur = { again: () => openExercisePicker2(opts), dirty: () => sel.length > 0, txt: 'Tus ejercicios elegidos siguen aquí', back: quit };
    $('#p2-x', m).onclick = quit;
    $('#p2-q', m).value = opts.q || ''; $('#p2-q', m).oninput = e => { opts.q = e.target.value; draw(m, e.target.value); };
    $$('[data-p2g]', m).forEach(b => b.onclick = () => { PK2.g = b.dataset.p2g; $$('[data-p2g]', m).forEach(x => x.classList.toggle('on', x === b)); draw(m, $('#p2-q', m).value); });
    $$('[data-p2e]', m).forEach(b => b.onclick = () => { PK2E = b.dataset.p2e; $$('[data-p2e]', m).forEach(x => x.classList.toggle('on', x === b)); draw(m, $('#p2-q', m).value); });
    $('#p2-mine', m).onclick = e => { PK2.mine = !PK2.mine; e.currentTarget.classList.toggle('on', PK2.mine); draw(m, $('#p2-q', m).value); };
    const done = $('#p2-done', m); if (done) done.onclick = () => done1(sel.slice());
    $('#p2-new', m).onclick = () => openCustomExercise(n => { if (browse) return openExerciseInfo(n); if (!opts.multi) return done1([n]); sel.push(n); opts.q = ''; openExercisePicker2(opts); }, $('#p2-q', m).value, () => openExercisePicker2(opts));
    draw(m, opts.q || ''); if (opts.y) { m.scrollTop = opts.y; opts.y = 0; }
  });
}
// La biblioteca ("Ejercicios") y los cambios de un solo ejercicio usan el mismo selector grande.
const _openExercisePicker = openExercisePicker;
openExercisePicker = function (onPick) {
  if (!onPick) return openExercisePicker2({ browse: true });
  return openExercisePicker2({ multi: false, title: 'Elige un ejercicio', onDone: names => onPick(names[0]) });
};

/* ---------- 3) Entreno rápido y entreno nuevo ---------- */
function exAutoName(ex) {
  const g = [];
  ex.forEach(e => { const x = EX[e[0]]; const n = x && GROUPS[x.g]; if (n && !g.includes(n)) g.push(n); });
  return g.length ? g.slice(0, 2).join(' y ') + (g.length > 2 ? ' y más' : '') : 'Mi entreno';
}
function quickStart() {
  openExercisePicker2({ multi: true, title: 'Entreno rápido: ¿qué vas a hacer?', onDone: names => {
    closeModal(true);
    startSession('libre');
    const s = activeSession(); if (!s) return;
    s.extra = names.map(n => exDefaults(n)); s.dayName = exAutoName(s.extra);
    s.adjustDone = true; s.painAsked = true;
    saveData(); render('train'); window.scrollTo(0, 0);
    toast('¡A darle! ' + names.length + ' ejercicio' + (names.length > 1 ? 's' : ''));
  } });
}
// "Libre" sin preguntas previas: el chequeo y las molestias siguen disponibles en sesiones de tu rutina.
const _startSession = startSession;
startSession = function (rk) {
  const r = _startSession.apply(this, arguments);
  if (rk === 'libre') { const s = activeSession(); if (s && !s.base) { s.adjustDone = true; s.painAsked = true; saveData(); } }
  return r;
};
// Entreno nuevo: primero eliges los ejercicios; el nombre y los días son opcionales.
const _openWorkoutEditor = openWorkoutEditor;
openWorkoutEditor = function (id, draft) {
  if (id || draft) return _openWorkoutEditor.apply(this, arguments);
  if (typeof MR_NEXT !== 'undefined' && MR_NEXT) { WO_BACK = MR_NEXT; MR_NEXT = null; }
  const kept = lvKept(null); if (kept) return _openWorkoutEditor(null, kept);
  const d = { id: uid(), isNew: true, name: '', ex: [], days: WEEKDAYS.map(() => false) }; lvBase(d);
  openExercisePicker2({ multi: true, title: 'Nuevo entreno: elige tus ejercicios',
    onCancel: () => _openWorkoutEditor(null, d),
    onDone: names => { d.ex = names.map(n => exDefaults(n)); d.name = exAutoName(d.ex); _openWorkoutEditor(null, d); } });
};

function qsCard() {
  return `<button class="qs-card" id="qs-go">${ico('zap', 24)}<span class="grow"><b>Entreno rápido</b><small>Elige tus ejercicios y empieza. Sin preguntas.</small></span>${ico('chevron-right', 18)}</button>`;
}
window.addEventListener('load', () => {
  const rt = renderTrain;
  renderTrain = function () {
    const r = rt.apply(this, arguments);
    try {
      const v = $('#view-train');
      if (v && !activeSession() && !$('#qs-go', v) && !$('.pn-wz', v) && dqCur() === 'gym') {
        const head = $('.pn-head', v);
        if (head) head.insertAdjacentHTML('afterend', qsCard()); else v.insertAdjacentHTML('afterbegin', qsCard());
        $('#qs-go', v).onclick = quickStart;
      }
      const lib = $('#tr-lib'); if (lib) lib.onclick = () => openExercisePicker();
    } catch (e) { console.error(e); }
    return r;
  };
  if (typeof renderHyroxTab === 'function') {
    const rh = renderHyroxTab;
    renderHyroxTab = function (root) { const r = rh.apply(this, arguments); try { if (!root || root.id === 'view-hyrox') dqHxHead(); } catch (e) { console.error(e); } return r; };
  }
  if (currentTab === 'train') renderTrain();
  if (currentTab === 'hyrox') dqHxHead();
});
