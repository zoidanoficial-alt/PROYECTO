'use strict';
/* =====================================================================
 *  64.0 · ¿QUÉ HAGO EL JUEVES?
 *  Tocas un día de tu semana y eliges en grande: libre (tú pones los ejercicios) o entrenar como CBUM, Tom Holland,
 *  Aaron Taylor-Johnson o Arnold. Antes estaba escondido en un menú desplegable.
 *  - La primera vez pregunta dónde entrenas: Planet Fitness u otro gimnasio. Se cambia ahí mismo.
 *  - Los ejercicios se guardan YA adaptados a ese gimnasio, para que los veas igual en la semana, el editor y la sesión.
 *    Si cambias de gimnasio o marcas máquinas, se vuelven a adaptar solos, salvo los entrenos que tú editaste.
 *  Datos en el entreno: fam (origen), fad (copia de lo adaptado: si ex cambió, lo editaste tú), org (nombres originales).
 * ===================================================================== */
/* La versión natural de CBum también se puede poner por día. */
{ const g = FAM_GROUPS.find(x => x.who === 'cbum'), f = g.items; g.items = () => CN_DAYS.map((d, i) => ({ v: 'cbn:' + i, n: 'Natural · ' + d.n, ex: cnEx(i, 'vol'), nat: 1 })).concat(f()); }
const DP_WHO = {
  cbum: { n: 'CBUM', d: 'Classic Physique', wk: [['cbn', 'Natural · 5 días'], ['cbum', 'Classic Physique'], ['cbum24', 'Off-season 2024']] },
  tom: { n: 'Tom Holland', d: 'Spider-Man: ágil y fuerte', wk: [['heroe', 'Héroe ágil']] },
  aaron: { n: 'Aaron Taylor-Johnson', d: 'Kraven: torso y pierna', wk: [['kraven', 'Fuerza de cazador']] },
  arnold: { n: 'Arnold', d: 'Golden Six y su split', wk: [['golden6', 'Golden Six'], ['arnold1', 'Arnold split'], ['arnold2', 'Era dorada']] }
};
const dpGroup = who => FAM_GROUPS.find(g => g.who === who);
function dpItem(v) { for (const g of FAM_GROUPS) { const it = g.items().find(x => x.v === v); if (it) return Object.assign({ who: g.who }, it); } return null; }
const dpAdapt = ex => { const al = adaptList(ex); return ex.map((e, i) => [al[i]].concat(e.slice(1))); };
const dpMin = ex => Math.max(10, Math.round(ex.reduce((a, e) => a + e[1] * ((e[3] == null ? 90 : e[3]) + 45), 0) / 300) * 5);
const dpPlace = () => { const g = DB.profile.gym; return g === 'pf' ? 'Planet Fitness' : g === 'completo' ? 'Otro gimnasio' : g === 'custom' ? 'Tu gimnasio, con tu equipo' : (GYM_PRESETS[g] || {}).name || 'Tu gimnasio'; };

/** Cambiaste de gimnasio, máquinas o molestias: los entrenos de atletas que no editaste se vuelven a adaptar. */
function dpSync() {
  const p = DB.profile, sig = JSON.stringify([p.gym, p.equip, p.pfMachines || {}, p.limits || []]);
  if (p.famSig === sig || DB.active) return false;
  DB.workouts.filter(w => w.fam).forEach(w => {
    const it = dpItem(w.fam); if (!it || JSON.stringify(w.ex) !== (w.fad || JSON.stringify(it.ex))) return;
    w.ex = dpAdapt(it.ex); w.fad = JSON.stringify(w.ex); w.org = it.ex.map(e => e[0]);
  });
  p.famSig = sig; saveData(); return true;
}
function dpSetGym(k) {
  const p = DB.profile, other = ['completo', 'custom'].includes(p.gym);
  if (k === 'pf' ? p.gym !== 'pf' : !other) { p.gym = k; p.equip = GYM_PRESETS[k].equip.slice(); }   // si ya era ese, se respetan sus marcas
  p.gymOk = true; saveData(); dpSync();
}

/** Hoja del día. back: a dónde volver (Mis rutinas) o nada para cerrar. */
function openDayPick(k, back) {
  const day = WEEKDAYS[k], out = () => back ? back() : closeModal();
  const show = (html, bind, up) => { openModal(`<div class="dp">${html}</div>`, m => { m.scrollTop = 0; LV.cur = { again: () => {}, dirty: () => false, back: up }; bind(m); }); };
  const done = (msg, fn) => { mrDo(msg, () => { fn(); mrSyncDays(); }); if (back) back(); else closeModal(true); };

  const home = () => {
    const w = workoutById(DB.plan[k]), mine = DB.workouts.filter(x => !x.fam && !x.hyrox && x.ex.length && (!w || x.id !== w.id));
    show(`<h3>${day}</h3>
      ${w ? `<div class="dp-now"><span class="grow"><small>Ahora</small><b>${esc(w.name)}</b></span>${w.hyrox ? '' : '<button class="secondary" id="dp-ed">Editar</button>'}<button class="secondary" id="dp-rest">Descanso</button></div>` : ''}
      <button class="dp-free" id="dp-free">${ico('pencil', 24)}<span class="grow"><b>Libre</b><small>Yo elijo qué ejercicios hacer</small></span>${ico('chevron-right', 18)}</button>
      <div class="ds-h">Entrena como…</div>
      <div class="dp-g">${Object.keys(DP_WHO).map(who => `<button data-dpw="${who}"><span class="dp-i">${COACHES[who].ico}</span><b>${esc(DP_WHO[who].n)}</b><small>${esc(DP_WHO[who].d)}</small><small>${dpGroup(who).items().length} entrenos</small></button>`).join('')}</div>
      ${mine.length ? `<div class="ds-h">Mis entrenos</div>${mine.slice(0, 12).map(x => `<button class="dp-r" data-dpm="${x.id}">${exIcon(x.ex[0][0], 44)}<span class="grow"><b>${esc(x.name)}</b><small>${x.ex.length} ejercicios · ~${dpMin(x.ex)} min</small></span>${ico('plus', 18)}</button>`).join('')}` : ''}
      <button class="dp-r" id="dp-hx" style="margin-top:14px">${ico('flame', 22)}<span class="grow"><b>Centro HYROX</b><small>La sesión que decide tu plan</small></span>${ico('plus', 18)}</button>
      <button class="ghost block" id="dp-x">← ${back ? 'Volver a mi semana' : 'Cerrar'}</button>`, m => {
      $('#dp-x', m).onclick = out;
      const ed = $('#dp-ed', m); if (ed) ed.onclick = () => { MR_NEXT = back || null; openWorkoutEditor(w.id); };
      const rs = $('#dp-rest', m); if (rs) rs.onclick = () => done(day + ': descanso', () => { DB.plan[k] = null; });
      $('#dp-free', m).onclick = () => DB.profile.gymOk ? free() : place(free, home);
      $$('[data-dpw]', m).forEach(b => b.onclick = () => DB.profile.gymOk ? athlete(b.dataset.dpw) : place(() => athlete(b.dataset.dpw), home));
      $$('[data-dpm]', m).forEach(b => b.onclick = () => done(`${day}: ${workoutById(b.dataset.dpm).name}`, () => { DB.plan[k] = b.dataset.dpm; }));
      $('#dp-hx', m).onclick = () => { done(day + ': Centro HYROX', () => assignHyroxDay(k)); if (!hxOn()) openHxSetup(() => { closeModal(); render(currentTab); }); };
    }, out);
  };

  /* Libre: primero los ejercicios; el nombre ya viene puesto. */
  const free = () => {
    const d = { id: uid(), isNew: true, name: '', ex: [], days: WEEKDAYS.map((_, j) => j === k) }; lvBase(d);
    openExercisePicker2({ multi: true, title: day + ': elige tus ejercicios', onCancel: home,
      onDone: names => { d.ex = names.map(n => exDefaults(n)); d.name = exAutoName(d.ex); WO_BACK = back || null; openWorkoutEditor(null, d); } });
  };

  const place = (next, up) => show(`<h3>¿Dónde vas a entrenar?</h3><p class="small muted" style="margin-top:0">Así te doy solo ejercicios que puedes hacer ahí.</p>
      <button class="dp-free alt" data-dpg="pf">${ico('map-pin', 24)}<span class="grow"><b>Planet Fitness</b><small>Cambio lo que no hay, como la barra libre, por lo más parecido</small></span>${ico('chevron-right', 18)}</button>
      <button class="dp-free alt" data-dpg="completo">${ico('dumbbell', 24)}<span class="grow"><b>Otro gimnasio</b><small>Con barra, discos, máquinas y poleas</small></span>${ico('chevron-right', 18)}</button>
      <button class="ghost block" id="dp-x">← Volver</button>`, m => {
      $$('[data-dpg]', m).forEach(b => b.onclick = () => { dpSetGym(b.dataset.dpg); next(); });
      $('#dp-x', m).onclick = up;
    }, up);
  const line = () => `<div class="dp-pl">${ico('map-pin', 16)}<span class="grow">${esc(dpPlace())}</span>${isPF() ? '<button class="linkish" id="dp-club">Mis máquinas</button>' : ''}<button class="linkish" id="dp-gym">Cambiar</button></div>`;
  const bindLine = (m, again) => { $('#dp-gym', m).onclick = () => place(again, again); const c = $('#dp-club', m); if (c) c.onclick = () => openPfSheet(() => { dpSync(); again(); }); };

  const athlete = who => {
    const W = DP_WHO[who], L = dpGroup(who).items(), nat = L.filter(x => x.nat), rest = L.filter(x => !x.nat);
    const row = it => { const a = adaptList(it.ex), n = it.ex.filter((e, i) => a[i] !== e[0]).length; return `<button class="dp-r" data-dpv="${esc(it.v)}">${exIcon(a[0], 48)}<span class="grow"><b>${esc(it.n.replace(/^Natural · /, ''))}</b><small>${it.ex.length} ejercicios · ~${dpMin(it.ex)} min${n ? ` · ${n} adaptado${n > 1 ? 's' : ''}` : ''}</small></span>${ico('chevron-right', 18)}</button>`; };
    show(`<h3>${COACHES[who].ico} ${esc(W.n)}</h3>${line()}
      ${nat.length ? `<div class="ds-h">Versión natural</div><p class="small muted" style="margin:0 0 6px">Su estilo, con un volumen que sí se recupera sin fármacos. Empieza por aquí.</p>${nat.map(row).join('')}<div class="ds-h">Sus sesiones</div>` : `<p class="small muted" style="margin:8px 0">Elige qué te toca el ${day.toLowerCase()}.</p>`}
      ${rest.map(row).join('')}
      <div class="ds-h">¿Mejor su semana completa?</div><div class="dp-wk">${W.wk.map(([key, n]) => `<button class="secondary" data-dpk="${key}">${esc(n)}</button>`).join('')}</div>
      <p class="small muted">Inspirado en lo que se ha publicado; sin afiliación. No es su rutina oficial.</p>
      <button class="ghost block" id="dp-x">← Volver</button>`, m => {
      bindLine(m, () => athlete(who)); $('#dp-x', m).onclick = home;
      $$('[data-dpv]', m).forEach(b => b.onclick = () => session(b.dataset.dpv));
      $$('[data-dpk]', m).forEach(b => b.onclick = () => { if (b.dataset.dpk === 'cbn') return openCbNat(() => athlete(who)); previewRoutine(b.dataset.dpk); const r = $('#rp-back'); if (r) { r.textContent = '← Volver'; r.onclick = () => athlete(who); } });
    }, home);
  };

  const session = v => {
    const it = dpItem(v), a = dpAdapt(it.ex), n = it.ex.filter((e, i) => a[i][0] !== e[0]).length, up = () => athlete(it.who);
    const title = it.n.replace(/^Natural · /, '');
    show(`<div class="hx-eyebrow">${esc(DP_WHO[it.who].n)}</div><h3 style="margin:2px 0 8px">${esc(title)}</h3>${line()}
      ${n ? `<p class="small" style="margin:8px 0">Adapté <b>${n} de ${a.length}</b> a lo que hay ${isPF() ? 'en Planet Fitness' : 'en tu gimnasio'}.</p>` : ''}
      ${a.map((e, i) => `<button class="dp-r" data-dph="${esc(e[0])}">${exIcon(e[0], 52)}<span class="grow"><b>${esc(e[0])}</b><small>${e[1]} × ${esc(e[2])}</small>${e[0] !== it.ex[i][0] ? `<small class="dp-sw">En vez de ${esc(it.ex[i][0])}</small>` : ''}</span>${ico('info', 18)}</button>`).join('')}
      <button class="block" id="dp-ok" style="margin-top:12px">Ponerlo el ${day.toLowerCase()}</button>
      <button class="secondary block" id="dp-okd" style="margin-top:8px">Ponerlo y cambiar ejercicios</button>
      <button class="ghost block" id="dp-x">← Volver</button>`, m => {
      bindLine(m, () => session(v)); $('#dp-x', m).onclick = up;
      $$('[data-dph]', m).forEach(b => b.onclick = () => techniqueSheet(b.dataset.dph, () => session(v)));
      const put = () => done(`${day}: ${COACH_NAMES[it.who]} · ${title}`, () => assignFamousDay(k, v));
      $('#dp-ok', m).onclick = put;
      $('#dp-okd', m).onclick = () => { put(); MR_NEXT = back || null; openWorkoutEditor(DB.plan[k]); };
    }, up);
  };
  home();
}

{ /* Al ponerlo, se guarda ya adaptado. Si lo habías editado, se respeta tu versión. */
  const af = assignFamousDay; assignFamousDay = function (k, v) { const r = af.apply(this, arguments), w = workoutById(DB.plan[k]), it = dpItem(v); if (w && it && !w.fad) { w.ex = dpAdapt(it.ex); w.fad = JSON.stringify(w.ex); w.org = it.ex.map(e => e[0]); saveData(); } return r; };
}
window.addEventListener('load', () => {
  dpSync();
  const rt = renderTrain; renderTrain = function () { dpSync(); return rt.apply(this, arguments); };
  /* En la sesión se sigue viendo qué ejercicio original cambió. */
  const ss = startSession; startSession = function () {
    const r = ss.apply(this, arguments), s = activeSession(), d = s && s.routine === 'custom' && s.base && weekRoutine().days.find(x => x.id === s.dayId), w = d && workoutById(d.wid);
    if (w && w.org && w.org.length === s.base.length && w.fad === JSON.stringify(w.ex)) { s.adapt = s.adapt || {}; s.swaps = s.swaps || {}; w.org.forEach((n, i) => { if (!s.swaps[i] && n !== s.base[i][0]) { s.swaps[i] = s.base[i][0]; s.adapt[i] = 'En vez de ' + n + (isPF() ? ' (adaptado a Planet Fitness)' : ' (adaptado a tu gimnasio)'); } }); saveData(); }
    return r;
  };
  /* Un día de descanso abre directo las opciones; un día con entreno también se puede cambiar. */
  const od = openRoutineDay; openRoutineDay = function (dk) {
    if (DB.profile.routine !== 'custom') return od.apply(this, arguments);
    const k = Number(dk), w = workoutById(DB.plan[k]); if (!w) return openDayPick(k);
    const r = od.apply(this, arguments), e = $('#rdy-edit'); if (e) { e.insertAdjacentHTML('afterend', `<button class="ghost block" id="rdy-ch" style="margin-top:4px">Cambiar por otro entreno</button>`); $('#rdy-ch').onclick = () => openDayPick(k); } return r;
  };
  const we = openWeekEditor; openWeekEditor = function (k) { return typeof k === 'number' ? openDayPick(k) : we.apply(this, arguments); };
  if (currentTab === 'train') renderTrain();
});
