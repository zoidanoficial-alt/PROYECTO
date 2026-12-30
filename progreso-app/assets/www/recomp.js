'use strict';
/* =====================================================================
 *  47.1 · Sistema de recomposición corporal (idea de Daniel)
 *  No es otra pantalla ni otra calculadora: un bloque en Hoy que interpreta cómo responde
 *  tu cuerpo en definición: ¿pierdes grasa al ritmo correcto?, ¿proteges músculo?, ¿te recuperas?
 *  Evidencia (resumen del documento "Quema de grasa natural efectiva"):
 *  · Ritmo 0.5–0.7 % del peso por semana conserva músculo (Garthe 2011).
 *  · Proteína 1.6–2.2 g/kg al día (ya la calcula nutri.js).
 *  · NEAT: +1,500–2,000 pasos sobre tu promedio.
 *  · Dormir 5.5 h vs 8.5 h en déficit: −55 % en la parte del peso perdida como grasa, +60 % de masa magra perdida (Nedeltcheva 2010; 10 adultos con sobrepeso, 2 semanas. Wang 2018 no vio diferencia en masa magra).
 *  · Pausas a mantenimiento (diet breaks) tras semanas de déficit (MATADOR).
 *  · Termogénicos: efecto pequeño (30–80 kcal/día). Nunca clembuterol, yohimbina ni sinefrina.
 *  rcAnalyze es pura (pruebas en tests/unit/recomp.test.mjs).
 * ===================================================================== */
const RC_RATE = [0.4, 0.7];          // % de peso por semana ideal (61.0: 0.5–0.7; de ahí a 1 % es rápido. Garthe 2011: a 0.7 % ganaron masa magra; más rápido, no)
const RC_STEPS_ADD = 1500;

/**
 * x: { kg, kgPrev, pct (cambio %/sem; negativo = bajas), weighs, prot, protGoal, protDays,
 *      steps, stepsBase, stepsDays, sleep, sleepDays, weeks, strD, adh, onBreak }
 * → { lines: [{ k, st: 'good'|'warn'|'bad'|'none', t }], next: {k, t}, plan: [], brk: null|{why}, stepsGoal }
 */
function rcAnalyze(x) {
  const lines = [], lose = x.pct == null ? null : -x.pct;
  // Ritmo
  if (lose == null) lines.push({ k: 'rate', st: 'none', t: 'Pésate al menos 3 mañanas por semana para medir tu ritmo.' });
  else if (lose < 0) lines.push({ k: 'rate', st: 'bad', t: 'Tu peso está subiendo: revisa que tus registros estén completos.' });
  else if (lose < 0.25) lines.push({ k: 'rate', st: 'warn', t: 'Ritmo de pérdida lento.' });
  else if (lose < RC_RATE[0]) lines.push({ k: 'rate', st: 'good', t: 'Ritmo algo lento pero válido: conservas músculo.' });
  else if (lose <= RC_RATE[1] + 0.03) lines.push({ k: 'rate', st: 'good', t: 'Ritmo de pérdida adecuado.' });
  else if (lose <= 1) lines.push({ k: 'rate', st: 'warn', t: 'Ritmo rápido: vigila tu fuerza.' });
  else lines.push({ k: 'rate', st: 'bad', t: 'Bajas demasiado rápido: riesgo de perder músculo.' });
  // Proteína
  const pr = x.prot != null && x.protGoal ? x.prot / x.protGoal : null;
  if (pr == null) lines.push({ k: 'prot', st: 'none', t: 'Registra tus comidas para revisar tu proteína.' });
  else if (pr >= 1) lines.push({ k: 'prot', st: 'good', t: 'Proteína cumplida.' });
  else if (pr >= 0.9) lines.push({ k: 'prot', st: 'good', t: 'Proteína prácticamente cumplida.' });
  else if (pr >= 0.75) lines.push({ k: 'prot', st: 'warn', t: 'Te falta algo de proteína.' });
  else lines.push({ k: 'prot', st: 'bad', t: 'Proteína baja: es lo que más protege tu músculo.' });
  // Actividad (NEAT)
  const base = x.stepsBase || x.steps, stepsGoal = base ? Math.round((base + RC_STEPS_ADD) / 100) * 100 : null;
  if (x.steps == null) lines.push({ k: 'steps', st: 'none', t: 'Conecta tu reloj o anota tus pasos para medir tu actividad.' });
  else if (x.steps >= Math.max(10000, stepsGoal || 0) * 0.97) lines.push({ k: 'steps', st: 'good', t: 'Actividad diaria alta.' });
  else lines.push({ k: 'steps', st: 'warn', t: 'Puedes mejorar tu actividad diaria.' });
  // Sueño
  if (x.sleep != null) {
    if (x.sleep < 6.5) lines.push({ k: 'sleep', st: 'bad', t: 'Duermes poco: en déficit pierdes más músculo y menos grasa.' });
    else if (x.sleep < 7.5) lines.push({ k: 'sleep', st: 'warn', t: 'Tu sueño puede mejorar (meta 7.5–8.5 h en cama).' });
    else lines.push({ k: 'sleep', st: 'good', t: 'Sueño suficiente.' });
  }
  // Fuerza
  if (x.strD != null && x.strD < -5) lines.push({ k: 'str', st: 'bad', t: 'Tu fuerza está bajando.' });

  // Pausa a mantenimiento
  let brk = null;
  if (!x.onBreak) {
    const stalled = lose != null && lose < 0.2 && x.weeks >= 4 && (x.adh == null || x.adh >= 70);
    const worn = x.strD != null && x.strD < -5 && x.sleep != null && x.sleep < 7;
    if (x.weeks >= 10) brk = { why: `Llevas ${x.weeks} semanas en déficit.` };
    else if (stalled) brk = { why: 'Tu peso se estancó aunque cumples tu plan.' };
    else if (worn && x.weeks >= 4) brk = { why: 'Tu fuerza baja y duermes poco: señales de fatiga.' };
  }

  // Siguiente objetivo: lo más importante primero
  const has = (k, st) => lines.some(l => l.k === k && (Array.isArray(st) ? st.includes(l.st) : l.st === st));
  let next;
  if (x.onBreak) next = { k: 'break', t: 'Estás en pausa a mantenimiento: come en mantenimiento, entrena igual y sigue pesándote.' };
  else if (has('rate', 'bad') && lose > 1) next = { k: 'rate', t: 'Sube un poco tus calorías: con 0.5–0.7 % por semana pierdes grasa sin sacrificar músculo.' };
  else if (has('prot', ['bad', 'warn'])) next = { k: 'prot', t: `Llega a ${x.protGoal} g de proteína al día: 30–40 g en cada comida.` };
  else if (has('sleep', 'bad')) next = { k: 'sleep', t: 'Duerme al menos 7.5 horas: fija una hora para acostarte y evita cafeína en la tarde.' };
  else if (brk) next = { k: 'break', t: 'Considera una pausa de 1–2 semanas a calorías de mantenimiento.' };
  else if (has('steps', 'warn') && stepsGoal) next = { k: 'steps', t: `Añade ${RC_STEPS_ADD.toLocaleString('es-MX')} pasos a tu promedio diario (meta ${stepsGoal.toLocaleString('es-MX')}) sin incrementar innecesariamente la fatiga del entrenamiento.` };
  else if (has('rate', 'warn') && lose < 0.25) next = { k: 'rate', t: 'Revisa que registres todo lo que comes y suma pasos antes de bajar calorías.' };
  else if (has('rate', 'warn') && lose > RC_RATE[1]) next = { k: 'rate', t: 'Vigila tu fuerza: si baja dos semanas seguidas, come un poco más o quita series, no peso.' };
  else if (has('str', 'bad')) next = { k: 'str', t: 'Conserva el peso en tus series principales aunque bajes volumen.' };
  else if (lose == null || x.prot == null) next = { k: 'data', t: 'Pésate 3 mañanas y registra tus comidas esta semana: con eso te digo cómo vas.' };
  else next = { k: 'keep', t: 'Vas muy bien: mantén el plan esta semana.' };

  // Plan de la semana
  const plan = [];
  if (x.onBreak) plan.push('Come en mantenimiento hasta terminar la pausa.');
  else if (lose != null && lose > 1) plan.push('Sube calorías un poco para bajar a 0.5–0.7 % por semana.');
  plan.push(has('steps', 'good') ? 'Mantener tu actividad diaria.' : 'Incrementar pasos gradualmente.');
  plan.push(has('prot', 'good') ? 'Mantener proteína.' : 'Subir proteína en cada comida.');
  plan.push('Conservar el entrenamiento de fuerza.');
  plan.push(x.sleep != null && x.sleep >= 7.5 ? 'Mantener tu sueño.' : 'Mejorar la regularidad del sueño.');
  return { lines, next, plan, brk, stepsGoal };
}

/* ---------- Datos reales de la app ---------- */
const rcOn = () => (DB.nutri && DB.nutri.mode ? DB.nutri.mode === 'definicion' : DB.profile.phase === 'definicion') && !!DB.profile.onboarded;
const rcAvg = a => a.length ? a.reduce((s, v) => s + v, 0) / a.length : null;
function rcData() {
  const t = todayStr(), d = k => DB.days[addDays(t, -k)] || {};
  const now = weekAvg(t), prev = weekAvg(addDays(t, -7));
  const tr = typeof nTrendOf === 'function' ? nTrendOf(nWeights(21)) : null;
  const pct = tr && tr.span >= 10 ? tr.pctWeek : now && prev && now.n >= 2 && prev.n >= 2 ? (now.avg - prev.avg) / prev.avg * 100 : null;
  const prot = []; for (let i = 1; i <= 7; i++) { const x = typeof nIntake === 'function' ? nIntake(addDays(t, -i)) : null; if (x && x.kcal >= 600) prot.push(x.p); }
  const steps = [], base = [], sleep = [];
  for (let i = 1; i <= 7; i++) { if (d(i).steps) steps.push(d(i).steps); const r = d(i).rec; if (r && r.sleepH != null) sleep.push(r.sleepH); }
  for (let i = 8; i <= 28; i++) if (d(i).steps) base.push(d(i).steps);
  const ph = typeof nPhase === 'function' ? nPhase() : null, s = typeof nState === 'function' ? nState() : {};
  const brk = s.dietBreak || null, weeks = ph ? Math.floor(daysBetween(brk && brk.lastEnd && brk.lastEnd > ph.start ? brk.lastEnd : ph.start, t) / 7) : 0;
  const st = typeof nStrength === 'function' ? nStrength() : null, adh = typeof nAdherence === 'function' ? nAdherence(21) : null;
  return {
    kg: now ? now.avg : null, kgPrev: prev ? prev.avg : null, pct, prot: prot.length >= 3 ? Math.round(rcAvg(prot)) : null, protGoal: targets().protein, protDays: prot.length,
    steps: steps.length >= 3 ? Math.round(rcAvg(steps)) : null, stepsBase: base.length >= 7 ? Math.round(rcAvg(base)) : null, stepsDays: steps.length,
    sleep: sleep.length >= 3 ? Math.round(rcAvg(sleep) * 10) / 10 : null, sleepDays: sleep.length, weeks, strD: st ? st.d : null, adh: adh ? adh.pct : null,
    onBreak: !!(brk && brk.end && brk.end > t)
  };
}

/* ---------- Pausa a mantenimiento ---------- */
function rcBreakStart(weeks) {
  if (!nOn()) { toast('Elige tu meta en Nutrición para usar la pausa'); return; }
  const s = nState(), t = todayStr(), n = nTargets(), deficit = Math.max(0, Math.round(-(n.delta + (n.adj || 0))));   // déficit real (aunque el piso de seguridad lo recorte)
  if (!deficit) { toast('Ya comes en mantenimiento'); return; }
  s.adj = (s.adj || 0) + deficit;
  s.dietBreak = { start: t, end: addDays(t, weeks * 7), add: deficit, lastEnd: (s.dietBreak || {}).lastEnd || null };
  s.log.push({ date: t, delta: deficit, why: ['Pausa a mantenimiento de ' + weeks + ' semana' + (weeks > 1 ? 's' : '')], applied: true, from: n.kcal });
  saveData(); render(currentTab);
  toast(`✓ Pausa de ${weeks} semana${weeks > 1 ? 's' : ''}: ${targets().kcal.toLocaleString('es-MX')} kcal al día`);
}
function rcBreakEnd(auto) {
  const s = nState(), b = s.dietBreak; if (!b || !b.add) return;
  s.adj = (s.adj || 0) - b.add; s.dietBreak = { lastEnd: todayStr() };
  s.log.push({ date: todayStr(), delta: -b.add, why: ['Fin de la pausa a mantenimiento'], applied: true, from: targets().kcal + b.add });
  saveData();
  if (auto) snack('Terminó tu pausa a mantenimiento: regresas a tu déficit', 'Ok', () => {});
  else { render(currentTab); toast('Regresas a tu déficit: ' + targets().kcal.toLocaleString('es-MX') + ' kcal'); }
}

/* ---------- El bloque de Hoy ---------- */
function rcCard() {
  const x = rcData(), a = rcAnalyze(x), f = v => v == null ? '—' : v;
  const dKg = x.kg != null && x.kgPrev != null ? x.kg - x.kgPrev : null;
  const ico2 = { good: '✓', warn: '•', bad: '!', none: '·' };
  const tile = (lab, val, sub, st) => `<div class="rc-t ${st || ''}"><small>${lab}</small><b>${val}</b><span>${sub}</span></div>`;
  const stOf = k => (a.lines.find(l => l.k === k) || {}).st;
  const b = nState().dietBreak;
  return `<section class="rc-card" id="rc-card">
    <div class="rc-h"><div><small>DEFINICIÓN · RECOMPOSICIÓN</small><b>Cómo responde tu cuerpo</b></div>${x.onBreak ? '<em class="rc-pill">En pausa</em>' : x.weeks ? `<em class="rc-pill">Semana ${x.weeks + 1}</em>` : ''}</div>
    <div class="rc-grid">
      ${tile('Promedio de peso', x.kg != null ? fmt(x.kg, 1) + ' kg' : '—', dKg != null ? `${dKg <= 0 ? '−' : '+'}${fmt(Math.abs(dKg), 1)} kg esta semana` : 'Pésate 3 mañanas', '')}
      ${tile('Ritmo de pérdida', x.pct != null ? fmt(Math.abs(x.pct), 2) + ' %' : '—', x.pct != null ? (x.pct <= 0 ? 'del peso corporal / semana' : 'subiendo / semana') : 'Ideal 0.5–0.7 % / semana', stOf('rate'))}
      ${tile('Proteína diaria', x.prot != null ? x.prot + ' g' : '—', `Objetivo: ${f(x.protGoal)} g`, stOf('prot'))}
      ${tile('Actividad diaria', x.steps != null ? x.steps.toLocaleString('es-MX') : '—', x.steps != null ? 'Pasos promedio' : 'Sin pasos registrados', stOf('steps'))}
    </div>
    <div class="rc-sec"><div class="rc-lab">Interpretación</div><ul class="rc-lines">${a.lines.filter(l => l.st !== 'none' || l.k === 'rate' || l.k === 'prot').map(l => `<li class="${l.st}"><i>${ico2[l.st]}</i>${esc(l.t)}</li>`).join('')}</ul></div>
    <div class="rc-next"><div class="rc-lab">Tu siguiente objetivo</div><p>${esc(a.next.t)}</p></div>
    ${x.onBreak ? `<div class="rc-brk on"><b>Pausa a mantenimiento hasta el ${esc(shortDate(b.end))}</b><p>Comes ${targets().kcal.toLocaleString('es-MX')} kcal: ayuda con el hambre y a sostener la dieta. Después regresas solo a tu déficit.</p><button class="ghost" id="rc-brk-end">Terminar la pausa ya</button></div>`
      : a.brk ? `<div class="rc-brk"><b>Recomendación: pausa a mantenimiento</b><p>${esc(a.brk.why)} Es opcional. Comer 1–2 semanas en mantenimiento ayuda con el hambre y a sostener la dieta; no acelera tu metabolismo. Entrenas igual y luego regresas al déficit.</p>
        <div class="rc-acts"><button class="secondary" data-rcbrk="1">1 semana</button><button class="secondary" data-rcbrk="2">2 semanas</button></div></div>` : ''}
    <details class="rc-more"><summary>Plan para esta semana</summary>
      <ul class="rc-plan">${a.plan.map(p => `<li>${esc(p)}</li>`).join('')}</ul>
      <div class="rc-lab" style="margin-top:12px">¿Y los quemadores de grasa?</div>
      <p class="small">Tienen efectos pequeños y ninguno sustituye el déficit. Café, té verde (en infusión, con comida), chile, jengibre y agua suman de <b>30 a 80 kcal al día</b>. La cafeína ayuda a entrenar: máximo 400 mg al día y no en la tarde.</p>
      <p class="small rc-no"><b>No uses</b> clembuterol, yohimbina ni sinefrina (naranja amarga): no hacen perder más grasa en estudios con personas y sí suben el pulso y la presión. El clembuterol además es ilegal fuera del uso médico.</p>
      ${x.onBreak || a.brk || !nOn() ? '' : '<button class="ghost" id="rc-brk-any">Hacer una pausa a mantenimiento</button>'}
    </details>
  </section>`;
}
function rcBind(v) {
  $$('[data-rcbrk]', v).forEach(b => b.onclick = () => rcBreakStart(Number(b.dataset.rcbrk)));
  const e = $('#rc-brk-end', v); if (e) e.onclick = () => rcBreakEnd(false);
  const any = $('#rc-brk-any', v); if (any) any.onclick = () => openModal(`<h3>Pausa a mantenimiento</h3><p class="small muted" style="margin-top:0">1–2 semanas comiendo en tu mantenimiento. Útil después de muchas semanas en déficit, si te estancas o si andas muy cansado.</p>
    <div class="row"><button class="secondary" style="flex:1" data-rcbrk="1">1 semana</button><button class="secondary" style="flex:1" data-rcbrk="2">2 semanas</button></div><button class="ghost block" id="rcb-x" style="margin-top:8px">Cancelar</button>`, m => {
    $$('[data-rcbrk]', m).forEach(b => b.onclick = () => { closeModal(); rcBreakStart(Number(b.dataset.rcbrk)); });
    $('#rcb-x', m).onclick = closeModal;
  });
}
function rcPlace() {
  const v = $('#view-home'); if (!v || $('#rc-card', v) || !rcOn()) return;
  const anchor = $('.od-day', v) || $('.hero', v);
  if (anchor) anchor.insertAdjacentHTML('afterend', rcCard()); else v.insertAdjacentHTML('afterbegin', rcCard());
  rcBind(v);
}

window.addEventListener('load', () => {
  // La pausa termina sola en su fecha
  try { const s = typeof nState === 'function' && DB.nutri ? nState() : null; if (s && s.dietBreak && s.dietBreak.end && s.dietBreak.end <= todayStr()) rcBreakEnd(true); } catch (e) { console.error(e); }
  if (typeof renderHome === 'function') {
    const _rh = renderHome;
    renderHome = function () { const out = _rh.apply(this, arguments); try { rcPlace(); } catch (e) { console.error(e); } return out; };
  }
  if (currentTab === 'home') try { rcPlace(); } catch (e) { console.error(e); }
});
