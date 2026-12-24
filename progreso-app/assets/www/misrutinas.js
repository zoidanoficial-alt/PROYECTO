'use strict';
/* =====================================================================
 *  46.9 · Mis rutinas, a tu antojo
 *  Lo que pidieron los testers: armar, cambiar y borrar sin rehacer todo.
 *  · Una sola pantalla: tu semana, tus entrenos y tus rutinas guardadas.
 *  · Todo se guarda al instante; borrar nunca pregunta: sale "Deshacer".
 *  · Puedes guardar varias semanas (rutinas) y cambiar entre ellas sin perder nada.
 *  · Si el asistente o una rutina de la app reemplaza tu semana, la anterior se guarda sola.
 *  Datos: DB.workouts y DB.plan (como siempre) + DB.profile.myRoutines [{id, name, plan[7], t}]
 *  y DB.profile.customName. Van dentro de profile para que el respaldo los incluya.
 * ===================================================================== */
if (typeof ICONS_L === 'object') {
  if (!ICONS_L.copy) ICONS_L.copy = '<rect width="14" height="14" x="8" y="8" rx="2" ry="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/>';
  if (!ICONS_L['trash-2']) ICONS_L['trash-2'] = '<path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/><line x1="10" x2="10" y1="11" y2="17"/><line x1="14" x2="14" y1="11" y2="17"/>';
  if (!ICONS_L.camera) ICONS_L.camera = '<path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z"/><circle cx="12" cy="13" r="3"/>';
}
const mrList = () => (DB.profile.myRoutines = DB.profile.myRoutines || []);
const mrName = () => DB.profile.customName || 'Mi rutina';
const mrDays = plan => WEEKDAYS.filter((_, k) => plan[k] && workoutById(plan[k])).map(n => n.slice(0, 3));
const mrSame = (a, b) => a.length === b.length && a.every((x, i) => (x || null) === (b[i] || null));
let MR_NEXT = null, WO_BACK = null;

/** Foto del estado para "Deshacer". */
function mrSnap() {
  const p = DB.profile;
  return JSON.stringify({ w: DB.workouts, plan: DB.plan, r: p.routine, my: p.myRoutines || [], cn: p.customName || null, td: p.trainDays, wt: p.weeklyTarget, cur: p.myCur || null });
}
function mrRestore(s) {
  const o = JSON.parse(s), p = DB.profile;
  DB.workouts = o.w; DB.plan = o.plan; p.routine = o.r; p.myRoutines = o.my; p.customName = o.cn || undefined; p.trainDays = o.td; p.weeklyTarget = o.wt; p.myCur = o.cur || undefined;
  saveData();
}
const mrCur = () => DB.profile.routine === 'custom' && DB.profile.myCur ? mrList().find(r => r.id === DB.profile.myCur) || null : null;
function mrSyncDays() {
  const c = mrCur(); if (c) c.plan = DB.plan.slice();
  DB.profile.trainDays = DB.plan.map((x, j) => x ? j : null).filter(x => x != null);
  DB.profile.weeklyTarget = Math.max(1, DB.profile.trainDays.length);
}
function mrRefresh() { if (currentTab === 'train') keepScroll(renderTrain); }
/** Cambio con aviso "Deshacer". */
function mrDo(msg, fn, reopen) {
  const s = mrSnap();
  fn(); saveData(); mrRefresh();
  if (reopen) reopen();
  snack(msg, 'Deshacer', () => { mrRestore(s); mrRefresh(); if (reopen && $('#modal-bg').classList.contains('open')) reopen(); toast('Listo, como estaba'); });
}
/** Antes de reemplazar tu semana: si no está guardada, se guarda sola. */
function mrKeepPrev(label) {
  const c = mrCur(); if (c) c.plan = DB.plan.slice();
  DB.profile.myCur = undefined;
  if (c || DB.profile.routine !== 'custom' || !DB.plan.some(x => workoutById(x))) return;
  const L = mrList();
  if (L.some(r => mrSame(r.plan, DB.plan))) return;
  L.unshift({ id: uid(), name: (label || mrName()) + ' · ' + shortDate(todayStr()), plan: DB.plan.slice(), t: Date.now() });
}

/* ---------- Pantalla principal ---------- */
function openMyRoutines() {
  let saving = false;
  const draw = m => {
    const custom = DB.profile.routine === 'custom', mine = DB.workouts.filter(x => !x.fam && !x.hyrox), L = mrList();
    const used = id => WEEKDAYS.filter((_, k) => DB.plan[k] === id).map(n => n.slice(0, 3));
    const usedSaved = id => L.some(r => r.plan.includes(id));
    const unused = mine.filter(w => !DB.plan.includes(w.id) && !usedSaved(w.id));
    const week = WEEKDAYS.map((n, k) => {
      const w = workoutById(DB.plan[k]);
      return `<div class="mr-day ${w ? 'work' : 'rest'}"><b>${n.slice(0, 3)}</b>
        <select data-mrp="${k}" aria-label="Entreno del ${n}"><option value="">😴 Descanso</option>
          ${mine.map(x => `<option value="${x.id}" ${w && w.id === x.id ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}
          <option value="__new">＋ Entreno nuevo…</option>
          ${typeof famousDayOptions === 'function' ? famousDayOptions(DB.plan[k]) : ''}
          ${typeof assignHyroxDay === 'function' ? `<optgroup label="Centro HYROX"><option value="__hyrox" ${w && w.hyrox ? 'selected' : ''}>Centro HYROX · la sesión del día</option></optgroup>` : ''}</select>
        ${w && !w.hyrox ? `<button class="icon-btn" data-mre="${w.id}" aria-label="Editar ${esc(w.name)}">${ico('pencil', 17)}</button>` : '<span class="icon-btn-sp"></span>'}
        ${w ? `<button class="icon-btn" data-mrx="${k}" aria-label="Quitar el entreno del ${n}">✕</button>` : '<span class="icon-btn-sp"></span>'}</div>`;
    }).join('');
    m.innerHTML = `<div class="mr">
      <h3 style="margin:0">Mis rutinas</h3>
      <p class="small muted" style="margin:4px 0 10px">Cambia lo que quieras: se guarda solo. Si borras algo por error, toca <b>Deshacer</b>.</p>
      ${custom ? `<div class="mr-sec"><div class="mr-h">Tu semana</div>
          <label class="mr-name">Nombre<input id="mr-name" value="${esc(mrName())}" maxlength="40"></label>
          ${week}
          <div class="mr-acts"><button class="secondary" id="mr-save">${ico('download', 16, 'lead')}Guardar esta semana</button><button class="secondary" id="mr-clear">Vaciar semana</button></div>
          ${saving ? `<div class="mr-saving"><input id="mr-sname" placeholder="Nombre: Volumen, Verano, 4 días…" maxlength="40" value="${esc(mrName())}"><button id="mr-sok">Guardar</button></div>` : ''}</div>`
      : `<div class="mr-sec mr-app"><div class="mr-h">Ahora usas</div><b>${esc(routineMeta(DB.profile.routine).r.name)}</b>
          <p class="small muted" style="margin:4px 0 8px">Es una rutina de la app. Hazla tuya para cambiar días, ejercicios y series.</p>
          <button class="block" id="mr-own">${ico('pencil', 17, 'lead')}Hacerla mía y editarla</button></div>`}
      <div class="mr-sec"><div class="mr-h">Mis entrenos <span>${mine.length}</span></div>
        ${mine.length ? mine.map(w => { const u = used(w.id); return `<div class="mr-w"><button class="mr-wmain" data-mre="${w.id}">${exIcon((w.ex[0] || [''])[0], 40)}<span class="grow"><b>${esc(w.name)}</b><small>${w.ex.length} ejercicio${w.ex.length === 1 ? '' : 's'} · ${u.length ? u.join(', ') : 'sin día'}</small></span></button>
            <button class="icon-btn" data-mrd="${w.id}" aria-label="Duplicar ${esc(w.name)}">${ico('copy', 17)}</button>
            <button class="icon-btn mr-del" data-mrdel="${w.id}" aria-label="Borrar ${esc(w.name)}">${ico('trash-2', 17)}</button></div>`; }).join('')
          : '<p class="small muted">Aún no tienes entrenos propios.</p>'}
        <div class="mr-acts"><button class="secondary" id="mr-new">＋ Nuevo entreno</button>${unused.length ? `<button class="secondary" id="mr-clean">Borrar ${unused.length} sin usar</button>` : ''}</div></div>
      <div class="mr-sec"><div class="mr-h">Rutinas guardadas <span>${L.length}</span></div>
        ${L.length ? L.map(r => { const on = custom && (DB.profile.myCur ? r.id === DB.profile.myCur : mrSame(r.plan, DB.plan)), d = mrDays(r.plan); return `<div class="mr-r ${on ? 'on' : ''}"><span class="grow"><b>${esc(r.name)}</b><small>${d.length ? d.length + ' días · ' + d.join(' ') : 'sin entrenos'}${on ? ' · en uso' : ''}</small></span>
            ${on ? '' : `<button class="secondary" data-mru="${r.id}">Usar</button>`}
            <button class="icon-btn" data-mrr="${r.id}" aria-label="Renombrar ${esc(r.name)}">${ico('pencil', 16)}</button>
            <button class="icon-btn mr-del" data-mrrdel="${r.id}" aria-label="Borrar ${esc(r.name)}">${ico('trash-2', 16)}</button></div>`; }).join('')
          : '<p class="small muted">Guarda tu semana para tener varias rutinas (por ejemplo, una de volumen y otra de 3 días) y cambiar cuando quieras.</p>'}</div>
      <div class="mr-sec"><div class="mr-h">Crear otra</div>
        <div class="mr-acts"><button class="secondary" id="mr-wz">${ico('sparkles', 16, 'lead')}En 3 pasos</button><button class="secondary" id="mr-gal">Copiar una de la app</button></div>
        <p class="small muted" style="margin:6px 0 0">Tu semana actual se guarda sola en "Rutinas guardadas" antes de cambiarla.</p></div>
      <button class="block" id="mr-ok" style="margin-top:12px">Listo</button></div>`;
    const re = () => { const y = m.scrollTop; draw(m); m.scrollTop = y; };
    $('#mr-ok', m).onclick = () => { closeModal(); mrRefresh(); };
    const nm = $('#mr-name', m); if (nm) nm.onchange = () => { DB.profile.customName = nm.value.trim() || undefined; const c = mrCur(); if (c && DB.profile.customName) c.name = DB.profile.customName; saveData(); mrRefresh(); toast('✓ Nombre guardado'); };
    $$('[data-mrp]', m).forEach(s => s.onchange = () => {
      const k = Number(s.dataset.mrp);
      if (s.value === '__new') { MR_NEXT = openMyRoutines; openWorkoutEditor(null, { id: uid(), isNew: true, name: '', ex: [], days: WEEKDAYS.map((_, j) => j === k) }); return; }
      if (s.value.startsWith('fam|')) { assignFamousDay(k, s.value.slice(4)); mrSyncDays(); saveData(); mrRefresh(); re(); return; }
      if (s.value === '__hyrox') { assignHyroxDay(k); mrSyncDays(); saveData(); mrRefresh(); re(); if (!hxOn()) openHxSetup(() => { closeModal(); render(currentTab); }); return; }
      DB.plan[k] = s.value || null; mrSyncDays(); saveData(); mrRefresh(); re();
    });
    $$('[data-mrx]', m).forEach(b => b.onclick = () => { const k = Number(b.dataset.mrx); mrDo(WEEKDAYS[k] + ': descanso', () => { DB.plan[k] = null; mrSyncDays(); }, re); });
    $$('[data-mre]', m).forEach(b => b.onclick = () => { MR_NEXT = openMyRoutines; openWorkoutEditor(b.dataset.mre); });
    $$('[data-mrd]', m).forEach(b => b.onclick = () => {
      const w = workoutById(b.dataset.mrd); if (!w) return;
      const c = { id: uid(), name: (w.name + ' (copia)').slice(0, 40), ex: w.ex.map(e => e.slice()) };
      DB.workouts.push(c); saveData(); re(); toast('✓ Copia creada: edítala sin tocar la original');
    });
    $$('[data-mrdel]', m).forEach(b => b.onclick = () => {
      const id = b.dataset.mrdel, w = workoutById(id); if (!w) return;
      mrDo('Borraste "' + w.name + '"', () => {
        DB.workouts = DB.workouts.filter(x => x.id !== id);
        DB.plan = DB.plan.map(x => x === id ? null : x); mrSyncDays();
        mrList().forEach(r => { r.plan = r.plan.map(x => x === id ? null : x); });
      }, re);
    });
    const cl = $('#mr-clean', m); if (cl) cl.onclick = () => { const ids = unused.map(w => w.id); mrDo(`Borraste ${ids.length} entreno${ids.length > 1 ? 's' : ''} sin usar`, () => { DB.workouts = DB.workouts.filter(x => !ids.includes(x.id)); }, re); };
    $('#mr-new', m).onclick = () => { MR_NEXT = openMyRoutines; openWorkoutEditor(null); };
    const sv = $('#mr-save', m); if (sv) sv.onclick = () => { saving = !saving; re(); const i = $('#mr-sname', m); if (i) { i.focus(); i.select(); } };
    const sok = $('#mr-sok', m); if (sok) sok.onclick = () => {
      const n = $('#mr-sname', m).value.trim() || mrName(), hit = mrCur() || mrList().find(r => mrSame(r.plan, DB.plan));
      let r = hit; if (hit) { hit.name = n; hit.plan = DB.plan.slice(); } else { r = { id: uid(), name: n, plan: DB.plan.slice(), t: Date.now() }; mrList().unshift(r); }
      DB.profile.customName = n; DB.profile.myCur = r.id; saving = false; saveData(); mrRefresh(); re(); toast('✓ Guardada en tus rutinas');
    };
    const cr = $('#mr-clear', m); if (cr) cr.onclick = () => mrDo('Semana vacía', () => { mrKeepPrev(); DB.plan = Array(7).fill(null); mrSyncDays(); }, re);
    const own = $('#mr-own', m); if (own) own.onclick = () => { personalizeRoutine(DB.profile.routine); openMyRoutines(); };
    $$('[data-mru]', m).forEach(b => b.onclick = () => {
      const r = mrList().find(x => x.id === b.dataset.mru); if (!r) return;
      mrDo('Ahora usas "' + r.name + '"', () => { mrKeepPrev(); DB.plan = r.plan.map(x => workoutById(x) ? x : null); DB.profile.routine = 'custom'; DB.profile.customName = r.name; DB.profile.myCur = r.id; mrSyncDays(); }, re);
    });
    $$('[data-mrr]', m).forEach(b => b.onclick = () => {
      const r = mrList().find(x => x.id === b.dataset.mrr); if (!r) return;
      const row = b.closest('.mr-r');
      row.innerHTML = `<input class="grow" id="mr-rn" value="${esc(r.name)}" maxlength="40"><button id="mr-rok">Guardar</button>`;
      const i = $('#mr-rn', row); i.focus(); i.select();
      const ok = () => { r.name = i.value.trim() || r.name; if (mrCur() === r) DB.profile.customName = r.name; saveData(); mrRefresh(); re(); };
      $('#mr-rok', row).onclick = ok; i.onkeydown = e => { if (e.key === 'Enter') ok(); };
    });
    $$('[data-mrrdel]', m).forEach(b => b.onclick = () => {
      const r = mrList().find(x => x.id === b.dataset.mrrdel); if (!r) return;
      mrDo('Borraste la rutina "' + r.name + '"', () => { if (DB.profile.myCur === r.id) DB.profile.myCur = undefined; DB.profile.myRoutines = mrList().filter(x => x.id !== r.id); }, re);
    });
    $('#mr-wz', m).onclick = () => openRoutineWizard();
    $('#mr-gal', m).onclick = () => openRoutineGallery();
  };
  openModal('', draw);
}

/** Fila de la galería "Elige tu rutina". */
function mrGalleryRow() {
  const n = mrList().length, w = DB.workouts.filter(x => !x.fam && !x.hyrox).length;
  return `<button class="rg-card rg-make" id="rg-mine"><span class="rg-ico">📂</span><span class="grow"><b>Mis rutinas</b><small>${n ? n + ' guardada' + (n > 1 ? 's' : '') + ' · ' : ''}${w} entreno${w === 1 ? '' : 's'} tuyos · cambia, copia o borra</small></span><span aria-hidden="true">›</span></button>`;
}

/* ---------- 47.0 · Tu rutina viene armada y es tuya desde el día uno ----------
   Los testers no veían que podían construir su rutina: la app les daba una "de la app" y un botón
   "Crear" de la IA. Ahora la recomendada se copia a TU semana (lunes a domingo, editable) y la IA y las
   rutinas listas quedan como opciones. Solo una vez, y solo si aún no entrenaste con la de la app. */
function mrAutoAdopt() {
  const p = DB.profile, k = p.routine;
  if (!p.onboarded || p.mrAdopted || k === 'custom' || !ROUTINES[k] || DB.active || DB.sessions.some(x => x.end)) return false;
  p.mrAdopted = true;
  if (typeof routineToWeek !== 'function') return false;
  routineToWeek(k); p.customName = ROUTINES[k].name; p.mrFrom = k;
  saveData(); return true;
}
/** Tarjeta "Tu rutina" para tu semana: editar es lo principal; IA y rutinas listas, opciones. */
function mrCard() {
  const p = DB.profile, today = weekdayIdx(todayStr()), n = DB.plan.filter(x => workoutById(x)).length;
  const days = WEEKDAYS.map((name, k) => { const w = workoutById(DB.plan[k]); return `<button class="rd-chip ${w ? 'work' : 'rest'} ${k === today ? 'today' : ''}" data-rday="${k}"><b>${name.slice(0, 3)}</b><small>${w ? esc(w.name) : 'Descanso'}</small></button>`; }).join('');
  return `<div class="card keep routine-card mr-card">
    <div class="rc-head"><span class="rc-ico">${ico('pencil', 22)}</span><div class="grow"><div class="small muted">Tu rutina · hecha a tu medida</div><b class="rc-name">${esc(mrName())}</b>
      <div class="small muted">${n} día${n === 1 ? '' : 's'} de entreno · toca un día para ver o cambiar sus ejercicios</div></div></div>
    <div class="rd-strip" role="list">${days}</div>
    ${p.planWhy && p.planWhy.length ? `<details class="rc-why"><summary>${ico('lightbulb', 16)} Por qué esta rutina</summary><ul>${p.planWhy.map(t => `<li>${esc(t)}</li>`).join('')}</ul><button class="secondary block" id="rc-tune">Ajustar</button></details>` : ''}
    <button class="block" id="rc-edit">${ico('pencil', 18, 'lead')}Editar mi semana</button>
    <p class="small muted mr-free">Tú decides: días, ejercicios, series, reps y descansos. Cambia lo que quieras cuando quieras.</p>
    <div class="rc-actions mr-alt"><button class="secondary" id="rc-ai">${ico('sparkles', 16, 'lead')}Que la IA la arme</button><button class="secondary" id="rc-change">Rutinas listas</button></div>
  </div>`;
}
function mrBindCard(v) {
  const e = $('#rc-edit', v); if (!e) return;
  e.onclick = () => openMyRoutines();
  const c = $('#rc-change', v); if (c) c.onclick = openRoutineGallery;
  const tu = $('#rc-tune', v); if (tu && typeof openPlanTune === 'function') tu.onclick = openPlanTune;
  const ai = $('#rc-ai', v); if (ai) ai.onclick = () => {
    const go = $('#pn-ai-go'); if (go) { go.click(); return; }
    const re = $('#pn-ai-re'); if (re) { re.click(); return; }
    toast('El coach IA está en Entrenar → Gimnasio');
  };
  $$('[data-rday]', v).forEach(b => b.onclick = () => openRoutineDay(b.dataset.rday));
}

window.addEventListener('load', () => {
  /* Tarjeta de rutina: si es tuya, la nueva; si es de la app, la de siempre (con "Personalizar"). */
  if (typeof routineCard === 'function') {
    const _rc = routineCard, _bc = bindRoutineCard;
    routineCard = function () { return DB.profile.routine === 'custom' ? mrCard() : _rc(); };
    bindRoutineCard = function (v) { return DB.profile.routine === 'custom' ? mrBindCard(v) : _bc(v); };
  }
  if (typeof renderTrain === 'function') {
    const _rt = renderTrain;
    renderTrain = function () {
      mrAutoAdopt();
      const out = _rt.apply(this, arguments), v = $('#view-train');
      if (v && DB.profile.routine === 'custom') {
        const rc = $('.mr-card', v), pc = $('.plan-card', v);
        if (rc && pc && pc.nextElementSibling !== rc) pc.after(rc);
        const go = $('#pn-ai-go', v); if (go) go.closest('.pn-ai-card').hidden = true;   // la IA vive como opción dentro de la tarjeta
      }
      return out;
    };
  }
  /* Hacer tuya una rutina de la app o usar otra: la semana anterior queda guardada. */
  if (typeof personalizeRoutine === 'function') {
    const _pr = personalizeRoutine;
    personalizeRoutine = function (key) { mrKeepPrev(); DB.profile.customName = ROUTINES[key] ? ROUTINES[key].name : undefined; return _pr(key); };
  }
  if (typeof useRoutine === 'function') {
    const _ur = useRoutine;
    useRoutine = function (key) { if (key !== 'custom') mrKeepPrev(); return _ur(key); };
  }
  /* El lápiz de "Mi rutina" y el editor de la semana abren el gestor. */
  if (typeof openWeekEditor === 'function') openWeekEditor = function (k) {
    if (typeof k === 'number') { openWorkoutEditor(null, { id: uid(), isNew: true, name: '', ex: [], days: WEEKDAYS.map((_, j) => j === k) }); return; }
    openMyRoutines();
  };
});
