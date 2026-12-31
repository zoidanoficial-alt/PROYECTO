'use strict';
/* =====================================================================
 *  48.2 · CEREBRO DE TEMPORADA
 *  La app planea tu temporada como si fuera a competir contigo:
 *  - Físico: volumen → definición → mantenimiento → volumen, en bloques de 4 semanas de
 *    carga (52.0: la descarga solo entra si hay señales de cansancio). Las series por músculo suben de ~10 a ~20 en volumen y bajan a
 *    ~80 % en definición por pasos y solo si la fuerza cae (71.0, modo.js), sin tocar la intensidad (Schoenfeld 2017; Helms 2014; Iraki 2019).
 *  - Lee tu historial cada vez que abres la app: fuerza por músculo (1RM estimado de 3 semanas
 *    contra las 4 anteriores), series hechas contra la meta, ritmo de peso, cintura y sueño.
 *  - Al empezar una sesión suma o quita series a los músculos que van por debajo o por encima
 *    de la meta de la semana y lo explica. Propone la descarga solo con señales.
 *  - Cambiar de fase siempre lo decides tú: la app lo propone con los datos y un botón.
 *  - HYROX y carreras: fase por semanas a la carrera (base, construcción, específico, afinar)
 *    con la fuerza en mantenimiento.
 *  Incluye el "método de CBum" (inspirado en lo publicado sobre su preparación, sin afiliación)
 *  y la calculadora de potencial natural (Casey Butt y FFMI de Kouri 1995).
 * ===================================================================== */
const TP_ORIG = Object.assign({}, WEEKLY_TARGET);
const TP_LV = { principiante: { b: 10, cap: 14 }, intermedio: { b: 12, cap: 18 }, avanzado: { b: 14, cap: 20 } };
const TP_BLOCK = 5;
const TP_PH = {
  volumen: { n: 'Volumen', ico: 'trending-up', d: 'Construir músculo con superávit chico' },
  definicion: { n: 'Definición', ico: 'flame', d: 'Bajar grasa sin perder músculo' },
  mant: { n: 'Mantenimiento', ico: 'shield', d: 'Estabilizar y preparar el siguiente bloque' }
};
const TP_GOALS = {
  fisico: { n: 'Físico: volumen y definición', ico: 'dumbbell', d: 'Ganar masa y después marcar, como un fisicoculturista' },
  hyrox: { n: 'HYROX', ico: 'timer', d: 'Llegar al día de la carrera en tu mejor forma' },
  run: { n: 'Carrera (5K a maratón)', ico: 'footprints', d: 'Tu plan de running hasta el día de la carrera' }
};
const TP_MAIN = ['pecho', 'espalda', 'hombro', 'biceps', 'triceps', 'pierna', 'femoral', 'gluteo'];

function tpState() { return DB.profile.tp || null; }
function tpOn() { const t = tpState(); return !!(t && t.on); }
function tpFisico() { const t = tpState(); return !!(t && t.on && t.goal === 'fisico'); }
function tpLevel() { const pl = typeof planState === 'function' ? planState() : null; const l = (pl && pl.level) || (typeof userLevel === 'function' ? userLevel() : 'intermedio'); return TP_LV[l] ? l : 'intermedio'; }
function tpDeloadNow() { return typeof isDeload === 'function' && isDeload(); }

/** Semana del bloque (1–5) y bloque actual; avanza solo con el calendario. */
function tpWeek() {
  const t = tpState(); if (!t) return null;
  const d = Math.max(0, daysBetween(t.blockStart, todayStr()));
  return { wk: Math.min(TP_BLOCK, Math.floor(d / 7) + 1), block: t.block, phaseWk: Math.floor(Math.max(0, daysBetween(t.start, todayStr())) / 7) + 1 };
}
/** Valor de la rampa de series (series por músculo grande a la semana). */
function tpRamp(t, wk) {
  const L = TP_LV[tpLevel()];
  if (t.phase === 'volumen') {
    const s = Math.min(L.cap - 4, L.b + 2 * (t.block - 1));
    return wk >= TP_BLOCK ? Math.round(s / 2) : Math.min(L.cap, s + 2 * (wk - 1));
  }
  if (t.phase === 'definicion') {
    const keep = (t.last && t.last.vol) || L.b + 2;
    let v = Math.max(10, Math.min(16, Math.round(keep * 0.8)));
    if (tpTired()) v = Math.round(v * 0.85);
    return wk >= TP_BLOCK ? Math.round(v / 2) : v;
  }
  return wk >= TP_BLOCK ? 6 : 10;
}
function tpRampNow() { const t = tpState(), w = tpWeek(); if (!t || !w) return null; if (t.goal !== 'fisico') return tpEnd() ? tpEnd().sets : 8; return tpRamp(t, w.wk); }
/** Meta semanal de series efectivas para un músculo. */
function tpTarget(g) {
  const T = tpRampNow(), t = tpState(); if (T == null || !TP_ORIG[g]) return TP_ORIG[g] || 0;
  const pr = t.prio && t.prio.includes(g) && tpWeek().wk < TP_BLOCK && t.goal === 'fisico' ? 3 : 0;
  return Math.min(24, Math.max(4, Math.round(T * TP_ORIG[g] / 16)) + pr);
}
/** El mapa muscular y los avisos de la app leen WEEKLY_TARGET: se sincroniza con la temporada. */
function tpSync() { Object.keys(TP_ORIG).forEach(g => { WEEKLY_TARGET[g] = tpOn() ? tpTarget(g) : TP_ORIG[g]; }); }

/* ---------- Lectura del historial ---------- */
/** Fuerza por músculo: mejor 1RM estimado de las últimas 3 semanas contra las 4 anteriores. */
function tpStrength() {
  const t = todayStr(), c1 = addDays(t, -21), c0 = addDays(t, -49), per = {};
  DB.lifts.forEach(l => {
    if (!(l.w > 0 && l.r > 0 && l.r <= 15) || l.date < c0 || l.date > t) return;
    const P = per[l.ex] = per[l.ex] || { a: 0, b: 0 }, e = e1rm(l.w, l.r);
    if (l.date >= c1) P.a = Math.max(P.a, e); else P.b = Math.max(P.b, e);
  });
  const by = {};
  Object.keys(per).forEach(ex => { const P = per[ex]; if (!P.a || !P.b) return; const g = exInfo(ex).g; (by[g] = by[g] || []).push({ ex, pct: (P.a / P.b - 1) * 100 }); });
  const out = {}; Object.keys(by).forEach(g => { const L = by[g].sort((a, b) => b.pct - a.pct); out[g] = { pct: L.reduce((a, x) => a + x.pct, 0) / L.length, ex: L }; });
  return out;
}
/** Series semanales que tu semana de entrenos trae para cada músculo. */
function tpPlanned() {
  const by = {}, cnt = {}; let days = [];
  try { days = (getRoutine(DB.profile.routine).days || []).filter(d => !d.rest && d.ex && d.ex.length); } catch (e) {}
  const scale = DB.profile.routine === 'custom' || !days.length ? 1 : Math.min(1, (DB.profile.weeklyTarget || 3) / days.length);
  days.forEach(d => { const seen = new Set(); d.ex.forEach(e => { const g = exInfo(e[0]).g; by[g] = (by[g] || 0) + Number(e[1] || 0) * scale; seen.add(g); }); seen.forEach(g => { cnt[g] = (cnt[g] || 0) + scale; }); });
  Object.keys(by).forEach(g => { by[g] = Math.round(by[g]); });
  return { by, cnt, days: days.length };
}
function tpSleep() {
  const t = todayStr(), xs = []; for (let i = 0; i < 7; i++) { const r = DB.days[addDays(t, -i)] && DB.days[addDays(t, -i)].rec; if (r && r.sleepH) xs.push(r.sleepH); }
  return xs.length >= 3 ? { avg: xs.reduce((a, b) => a + b, 0) / xs.length, n: xs.length } : null;
}
function tpTired() { const s = tpSleep(), th = typeof cbThermo === 'function' ? cbThermo() : null; return !!((s && s.avg < 6) || (th && th.avg < -4)); }
function tpSteps() {
  const t = todayStr(), xs = []; for (let i = 1; i <= 7; i++) { const e = DB.days[addDays(t, -i)]; if (e && e.steps) xs.push(e.steps); }
  return xs.length >= 3 ? Math.round(xs.reduce((a, b) => a + b, 0) / xs.length) : null;
}
function tpTrend(days) { const W = typeof nWeights === 'function' ? nWeights(days || 21) : []; return typeof nTrendOf === 'function' ? nTrendOf(W) : null; }
function tpBf() { try { const x = typeof nLbm === 'function' ? nLbm() : null; return x ? x.bf : null; } catch (e) { return null; } }
function tpProteinMeal() { const kg = currentWeight() || 75, meals = (DB.nutri && DB.nutri.plan && DB.nutri.plan.meals) || 4; return { lo: Math.round(kg * 0.4), hi: Math.round(kg * 0.55), meals, kg }; }

/* ---------- Carreras: HYROX y running ---------- */
function tpRaceDate() {
  const t = tpState(); if (!t) return null;
  if (t.goal === 'hyrox') return DB.hyrox && DB.hyrox.profile && DB.hyrox.profile.date ? DB.hyrox.profile.date : t.race || null;
  if (t.goal === 'run') return DB.runPlan && DB.runPlan.raceDate ? DB.runPlan.raceDate : t.race || null;
  return null;
}
function tpEnd() {
  const t = tpState(); if (!t || t.goal === 'fisico') return null;
  const d = tpRaceDate(), wks = d ? Math.ceil(daysBetween(todayStr(), d) / 7) : null;
  let k = 'base';
  if (wks != null) k = wks < 0 ? 'post' : wks <= 1 ? 'taper' : wks <= 4 ? 'esp' : wks <= 12 ? 'build' : 'base';
  const P = { base: ['Base', 'Construye motor y fuerza: volumen fácil, técnica y 2 días de pesas.', 10], build: ['Construcción', 'Sube la carga específica; las pesas pasan a mantener (2 días, menos series).', 8], esp: ['Específico', 'Simulaciones y ritmo de carrera; la fuerza solo se mantiene.', 6], taper: ['Afinar', 'Baja el volumen 40–60 % y conserva la intensidad para llegar fresco.', 4], post: ['Recuperación', '1–2 semanas suaves y luego eliges tu siguiente meta.', 6] }[k];
  return { k, n: P[0], d: P[1], sets: P[2], wks, date: d };
}

/* ---------- Ajuste de cada sesión ---------- */
function tpPlanSession(s) {
  if (!tpOn() || !s || !s.base || !s.base.length || s.routine === 'libre' || s.adjust || tpDeloadNow()) return null;
  const P = tpPlanned(), t = tpState(), groups = {}, add = {}, why = [];
  s.base.forEach((e, i) => { const n = s.swaps && s.swaps[i] ? s.swaps[i] : e[0], g = exInfo(n).g; if (TP_ORIG[g]) (groups[g] = groups[g] || []).push(i); });
  Object.keys(groups).forEach(g => {
    const tg = tpTarget(g), pl = P.by[g] || 0, ns = Math.max(1, P.cnt[g] || 1), idx = groups[g], d = tg - pl;
    let n = 0;
    if (d >= 2) {
      let need = Math.min(4, Math.round(d / ns));
      for (let r = 0; r < 2 && need > 0; r++) idx.forEach(i => { if (need > 0 && (add[i] || 0) < 2 && Number(s.base[i][1]) + (add[i] || 0) < 6) { add[i] = (add[i] || 0) + 1; need--; n++; } });
    } else if (d <= -4 && t.goal !== 'fisico' || (d <= (t.phase === 'definicion' ? -2 : -4) && t.phase !== 'volumen')) {
      let need = Math.min(idx.length * 2, Math.round(-d / ns)); const nm = i => s.swaps && s.swaps[i] ? s.swaps[i] : s.base[i][0], ord = t.phase === 'definicion' ? idx.slice().sort((a, b) => (exInfo(nm(a)).t === 'c') - (exInfo(nm(b)).t === 'c')) : idx;   // 71.0: primero los accesorios
      for (let r = 0; r < 2 && need > 0; r++) ord.forEach(i => { if (need > 0 && Number(s.base[i][1]) + (add[i] || 0) > 2) { add[i] = (add[i] || 0) - 1; need--; n--; } });
    }
    if (n) why.push({ g, tg, pl, n });
  });
  return why.length ? { add, why } : null;
}

/* ---------- Revisión de fase (propone, no cambia sola) ---------- */
function tpReview() {
  const t = tpState(); if (!tpFisico()) return null;
  const w = tpWeek(), bf = tpBf(), f = typeof fem === 'function' && fem(), kg = currentWeight(), wa = typeof nWaist === 'function' ? nWaist(t.start) : null, sig = [];
  const comp = typeof compPhase === 'function' ? compPhase() : null, st = tpStrength(), drops = TP_MAIN.filter(g => st[g] && st[g].pct < -5).length;
  if (t.phase === 'volumen') {
    if (comp && comp.weeks != null && comp.weeks > 1 && comp.weeks <= 18) sig.push(`Faltan ${comp.weeks} semanas para tu show: es momento de definir.`);
    if (w.phaseWk >= 12 && bf != null && bf >= (f ? 30 : 20)) sig.push(`Tu grasa estimada ya está en ${Math.round(bf)} %: seguir subiendo suma más grasa que músculo.`);
    if (w.phaseWk >= 12 && wa && wa.delta > 4) sig.push(`Tu cintura subió ${wa.delta} cm en este volumen.`);
    if (w.phaseWk >= 24) sig.push(`Llevas ${w.phaseWk} semanas de volumen (lo sugerido son 12–24).`);
    return sig.length ? { to: 'definicion', sig } : null;
  }
  if (t.phase === 'definicion') {
    if (DB.profile.goalWeight && kg && kg <= DB.profile.goalWeight + 0.3) sig.push('Llegaste a tu peso meta.');
    if (bf != null && bf <= (f ? 20 : 11)) sig.push(`Tu grasa estimada ya está en ${Math.round(bf)} %: más abajo cuesta hormonas, ánimo y fuerza.`);
    if (w.phaseWk >= 16) sig.push(`Llevas ${w.phaseWk} semanas de definición (lo sugerido son 8–16).`);
    if (drops >= 2 && tpTired()) sig.push('Tu fuerza cae en varios músculos y duermes poco: tu cuerpo pide un respiro.');
    if (comp && comp.k === 'post') sig.push('Tu show ya pasó: toca recuperar.');
    return sig.length ? { to: 'mant', sig } : null;
  }
  if (w.phaseWk >= 3) return { to: 'volumen', sig: [`Llevas ${w.phaseWk} semanas estable: listo para construir otra vez.`] };
  return null;
}

/* ---------- Lo que el cerebro decidió (explicado) ---------- */
function tpDecisions() {
  const t = tpState(), out = []; if (!t || !t.on) return out;
  if (t.goal !== 'fisico') {
    const E = tpEnd();
    out.push({ ico: 'timer', t: E.wks != null ? `${E.n} · faltan ${Math.max(0, E.wks)} semanas` : `${E.n} · sin fecha de carrera`, d: E.d + (E.date ? '' : ' Pon la fecha de tu carrera para que el plan cuente hacia atrás.') });
    out.push({ ico: 'dumbbell', t: `Pesas en mantenimiento: ~${E.sets} series por músculo grande`, d: 'Conservas la fuerza que te da economía de carrera y protección, sin robarle energía a tu entrenamiento principal.' });
    return out;
  }
  const w = tpWeek(), P = tpPlanned(), st = tpStrength(), vol = weekVolume().groups, T = tpRamp(t, w.wk);
  if (w.wk >= TP_BLOCK) out.push({ ico: 'refresh-cw', t: 'Semana de descarga', d: 'Tus datos marcan cansancio: haces la mitad de las series con tus mismos pesos. Sirve para recuperarte, no para crecer más.', tone: 'info' });
  else out.push({ ico: 'layers', t: `Meta de la semana: ${T} series por músculo grande`, d: t.phase === 'volumen' ? `Semana ${w.wk} de 4 del bloque ${t.block}: subimos ~2 series por semana hasta ${TP_LV[tpLevel()].cap}. Al terminar, solo descargas si tus datos marcan cansancio.` : t.phase === 'definicion' ? 'Empiezas con las series que ya hacías. Bajan por pasos, por músculo y solo si tu fuerza cae. El peso no se toca: es lo que protege tu músculo.' : 'Mantenimiento: 10 series por músculo para conservar todo lo ganado.' });
  if (t.dlSkip && t.dlSkip.block === t.block && w.wk === 1) out.push({ ico: 'refresh-cw', t: 'Seguiste sin semana de descarga', d: 'No vi señales de cansancio al cerrar el bloque anterior. Descargar sin necesitarlo no ayuda a crecer.', tone: 'info' });
  const adds = [], cuts = [];
  TP_MAIN.forEach(g => { const tg = tpTarget(g), pl = P.by[g] || 0; if (pl && tg - pl >= 2) adds.push(`${GROUPS[g]} ${pl}→${tg}`); else if (pl && tg - pl <= -4 && t.phase !== 'volumen') cuts.push(`${GROUPS[g]} ${pl}→${tg}`); });
  if (adds.length) out.push({ ico: 'plus', t: 'Sumo series en tus sesiones', d: `Tu rutina trae menos series de las que pide la meta: ${adds.join(' · ')}. Al empezar cada sesión agrego las que faltan (máximo 2 por ejercicio).` });
  if (cuts.length) out.push({ ico: 'layers', t: 'Quito series de más', d: `${cuts.join(' · ')}. Menos fatiga para sostener tus pesos.` });
  const up = [], flat = [], down = [];
  TP_MAIN.forEach(g => { const x = st[g]; if (!x) return; const L = x.pct > 1.5 ? up : x.pct < -3 ? down : x.ex.some(o => stalled(o.ex)) ? flat : null; if (L) L.push(`${GROUPS[g]} ${x.pct >= 0 ? '+' : ''}${fmt(x.pct, 1)} %`); });
  if (up.length) out.push({ ico: 'trending-up', t: 'Fuerza subiendo', d: `${up.join(' · ')} en 3 semanas. Sigue igual: doble progresión (primero reps, luego peso).`, tone: 'good' });
  if (flat.length && t.phase === 'volumen') out.push({ ico: 'target', t: 'Estancados', d: `${flat.join(' · ')}. Reviso tu sueño, comida, series y esfuerzo para decirte qué te frena.`, btn: ['tp-why', '¿Por qué me estanqué?'] });
  if (down.length) out.push({ ico: 'triangle-alert', t: 'Fuerza bajando', d: t.phase === 'definicion' ? `${down.join(' · ')}. No pases a pesos ligeros. En tu modo déficit te digo qué ajustar, un paso a la vez.` : `${down.join(' · ')}. Suele ser fatiga: revisa sueño y comida; si sigue 2 semanas, la descarga llega antes.`, tone: 'warn' });
  const low = TP_MAIN.filter(g => (P.by[g] || 0) === 0 && tpTarget(g) > 0);
  if (P.days && low.length) out.push({ ico: 'info', t: 'Músculos sin trabajo en tu semana', d: `${low.map(g => GROUPS[g]).join(', ')}: tu rutina no los entrena. Rehaz la rutina con el Coach o agrega un ejercicio.` });
  // Cuerpo
  const tr = tpTrend(21);
  if (tr && tr.span >= 13) {
    const p = tr.pctWeek;
    if (t.phase === 'volumen') {
      if (p > 0.7) out.push({ ico: 'triangle-alert', t: `Subes ${fmt(p, 2)} %/sem: demasiado rápido`, d: 'Arriba de 0.7 % por semana la mayor parte es grasa. Baja ~150 kcal.', btn: ['tp-kdn', 'Bajar 150 kcal'], tone: 'warn' });
      else if (p < 0.1) out.push({ ico: 'info', t: `Tu peso casi no sube (${fmt(p, 2)} %/sem)`, d: 'Sin superávit no hay material para construir. Sube ~150 kcal.', btn: ['tp-kup', 'Subir 150 kcal'] });
      else out.push({ ico: 'check', t: `Peso +${fmt(p, 2)} %/sem: en rango`, d: 'Volumen limpio: 0.25–0.5 % por semana (menos si eres avanzado).', tone: 'good' });
    } else if (t.phase === 'definicion') {
      if (p < -0.7 && p >= -1.0 && down.length) out.push({ ico: 'triangle-alert', t: `Bajas ${fmt(-p, 2)} %/sem y tu fuerza cae`, d: 'Acércate a 0.5 % por semana: bajar más despacio y comer suficientes carbohidratos ayuda a conservar músculo. Sube ~150 kcal.', btn: ['tp-kup', 'Subir 150 kcal'], tone: 'warn' });
      else if (p < -1.0) out.push({ ico: 'triangle-alert', t: `Bajas ${fmt(-p, 2)} %/sem: muy rápido`, d: 'Arriba de 1 % por semana se pierde más músculo (0.7 % retuvo más masa magra que 1.4 %). Sube ~150 kcal.', btn: ['tp-kup', 'Subir 150 kcal'], tone: 'warn' });
      else if (p > -0.15) {
        const sp = tpSteps(), goal = DB.profile.steps || 9000, C = hdCardio();
        if (sp != null && sp < goal) out.push({ ico: 'footprints', t: 'Estancado: primero más pasos', d: `Promedias ${sp.toLocaleString('es-MX')} pasos. Llega a ${goal.toLocaleString('es-MX')} antes de comer menos (así lo hacía CBum).`, tone: 'warn' });
        else if (C.b) out.push({ ico: 'heart-pulse', t: C.n === 2 ? 'Estancado: suma 2 días de cardio suave' : 'Sigues igual: sube a 3 o 4 días', d: C.n === 2 ? 'Ya cumples tus pasos: 20 min de caminata inclinada o bici. Interfieren menos con el músculo que correr.' : C.d, btn: ['tp-cardio', 'Ya lo agregué'], tone: 'warn' });
        else if (C.k === 'ok') out.push({ ico: 'heart-pulse', t: 'Dale tiempo a tu cardio', d: 'Lleva menos de 2 semanas. Si sigues igual, el siguiente paso es subirlo.' });
        else out.push({ ico: 'flame', t: 'Estancado con pasos y cardio', d: 'Ahora sí: recorta 150 kcal, siempre desde carbohidratos o grasa, nunca la proteína.', btn: ['tp-kdn', 'Recortar 150 kcal'], tone: 'warn' });
      } else if (p < -0.73) out.push({ ico: 'info', t: `Bajas ${fmt(-p, 2)} %/sem: rápido`, d: 'Lo ideal es 0.5–0.7 %. Tu fuerza se sostiene, así que solo vigílala: si baja dos semanas seguidas, come un poco más.', tone: 'info' });
      else out.push({ ico: 'check', t: `Bajas ${fmt(-p, 2)} %/sem: en rango`, d: 'Lo ideal es 0.5–0.7 % por semana. Si tu fuerza empieza a caer, apunta a 0.5 %.', tone: 'good' });
    }
  } else out.push({ ico: 'weight', t: 'Pésate 3–4 veces por semana', d: 'Con 2 semanas de pesos ajusto tus calorías según tu tendencia real.' });
  const sl = tpSleep();
  if (sl && sl.avg < 6.5) out.push({ ico: 'bed', t: `Duermes ${fmt(sl.avg, 1)} h en promedio`, d: t.phase === 'definicion' ? 'En un estudio chico (10 personas), dormir 5.5 h en lugar de 8.5 h hizo perder más masa magra y menos grasa con la misma dieta (Nedeltcheva 2010). El sueño es parte de tu dieta.' : 'Menos de 7 h frena tu recuperación y tu fuerza. Es la mejora más barata que tienes.', tone: 'warn' });
  return out;
}

/* ---------- Activar, cambiar de fase ---------- */
function tpSetPhase(ph, why) {
  const t = tpState(), td = todayStr();
  if (t.phase === 'volumen') { t.last = t.last || {}; t.last.vol = Math.max((t.last && t.last.vol) || 0, tpRamp(t, Math.min(4, tpWeek().wk))); }
  (t.hist = t.hist || []).push({ phase: t.phase, start: t.start, end: td, why: why || '' });
  Object.assign(t, { phase: ph, start: td, block: 1, blockStart: weekKey(td), dlBlock: 0, cardio: false });
  if (typeof nStartPhase === 'function') { try { nStartPhase({ volumen: 'volumen', definicion: 'definicion', mant: 'mantener' }[ph], 'Temporada: ' + TP_PH[ph].n); } catch (e) { console.error(e); } }
  else DB.profile.phase = ph === 'mant' ? 'mantener' : ph;
  saveData(); tpSync();
}
function tpEnable(goal, ph, prio) {
  const td = todayStr();
  DB.profile.tp = { on: true, goal, phase: ph || 'volumen', start: td, block: 1, blockStart: weekKey(td), prio: prio || [], hist: [], last: {}, dlBlock: 0 };
  if (goal === 'fisico' && typeof nStartPhase === 'function') { try { const cur = DB.nutri && DB.nutri.mode, want = { volumen: 'volumen', definicion: 'definicion', mant: 'mantener' }[ph]; if (cur !== want) nStartPhase(want, 'Temporada: ' + TP_PH[ph].n); } catch (e) { console.error(e); } }
  saveData(); tpSync();
}
/** Al cerrar las 4 semanas: descarga solo si tus datos marcan cansancio (se puede deshacer); si no, empieza el siguiente bloque. */
function tpTick() {
  const t = tpState(); if (!t || !t.on) return;
  let moved = false;
  while (daysBetween(t.blockStart, todayStr()) >= TP_BLOCK * 7) { t.blockStart = addDays(t.blockStart, TP_BLOCK * 7); t.block++; moved = true; }
  if (moved) { saveData(); tpSync(); toast(`Temporada: empieza el bloque ${t.block}`); }
  if (t.goal !== 'fisico' || tpWeek().wk < TP_BLOCK || dlwActive()) return;
  const le = dlwLastEnd(), sig = dlwSignals();
  if (le && le >= addDays(t.blockStart, 28)) return;   // ya descansaste en esta semana 5
  if (t.dlBlock !== t.block && !(le && daysBetween(le, todayStr()) <= 14) && dlwNeeded(sig)) { t.dlBlock = t.block; dlwStart(dlwPick(sig), sig.map(s => s.k)); return; }
  const calm = t.dlBlock !== t.block && !dlwNeeded(sig);
  t.blockStart = weekKey(todayStr()); t.block++; if (calm) t.dlSkip = { date: todayStr(), block: t.block };
  saveData(); tpSync(); toast(`Temporada: empieza el bloque ${t.block}`);
}

/* ---------- Interfaz ---------- */
function tpTimeline() {
  const t = tpState(), w = tpWeek();
  return `<div class="tp-tl">${[1, 2, 3, 4, 5].map(i => `<i class="${i < w.wk ? 'done' : i === w.wk ? 'cur' : ''}${i === TP_BLOCK ? ' dl' : ''}"><span>${i === TP_BLOCK ? (w.wk >= TP_BLOCK ? 'D' : 'D?') : i}</span></i>`).join('')}</div>`;
}
function tpCard(compact) {
  const t = tpState();
  if (!t || !t.on) return `<button class="tp-card off" data-tpopen>${ico('brain', 24)}<span class="grow"><small>TU TEMPORADA</small><b>Deja que la app planee tu temporada</b><em>Volumen → definición, HYROX o carrera: ajusta tus series, cargas y calorías con tu historial.</em></span>${ico('chevron-right', 18)}</button>`;
  if (t.goal !== 'fisico') { const E = tpEnd(); return `<button class="tp-card" data-tpopen>${ico(TP_GOALS[t.goal].ico, 24)}<span class="grow"><small>TU TEMPORADA · ${esc(TP_GOALS[t.goal].n.toUpperCase())}</small><b>${esc(E.n)}${E.wks != null && E.wks >= 0 ? ` · faltan ${E.wks} sem` : ''}</b><em>${esc(E.d)}</em></span>${ico('chevron-right', 18)}</button>`; }
  const w = tpWeek(), P = TP_PH[t.phase], st = tpStrength(), xs = TP_MAIN.map(g => st[g]).filter(Boolean), avg = xs.length ? xs.reduce((a, x) => a + x.pct, 0) / xs.length : null, tr = tpTrend(21);
  const R = tpReview();
  return `<button class="tp-card ph-${t.phase}" data-tpopen>${ico(P.ico, 24)}<span class="grow"><small>TU TEMPORADA</small><b>${P.n} · bloque ${t.block}</b>
    ${tpTimeline()}
    <em>${w.wk >= TP_BLOCK ? 'Semana de descarga' : `Semana ${w.wk} de 4 · meta ${tpRamp(t, w.wk)} series por músculo`}${avg != null ? ` · fuerza ${avg >= 0 ? '+' : ''}${fmt(avg, 1)} %` : ''}${tr && tr.span >= 13 ? ` · peso ${tr.pctWeek >= 0 ? '+' : ''}${fmt(tr.pctWeek, 2)} %/sem` : ''}</em>
    ${R && !compact ? `<strong class="tp-flag">${ico('sparkles', 14)}Propuesta: pasar a ${TP_PH[R.to].n.toLowerCase()}</strong>` : ''}</span>${ico('chevron-right', 18)}</button>`;
}
function tpBindCards(root) { $$('[data-tpopen]', root || document).forEach(b => b.onclick = () => openTp()); }

function tpRules(ph) {
  const pm = tpProteinMeal();
  const R = {
    volumen: [
      ['Series', `Subimos de ~10 a ~20 por músculo a la semana en bloques de 4 semanas. La semana de descarga solo entra si tus datos marcan cansancio. Más series = más crecimiento, hasta donde te recuperas.`],
      ['Intensidad', '70–85 % de tu máximo dejando 1–3 reps en reserva. El fallo total no es obligatorio: solo en la última serie, y si ya tienes experiencia (Grgic 2022; Refalo 2022).'],
      ['Frecuencia', 'Cada músculo 2–3 veces por semana para repartir las series y que cada una sea de calidad.'],
      ['Comida', `Superávit chico (+10–20 % si empiezas, +5–10 % si eres avanzado). Proteína ${pm.lo}–${pm.hi} g por comida en ${pm.meals} comidas. CBum bajó de 5,200 a 3,559 kcal entre 2022 y 2023 para no inflarse: más calorías no es más músculo.`],
      ['Cardio', 'No te quita músculo (43 estudios, Schumann 2022). Haz pesas primero o sepáralo 3–6 h.']
    ],
    definicion: [
      ['Pesos pesados', 'No pases a pesos ligeros "para marcar": la carga pesada es la señal que le dice a tu cuerpo que conserve el músculo. Baja reps o series antes que peso.'],
      ['Series', 'Empiezas con las que ya hacías. Si un músculo pierde 2 repeticiones en 2 sesiones seguidas, le quito unas 2 por semana: 100, 90 y 80 %. Nunca menos de 10 en músculos grandes.'],
      ['Ritmo', 'Baja 0.5–0.7 % de tu peso por semana; si tu fuerza cae, cerca de 0.5 %. Si te estancas 2 semanas: primero pasos, luego 2 días de 20 min suaves, después 3 o 4, y hasta el final recortar comida.'],
      ['Comida', `Proteína alta: ${pm.lo}–${pm.hi} g por comida. Grasa 15–30 % de tus calorías y el resto carbohidratos para entrenar fuerte.`],
      ['Hambre', 'Pasa a 5–6 comidas si te ayuda, llena el plato con verduras de volumen y mide siempre los aderezos y condimentos: ahí se esconden calorías.'],
      ['Sueño', 'Duerme 7–9 h: con el mismo déficit, dormir poco hace que pierdas más músculo y menos grasa.']
    ],
    mant: [
      ['Comida', 'Calorías de mantenimiento: tu peso promedio estable (±1 %).'],
      ['Entreno', '10 series por músculo, mismos pesos. Aprovecha para corregir técnica y subir reps.'],
      ['Siguiente paso', 'Tras 3–4 semanas estable, empieza otro volumen con más músculo y menos grasa que antes.']
    ]
  };
  return R[ph] || [];
}

function openTp() {
  const t = tpState();
  if (!t || !t.on) return openTpSetup();
  const ds = tpDecisions(), R = tpReview();
  const hd = t.goal === 'fisico' ? (() => { const w = tpWeek(), P = TP_PH[t.phase]; return `<div class="tp-hero ph-${t.phase}"><small>TU TEMPORADA · ${esc(P.d.toUpperCase())}</small><b>${P.n} · bloque ${t.block}</b>${tpTimeline()}<span>${w.wk >= TP_BLOCK ? 'Semana de descarga' : `Semana ${w.wk} de 4`} · ${w.phaseWk} ${w.phaseWk === 1 ? 'semana' : 'semanas'} en ${P.n.toLowerCase()}</span></div>`; })()
    : (() => { const E = tpEnd(); return `<div class="tp-hero"><small>TU TEMPORADA · ${esc(TP_GOALS[t.goal].n.toUpperCase())}</small><b>${esc(E.n)}</b><span>${E.date ? `${longDate(E.date)} · faltan ${Math.max(0, E.wks)} semanas` : 'Sin fecha de carrera'}</span></div>`; })();
  const st = tpStrength(), vol = weekVolume().groups;
  const tbl = t.goal === 'fisico' ? `<div class="ds-h">Músculo por músculo <span class="ds-h-r">esta semana</span></div><div class="tp-tbl">${TP_MAIN.map(g => { const tg = tpTarget(g), n = vol[g] || 0, x = st[g]; return `<div><span>${esc(GROUPS[g])}${t.prio && t.prio.includes(g) ? ' ★' : ''}</span><i style="--w:${tg ? Math.min(100, n / tg * 100) : 0}%"></i><b>${n}/${tg}</b><em class="${x ? (x.pct > 1.5 ? 'up' : x.pct < -3 ? 'dn' : '') : ''}">${x ? (x.pct >= 0 ? '↑' : '↓') + ' ' + fmt(Math.abs(x.pct), 1) + ' %' : '—'}</em></div>`; }).join('')}</div><p class="small muted" style="margin:4px 0 0">Series efectivas (RIR ≤ 3) de los últimos 7 días contra la meta · flecha = fuerza en 3 semanas.</p>` : '';
  openModal(`<div class="tp">${hd}
    ${R ? `<div class="tp-prop">${ico('sparkles', 20)}<span><b>Propuesta: pasar a ${TP_PH[R.to].n.toLowerCase()}</b><small>${R.sig.map(esc).join(' ')}</small><button class="block" id="tp-go" data-ph="${R.to}">Pasar a ${TP_PH[R.to].n.toLowerCase()}</button></span></div>` : ''}
    <div class="ds-h">Lo que decidí con tus datos</div>
    <div class="tp-dec">${ds.map(x => `<div class="${x.tone || ''}">${ico(x.ico, 18)}<span><b>${esc(x.t)}</b><small>${esc(x.d)}</small>${x.btn ? `<button class="secondary" id="${x.btn[0]}">${esc(x.btn[1])}</button>` : ''}</span></div>`).join('')}</div>
    ${tbl}
    ${t.goal === 'fisico' ? `<div class="ds-h">Cómo entrenas y comes en ${TP_PH[t.phase].n.toLowerCase()}</div><div class="tp-rules">${tpRules(t.phase).map(([a, b]) => `<div><b>${esc(a)}</b><small>${esc(b)}</small></div>`).join('')}</div>` : ''}
    <div class="ds-h">Herramientas</div>
    <div class="kit-list">
      <button class="kit-item" id="tp-pot">${ico('ruler', 22)}<span class="grow"><b>Tu brazo y tu potencial natural</b><small>Hasta dónde puedes llegar sin fármacos</small></span>${ico('chevron-right', 16)}</button>
      <button class="kit-item" id="tp-cbm">${ico('trophy', 22)}<span class="grow"><b>El método de CBum</b><small>Sus 3 fases y lo que sí y no copiar</small></span>${ico('chevron-right', 16)}</button>
      ${t.goal === 'fisico' ? `<button class="kit-item" id="tp-prio">${ico('target', 22)}<span class="grow"><b>Músculos prioridad</b><small>${t.prio && t.prio.length ? t.prio.map(g => GROUPS[g]).join(', ') + ' · +3 series' : 'Ninguno · elige hasta 2'}</small></span>${ico('chevron-right', 16)}</button>` : ''}
      ${typeof openCydGuide === 'function' ? `<button class="kit-item" id="tp-peak">${ico('refresh-cw', 22)}<span class="grow"><b>Semana pico y carga de carbohidratos</b><small>Para un show o una sesión de fotos</small></span>${ico('chevron-right', 16)}</button>` : ''}
    </div>
    ${t.goal === 'fisico' ? `<div class="ds-h">Cambiar de fase</div><div class="seg">${Object.keys(TP_PH).map(k => `<button data-tpph="${k}" class="${t.phase === k ? 'on' : ''}">${TP_PH[k].n}</button>`).join('')}</div>` : ''}
    <button class="ghost block" id="tp-setup" style="margin-top:10px">Cambiar objetivo de temporada</button>
    <button class="ghost block" id="tp-x">← Volver</button></div>`, m => {
    const go = $('#tp-go', m); if (go) go.onclick = () => { tpSetPhase(go.dataset.ph, R.sig.join(' ')); toast(`Empieza tu ${TP_PH[go.dataset.ph].n.toLowerCase()}`); openTp(); render(currentTab); };
    $$('[data-tpph]', m).forEach(b => b.onclick = () => { if (b.dataset.tpph === t.phase) return; tpSetPhase(b.dataset.tpph, 'Cambio manual'); toast(`Empieza tu ${TP_PH[b.dataset.tpph].n.toLowerCase()}`); openTp(); render(currentTab); });
    const k1 = $('#tp-kdn', m); if (k1) k1.onclick = () => { if (typeof nApply === 'function') nApply(-150, 'Temporada: ritmo de peso'); toast('Listo: −150 kcal'); openTp(); };
    const k2 = $('#tp-kup', m); if (k2) k2.onclick = () => { if (typeof nApply === 'function') nApply(150, 'Temporada: ritmo de peso'); toast('Listo: +150 kcal'); openTp(); };
    const wy = $('#tp-why', m); if (wy) wy.onclick = () => openFrList(openTp);
    const cd = $('#tp-cardio', m); if (cd) cd.onclick = () => { const C = hdCardio(); hdS().card = { n: C.n || 2, at: todayStr() }; saveData(); openTp(); };
    $('#tp-pot', m).onclick = () => openPotential(openTp);
    $('#tp-cbm', m).onclick = () => openCbMethod(openTp);
    const pr = $('#tp-prio', m); if (pr) pr.onclick = openTpPrio;
    const pk = $('#tp-peak', m); if (pk) pk.onclick = () => openCydGuide();
    $('#tp-setup', m).onclick = () => openTpSetup(true);
    $('#tp-x', m).onclick = () => closeModal();
  });
}
function openTpPrio() {
  const t = tpState(); let sel = (t.prio || []).slice();
  const draw = () => openModal(`<div class="hx-eyebrow">TU TEMPORADA</div><h3 style="margin:2px 0 4px">Músculos prioridad</h3>
    <p class="small muted" style="margin-top:0">Elige hasta 2. Su meta sube 3 series por semana. Para un brazo más grande: bíceps y tríceps.</p>
    <div class="chips">${TP_MAIN.map(g => `<button class="chip-btn ${sel.includes(g) ? 'on' : ''}" data-tpg="${g}">${esc(GROUPS[g])}</button>`).join('')}</div>
    <button class="block" id="tp-pok" style="margin-top:12px">Guardar</button><button class="ghost block" id="tp-pb">← Temporada</button>`, m => {
    $$('[data-tpg]', m).forEach(b => b.onclick = () => { const g = b.dataset.tpg; sel = sel.includes(g) ? sel.filter(x => x !== g) : sel.concat(g).slice(-2); draw(); });
    $('#tp-pok', m).onclick = () => { t.prio = sel; saveData(); tpSync(); toast('Prioridades guardadas'); openTp(); };
    $('#tp-pb', m).onclick = openTp;
  });
  draw();
}
function openTpSetup(edit) {
  const bf = tpBf(), f = typeof fem === 'function' && fem();
  const rec = bf != null && bf >= (f ? 32 : 22) ? 'definicion' : 'volumen';
  let goal = (tpState() && tpState().goal) || (typeof planState === 'function' && planState() && ['hyrox', 'run'].includes(planState().disc) ? planState().disc : 'fisico'), ph = rec, prio = (tpState() && tpState().prio) || [];
  const draw = () => openModal(`<div class="hx-eyebrow">TU TEMPORADA</div><h3 style="margin:2px 0 4px">¿Para qué te preparas?</h3>
    <p class="small muted" style="margin-top:0">La app planea tu temporada como si compitiera contigo: lee tus pesos, series, peso corporal y sueño, y ajusta cada semana.</p>
    <div class="tp-goals">${Object.keys(TP_GOALS).map(k => `<button class="tp-goal ${goal === k ? 'on' : ''}" data-tpgoal="${k}">${ico(TP_GOALS[k].ico, 22)}<span><b>${esc(TP_GOALS[k].n)}</b><small>${esc(TP_GOALS[k].d)}</small></span></button>`).join('')}</div>
    ${goal === 'fisico' ? `<div class="ds-h">¿Dónde empiezas?</div><div class="tp-goals">${Object.keys(TP_PH).map(k => `<button class="tp-goal ${ph === k ? 'on' : ''}" data-tpstart="${k}">${ico(TP_PH[k].ico, 20)}<span><b>${TP_PH[k].n}${k === rec ? ' · recomendado' : ''}</b><small>${esc(TP_PH[k].d)}</small></span></button>`).join('')}</div>
      <p class="small muted">${bf != null ? `Tu grasa estimada (cintura y estatura): ~${Math.round(bf)} %. ${rec === 'definicion' ? 'Conviene definir primero: crecerás con mejor punto de partida.' : 'Buen punto para construir músculo.'}` : 'Registra tu cintura en Medidas para que te recomiende por dónde empezar.'}</p>${ph === 'definicion' ? `<p class="small muted">${SV_ED}</p>` : ''}`
      : `<p class="small muted">${goal === 'hyrox' ? (DB.hyrox && DB.hyrox.profile && DB.hyrox.profile.date ? `Tu carrera: ${longDate(DB.hyrox.profile.date)}.` : 'Pon la fecha de tu carrera en Centro HYROX para contar las semanas.') : (DB.runPlan && DB.runPlan.raceDate ? `Tu carrera: ${longDate(DB.runPlan.raceDate)}.` : 'Crea tu plan de carrera en Entrenar → Running para contar las semanas.')}</p>`}
    <button class="block" id="tp-ok" style="margin-top:8px">${edit ? 'Guardar' : 'Empezar mi temporada'}</button>
    ${edit && tpOn() ? '<button class="ghost block" id="tp-off">Apagar la temporada</button>' : ''}
    <button class="ghost block" id="tp-sx">${edit ? '← Temporada' : '← Volver'}</button>`, m => {
    $$('[data-tpgoal]', m).forEach(b => b.onclick = () => { goal = b.dataset.tpgoal; draw(); });
    $$('[data-tpstart]', m).forEach(b => b.onclick = () => { ph = b.dataset.tpstart; draw(); });
    $('#tp-ok', m).onclick = () => { const t = tpState(); if (t && t.on && t.goal === goal && goal === 'fisico' && t.phase !== ph) tpSetPhase(ph, 'Cambio manual'); else if (!(t && t.on && t.goal === goal)) tpEnable(goal, ph, prio); toast('Tu temporada está lista'); openTp(); render(currentTab); };
    const off = $('#tp-off', m); if (off) off.onclick = () => { DB.profile.tp.on = false; saveData(); tpSync(); toast('Temporada apagada'); closeModal(); render(currentTab); };
    $('#tp-sx', m).onclick = () => edit ? openTp() : closeModal();
  });
  draw();
}

/* =====================================================================
 *  Bloque 1 · Potencial natural y brazo (Casey Butt; FFMI de Kouri 1995)
 * ===================================================================== */
/** Masa magra máxima (kg) a cierto % de grasa. Estatura, muñeca y tobillo en cm. */
function potLbm(h, wr, an, bf) { const H = h / 2.54, W = wr / 2.54, A = an / 2.54; return Math.pow(H, 1.5) * (Math.sqrt(W) / 22.667 + Math.sqrt(A) / 17.0104) * (bf / 224 + 1) * 0.45359237; }
/** Brazo flexionado estimado (cm) a ~8–10 % de grasa: rango orientativo. */
function potArm(h, wr) { const v = (1.1709 * wr / 2.54 + 0.135 * h / 2.54) * 2.54; return { lo: v * 0.92, hi: v }; }
function potFfmi(lbm, h) { const m = h / 100; return lbm / (m * m) + 6.1 * (1.8 - m); }
function potArmNow() { const m = (DB.measures || []).filter(x => x.arm).sort((a, b) => a.date < b.date ? -1 : 1); return m.length ? { cm: m[m.length - 1].arm, date: m[m.length - 1].date, first: m[0].arm } : null; }
/** ¿Tu semana trae una extensión de tríceps por encima de la cabeza? */
const POT_OH = /sobre la cabeza|inclinado en polea/i;
function potTricepsCheck() {
  const ws = DB.workouts.filter(w => (DB.plan || []).includes(w.id)), tri = [];
  ws.forEach(w => w.ex.forEach((e, i) => { if (exInfo(e[0]).g === 'triceps') tri.push({ w, i, n: e[0] }); }));
  if (!tri.length) return { none: true };
  if (tri.some(x => POT_OH.test(x.n))) return { ok: true };
  const swap = tri.find(x => exInfo(x.n).t === 'a') || tri[0];
  const alt = ['Extensión de tríceps sobre la cabeza en polea', 'Extensión de tríceps inclinado en polea'].find(n => EX[n] && (typeof okForMe !== 'function' || okForMe(n)));
  return { ok: false, swap, alt };
}
function openPotential(back) {
  const p = DB.profile, h = Number(p.height) || 0, wr = Number(p.wrist) || 0, an = Number(p.ankle) || 0, f = typeof fem === 'function' && fem();
  const bf = tpBf(), kg = currentWeight(), arm = potArmNow(), ok = h > 120 && wr > 10 && an > 14;
  let res = '';
  if (ok) {
    const l10 = potLbm(h, wr, an, 10), A = potArm(h, wr), ffMax = potFfmi(l10, h);
    const ffNow = kg && bf != null ? potFfmi(kg * (1 - bf / 100), h) : null, armPct = arm ? Math.min(100, arm.cm / A.hi * 100) : 0;
    res = `<div class="pot-res">
      <div><b>${fmt(l10, 1)} kg</b><small>masa magra máxima</small></div>
      <div><b>${fmt(l10 / 0.9, 1)} kg</b><small>tu peso a 10 % de grasa</small></div>
      <div><b>${fmt(l10 / 0.85, 1)} kg</b><small>a 15 % de grasa</small></div>
      <div><b>${fmt(ffMax, 1)}</b><small>FFMI máximo${ffNow ? ` · hoy ${fmt(ffNow, 1)}` : ''}</small></div></div>
      <div class="ds-h">Tu brazo</div>
      <div class="pot-arm"><span class="pot-bar"><i style="--w:${armPct}%"></i><em style="--l:${A.lo / A.hi * 100}%"></em></span>
        <small>${arm ? `Hoy ${fmt(arm.cm, 1)} cm${arm.first && arm.first !== arm.cm ? ` (empezaste en ${fmt(arm.first, 1)})` : ''}` : 'Registra tu brazo flexionado en Medidas'} · techo natural estimado ${fmt(A.lo, 1)}–${fmt(A.hi, 1)} cm a 8–10 % de grasa</small></div>
      <div class="pot-50 ${A.hi >= 50 ? 'ok' : ''}">${ico(A.hi >= 50 ? 'check' : 'info', 18)}<span><b>¿Y el brazo de 50 cm?</b><small>${A.hi >= 50 ? 'Tu estructura ósea da para acercarte: es una meta de años, con volumen limpio y brazos prioridad.' : `Con tu estructura, 50 cm marcado está ${fmt(50 - A.hi, 1)} cm arriba de tu techo natural estimado. Se ve en estructuras óseas muy grandes, con más grasa (volumen), con el bombeo y la pose, o con fármacos que dañan corazón y riñón. Tu meta real y alcanzable: ${Math.round(A.lo)}–${Math.round(A.hi)} cm.`}</small></span></div>`;
  }
  const tc = potTricepsCheck(), t = tpState();
  openModal(`<div class="hx-eyebrow">BLOQUE 1</div><h3 style="margin:2px 0 4px">Tu brazo y tu potencial natural</h3>
    <p class="small muted" style="margin-top:0">Estimación con tu estatura, muñeca y tobillo (modelo de Casey Butt) y FFMI de Kouri (1995): los naturales del estudio llegaron hasta ~25. Son guías, no límites exactos.</p>
    <div class="pot-in"><label>Estatura (cm)<input id="pt-h" inputmode="decimal" value="${h || ''}"></label><label>Muñeca (cm)<input id="pt-w" inputmode="decimal" value="${wr || ''}" placeholder="${f ? '15' : '17.5'}"></label><label>Tobillo (cm)<input id="pt-a" inputmode="decimal" value="${an || ''}" placeholder="${f ? '20' : '22.5'}"></label></div>
    <p class="small muted" style="margin:4px 0 8px">Muñeca: justo arriba del hueso, del lado de la mano. Tobillo: la parte más delgada, arriba del hueso.</p>
    <button class="secondary block" id="pt-calc">Calcular</button>
    ${res}
    <div class="ds-h">Cómo llegar a tu techo de brazo</div>
    <div class="tp-rules">
      <div><b>Tríceps sobre la cabeza</b><small>El tríceps es ⅔ del brazo. Extensiones con el brazo arriba dieron 1.4 veces más crecimiento que con el brazo abajo, con 34–39 % menos peso (Maeo 2023).${tc.ok ? ' ✓ Tu semana ya trae una.' : tc.none ? ' Tu semana no trae tríceps: agrégalo.' : ''}</small>${tc.ok === false && tc.alt ? `<button class="secondary" id="pt-swap">Cambiar ${esc(tc.swap.n)} por ${esc(tc.alt)}</button>` : ''}</div>
      <div><b>Bíceps y tríceps prioridad</b><small>+3 series por semana a cada uno dentro de tu temporada.</small>${t && t.on && t.goal === 'fisico' ? `<button class="secondary" id="pt-prio">${t.prio && t.prio.includes('biceps') && t.prio.includes('triceps') ? 'Ya son prioridad ✓' : 'Hacerlos prioridad'}</button>` : ''}</div>
      <div><b>Volumen limpio</b><small>El brazo crece cuando todo el cuerpo crece: superávit chico, 10–20 series por músculo y paciencia de años.</small></div>
      <div><b>Mide igual cada vez</b><small>Brazo flexionado, en frío (antes de entrenar), en la parte más gruesa. El bombeo suma 1–2 cm que no son músculo.</small></div>
    </div>
    <button class="ghost block" id="pt-x">← ${back ? 'Volver' : 'Cerrar'}</button>`, m => {
    $('#pt-calc', m).onclick = () => { const n = id => Number(String($(id, m).value).replace(',', '.')) || 0; p.height = n('#pt-h') || p.height; p.wrist = n('#pt-w'); p.ankle = n('#pt-a'); saveData(); openPotential(back); };
    const sw = $('#pt-swap', m); if (sw) sw.onclick = () => { tc.swap.w.ex[tc.swap.i] = [tc.alt].concat(tc.swap.w.ex[tc.swap.i].slice(1)); saveData(); toast(`Listo: ${tc.alt} en ${tc.swap.w.name}`); openPotential(back); };
    const pp = $('#pt-prio', m); if (pp) pp.onclick = () => { t.prio = ['biceps', 'triceps']; saveData(); tpSync(); toast('Bíceps y tríceps son prioridad'); openPotential(back); };
    $('#pt-x', m).onclick = () => back ? back() : closeModal();
  });
}

/* =====================================================================
 *  CBum A · El método (inspirado en lo publicado sobre su preparación)
 * ===================================================================== */
function openCbMethod(back) {
  openModal(`<div class="cb"><div class="hx-eyebrow">INSPIRADO EN CHRIS BUMSTEAD</div><h3 style="margin:2px 0 4px">El método de CBum</h3>
    <p class="small muted" style="margin-top:0">Su año en 3 fases, según días que él grabó y recopilaron BarBend, Fitness Volt y otros sitios. No es su plan oficial ni hay afiliación.</p>
    <div class="tp-rules">
      <div><b>1 · Volumen</b><small>+200–300 kcal sobre su mantenimiento. Lo aprendió a la mala: en 2022 comía ~5,200 kcal y se infló; en 2023 bajó a ~3,559 y llegó mejor.</small><button class="secondary" data-cbm="volumen">Mi volumen</button></div>
      <div><b>2 · Definición</b><small>−200–300 kcal poco a poco, 0.5–1 % por semana, 6 comidas, pesos pesados siempre. Cardio: primero pasos, luego 20 min × 5 si se estanca, y solo después menos comida. Días altos en carbohidratos (~300 g).</small><button class="secondary" data-cbm="definicion">Mi definición</button></div>
      <div><b>3 · Semana pico</b><small>No existe un protocolo público exacto. Lo sensato: carga moderada de carbohidratos 1–3 días y menos volumen. Nada de cortar agua ni sodio.</small>${typeof openCydGuide === 'function' ? '<button class="secondary" data-cbm="peak">Ver guía</button>' : ''}</div>
    </div>
    <div class="ds-h">Lo que sí copias</div>
    <ul class="tp-list ok"><li>Superávit chico y paciencia</li><li>Déficit gradual, nunca de golpe</li><li>Pesos pesados también en definición</li><li>Doble progresión: primero reps, luego peso</li><li>Pasos y cardio antes de comer menos</li><li>Dormir bien y comer constante</li></ul>
    <div class="ds-h">Lo que no copias</div>
    <ul class="tp-list no"><li>Sus 5,200 kcal: él mismo las bajó</li><li>Su grasa de ~31 g en definición: está debajo del mínimo seguro de la app</li><li>Esperar su tamaño: compite con tope de peso, genética de élite y ha reconocido el uso de esteroides</li><li>Ignorar tu salud: él tiene una enfermedad renal (nefropatía IgA) que vigila con médicos</li></ul>
    <button class="ghost block" id="cbm-x">← Volver</button></div>`, m => {
    $$('[data-cbm]', m).forEach(b => b.onclick = () => {
      const k = b.dataset.cbm;
      if (k === 'peak') return openCydGuide();
      const t = tpState();
      if (!t || !t.on || t.goal !== 'fisico') { tpEnable('fisico', k); toast(`Empieza tu ${TP_PH[k].n.toLowerCase()}`); }
      else if (t.phase !== k) { tpSetPhase(k, 'Desde el método de CBum'); toast(`Empieza tu ${TP_PH[k].n.toLowerCase()}`); }
      openTp(); render(currentTab);
    });
    $('#cbm-x', m).onclick = () => back ? back() : closeModal();
  });
}

/* ---------- Ganchos ---------- */
window.addEventListener('load', () => {
  tpSync();
  const r0 = render; render = function (tab) { tpSync(); const r = r0.apply(this, arguments); setTimeout(() => { try { tpTick(); } catch (e) { console.error(e); } }, 0); return r; };
  // Al empezar: ajusta series por músculo según la meta de la semana
  const ss = startSession; startSession = function () {
    const r = ss.apply(this, arguments);
    try { const s = typeof activeSession === 'function' ? activeSession() : null; if (s && !s.tpDone) { s.tpDone = true; const P = tpPlanSession(s); if (P) { s.tpx = P.add; s.tpWhy = P.why; } saveData(); } } catch (e) { console.error(e); }
    return r;
  };
  const se = sessionExercises; sessionExercises = function (s) {
    const out = se.apply(this, arguments);
    if (!s || !s.tpx || s.short || s.adjust || tpDeloadNow()) return out;
    const nb = (s.base || []).length;
    return out.map((x, i) => i < nb && s.tpx[i] && !(s.sets && s.sets[i] != null) ? [x[0], Math.max(1, Number(x[1]) + s.tpx[i])].concat(x.slice(2)) : x);
  };
  // Aviso en la sesión: qué cambió y cómo entrenar hoy
  if (typeof renderSession === 'function') {
    const rs = renderSession; renderSession = function (s) {
      const r = rs.apply(this, arguments);
      try {
        const root = $('#view-train'), t = tpState();
        if (root && s && t && t.on && !$('.tp-sess', root)) {
          const ch = (s.tpWhy || []).filter(x => !s.adjust && !tpDeloadNow()).map(x => `${GROUPS[x.g] || x.g}: ${x.n > 0 ? '+' : ''}${x.n} serie${Math.abs(x.n) > 1 ? 's' : ''} (meta ${x.tg}, tu rutina ${x.pl})`);
          const cut = t.goal === 'fisico' && t.phase === 'definicion';
          const tip = tpDeloadNow() ? 'Descarga: mismos movimientos, menos series y 3–4 reps en reserva.' : cut ? 'Déficit: mismo peso y descanso completo. Igualar tu marca ya es ganar.' : 'Series a 1–3 reps en reserva; solo la última puede ir al fallo.';
          root.insertAdjacentHTML('afterbegin', `<div class="tp-sess">${ico('brain', 18)}<span><b>${ch.length ? 'Tu temporada ajustó esta sesión' : 'Tu temporada'}</b><small>${ch.length ? esc(ch.join(' · ')) + '. ' : ''}${esc(tip)}</small></span></div>`);
        }
      } catch (e) { console.error(e); }
      return r;
    };
  }
  // CBum: en definición no pases a pesos ligeros
  const cr = checkSetRecords; checkSetRecords = function (set) {
    const out = cr.apply(this, arguments);
    try {
      if (DB.profile.phase === 'definicion' && set && set.w > 0 && !tpDeloadNow()) {
        const s = DB.sessions.find(x => x.id === set.sid);
        if (s && !s.tpLight) {
          const ref = DB.lifts.filter(l => l.ex === set.ex && l.sid !== set.sid && l.w > 0 && l.date >= addDays(todayStr(), -28) && Math.abs(l.r - set.r) <= 4).reduce((a, l) => l.w > (a ? a.w : 0) ? l : a, null);
          if (ref && set.w < ref.w * 0.88) { s.tpLight = true; saveData(); toast(`En definición sostén tus cargas: ${set.ex} lo moviste con ${wFmt(ref.w, unitFor(set.ex))}. Baja reps antes que peso.`); }
        }
      }
    } catch (e) { console.error(e); }
    return out;
  };
  // Tarjeta en Entrenar y en Progreso
  const rt = renderTrain; renderTrain = function () {
    const r = rt.apply(this, arguments);
    try {
      const v = $('#view-train'), pl = typeof planState === 'function' ? planState() : null;
      if (v && !(DB.active && activeSession()) && !$('.tp-card', v) && pl && ['gym', 'cali', 'hyrox', 'run'].includes(pl.disc)) {
        const a = $('.dlw-card', v) || $('.pn-head', v) || $('#qs-go', v);
        if (a) a.insertAdjacentHTML('afterend', tpCard(true)); else v.insertAdjacentHTML('afterbegin', tpCard(true));
        tpBindCards(v);
      }
    } catch (e) { console.error(e); }
    return r;
  };
  const rp = renderProgress; renderProgress = function () {
    const r = rp.apply(this, arguments);
    try { const v = $('#view-progress'); if (v && !$('.tp-card', v)) { const l = $('.ps-list', v); if (l) l.insertAdjacentHTML('beforebegin', tpCard()); else v.insertAdjacentHTML('afterbegin', tpCard()); tpBindCards(v); } } catch (e) { console.error(e); }
    return r;
  };
  if (typeof openAthletes === 'function') {
    const oa = openAthletes; openAthletes = function () {
      const r = oa.apply(this, arguments);
      const box = $('#or-ath-box'); if (box && !$('#cbm-open', box)) { box.insertAdjacentHTML('afterbegin', `<button class="kit-item" id="cbm-open">${ico('trophy', 22)}<span class="grow"><b>El método de CBum</b><small>Volumen, definición y semana pico · lo que sí y no copiar</small></span>${ico('chevron-right', 16)}</button>`); $('#cbm-open', box).onclick = () => openCbMethod(openAthletes); }
      return r;
    };
  }
  if (typeof APR_ITEMS !== 'undefined' && !APR_ITEMS.some(x => x[0] === 'pot')) {
    APR_ITEMS.splice(1, 0, ['pot', 'ruler', 'Tu potencial natural', 'Brazo, masa magra máxima y FFMI']);
    const oa = openAprende; openAprende = function () { const r = oa.apply(this, arguments); const x = document.querySelector('[data-apr="pot"]'); if (x) x.onclick = () => { closeModal(true); openPotential(); }; return r; };
  }
});
