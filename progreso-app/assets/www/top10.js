'use strict';
/* =====================================================================
 *  48.9 · TU TOP 10 (inspirado en la lista de Chris Bumstead)
 *  Fuente: "Top 10 Exercises To Build Muscle W/ Chris Bumstead", Jesse James West (YouTube).
 *  Compara esa lista con TU semana y TUS marcas, y la adapta a tu equipo y molestias.
 *  Es una opinión, no una obligación: nada cambia sin que lo toques, y todo se puede deshacer.
 *  eq  = cuenta como el mismo ejercicio.
 *  alt = parecido; cuenta solo si ningún eq te queda por equipo o molestias.
 * ===================================================================== */
const T10_YT = 'mtX-B5gbgmM';
const T10 = [
  { n: 10, eq: ['Elevación de talones de pie', 'Elevación de talones en prensa'], alt: ['Donkey calf raise', 'Elevación de talones sentado'], s: 22, w: [4, '10–15', 60], cue: 'Sube hasta arriba, aprieta un segundo y baja completo. Rodillas firmes y glúteo apretado. La máquina da igual.' },
  { n: 9, eq: ['Press militar con mancuernas'], alt: ['Press militar en Smith', 'Press de hombro Hammer Strength', 'Press militar con barra', 'Elevaciones laterales'], s: 88, w: [3, '8–10', 120], cue: 'Escápulas atrás, hombros abajo y antebrazos verticales. Si te molesta el hombro, acerca un poco los codos al frente.' },
  { n: 8, eq: ['Remo con pecho apoyado (mancuernas)', 'Remo Hammer Strength'], alt: ['Remo en T (Magnum)', 'Remo sentado (máquina)', 'Remo con mancuerna', 'Remo con barra'], s: 224, w: [3, '8–12', 120], cue: 'Estira la escápula al frente y jala con los codos hacia atrás, en un solo movimiento. El apoyo descansa tu espalda baja.' },
  { n: 7, eq: ['Curl inclinado con mancuernas'], alt: ['Curl en polea', 'Curl con barra de pie', 'Curl martillo'], s: 396, w: [3, '10–12', 75], cue: 'Medio segundo de pausa abajo, con el brazo estirado detrás de ti. Dobla solo el codo, sin levantarlo.' },
  { n: 6, eq: ['Extensión de tríceps declinada'], alt: ['Press francés', 'Press francés con barra EZ', 'Press francés con cuerda en polea', 'Extensión de tríceps sobre la cabeza en polea'], s: 519, w: [3, '10–12', 75], cue: 'Codos cerrados y un poco hacia atrás: así el tríceps trabaja estirado todo el tiempo. Con mancuernas o en polea.' },
  { n: 5, eq: ['Sentadilla con barra', 'Sentadilla en Smith', 'Hack squat'], alt: ['Sentadilla goblet con mancuerna', 'Prensa de piernas (máquina)', 'Prensa 45°', 'Zancadas / split squat búlgaro'], s: 687, w: [4, '6–8', 180], top: 1, cue: 'Lo que importa es bajar profundo: femoral contra pantorrilla. Rodillas en dirección a los pies y los seguros de la jaula puestos. Él la hace descalzo o en calcetines, si tu gym lo permite.' },
  { n: 4, eq: ['Curl femoral tumbado'], alt: ['Curl femoral sentado', 'Curl femoral de pie', 'Curl femoral de pie en polea'], s: 786, w: [3, '10–12', 90], cue: 'Calienta y baja lento: él se desgarró por hacerlo rápido y en frío. Su truco: un tapete doblado bajo los muslos para estirar más.' },
  { n: 3, eq: ['Dominadas / chin-ups', 'Jalón supino (palmas hacia ti)'], alt: ['Jalón al pecho'], s: 878, w: [3, '6–10', 120], cue: 'Palmas hacia ti y brazos completamente estirados arriba. Compensa las horas encorvado en el teléfono.' },
  { n: 2, eq: ['Press inclinado con mancuernas'], alt: ['Press inclinado en Smith', 'Press inclinado con barra', 'Press banca con mancuernas'], s: 927, w: [3, '8–10', 150], cue: 'Banco a unos 35°, menos de lo que parece. Codos cerrados, escápulas atrás y baja profundo.' },
  { n: 1, eq: ['Peso muerto'], alt: ['Peso muerto rumano con barra', 'Peso muerto rumano en Smith', 'Peso muerto rumano', 'Hip thrust'], s: 1081, w: [3, '5', 180], top: 1, cue: 'Convencional, pies al ancho de los hombros. Sin straps hasta que falle el agarre. Para él, el que más masa da en un solo movimiento.' }
];
const t10Fst = e => /FST-7/.test(e[2]);

/** Ejercicios de tu semana: nombre → etiquetas de los días donde está. */
function t10Week() {
  const key = DB.profile.routine, out = {}, put = (n, d) => { (out[n] = out[n] || []).includes(d) || out[n].push(d); };
  if (key === 'custom') (DB.plan || []).forEach((id, k) => { const w = workoutById(id); if (w) (w.ex || []).forEach(e => put(e[0], WEEKDAYS[k])); });
  else getRoutine(key).days.forEach(d => (d.ex || []).forEach(e => put(e[0], d.name.split('·')[0].trim())));
  return out;
}
/** Estado de los 10: { st: 'ok' | 'near' | 'no', mine: tu versión, cur: el que manda, days, why }. */
function t10State() {
  const W = t10Week(), used = new Set();
  return T10.map(x => {
    const free = n => EX[n] && !used.has(n), ok = n => free(n) && okForMe(n);
    const main = x.eq[0], doEq = x.eq.find(ok);
    const mine = doEq || x.alt.find(ok) || smartSubs(main).find(n => ok(n) && EX[n].g === EX[main].g && EX[n].t === EX[main].t) || null;
    const hit = x.eq.find(n => free(n) && W[n]) || (!doEq && (x.alt.concat(mine || [])).find(n => free(n) && W[n])) || null;
    const near = hit ? null : x.alt.find(n => free(n) && W[n]) || null, cur = hit || mine || near || main;
    used.add(hit || near || mine);
    return { x, main, mine, hit, near, cur, st: hit ? 'ok' : near ? 'near' : 'no', days: W[hit || near] || [], why: exIssues(main).map(k => k === 'equipo' ? 'no está en tu equipo' : 'cuida tu ' + LIMITS[k].name.toLowerCase()).join(' y ') };
  });
}
const t10Count = () => t10State().filter(r => r.st === 'ok').length;
/** Tu mejor serie de ese ejercicio. */
function t10Best(name) {
  const L = DB.lifts.filter(l => l.ex === name && l.r > 0); if (!L.length) return '';
  const w = L.filter(l => l.w > 0), t = w.length ? w.reduce((a, b) => e1rm(b.w, b.r) > e1rm(a.w, a.r) ? b : a) : L.reduce((a, b) => b.r > a.r ? b : a);
  return `${w.length ? wFmt(t.w, unitFor(name)) + ' × ' + t.r : t.r + (t.r === 1 ? ' rep' : ' reps')} · ${shortDate(t.date)}`;
}

let T10_OPEN = null;   // tarjeta abierta, para volver a donde estabas
function openTop10(back) {
  const S = t10State(), n = S.filter(r => r.st === 'ok').length, again = () => openTop10(back);
  const chip = r => r.st === 'ok' ? `<em class="t10-c ok">${ico('check', 13)} En tu semana</em>` : r.st === 'near' ? '<em class="t10-c near">Parecido</em>' : '<em class="t10-c">Falta</em>';
  const body = r => {
    const best = t10Best(r.cur);
    return `${r.why && r.cur !== r.main ? `<p class="t10-why">${ico('shield', 15)}<span>En vez de ${esc(r.main.toLowerCase())}: ${esc(r.why)}.</span></p>` : ''}
      ${r.st === 'near' ? `<p class="t10-why">${ico('info', 15)}<span>Ya haces <b>${esc(r.near.toLowerCase())}</b>, que trabaja parecido. Cambiarlo es opcional.</span></p>` : ''}
      ${!r.mine && !r.hit ? `<p class="t10-why">${ico('shield', 15)}<span>Con tu equipo y molestias de hoy no hay una versión buena. Sáltalo sin pena.</span></p>` : ''}
      <p class="t10-cue">${esc(r.x.cue)}</p>
      ${r.st === 'ok' ? `<p class="small muted">${esc(r.days.join(', '))}</p>` : ''}
      <p class="t10-best"><small>TU MEJOR SERIE</small><b>${best ? esc(best) : 'Aún sin registro'}</b></p>${mxLine(r.cur)}
      <div class="t10-b">${r.st !== 'ok' && r.mine ? `<button data-t10add="${r.x.n}">${r.st === 'near' ? 'Cambiarlo' : 'Poner en mi semana'}</button>` : ''}
        <button class="secondary" data-t10t="${esc(r.cur)}">Técnica</button><a class="t10-yt" href="${cbYtAt(T10_YT, r.x.s)}">${ico('play', 14)} ${cbMmss(r.x.s)}</a></div>`;
  };
  openModal(`<div class="t10"><div class="hx-eyebrow">INSPIRADO EN CHRIS BUMSTEAD</div><h3 style="margin:2px 44px 4px 0">Tu Top 10</h3>
    <p class="small muted" style="margin:0 0 10px">Sus 10 ejercicios favoritos para construir músculo, contra tu semana, tu equipo y tus molestias.</p>
    <div class="t10-sum"><b>${n} de 10</b><span>en tu semana</span><div class="t10-seg" aria-hidden="true">${S.map(r => `<i class="${r.st}"></i>`).join('')}</div></div>
    <div class="t10-l">${S.map(r => `<details class="t10-i ${r.st}" data-t10n="${r.x.n}"${T10_OPEN === r.x.n ? ' open' : ''}><summary><b class="t10-n">${r.x.n}</b>${exThumb(r.cur, 40)}<span><b>${esc(r.cur)}</b>${chip(r)}</span></summary><div class="t10-d">${body(r)}</div></details>`).join('')}</div>
    <button class="kit-item" id="t10-vid">${ico('play', 22)}<span class="grow"><b>Resumen y entrenos del video</b><small>Tren superior y pierna, listos para empezar</small></span>${ico('chevron-right', 16)}</button>
    <p class="small muted">Es su opinión, dada en un video de Jesse James West; no hay afiliación. No necesitas los 10: vale más avanzar en los que ya haces.</p>
    <button class="ghost block" id="t10-x">← Volver</button></div>`, m => {
    $$('.t10-i', m).forEach(d => d.ontoggle = () => { if (d.open) { T10_OPEN = Number(d.dataset.t10n); $$('.t10-i[open]', m).forEach(o => { if (o !== d) o.open = false; }); } else if (T10_OPEN === Number(d.dataset.t10n)) T10_OPEN = null; });
    $$('[data-t10add]', m).forEach(b => b.onclick = () => openT10Pick(Number(b.dataset.t10add), again));
    $$('[data-t10t]', m).forEach(b => b.onclick = () => techniqueSheet(b.dataset.t10t, again));
    mxBind(m, again);
    $('#t10-vid', m).onclick = () => openCbVideo('cb-top10', again);
    $('#t10-x', m).onclick = () => { T10_OPEN = null; back ? back() : closeModal(); };
    const o = $('.t10-i[open]', m); if (o) o.scrollIntoView({ block: 'center' });
  });
}

/** Dónde ponerlo: cambios por uno del mismo movimiento (sin sumar series) y días donde mejor queda. */
function t10Options(r) {
  const name = r.mine, X = exInfo(name), top = new Set(t10State().map(q => q.hit).filter(Boolean)), swaps = [], adds = [];
  const days = w => DB.plan.map((id, k) => id === w.id ? WEEKDAYS[k] : null).filter(Boolean).join(' y ');
  stPlanWorkouts().filter(w => !w.hyrox && (w.ex || []).length).forEach(w => {
    w.ex.forEach((e, j) => { if (!t10Fst(e) && !top.has(e[0]) && (e[0] === r.near || (exInfo(e[0]).p === X.p && exInfo(e[0]).g === X.g))) swaps.push({ w, j, e, d: days(w), near: e[0] === r.near }); });
    const sum = f => w.ex.reduce((a, e) => a + (f(exInfo(e[0]).g) ? Number(e[1]) || 0 : 0), 0);
    if (!w.ex.some(e => e[0] === name)) adds.push({ w, d: days(w), sc: sum(g => g === X.g) * 2 + sum(g => REGION[g] === REGION[X.g] || (X.p === 'bisagra' && (g === 'femoral' || g === 'gluteo'))) });
  });
  swaps.sort((a, b) => b.near - a.near); adds.sort((a, b) => b.sc - a.sc);
  const fit = adds.filter(a => a.sc > 0);   // días que ya trabajan esa zona; si no hay, cualquiera
  return { swaps: swaps.slice(0, 3), adds: (fit.length ? fit : adds).slice(0, 3) };
}
function t10Swap(r, w, j) {
  const e = w.ex[j], k = w.stK || 'vol', bs = Number(stBase(w, e)[0]) || Number(e[1]) || r.x.w[0];
  w.stBase = Object.assign({}, w.stBase, { [r.mine]: [bs, r.x.w[1]] });
  w.ex[j] = [r.mine, e[1], stReps(r.x.w[1], k), r.x.w[2]];
}
function t10Add(r, w) {
  const k = w.stK || 'vol', [s, rp, rest] = r.x.w, e = [r.mine, stSets(r.mine, s, k), stReps(rp, k), rest];
  w.stBase = Object.assign({}, w.stBase, { [r.mine]: [s, rp] });
  // Los pesados abren el día; los demás compuestos van antes del primer aislado, y los aislados antes del FST-7.
  let at = r.x.top ? 0 : w.ex.findIndex(q => exInfo(r.mine).t === 'c' ? exInfo(q[0]).t !== 'c' : t10Fst(q));
  if (at < 0) at = w.ex.length;
  w.ex.splice(at, 0, e);
}
function openT10Pick(n, back) {
  const r = t10State().find(q => q.x.n === n), key = DB.profile.routine, again = () => openT10Pick(n, back);
  if (!r || !r.mine || r.st === 'ok') return back();
  const head = `<div class="hx-eyebrow">TU TOP 10 · #${n}</div><h3 style="margin:2px 44px 4px 0">${esc(r.mine)}</h3>`, end = '<button class="ghost block" id="t10-px">← Volver</button>';
  if (key !== 'custom' || !stPlanWorkouts().length) {
    const can = key !== 'custom' && ROUTINES[key];
    return openModal(`${head}<p class="small muted">${can ? 'Tu rutina actual es una de la app y no se edita. Puedo copiarla a tu semana, igual que está, y ahí poner este ejercicio.' : 'Tu semana está vacía. Arma primero tu rutina.'}</p>
      <button class="block" id="t10-own">${can ? 'Copiar a mi semana' : 'Ir a Mis rutinas'}</button>${end}`, m => {
      $('#t10-own', m).onclick = () => can ? mrDo('Tu rutina ya se puede editar', () => { mrKeepPrev(); routineToWeek(key); mrSyncDays(); }, again) : openMyRoutines();
      $('#t10-px', m).onclick = back;
    });
  }
  const O = t10Options(r), row = (o, i, t) => `<button class="kit-item" data-t10${t}="${i}">${ico(t === 's' ? 'refresh-cw' : 'calendar', 20)}<span class="grow"><b>${t === 's' ? 'En lugar de ' + esc(o.e[0].toLowerCase()) : esc(o.d)}</b><small>${t === 's' ? `${esc(o.d)} · ${esc(o.w.name)} · mismas series` : `${esc(o.w.name)} · pasa de ${o.w.ex.length} a ${o.w.ex.length + 1} ejercicios`}</small></span>${ico('chevron-right', 16)}</button>`;
  const ai = O.swaps.concat(O.adds).some(o => o.w.ai);
  openModal(`${head}<p class="small muted" style="margin:0 0 8px">Elige dónde. Lo puedes deshacer.</p>
    ${O.swaps.length ? `<div class="ds-h">Cambiar por uno parecido · no alarga tu entreno</div><div class="kit-list">${O.swaps.map((o, i) => row(o, i, 's')).join('')}</div>` : ''}
    ${O.adds.length ? `<div class="ds-h">Agregar a un día · suma ${r.x.w[0]} series</div><div class="kit-list">${O.adds.map((o, i) => row(o, i, 'a')).join('')}</div>` : ''}
    ${ai ? '<p class="small muted">Tu rutina es del Coach IA: cuando la recalcule (cada 4 semanas o más) puede elegir otros ejercicios. Aquí verás si falta alguno.</p>' : ''}${end}`, m => {
    const go = (msg, fn) => { mrDo(msg, fn, back); mxReset(); };
    $$('[data-t10s]', m).forEach(b => b.onclick = () => { const o = O.swaps[b.dataset.t10s]; go(`${r.mine} en lugar de ${o.e[0].toLowerCase()}`, () => t10Swap(r, o.w, o.j)); });
    $$('[data-t10a]', m).forEach(b => b.onclick = () => { const o = O.adds[b.dataset.t10a]; go(`${r.mine}: agregado el ${o.d.toLowerCase()}`, () => t10Add(r, o.w)); });
    $('#t10-px', m).onclick = back;
  });
}

window.addEventListener('load', () => {
  const btn = id => `<button class="kit-item t10-go" id="${id}">${ico('trophy', 22)}<span class="grow"><b>Tu Top 10</b><small>${t10Count()} de 10 en tu semana · la lista de CBum</small></span>${ico('chevron-right', 16)}</button>`;
  const rt = renderTrain; renderTrain = function () {
    const r = rt.apply(this, arguments);
    try { const a = $('#or-ath-open'); if (a && !$('#t10-g')) { a.insertAdjacentHTML('beforebegin', btn('t10-g').replace('kit-item', a.className)); $('#t10-g').onclick = () => openTop10(); } } catch (e) { console.error(e); }
    return r;
  };
  const oa = openAthletes; openAthletes = function () {
    const r = oa.apply(this, arguments), b = $('#or-ath-box');
    if (b) { const o = $('#t10-a', b); if (o) o.remove(); b.insertAdjacentHTML('afterbegin', btn('t10-a')); $('#t10-a', b).onclick = () => openTop10(openAthletes); }
    return r;
  };
  const ov = openCbVideo; openCbVideo = function (id, back) {
    const r = ov.apply(this, arguments);
    if (id === 'cb-top10') { const x = $('#modal .cb-sum'); if (x) { x.insertAdjacentHTML('afterend', btn('t10-v')); $('#t10-v').onclick = () => openTop10(() => openCbVideo(id, back)); } }
    return r;
  };
  const om = openCbMethod; openCbMethod = function (back) {
    const r = om.apply(this, arguments), x = $('#cn-m') || $('#modal .tp-rules');
    if (x) { x.insertAdjacentHTML('afterend', btn('t10-m')); $('#t10-m').onclick = () => openTop10(() => openCbMethod(back)); }
    return r;
  };
});
