'use strict';
/* =====================================================================
 *  48.5 · TU SEMANA POR ETAPAS + MEDALLA EN CADA EJERCICIO
 *  - La vista por etapas del CBum natural, ahora para cualquier rutina personalizada
 *    (Coach IA, Mis rutinas o CBum): volumen, definición, mantenimiento y semana pico.
 *    Básicos conservan series en definición; accesorios bajan. Se puede deshacer y la
 *    Temporada la mueve sola cuando cambias de fase.
 *  - Cada ejercicio muestra su siguiente medalla y cuánto falta (kg, reps o sesiones),
 *    en la semana y dentro de la sesión.
 * ===================================================================== */
const ST_D = {
  vol: 'Todas las series de tu rutina. Doble progresión: llega al tope de reps en todas las series y sube el peso.',
  def: 'Mismos ejercicios, pesos y series que en volumen. Si tu fuerza baja, quito una serie en dos accesorios de ese músculo. Cardio aparte: primero pasos.',
  mant: '3 series en los básicos y 2 en accesorios. Conservas todo con menos fatiga.',
  pico: 'Para un show o fotos: 2 series por ejercicio, sin fallo y sin récords. Solo bombeo. Nada de cortar agua ni sodio.'
};
const ST_WD = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'];

/* ---------- Medalla siguiente de cada ejercicio ---------- */
let MXC = null, MXT = 0;
function mxCtx() {
  if (!MXC || Date.now() - MXT > 1500) {
    const fam = {}; mdCatalog().forEach(m => { (fam[m.fam] = fam[m.fam] || []).push(m); });
    Object.values(fam).forEach(L => L.sort((a, b) => a.ord - b.ord));
    MXC = { c: mdCtx(), st: mdState(), fam }; MXT = Date.now();
  }
  return MXC;
}
function mxReset() { MXC = null; }
const mxKey = n => Object.keys(MD_LIFTS).find(k => MD_LIFTS[k].ex.includes(n));
const mxBw = n => Object.keys(MD_BW).find(k => MD_BW[k].ex.includes(n));
/** Hasta 2 medallas siguientes para el ejercicio: primero la de fuerza, luego la más cercana. */
function mxNext(name) {
  const X = mxCtx(), k = mxKey(name), b = mxBw(name), out = [];
  const nx = f => { const L = X.fam[f]; if (!L) return null; const m = L.find(x => !X.st.got[x.id]); return m ? { m, p: mdProgress(m, X.c), v: mdVal(m, X.c) || 0 } : null; };
  // 56.1: si trabajas a 8 reps o más, primero la que se gana con reps
  const lt = k ? eqLast(k, name) : null, hi = lt && lt.r >= 8;
  if (k) (hi ? ['eq-' + k, 'max-' + k] : ['max-' + k, 'eq-' + k]).concat(['rel-' + k, 'gain-' + k, 'times-' + k]).forEach(f => { const r = nx(f); if (r) { r.ex = name; out.push(r); } });
  if (b) { const r = nx('bw-' + b); if (r) out.unshift(r); }
  if (!out.length) {   // sin familia propia: "reps con peso" con tus mejores series de este ejercicio
    const ls = DB.lifts.filter(l => l.ex === name && l.r > 0 && l.w > 0);
    let best = null;
    if (ls.length) Object.keys(X.fam).filter(f => f.startsWith('rw-')).forEach(f => {
      const w = Number(f.slice(3)), reps = ls.reduce((a, l) => l.w >= w - 0.01 ? Math.max(a, l.r) : a, 0); if (!reps) return;
      const m = X.fam[f].find(x => !X.st.got[x.id]); if (!m) return;
      const p = Math.min(1, reps / m.goal); if (!best || p > best.p || (p === best.p && w > best.w)) best = { m, p, v: reps, w };
    });
    if (!best) {   // ejercicio nuevo: la primera medalla de reps con peso que te falta
      const f = Object.keys(X.fam).filter(f => f.startsWith('rw-')).sort((a, b) => Number(a.slice(3)) - Number(b.slice(3))).find(f => X.fam[f].some(x => !X.st.got[x.id]));
      if (f) best = { m: X.fam[f].find(x => !X.st.got[x.id]), p: 0, v: 0 };
    }
    if (best) out.push(best);
  }
  { const r = nx('esf-' + exInfo(name).g); if (r) out.push(r); }
  if (!out.length) return [];
  const [first, ...rest] = out; return [first].concat(rest.filter(r => r.p > 0).sort((a, b) => b.p - a.p)).slice(0, 2);
}
function mxMiss(r) {
  const m = r.m, v = r.v || 0, g = m.goal, d = g - v, f = d === 1 ? 'falta' : 'faltan';
  if (m.stat === 'liftMax') return v ? `${f} ${fmt(d, d % 1 ? 1 : 0)} kg` : 'anota tu primera serie';
  if (m.stat === 'eqMax') return eqMiss(m, r.ex);
  if (m.stat === 'hardMg') return `${f} ${d} ${d === 1 ? 'serie' : 'series'}`;
  if (m.stat === 'liftTimes') return `${f} ${d} ${d === 1 ? 'sesión' : 'sesiones'}`;
  if (m.stat === 'liftGain') return `vas en ${v >= 0 ? '+' : ''}${fmt(v, 1)} %`;
  if (m.stat === 'rel') return `vas en ${fmt(v, 2)}× tu peso`;
  if (m.stat === 'bwReps' || m.stat === 'repsAt') return v ? `${f} ${d} ${d === 1 ? 'rep' : 'reps'}` : 'anota tu primera serie';
  return `${Math.round(r.p * 100)} %`;
}
/** Línea con la siguiente medalla. full = también la segunda más cercana. */
function mxLine(name, full) {
  let L = []; try { L = mxNext(name); } catch (e) { console.error(e); }
  if (!L.length) return '';
  const row = r => { const pct = Math.round(r.p * 100); return `<button class="mx-line${pct >= 90 ? ' near' : ''}" data-mxmd="${r.m.id}">${ico('medal', 14)}<span class="mx-n">${esc(r.m.n)}</span><i class="mx-bar"><b style="--w:${pct}%"></b></i><em>${esc(mxMiss(r))}</em></button>`; };
  return `<div class="mx">${row(L[0])}${full && L[1] ? row(L[1]) : ''}</div>`;
}
/** Toque en la línea: abre la medalla; con ret, su botón regresa a donde estabas. */
function mxBind(root, ret) {
  $$('[data-mxmd]', root || document).forEach(b => b.onclick = ev => {
    ev.stopPropagation(); openMedal(b.dataset.mxmd);
    const x = $('#md-x'); if (ret && x) { x.textContent = '← Volver'; x.onclick = ret; }
  });
}

/* ---------- Etapas para cualquier rutina ---------- */
function stPlanWorkouts() { const seen = new Set(); return (DB.plan || []).map(id => workoutById(id)).filter(w => w && !seen.has(w.id) && seen.add(w.id)); }
function stUsable() { return DB.profile.routine === 'custom' && stPlanWorkouts().length > 0; }
/** Etapa actual: la que tienen tus entrenos (así "Deshacer" la regresa también). */
function stCur() {
  const c = {}; stPlanWorkouts().forEach(w => { const k = w.cbn && DB.profile.cbn ? (w.stK || DB.profile.cbn.stage) : (w.stK || 'vol'); c[k] = (c[k] || 0) + 1; });
  return Object.keys(c).sort((a, b) => c[b] - c[a])[0] || 'vol';
}
function stBase(w, e) { const b = w.stBase && w.stBase[e[0]]; return b ? b : [e[1], String(e[2]).replace(/ · sin fallo$/, '')]; }
function stSets(name, base, k) {
  const c = exInfo(name).t === 'c';
  if (k === 'def') return base;   // 71.0: empieza con tus mismas series; los pasos los reparte hdAlloc
  if (k === 'mant') return c ? Math.min(3, base) : 2;
  if (k === 'pico') return Math.min(base, 2);
  return base;
}
const stReps = (r, k) => k === 'pico' ? `${r} · sin fallo` : r;
/** Ejercicios de un entreno en la etapa k (sin guardar). */
function stPreview(w, k) {
  if (k === 'def' && typeof hdBaseOf === 'function') {
    const S = hdS(), A = S ? hdAlloc(hdItems(), S.cut) : {};
    return w.ex.map((e, j) => { const [n, r, t] = hdBaseOf(w, e, j), q = A[w.id + ':' + j] || 0, nf = t === 'f' && n - q <= 3; return [e[0], n - q, nf ? String(r).replace(/\s*·\s*FST-7/, '') : r, nf ? 75 : e[3]].concat(e.slice(4)); });
  }
  if (w.cbn && typeof CN_DAYS !== 'undefined') {
    const T = CN_DAYS[w.cbn - 1].ex;
    return w.ex.map((e, j) => { const s = T.find(x => x.c.includes(e[0])) || (w.ex.length === T.length ? T[j] : null); const f = cnFst().includes(w.cbn - 1); return s ? [e[0], cnSets(s, k, f), cnReps(s, k, f), e[3]].concat(e.slice(4)) : e; });
  }
  return w.ex.map(e => { const [bs, br] = stBase(w, e); return [e[0], stSets(e[0], Number(bs), k), stReps(br, k), /FST/.test(String(br)) && !/FST/.test(String(e[2])) ? 35 : e[3]].concat(e.slice(4)); });
}
function stApplyNow(k) {
  stPlanWorkouts().forEach(w => {
    if (!w.cbn) { w.stBase = w.stBase || {}; w.ex.forEach(e => { if (!w.stBase[e[0]]) w.stBase[e[0]] = stBase(w, e); }); }
    w.ex = stPreview(w, k); w.stK = k;
  });
  if (DB.profile.cbn && stPlanWorkouts().some(w => w.cbn)) DB.profile.cbn.stage = k;
}
function stApply(k, quiet) {
  if (quiet) { stApplyNow(k); saveData(); return; }
  mrDo(`Tu rutina: etapa de ${CN_ST[k].n.toLowerCase()}`, () => stApplyNow(k));
}

function openStages(back, sel) {
  if (!stUsable()) {
    return openModal(`<div class="hx-eyebrow">TU RUTINA</div><h3 style="margin:2px 0 4px">Tu semana por etapas</h3><p class="small muted">Las etapas funcionan con una rutina personalizada. Crea la tuya con el Coach IA o en Mis rutinas.</p>
      ${typeof openMyRoutines === 'function' ? '<button class="block" id="st-my">Ir a Mis rutinas</button>' : ''}<button class="ghost block" id="st-x">← Volver</button>`, m => {
      const my = $('#st-my', m); if (my) my.onclick = () => openMyRoutines();
      $('#st-x', m).onclick = () => back ? back() : closeModal();
    });
  }
  const cur = stCur(), rec = cnRecommend(); sel = sel || cur;
  const days = (DB.plan || []).map((id, d) => ({ d, w: workoutById(id) })).filter(x => x.w);
  const tot = {}; days.forEach(x => stPreview(x.w, sel).forEach(e => { const g = exInfo(e[0]).g; tot[g] = (tot[g] || 0) + Number(e[1]); }));
  openModal(`<div class="cb st"><div class="hx-eyebrow">TU RUTINA</div><h3 style="margin:2px 0 4px">${esc(DB.profile.customName || 'Tu semana')}</h3>
    <p class="small muted" style="margin-top:0">Tu rutina en cada etapa de la temporada. Cada ejercicio te dice cuánto falta para su siguiente medalla.</p>
    <div class="cn-on">${ico('check', 18)}<span><b>Etapa actual: ${CN_ST[cur].n.toLowerCase()}</b><small>${cur !== rec ? `Con tus datos te sugiero ${CN_ST[rec].n.toLowerCase()}.` : 'Va con tu fase actual.'}${typeof tpOn === 'function' && tpOn() ? ' Cambia sola cuando cambias de fase en tu temporada.' : ''}</small></span></div>
    <div class="ds-h">Etapa</div>
    <div class="cn-st">${Object.keys(CN_ST).map(k => `<button data-stk="${k}" class="${sel === k ? 'on' : ''}">${ico(CN_ST[k].ico, 16)}${CN_ST[k].n}${k === rec ? '<i>✓</i>' : ''}</button>`).join('')}</div>
    <p class="small cn-std">${esc(days.some(x => x.w.cbn) ? CN_ST[sel].d : ST_D[sel])}</p>
    <div class="ds-h">Tu semana · ${days.length} ${days.length === 1 ? 'día' : 'días'}</div>
    <div class="cn-days">${days.map((x, i) => `<details${i === 0 ? ' open' : ''}><summary><b>${ST_WD[x.d]} · ${esc(x.w.name)}</b><small>${stPreview(x.w, sel).length} ejercicios · ${stPreview(x.w, sel).reduce((a, e) => a + Number(e[1]), 0)} series</small></summary><ol>${stPreview(x.w, sel).map(e => `<li class="${/FST/.test(e[2]) ? 'fst' : ''}"><span>${esc(e[0])}</span><em>${e[1]} × ${esc(e[2])}</em>${mxLine(e[0])}</li>`).join('')}</ol></details>`).join('')}</div>
    <p class="small muted">Series por semana: ${['pecho', 'espalda', 'hombro', 'pierna', 'femoral', 'gluteo', 'biceps', 'triceps'].filter(g => tot[g]).map(g => `${GROUPS[g]} ${tot[g]}`).join(' · ')}.</p>
    <button class="block" id="st-go">${sel === cur ? `Ya estás en ${CN_ST[sel].n.toLowerCase()} ✓` : `Pasar a ${CN_ST[sel].n.toLowerCase()}`}</button>
    ${typeof openMyRoutines === 'function' ? '<button class="secondary block" id="st-edit" style="margin-top:8px">Cambiar ejercicios o días</button>' : ''}
    <button class="ghost block" id="st-x">← ${back ? 'Volver' : 'Cerrar'}</button></div>`, m => {
    $$('[data-stk]', m).forEach(b => b.onclick = () => openStages(back, b.dataset.stk));
    $('#st-go', m).onclick = () => { if (sel === cur) return; stApply(sel); openStages(back, sel); };
    const ed = $('#st-edit', m); if (ed) ed.onclick = () => openMyRoutines();
    mxBind(m, () => openStages(back, sel));
    $('#st-x', m).onclick = () => back ? back() : closeModal();
  });
}

window.addEventListener('load', () => {
  // Medalla en cada ejercicio de la sesión
  const inj = (h, name) => { const l = mxLine(name, h.includes('<div class="ex-body">')); if (!l) return h; return h.includes('<div class="ex-body">') ? h.replace('<div class="ex-body">', '<div class="ex-body">' + l) : h.replace(/<\/div>\s*$/, l + '</div>'); };
  if (typeof exerciseCard === 'function') { const ec = exerciseCard; exerciseCard = function (s, e) { return inj(ec.apply(this, arguments), e[0]); }; }
  if (typeof guidedCard === 'function') { const gc = guidedCard; guidedCard = function (s, e) { return inj(gc.apply(this, arguments), e[0]); }; }
  const rs = renderSession; renderSession = function () { mxReset(); const r = rs.apply(this, arguments); mxBind($('#view-train')); return r; };
  // Al ganar una medalla, la línea se recalcula
  if (typeof medalScan === 'function') { const ms = medalScan; medalScan = function () { const r = ms.apply(this, arguments); mxReset(); return r; }; }
  // La temporada mueve la etapa de cualquier rutina que ya use etapas
  if (typeof tpSetPhase === 'function') {
    const sp = tpSetPhase; tpSetPhase = function (ph) {
      const r = sp.apply(this, arguments);
      try { const k = CN_FROM_TP[ph]; if (k && stUsable() && stPlanWorkouts().some(w => w.stK && !w.cbn) && stCur() !== k) { stApply(k, true); setTimeout(() => toast(`Tu rutina pasó a ${CN_ST[k].n.toLowerCase()}`), 700); } } catch (e) { console.error(e); }
      return r;
    };
  }
  // Si el coach rehace la rutina, conserva la etapa
  if (typeof aiApply === 'function') {
    const aa = aiApply; aiApply = function () { const k = stUsable() ? stCur() : 'vol'; const r = aa.apply(this, arguments); try { if (k !== 'vol' && stUsable()) stApply(k, true); } catch (e) { console.error(e); } return r; };
  }
  // Entrada en Entrenar
  const rt = renderTrain; renderTrain = function () {
    const r = rt.apply(this, arguments);
    try {
      const v = $('#view-train');
      if (v && stUsable() && !(DB.active && activeSession()) && !$('#st-open', v)) {
        const k = stCur(), html = `<button class="kit-item st-entry" id="st-open">${ico('layers', 22)}<span class="grow"><b>Tu semana por etapas</b><small>${CN_ST[k].n} · medallas por ejercicio</small></span>${ico('chevron-right', 16)}</button>`;
        const a = $('.tp-card', v) || $('.dlw-card', v) || $('.pn-head', v);
        if (a) a.insertAdjacentHTML('afterend', html); else v.insertAdjacentHTML('afterbegin', html);
        $('#st-open', v).onclick = () => openStages();
      }
    } catch (e) { console.error(e); }
    return r;
  };
  if (typeof openTp === 'function') {
    const ot = openTp; openTp = function () {
      const r = ot.apply(this, arguments);
      const k = $('#modal .kit-list'); if (k && !$('#st-t', k) && stUsable()) { k.insertAdjacentHTML('afterbegin', `<button class="kit-item" id="st-t">${ico('layers', 22)}<span class="grow"><b>Tu semana por etapas</b><small>${CN_ST[stCur()].n} · medallas por ejercicio</small></span>${ico('chevron-right', 16)}</button>`); $('#st-t', k).onclick = () => openStages(openTp); }
      return r;
    };
  }
  if (typeof openMyRoutines === 'function') {
    const om = openMyRoutines; openMyRoutines = function () {
      const r = om.apply(this, arguments);
      const m = $('#modal'); if (m && stUsable() && !$('#st-mr', m)) { const h = $('h3', m); const html = `<button class="kit-item" id="st-mr" style="margin:6px 0 10px">${ico('layers', 22)}<span class="grow"><b>Tu semana por etapas</b><small>${CN_ST[stCur()].n} · volumen, definición, mantenimiento o pico</small></span>${ico('chevron-right', 16)}</button>`; if (h) h.insertAdjacentHTML('afterend', html); else m.insertAdjacentHTML('afterbegin', html); $('#st-mr', m).onclick = () => openStages(openMyRoutines); }
      return r;
    };
  }
});
