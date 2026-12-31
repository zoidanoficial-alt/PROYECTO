'use strict';
/* =====================================================================
 *  71.0 · DOS MODOS EN ENTRENAR: HIPERTROFIA Y DÉFICIT
 *  Fuente: PDF "Hipertrofia y déficit de los campeones" (20 profesionales, naturales, entrenadores y 15 estudios).
 *  La idea: al bajar grasa cambian la comida y el cardio, y poco las pesas.
 *   1. El modo se ve y se cambia arriba en Entrenar. Mueve también Nutrición, la Temporada y tus etapas, con Deshacer.
 *   2. Déficit: mismos ejercicios, peso, repeticiones y descanso. Las series NO bajan el primer día: por músculo y por pasos
 *      (unas 2 por semana cada vez, nunca menos de 10; 6 en músculos chicos), y solo si tu fuerza cae.
 *   3. Señal: 2 repeticiones menos con el mismo peso, en 2 sesiones seguidas del mismo ejercicio.
 *   4. En déficit, igualar tu marca es ganar. Tu rival eres tú al terminar el volumen.
 *   5. Cómo lo hace cada campeón en cada etapa.
 *  Es criterio del PDF, no ciencia probada: los pasos, la señal de 2 repeticiones y el plan en dos modos. La app lo dice.
 *  Se guarda en DB.profile.hd = { st, cut:{músculo:0-3}, lad:{músculo:{n,at}}, base:{}, card:{n,at}, log:[] }.
 * ===================================================================== */
const HD_N = { vol: 'Hipertrofia', def: 'Déficit calórico' }, HD_K = { vol: 'volumen', def: 'definicion' };
const HD_REG = { pecho: 'empuje', hombro: 'empuje', triceps: 'empuje', espalda: 'jalón', biceps: 'jalón', pierna: 'pierna', femoral: 'pierna', gluteo: 'pierna', pantorrilla: 'pierna' };
const hdG = g => HY_G[g] || (GROUPS[g] || g).toLowerCase();
const hdFloor = g => (TP_ORIG[g] || 12) >= 16 ? 10 : 6;   // los chicos ya trabajan con los grandes

/* ---------- 1. En qué modo estás ---------- */
/** Solo cuenta lo que elegiste: profile.phase trae "definición" de fábrica y no significa que estés en déficit. */
function hdMode() { const m = tpFisico() ? tpState().phase : DB.nutri && DB.nutri.mode; return m === 'definicion' ? 'def' : m === 'volumen' ? 'vol' : null; }
const hdDef = () => hdMode() === 'def';
/** Desde cuándo: las fases seguidas del mismo tipo cuentan como una. */
function hdStart() {
  const k = HD_K[hdMode()], L = ((DB.nutri || {}).phases || []); if (!k) return null;
  let i = L.length - 1; if (i >= 0 && L[i].mode === k && !L[i].end) { while (i > 0 && L[i - 1].mode === k && L[i - 1].end === L[i].start) i--; return L[i].start; }
  return tpFisico() ? tpState().start : DB.profile.startDate || todayStr();
}
const hdWeek = () => Math.floor(Math.max(0, daysBetween(hdStart(), todayStr())) / 7) + 1;
/** Todas tus etapas de déficit, para calificar los entrenos de esos días. */
function hdPeriods() {
  const P = ((DB.nutri || {}).phases || []).filter(p => p.mode === 'definicion').map(p => ({ a: p.start, b: p.end || '9999' })).sort((x, y) => x.a < y.a ? -1 : 1), out = [];
  P.forEach(p => { const l = out[out.length - 1]; if (l && p.a <= l.b) l.b = p.b > l.b ? p.b : l.b; else out.push(Object.assign({}, p)); });
  if (!out.length && hdDef()) out.push({ a: hdStart(), b: '9999' }); return out;
}
/** Estado del déficit de hoy. Empieza limpio en cada déficit nuevo. */
function hdS() {
  if (!hdDef()) return null; const p = DB.profile, st = hdStart(); if (p.hd && p.hd.st === st) return p.hd;
  p.hd = { st, cut: {}, lad: {}, base: {}, card: { n: 0 }, log: [] };
  if (tpFisico()) { const t = tpState(), L = TP_LV[tpLevel()], keep = Math.min(20, (t.last && t.last.vol) || L.b + 2), P = tpPlanned().by; Object.keys(TP_ORIG).forEach(g => { p.hd.base[g] = Math.min(24, Math.max(Math.round(keep * TP_ORIG[g] / 16) + ((t.prio || []).includes(g) ? 3 : 0), P[g] || 0)); }); }
  return p.hd;
}
/** Meta de series de un músculo en déficit, con la Temporada encendida. */
function hdTarget(g) { const S = hdS(), b = S.base[g] || 0; return Math.max(Math.min(hdFloor(g), b), b - 2 * (S.cut[g] || 0)); }
/** Qué parte de tus series conservas (100 al empezar). */
function hdPct() { const X = hdMuscles(), a = X.reduce((s, x) => s + x.b, 0), n = X.reduce((s, x) => s + x.n, 0); return a ? Math.round(n / a * 100) : 100; }

/* ---------- 2. Series: de dónde se quitan ---------- */
/** Series, repeticiones y tipo (c básico, a accesorio, f FST-7) al empezar el déficit. */
function hdBaseOf(w, e, j) {
  if (w.cbn) { const T = CN_DAYS[w.cbn - 1].ex, s = T.find(x => x.c.includes(e[0])) || (w.ex.length === T.length ? T[j] : null), f = cnFst().includes(w.cbn - 1); if (s) return [cnSets(s, 'def', f), cnReps(s, 'def', f), s.k === 'c' ? 'c' : s.k === 'f' && f ? 'f' : 'a']; }
  const [n, r] = stBase(w, e), f = /FST/.test(String(r)); return [f ? Math.min(5, Number(n)) : Number(n), r, f ? 'f' : exInfo(e[0]).t === 'c' ? 'c' : 'a'];
}
/** Tu semana como lista: { k, g, n series, t tipo, ex, c veces por semana }. */
function hdItems() {
  if (DB.profile.routine === 'custom') return stPlanWorkouts().flatMap(w => { const c = DB.plan.filter(id => id === w.id).length; return w.ex.map((e, j) => { const b = hdBaseOf(w, e, j); return { k: w.id + ':' + j, g: exInfo(e[0]).g, n: b[0], t: b[2], ex: e[0], c }; }); }).filter(x => TP_ORIG[x.g]);
  return (getRoutine(DB.profile.routine).days || []).flatMap(d => (d.ex || []).map((e, j) => ({ k: d.id + ':' + j, g: exInfo(e[0]).g, n: Number(e[1]) || 0, t: /FST/.test(String(e[2])) ? 'f' : exInfo(e[0]).t === 'c' ? 'c' : 'a', ex: e[0], c: 1 }))).filter(x => TP_ORIG[x.g]);
}
/** Función pura. Paso 1 y 2: accesorios. Paso 3: un básico. Accesorio nunca bajo 2, básico nunca bajo 3. → { clave: series que se quitan } */
function hdAlloc(items, cut) {
  const out = {};
  [...new Set(items.map(x => x.g))].forEach(g => {
    const L = items.filter(x => x.g === g), F = hdFloor(g), now = x => x.n - (out[x.k] || 0); let tot = L.reduce((a, x) => a + x.n * x.c, 0);
    for (let s = 1; s <= (cut[g] || 0); s++) {
      let q = 2;
      if (s === 1) { const f = L.find(x => x.t === 'f' && now(x) > 3); if (f && tot - (now(f) - 3) * f.c >= F) { const d = now(f) - 3; out[f.k] = (out[f.k] || 0) + d; tot -= d * f.c; q -= d * f.c; } }
      while (q > 0) {
        const mx = (t, lo) => L.filter(x => x.t === t && now(x) > lo && tot - x.c >= F).sort((a, b) => now(b) - now(a))[0], x = s === 3 ? mx('c', 3) || mx('a', 2) : mx('a', 2) || mx('c', 3);
        if (!x) break; out[x.k] = (out[x.k] || 0) + 1; tot -= x.c; q -= x.c;
      }
    }
  });
  return out;
}
/** Tus músculos: b = series al empezar, n = series hoy, can = se puede bajar otro paso. */
function hdMuscles() {
  const S = hdS(); if (!S) return []; const I = hdItems(), A = hdAlloc(I, S.cut), tp = tpFisico();
  return TP_MAIN.concat('pantorrilla').map(g => {
    const L = I.filter(x => x.g === g); if (!L.length) return null; const sum = a => L.reduce((s, x) => s + (x.n - (a[x.k] || 0)) * x.c, 0), c = S.cut[g] || 0, N = hdAlloc(I, Object.assign({}, S.cut, { [g]: c + 1 }));
    const b = tp ? S.base[g] || 0 : sum({}), n = tp ? hdTarget(g) : sum(A); return { g, b, n, c, can: c < 3 && (tp ? n > hdFloor(g) : sum(N) < n), less: L.filter(x => (N[x.k] || 0) > (A[x.k] || 0)).map(x => ({ ex: x.ex, a: x.n - (A[x.k] || 0), b: x.n - N[x.k] })) };
  }).filter(Boolean);
}

/* ---------- 3. Tus marcas ---------- */
/** Diferencia en repeticiones entre dos series, llevadas al mismo peso y al mismo esfuerzo. */
function hdDiff(b, g) {
  const rr = b.rir != null && g.rir != null ? Math.min(4, Number(b.rir)) - Math.min(4, Number(g.rir)) : 0;
  if (!b.w || !g.w) return !b.w && !g.w ? b.r - g.r + rr : b.w ? 1 : -1;
  return Math.abs(b.w - g.w) <= Math.max(0.6, g.w * 0.01) ? b.r - g.r + rr : b.r - 30 * (e1rm(g.w, g.r) / b.w - 1) + rr;
}
/** 1 igualas o superas · 0 una menos · -1 dos o más menos. */
const hdRes = (b, g) => { const d = hdDiff(b, g); return d > -0.5 ? 1 : d > -2 ? 0 : -1; };
let HDM = { t: 0, m: {} };
const hdMemo = (k, f) => { if (Date.now() - HDM.t > 1200 || HDM.n !== DB.lifts.length) HDM = { t: Date.now(), n: DB.lifts.length, m: {} }; return k in HDM.m ? HDM.m[k] : (HDM.m[k] = f()); };
/** Sesiones de un ejercicio con su mejor serie, sin descargas. */
function hdSess(ex) {
  return hdMemo('s|' + ex, () => { const light = lightTest(), by = {}; DB.lifts.forEach(l => { if (l.ex !== ex || !(l.r > 0) || light(l)) return; const k = l.date + '|' + (l.sid || ''); (by[k] = by[k] || []).push(l); }); return Object.keys(by).sort((a, b) => a.slice(0, 10) < b.slice(0, 10) ? -1 : a.slice(0, 10) > b.slice(0, 10) ? 1 : (by[a][0].t || 0) - (by[b][0].t || 0)).map(k => ({ date: k.slice(0, 10), top: arTop(by[k], by[k].every(l => !l.w)) })); });
}
/** Tu marca al terminar el volumen (las 6 semanas antes de esa fecha). null si no lo hacías. */
function hdRefAt(ex, st) { return hdMemo('r|' + ex + st, () => { const L = hdSess(ex).filter(x => x.date < st && x.date >= addDays(st, -42)).map(x => x.top); return L.length ? arTop(L, L.every(l => !l.w)) : null; }); }
const hdRef = ex => hdDef() ? hdRefAt(ex, hdStart()) : null;
/** Marcador del déficit: cada ejercicio que hacías en volumen y sigues haciendo. */
function hdMarks() {
  if (!hdDef()) return []; const st = hdStart(), from = addDays(todayStr(), -27);
  return [...new Set(DB.lifts.filter(l => l.date >= st && l.date >= from).map(l => l.ex))].map(ex => { const ref = hdRef(ex); if (!ref) return null; const L = hdSess(ex).filter(x => x.date >= st).slice(-2).map(x => x.top); if (!L.length) return null; const now = L.reduce((a, b) => hdDiff(b, ref) > hdDiff(a, ref) ? b : a), d = hdDiff(now, ref); return { ex, ref, now, d, k: d >= 0.5 ? 'up' : d > -0.5 ? 'eq' : d > -2 ? 'near' : 'low' }; }).filter(Boolean).sort((a, b) => a.d - b.d);
}
/** En hipertrofia: cuántos ejercicios subieron en 4 semanas. */
function hdUps() {
  const t = todayStr(), a = addDays(t, -27), z = addDays(t, -55); let up = 0, n = 0;
  [...new Set(DB.lifts.filter(l => l.date >= a).map(l => l.ex))].forEach(ex => { const S = hdSess(ex), P = S.filter(x => x.date >= z && x.date < a).map(x => x.top), N = S.filter(x => x.date >= a).map(x => x.top); if (!P.length || !N.length) return; n++; const bw = P.concat(N).every(l => !l.w); if (hdDiff(arTop(N, bw), arTop(P, bw)) >= 0.5) up++; });
  return { up, n };
}

/* ---------- 4. Señal y qué hacer ---------- */
/** Músculos que pierden 2 repeticiones o más en 2 sesiones seguidas del mismo ejercicio. → { músculo: [{ ex, ref, now }] } */
function hdDrops() {
  const S = hdS(); if (!S || isDeload()) return {}; const out = {}, from = addDays(todayStr(), -20);
  [...new Set(DB.lifts.filter(l => l.date >= S.st && l.date >= from).map(l => l.ex))].forEach(ex => {
    const g = exInfo(ex).g, ref = hdRef(ex); if (!ref || !TP_ORIG[g] || recentPain(ex)) return; const lad = S.lad[g];
    const L = hdSess(ex).filter(x => x.date >= S.st && (!lad || x.date > lad.at)).slice(-2); if (L.length < 2 || L[0].date === L[1].date || (lad && daysBetween(lad.at, todayStr()) < 7)) return;
    if (L.every(x => hdDiff(x.top, ref) <= -2)) (out[g] = out[g] || []).push({ ex, ref, now: L[1].top });
  });
  return out;
}
/* El que más cansa → uno que pesa menos en tu recuperación */
const HD_SWAP = { 'Sentadilla con barra': ['Prensa de piernas (máquina)', 'Prensa 45°', 'Hack squat'], 'Peso muerto': ['Peso muerto rumano', 'Peso muerto rumano en Smith'], 'Press banca con barra': ['Chest press (máquina)', 'Press banca con mancuernas'], 'Press inclinado con barra': ['Press inclinado (máquina)', 'Press inclinado con mancuernas'], 'Press militar con barra': ['Shoulder press (máquina)', 'Press militar con mancuernas'], 'Remo con barra': ['Remo con pecho apoyado (mancuernas)', 'Remo sentado (máquina)'], 'Zancadas con barra': ['Zancadas en Smith', 'Zancadas / split squat búlgaro'] };
function hdSwap(g) {
  if (DB.profile.routine !== 'custom') return null;
  for (const w of stPlanWorkouts()) for (let j = 0; j < w.ex.length; j++) { const n = w.ex[j][0], to = exInfo(n).g === g && HD_SWAP[n] && HD_SWAP[n].find(x => EX[x] && okForMe(x) && !w.ex.some(e => e[0] === x)); if (to) return { from: n, to }; }
  return null;
}
/** Siguiente paso para un músculo: check → quitar series → cambiar el pesado → quitar series → comida. */
function hdNext(g, D) {
  const S = hdS(), n = (S.lad[g] || {}).n || 0, a = addDays(todayStr(), -13), sl = frSleep(a, todayStr()), P = frProt(a, addDays(todayStr(), -1)), T = targets().protein, m = hdMuscles().find(x => x.g === g), sw = hdSwap(g), bad = [];
  if (sl.length >= 4 && avgOfArr(sl) < 7) bad.push(`duermes ${frN(avgOfArr(sl))} h`); if (P.length >= 4 && avgOfArr(P) < T * 0.9) bad.push(`comes ${Math.round(avgOfArr(P))} de ${T} g de proteína`);
  if (n === 0 && (bad.length || sl.length < 4 || P.length < 4)) return { k: 'check', t: bad.length ? `Primero: ${bad.join(' y ')}` : 'Primero revisa tu sueño y tu proteína', d: `${bad.length ? 'Corrige eso esta semana' : 'Duerme 7 horas o más y llega a tu proteína'}. Pon más de tus carbohidratos antes de entrenar. No toques las series todavía.`, b: 'Lo cuido esta semana' };
  const cut = m && m.can && { k: 'cut', t: `Quita series de ${hdG(g)}: ${m.n} → ${tpFisico() ? Math.max(hdFloor(g), m.n - 2) : m.n - m.less.reduce((s, x) => s + x.a - x.b, 0)} por semana`, d: `${m.less.map(x => `${x.ex}: ${x.a} → ${x.b}`).join(' · ')}. El peso no cambia.`, b: 'Quitar esas series' };
  if (n === 2 && sw) return { k: 'swap', t: `Cambia ${sw.from.toLowerCase()}`, d: `Es de los que más cansan. ${sw.to} trabaja lo mismo y te deja recuperarte mejor.`, b: `Usar ${sw.to}`, sw };
  if (cut) return cut; if (sw) return { k: 'swap', t: `Cambia ${sw.from.toLowerCase()}`, d: `Es de los que más cansan. ${sw.to} trabaja lo mismo y te deja recuperarte mejor.`, b: `Usar ${sw.to}`, sw };
  return { k: 'food', t: `${swCap(hdG(g))} ya va en lo mínimo`, d: 'No quites más series. Come un poco más: bajar más lento cuida tu fuerza.', b: 'Comer 150 kcal más' };
}
/** Lo que haría hoy: null si vas bien. */
function hdAdvice() {
  const D = hdDrops(), G = Object.keys(D); if (!G.length) return null; const R = new Set(G.map(g => HD_REG[g])), T = tpTrend(21), fast = T && T.span >= 13 && T.pctWeek < -0.7;
  if (R.size >= 2) return { many: 1, G, D, fast }; return { G, D, g: G[0], n: hdNext(G[0], D) };
}
/** Cardio por pasos: caminar, luego 2 días, y 3 o 4 solo si te estancas. */
function hdCardio() {
  const S = hdS(), c = (S && S.card) || { n: 0 }, sp = tpSteps(), goal = DB.profile.steps || 9000, T = tpTrend(21), stuck = !!(T && T.span >= 13 && T.pctWeek > -0.15), ago = c.at ? daysBetween(c.at, todayStr()) : 99, num = v => v.toLocaleString('es-MX');
  if (!c.n && (sp == null || sp < goal)) return { k: 'steps', stuck, t: 'Primero, más pasos', d: sp == null ? `Anota tus pasos. Tu meta: ${num(goal)} al día.` : `Promedias ${num(sp)}. Llega a ${num(goal)} antes de sumar cardio o comer menos.` };
  if (!c.n) return { k: 'c2', stuck, t: 'Ya cumples tus pasos: suma 2 días', d: '20 minutos suaves, en caminadora inclinada o bici. Después de las pesas o en otro momento.', b: 'Ya lo hago', n: 2 };
  if (c.n === 2 && stuck && ago >= 14) return { k: 'c4', stuck, t: 'Llevas 2 semanas sin bajar: sube a 3 o 4 días', d: 'Los mismos 20 minutos suaves. Todavía no comas menos.', b: 'Ya lo hago', n: 4 };
  if (c.n === 4 && stuck && ago >= 14) return { k: 'food', stuck, t: 'Con pasos y cardio sigues igual', d: 'Ahora sí: 150 kcal menos, de carbohidratos o grasa. Nunca de la proteína.' };
  return { k: 'ok', stuck, t: c.n === 2 ? '2 días de cardio suave' : '3 o 4 días de cardio suave', d: 'Suficiente por ahora. Sube solo si pasas 2 semanas sin bajar.' };
}

/* ---------- 5. Cambios, siempre con Deshacer ---------- */
function hdDo(msg, fn, after) {
  const B = JSON.stringify({ n: DB.nutri || null, p: DB.profile, w: DB.workouts, l: DB.plan }); fn(); HDM.t = 0; saveData(); tpSync(); if (typeof mxReset === 'function') mxReset(); render(currentTab); if (after) after();
  snack(msg, 'Deshacer', () => { const o = JSON.parse(B); DB.nutri = o.n || undefined; if (!o.n) delete DB.nutri; DB.profile = o.p; DB.workouts = o.w; DB.plan = o.l; HDM.t = 0; saveData(); tpSync(); render(currentTab); if (after && $('#modal-bg').classList.contains('open')) after(); });
}
/** Lleva tu rutina a la etapa del modo. En déficit empieza con tus mismas series. */
function hdRoutine() {
  const k = hdMode(); if (!k || !stUsable()) return; const W = stPlanWorkouts(), S = DB.profile.hd, f = W.some(w => w.ex.some(e => /FST/.test(String(e[2])))) || W.some(w => w.stK || w.cbn) || (S && Object.values(S.cut || {}).some(Boolean));
  if (f) stApplyNow(k);
}
function hdLog(t) { const S = hdS(); (S.log = S.log || []).unshift({ d: todayStr(), t }); S.log = S.log.slice(0, 12); }
function hdCut(g, by, sig) {
  const m = hdMuscles().find(x => x.g === g); if (!m || (by > 0 ? !m.can : !m.c)) return;
  hdDo(by > 0 ? `${swCap(hdG(g))}: menos series, mismo peso` : `${swCap(hdG(g))}: regresan sus series`, () => { const S = hdS(); S.cut[g] = Math.max(0, (S.cut[g] || 0) + by); if (sig) S.lad[g] = { n: ((S.lad[g] || {}).n || 0) < 2 ? 2 : S.lad[g].n + 1, at: todayStr() }; if (stUsable()) stApplyNow('def'); const z = hdMuscles().find(x => x.g === g); hdLog(`${swCap(hdG(g))}: ${m.n} → ${z.n} series`); }, () => openMode(1));
}
/** Cambia de modo en todo: Nutrición, Temporada y rutina. */
function hdSet(k) { hdDo(`Modo ${HD_N[k]}`, () => { nState(); if (tpFisico()) tpSetPhase(HD_K[k], 'Elegida en Entrenar'); else nStartPhase(HD_K[k], 'Elegida en Entrenar'); hdS(); DB.profile.hdSeen = hdStart(); }); }

/* ---------- 6. Campeones ---------- */
/* g: igual casi no cambia las pesas · baja menos series o esfuerzo · sube más días o series · dato suelto · nat naturales y entrenadores
   s: 1 lo contó él o su entrenador · 2 nota o entrevista · 3 fuente floja. dv, dd: días por semana, si se saben. */
const HD_CH = [
  { n: 'Dorian Yates', r: '6 Mr. Olympia', g: 'igual', s: 1, v: 'Dos días de pesas, uno libre, dos de pesas y uno o dos libres. 30 minutos de cardio en los días libres.', d: 'Dos días y uno libre: cada músculo cada seis días. 45 minutos de cardio en la mañana y 45 en la tarde. Dijo que lo único distinto era comer menos y hacer más cardio.', x: 'Antes de cada sesión revisaba su registro: qué hizo la semana pasada y qué peso tocaba.' },
  { n: 'Ronnie Coleman', r: '8 Mr. Olympia', g: 'igual', s: 2, dv: 6, v: 'Seis días y descanso el domingo. Espalda, pecho y brazo dos veces por semana.', d: 'Lo que contó que cambiaba: menos carbohidratos y más cardio. No habló de cambiar las pesas.' },
  { n: 'Chris Bumstead', r: '6 Classic Physique', g: 'igual', s: 1, v: 'Rotación de 8 días: tres de pesas, uno libre, tres y uno libre. Casi todo a 2 o 3 series. 20 minutos de cardio suave.', d: 'La misma rotación, con más cardio y muchas máquinas. A 8 semanas del Olympia 2024 hizo casi un récord con mancuernas de 68 kg.', x: 'También contó el costo: en preparación se lastimó femoral, hombro y dorsal. Al terminar volvió con 3 o 4 días y peso ligero.' },
  { n: 'Wesley Vissers', r: '4.º Classic Physique 2026', g: 'igual', s: 2, v: 'Pierna primero y con más series.', d: 'Lo mismo: tres días que repite dos veces por semana. La pierna se lleva casi la mitad de su esfuerzo.' },
  { n: 'Nick Walker', r: 'Mr. Olympia 2026', g: 'baja', s: 1, dv: 5, dd: 4, v: 'Cinco días, con pierna y pecho dos veces. Descansos largos.', d: 'Cuatro días y volumen medio: probó cinco y lo cansó de más. Pausas cortas dentro de la serie (rest-pause) para usar más peso. Sin cardio drástico.', x: 'En 2025 buscó menos peso y más repeticiones y quedó sexto. En 2026 hizo lo contrario y ganó. También cambió de entrenador y de dieta, así que no prueba que fueran las pesas.' },
  { n: 'Ramon Dino', r: 'Classic Physique 2025', g: 'baja', s: 1, dv: 6, dd: 5, v: 'Seis sesiones en 2025: empuje, jalón y pierna, dos veces. A inicios de 2026, cuatro de torso y pierna, casi todo a 2 series.', d: 'Cinco sesiones en el tramo final: empuje, jalón, pierna, descanso, torso y pierna.' },
  { n: 'Niall Darwen', r: 'Classic Physique 2026', g: 'baja', s: 1, v: 'No encontré el dato.', d: 'Su última sesión pesada fue nueve días antes de competir. Después dejó repeticiones en reserva. Años antes ya prefería mucho esfuerzo con pocas series.' },
  { n: 'Hunter Labrada', r: '4.º Mr. Olympia 2021', g: 'baja', s: 1, v: 'Tres series en la mitad de los ejercicios y dos en el resto.', d: 'Termina con dos en casi todos, y una en muchos de pierna. Dice que por lo demás no cambia nada. A 13 semanas hacía dos días de pesas y uno libre.' },
  { n: 'Ethan Gohari', r: '16.º Classic Physique 2026', g: 'baja', s: 1, dv: 4, dd: 5, v: '73 series en cuatro sesiones: unas 18 en cada una.', d: '77 series en cinco sesiones, con los mismos ejercicios: unas 15 en cada una.', x: 'Es el único que publicó la cuenta completa. Por semana sale cerca de 10 % menos.' },
  { n: 'Arnold Schwarzenegger', r: '7 Mr. Olympia', g: 'sube', s: 3, v: 'Brazo dos veces por semana, bíceps y tríceps por separado, de 5 a 8 series.', d: 'Bíceps y tríceps en superserie, con poco descanso y dos sesiones el mismo día.', x: 'Era un caso al revés: contó que pesaba menos fuera de temporada. Su libro no aclara qué rutina usaba en cada etapa.' },
  { n: 'Lee Haney', r: '8 Mr. Olympia', g: 'sube', s: 3, v: 'Tres días y uno libre era una de sus divisiones favoritas.', d: 'Subía la intensidad desde seis meses antes, y más en las últimas 12 semanas.' },
  { n: 'Frank Zane', r: '3 Mr. Olympia', g: 'sube', s: 2, v: 'Los mismos tres días, con más descanso entre ellos. Sin cardio.', d: 'Tres días y uno libre. El cardio, solo aquí.' },
  { n: 'Phil Heath', r: '7 Mr. Olympia', g: 'sube', s: 3, v: 'De 3 a 4 series de 6 a 8, y un ejercicio con 7 series.', d: 'Lo mismo con más series y 45 segundos de descanso. Brazo dos veces por semana.' },
  { n: 'Derek Lunsford', r: 'Mr. Olympia 2023 y 2025', g: 'sube', s: 1, dv: 5, dd: 6, v: 'Cinco días. Buscaba uno o dos récords por semana: 408 kg en hack squat por 12.', d: 'Seis días, con máquinas y repeticiones lentas. En 2023, tres series de 8 a 12.' },
  { n: 'Mike Sommerfeld', r: '2.º Classic Physique 2026', g: 'sube', s: 2, dv: 4, dd: 4, v: 'Torso y pierna: dice que es lo mejor que ha hecho para crecer.', d: 'Cuatro días distintos y más series, para gastar más energía. Llegó a 120 series en tres días.' },
  { n: 'Akim Williams', r: 'Mr. Olympia, categoría abierta', g: 'sube', s: 2, v: 'Entre 60 y 70 % de lo que hace en preparación, con descansos más largos.', d: 'Más series y más repeticiones.' },
  { n: 'Jay Cutler', r: '4 Mr. Olympia', g: 'dato', s: 2, v: 'Más de 20 series por músculo, de 10 a 12 repeticiones y de 45 a 60 segundos de descanso. Un músculo por día.', d: 'No encontré que comparara sus dos etapas.' },
  { n: 'Breon Ansley', r: '2 Classic Physique', g: 'dato', s: 2, v: 'No encontré el dato.', d: 'Cada músculo dos veces por semana y 30 minutos de cardio en ayunas.' },
  { n: 'Hadi Choopan', r: 'Mr. Olympia 2022', g: 'dato', s: 2, v: 'Mucho volumen y sin cardio.', d: 'Dos o tres sesiones de intervalos por semana.' },
  { n: 'Danny Hester', r: 'Primer Classic Physique', g: 'dato', s: 2, v: 'Entrena por instinto.', d: 'Una hora de caminadora inclinada, cinco días por semana.' },
  { n: 'Team3DMJ', r: 'Entrenadores de naturales', g: 'nat', s: 1, d: 'No cambies nada al empezar: si ya bajaste la comida y subiste el cardio, no muevas también las pesas. Cuando llegue el cansancio, un ajuste chico: un día libre más, menos series, o prensa en lugar de sentadilla.' },
  { n: 'J3 University', r: 'Entrenadores de profesionales', g: 'nat', s: 1, d: 'Bajar series en la segunda mitad, cuando la pérdida se vuelve más lenta. No acortar los descansos para acabar antes.' },
  { n: 'Canal de Jay Cutler', r: 'Su presentador', g: 'nat', s: 1, d: 'Subir repeticiones para marcar es un mito. Se entrena casi igual que en volumen. Descansar menos solo gasta un poco más.' },
  { n: 'Eric Helms', r: 'Doctor y competidor natural', g: 'nat', s: 2, d: 'Si no te recuperas, baja las series de 10 a 20 %, o reparte lo mismo en más días cortos.' },
  { n: 'Meshack Ochieng', r: 'Ganó el Natural Olympia', g: 'nat', s: 2, dv: 4, dd: 6, v: 'Cuatro días.', d: 'Seis días en las últimas cuatro semanas. Al final evita lo muy pesado, por las articulaciones.' },
  { n: 'Farid Aceto', r: 'Competidor natural', g: 'nat', s: 2, v: 'Aquí van los experimentos.', d: 'En preparación no quiere dudas: hace lo que ya sabe que le funciona.' }
];
const HD_GR = { igual: ['Casi no cambian las pesas', 'Lo que mueven es la comida y el cardio.'], baja: ['Bajan series o esfuerzo', 'El peso se queda; el trabajo total baja.'], sube: ['Suben días o series', 'Lo hacen para gastar más. Muchos con ayuda de fármacos.'], dato: ['Datos sueltos', 'No encontré la comparación completa.'], nat: ['Naturales y entrenadores', 'Es lo que más te sirve si no usas fármacos.'] };
const HD_SRC = { 1: ['Lo contó en su video o entrevista', 'ok'], 2: ['Nota o entrevista publicada', ''], 3: ['Fuente floja: tómalo con cuidado', 'low'] };

/* ---------- 7. Pantallas ---------- */
const hdPills = a => `<div class="nn-two sm hd-two">${['vol', 'def'].map(k => `<button data-hd="${k}" class="${hdMode() === k ? 'on' : ''}" aria-pressed="${hdMode() === k}">${ico(NN_GOAL[HD_K[k]].ico, 18)}<span><b>${HD_N[k]}</b></span></button>`).join('')}</div>`;
function hdLine() {
  const k = hdMode(), w = k ? hdWeek() : 0; if (!k) return { t: 'Elige tu modo', d: 'Hipertrofia para ganar músculo. Déficit para bajar grasa sin perderlo.' };
  if (k === 'vol') { const u = hdUps(); return { t: `Semana ${w} de hipertrofia`, d: u.n >= 2 ? `Subiste ${u.up} de ${u.n} marcas en 4 semanas` : 'Meta: una repetición o algo más de peso' }; }
  const A = hdAdvice(), M = hdMarks(), kg = hdKg(), ok = M.filter(x => x.k !== 'low').length;
  if (A) return { warn: 1, t: A.many ? 'Varios músculos pierden fuerza' : `${swCap(hdG(A.g))} pierde fuerza`, d: 'Mira qué hacer' };
  return { t: `Semana ${w} de déficit`, d: M.length >= 2 ? `Conservas ${ok} de ${M.length} marcas${kg ? ` con ${kg}` : ''}` : 'Tu meta: repetir tus marcas' };
}
/** "2.3 kg menos" desde que empezó el déficit. */
function hdKg() { const st = hdStart(), p = nPhase(), W = Object.keys(DB.days).filter(d => DB.days[d].weight != null && d <= addDays(st, 3) && d >= addDays(st, -14)).sort().slice(-1)[0], a = p && p.start === st && p.kgStart ? p.kgStart : W ? DB.days[W].weight : null, d = a ? Math.round((a - currentWeight()) * 10) / 10 : 0; return d >= 0.3 ? `${fmt(d, 1)} kg menos` : ''; }
function hdBlock() {
  const L = hdLine(), nw = hdMode() && DB.profile.hdSeen && DB.profile.hdSeen !== hdStart();
  return `<section class="hd">${hdPills()}<button class="hd-l${L.warn ? ' warn' : ''}" data-hdo>${ico(L.warn ? 'triangle-alert' : hdDef() ? 'shield' : 'trending-up', 18)}<span class="grow"><b>${esc(L.t)}</b><small>${esc(L.d)}</small></span>${ico('chevron-right', 16)}</button>
    ${nw ? `<div class="hd-new"><button class="hd-xx" data-hdx aria-label="Cerrar">${ico('x', 16)}</button>${hdThree(hdMode())}</div>` : ''}</section>`;
}
/** Las tres líneas del cambio de modo. */
function hdThree(k) {
  const cb = cnActive() || stPlanWorkouts().some(w => w.ex.some(e => /FST/.test(String(e[2]))));
  const R = k === 'def' ? [['Se queda igual', 'tus ejercicios, el peso que levantas, tus repeticiones y tu descanso.'], ['Cambia', `tu comida y tus pasos.${cb ? ' Tu FST-7 baja de 7 a 5 series.' : ''}`], ['Tu nueva meta', 'no perder. Igualar tu marca cuenta como victoria.']]
    : [['Se queda igual', 'tus ejercicios y tu descanso.'], ['Cambia', `comes más${DB.profile.hd && Object.values(DB.profile.hd.cut || {}).some(Boolean) ? ' y regresan las series que habías quitado' : ''}. Cardio: 2 o 3 días de 20 minutos suaves.`], ['Tu nueva meta', 'una repetición o un poco más de peso que la vez pasada.']];
  return `<div class="hd-3">${R.map(([a, b]) => `<p><b>${a}:</b> ${b}</p>`).join('')}</div>`;
}
/** Calorías que te tocarían en el otro modo. */
function hdKcal(k) { const s = nState(), m = s.mode; try { s.mode = HD_K[k]; return mtBase(() => nTargets().kcal); } catch (e) { return null; } finally { s.mode = m; } }
/** Pregunta antes de cambiar: un toque sin querer no mueve nada. */
function openModeSwitch(k, back) {
  nnHush(); const no = k === 'def' ? nnNoCut() : null, a = nOn() ? mtBase(() => targets().kcal) : null, b = hdKcal(k);
  openModal(`<div class="hd-s"><h3 class="mt-t">¿Pasar a ${HD_N[k].toLowerCase()}?</h3>
    ${no ? `<p>${esc(no)}</p>` : `${hdThree(k)}${b ? `<p class="hd-k"><small>Tus calorías</small><b>${a && a !== b ? `${nKcal(a)} → ` : ''}${nKcal(b)}</b></p>` : ''}<button class="block" id="hd-go">Pasar a ${HD_N[k].toLowerCase()}</button>`}
    <button class="ghost block" id="hd-x">${no ? '← Volver' : 'Seguir como estoy'}</button></div>`, m => {
    m.scrollTop = 0; $('#hd-x', m).onclick = () => back ? back() : closeModal(); const g = $('#hd-go', m); if (g) g.onclick = () => { closeModal(true); hdSet(k); vibrate(30); };
  });
}
const hdRowTxt = (l, ex) => setTxt(l, unitFor(ex));
function openMode(keep) {
  const k = hdMode(), y = keep ? $('#modal').scrollTop : 0; nnHush.call(null); const w = k ? hdWeek() : 0, kg = currentWeight() || 75, M = hdMarks(), A = hdDef() ? hdAdvice() : null, S = hdS(), X = hdMuscles(), C = hdDef() ? hdCardio() : null, ok = M.filter(x => x.k !== 'low').length, n1 = v => fmt(v, v < 1 ? 2 : 1);
  const LB = { up: 'La superaste', eq: 'Igualada', near: 'Una menos', low: 'Pierde' }, row = x => `<div class="hd-m ${x.k}"><span class="grow"><b>${esc(x.ex)}</b><small>${esc(hdRowTxt(x.ref, x.ex))} → ${esc(hdRowTxt(x.now, x.ex))}</small></span><em>${LB[x.k]}</em></div>`;
  const adv = !A ? '' : A.many ? `<div class="hd-a"><b>Varios músculos pierden fuerza</b><p>${A.G.map(g => `${swCap(hdG(g))}: ${A.D[g][0].ex.toLowerCase()}, de ${hdRowTxt(A.D[g][0].ref, A.D[g][0].ex)} a ${hdRowTxt(A.D[g][0].now, A.D[g][0].ex)}`).map(esc).join('<br>')}</p><p>Es cansancio general. ${A.fast ? 'Además bajas de peso muy rápido.' : 'Toma una semana ligera o baja menos la comida.'}</p>${A.fast ? '<button class="block" data-hda="food">Comer 150 kcal más</button><button class="secondary block" data-hda="dl">Semana ligera</button>' : '<button class="block" data-hda="dl">Semana ligera</button><button class="secondary block" data-hda="food">Comer 150 kcal más</button>'}</div>`
    : `<div class="hd-a"><b>${esc(A.n.t)}</b><p>${esc(A.D[A.g].map(d => `${d.ex}: de ${hdRowTxt(d.ref, d.ex)} a ${hdRowTxt(d.now, d.ex)} en dos sesiones`).join('. '))}.</p><p>${esc(A.n.d)}</p><button class="block" data-hda="${A.n.k}">${esc(A.n.b)}</button></div>`;
  const wk = [['1 a 4', 'Nada. Solo cambió la comida.'], ['5 a 8', 'Si tu fuerza baja, una serie en dos accesorios.'], ['9 a 12', 'Si vuelve a bajar, otra en dos accesorios. Es cerca de 80 %.'], ['13 a 16', 'Si lo necesitas, una serie de un básico. Nunca el peso.']], wi = Math.min(3, Math.floor((w - 1) / 4));
  const def = () => `${adv}
    ${M.length ? `<div class="hd-sc"><b>${ok}<i> de ${M.length}</i></b><span>marcas que conservas${hdKg() ? `, con ${hdKg()}` : ''}</span></div>
      <p class="small muted" style="margin:0 0 8px">Tu rival eres tú al terminar el volumen. Si lo igualas pesando menos, ganaste.</p>${M.slice(0, 4).map(row).join('')}${M.length > 4 ? `<details class="fr-alt"><summary>Ver ${M.length - 4} más</summary>${M.slice(4).map(row).join('')}</details>` : ''}`
      : '<p class="small hd-e">Aquí vas a ver, ejercicio por ejercicio, tu marca al terminar el volumen contra la de hoy. Entrena esta semana y se llena sola.</p>'}
    <div class="ds-h">Tus series <span class="ds-h-r">por semana</span></div>
    <p class="small muted" style="margin:0 0 8px">${hdPct() >= 100 ? 'Vas con todas. Si tu fuerza va bien, no quites nada.' : `Vas con ${hdPct()} % de las que hacías.`}</p>
    ${X.map(x => `<div class="hd-g"><span class="grow"><b>${swCap(hdG(x.g))}</b>${x.c ? `<small>eran ${x.b}</small>` : ''}</span><button data-hdm="${x.g}" ${x.can ? '' : 'disabled'} aria-label="Menos series de ${hdG(x.g)}">−</button><b class="hd-n">${x.n}</b><button data-hdp="${x.g}" ${x.c ? '' : 'disabled'} aria-label="Más series de ${hdG(x.g)}">+</button></div>`).join('')}
    <p class="small muted">No bajo de 10 en músculos grandes ni de 6 en chicos. El peso nunca lo toco.</p>
    <div class="ds-h">Guía por semanas</div>${wk.map(([a, b], i) => `<div class="hd-w${i === wi ? ' on' : i < wi ? ' ok' : ''}"><b>${a}</b><span>${b}</span></div>`).join('')}
    <p class="small muted">Las semanas son una guía. Lo que manda es tu fuerza.</p>
    <div class="ds-h">Cardio</div><div class="hd-c">${ico('footprints', 20)}<span class="grow"><b>${esc(C.t)}</b><small>${esc(C.d)}</small></span></div>${C.b ? `<button class="secondary block" id="hd-card">${C.b}</button>` : C.k === 'food' ? '<button class="secondary block" id="hd-kdn">Comer 150 kcal menos</button>' : ''}<button class="secondary block" id="hd-ca" style="margin-top:8px">Ir a Cardio</button>`;
  const vol = () => { const u = hdUps(), t = tpFisico() ? tpRampNow() : null; return `${u.n >= 2 ? `<div class="hd-sc"><b>${u.up}<i> de ${u.n}</i></b><span>marcas que subiste en 4 semanas</span></div>` : ''}
    <div class="hd-c">${ico('target', 20)}<span class="grow"><b>Una repetición o un poco más de peso</b><small>Esa es la meta de cada sesión. La app te la pone en cada ejercicio.</small></span></div>
    <div class="hd-c">${ico('layers', 20)}<span class="grow"><b>${t ? `Esta semana: ${t} series por músculo grande` : 'Series: empieza en 12 y sube 2 por semana, hasta 18'}</b><small>${t ? 'Tu temporada las sube sola.' : 'Enciende tu temporada y las subo yo, según tu nivel.'}</small></span></div>${t ? '' : '<button class="secondary block" id="hd-tp">Encender mi temporada</button>'}`; };
  const T = [['Meta', 'Una repetición o un poco más de peso', 'Repetir lo de la semana pasada'], ['Series por músculo', 'De 12 a 18, subiendo poco a poco', 'Las que ya hacías. Bajan por pasos, nunca de 10'], ['Cada músculo', '2 veces por semana', 'Igual'], ['Básicos', '6 a 10 repeticiones', 'Igual, con el mismo peso'], ['Accesorios', '10 a 15 repeticiones', 'Igual'], ['Descanso', '2 a 3 min en básicos, 60 a 90 s en accesorios', 'Igual. No lo recortes'], ['Esfuerzo', 'Deja de 1 a 3. Al fallo, solo la última en máquina', 'Igual. En lo pesado no llegues al fallo'], ['FST-7', '1 o 2 ejercicios por semana', '1, o ninguno si estás cansado'], ['Cardio', '2 o 3 días de 20 min suaves', 'Primero pasos, luego 2 días. 3 o 4 solo si te estancas'], ['Tu peso', `Sube de ${n1(kg * 0.0025)} a ${n1(kg * 0.005)} kg por semana`, `Baja cerca de ${n1(kg * 0.005)} kg por semana. Hasta ${n1(kg * 0.01)}, solo al principio`], ['Cuánto dura', '12 a 24 semanas', '8 a 16 semanas']];
  openModal(`<div class="hd-s"><h3 class="mt-t">${k ? 'Modo ' + (k === 'def' ? 'déficit' : 'hipertrofia') : 'Tu modo'}</h3>${hdPills()}
    ${k === 'def' ? def() : k === 'vol' ? vol() : '<p class="small">Al bajar grasa cambian la comida y el cardio, y poco las pesas. Elige uno y ajusto tu entreno y tu comida juntos.</p>'}
    <button class="kit-item hd-ch" id="hd-ch">${ico('trophy', 22)}<span class="grow"><b>Cómo lo hacen los campeones</b><small>20 profesionales y 6 voces de naturales y entrenadores</small></span>${ico('chevron-right', 16)}</button>
    <details class="fr-alt"><summary>Los dos modos, lado a lado</summary><div class="hd-t"><div class="hd-th"><b>Hipertrofia</b><b>Déficit</b></div>${T.map(r => `<div><small>${r[0]}</small><span>${r[1]}</span><span>${r[2]}</span></div>`).join('')}</div></details>
    <details class="fr-alt"><summary>Qué dice la ciencia, y qué no</summary><ul class="mt-ul">
      <li><b>¿Más series protegen más?</b> 12 y 20 por semana de cuádriceps dieron lo mismo en 6 semanas de déficit. Fueron 38 hombres y un déficit suave.</li><li><b>¿Bajar series es malo?</b> En los estudios revisados perdieron menos músculo los que las subieron. Los autores dicen que no alcanza para concluir.</li><li><b>¿Peso alto o ligero?</b> Quemaron la misma grasa con 80 y con 60 % de su máximo, siempre al fallo (130 personas, 4 semanas por etapa).</li><li><b>¿Qué tan grande el déficit?</b> Con unas 500 kcal menos al día ya no se gana músculo. La fuerza sí puede mejorar.</li><li><b>¿Qué no se debe bajar?</b> El esfuerzo y el peso. Días y series sí se pueden recortar.</li><li><b>Algo de fuerza se pierde aunque lo hagas bien.</b> Un natural bajó entre 7 y 10 % en 18 semanas. Perder un poco de fuerza no significa que pierdas músculo.</li></ul>
      <p class="small">No está resuelto si conviene subir o bajar series en déficit: los campeones hacen las dos cosas. Los pasos de esta pantalla y la señal de dos repeticiones son un criterio práctico, no una regla probada.</p></details>
    ${S && S.log && S.log.length ? `<details class="fr-alt"><summary>Lo que has cambiado</summary>${S.log.map(l => `<p class="small">${esc(shortDate(l.d))} · ${esc(l.t)}</p>`).join('')}</details>` : ''}
    <div class="ds-h">Más</div><div class="kit-list">${stUsable() ? `<button class="kit-item" id="hd-st">${ico('layers', 22)}<span class="grow"><b>Tu semana por etapas</b><small>Cada día con sus series y medallas</small></span>${ico('chevron-right', 16)}</button>` : ''}<button class="kit-item" id="hd-te">${ico('brain', 22)}<span class="grow"><b>Tu temporada</b><small>${tpOn() ? 'Encendida' : 'Apagada: planea volumen y definición por ti'}</small></span>${ico('chevron-right', 16)}</button>${isCutting() ? `<button class="kit-item" id="hd-pg">${ico('shield', 22)}<span class="grow"><b>Rendimiento y recuperación</b><small>Tu fuerza contra tu sueño y tu ritmo de peso</small></span>${ico('chevron-right', 16)}</button>` : ''}</div>
    <button class="ghost block" id="hd-x">Cerrar</button></div>`, m => {
    m.scrollTop = y; const on = (id, f) => { const b = $('#' + id, m); if (b) b.onclick = f; }, again = () => openMode(1); $('#hd-x', m).onclick = () => closeModal();
    $$('[data-hd]', m).forEach(b => b.onclick = () => b.dataset.hd === k ? null : openModeSwitch(b.dataset.hd, () => openMode()));
    $$('[data-hdm]', m).forEach(b => b.onclick = () => hdCut(b.dataset.hdm, 1)); $$('[data-hdp]', m).forEach(b => b.onclick = () => hdCut(b.dataset.hdp, -1));
    $$('[data-hda]', m).forEach(b => b.onclick = () => hdAct(b.dataset.hda, A)); on('hd-ch', () => openHdChamps(() => openMode())); on('hd-st', () => openStages(() => openMode())); on('hd-te', () => openTp()); on('hd-tp', () => openTpSetup()); on('hd-pg', () => openPerfGuard()); on('hd-ca', () => openCardio());
    on('hd-card', () => hdDo('Cardio anotado', () => { hdS().card = { n: C.n, at: todayStr() }; }, again)); on('hd-kdn', () => hdDo('150 kcal menos al día', () => { hdFood(-150); hdS().card.at = todayStr(); }, again));
  });
}
function hdFood(d) { if (nOn()) nApply(d, ['Modo déficit']); else { const t = targets(); Object.assign(DB.profile, { autoMacros: false, kcal: t.kcal + d, protein: t.protein, fatG: DB.profile.fatG || null }); } }
function hdAct(a, A) {
  const again = () => openMode(1), G = A.many ? A.G : [A.g], mark = n => { const S = hdS(); G.forEach(g => { S.lad[g] = { n: n != null ? n : (S.lad[g] || {}).n || 0, at: todayStr() }; }); };
  if (a === 'cut') return hdCut(A.g, 1, 1);
  if (a === 'check') return hdDo('Lo reviso en una semana', () => mark(1), again);
  if (a === 'food') return hdDo('150 kcal más al día', () => { hdFood(150); mark(); hdLog('150 kcal más al día'); }, again);
  if (a === 'dl') { closeModal(true); mark(); hdLog('Semana ligera'); return dlwStart(dlwPick(dlwSignals()), ['drop']); }
  if (a === 'swap') { const s = A.n.sw; hdDo(`${s.to} en lugar de ${s.from.toLowerCase()}`, () => { stPlanWorkouts().forEach(w => { if (w.ex.some(e => e[0] === s.to)) return; w.ex = w.ex.map(e => { if (e[0] !== s.from) return e; if (w.stBase && w.stBase[s.from]) w.stBase[s.to] = w.stBase[s.from]; return [s.to].concat(e.slice(1)); }); }); mark(3); hdLog(`${s.to} en lugar de ${s.from.toLowerCase()}`); }, again); }
}
let HDC = { g: 'igual' };
function openHdChamps(back) {
  const k = hdMode() || 'vol', L = HD_CH.filter(c => c.g === HDC.g), G = HD_GR[HDC.g], sc = $('.hd-f') ? $('.hd-f').scrollLeft : 0;
  openModal(`<div class="hd-s"><h3 class="mt-t">Así separan sus etapas</h3>
    <p class="small muted" style="margin:0 0 10px">Lo que contó cada uno, sin adaptar. Son momentos sueltos de su carrera.</p>
    <div class="chips hd-f" data-hscroll>${Object.keys(HD_GR).map(g => `<button class="chip-btn ${HDC.g === g ? 'on' : ''}" data-hdg="${g}">${HD_GR[g][0]}</button>`).join('')}</div>
    <p class="small" style="margin:10px 0">${G[1]}</p>
    ${L.map((c, i) => `<details class="hd-p"${i ? '' : ' open'}><summary><span class="grow"><b>${esc(c.n)}</b><small>${esc(c.r)}</small></span></summary>
      ${(c.g === 'nat' && !c.v ? [['', c.d]] : [['Hipertrofia', c.v], ['Déficit', c.d]]).map(([a, b], j) => `<p${a && (k === 'vol') === !j ? ' class="on"' : ''}>${a ? `<small>${a}</small>` : ''}${esc(b)}</p>`).join('')}${c.x ? `<p class="hd-x2">${esc(c.x)}</p>` : ''}<i class="mt-tag ${HD_SRC[c.s][1]}">${HD_SRC[c.s][0]}</i>
      ${c[k === 'def' ? 'dd' : 'dv'] ? `<button class="secondary block" data-hdd="${c[k === 'def' ? 'dd' : 'dv']}">Armarme ${c[k === 'def' ? 'dd' : 'dv']} días con el Coach</button>` : ''}</details>`).join('')}
    <p class="small muted">Yates y CBum han hablado de los fármacos que usaron. Ayudan a conservar músculo, así que copiarlos tal cual puede costarle músculo a un natural.</p>
    <button class="ghost block" id="hd-x">${back ? '← Volver' : 'Cerrar'}</button></div>`, m => {
    const f = $('.hd-f', m); f.scrollLeft = sc; $('#hd-x', m).onclick = () => back ? back() : closeModal(); $$('[data-hdg]', m).forEach(b => b.onclick = () => { HDC.g = b.dataset.hdg; openHdChamps(back); $('#modal').scrollTop = 0; });
    $$('[data-hdd]', m).forEach(b => b.onclick = () => hdCoach(Number(b.dataset.hdd), () => openHdChamps(back)));
  });
}
/** El Coach arma los mismos días por semana. Los ejercicios son para ti, no los del atleta. */
function hdCoach(n, back) {
  const d = hdDef(); openModal(`<div class="hd-s"><h3 class="mt-t">${n} días a tu medida</h3><p>El Coach arma tu semana de ${n} días con tu gimnasio y tu historial. Copia los días, no los ejercicios del atleta: esos no los publicó completos.</p>${d ? '<p class="hd-a" style="display:block">En déficit no conviene estrenar rutina: pierdes tus marcas para comparar. Si puedes, guárdalo para el volumen.</p>' : ''}
    <button class="block" id="hd-c">Seguir</button><button class="ghost block" id="hd-x">← Volver</button></div>`, m => {
    m.scrollTop = 0; $('#hd-x', m).onclick = back; $('#hd-c', m).onclick = () => { const p = DB.profile, pl = planState() || {}; closeModal(true); planWz = { step: 3, edit: true, disc: 'gym', comp: pl.comp || 'ex', goal: d ? 'perder' : 'masa', days: n, min: pl.min || 60, level: pl.level || 'intermedio', gym: p.gym && GYM_PRESETS[p.gym] ? p.gym : 'completo' }; mrKeepPrev(); showTab('train'); renderTrain(); window.scrollTo(0, 0); };
  });
}

/* ---------- 8. Conexión ---------- */
{ // La Temporada en déficit: por pasos, no 80 % desde el primer día
  const r0 = tpRamp; tpRamp = function (t, wk) { if (t.phase !== 'definicion' || t !== tpState()) return r0.apply(this, arguments); const keep = Math.max(10, Math.min(20, (t.last && t.last.vol) || TP_LV[tpLevel()].b + 2)), v = Math.max(Math.min(10, keep), Math.round(keep * hdPct() / 100)); return wk >= TP_BLOCK ? Math.round(v / 2) : v; };
  const t0 = tpTarget; tpTarget = function (g) { if (!tpFisico() || tpState().phase !== 'definicion' || !TP_ORIG[g]) return t0.apply(this, arguments); const v = hdTarget(g); return tpWeek().wk >= TP_BLOCK ? Math.round(v / 2) : v; };
}
window.addEventListener('load', () => {
  const p0 = DB.profile;
  // Quien ya iba a la mitad de una definición conserva las series que llevaba (80 %): nada salta de golpe
  if (!p0.hdv) {
    p0.hdv = 71; p0.hdSeen = hdMode() ? hdStart() : null;
    if (hdDef()) { const S = hdS(); if (tpFisico()) { const t = tpState(), old = Math.max(10, Math.min(16, Math.round(((t.last && t.last.vol) || TP_LV[tpLevel()].b + 2) * 0.8))); Object.keys(TP_ORIG).forEach(g => { S.base[g] = Math.max(4, Math.round(old * TP_ORIG[g] / 16)) + 4; S.cut[g] = 2; }); } else if (stUsable() && stCur() === 'def') Object.keys(TP_ORIG).forEach(g => { S.cut[g] = 1; }); }
    saveData();
  }
  // Cambiar de meta en Nutrición también mueve el entreno
  const np = nStartPhase; nStartPhase = function () { const r = np.apply(this, arguments); try { HDM.t = 0; hdRoutine(); hdS(); saveData(); } catch (e) { console.error(e); } return r; };
  const ts = tpSetPhase; tpSetPhase = function () { const r = ts.apply(this, arguments); try { HDM.t = 0; hdS(); saveData(); tpSync(); } catch (e) { console.error(e); } return r; };

  /* Meta de cada serie: en déficit, repetir ya es ganar */
  const sg = suggestion; suggestion = function (ex) {
    const r = sg.apply(this, arguments); if (!r || !hdDef() || isDeload() || r.last.back) return r; const t = r.last.top, u = r.u, st = stepFor(ex, u), ref = hdRef(ex); if (!(t.w > 0) || (t.rir != null && t.rir >= 3)) return r;
    const a = { w: roundTo(fromKg(t.w, u), st), r: t.r }, up = r.a.w > a.w + 0.01 || r.a.r > a.r ? r.a : null; return Object.assign({}, r, { a, b: t.rir === 0 && t.r < repRange(arguments[1])[0] ? r.b : up, why: ref && hdDiff(t, ref) <= -0.5 ? `Tu marca al terminar el volumen: ${hdRowTxt(ref, ex)}. Igualarla ya es ganar.` : 'En déficit, repetir tu última vez ya es ganar.' });
  };
  const cf = coachFor; coachFor = function (ex) { const c = cf.apply(this, arguments); const l = c.sug && c.sug.last.top; if (l && hdDef() && !isDeload() && (['reps', 'estancado'].includes(c.kind) || (c.sug.a.r === l.r && Math.abs(c.sug.a.w - fromKg(l.w, c.u)) <= stepFor(ex, c.u) * 0.6))) { c.kind = 'reps'; c.label = '🛡️ Repite tu marca'; c.text = `${c.sug.why} Mismo peso, mismas repeticiones y descanso completo.`; } return c; };
  const ig = itGoal; itGoal = function (s, e) {
    if (!hdDef()) return ig.apply(this, arguments); if (recentPain(e[0])) return null; const c = coachFor(e[0], e[2]), t = c.sug && c.sug.last && c.sug.last.top; if (!t || !(t.r > 0)) return null; const ref = hdRef(e[0]), g = ref && hdDiff(t, ref) < 0 && hdDiff(t, ref) > -2 ? ref : t; return { k: 'goal', ex: e[0], w: g.w || 0, r: g.r, df: 1 };
  };
  const hc = hyCue; hyCue = function (s, e) { const c = hc.apply(this, arguments); return hdDef() && exInfo(e[0]).t === 'c' && /^La última va con todo/.test(c) ? 'La última: deja 1. En déficit, lo pesado no va al fallo.' : c; };

  /* Rounds: en déficit tu rival eres tú al terminar el volumen, y empatar gana */
  const ar = arRounds; arRounds = function () { if (AR.c) return AR.c; const R = ar.apply(this, arguments), P = hdPeriods(); if (P.length) R.forEach(r => { const p = P.find(q => r.date >= q.a && r.date <= q.b); if (!p) return; r.g = hdRefAt(r.ex, p.a) || r.g; r.res = hdRes(r.b, r.g); }); return AR.c = R; };
  const ag = arGhost; arGhost = function (ex) { return hdRef(ex) || ag.apply(this, arguments); };
  const al = arLive; arLive = function (s) {
    const o = al.apply(this, arguments); if (!o || !hdDef()) return o; const E = sessionExercises(s);
    o.R.forEach(q => { const L = DB.lifts.filter(l => l.sid === s.id && l.ex === q.ex && l.r > 0), r = L.length ? hdRes(arTop(L, L.every(l => !l.w)), q.g) : null; q.res = r === 1 ? 1 : L.length >= E[q.i][1] ? r : null; });
    return Object.assign(o, { w: o.R.filter(x => x.res === 1).length, l: o.R.filter(x => x.res === -1).length, d: o.R.filter(x => x.res === 0).length });
  };

  /* Seguir igual en déficit no es estancarse, y el Coach no te cambia ejercicios */
  const ds = dlwSignals; dlwSignals = function () { const r = ds.apply(this, arguments); return hdDef() ? r.filter(x => x.k !== 'stall') : r; };
  const am = aiMaybeRefresh; aiMaybeRefresh = function () { return hdDef() ? false : am.apply(this, arguments); };
  /* Rutinas que no son tuyas: los pasos se aplican al empezar cada sesión */
  const ss = startSession; startSession = function () {
    const r = ss.apply(this, arguments);
    try { const s = activeSession(), S = hdS(); if (s && S && !s.hdDone && !tpFisico() && s.routine !== 'custom' && s.routine !== 'libre' && s.base && Object.values(S.cut).some(Boolean)) { s.hdDone = 1; const A = hdAlloc(hdItems(), S.cut), add = {}; s.base.forEach((e, i) => { const n = A[s.dayId + ':' + i]; if (n) add[i] = -n; }); if (Object.keys(add).length) s.tpx = Object.assign({}, s.tpx, add); saveData(); } } catch (e) { console.error(e); }
    return r;
  };

  /* Entrenar */
  const rt = renderTrain; renderTrain = function () {
    const r = rt.apply(this, arguments);
    try {
      const v = $('#view-train'), pl = planState(); if (!v || activeSession() || $('.pn-wz', v) || !pl || !['gym', 'cali'].includes(pl.disc)) return r;
      if (!$('.hd', v)) { const a = $('.dlw-card', v) || $('.pn-head', v); if (a) a.insertAdjacentHTML('afterend', hdBlock()); else v.insertAdjacentHTML('afterbegin', hdBlock()); }
      ['.tp-card.off', '#st-open', '.pg-card'].forEach(q => $$(q, v).forEach(e => e.remove()));   // viven dentro del modo: la pantalla queda más corta
      const fr = $('.fr-soft', v); if (fr && hdDef() && $('#fr-snz', fr)) fr.remove();   // sostener tu marca en déficit no es estancarse
      const ai = $('.pn-ai-card small', v); if (hdDef() && ai) ai.textContent = ai.textContent.replace('Se ajusta sola cada 4 semanas con tus datos.', 'En déficit conserva tus ejercicios.');
      const h = $('.hd', v); $$('[data-hd]', h).forEach(b => b.onclick = () => b.dataset.hd === hdMode() ? openMode() : openModeSwitch(b.dataset.hd)); $('[data-hdo]', h).onclick = () => openMode(); const x = $('[data-hdx]', h); if (x) x.onclick = () => { DB.profile.hdSeen = hdStart(); saveData(); x.closest('.hd-new').remove(); };
      const as = $('.tr-as', v); if (as && !$('[data-hdc]', as)) { as.insertAdjacentHTML('afterbegin', `<button data-hdc>${ico('trophy', 16)}<b>Campeones</b></button>`); $('[data-hdc]', as).onclick = () => openHdChamps(); }
    } catch (e) { console.error(e); }
    return r;
  };
  if (currentTab === 'train') renderTrain();
});
