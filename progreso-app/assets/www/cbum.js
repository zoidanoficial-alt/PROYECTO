'use strict';
/* =====================================================================
 *  44.0 · Aprende de los mejores: enseñanzas de Chris Bumstead llevadas a Mi Progreso
 *  Fuente: el resumen con marcas de tiempo que el usuario sacó de dos videos de CBum
 *  (no se copian los videos: solo ideas de entrenamiento, con el link para verlos).
 *  - Dos entrenos listos para empezar: "Pecho y tríceps: pesado + 10×10" y "Brazos: día de bombeo".
 *  - 10×10: peso sugerido para empezar en ~12 reps y terminar en ~8 con el mismo peso.
 *  - Termómetro de fuerza: si tu fuerza cae de golpe mientras bajas de peso, pide recarga o descanso.
 *  - En definición: no persigas marcas pasadas; mantener la fuerza ya es ganar.
 *  - Agarre neutro alterno en el press inclinado (una sesión sí, otra no).
 *  - Nuevas técnicas: drop set mecánico, pausa en ¼ de recorrido, triserie y 10×10.
 * ===================================================================== */
/* Ejercicios que faltaban en el catálogo */
[
  ['Press JM con barra', 'triceps', 'c', 'triceps-c', 'barra', 0, 'bench'],
  ['Fondos en máquina sentado', 'triceps', 'c', 'triceps-c', 'maq', 1, 'dip'],
  ['Press francés con cuerda en polea', 'triceps', 'a', 'triceps', 'polea', 1, 'triceps'],
  ['Extensión a un brazo en polea alta', 'triceps', 'a', 'triceps', 'polea', 1, 'triceps'],
  ['Extensión de tríceps declinada', 'triceps', 'a', 'triceps', 'manc', 1, 'triceps'],
  ['Curl predicador semipronado', 'biceps', 'a', 'curl', 'maq', 1, 'curl'],
  ['Curl inverso con barra', 'biceps', 'a', 'curl', 'barra', 0, 'curl']
].forEach(([n, g, t, p, e, pf, icon]) => { if (!EX[n]) EX[n] = { g, t, p, e, pf: !!pf, icon }; });

Object.assign(TECHNIQUES, {
  x10: { name: '10 × 10', short: '10×10', text: 'Diez series de 10 con el mismo peso y 60 s de descanso. Elige un peso con el que la primera serie te saldría de ~12 y la última caiga a ~8. Acércate a 10 en todas.' },
  mdrop: { name: 'Drop set mecánico', short: 'MEC', text: 'Sin cambiar el peso: empiezas en la postura más difícil (más estricta) y al llegar al fallo pasas a una más fuerte para sacar más reps. Ej.: extensión en polea sentado e inclinado atrás → de pie inclinado al frente.' },
  partial: { name: 'Pausa en ¼ de recorrido', short: '¼', text: 'Un cuarto de recorrido con una pausa corta en el punto que quieres enfatizar (estiramiento o contracción) antes de completar la rep.' },
  tri: { name: 'Triserie', short: 'TRI', text: 'Tres ejercicios del mismo músculo seguidos, con ~10 s entre ellos, atacando distintos rangos y longitudes. Descansa al terminar los tres.' }
});

const CB_VIDEOS = [
  {
    id: 'cb-push', yt: '1FOYc2rZIA0', title: 'Pecho y tríceps: pesado + 10×10', src: 'Chris Bumstead · "The Ultimate Winter Arc to Come Back Unrecognizable"', wid: 'cb-w1',
    resumen: 'Un compuesto pesado cuando estás fresco, luego un bloque de volumen 10×10, una triserie de tríceps y un cierre de tríceps más espalda alta.',
    momentos: [[21, 'Press inclinado con mancuernas: el movimiento base, pesado y al inicio'], [52, 'Escápula atrás y agarre neutro alterno para prevenir lesiones'], [115, 'El orden importa: compuestos pesados cuando estás fresco'], [185, 'Press plano 10×10 con 60 s de descanso'], [227, 'Cómo elegir el peso del 10×10: de ~12 a ~8 reps'], [287, 'La fuerza como termómetro objetivo'], [341, 'No persigas marcas pasadas en definición'], [462, 'Triserie de tríceps: JM press, fondos en máquina y press francés con cuerda'], [626, 'Por qué atacar distintos rangos del tríceps'], [784, 'Superserie final: extensión a un brazo + face pull']],
    tips: [
      ['Escápula y agarre', 'Mantén la escápula fija atrás en el press inclinado y alterna al agarre neutro la mitad de las veces: da respiro a la articulación, fortalece y reduce el riesgo de lesión.'],
      ['Orden intencional', 'Los compuestos pesados van cuando estás fresco. Evita encadenar dos presses pesados iguales (mancuerna pesada y luego barra pesada) que cargan el mismo sistema de la misma forma.'],
      ['El peso del 10×10', 'Una carga con la que la primera serie te saldría de ~12 y la última caiga a ~8 (≈ 20 % menos), sin cambiar el peso y acercándote a 10 en todas.'],
      ['La fuerza no miente', 'El espejo engaña; la fuerza es un dato. Si tu peso deja de bajar y tu fuerza cae de golpe, suele ser fatiga acumulada: un día de recarga o descanso extra.'],
      ['En definición avanzada', 'Si la fuerza baja un poco, prioriza el estímulo y el volumen controlado en vez de forzar las marcas de semanas anteriores.']
    ]
  },
  {
    id: 'cb-arms', yt: null, title: 'Brazos: día de bombeo', src: 'Chris Bumstead · video de brazos (pásame el link para ligarlo)', wid: 'cb-w2',
    resumen: 'Cuando toca desconectar de lo rígido: superseries bíceps/tríceps, 2 series por ejercicio con poco descanso, pausas parciales y drop sets hasta ~30 reps al final.',
    momentos: [[0, 'Día de bombeo: sesión simple cuando toca desconectar'], [17, 'Superseries alternadas bíceps / tríceps'], [36, 'Curl semipronado en predicador y trabajo de antebrazo'], [74, 'Pausas en ¼ de recorrido'], [110, 'Tríceps declinado: codo arriba para estirar más'], [204, '2 series por ejercicio, descansos cortos'], [591, 'Su curl favorito: estiramiento profundo'], [686, 'Drop set mecánico en la extensión en polea'], [819, 'Cierre con drop set buscando 30 reps']],
    tips: [
      ['Un día de bombeo', 'Tu plan necesita objetivos y corregir debilidades, pero de vez en cuando una sesión simple enfocada en el pump renueva las ganas.'],
      ['2 series, cerca del fallo', 'Baja de 3–4 series a 2 por ejercicio, con descansos cortos: volumen acumulado sin alargar la sesión.'],
      ['Pausas y estiramiento', 'Un cuarto de recorrido con pausa para enfatizar la contracción o el estiramiento.'],
      ['Drop set mecánico', 'Mismo peso: de la postura estricta a la más fuerte para extender la serie.']
    ]
  }
];
const CB_WORKOUTS = {
  'cb-w1': { name: 'Pecho y tríceps · pesado + 10×10', ex: [
    ['Press inclinado con mancuernas', 4, '8', 180], ['Chest press (máquina)', 10, '10', 60],
    ['Press JM con barra', 3, '10–12', 10], ['Fondos en máquina sentado', 3, '10–12', 10], ['Press francés con cuerda en polea', 3, '12–15', 120],
    ['Extensión a un brazo en polea alta', 2, '12–15', 10], ['Face pull', 2, '15–20', 60]] },
  'cb-w2': { name: 'Brazos · día de bombeo', ex: [
    ['Curl predicador semipronado', 2, '10–12', 10], ['Extensión de tríceps declinada', 2, '10–12', 60],
    ['Curl inverso con barra', 2, '12–15', 10], ['Press francés con cuerda en polea', 2, '12–15', 60],
    ['Curl inclinado con mancuernas', 2, '10–12', 10], ['Extensión de tríceps en polea', 2, '12–15', 60],
    ['Curl en polea', 1, '30 (drop set)', 10], ['Extensión de tríceps (máquina)', 1, '30 (drop set)', 0]] }
};
const CB_CUES = {
  'Press inclinado con mancuernas': () => `Escápula atrás y fija. ${cbNeutralToday() ? 'Hoy agarre NEUTRO (palmas enfrentadas).' : 'Hoy agarre normal; la próxima, neutro.'}`,
  'Chest press (máquina)': () => cbX10Txt('Chest press (máquina)'),
  'Press JM con barra': () => 'Triserie 1/3 · ~10 s y pasa a fondos en máquina',
  'Fondos en máquina sentado': () => 'Triserie 2/3 · ~10 s y pasa a press francés con cuerda',
  'Press francés con cuerda en polea': () => 'Triserie 3/3 · máximo estiramiento detrás de la cabeza; ahora sí descansa',
  'Extensión a un brazo en polea alta': () => 'Superserie con face pull, sin descanso',
  'Face pull': () => 'Postura y escápulas: codos altos, aprieta atrás',
  'Curl predicador semipronado': () => 'Superserie con tríceps · pausa en ¼ de recorrido',
  'Extensión de tríceps declinada': () => 'Codo hacia arriba para estirar más el tríceps',
  'Curl inverso con barra': () => 'Antebrazo y agarre',
  'Curl inclinado con mancuernas': () => 'Estiramiento profundo abajo y contrae desde ahí',
  'Extensión de tríceps en polea': () => 'Drop set mecánico: sentado e inclinado atrás → de pie al frente',
  'Curl en polea': () => 'Drop set hasta llegar a 30 reps',
  'Extensión de tríceps (máquina)': () => 'Drop set hasta llegar a 30 reps'
};

/** ¿Toca agarre neutro hoy? Alterna por sesión del press inclinado. */
function cbNeutralToday() { const n = new Set(DB.lifts.filter(l => l.ex === 'Press inclinado con mancuernas').map(l => l.sid || l.date)).size; return n % 2 === 1; }
/** Peso del 10×10: el que te daría ~12 reps (1RM estimado / 1.4). */
function cbX10(ex) {
  const cut = addDays(todayStr(), -60), base = [ex, 'Press banca con mancuernas', 'Press banca con barra', 'Press banca en Smith'];
  for (const name of base) {
    const ls = DB.lifts.filter(l => l.ex === name && l.date >= cut && l.w > 0 && l.r > 0 && l.r <= 15);
    if (!ls.length) continue;
    const best = ls.reduce((a, l) => Math.max(a, e1rm(l.w, l.r)), 0), f = name === ex ? 1 : 0.9;   // otro press: 10 % menos por cambio de máquina
    const u = unitFor(ex), st = stepFor(ex, u), w = roundTo(fromKg(best * f / (1 + 12 / 30), u), st);
    return { w, u, from: name };
  }
  return null;
}
function cbX10Txt(ex) {
  const s = cbX10(ex);
  return s ? `10×10 con ${s.w} ${s.u}${s.from !== ex ? ' (calculado con tu ' + s.from.toLowerCase() + ')' : ''}: la 1ª serie te saldría de ~12, la última de ~8. Mismo peso, 60 s.` : '10×10: elige un peso con el que la 1ª serie te salga de ~12 y la última de ~8. Mismo peso, 60 s.';
}

/** Termómetro de fuerza: tus 3 ejercicios más frecuentes, últimos 10 días vs los 25 anteriores. */
function cbThermo() {
  const t = todayStr(), recent = addDays(t, -10), old = addDays(t, -35);
  const cnt = {}; DB.lifts.filter(l => l.date >= old && l.w > 0).forEach(l => { cnt[l.ex] = (cnt[l.ex] || 0) + 1; });
  const top = Object.keys(cnt).sort((a, b) => cnt[b] - cnt[a]).slice(0, 3);
  const rows = top.map(ex => {
    const best = arr => arr.reduce((a, l) => Math.max(a, e1rm(l.w, l.r)), 0), ls = DB.lifts.filter(l => l.ex === ex && l.r > 0 && l.r <= 15);
    const a = best(ls.filter(l => l.date >= recent)), b = best(ls.filter(l => l.date >= old && l.date < recent));
    return a && b ? { ex, pct: (a / b - 1) * 100 } : null;
  }).filter(Boolean);
  if (rows.length < 2) return null;
  const avg = rows.reduce((s, r) => s + r.pct, 0) / rows.length;
  const W = typeof weightEntries === 'function' ? weightEntries().filter(e => e.date >= addDays(t, -21)) : [];
  const wChange = W.length >= 4 ? W[W.length - 1].w - W[0].w : null, cut = DB.profile.phase === 'definicion';
  if (avg > -6) return { ok: true, avg, rows };
  const stuck = wChange != null && wChange > -0.3;
  return { ok: false, avg, rows, cut, stuck, txt: cut && stuck ? 'Tu fuerza cayó y tu peso dejó de bajar: suele ser fatiga o estrés acumulado. Mete un día de recarga (más carbohidratos, mismas proteínas) o un descanso extra.' : cut ? 'Tu fuerza cayó mientras bajas de peso. En definición avanzada es normal un poco; si sigue, un día de recarga o descanso extra.' : 'Tu fuerza cayó de golpe: revisa sueño y comida, y considera un descanso extra o una semana de descarga.' };
}
function cbThermoCard() {
  const T = cbThermo(); if (!T || T.ok) return '';
  return `<div class="cb-thermo">${ico('triangle-alert', 20)}<span><b>Termómetro de fuerza: ${fmt(T.avg, 1)} %</b><small>${esc(T.txt)}</small><em>${T.rows.map(r => `${esc(r.ex)} ${r.pct >= 0 ? '+' : ''}${fmt(r.pct, 1)} %`).join(' · ')}</em></span></div>`;
}

/** Copia el entreno a "Mis entrenos" (una sola vez) y devuelve su id. */
function cbEnsureWorkout(key) {
  const W = CB_WORKOUTS[key]; let w = DB.workouts.find(x => x.cb === key);
  if (!w) { w = { id: uid(), name: W.name, ex: W.ex.map(e => e.slice()), cb: key }; DB.workouts.push(w); saveData(); }
  return w;
}
function cbStart(key) { const w = cbEnsureWorkout(key); closeModal(true); showTab('train'); startSession('custom', null, w.id); renderTrain(); window.scrollTo(0, 0); }
const cbYtAt = (id, s) => `https://youtu.be/${id}?t=${s}`;
const cbMmss = s => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

function openCbVideo(id, back) {
  const V = CB_VIDEOS.find(v => v.id === id), W = CB_WORKOUTS[V.wid], mine = DB.workouts.find(x => x.cb === V.wid);
  openModal(`<div class="cb">
    <div class="hx-eyebrow">APRENDE DE LOS MEJORES</div><h3 style="margin:4px 44px 2px 0">${esc(V.title)}</h3><p class="small muted" style="margin:0 0 10px">${esc(V.src)}</p>
    <p class="cb-sum">${esc(V.resumen)}</p>
    ${V.yt ? `<a class="cb-yt" href="${cbYtAt(V.yt, 0)}">${ico('play', 18)}<span><b>Ver el video</b><small>Se abre en YouTube</small></span>${ico('chevron-right', 16)}</a>` : ''}
    <div class="pn-hero"><small>EL ENTRENO</small><h2 style="font-size:20px">${esc(W.name)}</h2>
      <ol class="pn-steps">${W.ex.map(e => `<li><b>${esc(e[0])}</b><span>${e[1]} × ${esc(e[2])}</span>${CB_CUES[e[0]] ? `<em class="cb-cue">${esc(CB_CUES[e[0]]())}</em>` : ''}</li>`).join('')}</ol>
      <button class="block" id="cb-go">${ico('play', 18, 'lead')}Empezar este entreno</button>
      <button class="secondary block" id="cb-add" style="margin-top:8px"${mine ? ' disabled' : ''}>${mine ? 'Ya está en Mis entrenos' : 'Agregar a Mis entrenos'}</button></div>
    <div class="ds-h">Sus criterios</div>
    ${V.tips.map(([a, b]) => `<div class="pg-rec"><b>${esc(a)}</b><small>${esc(b)}</small></div>`).join('')}
    <details class="pn-more"><summary>Momentos del video · ${V.momentos.length}</summary><div class="cb-moms">${V.momentos.map(([s, t]) => V.yt ? `<a href="${cbYtAt(V.yt, s)}"><b>${cbMmss(s)}</b><span>${esc(t)}</span></a>` : `<div><b>${cbMmss(s)}</b><span>${esc(t)}</span></div>`).join('')}</div></details>
    <p class="small muted">Ideas de entrenamiento tomadas de un resumen del video; la app no copia ni guarda el video.</p>
    <button class="ghost block" id="cb-x">← Volver</button></div>`, m => {
    $('#cb-go', m).onclick = () => cbStart(V.wid);
    const a = $('#cb-add', m); if (a && !mine) a.onclick = () => { cbEnsureWorkout(V.wid); toast('Agregado a Mis entrenos'); openCbVideo(id, back); };
    $('#cb-x', m).onclick = back || (() => closeModal());
  });
}
function cbCard() {
  return `<div class="ds-h">Aprende de los mejores</div><div class="kit-list cb-list">${CB_VIDEOS.map(v => `<button class="kit-item" data-cbv="${v.id}">${ico('play', 22)}<span class="grow"><b>${esc(v.title)}</b><small>Chris Bumstead · ${CB_WORKOUTS[v.wid].ex.length} ejercicios</small></span>${ico('chevron-right', 16)}</button>`).join('')}</div>`;
}

/* Integración: Plan → Gimnasio (termómetro + biblioteca) y avisos dentro de la sesión */
window.addEventListener('load', () => {
  if (typeof gymMinimal === 'function') {
    const g0 = gymMinimal;
    gymMinimal = function (base, v, pl) {
      g0(base, v, pl);
      const th = cbThermoCard(); if (th) v.insertAdjacentHTML('afterbegin', th);
      const anchor = $('.plan-card', v) || $('.routine-card', v);
      if (anchor) anchor.insertAdjacentHTML('afterend', cbCard()); else v.insertAdjacentHTML('beforeend', cbCard());
      $$('[data-cbv]', v).forEach(b => b.onclick = () => openCbVideo(b.dataset.cbv, () => closeModal()));
    };
  }
  const rs0 = renderSession;
  renderSession = function (s) {
    const r = rs0.apply(this, arguments);
    const w = s && typeof workoutById === 'function' ? workoutById(DB.workouts.find(x => x.cb && x.name === s.dayName) ? DB.workouts.find(x => x.cb && x.name === s.dayName).id : null) : null;
    const root = $('#view-train');
    if (root && w && w.cb && !$('.cb-sess', root)) {
      const ex = sessionExercises(s), cut = DB.profile.phase === 'definicion';
      root.insertAdjacentHTML('afterbegin', `<details class="pn-more cb-sess"><summary>Indicaciones de CBum para hoy</summary><ul class="cb-cues">${ex.filter(e => CB_CUES[e[0]]).map(e => `<li><b>${esc(e[0])}</b><span>${esc(CB_CUES[e[0]]())}</span></li>`).join('')}</ul>${cut ? '<p class="pv-foot">Estás en definición: mantener tu fuerza ya es ganar. No persigas las marcas de semanas pasadas.</p>' : ''}</details>`);
    }
    return r;
  };
});
