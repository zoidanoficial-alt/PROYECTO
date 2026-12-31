'use strict';
/* =====================================================================
 *  48.4 · CBUM NATURAL · 5 DÍAS (inspirado en Chris Bumstead, sin afiliación)
 *  Su estilo (pesos pesados, doble progresión y FST-7 al final de cada músculo) adaptado a
 *  alguien natural: cada músculo 2 veces por semana en lugar de su rotación de 8–9 días,
 *  y 14–20 series por músculo.
 *  70.0 · FST-7: uno por semana, dos como máximo, en el músculo que quieras mejorar. Antes traía cinco. Hany Rambod dijo en 2026
 *  que ya no lo recomienda tanto porque la mayoría no se recupera, y puso ese tope.
 *  Cuatro etapas: volumen, definición, mantenimiento y semana pico. Si usas la Temporada,
 *  la etapa cambia sola cuando cambias de fase (con "Deshacer").
 * ===================================================================== */
// Ranura: c = candidatos (el primero que tengas en tu gym), k = c compuesto / a accesorio / f FST-7, s = series en volumen, rp = reps, r = descanso (s)
const CN_DAYS = [
  { n: 'Empuje · pecho al frente', d: 'Pecho, hombro y tríceps', ex: [
    { c: ['Press inclinado con mancuernas', 'Press inclinado con barra'], k: 'c', s: 4, rp: '6–10', r: 150 },
    { c: ['Press banca con barra', 'Chest press (máquina)'], k: 'c', s: 3, rp: '6–10', r: 150 },
    { c: ['Press militar con mancuernas'], k: 'a', s: 3, rp: '8–10', r: 120 },
    { c: ['Elevaciones laterales', 'Elevaciones laterales (máquina)'], k: 'a', s: 3, rp: '12–15', r: 60 },
    { c: ['Press francés con cuerda en polea', 'Extensión de tríceps sobre la cabeza en polea', 'Extensión de tríceps en polea'], k: 'a', s: 3, rp: '10–12', r: 75 },
    { c: ['Pec deck (aperturas en máquina)', 'Cruces en polea', 'Aperturas con mancuernas'], k: 'f', s: 7, rp: '8–12', r: 35 }] },
  { n: 'Jalón · espalda ancha y gruesa', d: 'Espalda, deltoide posterior y bíceps', ex: [
    { c: ['Jalón al pecho', 'Dominadas / chin-ups'], k: 'c', s: 4, rp: '8–12', r: 120 },
    { c: ['Remo con barra', 'Remo con mancuerna'], k: 'c', s: 3, rp: '6–10', r: 150 },
    { c: ['Remo con pecho apoyado (mancuernas)', 'Remo sentado (máquina)'], k: 'a', s: 3, rp: '8–12', r: 120 },
    { c: ['Face pull', 'Cruce inverso en polea (deltoide posterior)'], k: 'a', s: 3, rp: '15–20', r: 60 },
    { c: ['Curl inclinado con mancuernas', 'Curl en polea'], k: 'a', s: 3, rp: '10–12', r: 75 },
    { c: ['Pullover en polea (brazos rectos)', 'Pullover con mancuerna (banco transversal)'], k: 'f', s: 7, rp: '10–12', r: 35 }] },
  { n: 'Pierna · cuádriceps', d: 'Cuádriceps, femoral y pantorrilla', ex: [
    { c: ['Sentadilla con barra', 'Hack squat', 'Sentadilla en Smith'], k: 'c', s: 4, rp: '6–8', r: 180 },
    { c: ['Prensa de piernas (máquina)', 'Prensa 45°'], k: 'c', s: 3, rp: '10–12', r: 150 },
    { c: ['Zancadas / split squat búlgaro', 'Zancadas con barra'], k: 'a', s: 3, rp: '10 c/pierna', r: 90 },
    { c: ['Curl femoral sentado', 'Curl femoral tumbado'], k: 'a', s: 3, rp: '10–12', r: 90 },
    { c: ['Elevación de talones de pie', 'Elevación de talones en prensa'], k: 'a', s: 4, rp: '10–15', r: 60 },
    { c: ['Extensión de cuádriceps'], k: 'f', s: 7, rp: '10–12', r: 35 }] },
  { n: 'Torso estético · hombro y brazos', d: 'Hombro lateral, pecho, espalda y brazos', ex: [
    { c: ['Chest press (máquina)', 'Press banca con mancuernas'], k: 'a', s: 3, rp: '8–10', r: 120 },
    { c: ['Remo sentado (máquina)', 'Remo en T (Magnum)', 'Remo con mancuerna'], k: 'a', s: 3, rp: '8–12', r: 120 },
    { c: ['Curl con barra de pie', 'Curl en polea'], k: 'a', s: 3, rp: '8–10', r: 75 },
    { c: ['Extensión de tríceps sobre la cabeza en polea', 'Extensión de tríceps inclinado en polea', 'Press francés'], k: 'a', s: 3, rp: '10–12', r: 75 },
    { c: ['Curl martillo'], k: 'a', s: 2, rp: '10–12', r: 60 },
    { c: ['Jalón de tríceps con cuerda', 'Extensión de tríceps en polea'], k: 'a', s: 2, rp: '12–15', r: 60 },
    { c: ['Elevaciones laterales en polea', 'Elevaciones laterales (máquina)', 'Elevaciones laterales'], k: 'f', s: 7, rp: '12–15', r: 35 }] },
  { n: 'Femoral y glúteo', d: 'Femoral, glúteo y pantorrilla', ex: [
    { c: ['Peso muerto rumano'], k: 'c', s: 4, rp: '6–10', r: 150 },
    { c: ['Hip thrust'], k: 'c', s: 3, rp: '8–12', r: 120 },
    { c: ['Curl femoral de pie', 'Curl femoral sentado'], k: 'a', s: 3, rp: '10–12', r: 90 },
    { c: ['Elevación de talones sentado', 'Elevación de talones de pie'], k: 'a', s: 4, rp: '12–15', r: 60 },
    { c: ['Curl femoral tumbado', 'Curl femoral sentado'], k: 'f', s: 7, rp: '10–12', r: 35 }] }
];
const CN_ST = {
  vol: { n: 'Volumen', ico: 'trending-up', d: 'Todas las series y FST-7 completo (7 series). Doble progresión: llega al tope de reps en todas las series y sube el peso.' },
  def: { n: 'Definición', ico: 'flame', d: 'Mismos ejercicios, pesos y series. Solo el FST-7 baja a 5. Lo demás se quita por pasos y nada más si tu fuerza cae. Cardio aparte: primero pasos.' },
  mant: { n: 'Mantenimiento', ico: 'shield', d: '3 series en los básicos, 2 en accesorios y FST-7 de 4 series. Conservas todo con menos fatiga.' },
  pico: { n: 'Semana pico', ico: 'sparkles', d: 'Para un show o fotos: la mitad de las series, sin fallo y sin récords. Solo bombeo para llegar lleno y fresco. Nada de cortar agua ni sodio.' }
};
const CN_FROM_TP = { volumen: 'vol', definicion: 'def', mant: 'mant' };
const cnSt = () => DB.profile.cbn || null;
function cnActive() { const c = cnSt(); return !!(c && (DB.plan || []).some(id => { const w = workoutById(id); return w && w.cbn; })); }
function cnPick(slot) {
  const ok = n => EX[n] && (typeof okForMe !== 'function' || okForMe(n));
  return slot.c.find(ok) || slot.c.find(n => EX[n]) || slot.c[0];
}
/** Días con FST-7: el que elijas (máximo dos). Sin elegir, tu músculo más atrasado. */
const CN_FD = { pecho: 0, triceps: 0, espalda: 1, biceps: 1, pierna: 2, hombro: 3, femoral: 4, gluteo: 4 };
function cnFst() { const c = cnSt(); if (c && Array.isArray(c.fst)) return c.fst; const w = (DB.profile.hy && DB.profile.hy.w) || (typeof itWk === 'function' && itWk() || {}).g || (tpState() && (tpState().prio || [])[0]); return [CN_FD[w] != null ? CN_FD[w] : 0]; }
function cnSets(slot, st, fst) {
  if (slot.k === 'f' && !fst) return st === 'pico' || st === 'mant' ? 2 : 3;
  if (st === 'def') return slot.k === 'f' ? 5 : slot.s;   // 71.0: solo baja el FST-7; lo demás, por pasos
  if (st === 'mant') return slot.k === 'f' ? 4 : slot.k === 'c' ? Math.min(3, slot.s) : 2;
  if (st === 'pico') return slot.k === 'f' ? 4 : 2;
  return slot.s;
}
function cnReps(slot, st, fst) {
  if (slot.k === 'f' && fst) return `${slot.rp} · FST-7`;
  return st === 'pico' ? `${slot.k === 'c' ? '8–10' : slot.rp} · sin fallo` : slot.rp;
}
function cnEx(i, st) {
  const used = [], fst = cnFst().includes(i);
  return CN_DAYS[i].ex.map(s => {
    let n = cnPick(s);
    if (used.includes(n) || !okForMe(n)) { const a = s.c.find(x => EX[x] && okForMe(x) && !used.includes(x)) || (adaptFor(s.c.find(x => !okForMe(x)) || n, used) || {}).alt; if (a && !used.includes(a)) n = a; }   // 64.0: en Planet Fitness repetía máquina
    used.push(n); return [n, cnSets(s, st, fst), cnReps(s, st, fst), s.k === 'f' && !fst ? 75 : s.r];
  });
}
/** Recomienda la etapa con tu temporada, tu fase de comida o tu show. */
function cnRecommend() {
  const comp = typeof compPhase === 'function' ? compPhase() : null;
  if (comp && comp.weeks != null && comp.weeks >= 0 && comp.weeks <= 1) return 'pico';
  const t = typeof tpState === 'function' ? tpState() : null;
  if (t && t.on && t.goal === 'fisico') return CN_FROM_TP[t.phase] || 'vol';
  const ph = DB.profile.phase; return ph === 'definicion' ? 'def' : ph === 'mantener' ? 'mant' : 'vol';
}
function cnInstall(st) {
  mrDo('Listo: CBum natural · 5 días', () => {
    if (typeof mrKeepPrev === 'function') mrKeepPrev();
    const p = DB.profile, fst = cnFst();
    DB.workouts = DB.workouts.filter(w => !w.cbn);
    const ids = CN_DAYS.map((d, i) => { const w = { id: uid(), name: 'CBum N · ' + d.n, ex: cnEx(i, st), cbn: i + 1, stK: st }; DB.workouts.push(w); return w.id; });
    const plan = Array(7).fill(null); AI_WDAYS[5].forEach((d, i) => { plan[d] = ids[i]; });
    DB.plan = plan; p.routine = 'custom'; p.customName = 'CBum natural · 5 días'; p.cbn = { stage: st, at: todayStr(), fst };
    if (typeof mrSyncDays === 'function') mrSyncDays();
  });
}
/** Cambia la etapa sin tocar los ejercicios que hayas cambiado. */
function cnApplyStage(st, quiet) {
  const run = () => {
    if (st === 'def' && typeof hdBaseOf === 'function' && hdS()) DB.workouts.filter(w => w.cbn).forEach(w => { w.ex = stPreview(w, 'def'); w.stK = st; });
    else DB.workouts.filter(w => w.cbn).forEach(w => {
      const T = CN_DAYS[w.cbn - 1].ex;
      w.ex = w.ex.map((e, j) => { const s = T.find(x => x.c.includes(e[0])) || (w.ex.length === T.length ? T[j] : null); const f = cnFst().includes(w.cbn - 1), was = /FST/.test(String(e[2])); return s ? [e[0], cnSets(s, st, f), cnReps(s, st, f), s.k === 'f' && was !== f ? (f ? s.r : 75) : e[3] != null ? e[3] : s.r].concat(e.slice(4)) : e; });
      w.stK = st;
    });
    DB.profile.cbn.stage = st; if (!Array.isArray(DB.profile.cbn.fst)) DB.profile.cbn.fst = cnFst();
  };
  if (quiet) { run(); saveData(); return; }
  mrDo(`CBum natural: etapa de ${CN_ST[st].n.toLowerCase()}`, run);
}
function cnWeekSets(st) {
  const by = {}; CN_DAYS.forEach((d, i) => cnEx(i, st).forEach(e => { const g = exInfo(e[0]).g; by[g] = (by[g] || 0) + e[1]; }));
  return by;
}

function openCbNat(back, sel) {
  const act = cnActive(), cur = act ? cnSt().stage : null, rec = cnRecommend();
  sel = sel || cur || rec;
  const ws = cnWeekSets(sel), wd = ['L', 'M', 'Mi', 'J', 'V', 'S', 'D'];
  const days = AI_WDAYS[5].map(d => wd[d]).join(', ');
  openModal(`<div class="cb"><div class="hx-eyebrow">INSPIRADO EN CHRIS BUMSTEAD</div><h3 style="margin:2px 0 4px">CBum natural · 5 días</h3>
    <p class="small muted" style="margin-top:0">Su estilo (pesos pesados, doble progresión y FST-7) adaptado a alguien sin fármacos. No es su rutina oficial ni hay afiliación.</p>
    ${act ? `<div class="cn-on">${ico('check', 18)}<span><b>La estás usando · etapa de ${CN_ST[cur].n.toLowerCase()}</b><small>${cur !== rec ? `Tu temporada sugiere ${CN_ST[rec].n.toLowerCase()}.` : 'Va con tu fase actual.'}${typeof tpOn === 'function' && tpOn() ? ' Cambia sola cuando cambias de fase.' : ''}</small></span></div>` : ''}
    <div class="ds-h">Etapa</div>
    <div class="cn-st">${Object.keys(CN_ST).map(k => `<button data-cnst="${k}" class="${sel === k ? 'on' : ''}">${ico(CN_ST[k].ico, 16)}${CN_ST[k].n}${k === rec ? '<i>✓</i>' : ''}</button>`).join('')}</div>
    <p class="small cn-std">${esc(CN_ST[sel].d)}</p>
    <div class="ds-h">¿Dónde va tu FST-7?</div><div class="chips cn-fd">${CN_DAYS.map((d, i) => `<button class="chip-btn ${cnFst().includes(i) ? 'on' : ''}" data-cnf="${i}">${['Pecho', 'Espalda', 'Cuádriceps', 'Hombro', 'Femoral'][i]}</button>`).join('')}</div><p class="small muted" style="margin:4px 0 0">Ponlo en el músculo que quieras mejorar: uno por semana, dos como máximo. Los demás días cierran con 3 series normales.</p>
    <div class="ds-h">Tu semana · ${days}</div>
    <div class="cn-days">${CN_DAYS.map((d, i) => `<details${i === 0 ? ' open' : ''}><summary><b>Día ${i + 1} · ${esc(d.n)}</b><small>${esc(d.d)}</small></summary><ol>${cnEx(i, sel).map(e => `<li class="${/FST/.test(e[2]) ? 'fst' : ''}"><span>${esc(e[0])}</span><em>${e[1]} × ${esc(e[2])}</em>${typeof mxLine === 'function' ? mxLine(e[0]) : ''}</li>`).join('')}</ol></details>`).join('')}</div>
    <p class="small muted">Series por semana: ${['pecho', 'espalda', 'hombro', 'pierna', 'femoral', 'gluteo', 'biceps', 'triceps'].filter(g => ws[g]).map(g => `${GROUPS[g]} ${ws[g]}`).join(' · ')}. Si usas la Temporada, suma lo que falte para tu meta de la semana.</p>
    <button class="block" id="cn-go">${act ? (sel === cur ? 'Ya la usas así ✓' : `Pasar a ${CN_ST[sel].n.toLowerCase()}`) : 'Usar esta rutina'}</button>
    ${act ? '' : '<p class="small muted" style="text-align:center;margin:6px 0 0">Tu rutina actual se guarda en Mis rutinas y puedes deshacer.</p>'}
    <div class="ds-h">Qué cambia contra su rutina</div>
    <div class="tp-rules">
      <div><b>Frecuencia</b><small>Él rota cada 8–9 días con muchísimo volumen por sesión. Sin fármacos, la síntesis de proteína vuelve a la normalidad en ~48 h: cada músculo 2 veces por semana crece más.</small></div>
      <div><b>FST-7, una o dos veces por semana</b><small>7 series de 8–12 reps al final, con 30–45 s de descanso; entre series aprieta el músculo. Siempre en máquina o polea. Su creador, Hany Rambod, hoy pone ese máximo porque la mayoría no se recupera de más.</small></div>
      <div><b>Doble progresión</b><small>Cuando llegas al tope de reps en todas las series, sube el peso. La app te lo sugiere en cada serie.</small></div>
      <div><b>Pesado también en definición</b><small>Cambian las series y las calorías, no los pesos.</small></div>
    </div>
    <button class="ghost block" id="cn-x">← ${back ? 'Volver' : 'Cerrar'}</button></div>`, m => {
    $$('[data-cnst]', m).forEach(b => b.onclick = () => openCbNat(back, b.dataset.cnst));
    $$('[data-cnf]', m).forEach(b => b.onclick = () => { const i = Number(b.dataset.cnf), L = cnFst().slice(), k = L.indexOf(i); if (k >= 0) { if (L.length > 1) L.splice(k, 1); } else { L.push(i); if (L.length > 2) L.shift(); } const p = DB.profile, y = m.scrollTop; if (act) { p.cbn.fst = L; cnApplyStage(cur, true); mrRefresh(); } else p.cbn = Object.assign({}, p.cbn, { fst: L }); saveData(); openCbNat(back, sel); $('#modal').scrollTop = y; });
    $('#cn-go', m).onclick = () => {
      if (act && sel === cur) return;
      if (act) cnApplyStage(sel); else cnInstall(sel);
      openCbNat(back, sel);
    };
    if (typeof mxBind === 'function') mxBind(m, () => openCbNat(back, sel));
    $('#cn-x', m).onclick = () => back ? back() : closeModal();
  });
}

window.addEventListener('load', () => {
  // El coach no reemplaza tu CBum natural cada 4 semanas
  if (typeof aiMaybeRefresh === 'function') { const am = aiMaybeRefresh; aiMaybeRefresh = function () { return cnActive() ? false : am.apply(this, arguments); }; }
  // La temporada mueve la etapa
  if (typeof tpSetPhase === 'function') {
    const sp = tpSetPhase; tpSetPhase = function (ph) {
      const r = sp.apply(this, arguments);
      try { const st = CN_FROM_TP[ph]; if (cnActive() && st && cnSt().stage !== st) { cnApplyStage(st, true); setTimeout(() => toast(`CBum natural pasó a ${CN_ST[st].n.toLowerCase()}`), 600); } } catch (e) { console.error(e); }
      return r;
    };
  }
  // FST-7 en la sesión
  if (typeof renderSession === 'function') {
    const rs = renderSession; renderSession = function (s) {
      const r = rs.apply(this, arguments);
      try {
        const root = $('#view-train');
        if (root && s && !$('.cn-fst', root) && sessionExercises(s).some(e => /FST/.test(String(e[2])))) {
          const f = sessionExercises(s).find(e => /FST/.test(String(e[2])));
          const h = `<details class="pn-more cn-fst"><summary>${ico('zap', 16)} FST-7 de hoy: ${esc(f[0])}</summary><p class="small" style="margin:0 0 10px">${f[1]} series de ${esc(String(f[2]).replace(' · FST-7', ''))} reps con 30–45 s de descanso. Entre series estira o aprieta el músculo 10 s. Usa un peso que puedas sostener en todas; si en las primeras 4 llegas al tope de reps, súbelo la próxima vez.</p></details>`;
          const tp = $('.tp-sess', root); if (tp) tp.insertAdjacentHTML('afterend', h); else root.insertAdjacentHTML('afterbegin', h);
        }
      } catch (e) { console.error(e); }
      return r;
    };
  }
  // Puertas de entrada: método CBum, rutinas de atletas, temporada
  const btn = id => `<button class="kit-item" id="${id}">${ico('dumbbell', 22)}<span class="grow"><b>CBum natural · 5 días</b><small>${cnActive() ? 'La estás usando · ' + CN_ST[cnSt().stage].n.toLowerCase() : 'Su estilo para naturales · 4 etapas'}</small></span>${ico('chevron-right', 16)}</button>`;
  if (typeof openCbMethod === 'function') {
    const om = openCbMethod; openCbMethod = function (back) {
      const r = om.apply(this, arguments);
      const x = $('#modal .tp-rules'); if (x && !$('#cn-m')) { x.insertAdjacentHTML('afterend', btn('cn-m')); $('#cn-m').onclick = () => openCbNat(() => openCbMethod(back)); }
      return r;
    };
  }
  if (typeof openAthletes === 'function') {
    const oa = openAthletes; openAthletes = function () {
      const r = oa.apply(this, arguments);
      const box = $('#or-ath-box'); if (box && !$('#cn-a', box)) { const c = $('#cbm-open', box); if (c) c.insertAdjacentHTML('afterend', btn('cn-a')); else box.insertAdjacentHTML('afterbegin', btn('cn-a')); $('#cn-a', box).onclick = () => openCbNat(openAthletes); }
      return r;
    };
  }
  if (typeof openTp === 'function') {
    const ot = openTp; openTp = function () {
      const r = ot.apply(this, arguments);
      const k = $('#modal .kit-list'), t = tpState(); if (k && !$('#cn-t', k) && t && t.goal === 'fisico') { const c = $('#tp-cbm', k); if (c) c.insertAdjacentHTML('afterend', btn('cn-t')); else k.insertAdjacentHTML('afterbegin', btn('cn-t')); $('#cn-t', k).onclick = () => openCbNat(openTp); }
      return r;
    };
  }
});
