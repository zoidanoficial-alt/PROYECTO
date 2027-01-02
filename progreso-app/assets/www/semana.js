'use strict';
/* =====================================================================
 *  48.6 · TU SEMANA REAL
 *  El cerebro lee lo que hiciste cada día y le pone nombre:
 *  - Gimnasio: los músculos que trabajaste según tus series ("Hombro y pecho").
 *  - HYROX: H · Carrera: C · Yoga, pilates, bici, etc.
 *  - Día sin actividad: Descanso.
 *  Los días que vienen muestran tu plan con el nombre de sus músculos.
 * ===================================================================== */
const SW_AB = ['L', 'Ma', 'Mi', 'J', 'V', 'S', 'D'];
const SW_GN = { pecho: 'pecho', espalda: 'espalda', hombro: 'hombro', biceps: 'bíceps', triceps: 'tríceps', brazo: 'brazo', pierna: 'pierna', femoral: 'femoral', gluteo: 'glúteo', pantorrilla: 'pantorrilla', abdomen: 'abdomen' };
const SW_GC = { pecho: 'P', espalda: 'E', hombro: 'Ho', biceps: 'Bi', triceps: 'Tr', brazo: 'B', pierna: 'Pi', femoral: 'F', gluteo: 'G', pantorrilla: 'Pa', abdomen: 'A' };
const SW_AC = { correr: ['C', 'Carrera'], caminar: ['Ca', 'Caminata'], bici: ['Bi', 'Bici'], nadar: ['N', 'Natación'], yoga: ['Y', 'Yoga'], pilates: ['Pl', 'Pilates'], movilidad: ['M', 'Movilidad'], casa: ['Cs', 'En casa'], deporte: ['D', 'Deporte'], bajo: ['Bj', 'Bajo impacto'], eliptica: ['El', 'Elíptica'], escalera: ['Es', 'Escaladora'], remo: ['R', 'Remo'], circuito: ['Ci', 'Circuito'], reto: ['Rt', 'Reto'], fuerza: ['F', 'Fuerza'] };
const swCap = s => s.charAt(0).toUpperCase() + s.slice(1);

/** Nombre por músculos a partir de series por grupo: {pecho: 8, hombro: 6} → "Hombro y pecho". */
function swMuscles(counts) {
  const c = {}; Object.keys(counts).forEach(g => { if (counts[g] > 0 && SW_GN[g]) c[g] = counts[g]; });
  if (c.biceps && c.triceps) { c.brazo = c.biceps + c.triceps; delete c.biceps; delete c.triceps; }
  const legs = ['pierna', 'femoral', 'gluteo'].filter(g => c[g]);
  if (legs.length >= 2) { const n = legs.reduce((a, g) => a + c[g], 0); legs.forEach(g => delete c[g]); c.pierna = n; }
  let L = Object.keys(c).sort((a, b) => c[b] - c[a]);
  const tot = L.reduce((a, g) => a + c[g], 0); if (!tot) return null;
  const main = L.filter(g => !['pantorrilla', 'abdomen'].includes(g)); if (main.length) L = main;
  const big = L.filter(g => c[g] >= tot * 0.18);
  if (big.length >= 4) return { label: 'Cuerpo completo', code: 'CC' };
  const top = (big.length ? big : L).slice(0, 3), names = top.map(g => SW_GN[g]);
  const label = swCap(names.length > 1 ? names.slice(0, -1).join(', ') + ' y ' + names[names.length - 1] : names[0]);
  return { label, code: top.slice(0, 2).map(g => SW_GC[g]).join('·') };
}
/** Nombre de un entreno planeado por sus ejercicios. */
function swWorkoutLabel(w) {
  if (w.hyrox) return { label: 'HYROX', code: 'H' };
  const c = {}; (w.ex || []).forEach(e => { const g = exInfo(e[0]).g; c[g] = (c[g] || 0) + Number(e[1] || 1); });
  return swMuscles(c) || { label: w.name, code: '•' };
}

/** Lo que hiciste un día: lista de piezas y un resumen. */
function swDay(date) {
  const out = [];
  const ses = DB.sessions.filter(s => s.date === date && (s.end || (DB.active === s.id)));
  if (ses.length) {
    const ids = new Set(ses.map(s => s.id)), c = {}, exs = {};
    DB.lifts.forEach(l => { if (ids.has(l.sid)) { const g = exInfo(l.ex).g; c[g] = (c[g] || 0) + 1; exs[l.ex] = (exs[l.ex] || 0) + 1; } });
    const m = swMuscles(c);
    const live = ses.some(s => !s.end);
    if (m) out.push({ k: 'gym', code: m.code, label: m.label, live, exs, ses });
    else if (ses.some(s => s.end)) out.push({ k: 'gym', code: 'F', label: ses[0].dayName || 'Entreno', live, exs, ses });
  }
  const H = DB.hyrox;
  const hxS = H ? (H.sessions || []).filter(s => s.date === date) : [], hxR = H ? (H.results || []).filter(r => r.date === date) : [];
  const acts = (DB.activities || []).filter(a => a.date === date), hxAct = [];
  acts.forEach(a => { const w = a.wod && typeof wodById === 'function' ? wodById(a.wod) : null; if (w && w.disc === 'hyrox') hxAct.push(a); });
  if (hxS.length || hxR.length || hxAct.length) out.push({ k: 'hyrox', code: 'H', label: 'HYROX', det: hxS.map(s => s.n).concat(hxAct.map(a => a.note)).filter(Boolean) });
  const runs = (DB.runs || []).filter(r => r.date === date);
  if (runs.length) { const km = runs.reduce((a, r) => a + (r.km || 0), 0); out.push({ k: 'run', code: 'C', label: km ? `Carrera ${fmt(km, 1)} km` : 'Carrera' }); }
  acts.filter(a => !hxAct.includes(a) && !(a.type === 'correr' && runs.length)).forEach(a => {
    const w = a.wod && typeof wodById === 'function' ? wodById(a.wod) : null;
    const A = SW_AC[a.type] || [a.type.slice(0, 2), ACTIVITY_TYPES[a.type] ? ACTIVITY_TYPES[a.type][1] : a.type];
    const lab = w && typeof DISC !== 'undefined' && DISC[w.disc] ? DISC[w.disc].n : A[1];
    if (!out.some(x => x.label === lab)) out.push({ k: w && w.disc === 'spartan' ? 'spartan' : 'act', code: w && w.disc === 'spartan' ? 'Sp' : A[0], label: lab, min: a.min });
  });
  return out;
}
/** 48.8 · Entreno planeado de hoy o de un día que viene. Personalizada: por día de la semana. Predefinida: es un
 *  ciclo, así que hoy toca nextDay() (lo mismo que dice Hoy) y los demás días siguen la secuencia. */
function swPlanned(k, today) {
  const key = DB.profile.routine;
  const d0 = addDays(weekKey(todayStr()), k); if (key === 'custom' || fdHas(d0)) return dayPlan(d0);
  const nd = fdNext(key), D = getRoutine(key).days; if (!nd || k < today) return null;
  const doneToday = DB.sessions.some(s => s.routine === key && s.end && s.date === todayStr());
  if (doneToday && k === today) return null;
  const d = D[(D.indexOf(nd) + k - today - (doneToday ? 1 : 0)) % D.length];
  return d.rest ? null : { name: d.name.split('·').pop().trim(), ex: d.ex || [], dayId: d.id, hyrox: d.hyrox };
}
/** Los 7 días de esta semana con lo hecho, el plan o descanso. */
function swWeek() {
  const t = todayStr(), wk = weekKey(t), ti = weekdayIdx(t);
  return SW_AB.map((ab, k) => {
    const d = addDays(wk, k), did = swDay(d), w = swPlanned(k, ti), xs = dxLeft(d), sp = xs.length && xs.every(x => x.k === 's'), pl = w ? swWorkoutLabel(w) : xs.length ? { label: sp ? 'Spartan' : dxName(xs.find(x => x.k === 'c')), code: sp ? 'Sp' : 'Ca' } : null; if (w && pl && xs.length) pl.label += sp ? ' + Spartan' : ' + cardio';
    const base = { k, d, ab, today: d === t, future: d > t, plan: pl, w, pk: w ? (w.hyrox ? 'h' : 'g') : xs.length ? (sp ? 'e' : 'c') : '' };
    if (did.length) {
      const g = did.find(x => x.k === 'gym') || did[0];
      return { ...base, did, kind: g.k, code: g.code, label: did.map(x => x.label).join(' + '), live: did.some(x => x.live) };
    }
    if (d > t || d === t) return pl ? { ...base, kind: 'plan', code: pl.code, label: pl.label } : { ...base, kind: d === t ? 'resttoday' : 'restplan', code: '—', label: 'Descanso' };
    return { ...base, kind: 'rest', code: '—', label: 'Descanso' };
  });
}
function swStripHtml() {
  const W = swWeek(), done = W.filter(x => x.did).length;
  return `<div class="sw" id="sw">
    <div class="sw-h"><b>Tu semana</b><small>${done} ${done === 1 ? 'día activo' : 'días activos'} · toca un día</small></div>
    <div class="sw-strip">${W.map(x => `<button class="sw-d k-${x.kind}${x.kind === 'plan' ? ' pk-' + x.pk : ''}${x.today ? ' today' : ''}${x.future ? ' fut' : ''}" data-swd="${x.d}"><small>${x.ab}</small><b>${esc(x.code)}</b><em>${esc(x.label)}</em></button>`).join('')}</div></div>`;
}
function swBind(root) { $$('[data-swd]', root || document).forEach(b => b.onclick = () => openSwDay(b.dataset.swd)); }

function openSwDay(date) {
  const x = swWeek().find(y => y.d === date) || { did: swDay(date), d: date };
  const did = x.did || [], t = todayStr();
  const body = did.length ? did.map(p => `<div class="sw-p k-${p.k}"><b class="sw-code">${esc(p.code)}</b><span><b>${esc(p.label)}${p.live ? ' · en curso' : ''}</b>${p.exs ? `<small>${Object.keys(p.exs).map(e => `${esc(e)} · ${p.exs[e]} ${p.exs[e] === 1 ? 'serie' : 'series'}`).join('<br>')}</small>` : p.det && p.det.length ? `<small>${p.det.map(esc).join(' · ')}</small>` : p.min ? `<small>${p.min} min</small>` : ''}</span></div>${(p.ses || []).map(s => `<button class="secondary block" data-swses="${s.id}" style="margin-bottom:8px">${s.end ? 'Ver o editar' : 'Continuar'}${p.ses.length > 1 ? ': ' + esc(s.dayName) : ''}</button>`).join('')}`).join('')
    : `<div class="sw-p k-rest"><b class="sw-code">—</b><span><b>${date > t ? (x.plan ? 'Plan: ' + esc(x.plan.label) : 'Descanso') : date === t && x.plan ? 'Hoy toca: ' + esc(x.plan.label) : 'Descanso'}</b><small>${date > t ? (x.plan ? esc(x.w.name) + ' · ' + x.w.ex.length + ' ejercicios' : 'Recuperar también es entrenar.') : date === t && x.plan ? 'Cuando lo hagas, aquí verás lo que trabajaste.' : 'Sin entreno ni actividad registrada. Si hiciste algo, regístralo con el botón +.'}</small></span></div>`;
  const pl = x.plan && did.length && x.kind === 'gym' && x.plan.label !== x.label ? `<p class="small muted">Tu plan decía ${esc(x.plan.label.toLowerCase())}; hiciste ${esc(x.label.toLowerCase())}. El cerebro cuenta lo que hiciste.</p>` : '';
  openModal(`<div class="hx-eyebrow">TU SEMANA</div><h3 style="margin:2px 0 8px">${WEEKDAYS[(new Date(date + 'T12:00:00').getDay() + 6) % 7]} ${esc(longDate(date))}</h3>${body}${pl}
    ${date === t && !did.length && x.plan ? '<button class="block" id="sw-go">Empezar ' + esc(x.plan.label.toLowerCase()) + '</button>' : ''}
    <button class="ghost block" id="sw-x">← Volver</button>`, m => {
    const g = $('#sw-go', m); if (g) g.onclick = () => { closeModal(true); if (x.w.dayId) startSession(DB.profile.routine, x.w.dayId); else startSession('custom', null, x.w.id); showTab('train'); window.scrollTo(0, 0); };
    $$('[data-swses]', m).forEach(b => b.onclick = () => { const s = DB.sessions.find(y => y.id === b.dataset.swses); if (s && s.end) openSessionDetail(s.id); else { closeModal(true); showTab('train'); } });
    $('#sw-x', m).onclick = () => closeModal();
  });
}

window.addEventListener('load', () => {
  // Hoy: debajo de tu meta del día
  const rh = renderHome; renderHome = function () {
    const r = rh.apply(this, arguments);
    try { const v = $('#view-home'); if (v && !$('#sw', v)) { const a = $('#td-goal', v); if (a) a.insertAdjacentHTML('afterend', swStripHtml()); else v.insertAdjacentHTML('afterbegin', swStripHtml()); swBind(v); } } catch (e) { console.error(e); }
    return r;
  };
  // Entrenar: arriba de tu plan (sin sesión en curso)
  const rt = renderTrain; renderTrain = function () {
    const r = rt.apply(this, arguments);
    try {
      const v = $('#view-train');
      if (v && !(DB.active && activeSession()) && !$('#sw', v)) { const a = $('#st-open', v) || $('.tp-card', v) || $('.pn-head', v); if (a) a.insertAdjacentHTML('afterend', swStripHtml()); else v.insertAdjacentHTML('afterbegin', swStripHtml()); swBind(v); }
    } catch (e) { console.error(e); }
    return r;
  };
  // Tarjeta de rutina (L–D): lo hecho manda; lo que viene se nombra por músculos
  if (typeof routineCard === 'function') {
    const rc = routineCard; routineCard = function () {
      const h = rc.apply(this, arguments); if (DB.profile.routine !== 'custom') return h;
      const W = swWeek();
      return h.replace(/<button class="rd-chip ([^"]*)" data-rday="(\d)"><b>([^<]*)<\/b><small>[^<]*<\/small><\/button>/g, (all, cls, k, nm) => {
        const x = W[Number(k)]; const c = cls.replace(/\b(work|rest)\b/, x.kind === 'plan' || x.did ? 'work' : 'rest') + (x.did ? ' did' : '');
        return `<button class="rd-chip ${c}" data-rday="${k}"><b>${nm}</b><small>${x.did ? '✓ ' : ''}${esc(x.label)}</small></button>`;
      });
    };
  }
});
