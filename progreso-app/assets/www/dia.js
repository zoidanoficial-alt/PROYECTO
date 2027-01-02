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
  cbum: { n: 'CBUM', d: 'Classic Physique', wk: [['cbn', 'Natural'], ['cbum', 'Classic Physique'], ['cbum24', 'Off-season 2024']] },
  tom: { n: 'Tom Holland', d: 'Spider-Man: ágil y fuerte', wk: [['heroe', 'Su semana']] },
  aaron: { n: 'Aaron Taylor-Johnson', d: 'Kraven: torso y pierna', wk: [['kraven', 'Su semana']] },
  efron: { n: 'Zac Efron', d: 'Baywatch: superseries', wk: [['efron', 'Su semana']], story: () => openEfronStory },
  arnold: { n: 'Arnold', d: 'Golden Six y su split', wk: [['golden6', 'Golden Six'], ['arnold1', 'Arnold split'], ['arnold2', 'Era dorada']] }
};
const dpGroup = who => FAM_GROUPS.find(g => g.who === who);
function dpItem(v) { for (const g of FAM_GROUPS) { const it = g.items().find(x => x.v === v); if (it) return Object.assign({ who: g.who }, it); }
  const [, key, id] = /^rd:(\w+):([\w-]+)$/.exec(v) || [], d = key && ROUTINES[key] && ROUTINES[key].days.find(x => x.id === id); return d ? { who: ROUTINE_COACH[key], v, n: d.name.split('·').pop().trim(), ex: d.ex } : null; }
/** Igualdad de ejercicios sin contar los nombres internos de las superseries. */
const dpKey = ex => JSON.stringify(ex.map((e, i) => e.slice(0, 4).concat(i && e[4] && e[4] === ex[i - 1][4] ? 1 : 0)));
const dpSame = w => !!w.fad && (w.fad === dpKey(w.ex) || w.fad === JSON.stringify(w.ex));
/** ¿Torso, pierna o cuerpo completo? */
function dpPart(ex) { let up = 0, lo = 0; ex.forEach(e => { const g = exInfo(e[0]).g; if (['pecho', 'espalda', 'hombro', 'biceps', 'triceps'].includes(g)) up++; else if (['pierna', 'femoral', 'gluteo', 'pantorrilla'].includes(g)) lo++; }); const t = lo / Math.max(1, up + lo); return t >= 0.7 ? 'pierna' : t <= 0.3 ? 'torso' : 'completo'; }
const DP_PART = { torso: 'Torso', pierna: 'Pierna', completo: 'Cuerpo completo' };
const dpAdapt = ex => { const al = adaptList(ex); return ex.map((e, i) => [al[i]].concat(e.slice(1))); };
const dpMin = ex => Math.max(10, Math.round(ex.reduce((a, e, i) => a + e[1] * ((ex[i + 1] && e[4] && ex[i + 1][4] === e[4] ? 0 : e[3] == null ? 90 : e[3]) + 45), 0) / 300) * 5);
const dpPlace = () => { const g = DB.profile.gym; return g === 'pf' ? 'Planet Fitness' : g === 'completo' ? 'Otro gimnasio' : g === 'custom' ? 'Tu gimnasio, con tu equipo' : (GYM_PRESETS[g] || {}).name || 'Tu gimnasio'; };

/** Cambiaste de gimnasio, máquinas o molestias: los entrenos de atletas que no editaste se vuelven a adaptar. */
function dpSync() {
  const p = DB.profile, sig = JSON.stringify([p.gym, p.equip, p.pfMachines || {}, p.limits || []]);
  if (p.famSig === sig || DB.active) return false;
  DB.workouts.filter(w => w.fam).forEach(w => {
    const it = dpItem(w.fam); if (!it || !(w.fad ? dpSame(w) : dpKey(w.ex) === dpKey(it.ex))) return;
    w.ex = dpAdapt(it.ex); w.fad = dpKey(w.ex); w.org = it.ex.map(e => e[0]);
  });
  p.famSig = sig; saveData(); return true;
}
function dpSetGym(k) {
  const p = DB.profile, other = ['completo', 'custom'].includes(p.gym);
  if (k === 'pf' ? p.gym !== 'pf' : !other) { p.gym = k; p.equip = GYM_PRESETS[k].equip.slice(); }   // si ya era ese, se respetan sus marcas
  p.gymOk = true; saveData(); dpSync();
}

/** La semana completa de alguien, sin pasar por un día. */
const openWeekPick = back => openDayPick(null, back);
/** Hoja del día (k = 0 a 6) o de la semana completa (k = null). back: a dónde volver (Mis rutinas) o nada para cerrar. */
function openDayPick(k, back) {
  const date = typeof k === 'string' ? k : null; if (date) k = weekdayIdx(date);   // 75.0: con fecha, solo cambia ese día
  const whole = k == null, day = whole ? 'Semana completa' : date ? fdShort(date) : WEEKDAYS[k], out = () => back ? back() : closeModal();
  const show = (html, bind, up) => { openModal(`<div class="dp">${html}</div>`, m => { m.scrollTop = 0; LV.cur = { again: () => {}, dirty: () => false, back: up }; bind(m); }); };
  const doneW = (msg, fn) => { mrDo(msg, () => { fn(); mrSyncDays(); if (date && DB.profile.dd) delete DB.profile.dd[date]; }); if (back) back(); else closeModal(true); };
  /* Con fecha: se arma como siempre, pero sobre una copia, y solo ese día se queda con el resultado. */
  const done = !date ? doneW : (msg, fn) => { mrDo(msg, () => { const p = DB.profile, pl = DB.plan, ws = DB.workouts, td = p.trainDays, wt = p.weeklyTarget, c = mrCur(); DB.plan = pl.slice(); DB.workouts = ws.filter(x => !x.fam); let x = null; try { fn(); x = workoutById(DB.plan[k]) || ws.find(w => w.id === DB.plan[k]); } finally { DB.plan = pl; DB.workouts = ws; p.trainDays = td; p.weeklyTarget = wt; if (c) c.plan = pl.slice(); } fdPut(date, x ? fdCopy(x) : null); }); if (back) back(); else closeModal(true); };

  const cards = () => `<div class="dp-g">${Object.keys(DP_WHO).map(who => `<button data-dpw="${who}"><span class="dp-i">${COACHES[who].ico}</span><b>${esc(DP_WHO[who].n)}</b><small>${esc(DP_WHO[who].d)}</small><small>${whole ? `${DP_WHO[who].wk.length} ${DP_WHO[who].wk.length > 1 ? 'opciones' : 'opción'}` : dpGroup(who).items().length + ' entrenos'}</small></button>`).join('')}</div>`;
  const go = who => { const W = DP_WHO[who], f = () => whole && W.wk.length === 1 ? week(W.wk[0][0], home) : athlete(who); return DB.profile.gymOk ? f() : place(f, home); };
  const home = () => {
    if (whole) return show(`<h3>Semana completa</h3><p class="small muted" style="margin-top:0">Elige a quién. Después acomodas sus entrenos en tus días.</p>${cards()}<button class="ghost block" id="dp-x">← ${back ? 'Volver a mi semana' : 'Cerrar'}</button>`, m => { $$('[data-dpw]', m).forEach(b => b.onclick = () => go(b.dataset.dpw)); $('#dp-x', m).onclick = out; }, out);
    const w = date ? clPlan(date) : workoutById(DB.plan[k]), sn = {}, mine = Object.keys(DB.profile.dd || {}).sort().reverse().map(d => DB.profile.dd[d]).concat(DB.workouts).filter(x => { if (!x || x.fam || x.hyrox || !x.ex.length || (w && x.id === w.id)) return false; const q = x.name + dpKey(x.ex); return !sn[q] && (sn[q] = 1); });
    show(`<h3>${date ? (date === todayStr() ? 'Hoy, ' + fdLong(date).toLowerCase() : fdLong(date)) : day}</h3><p class="small muted" style="margin-top:0">${date ? '¿Qué vas a entrenar? Se guarda solo en este día.' : `Se repite cada ${day.toLowerCase()}.`}</p>
      ${w ? `<div class="dp-now"><span class="grow"><small>Ahora</small><b>${esc(w.name)}</b></span>${w.hyrox ? '' : '<button class="secondary" id="dp-ed">Editar</button>'}<button class="secondary" id="dp-rest">Descanso</button></div>` : ''}
      <button class="dp-free" id="dp-free">${ico('pencil', 24)}<span class="grow"><b>Libre</b><small>Yo elijo qué ejercicios hacer</small></span>${ico('chevron-right', 18)}</button>
      ${date ? `<div class="dx-3">${[['c', 'heart-pulse'], ['h', 'flame'], ['e', 'mountain']].map(([x, i]) => `<button data-dxk="${x}"><span class="k${x}">${ico(i, 22)}</span><b>${DX_N[x]}</b></button>`).join('')}</div>` : ''}
      ${mine.length ? `<div class="ds-h">Mis entrenos</div>${mine.slice(0, 30).map((x, i) => `<button class="dp-r" data-dpm="${x.id}" ${i > 3 ? 'hidden' : ''}>${exIcon(x.ex[0][0], 44)}<span class="grow"><b>${esc(x.name)}</b><small>${x.ex.length} ejercicios · ~${dpMin(x.ex)} min</small></span>${ico('plus', 18)}</button>`).join('')}${mine.length > 4 ? `<button class="ghost block" id="dp-all">Ver los ${Math.min(30, mine.length)}</button>` : ''}` : ''}
      <div class="ds-h">Entrena como…</div>
      ${cards()}
      <button class="dp-r" id="dp-hx" style="margin-top:14px" ${date ? 'hidden' : ''}>${ico('flame', 22)}<span class="grow"><b>Centro HYROX</b><small>La sesión que decide tu plan</small></span>${ico('plus', 18)}</button>
      <button class="ghost block" id="dp-x">← ${back ? 'Volver a mi semana' : 'Cerrar'}</button>`, m => {
      $('#dp-x', m).onclick = out;
      $$('[data-dxk]', m).forEach(b => b.onclick = () => b.dataset.dxk === 'h' ? $('#dp-hx', m).click() : dxPick(date, null, b.dataset.dxk === 'e' ? 's' : 'c'));
      const al = $('#dp-all', m); if (al) al.onclick = () => { $$('[data-dpm]', m).forEach(b => { b.hidden = false; }); al.remove(); };
      const ed = $('#dp-ed', m); if (ed) ed.onclick = () => { if (date) return fdEditor(date, back); MR_NEXT = back || null; openWorkoutEditor(w.id); };
      const rs = $('#dp-rest', m); if (rs) rs.onclick = () => done(day + ': descanso', () => { DB.plan[k] = null; });
      $('#dp-free', m).onclick = () => DB.profile.gymOk ? free() : place(free, home);
      $$('[data-dpw]', m).forEach(b => b.onclick = () => go(b.dataset.dpw));
      $$('[data-dpm]', m).forEach(b => b.onclick = () => done(`${day}: ${workoutById(b.dataset.dpm).name}`, () => { DB.plan[k] = b.dataset.dpm; }));
      $('#dp-hx', m).onclick = () => { done(day + ': Centro HYROX', () => assignHyroxDay(k)); if (!hxOn()) openHxSetup(() => { closeModal(); render(currentTab); }); };
    }, out);
  };

  /* Libre: primero los ejercicios; el nombre ya viene puesto. */
  const free = () => {
    const d = { id: uid(), isNew: true, name: '', ex: [], days: WEEKDAYS.map((_, j) => !date && j === k) }; if (date) { d.date = date; d.rep = 0; } lvBase(d);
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

  let part = null;
  const athlete = who => {
    const W = DP_WHO[who], all = dpGroup(who).items(), P = Object.keys(DP_PART).filter(p => all.some(x => dpPart(x.ex) === p)); if (!P.includes(part)) part = null;
    const L = all.filter(x => !part || dpPart(x.ex) === part), nat = L.filter(x => x.nat), rest = L.filter(x => !x.nat);
    const row = it => { const a = adaptList(it.ex), n = it.ex.filter((e, i) => a[i] !== e[0]).length; return `<button class="dp-r" data-dpv="${esc(it.v)}">${exIcon(a[0], 48)}<span class="grow"><b>${esc(it.n.replace(/^Natural · /, ''))}</b><small>${it.ex.length} ejercicios · ~${dpMin(it.ex)} min${n ? ` · ${n} adaptado${n > 1 ? 's' : ''}` : ''}</small></span>${ico('chevron-right', 18)}</button>`; };
    show(`<h3>${COACHES[who].ico} ${esc(W.n)}</h3>${line()}
      ${W.story ? `<button class="dp-r" id="dp-st" style="margin-top:8px">${ico('book-open', 20)}<span class="grow"><b>${W.st ? W.st[0] : 'Su historia completa'}</b><small>${W.st ? W.st[1] : 'Lo que hizo, lo que comió y lo que le costó'}</small></span>${ico('chevron-right', 18)}</button>` : ''}
      <div class="ds-h">Toda su semana</div><div class="dp-wk">${W.wk.map(([key, n]) => `<button class="secondary" data-dpk="${key}">${esc(n)} · ${dpWeekDays(key, dpWeekItems(key)).filter(x => x != null).length} días</button>`).join('')}</div>
      ${whole ? '' : `<div class="ds-h">Solo para el ${day.toLowerCase()}</div>${P.length > 1 ? `<div class="chips dp-parts">${[[null, 'Todo']].concat(P.map(p => [p, DP_PART[p]])).map(([p, n]) => `<button class="chip-btn ${part === p ? 'on' : ''}" data-dpp="${p || ''}">${n}</button>`).join('')}</div>` : ''}
      ${nat.length ? `<p class="small" style="margin:8px 0 6px"><b>Versión natural.</b> <span class="muted">Su estilo, con un volumen que sí se recupera sin fármacos. Empieza por aquí.</span></p>${nat.map(row).join('')}${rest.length ? '<p class="small" style="margin:12px 0 6px"><b>Sus sesiones</b></p>' : ''}` : ''}
      ${rest.map(row).join('')}`}
      <p class="small muted">Inspirado en lo que se ha publicado; sin afiliación. No es su rutina oficial.</p>
      <button class="ghost block" id="dp-x">← Volver</button>`, m => {
      bindLine(m, () => athlete(who)); $('#dp-x', m).onclick = home; const st = $('#dp-st', m); if (st) st.onclick = () => W.story()(() => athlete(who));
      $$('[data-dpp]', m).forEach(b => b.onclick = () => { const y = m.scrollTop; part = b.dataset.dpp || null; athlete(who); $('#modal').scrollTop = y; });
      $$('[data-dpv]', m).forEach(b => b.onclick = () => session(b.dataset.dpv, () => athlete(who)));
      $$('[data-dpk]', m).forEach(b => b.onclick = () => week(b.dataset.dpk, () => athlete(who)));
    }, home);
  };

  /* Un entreno: quitas lo que no quieras antes de ponerlo. view = solo ver (desde la semana completa). */
  const session = (v, up, view, off) => {
    off = off || new Set(); const it = dpItem(v), a = dpAdapt(it.ex), n = it.ex.filter((e, i) => a[i][0] !== e[0]).length, on = a.length - off.size, again = () => session(v, up, view, off);
    const title = it.n.replace(/^Natural · /, ''), note = typeof ZE_NOTE === 'object' && ZE_NOTE[v] || typeof HY_NOTE === 'object' && HY_NOTE[v] || (v.startsWith('cbs:') && cbSess(v.slice(4)) || {}).note || '';
    const ss = i => a[i][4] && (a[i + 1] || [])[4] === a[i][4], pr = i => i && a[i][4] && a[i - 1][4] === a[i][4]; let sn = 0;
    show(`<div class="hx-eyebrow">${esc(DP_WHO[it.who].n)}</div><h3 style="margin:2px 0 8px">${esc(title)}</h3>${line()}
      ${note ? `<p class="small muted" style="margin:8px 0">${esc(note)}</p>` : ''}
      ${n ? `<p class="small" style="margin:8px 0">Adapté <b>${n} de ${a.length}</b> a lo que hay ${isPF() ? 'en Planet Fitness' : 'en tu gimnasio'}${(DB.profile.limits || []).length ? ' y a tus molestias' : ''}.</p>` : ''}
      ${view ? '' : '<p class="small muted" style="margin:8px 0">Quita con la palomita lo que no quieras hacer.</p>'}
      ${a.map((e, i) => `${ss(i) && !pr(i) ? `<div class="dp-ss">${ico('link', 14)}Superserie ${++sn} · sin descanso entre ellos, ${e[3]} s al terminar</div>` : ''}<div class="dp-e ${off.has(i) ? 'off' : ''} ${ss(i) || pr(i) ? 'ss' : ''}"><button class="dp-r" data-dph="${esc(e[0])}">${exIcon(e[0], 52)}<span class="grow"><b>${esc(e[0])}</b><small>${e[1]} × ${esc(e[2])}</small>${e[0] !== it.ex[i][0] ? `<small class="dp-sw">En vez de ${esc(it.ex[i][0])}</small>` : ''}</span></button>${view ? '' : `<button class="dp-ck" data-dpo="${i}" aria-pressed="${!off.has(i)}" aria-label="${off.has(i) ? 'Poner' : 'Quitar'} ${esc(e[0])}">${ico(off.has(i) ? 'plus' : 'check', 20)}</button>`}</div>`).join('')}
      ${view ? '' : `<button class="block" id="dp-ok" style="margin-top:12px" ${on ? '' : 'disabled'}>${off.size ? `Poner ${on} de ${a.length} el ${day.toLowerCase()}` : `Ponerlo el ${day.toLowerCase()}`}</button>
      <button class="secondary block" id="dp-okd" style="margin-top:8px" ${on ? '' : 'disabled'}>Ponerlo y cambiar ejercicios</button>`}
      <button class="ghost block" id="dp-x">← Volver</button>`, m => {
      bindLine(m, () => session(v, up, view)); $('#dp-x', m).onclick = up;
      $$('[data-dph]', m).forEach(b => b.onclick = () => techniqueSheet(b.dataset.dph, again));
      $$('[data-dpo]', m).forEach(b => b.onclick = () => { const i = Number(b.dataset.dpo), y = m.scrollTop; off.has(i) ? off.delete(i) : off.add(i); again(); $('#modal').scrollTop = y; });
      if (view) return;
      const put = () => done(`${day}: ${COACH_NAMES[it.who]} · ${title}`, () => {
        if (!off.size) return assignFamousDay(k, v);
        const ex = a.filter((_, i) => !off.has(i)); ssClean(ex); const w = { id: uid(), name: COACH_NAMES[it.who] + ' · ' + title, ex, coach: it.who, src: v }; DB.workouts.push(w); DB.plan[k] = w.id;   // tu selección es tuya: sale en Mis entrenos
      });
      $('#dp-ok', m).onclick = put;
      $('#dp-okd', m).onclick = () => { put(); MR_NEXT = back || null; if (date) fdEditor(date, back); else openWorkoutEditor(DB.plan[k]); };
    }, up);
  };

  /* Semana completa: cada entreno en los días que tú digas. */
  const week = (key, up, map) => {
    const L = dpWeekItems(key), nm = key === 'cbn' ? 'CBUM natural' : ROUTINES[key].name.split(' · ')[0], who = L[0].who; map = map || dpWeekDays(key, L);
    const n = map.filter(x => x != null).length;
    show(`<div class="hx-eyebrow">${esc(DP_WHO[who].n)} · SEMANA COMPLETA</div><h3 style="margin:2px 0 8px">${esc(nm)}</h3>${line()}
      <p class="small muted" style="margin:8px 0">Toca los días en los que quieres cada entreno. Puedes repetirlo o dejarlo fuera.</p>
      ${L.map((it, j) => `<div class="dp-w"><button class="dp-r" data-dpv="${esc(it.v)}">${exIcon(adaptList(it.ex)[0], 44)}<span class="grow"><b>${esc(it.n.replace(/^Natural · /, ''))}</b><small>${it.ex.length} ejercicios · ~${dpMin(it.ex)} min · ver</small></span>${ico('chevron-right', 18)}</button>
        <div class="wo-days">${WEEKDAYS.map((d, i) => `<button class="${map[i] === j ? 'on' : ''} ${map[i] != null && map[i] !== j ? 'taken' : ''}" data-dpd="${j}|${i}" aria-pressed="${map[i] === j}" aria-label="${esc(it.n)} el ${d}">${d.slice(0, 2)}</button>`).join('')}</div></div>`).join('')}
      <p class="small dp-sum">${WEEKDAYS.map((d, i) => `<span class="${map[i] == null ? 'muted' : ''}"><b>${d.slice(0, 3)}</b> ${map[i] == null ? 'Descanso' : esc(L[map[i]].n.replace(/^Natural · /, ''))}</span>`).join('')}</p>
      <button class="block" id="dp-ok" ${n ? '' : 'disabled'}>Poner en mi semana · ${n} ${n === 1 ? 'día' : 'días'}</button>
      <p class="small muted" style="text-align:center;margin:8px 0">Tu semana de ahora se guarda en Rutinas guardadas. Después puedes editar cada día.</p>
      <button class="ghost block" id="dp-x">← Volver</button>`, m => {
      const re = () => { const y = m.scrollTop; week(key, up, map); $('#modal').scrollTop = y; };
      bindLine(m, re); $('#dp-x', m).onclick = up;
      $$('[data-dpv]', m).forEach(b => b.onclick = () => session(b.dataset.dpv, () => week(key, up, map), true));
      $$('[data-dpd]', m).forEach(b => b.onclick = () => { const [j, i] = b.dataset.dpd.split('|').map(Number); map[i] = map[i] === j ? null : j; re(); });
      $('#dp-ok', m).onclick = () => doneW(`Tu semana: ${DP_WHO[who].n}`, () => { mrKeepPrev(); DB.plan = Array(7).fill(null); DB.profile.routine = 'custom'; DB.profile.customName = `${DP_WHO[who].n} · ${nm}`.slice(0, 40); if (key === 'cbn') { const st = cnRecommend(), ids = {}; DB.workouts = DB.workouts.filter(w => !w.cbn); map.forEach((j, i) => { if (j == null) return; if (!ids[j]) { const w = { id: ids[j] = uid(), name: 'CBum N · ' + CN_DAYS[j].n, ex: cnEx(j, st), cbn: j + 1, stK: st }; DB.workouts.push(w); } DB.plan[i] = ids[j]; }); DB.profile.cbn = { stage: st, at: todayStr() }; }   // conserva sus etapas
        else map.forEach((j, i) => { if (j != null) assignFamousDay(i, L[j].v); }); });
    }, up);
  };
  home();
}

/** Entrenos distintos de una semana y en qué día va cada uno de fábrica. */
function dpWeekItems(key) {
  if (key === 'cbn') return CN_DAYS.map((_, i) => dpItem('cbn:' + i));
  const seen = {}; return ROUTINES[key].days.filter(d => !d.rest && d.ex.length).map(d => dpItem(`rd:${key}:${d.id}`)).filter(it => { const n = it.n + (key === 'golden6' ? '' : dpKey(it.ex)); if (seen[n]) return false; seen[n] = 1; return true; });
}
function dpWeekDays(key, L) {
  const map = Array(7).fill(null); if (key === 'cbn') { AI_WDAYS[5].forEach((d, i) => { map[d] = i; }); return map; }
  ROUTINES[key].days.slice(0, 7).forEach((d, i) => { if (d.rest || !d.ex.length) return; const j = L.findIndex(it => dpKey(it.ex) === dpKey(d.ex)); if (j >= 0) map[i] = j; }); return map;
}
{ /* Al ponerlo, se guarda ya adaptado. Si habías editado ese entreno, tu versión se queda en Mis entrenos y este entra como el original. */
  assignFamousDay = function (k, v) {
    const it = dpItem(v); if (!it) return; let w = DB.workouts.find(x => x.fam === v);
    if (w && w.fad && !dpSame(w)) { w.src = v; delete w.fam; delete w.fad; delete w.org; w = null; }
    if (!w) { w = { id: uid(), name: COACH_NAMES[it.who] + ' · ' + it.n, coach: it.who, fam: v }; DB.workouts.push(w); }
    if (!w.fad) { w.ex = dpAdapt(it.ex); w.fad = dpKey(w.ex); w.org = it.ex.map(e => e[0]); }
    DB.plan[k] = w.id; mrSyncDays(); saveData();
  };
}
window.addEventListener('load', () => {
  dpSync();
  const rt = renderTrain; renderTrain = function () { dpSync(); return rt.apply(this, arguments); };
  /* En la sesión se sigue viendo qué ejercicio original cambió. */
  const ss = startSession; startSession = function () {
    const r = ss.apply(this, arguments), s = activeSession(), d = s && s.routine === 'custom' && s.base && weekRoutine().days.find(x => x.id === s.dayId), w = d && workoutById(d.wid);
    if (w && w.org && w.org.length === s.base.length && dpSame(w)) { s.adapt = s.adapt || {}; s.swaps = s.swaps || {}; w.org.forEach((n, i) => { if (!s.swaps[i] && n !== s.base[i][0]) { s.swaps[i] = s.base[i][0]; s.adapt[i] = 'En vez de ' + n + (isPF() ? ' (adaptado a Planet Fitness)' : ' (adaptado a tu gimnasio)'); } }); saveData(); }
    return r;
  };
  const we = openWeekEditor; openWeekEditor = function (k) { return typeof k === 'number' ? openDayPick(k) : we.apply(this, arguments); };
  if (currentTab === 'train') renderTrain();
});
