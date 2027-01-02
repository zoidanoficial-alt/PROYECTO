'use strict';
/* =====================================================================
 *  48.0 · Carga y descarga (las tres formas)
 *  Basado en el informe "Días de carga y descarga en el gimnasio" que compartió el usuario
 *  (consenso Delphi de Bell y col. 2023, encuesta a 246 atletas, Coleman y col. 2024,
 *  Escalante y col. 2021, Campbell y col. 2020 / Peos y col. 2020).
 *
 *  1. ENTRENO · Semana de descarga inteligente
 *     - No por calendario: solo se propone cuando coinciden 2 o más señales (estancado, pesos que se
 *       sienten más pesados, molestia articular repetida, energía/sueño bajos, 6+ semanas seguidas).
 *     - 3 opciones: menos series (la habitual), menos peso (molestias) o descanso activo (fatiga extrema).
 *     - 7 días con fecha de regreso fija, sin perseguir récords. Sirve para gimnasio, CBum y calistenia.
 *  2. DIETA · Descarga = marcar (definición) y carga = volumen
 *     - Marcar: ritmo 0.5–1 %/sem (ya era el de la estrategia), días altos opcionales: 2 días con más
 *       carbohidratos y 5 un poco más bajos, con el MISMO total semanal (no rompe el déficit).
 *     - Volumen: superávit pequeño (0.25–0.5 %/sem) y salida de definición por pasos (+150 kcal por
 *       semana) en vez de saltar de golpe: evita el atracón y el rebote.
 *  3. COMPETENCIA / FOTOS · Carga de carbohidratos: solo guía informativa con checklist y riesgos.
 *     La app NO calcula cortes de agua ni de sodio.
 *  Datos: DB.profile.dlw (descarga activa), DB.profile.dlwHist, DB.profile.dlwSnooze;
 *         DB.nutri.cycle {on, days}, DB.nutri.reverse {start, from, step}.
 * ===================================================================== */

const cdWd = d => (parseDate(d).getDay() + 6) % 7;

/* ---------------------------------------------------------------- *
 *  1. Semana de descarga
 * ---------------------------------------------------------------- */
const DLW_OPT = {
  vol: { n: 'Menos series', ico: 'layers', d: 'La mitad de las series, mismo peso o ~10 % menos, dejando 3–4 reps en reserva.', when: 'Cansancio general, pero buena técnica y sin dolor.' },
  int: { n: 'Menos peso', ico: 'weight', d: 'Tus series de siempre con 15 % menos peso y 3–4 reps en reserva. Técnica limpia.', when: 'Molestias en articulaciones o los pesos se sienten lentos.' },
  act: { n: 'Descanso activo', ico: 'footprints', d: 'Cambia las pesas por caminar, movilidad, yoga o bandas suaves, a tus horas de siempre.', when: 'Fatiga extrema, dormir mal varios días o mucho estrés.' }
};
const dlwState = () => DB.profile.dlw || null;
function dlwActive() {
  const w = dlwState(); if (!w) return null;
  if (todayStr() > w.end) { dlwFinish(true); return null; }
  return w;
}
function dlwLastEnd() { const h = DB.profile.dlwHist || []; return h.length ? h[h.length - 1].end : null; }

/** Semanas seguidas de carga (2 o más entrenos) desde la última descarga. full: las ya terminadas; all: con la que corre. */
function dlwWeeks() {
  const t = todayStr(), last = dlwLastEnd(); let full = 0, all = 0;
  for (let w = 0; w < 16; w++) {
    const wk = weekKey(addDays(t, -7 * w)), n = DB.sessions.filter(s => s.end && weekKey(s.date) === wk).length;
    if (last && wk <= weekKey(last)) break;
    if (n >= 2) { all++; if (w) full++; } else if (w > 0) break;
  }
  return { full, all };
}
/** 61.0 · Descarga programada (opcional): cada 5 o 6 semanas es lo que acostumbran los atletas, no una regla probada.
 *  Con la Temporada de físico encendida no aplica: ella decide al cerrar cada bloque. */
const dlwPlanN = () => tpFisico() ? 0 : b6On() ? 5 : Number(DB.profile.dlwPlan) || 0;
function dlwDue() {
  const N = dlwPlanN(), z = DB.profile.dlwPlanSnz; if (!N || dlwActive() || (z && z > todayStr())) return 0;
  const n = b6On() ? Math.min(b6Week() - 1, dlwWeeks().full) : dlwWeeks().full; return n >= N ? n : 0;
}
/** Señales de fatiga acumulada con el dato que respalda cada una. Una sola mala sesión no cuenta. */
function dlwSignals() {
  const t = todayStr(), out = [];
  // 1. Estancado: ejercicios que llevan 3 semanas sin subir su fuerza estimada
  if (typeof aiStalled === 'function' && typeof trainedExercises === 'function') {
    const st = trainedExercises().filter(ex => { try { return aiStalled(ex); } catch (e) { return false; } });
    if (st.length >= 2) out.push({ k: 'stall', ico: 'trending-up', t: `${st.length} ejercicios llevan 3 semanas sin subir (${st.slice(0, 2).join(', ')})` });
  }
  // 2. Los mismos pesos se sienten más pesados: te sobran menos reps que antes con el mismo peso
  const exs = Array.from(new Set(DB.lifts.filter(l => l.date > addDays(t, -10) && l.rir != null && l.w > 0 && !l.odd).map(l => l.ex)));
  let heavier = 0;
  exs.forEach(ex => {
    const now = DB.lifts.filter(l => l.ex === ex && l.date > addDays(t, -10) && l.rir != null && l.w > 0 && !l.odd);
    const prev = DB.lifts.filter(l => l.ex === ex && l.date <= addDays(t, -10) && l.date > addDays(t, -35) && l.rir != null && l.w > 0 && !l.odd);
    if (now.length < 2 || prev.length < 2) return;
    const avg = (a, k) => a.reduce((s, l) => s + Number(l[k]), 0) / a.length;
    if (avg(now, 'w') >= avg(prev, 'w') * 0.97 && avg(now, 'w') <= avg(prev, 'w') * 1.05 && avg(now, 'rir') <= avg(prev, 'rir') - 1) heavier++;
  });
  if (heavier >= 2) out.push({ k: 'heavy', ico: 'weight', t: `Con el mismo peso te sobran menos reps que hace unas semanas (${heavier} ejercicios)` });
  // 3. Molestia articular repetida (botón "Me duele" o molestias al empezar)
  const painDays = new Set();
  for (let i = 0; i < 14; i++) { const d = addDays(t, -i), e = DB.days[d]; if (e && e.pain && e.pain.length) painDays.add(d); }
  DB.sessions.forEach(s => { if (s.date > addDays(t, -14) && Array.isArray(s.pain) && s.pain.length) painDays.add(s.date); });
  if (painDays.size >= 2) out.push({ k: 'joint', ico: 'bandage', t: `Molestias en ${painDays.size} días de las últimas 2 semanas` });
  // 4. Energía, sueño o estrés malos varios días
  let low = 0;
  for (let i = 0; i < 7; i++) { const r = DB.days[addDays(t, -i)] && DB.days[addDays(t, -i)].rec; if (r && ((r.energy != null && r.energy <= 2) || (r.sleepH != null && r.sleepH < 6) || (r.stress != null && r.stress >= 4))) low++; }
  if (low >= 3) out.push({ k: 'energy', ico: 'moon', t: `${low} de los últimos 7 días con poca energía, poco sueño o mucho estrés` });
  // 5. Dos semanas seguidas rindiendo menos (consenso de entrenadores, Bell 2023)
  const dn = strengthAlerts(); if (dn.length >= 2) out.push({ k: 'drop', ico: 'trending-up', t: `${dn.length} ejercicios llevan 2 semanas seguidas bajando (${dn.slice(0, 2).join(', ')})` });
  // 6. Semanas seguidas entrenando sin descarga
  const weeks = dlwWeeks().all;
  if (weeks >= 6) out.push({ k: 'block', ico: 'calendar', t: `${weeks} semanas seguidas entrenando sin descarga` });
  return out;
}
/** Opción sugerida según las señales (tabla del informe). */
function dlwPick(sig) {
  const k = new Set(sig.map(s => s.k));
  if (k.has('energy') && sig.length >= 3) return 'act';
  if (k.has('joint') || k.has('heavy')) return 'int';   // las molestias mandan
  return 'vol';
}
function dlwStart(opt, why) {
  const t = todayStr(), end = addDays(t, 6);
  DB.profile.dlw = { start: t, end, opt, why: why || [] };
  saveData();
  snack(`Semana de descarga hasta el ${shortDate(end)}. Vuelves a tu bloque el ${shortDate(addDays(end, 1))}.`, 'Deshacer', () => { delete DB.profile.dlw; saveData(); render(currentTab); });
  render(currentTab);
}
function dlwFinish(auto) {
  const w = DB.profile.dlw; if (!w) return;
  DB.profile.dlwHist = (DB.profile.dlwHist || []).concat({ start: w.start, end: auto ? w.end : todayStr(), opt: w.opt });
  delete DB.profile.dlw; saveData();
  if (auto) setTimeout(() => { try { toast('Terminó tu semana de descarga: hoy vuelves a tu bloque normal'); } catch (e) {} }, 400);
}

/* La descarga de la semana manda sobre todo lo demás. */
if (typeof isDeload === 'function') { const b = isDeload; isDeload = function () { return dlwActive() ? true : b(); }; }
if (typeof sessionExercises === 'function') {
  const b = sessionExercises;
  sessionExercises = function (s) {
    const r = b(s), w = dlwActive();
    if (!w || !s || w.opt === 'int' || s.adjust === 'modificar' || s.date < w.start) return r;
    const raw = (s.base || []).concat(s.extra || []);   // la mitad de TUS series, sin restar dos veces si el chequeo ya quitó una
    return r.map((x, i) => s.sets && s.sets[i] != null ? x : [x[0], Math.min(x[1], Math.max(1, Math.ceil((raw[i] ? raw[i][1] : x[1]) / 2)))].concat(x.slice(2)));
  };
}
if (typeof suggestion === 'function') {
  const b = suggestion;
  suggestion = function (ex) {
    const r = b.apply(this, arguments), w = dlwActive();
    if (!r || !w) return r;
    if (w.opt === 'int' && r.a) { const u = unitFor(ex), step = stepFor(ex, u); r.a = Object.assign({}, r.a, { w: Math.max(step, roundTo(r.a.w / 0.9 * 0.85, step)) }); r.why = 'Semana de descarga: 15 % menos peso y 3–4 reps en reserva.'; }
    else if (r.a) r.why = 'Semana de descarga: la mitad de las series, sin llegar al fallo.';
    return r;
  };
}
// Sin récords durante la descarga: no es semana de marcas.
if (typeof checkSetRecords === 'function') { const b = checkSetRecords; checkSetRecords = function (set) { return dlwActive() ? [] : b(set); }; }

/** 52.0: la descarga quita cansancio, no es un disparador de crecimiento (Coleman 2024): se necesita al menos una señal de cansancio real. */
const DLW_TIRED = ['body', 'heavy', 'joint', 'energy', 'drop'];
const dlwNeeded = sig => sig.length >= 2 && sig.some(s => DLW_TIRED.includes(s.k));
function dlwCard() {
  const w = dlwActive();
  if (w) {
    const O = DLW_OPT[w.opt] || DLW_OPT.vol, dayN = daysBetween(w.start, todayStr()) + 1;
    return `<div class="card dlw-card on"><div class="row spread"><h3 style="margin:0">${ico('bed', 20, 'lead')}Semana de descarga</h3><em class="dlw-pill">Día ${dayN} de 7</em></div>
      <p class="dlw-opt">${ico(O.ico, 18)}<span><b>${esc(O.n)}</b><small>${esc(O.d)}</small></span></p>
      <p class="small"><b>Vuelves a tu bloque normal el ${esc(shortDate(addDays(w.end, 1)))}.</b> ${w.opt === 'act' ? 'Hoy: camina 30–45 min, movilidad o yoga suave. Si vas al gym, la app te baja las series a la mitad.' : 'Tus series y pesos sugeridos ya vienen ajustados. No busques récords esta semana.'}</p>
      <details class="dlw-more"><summary>Para que salga bien</summary><ul class="small">
        <li>Baja el esfuerzo de verdad, no solo los kilos: nada de series al fallo.</li>
        <li>No metas ejercicios nuevos (te darían agujetas) ni cambies el volumen por cardio agotador.</li>
        <li>Come y duerme igual que siempre.</li>
        <li>Un dolor agudo o una lesión no es cansancio: si no se quita, consulta a un profesional.</li></ul></details>
      <button class="ghost block" id="dlw-end">Terminar la descarga hoy</button></div>`;
  }
  const due = dlwDue();
  if (due) return `<div class="card dlw-card"><h3 style="margin:0 0 4px">${ico('calendar', 20, 'lead')}Toca tu descarga programada</h3>
    <p class="small" style="margin:0 0 10px">Llevas ${due} semanas de carga. Son 7 días con los mismos ejercicios, la mitad de las series y menos esfuerzo. Sirve para descansar; por sí sola no hace crecer más.</p>
    <button class="block" data-dlw="vol">Empezar hoy</button><div class="grid2" style="margin-top:8px"><button class="secondary" id="dlw-later">Una semana más</button><button class="secondary" id="dlw-open">Otras opciones</button></div></div>`;
  const sig = dlwSignals(), last = dlwLastEnd(), snooze = DB.profile.dlwSnooze;
  if (!sig.length || (last && daysBetween(last, todayStr()) < 21) || (snooze && snooze > todayStr())) return '';
  const tired = sig.find(s => DLW_TIRED.includes(s.k));
  if (!tired) return '';   // solo estancado o solo semanas seguidas: eso no se arregla descansando
  if (sig.length === 1) return `<button class="dlw-soft" id="dlw-open">${ico(sig[0].ico, 18)}<span><b>1 señal de cansancio</b><small>${esc(sig[0].t)}. Aún no toca descarga: si aparece otra, te aviso.</small></span>${ico('chevron-right', 16)}</button>`;
  const pick = dlwPick(sig);
  return `<div class="card dlw-card"><h3 style="margin:0 0 4px">${ico('bed', 20, 'lead')}Tu cuerpo pide una semana de descarga</h3>
    <p class="small muted" style="margin:0 0 8px">Coinciden ${sig.length} señales. Una semana más suave quita el cansancio para que vuelvas a rendir; por sí sola no hace crecer.</p>
    <ul class="dlw-sig">${sig.map(s => `<li>${ico(s.ico, 16)}<span>${esc(s.t)}</span></li>`).join('')}</ul>
    <div class="dlw-opts">${Object.keys(DLW_OPT).map(k => `<button class="dlw-o${k === pick ? ' on' : ''}" data-dlw="${k}">${ico(DLW_OPT[k].ico, 20)}<b>${esc(DLW_OPT[k].n)}</b><small>${esc(DLW_OPT[k].when)}</small>${k === pick ? '<em>Sugerida</em>' : ''}</button>`).join('')}</div>
    <button class="ghost block" id="dlw-snooze">Ahora no (te vuelvo a preguntar en una semana)</button></div>`;
}
function openDlwSheet() {
  const sig = dlwSignals(), pick = dlwPick(sig);
  openModal(`<h3>Semana de descarga</h3>
    <p class="small muted" style="margin-top:0">7 días de entreno más suave sin dejar de ir. Úsala cuando coincidan varias señales, o prográmala si prefieres tener un ritmo fijo.</p>
    ${sig.length ? `<ul class="dlw-sig">${sig.map(s => `<li>${ico(s.ico, 16)}<span>${esc(s.t)}</span></li>`).join('')}</ul>` : '<p class="small">Hoy no veo señales de cansancio en tus datos.</p>'}
    <div class="dlw-opts">${Object.keys(DLW_OPT).map(k => `<button class="dlw-o${sig.length && k === pick ? ' on' : ''}" data-dlw="${k}">${ico(DLW_OPT[k].ico, 20)}<b>${esc(DLW_OPT[k].n)}</b><small>${esc(DLW_OPT[k].d)}</small></button>`).join('')}</div>
    <div class="ds-h">¿Programarla?</div>${tpFisico() ? '<p class="small muted">Tu Temporada ya decide cuándo descargar al cerrar cada bloque.</p>' : b6On() ? '<p class="small muted">Tu plan de 6 semanas ya la trae después de la semana 5.</p>' : `<div class="seg">${[[0, 'Solo por señales'], [5, 'Cada 5 semanas'], [6, 'Cada 6 semanas']].map(([k, n]) => `<button data-dlp="${k}" class="${(DB.profile.dlwPlan || 0) === k ? 'on' : ''}">${n}</button>`).join('')}</div>
    <p class="small muted">Cada 5 o 6 semanas es la costumbre de los atletas, no una regla probada. Te aviso; nunca empieza sola.</p>`}
    <button class="ghost block" id="dlw-x">Cerrar</button>`, m => {
    $$('[data-dlp]', m).forEach(b => b.onclick = () => { DB.profile.dlwPlan = Number(b.dataset.dlp); delete DB.profile.dlwPlanSnz; saveData(); $$('[data-dlp]', m).forEach(x => x.classList.toggle('on', x === b)); render(currentTab); });
    $('#dlw-x', m).onclick = () => closeModal();
    $$('[data-dlw]', m).forEach(b => b.onclick = () => { closeModal(true); dlwStart(b.dataset.dlw, sig.map(s => s.k)); });
  });
}
function dlwBind(v) {
  $$('[data-dlw]', v).forEach(b => b.onclick = () => dlwStart(b.dataset.dlw, dlwSignals().map(s => s.k)));
  const sn = $('#dlw-snooze', v); if (sn) sn.onclick = () => { DB.profile.dlwSnooze = addDays(todayStr(), 7); saveData(); render(currentTab); };
  const lt = $('#dlw-later', v); if (lt) lt.onclick = () => { DB.profile.dlwPlanSnz = addDays(todayStr(), 7); saveData(); render(currentTab); toast('Te aviso otra vez en una semana'); };
  const op = $('#dlw-open', v); if (op) op.onclick = openDlwSheet;
  const en = $('#dlw-end', v); if (en) en.onclick = () => { dlwFinish(false); render(currentTab); toast('Listo: mañana vuelves a tu bloque normal'); };
}

/* ---------------------------------------------------------------- *
 *  2. Marcar (definición) y volumen
 * ---------------------------------------------------------------- */
const CD_STEP = 150;   // kcal mínimas por semana al salir de definición (llegas a tu objetivo en máximo 4 semanas)
/** Días altos: por defecto tus 2 días de pierna (o los 2 entrenos más pesados) de tu semana. */
function cdHighDays() {
  const s = nState(); if (s.cycle && Array.isArray(s.cycle.days) && s.cycle.days.length) return s.cycle.days;
  const plan = planBase(), days = [];
  plan.forEach((id, k) => { const w = workoutById(id); if (w && w.ex.some(e => exInfo(e[0]).g === 'pierna' || exInfo(e[0]).g === 'gluteo')) days.push(k); });
  plan.forEach((id, k) => { if (id && !days.includes(k)) days.push(k); });
  const out = days.slice(0, 2);
  return out.length === 2 ? out.sort() : [5, 6];
}
function cdAdjust(n) {
  const s = nState(), t = todayStr();
  // Salida de definición por pasos
  if (s.reverse && n.mode !== 'definicion') {
    const r = s.reverse, wk = Math.floor(daysBetween(r.start, t) / 7), k = r.from + r.step * (wk + 1);
    if (k < n.kcal - 20) {
      const cut = n.kcal - Math.round(k / 10) * 10;
      const carbs = Math.max(0, n.carbs - Math.round(cut / 4)), fat = carbs > 0 ? n.fat : Math.max(Math.round(0.6 * currentWeight()), n.fat - Math.round((cut - n.carbs * 4) / 9));
      n = Object.assign({}, n, { kcal: n.kcal - cut, carbs, fat, rev: { wk: wk + 1, of: Math.max(wk + 1, Math.ceil((n.kcal - r.from) / r.step)), to: n.kcal, step: r.step } });
    } else { delete s.reverse; }
  }
  // Días altos en definición (mismo total semanal)
  if (n.mode === 'definicion' && s.cycle && s.cycle.on && !(s.dietBreak && s.dietBreak.end > t)) {
    const kg = currentWeight(), hi = cdHighDays(), isHi = hi.includes(cdWd(t));
    const floor = Math.max(n.bmr || 0, typeof fem === 'function' && fem() ? 1200 : 1500);
    let extra = Math.max(0, Math.min(600, (Math.round(4.5 * kg) - n.carbs) * 4)), low = Math.round(extra * hi.length / (7 - hi.length));
    if (n.kcal - low < floor) { low = Math.max(0, n.kcal - floor); extra = Math.round(low * (7 - hi.length) / hi.length); }
    if (extra >= 100) {
      const dk = isHi ? extra : -low;
      n = Object.assign({}, n, { kcal: Math.round((n.kcal + dk) / 10) * 10, carbs: Math.max(0, n.carbs + Math.round(dk / 4)), cyc: { hi: isHi, extra, low, days: hi, base: n.kcal } });
    } else n = Object.assign({}, n, { cyc: { off: true } });
  }
  return n;
}
if (typeof nTargets === 'function') { const b = nTargets; nTargets = function () { const n = b(); try { return cdAdjust(n); } catch (e) { return n; } }; }
if (typeof nStartPhase === 'function') {
  const b = nStartPhase;
  nStartPhase = function (mode, why) {
    const s = nState(), was = s.mode, t0 = was === 'definicion' ? nTargets() : null, k0 = t0 ? (t0.cyc && t0.cyc.base) || t0.kcal : null;
    b(mode, why);
    if (was === 'definicion' && mode !== 'definicion' && k0) {
      const goal = nTargets().kcal;
      if (goal - k0 > CD_STEP + 50) { s.reverse = { start: todayStr(), from: k0, step: Math.max(CD_STEP, Math.ceil((goal - k0) / 4 / 10) * 10) }; saveData(); }
    }
    if (mode === 'definicion') { delete s.reverse; saveData(); }
  };
}

function cdChip() {
  if (!nOn()) return '';
  const n = targets(); if (!n.n) return '';
  const x = n.n;
  if (x.rev) return `<div class="cy-chip">${ico('trending-up', 16)}<span><b>Subiendo por pasos · semana ${x.rev.wk} de ${x.rev.of}</b><small>${x.kcal.toLocaleString('es-MX')} kcal hoy, +${x.rev.step} cada semana hasta ${x.rev.to.toLocaleString('es-MX')}. Así sales de definición sin rebote.</small></span></div>`;
  if (x.cyc && !x.cyc.off) return `<div class="cy-chip${x.cyc.hi ? ' hi' : ''}">${ico(x.cyc.hi ? 'zap' : 'flame', 16)}<span><b>${x.cyc.hi ? 'Día alto en carbohidratos' : 'Día bajo'}</b><small>${x.cyc.hi ? `+${x.cyc.extra} kcal en carbohidratos para entrenar fuerte. Tu total de la semana no cambia.` : `${x.cyc.low} kcal menos que tu promedio para compensar tus 2 días altos.`}</small></span></div>`;
  return '';
}
function cdPhaseCard() {
  if (!nOn()) return '';
  const s = nState(), n = nTargets(), kg = currentWeight();
  const head = `<div class="row spread"><h3 style="margin:0">${ico('refresh-cw', 20, 'lead')}Carga y descarga</h3><button class="ghost" id="cy-guide">Guía</button></div>`;
  if (s.mode === 'definicion') {
    const on = !!(s.cycle && s.cycle.on), hi = cdHighDays(), rate = Math.max(0.5, Math.min(1, s.rate || N_RATE.definicion.def));
    return `<div class="card cy-card">${head}
      <p class="cy-lead"><b>Descarga = marcar.</b> Bajas ${fmt(rate, 1)} % de tu peso por semana (≈ ${fmt(kg * rate / 100, 2)} kg). Lo ideal es 0.5–0.7 %: así conservas músculo y fuerza. Hasta 1 % ya es rápido.</p>
      <label class="cy-tog"><input type="checkbox" id="cy-cyc" ${on ? 'checked' : ''}><span><b>Días altos en carbohidratos</b><small>2 días con más carbohidratos (≈ 4.5 g/kg) y 5 un poco más bajos. El total de la semana es el mismo: no rompe tu déficit. Ayuda con el hambre y a entrenar fuerte; no quema más grasa. Con diabetes, consúltalo antes.</small></span></label>
      ${on ? `<div class="cy-days">${WEEKDAYS.map((d, k) => `<button data-cyd="${k}" class="${hi.includes(k) ? 'on' : ''}">${d.slice(0, 3)}</button>`).join('')}</div><p class="small muted" style="margin:4px 0 0">Elige 2: lo ideal son tus días de pierna o los más pesados.${n.cyc && n.cyc.off ? ' Hoy tus calorías ya están en el mínimo seguro, así que no hay margen para días altos.' : ''}</p>` : ''}
      <p class="small muted" style="margin-top:10px">¿Muchas semanas en déficit o mucho cansancio? Usa la <b>pausa a mantenimiento</b> de 1–2 semanas.</p>
      ${typeof rcBreakStart === 'function' && !(s.dietBreak && s.dietBreak.end > todayStr()) ? '<button class="secondary block" id="cy-brk">Pausa a mantenimiento</button>' : ''}</div>`;
  }
  if (s.mode === 'volumen') {
    const exp = nExp(), rate = N_RATE.volumen[exp] || 0.3, raw = n.delta || 0;
    const tr = typeof nTrendOf === 'function' ? nTrendOf(nWeights(21)) : null, fast = tr && tr.span >= 13 && tr.pctWeek > N_RATE.volumen.range[1] * 1.4;
    return `<div class="card cy-card">${head}
      <p class="cy-lead"><b>Carga = volumen.</b> Superávit de ${raw > 0 ? '+' + raw : raw} kcal para subir ${fmt(rate, 2)} % por semana (≈ ${fmt(kg * rate / 100 * 4.3, 1)} kg al mes). Es lo que tu músculo puede usar según tu experiencia.</p>
      <ul class="small cy-list"><li>Más rápido que 0.5 % por semana casi siempre es grasa, no músculo.</li><li>Los carbohidratos son combustible, no músculo: con las mismas calorías y proteína, comer más de ellos no hace crecer más.</li><li>Cierra el volumen en 12–24 semanas o si tu cintura sube más de 4 cm.</li></ul>
      ${n.rev ? `<div class="cy-chip">${ico('trending-up', 16)}<span><b>Subiendo por pasos · semana ${n.rev.wk} de ${n.rev.of}</b><small>Vienes de definición: +${n.rev.step} kcal cada semana hasta tu superávit. Evita el rebote y el atracón.</small></span></div><button class="ghost block" id="cy-rev-skip">Ir directo a mi objetivo</button>` : ''}
      ${fast ? `<div class="status warn"><b>Subes ${fmt(tr.pctWeek, 2)} % por semana</b>Es más de lo que el músculo aprovecha. Bajar 150 kcal mantiene la ganancia con menos grasa.</div><button class="secondary block" id="cy-slow">Bajar 150 kcal</button>` : ''}</div>`;
  }
  return `<div class="card cy-card">${head}<p class="small" style="margin:6px 0 0">En la dieta, <b>descarga</b> es marcar (definición) y <b>carga</b> es volumen. Cambia tu estrategia arriba cuando quieras; si vienes de definición, la app sube tus calorías por pasos.</p></div>`;
}
function cdBind(v) {
  const s = nState();
  const g = $('#cy-guide', v); if (g) g.onclick = openCydGuide;
  const c = $('#cy-cyc', v); if (c) c.onchange = () => { s.cycle = Object.assign(s.cycle || {}, { on: c.checked }); saveData(); renderFood(); };
  $$('[data-cyd]', v).forEach(b => b.onclick = () => {
    const k = Number(b.dataset.cyd); let d = cdHighDays().slice();
    if (d.includes(k)) d = d.filter(x => x !== k); else { d.push(k); if (d.length > 2) d.shift(); }
    if (d.length < 2) { toast('Elige 2 días altos'); s.cycle = Object.assign(s.cycle || {}, { days: d.length ? d : null }); }
    else s.cycle = Object.assign(s.cycle || {}, { days: d.sort() });
    saveData(); renderFood();
  });
  const br = $('#cy-brk', v); if (br) br.onclick = () => rcBreakStart(1);
  const sk = $('#cy-rev-skip', v); if (sk) sk.onclick = () => { delete s.reverse; saveData(); renderFood(); toast('Listo: ya comes tu superávit completo'); };
  const sl = $('#cy-slow', v); if (sl) sl.onclick = () => { nApply(-150, ['Volumen: subías más rápido de lo que el músculo aprovecha']); renderFood(); toast('Bajé 150 kcal'); };
}

/* ---------------------------------------------------------------- *
 *  3. Guía: las tres formas de carga y descarga
 * ---------------------------------------------------------------- */
function openCydGuide() {
  openModal(`<div class="cyd"><h3>Carga y descarga</h3>
    <p class="small muted" style="margin-top:0">En el gym se usa para tres cosas distintas. No las mezcles.</p>
    <details class="cyd-s" open><summary>${ico('dumbbell', 18)}<b>1. En el entreno</b></summary>
      <p class="small"><b>Carga</b> son tus semanas de trabajo duro. <b>Descarga</b> es una semana más suave (5–7 días) para quitar el cansancio acumulado y seguir subiendo.</p>
      <ul class="small"><li><b>No es obligatoria.</b> Si tus pesos suben y tienes energía, puedes seguir. En un estudio de 2024, parar una semana completa frenó un poco la fuerza y no cambió el músculo. En otro de 2026, con 19 principiantes, una semana ligera no frenó el progreso, pero tampoco dio ganancia extra.</li>
      <li><b>¿Prefieres un ritmo fijo?</b> Prográmala cada 5 o 6 semanas, como acostumbran muchos atletas. Está en "Ver mis señales".</li>
      <li><b>Sí cuando coinciden señales:</b> pesos que se sienten más pesados, molestias que no se van o varios días con poca energía o dos semanas seguidas rindiendo menos. Estar estancado sin cansancio no se arregla descansando: revisa la causa.</li>
      <li><b>Cómo:</b> la mitad de las series, o 10–20 % menos peso con 3–4 reps en reserva, o descanso activo. Sin récords y con fecha de regreso.</li></ul>
      <button class="secondary block" id="cyd-dlw">Ver mis señales</button></details>
    <details class="cyd-s"><summary>${ico('utensils', 18)}<b>2. En tu dieta</b></summary>
      <p class="small"><b>Descarga = marcar (definición).</b> Lo ideal es bajar 0.5–0.7 % de tu peso por semana con proteína alta; si tu fuerza cae, quédate cerca de 0.5 %. Puedes usar 2 días altos en carbohidratos a la semana con el mismo total, o una pausa de 1–2 semanas en mantenimiento.</p>
      <p class="small"><b>Carga = volumen.</b> Subes 0.25–0.5 % por semana con un superávit pequeño. Al salir de definición, sube tus calorías por pasos (+150 a +250 por semana, en máximo 4 semanas): saltar de golpe trae atracón y rebote.</p>
      <button class="secondary block" id="cyd-food">Ir a mi estrategia</button></details>
    <details class="cyd-s"><summary>${ico('trophy', 18)}<b>3. Para competir o una sesión de fotos</b></summary>
      <p class="small"><b>Si tienes diabetes, usas insulina o tienes problemas de riñón, no lo hagas sin tu médico.</b> La <b>carga de carbohidratos</b> llena el músculo de glucógeno (cada gramo guarda 3–4 g de agua) para verse más lleno unos días. <b>No quema grasa ni crea músculo</b> y solo sirve si ya estás muy marcado: tu definición depende de las 8–22 semanas anteriores.</p>
      <table class="small hx-tbl cyd-t"><tbody>
        <tr><td>Días 7 a 4 antes</td><td>Vaciado: carbohidratos bajos (~1 g/kg), proteína y grasa más altas.</td></tr>
        <tr><td>Días 3 y 2 antes</td><td>Carga: 5–9 g/kg según tolerancia, grasa baja, alimentos de poco residuo (arroz blanco, papa, pan blanco, plátano).</td></tr>
        <tr><td>12–24 h antes</td><td>Ajuste suave según cómo te ves. Sin entrenos pesados; solo bombeo ligero.</td></tr></tbody></table>
      <ul class="small"><li><b>Ensáyalo semanas antes</b> y no estrenes alimentos la última semana.</li>
      <li><b>No quites la sal</b> durante la carga y bebe tu agua normal (30–40 ml/kg).</li>
      <li>Fibra baja (10–13 g) solo los últimos 2–5 días.</li>
      <li>Juzga con peso, cintura y fotos con la misma luz, no con una sola foto.</li></ul>
      <div class="status warn"><b>Riesgos reales</b>Cortar agua o sal, usar diuréticos o insulina, o darse un atracón después de competir ha causado parálisis, rabdomiólisis e hiponatremia. FIERRO no calcula cortes de agua ni de sodio. Hazlo solo con un profesional.</div></details>
    <p class="small muted">Fuente: informe "Días de carga y descarga en el gimnasio" (Bell y col. 2023; Coleman y col. 2024; Pancar y col. 2026, Scientific Reports; Escalante y col. 2021; Campbell y col. 2020). Informativo, no sustituye a un profesional.</p>
    <button class="ghost block" id="cyd-x">Cerrar</button></div>`, m => {
    $('#cyd-x', m).onclick = () => closeModal();
    $('#cyd-dlw', m).onclick = () => { closeModal(true); openDlwSheet(); };
    $('#cyd-food', m).onclick = () => { closeModal(true); nutTab = 'estr'; showTab('food'); window.scrollTo(0, 0); };
  });
}
if (typeof APR_ITEMS === 'object') APR_ITEMS.splice(1, 0, ['cyd', 'refresh-cw', 'Carga y descarga', 'Descarga de entreno, marcar, volumen y competencia']);

/* ---------------------------------------------------------------- *
 *  Integración en las pantallas
 * ---------------------------------------------------------------- */
window.addEventListener('load', () => {
  if (typeof openAprende === 'function') {
    const b = openAprende;
    openAprende = function () { b.apply(this, arguments); const x = document.querySelector('[data-apr="cyd"]'); if (x) x.onclick = () => { closeModal(true); openCydGuide(); }; };
  }
  const rt = renderTrain;
  renderTrain = function () {
    rt.apply(this, arguments);
    try {
      const pl = typeof planState === 'function' ? planState() : null, v = $('#view-train');
      if (!v || activeSession() || (typeof RUN === 'object' && RUN.st) || (pl && !['gym', 'cali'].includes(pl.disc))) return;
      const html = dlwCard(); if (!html) return;
      const after = $('.cl-card', v) || $('#qs-go', v) || $('.pn-head', v);
      if (after) after.insertAdjacentHTML('afterend', html); else v.insertAdjacentHTML('afterbegin', html);
      dlwBind(v);
    } catch (e) { console.warn(e); }
  };
  if (typeof nuHoyTop === 'function') { const b = nuHoyTop; nuHoyTop = function () { const h = b.apply(this, arguments); try { return h + cdChip(); } catch (e) { return h; } }; }
  const rf = renderFood;
  renderFood = function () {
    rf.apply(this, arguments);
    try {
      if (nutTab !== 'estr' || !nOn()) return;
      const v = $('#view-food'); if (!v || $('.cy-card', v)) return;
      const html = cdPhaseCard(), anchor = $('.nu-strat', v);   // justo debajo de "Mi estrategia"
      if (anchor) anchor.insertAdjacentHTML('afterend', html); else (v.lastElementChild || v).insertAdjacentHTML('beforeend', html);
      cdBind(v);
    } catch (e) { console.warn(e); }
  };
});
