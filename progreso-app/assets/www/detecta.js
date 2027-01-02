'use strict';
/* =====================================================================
 *  82.4 · FIERRO SE DA CUENTA DEL TIPO DE SERIE por lo que anotas
 *  Los testers anotan peso y repeticiones, no tipos. Una bajada anotada aparte se contaba como otra serie.
 *   - Menos peso casi sin descanso: descendente.   - Mismo peso, pocas más, pausa corta: pausa-descanso o myo-reps.
 *   - 3, 4, 5, 6 y 7: 3-7.   - Peso arriba y repeticiones abajo: pirámide (solo se marca, no junta nada).
 *  Junta dos series en una, así que pregunta. Si dices que sí dos veces en un ejercicio, la siguiente la junta sola, con Deshacer.
 *  Si anotas todo de corrido al final (menos de 10 s entre series), nunca junta sola: no hay forma de saber cuánto descansaste.
 *  DB.profile.sd = { ejercicio: aciertos }   Los 75 y 60 segundos son criterio de FIERRO.
 * ===================================================================== */
const SD_N = { dset: 'descendente', rp: 'pausa-descanso', myo: 'myo-reps', s37: '3-7' };
const sdParts = l => l.seg || [[l.w, l.r]], sdEnd2 = l => l.t2 || l.t || 0;
/** ¿La serie nueva es continuación de la anterior? Devuelve el tipo o null. */
function sdKind(a, b) {
  if (!a || !b || !(a.w > 0) || a.tech === 'calent' || a.odd && a.st !== 's37') return null; const gap = (sdEnd2(b) - sdEnd2(a)) / 1000, P = sdParts(a), L = P[P.length - 1]; if (gap < 0) return null;
  if (b.w < L[0] * 0.93) return gap <= 75 && P.length < 5 && (!a.st || a.st === 'dset' || a.seg == null) ? 'dset' : null;
  if (Math.abs(b.w - L[0]) > 0.01 || gap > 60) return null; const R = P.map(x => x[1]).concat(b.r); if (R.join() === '3,4,5,6,7'.slice(0, R.join().length) && R.length >= 2) return 's37';
  if (a.seg && a.st === 'dset') return null; return b.r <= P[0][1] * 0.6 ? R.length >= 4 && P[0][1] >= 12 && R.slice(1).every(x => x <= 6) ? 'myo' : 'rp' : null;
}
/** Junta b dentro de a. Se cuenta como una serie y solo la primera parte vale para récords. */
function sdJoin(s, i, a, b, k) {
  const e = sessionExercises(s)[i], full = rgSets(s, e[0]).length >= e[1]; a.seg = sdParts(a).map(x => x.slice()).concat(sdParts(b)); a.st = a.tech = k; a.t2 = sdEnd2(b); if (k === 's37') { a.sp = a.seg.map(x => x[1]).join('-'); a.r = Math.max(...a.seg.map(x => x[1])); a.odd = 1; rgUndoPR(a.id); } else if (a.st !== 's37') { delete a.sp; delete a.odd; a.r = a.seg[0][1]; }
  DB.lifts = DB.lifts.filter(x => x !== b); rgUndoPR(b.id); if (full) { s.sets = s.sets || {}; s.sets[i] = rgSets(s, e[0]).length; }
}
const sdTxt = (a, b, u) => sdParts(a).concat(sdParts(b)).map(x => `${rgW(x[0], u)} × ${x[1]}`).join(', ');
/** Después de guardar una serie. */
function sdSee(s, i) {
  const e = sessionExercises(s)[i], L = rgSets(s, e[0]), b = L[L.length - 1], a = L[L.length - 2], P = typeof seOn === 'function' && seOn(s, i); SESS_UI.sdA = null; if (!b || P || rgIsSec(e[2]) || coOld(s)) return;
  const k = b.seg ? null : sdKind(a, b); if (k && !(s.sdNo || {})[e[0]]) { const Q = DB.profile.sd || {}, gap = (b.t - sdEnd2(a)) / 1000; if ((Q[e[0]] || 0) >= 2 && gap >= 10) { const n = e[0]; return coDo(s, `Detecté una ${SD_N[k]}: ${sdTxt(a, b, unitFor(n))}`, () => sdJoin(s, i, a, b, k)); } SESS_UI.sdA = { i, a: a.id, b: b.id, k }; return; }
  /* Pirámide: se marca sola porque no cambia ningún número */
  const N = L.filter(l => !l.seg); if (N.length >= 3 && N.length === L.length) { const up = N.every((l, n) => !n || (l.w > N[n - 1].w && l.r < N[n - 1].r)), dn = N.every((l, n) => !n || (l.w < N[n - 1].w && l.r > N[n - 1].r)); if (up || dn) { const was = N.some(l => l.st); N.forEach(l => { l.st = up ? 'asc' : 'desc'; }); SESS_UI.sdP = { i, sid: s.id, k: up ? 'pirámide' : 'pirámide invertida' }; if (!was) saveData(); } else if (SESS_UI.sdP && SESS_UI.sdP.i === i) { SESS_UI.sdP = null; N.forEach(l => { if (['asc', 'desc'].includes(l.st)) delete l.st; }); } } else if (SESS_UI.sdP && SESS_UI.sdP.i === i) SESS_UI.sdP = null;
}
function sdYes(s) { const A = SESS_UI.sdA, L = A && DB.lifts.filter(l => [A.a, A.b].includes(l.id)); SESS_UI.sdA = null; if (!A || L.length < 2) return keepScroll(() => renderSession(s)); const a = L.find(l => l.id === A.a), b = L.find(l => l.id === A.b), Q = DB.profile.sd = DB.profile.sd || {}; Q[a.ex] = (Q[a.ex] || 0) + 1; coDo(s, `Listo: cuenta como 1 ${SD_N[A.k]}`, () => sdJoin(s, A.i, a, b, A.k)); }
function sdNo(s) { const A = SESS_UI.sdA; SESS_UI.sdA = null; if (A) { const n = sessionExercises(s)[A.i][0]; (s.sdNo = s.sdNo || {})[n] = 1; if (DB.profile.sd) delete DB.profile.sd[n]; saveData(); } keepScroll(() => renderSession(s)); }
/* ---------- "Bajé el peso y seguí" ---------- */
function sdOpen(s, i) { const e = sessionExercises(s)[i], L = rgSets(s, e[0]), l = L[L.length - 1]; if (!l) return; const u = unitFor(e[0]), P = sdParts(l), q = P[P.length - 1], st = stepFor(e[0], u), w = fromKg(q[0], u); SESS_UI.sdX = { i, id: l.id, w: Math.max(st, Math.min(Math.round(w * 0.8 / st) * st, rgW(q[0], u) - st)), r: 6 }; SESS_UI.sdA = null; stopRest(); keepScroll(() => renderSession(s)); const f = $('#sd-w'); if (f) { f.focus(); f.select(); } }
function sdSave(s) {
  const X = SESS_UI.sdX, l = X && DB.lifts.find(x => x.id === X.id); if (!l) return; const e = sessionExercises(s)[X.i], u = unitFor(e[0]), w = num($('#sd-w').value), r = num($('#sd-r').value), P = sdParts(l), lw = P[P.length - 1][0]; if (w == null || !(w > 0)) return toast('Escribe el peso'); if (!(r >= 1 && r <= 100)) return toast('Revisa las repeticiones');
  const k = toKg(w, u) < lw - 0.01 ? 'dset' : l.st === 'myo' || l.st === 's37' ? l.st : 'rp'; SESS_UI.sdX = null;
  coDo(s, `Cuenta como 1 ${SD_N[k]}`, () => { sdJoin(s, X.i, l, { id: 'x', ex: l.ex, w: Math.round(toKg(w, u) * 1000) / 1000, r: Math.round(r), t: sessNow(s) }, k === 's37' ? 'rp' : k); }); startRest(e[3] || 90, 'Descanso · ' + e[0], null);
}
window.addEventListener('load', () => {
  const lg = rgLog; rgLog = function (s, i, p, quiet) { const r = lg.apply(this, arguments); if (r) { SESS_UI.sdX = null; const o = SESS_UI.sdA, q = SESS_UI.sdP && SESS_UI.sdP.k; sdSee(s, i); if (!quiet && (SESS_UI.sdA || o || (SESS_UI.sdP && SESS_UI.sdP.k) !== q)) { if (SESS_UI.sdA) SESS_UI.open = i; keepScroll(() => renderSession(s)); } } return r; };
  const rt = rgTable; rgTable = function (s, e, i) {
    let h = rt.apply(this, arguments); if (rgIsSec(e[2])) return h; const L = rgSets(s, e[0]), l = L[L.length - 1], u = unitFor(e[0]); if (!l || coOld(s)) return h; const A = SESS_UI.sdA, X = SESS_UI.sdX, P = SESS_UI.sdP, P0 = seOn(s, i); let x = '';
    if (A && A.i === i && A.b === l.id) { const a = L.find(q => q.id === A.a); x = a ? `<div class="sd-q"><p><b>${A.k === 'dset' ? '¿Bajaste el peso sin descansar?' : '¿Solo descansaste unos segundos?'}</b><small>${sdTxt(a, l, u)} ${u}. Si fue así, cuenta como 1 serie ${SD_N[A.k]}.</small></p><div><button data-sdy>Sí</button><button class="secondary" data-sdn>No, son aparte</button></div></div>` : ''; }
    else if (X && X.id === l.id) x = `<div class="rg-r cur sd-x"><span class="rg-n">↓</span><span class="rg-a">Bajada</span><input class="rg-v" id="sd-w" inputmode="decimal" value="${X.w}" aria-label="Peso de la bajada en ${u}"><input class="rg-v" id="sd-r" inputmode="numeric" value="${X.r}" aria-label="Repeticiones de la bajada"><button class="rg-v" data-sdc aria-label="Cancelar">${ico('x', 16)}</button><button class="rg-c" data-sds aria-label="Guardar bajada">${ico('check', 18)}</button></div>`;
    else if (l.w > 0 && !l.odd && !P0 && sdParts(l).length < 5) x = `<button class="sd-l" data-sdo="${i}">${l.seg ? 'Bajé otra vez' : 'Bajé el peso y seguí'}</button>`;
    if (P && P.i === i && P.sid === s.id && !A) x += `<p class="sd-p">Detecté una ${P.k}.</p>`; if (!x) return h;
    let z = h.indexOf('</div>', h.indexOf(`data-rgx="${l.id}|`)) + 6; if (h.slice(z).startsWith('<div class="se-l">')) z = h.indexOf('</div>', z) + 6; return h.slice(0, z) + x + h.slice(z);
  };
  const rs = renderSession; renderSession = function (s) { const r = rs.apply(this, arguments), v = $('#view-train'), on = (q, f) => $$(q, v).forEach(b => b.onclick = f); on('[data-sdy]', () => sdYes(s)); on('[data-sdn]', () => sdNo(s)); on('[data-sds]', () => sdSave(s)); on('[data-sdc]', () => { SESS_UI.sdX = null; keepScroll(() => renderSession(s)); }); $$('[data-sdo]', v).forEach(b => b.onclick = () => sdOpen(s, Number(b.dataset.sdo)));
    $$('[data-sgi]', v).forEach(b => b.oninput = () => { const [i, p, n, f] = b.dataset.sgi.split('|'), x = rgPending(s, sessionExercises(s)[i], +i)[p], g = x.seg.map(q => q.slice()), q = num(b.value); if (q == null || q < 0) return; g[n][f === 'w' ? 0 : 1] = f === 'w' ? q : Math.max(1, Math.round(q)); const o = ((SESS_UI.draft || {})[+i] || [])[+p] || {}; rgDraft(+i, +p, { seg: g, segW: String(x.w), sgr: Object.assign({}, o.sgr, f === 'r' ? { [n]: 1 } : {}) }); }); return r; };
});
/** Con un tipo ya elegido: la meta a la vista, las repeticiones vacías para anotar las tuyas y cada bajada en su renglón. */
window.addEventListener('load', () => {
  const rt = rgTable; rgTable = function (s, e, i) {
    let h = rt.apply(this, arguments); const P = seOn(s, i); if (rgIsSec(e[2])) return h; const L = rgPending(s, e, i), u = unitFor(e[0]), D = (SESS_UI.draft || {})[i] || []; if (P) h = h.replace('<span>Antes</span>', '<span>Meta</span>');
    L.forEach((v, p) => {
      const k = h.indexOf(`data-rgok="${i}|${p}"`); if (k < 0) return; if (P) { const a = h.lastIndexOf('<div class="rg-r', k), z = h.indexOf('</div>', k) + 6, d = D[p] || {}; let row = h.slice(a, z).replace(/<span class="rg-a">[^<]*<\/span>/, `<span class="rg-a">${v.ty === 'amrap' || v.ty === 'fallo' ? 'Todas' : v.r ? `${v.r} reps` : String(e[2]).replace(/\s*reps?.*/i, '')}</span>`); if (d.r == null) row = row.replace(/(id="rgr-[^"]+"[^>]*?) value="[^"]*" placeholder="[^"]*"/, `$1 value="" placeholder="${v.r || repRange(e[2])[1]}"`); h = h.slice(0, a) + row + h.slice(z); }
      if (!v.seg || !['dset', 's61225', 'rp'].includes(v.ty)) return; const z = h.indexOf('</div>', h.indexOf(`data-rgok="${i}|${p}"`)) + 6, mine = d => d.seg && d.segW === String(v.w);
      h = h.slice(0, z) + v.seg.slice(1).map((g, n) => `<div class="rg-r sd-x"><span class="rg-n">${g[2] ? '·' : '↓'}</span><span class="rg-a">${g[2] ? g[2] + ' s' : `${g[1]} reps`}</span><input class="rg-v" data-sgi="${i}|${p}|${n + 1}|w" inputmode="decimal" value="${g[0] || ''}" placeholder="${u}" aria-label="Peso de la parte ${n + 2}"><input class="rg-v" data-sgi="${i}|${p}|${n + 1}|r" inputmode="numeric" value="${mine(D[p] || {}) && (D[p].sgr || {})[n + 1] ? g[1] : ''}" placeholder="${g[1]}" aria-label="Repeticiones de la parte ${n + 2}"><span></span><span></span></div>`).join('') + h.slice(z);
    }); return h;
  };
  /* Escribes un peso y los que siguen se acomodan al momento; las repeticiones quedan para ti */
  const sy = rgSync; rgSync = function (s, i) {
    const P = seOn(s, i); if (!P) return sy.apply(this, arguments); rgPending(s, sessionExercises(s)[i], i).forEach((v, p) => { const d = ((SESS_UI.draft || {})[i] || [])[p] || {}, w = $(`#rgw-${i}-${p}`), r = $(`#rgr-${i}-${p}`); if (w && w !== document.activeElement && w.value !== String(v.w)) w.value = v.w; if (r && r !== document.activeElement && d.r != null) r.value = d.r;
      (v.seg || []).forEach((g, n) => { const el = n && $(`[data-sgi="${i}|${p}|${n}|w"]`); if (el && el !== document.activeElement) el.value = g[0] || ''; }); });
  };
});
