'use strict';
/* =====================================================================
 *  47.9 · Calistenia en Planet Fitness (desde cero)
 *  Basado en el informe "Frecuencia y recuperación en calistenia" que compartió el usuario:
 *  - Lo que hace crecer es el volumen semanal (10+ series por músculo), no cuántos días entrenas.
 *  - Practicar un gesto más veces a la semana da más fuerza y técnica (por eso hay día técnico).
 *  - La mayoría de las series con 1–3 repeticiones en reserva; nunca al fallo todos los días.
 *  - El tendón es lo más lento: 0–24 h se degrada, 36–72 h se fortalece. Pesado en el mismo
 *    patrón con al menos ~48 h entre medio.
 *  - Descarga periódica bajando 30–50 % el volumen; molestia en codo/hombro/muñeca → día técnico.
 *  Todo con el equipo de Planet Fitness: máquina de dominadas y fondos asistidos, barra del Smith
 *  para el remo invertido, bancos, zona PF 360 (barra y TRX). Progresa por variantes, no por kilos.
 *  Datos: DB.profile.cali = { days, step: {patrón: índice}, at, prevPlan, prevRoutine }.
 * ===================================================================== */

/* Ejercicios que faltaban para las escaleras */
[
  ['Negativas de dominada', 'espalda', 'c', 'jalon', 'fija', 1, 'pullup'],
  ['Remo en TRX', 'espalda', 'c', 'remo', 'fija', 1, 'row'],
  ['Remo invertido pies elevados', 'espalda', 'c', 'remo', 'fija', 1, 'row'],
  ['Lagartijas declinadas (pies en banco)', 'pecho', 'c', 'empuje-h', 'corporal', 1, 'bench'],
  ['Lagartijas arquero', 'pecho', 'c', 'empuje-h', 'corporal', 1, 'bench'],
  ['Fondos en paralelas', 'pecho', 'c', 'fondos', 'fija', 1, 'dip'],
  ['Sentadilla búlgara sin peso', 'pierna', 'c', 'zancada', 'corporal', 1, 'squat'],
  ['Sentadilla a una pierna a banco', 'pierna', 'c', 'sentadilla', 'corporal', 1, 'squat'],
  ['Hollow hold', 'abdomen', 'a', 'abdomen', 'corporal', 1, 'abs'],
  ['L-sit en banco o paralelas', 'abdomen', 'a', 'abdomen', 'fija', 1, 'abs'],
  ['Elevaciones de rodillas colgado', 'abdomen', 'a', 'abdomen', 'fija', 1, 'abs']
].forEach(([n, g, t, p, e, pf, icon]) => { if (!EX[n]) EX[n] = { g, t, p, e, pf: !!pf, icon }; });

Object.assign(HOWTO_EX, {
  'Negativas de dominada': [['Sube a la barra con un banco o un saltito hasta tener la barbilla arriba.', 'Baja lo más lento que puedas (4–5 s) hasta estirar los brazos.', 'Vuelve a subir con el banco; no jales.'], 'Dejarse caer al final o encoger los hombros.'],
  'Remo en TRX': [['Agarra las asas del TRX y camina los pies hacia adelante: más inclinado = más difícil.', 'Cuerpo recto como plancha, jala el pecho hacia las manos.', 'Baja controlado hasta estirar los brazos.'], 'Dejar caer la cadera.'],
  'Remo invertido pies elevados': [['Barra del Smith a la altura de la cadera; pies sobre un banco.', 'Cuerpo recto, jala el pecho a la barra juntando escápulas.', 'Baja en 2 s hasta estirar los brazos.'], 'Jalar con el cuello o doblar la cadera.'],
  'Lagartijas declinadas (pies en banco)': [['Pies en el banco, manos en el suelo un poco más abiertas que los hombros.', 'Baja la cara entre las manos con los codos a ~45°.', 'Empuja hasta estirar sin hundir la cadera.'], 'Arquear la espalda baja.'],
  'Lagartijas arquero': [['Manos muy abiertas.', 'Baja hacia un lado doblando ese brazo; el otro queda casi estirado.', 'Sube y alterna el lado.'], 'Girar la cadera o bajar a medias.'],
  'Fondos en paralelas': [['Brazos estirados en las paralelas (o las asas de la máquina asistida en 0), hombros abajo.', 'Baja hasta que el codo quede a ~90°, pecho un poco al frente.', 'Empuja hasta estirar.'], 'Bajar de más con dolor de hombro o encogerse.'],
  'Sentadilla búlgara sin peso': [['Empeine de atrás sobre un banco, pie de adelante a un paso largo.', 'Baja recto hasta que la rodilla de atrás casi toque el suelo.', 'Sube empujando con el talón de adelante.'], 'Rodilla de adelante hacia adentro.'],
  'Sentadilla a una pierna a banco': [['De pie frente a un banco, una pierna estirada al frente.', 'Baja en 3 s con una pierna hasta sentarte en el banco.', 'Sube con la misma pierna sin impulso.'], 'Dejarse caer en el banco.'],
  'Hollow hold': [['Boca arriba, espalda baja pegada al suelo.', 'Sube hombros y piernas estiradas unos centímetros, brazos junto a las orejas.', 'Aguanta respirando; si se despega la espalda, dobla rodillas.'], 'Arquear la espalda baja.'],
  'L-sit en banco o paralelas': [['Manos a los lados de la cadera sobre dos bancos o paralelas, brazos estirados.', 'Empuja el suelo, hombros abajo, y sube las piernas (dobladas al principio).', 'Aguanta los segundos que puedas sin perder la postura.'], 'Doblar los codos o subir los hombros.'],
  'Elevaciones de rodillas colgado': [['Cuelga de la barra con hombros activos.', 'Sube las rodillas al pecho sin balanceo.', 'Baja en 2 s.'], 'Columpiarse.']
});

/* Escaleras: de lo más fácil a lo más difícil. [ejercicio, reps/segundos, dónde está en PF] */
const CALI_LAD = {
  tv: { n: 'Dominada', ico: 'trending-up', steps: [
    ['Colgado en barra con retracción escapular', '20–30 s', 'Barra de la zona PF 360 o de la máquina asistida'],
    ['Dominadas asistidas (máquina)', '6–10', 'Máquina de dominadas y fondos asistidos: más contrapeso = más fácil'],
    ['Negativas de dominada', '3–5', 'Barra de la zona 360 con un banco abajo'],
    ['Dominadas / chin-ups', '3–8', 'Barra de la zona 360']] },
  th: { n: 'Remo', ico: 'rotate-ccw', steps: [
    ['Remo en TRX', '8–12', 'TRX de la zona PF 360'],
    ['Remo invertido', '6–12', 'Barra del Smith a la altura de la cadera'],
    ['Remo invertido pies elevados', '6–10', 'Barra del Smith + un banco para los pies']] },
  eh: { n: 'Lagartija', ico: 'activity', steps: [
    ['Lagartijas inclinadas (manos en banco)', '8–15', 'Cualquier banco plano'],
    ['Lagartijas', '6–15', 'En el suelo, en la zona de estiramiento'],
    ['Lagartijas declinadas (pies en banco)', '6–12', 'Pies sobre un banco'],
    ['Lagartijas arquero', '4–8 por lado', 'En el suelo']] },
  fo: { n: 'Fondo', ico: 'zap', steps: [
    ['Fondos asistidos (máquina)', '6–10', 'Máquina de dominadas y fondos asistidos'],
    ['Fondos en banco', '8–15', 'Un banco plano'],
    ['Fondos en paralelas', '3–8', 'Paralelas de la zona 360 o las asas de la máquina asistida en 0']] },
  pi: { n: 'Pierna', ico: 'footprints', steps: [
    ['Sentadilla sin peso', '12–20', 'Donde sea'],
    ['Zancadas sin peso', '8–12 por pierna', 'Donde sea'],
    ['Sentadilla búlgara sin peso', '8–12 por pierna', 'Un banco atrás'],
    ['Sentadilla a una pierna a banco', '5–8 por pierna', 'Un banco atrás']] },
  po: { n: 'Glúteo', ico: 'flame', steps: [
    ['Puente de glúteo', '12–20', 'En el suelo'],
    ['Puente de glúteo a una pierna', '8–12 por pierna', 'En el suelo o con la espalda en un banco']] },
  co: { n: 'Core', ico: 'target', steps: [
    ['Plancha', '20–40 s', 'En el suelo'],
    ['Hollow hold', '15–30 s', 'En el suelo'],
    ['Elevaciones de rodillas colgado', '8–12', 'Barra de la zona 360 o la silla romana'],
    ['L-sit en banco o paralelas', '10–20 s', 'Dos bancos juntos o paralelas']] }
};
const CALI_ORDER = ['tv', 'th', 'eh', 'fo', 'pi', 'po', 'co'];

/* Días. Cada bloque: [patrón, series, descanso, técnico?] */
const CALI_DAYS = {
  A: { n: 'Calistenia · Cuerpo completo A', b: [['tv', 3, 120], ['eh', 3, 90], ['pi', 3, 90], ['co', 3, 60]] },
  B: { n: 'Calistenia · Cuerpo completo B', b: [['th', 3, 90], ['fo', 3, 120], ['po', 3, 60], ['co', 2, 60]] },
  C: { n: 'Calistenia · Cuerpo completo C', b: [['tv', 3, 120], ['fo', 3, 120], ['pi', 3, 90], ['th', 2, 90]] },
  jal: { n: 'Calistenia · Tracción', b: [['tv', 4, 120], ['th', 3, 90], ['co', 3, 60]] },
  emp: { n: 'Calistenia · Empuje', b: [['eh', 4, 90], ['fo', 3, 120], ['co', 2, 60]] },
  pie: { n: 'Calistenia · Pierna y core', b: [['pi', 4, 90], ['po', 3, 60], ['co', 3, 60]] },
  tec: { n: 'Calistenia · Día técnico (fácil)', b: [['tv', 3, 60, 1], ['eh', 3, 60, 1], ['th', 2, 60, 1], ['co', 2, 45, 1]] },
  full: { n: 'Calistenia · Cuerpo completo', b: [['tv', 3, 120], ['eh', 3, 90], ['pi', 3, 90], ['th', 2, 90]] }
};
const CALI_PLAN = {
  3: { days: ['A', 'B', 'C'], wd: [0, 2, 4], txt: 'Lunes, miércoles y viernes: cuerpo completo. Cada patrón 2–3 veces por semana con 48 h para que el tendón se recupere.' },
  5: { days: ['jal', 'emp', 'pie', 'tec', 'full'], wd: [0, 1, 2, 3, 4], txt: 'Lunes tracción, martes empuje, miércoles pierna, jueves día técnico (fácil, lejos del fallo) y viernes cuerpo completo. Sábado y domingo descansas.' }
};

const caliOn = () => { const pl = typeof planState === 'function' ? planState() : null; return !!(pl && pl.disc === 'cali'); };
const caliSt = () => DB.profile.cali || null;
function caliStepEx(k, st) { const L = CALI_LAD[k].steps; return L[Math.max(0, Math.min(L.length - 1, (st || caliSt()).step[k] || 0))]; }
function caliTop(reps) { const all = String(reps).match(/\d+/g) || []; return Number(all[1] || all[0] || 0); }
/* Si tu club no tiene el equipo de ese escalón (p. ej. la máquina asistida), usa el más cercano que sí. */
function caliPick(k, st) {
  const L = CALI_LAD[k].steps, i = Math.max(0, Math.min(L.length - 1, st.step[k] || 0));
  const ok = j => typeof hasEquip !== 'function' || hasEquip(L[j][0]);
  for (let d = 0; d < L.length; d++) { if (i - d >= 0 && ok(i - d)) return L[i - d]; if (i + d < L.length && ok(i + d)) return L[i + d]; }
  return L[i];
}

/* Arma los entrenos con el escalón actual de cada patrón y los pone en tu semana. */
function caliBuild() {
  const st = caliSt(), P = CALI_PLAN[st.days] || CALI_PLAN[3];
  DB.workouts = DB.workouts.filter(w => !w.cali);
  const ids = P.days.map(d => {
    const D = CALI_DAYS[d], ex = D.b.map(([k, sets, rest, tec]) => {
      const [n, reps] = caliPick(k, st);
      return [n, sets, tec ? 'mitad de tu máx' : reps, rest];
    });
    const w = { id: uid(), name: D.n, ex, cali: d, auto: true }; DB.workouts.push(w); return w.id;
  });
  const plan = Array(7).fill(null); P.wd.forEach((d, i) => { plan[d] = ids[i]; });
  DB.plan = plan; DB.profile.routine = 'custom';
  saveData();
}

function caliInstall(days, step) {
  const p = DB.profile, prev = caliSt();
  p.cali = { days, step, at: todayStr(), prevPlan: prev ? prev.prevPlan : (DB.plan || []).slice(), prevRoutine: prev ? prev.prevRoutine : p.routine };
  caliBuild();
}

/* Al volver a otra disciplina, regresa tu rutina de antes. */
function caliRestore() {
  const st = caliSt(); if (!st) return;
  DB.workouts = DB.workouts.filter(w => !w.cali);
  if (st.prevPlan) DB.plan = st.prevPlan.map(id => id && DB.workouts.some(w => w.id === id) ? id : null);
  if (st.prevRoutine) DB.profile.routine = st.prevRoutine;
  delete DB.profile.cali; saveData();
}

/* ¿Ya dominas el escalón? Dos sesiones distintas con todas las series en el tope del rango. */
function caliReady(k) {
  const st = caliSt(); if (!st) return false;
  const L = CALI_LAD[k].steps, i = st.step[k] || 0; if (i >= L.length - 1) return false;
  const [n, reps] = L[i], top = caliTop(reps); if (!top) return false;
  const by = {}; DB.lifts.filter(l => l.ex === n && l.date >= (st.stepAt && st.stepAt[k] || st.at)).forEach(l => { (by[l.sid || l.date] = by[l.sid || l.date] || []).push(Number(l.r) || 0); });
  return Object.values(by).filter(rs => rs.length >= 2 && Math.min(...rs) >= top).length >= 2;
}
function caliMove(k, d) {
  const st = caliSt(), L = CALI_LAD[k].steps, i = Math.max(0, Math.min(L.length - 1, (st.step[k] || 0) + d));
  if (i === (st.step[k] || 0)) return;
  st.step[k] = i; st.stepAt = Object.assign(st.stepAt || {}, { [k]: todayStr() });
  caliBuild(); renderTrain();
  toast(d > 0 ? `Subiste: ${L[i][0]}` : `Ahora: ${L[i][0]}`);
}

/* ---------- Configuración: prueba de 30 segundos ---------- */
function openCaliSetup(after) {
  const cur = caliSt(), A = { days: cur ? cur.days : 3, push: null, pull: null, legs: null };
  const q = (id, t, opts) => `<p class="cl-q">${t}</p><div class="cl-seg" data-cq="${id}">${opts.map(([v, l]) => `<button data-cv="${v}">${esc(l)}</button>`).join('')}</div>`;
  openModal(`<div class="cl-setup"><div class="row spread"><h3 style="margin:0">Calistenia en Planet Fitness</h3><button class="ghost" id="cl-x">Cerrar</button></div>
    <p class="small muted" style="margin:4px 0 12px">Desde cero, con tu peso corporal y el equipo de tu club. Responde 4 cosas y armo tu rutina.</p>
    ${q('days', '¿Cuántos días a la semana?', [[3, '3 días (recomendado)'], [5, '5 días con día técnico']])}
    ${q('push', '¿Cuántas lagartijas seguidas haces hoy?', [[0, '0–5'], [1, '6–15'], [2, '16 o más']])}
    ${q('pull', '¿Y dominadas sin ayuda?', [[0, 'Ninguna'], [1, '1–4'], [2, '5 o más']])}
    ${q('legs', '¿Sentadillas seguidas sin peso?', [[0, 'Menos de 15'], [1, '15–30'], [2, 'Más de 30']])}
    <button class="block" id="cl-go" disabled>${ico('play', 18, 'lead')}Armar mi rutina</button>
    <p class="small muted" style="margin-top:10px">Si no sabes, elige lo más bajo: la app te sube de nivel sola cuando lo domines.</p></div>`, m => {
    const paint = () => {
      $$('[data-cq]', m).forEach(g => $$('[data-cv]', g).forEach(b => b.classList.toggle('on', String(A[g.dataset.cq]) === b.dataset.cv)));
      $('#cl-go', m).disabled = [A.push, A.pull, A.legs].some(v => v == null);
    };
    $$('[data-cq]', m).forEach(g => $$('[data-cv]', g).forEach(b => b.onclick = () => { A[g.dataset.cq] = Number(b.dataset.cv); paint(); }));
    $('#cl-x', m).onclick = () => { closeModal(); if (after) after(false); };
    $('#cl-go', m).onclick = () => {
      const step = {
        tv: [0, 2, 3][A.pull], th: [0, 1, 2][A.pull], eh: [0, 1, 2][A.push], fo: [0, 1, 2][A.push],
        pi: [0, 1, 2][A.legs], po: [0, 0, 1][A.legs], co: [0, 1, 2][Math.min(A.push, A.pull + 1)]
      };
      caliInstall(A.days, step); closeModal(true);
      toast(`Tu rutina de calistenia está lista · ${A.days} días`);
      if (after) after(true);
    };
    paint();
  });
}

/* ---------- Tarjeta en Entrenar ---------- */
function caliCard() {
  const st = caliSt(); if (!st) return `<div class="card cl-card"><h3 style="margin:0 0 6px">${ico('activity', 20, 'lead')}Calistenia en Planet Fitness</h3><p class="small muted">Arma tu rutina desde cero con tu peso corporal.</p><button class="block" id="cl-setup">Empezar</button></div>`;
  const P = CALI_PLAN[st.days] || CALI_PLAN[3], wd = (new Date().getDay() + 6) % 7, todayId = DB.plan && DB.plan[wd];
  const tw = todayId && DB.workouts.find(w => w.id === todayId && w.cali);
  const rows = CALI_ORDER.map(k => {
    const L = CALI_LAD[k], i = st.step[k] || 0, [n, reps, where] = L.steps[i], ready = caliReady(k);
    return `<div class="cl-row${ready ? ' ready' : ''}"><span class="cl-ico">${ico(L.ico, 18)}</span><span class="grow"><b>${esc(L.n)} · ${esc(n)}</b><small>${esc(reps)} · ${esc(where)}</small>
      <i class="cl-dots">${L.steps.map((_, j) => `<em class="${j <= i ? 'on' : ''}"></em>`).join('')}</i>${ready ? '<small class="cl-up">¡Ya lo dominas! Sube al siguiente escalón.</small>' : ''}</span>
      <span class="cl-btns"><button class="ghost" data-cdn="${k}" ${i ? '' : 'disabled'} aria-label="Bajar">−</button><button class="${ready ? '' : 'ghost'}" data-cup="${k}" ${i < L.steps.length - 1 ? '' : 'disabled'} aria-label="Subir">+</button></span></div>`;
  }).join('');
  const tec = tw && tw.cali === 'tec';
  return `<div class="card cl-card"><div class="row spread"><h3 style="margin:0">${ico('activity', 20, 'lead')}Calistenia · ${st.days} días</h3><button class="ghost" id="cl-setup">Ajustar</button></div>
    <p class="cl-today">${tw ? (tec ? '<b>Hoy: día técnico.</b> Series cortas, la mitad de tu máximo, cero fallo. Es práctica, no castigo.' : `<b>Hoy: ${esc(tw.name.replace('Calistenia · ', ''))}.</b> Termina cada serie con 1–3 repeticiones en reserva.`) : '<b>Hoy descansas.</b> El tendón se fortalece entre 36 y 72 h después de entrenar.'}</p>
    <p class="small muted">${esc(P.txt)}</p>
    <details class="cl-lad" open><summary>Tu escalera · sube cuando hagas el tope del rango en 2 sesiones</summary>${rows}</details>
    <details class="cl-rules"><summary>Las 4 reglas para no lesionarte</summary><ol class="small">
      <li><b>Casi nunca al fallo.</b> Deja 1–3 repeticiones en reserva; llegar al fallo diario alarga 24–48 h tu recuperación sin darte más músculo.</li>
      <li><b>Volumen semanal, no días.</b> Unas 10 o más series buenas por músculo a la semana es lo que te hace crecer.</li>
      <li><b>Cuida codos, hombros y muñecas.</b> Si una molestia dura días o no se quita al calentar, ese día hazlo técnico o descansa.</li>
      <li><b>Descarga cada 6–8 semanas:</b> una semana con 30–50 % menos series. Duerme 7–8 h y come suficiente proteína.</li></ol>
      <p class="small muted">Fuente: informe "Frecuencia y recuperación en calistenia" (revisiones en Sports Medicine, consenso ECSS/ACSM 2013 y estudios de tendón de Magnusson 2010). Informativo, no sustituye a un profesional.</p></details></div>`;
}
function caliBind(v) {
  const s = $('#cl-setup', v); if (s) s.onclick = () => openCaliSetup(ok => { if (ok) { showTab('train'); renderTrain(); } });
  $$('[data-cup]', v).forEach(b => b.onclick = () => caliMove(b.dataset.cup, 1));
  $$('[data-cdn]', v).forEach(b => b.onclick = () => caliMove(b.dataset.cdn, -1));
}

/* ---------- Integración ---------- */
DISC.cali = { n: 'Calistenia', ico: 'activity', d: 'Peso corporal en Planet Fitness, desde cero' };

window.addEventListener('load', () => {
  // Elegir Calistenia: si no hay rutina, la prueba de 30 s; al salir, vuelve tu rutina de antes.
  if (typeof dqSet === 'function') {
    const base = dqSet;
    dqSet = function (k) {
      const was = typeof dqCur === 'function' ? dqCur() : null;
      if (was === 'cali' && k !== 'cali') caliRestore();
      base(k);
      if (k === 'cali') { DB.profile.trainMode = 'fuerza'; saveData(); if (!caliSt()) openCaliSetup(ok => { showTab('train'); renderTrain(); }); else { caliBuild(); renderTrain(); } }
    };
  }
  // El Coach IA no rehace la rutina mientras entrenas calistenia.
  if (typeof aiMaybeRefresh === 'function') { const ai = aiMaybeRefresh; aiMaybeRefresh = function (pl) { return caliOn() ? false : ai(pl); }; }

  const rt = renderTrain;
  renderTrain = function () {
    const pl = planState();
    if (!pl || pl.disc !== 'cali' || planWz || activeSession() || (typeof RUN === 'object' && RUN.st)) return rt.apply(this, arguments);
    // Usa la vista de gimnasio (tu semana, empezar, historial) con la tarjeta de calistenia arriba.
    pl.disc = 'gym';
    try { rt.apply(this, arguments); } finally { pl.disc = 'cali'; }
    const v = $('#view-train'); if (!v) return;
    $$('.pn-ai-card', v).forEach(e => e.remove());
    const h = $('.pn-head', v); if (h) h.outerHTML = planHead(pl);
    const sm = $('.pn-head small', v); if (sm) sm.textContent = 'Peso corporal · Planet Fitness' + (caliSt() ? ' · ' + caliSt().days + ' días' : '');
    bindPlanHead(v);
    const after = $('#qs-go', v) || $('.pn-head', v);
    if (after) after.insertAdjacentHTML('afterend', caliCard()); else v.insertAdjacentHTML('afterbegin', caliCard());
    caliBind(v);
  };
});
