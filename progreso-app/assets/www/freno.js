'use strict';
/* =====================================================================
 *  52.0 · ¿Por qué me estanqué?
 *  Cuando un ejercicio lleva 3 semanas sin superar tu marca (stallInfo, coach.js), revisa en orden
 *  lo que más frena: sueño y estrés → comida → mismo ejercicio → series y esfuerzo → proteína y
 *  alcohol. Dice la causa más probable, el dato que la respalda y UN cambio que se prueba 3 semanas;
 *  luego revisa si funcionó. Una causa medida pesa más que una supuesta; si falta el dato, lo dice.
 *  Todo se guarda en DB.profile.fr = { cur, hist, keep, news, snz } y en DB.days[d].alc (alcohol).
 * ===================================================================== */
const FR_DAYS = 21;
const frSt = () => DB.profile.fr = DB.profile.fr || { cur: null, hist: [], keep: [] };
const frCur = () => (DB.profile.fr && DB.profile.fr.cur) || null;
const frN = v => fmt(v, v % 1 ? 1 : 0);
const frRange = (from, to) => { const o = []; for (let d = from; d <= to; d = addDays(d, 1)) o.push(d); return o; };

/* ---------- Lectura de tus datos ---------- */
const frSleep = (a, b) => frRange(a, b).map(d => { const x = DB.days[d]; return x && ((x.rec && x.rec.sleepH) || x.sleep); }).filter(Boolean);
const frRec = (k, a, b) => frRange(a, b).map(d => DB.days[d] && DB.days[d].rec && DB.days[d].rec[k]).filter(v => v != null);
/** Proteína de los días con registro razonablemente completo (≥ 60 % de tu meta de calorías). */
const frProt = (a, b) => { const kc = targets().kcal * 0.6; return frRange(a, b).map(d => DB.days[d] ? dayTotals(d) : null).filter(x => x && x.kcal >= kc).map(x => x.p); };
const FR_ALC = /\b(cervezas?|chelas?|micheladas?|vino (tinto|blanco|rosado)|copa de vino|tequila|mezcal|whisk(e?)y|ron|vodka|ginebra|brandy|cubas?|margarita|sidra)\b/i;
function frDrank(d) {
  const x = DB.days[d]; if (!x) return false;
  return x.alc != null ? !!x.alc : (x.meals || []).some(m => FR_ALC.test(m.name || '') && !/sin alcohol|0\.0|al (vino|tequila|ron)/i.test(m.name || ''));
}
const frAlc = (a, b) => frRange(a, b).filter(frDrank).length;
/** Series efectivas por semana del músculo (RIR 3 o menos), como el mapa muscular. */
const frSets = (g, a, b) => DB.lifts.filter(l => l.date >= a && l.date <= b && (l.rir == null || l.rir <= 3) && exInfo(l.ex).g === g).length / ((daysBetween(a, b) + 1) / 7);
const frRirs = (ex, a, b) => DB.lifts.filter(l => l.ex === ex && l.date >= a && l.date <= b && l.rir != null).map(l => Number(l.rir));
/** Meta de series: 12 en músculos grandes y 10 en chicos (ya reciben trabajo indirecto); menos si empiezas, defines o preparas una carrera. */
function frGoal(g) {
  let v = (TP_ORIG[g] || 12) >= 16 ? 12 : 10;
  if (isCutting()) v -= 2;
  if (tpOn() && !tpFisico()) v = Math.min(v, 8);
  return Math.max(6, v - (tpLevel() === 'principiante' ? 2 : 0));
}
/** Semanas seguidas haciendo el ejercicio (sin huecos de más de 4 semanas). */
function frStreak(ex) {
  const ds = Array.from(new Set(DB.lifts.filter(l => l.ex === ex).map(l => l.date))).sort(); let i = ds.length - 1;
  while (i > 0 && daysBetween(ds[i - 1], ds[i]) <= 28) i--;
  return ds.length ? Math.floor(daysBetween(ds[i], todayStr()) / 7) : 0;
}
/** Una variante del mismo movimiento y músculo que puedas hacer y que no esté ya en tu semana. */
function frVariant(ex) {
  const X = exInfo(ex), mine = new Set(DB.lifts.filter(l => l.date >= addDays(todayStr(), -20)).map(l => l.ex));
  try { (getRoutine(DB.profile.routine).days || []).forEach(d => (d.ex || []).forEach(e => mine.add(e[0]))); } catch (e) {}
  const tried = new Set((frSt().hist || []).filter(h => h.to).map(h => h.to));
  const done = new Set(DB.lifts.map(l => l.ex)), fam = n => done.has(n) ? 2 : 0, lv = n => typeof EX_META === 'object' && EX_META[n] && EX_META[n].level === 'Avanzado' && tpLevel() !== 'avanzado' ? -4 : 0;
  const c = smartSubs(ex).filter(n => exInfo(n).g === X.g && !mine.has(n) && !tried.has(n)).map(n => ({ n, sc: (exInfo(n).p === X.p ? 4 : 0) + (exInfo(n).t === X.t ? 2 : 0) + (exInfo(n).e !== X.e ? 1 : 0) + (EX_PHOTO[n] ? 1 : 0) + fam(n) + lv(n) }));
  return c.length ? c.sort((a, b) => b.sc - a.sc)[0].n : null;
}

/* ---------- Diagnóstico ---------- */
/** → { ex, info, checks: [{ k, n, st: 'bad'|'mid'|'ok'|'none'|'tried', d, fix }], top, sure } */
/** Se recuerda durante el mismo dibujo de pantalla: Hoy y Entrenar lo piden varias veces por ejercicio. */
function frDiag(ex) { const m = stallMemo().m, k = '\u0000d|' + ex; return m[k] || (m[k] = frCalc(ex, m['\u0000s'] || (m['\u0000s'] = dlwSignals()))); }
function frCalc(ex, all) {
  const t = todayStr(), a = addDays(t, -20), g = exInfo(ex).g, G = (GROUPS[g] || g).toLowerCase(), C = [], cut = isCutting(), kg = currentWeight() || 75;
  const put = (k, n, st, d, fix) => C.push({ k, n, st, d, fix: fix || null });
  // 1 · Descanso
  const S = frSleep(a, t), sl = avgOfArr(S), R = frRec('stress', a, t), sr = avgOfArr(R), sig = all.filter(s => DLW_TIRED.includes(s.k)), le = dlwLastEnd();
  const fSleep = { act: 'sleep', p: 'dormir 7 horas o más', t: 'Duerme 7 horas o más', d: 'Es lo primero, antes de agregar series. Mientras lo pruebas, FIERRO no te sube el volumen.' };
  if (S.length >= 4 && sl < 6.5) put('rest', 'Sueño y estrés', 'bad', `Duermes ${frN(sl)} h en promedio (${S.length} noches anotadas).`, fSleep);
  else if (R.length >= 4 && sr >= 3.5) put('rest', 'Sueño y estrés', 'bad', `Tu estrés promedia ${frN(sr)} de 5 en ${R.length} chequeos.`, { act: 'stress', p: 'no agregar carga', t: 'No agregues carga por ahora', d: 'Mantén tus series y no sumes entrenos extra mientras baja el estrés. Una caminata tranquila de 10 minutos al día ayuda.' });
  else if (sig.length >= 2 && !dlwActive() && !(le && daysBetween(le, t) < 21)) put('rest', 'Cansancio acumulado', 'bad', sig.map(s => s.t).join('. ') + '.', { act: 'dlw', p: 'una semana de descarga', t: 'Haz una semana de descarga', d: 'La mitad de las series durante 7 días para quitar el cansancio. Después vuelves a tu plan normal.' });
  else if (S.length >= 4 && sl < 6.95) put('rest', 'Sueño y estrés', 'mid', `Duermes ${frN(sl)} h en promedio, un poco por debajo de 7.`, fSleep);
  else if (S.length >= 4) put('rest', 'Sueño y estrés', 'ok', `Duermes ${frN(sl)} h en promedio${R.length >= 4 ? ' y tu estrés está en rango' : ''}.`);
  else put('rest', 'Sueño y estrés', 'none', 'Me faltan noches anotadas. Haz el chequeo antes de entrenar.');
  // 2 · Energía
  const T = tpTrend(21), p = T && T.span >= 13 ? T.pctWeek : null, ph = nOn() ? nPhase() : null, wk = ph && cut ? Math.floor(daysBetween(ph.start, t) / 7) : 0;
  const up = d => ({ act: 'kcal', p: 'comer 150 kcal más al día', t: 'Come 150 kcal más al día', d });
  if (p == null) put('food', 'Comida y peso', 'none', 'Me faltan pesos. Pésate 3 o 4 veces por semana durante 2 semanas.');
  else if (p < -0.7) put('food', 'Comida y peso', 'bad', `Bajas ${fmt(-p, 1)} % de tu peso por semana: rápido para conservar fuerza.`, up('Mejor si son carbohidratos cerca de tu entreno. La idea es bajar cerca de 0.5 % por semana.'));
  else if (!cut && p < -0.25) put('food', 'Comida y peso', 'bad', `Bajas ${fmt(-p, 1)} % por semana aunque no estás en definición.`, up('Sin energía suficiente cuesta construir. Mejor si son carbohidratos cerca de tu entreno.'));
  else if (cut && wk >= 12 && !(DB.nutri.dietBreak && DB.nutri.dietBreak.end > t)) put('food', 'Comida y peso', 'mid', `Llevas ${wk} semanas seguidas en definición.`, { act: 'break', p: 'una pausa de 2 semanas en mantenimiento', t: 'Pausa de 2 semanas en mantenimiento', d: 'Comes lo que gastas, entrenas igual y después regresas solo a tu déficit.' });
  else if (DB.profile.phase === 'volumen' && p < 0.1) put('food', 'Comida y peso', 'mid', 'Estás en volumen y tu peso no sube.', up('Sin un pequeño extra falta material para construir.'));
  else put('food', 'Comida y peso', 'ok', cut ? `Bajas ${fmt(Math.max(0, -p), 1)} % por semana: buen ritmo.` : 'Tu peso va como debe para tu objetivo.');
  // 3 · Mismo estímulo
  const wks = frStreak(ex), to = frVariant(ex), fVar = to && { act: 'var', to, p: `cambiar a ${to}`, t: `Cambia a ${to}`, d: 'Mismo músculo y mismo movimiento, otro ángulo. Solo por 3 semanas: tu rutina no se borra.' };
  if (wks >= 8 && fVar) put('same', 'Mismo ejercicio', 'mid', `Llevas ${wks} semanas seguidas con este ejercicio.`, fVar);
  else put('same', 'Mismo ejercicio', 'ok', wks ? `Llevas ${wks} ${wks === 1 ? 'semana' : 'semanas'} con él: todavía no es demasiado.` : 'Lo haces desde hace poco.');
  // 4 · Series y esfuerzo
  const N = frSets(g, a, t), goal = frGoal(g), q = frRirs(ex, a, t), rr = avgOfArr(q), nS = `${Math.round(N)} series por semana de ${G}`;
  if (q.length >= 4 && rr >= 3) put('work', 'Series y esfuerzo', 'bad', `Terminas tus series con ${frN(rr)} reps de sobra en promedio.`, { act: 'rir', p: 'acercarte más al fallo', t: 'Acércate más al fallo', d: 'Termina cada serie cuando sientas que solo te quedan 1 o 2 repeticiones.' });
  else if (N < goal * 0.85) put('work', 'Series y esfuerzo', 'bad', `Haces ${nS}; la meta para ti es ${goal} o más.`, { act: 'more', n: 1, g, p: `una serie más en ${G}`, t: `Suma 1 serie a tus ejercicios de ${G}`, d: 'La agrego sola al empezar cada entreno (en 2 ejercicios como máximo).' });
  else if (N > 22) put('work', 'Series y esfuerzo', S.length >= 4 && sl < 7 || sig.length ? 'bad' : 'mid', `Haces ${nS}: arriba de 20 el cansancio suele pesar más que lo que ganas.`, { act: 'less', n: -1, g, p: `una serie menos en ${G}`, t: `Quita 1 serie a tus ejercicios de ${G}`, d: 'La quito sola al empezar cada entreno. Menos series, pero de más calidad.' });
  else if (q.length >= 6 && rr <= 0.4) put('work', 'Series y esfuerzo', 'mid', 'Llevas casi todas tus series al fallo, y eso cansa mucho.', { act: 'rir', p: 'dejar 1 o 2 reps en reserva', t: 'Deja 1 o 2 reps en reserva', d: 'Guarda el fallo para la última serie. Creces casi igual y te recuperas mejor.' });
  else put('work', 'Series y esfuerzo', 'ok', `Haces ${nS}${q.length >= 4 ? ` y terminas con ${frN(rr)} reps en reserva` : ''}.`);
  // 5 · Proteína y alcohol
  const P = frProt(addDays(t, -14), addDays(t, -1)), pp = P.length >= 5 ? avgOfArr(P) / kg : null, al = frAlc(a, t), min = Math.round(kg * 1.6);
  if (pp != null && pp < 1.55) put('prot', 'Proteína y alcohol', 'bad', `Comes ${fmt(pp, 1)} g de proteína por kg al día; conviene llegar a 1.6 o más.`, { act: 'prot', p: `llegar a ${min} g de proteína al día`, t: `Llega a ${min} g de proteína al día`, d: `Te faltan unos ${Math.max(5, Math.round((min - pp * kg) / 5) * 5)} g. Una lata de atún o una porción de proteína en polvo dan cerca de 25 g.` });
  else if (al >= 4) put('prot', 'Proteína y alcohol', 'bad', `Tomaste alcohol ${al} días de los últimos 21.`, { act: 'alc', p: 'alejar el alcohol de tus entrenos', t: 'Aleja el alcohol de tus entrenos', d: 'Evítalo el día que entrenas y la noche anterior: después de entrenar baja la construcción de músculo.' });
  else if (pp != null) put('prot', 'Proteína y alcohol', 'ok', `Comes ${fmt(pp, 1)} g de proteína por kg al día.`);
  else put('prot', 'Proteína y alcohol', 'none', 'Me faltan días de comida completos: con 5 en dos semanas te digo.');
  // Lo que ya probaste y no cambió nada no se vuelve a proponer en 8 semanas
  const no = (frSt().hist || []).filter(h => h.res === 'no' && h.end >= addDays(t, -56) && (h.ex === ex || !['var', 'rir', 'more', 'less'].includes(h.act)));
  C.forEach(c => { if (c.fix && no.some(h => h.act === c.fix.act && (h.act !== 'var' || h.to === c.fix.to))) { c.st = 'tried'; c.d += ' Ya lo probaste y tu marca no cambió.'; c.fix = null; } });
  let top = C.find(c => c.st === 'bad' && c.fix), sure = 2;
  if (!top) { top = C.find(c => c.st === 'mid' && c.fix); sure = 1; }
  if (!top) { sure = 0; const c = C.find(x => x.k === 'same'); top = !cut && fVar && c.st !== 'tried' ? Object.assign({}, c, { fix: fVar }) : null; }
  const en = frRec('energy', a, t), tired = en.length >= 5 && avgOfArr(en) <= 2.4 && !(S.length >= 4 && sl < 6.5);
  return { ex, info: stallInfo(ex), checks: C, top, sure, cut, tired };
}
const FR_SURE = ['No veo una causa clara', 'Podría ser', 'Lo más probable'];
/** Una línea para el coach, el plan de hoy y la lista. */
function frShort(ex) {
  const c = frCur(); if (c && (c.ex === ex || c.to === ex)) return `Estás probando un cambio: ${c.p}.`;
  const D = frDiag(ex); if (!D.top) return D.cut ? 'Estás en definición: sostener tu marca ya es ganar.' : 'Llevas 3 semanas en la misma marca y no veo una causa clara.';
  return D.sure ? `${FR_SURE[D.sure]}: ${D.top.d.charAt(0).toLowerCase() + D.top.d.slice(1)}` : 'Llevas 3 semanas en la misma marca. Lo siguiente sería probar una variante.';
}

/* ---------- Probar un cambio ---------- */
const FR_KEEP = ['var', 'more', 'less'];   // si funcionan, se quedan activos
function frBase(ex) { const h = exHistory(ex).filter(x => x.date >= addDays(todayStr(), -83)); if (!h.length) return 0; const bw = h.every(d => d.sets.every(l => !l.w)); return Math.max(...h.map(d => bw ? Math.max(...d.sets.map(l => l.r)) : d.best)); }
/** El número que dice si el cambio de verdad se hizo. */
function frVal(c, a, b) {
  const r = c.act === 'sleep' ? frSleep(a, b) : c.act === 'prot' ? frProt(a, b) : c.act === 'rir' ? frRirs(c.ex, a, b) : null;
  return r ? (r.length >= 3 ? avgOfArr(r) : null) : c.act === 'alc' ? frAlc(a, b) : null;
}
function frStart(ex, fix, back) {
  const t = todayStr(), snap = JSON.stringify([DB.profile, DB.nutri || null]), st = frSt();
  if (st.cur) frEnd('stop', true);
  const c = st.cur = { id: uid(), ex, act: fix.act, p: fix.p, t: fix.t, to: fix.to || null, g: fix.g || null, n: fix.n || 0, start: t, at: Date.now(), end: addDays(t, FR_DAYS), base: frBase(ex) };
  c.v0 = frVal(c, addDays(t, -20), t); delete st.news;
  if (c.act === 'kcal') { if (nOn()) nApply(150, ['¿Por qué me estanqué?: ' + ex]); else { const g = targets(); Object.assign(DB.profile, { autoMacros: false, kcal: g.kcal + 150, protein: g.protein, fatG: DB.profile.fatG || null }); } }
  if (c.act === 'break') rcBreakStart(2);
  if (c.act === 'dlw') DB.profile.dlw = { start: t, end: addDays(t, 6), opt: dlwPick(dlwSignals()), why: ['freno'] };
  saveData(); closeModal(true); if (!activeSession()) render(currentTab); else if (currentTab === 'train') keepScroll(() => renderSession(activeSession()));
  snack(`En marcha hasta el ${shortDate(c.end)}. Ahí reviso si funcionó.`, 'Deshacer', () => { const [p, n] = JSON.parse(snap); DB.profile = p; if (n) DB.nutri = n; else delete DB.nutri; saveData(); tpSync(); render(currentTab); });
}
function frEnd(res, quiet) {
  const st = frSt(), c = st.cur; if (!c) return null;
  if (res === 'stop') {   // lo que se aplicó solo, se quita solo
    if (c.act === 'kcal') { if (nOn()) nApply(-150, ['Dejaste la prueba de ' + c.ex]); else DB.profile.kcal = Math.max(1200, (DB.profile.kcal || 0) - 150); }
    if (c.act === 'dlw' && dlwActive()) dlwFinish(false);
    if (c.act === 'break') rcBreakEnd(false);
  }
  const h = { ex: c.ex, act: c.act, p: c.p, t: c.t, to: c.to, start: c.start, end: todayStr(), res, v0: c.v0, v1: frVal(c, c.start, todayStr()), pct: c.pct == null ? null : c.pct };
  st.hist = (st.hist || []).concat(h).slice(-30); st.cur = null;
  if (res === 'ok' && FR_KEEP.includes(c.act)) st.keep = (st.keep || []).filter(k => !(k.act === c.act && (k.ex === c.ex || (k.g && k.g === c.g)))).concat({ act: c.act, ex: c.ex, to: c.to, g: c.g, n: c.n });
  if (!quiet) st.news = h;
  saveData(); return h;
}
/** Tu marca desde que empezaste el cambio, comparada con la de antes. En una variante, contra tu primer día con ella. */
function frGain(c) {
  const name = c.to || c.ex, L = DB.lifts.filter(l => l.ex === name && l.date >= c.start && (l.t || 0) >= c.at && l.r > 0 && !l.odd), bw = L.every(l => !l.w), by = {};
  L.forEach(l => { const v = bw ? l.r : e1rm(l.w, l.r); by[l.date] = Math.max(by[l.date] || 0, v); });
  const ds = Object.keys(by).sort(), rest = c.to ? ds.slice(1) : ds, base = c.to ? by[ds[0]] : c.base;
  if (!rest.length || !base) return { n: ds.length, pct: null };
  return { n: ds.length, pct: (Math.max(...rest.map(d => by[d])) / base - 1) * 100 };
}
/** ¿Se hizo el cambio? Si no, el resultado no dice nada de la causa. */
function frDone(c) {
  const v = frVal(c, c.start, todayStr());
  if (c.act === 'sleep') return v != null && v >= 6.8;
  if (c.act === 'prot') return v != null && v >= (currentWeight() || 75) * 1.5;
  if (c.act === 'rir') return v != null && v >= 0.5 && v <= 2.6;
  if (c.act === 'alc') return v <= 2;
  return true;
}
function frTick() {
  const c = frCur(); if (!c) return;
  const days = daysBetween(c.start, todayStr()), G = frGain(c); c.pct = G.pct;
  if (days < 7) return;
  let res = null;
  if (G.pct != null && G.pct > (c.to ? 1 : 0.5) && (!c.to || G.n >= 3) && c.act !== 'dlw' || (c.act === 'dlw' && days >= 10 && G.pct > 0.5)) res = 'ok';
  else if (days >= FR_DAYS) res = G.n < 2 ? (days >= 35 ? 'nodata' : null) : frDone(c) ? 'no' : 'skip';
  if (res) { const h = frEnd(res); toast(res === 'ok' ? `Funcionó: volviste a subir en ${h.to || h.ex}` : `Ya hay resultado de tu prueba en ${h.ex}`); }
}
/** Texto del resultado: qué se probó, qué pasó y qué sigue. */
function frNewsText(h) {
  const num = v => v == null ? '' : h.act === 'sleep' ? `${frN(v)} h` : h.act === 'prot' ? `${Math.round(v)} g` : h.act === 'rir' ? `${frN(v)} reps en reserva` : `${v} días con alcohol`;
  if (h.res === 'ok') return ['Funcionó', `Probaste ${h.p}. Tu marca subió ${fmt(h.pct, 1)} %. ${h.to ? `Sigues con ${h.to}; puedes regresar cuando quieras.` : FR_KEEP.includes(h.act) ? 'Lo dejo activo.' : 'Sigue así.'}`];
  if (h.res === 'skip') return ['Todavía no se sabe', `La idea era ${h.p}. ${h.v1 != null ? `Quedaste en ${num(h.v1)}${h.v0 != null ? ` (antes ${num(h.v0)})` : ''}` : 'No hay suficientes registros'}, así que no puedo decir si era eso.`];
  if (h.res === 'nodata') return ['Faltaron entrenos', `Casi no registraste ${h.to || h.ex} en estas semanas, así que no puedo comparar.`];
  return ['No era eso', `Probaste ${h.p}, y tu marca sigue igual. Pasamos a la siguiente causa.`];
}

/* ---------- Pantallas ---------- */
const FR_ICO = { bad: 'triangle-alert', mid: 'info', ok: 'check', none: 'minus', tried: 'rotate-ccw' };
const frRow = c => `<div class="fr-r ${c.st}">${ico(FR_ICO[c.st], 17)}<span><b>${esc(c.n)}</b><small>${esc(c.d)}</small></span></div>`;
const frRows = exs => `<div class="kit-list">${exs.map(ex => { const c = frCur(), on = c && c.ex === ex; return `<button class="kit-item" data-frx="${esc(ex)}">${ico(on ? 'timer' : 'trending-up', 20)}<span class="grow"><b>${esc(ex)}</b><small>${esc(frShort(ex))}</small></span>${ico('chevron-right', 16)}</button>`; }).join('')}</div>`;
function frBind(root, back) { $$('[data-frx]', root || document).forEach(b => b.onclick = e => { e.stopPropagation(); openFreno(b.dataset.frx, back); }); }
const frStalledList = () => trainedExercises().filter(stalled);

function openFreno(ex, back) {
  frTick();
  const D = frDiag(ex), I = D.info, c = frCur(), u = unitFor(ex), mine = c && (c.ex === ex || c.to === ex), h = frSt().news, my = h && (h.ex === ex || h.to === ex) ? h : null;
  const day = c ? Math.min(FR_DAYS, daysBetween(c.start, todayStr()) + 1) : 0, set = l => l.w ? `${wFmt(l.w, u)} × ${l.r}` : `${l.r} reps`;
  const head = I ? `Tu mejor marca es ${set(I.best)}, del ${shortDate(I.date)}. En las últimas 3 semanas lo entrenaste ${I.days} días sin superarla.` : mine || my ? '' : 'Aquí vas subiendo o todavía faltan datos: necesito unas 4 semanas de registros. Esto es lo que veo hoy.';
  const box = mine ? `<div class="tp-prop">${ico('timer', 20)}<span><b>Estás probando: ${esc(c.p)}</b><small>Día ${day} de ${FR_DAYS}. El ${esc(shortDate(c.end))} reviso si tu marca subió.</small><button class="secondary block" id="fr-stop">Dejar de probar</button></span></div>`
    : !I && !my ? ''
      : D.top ? `<div class="tp-prop">${ico('target', 20)}<span><em class="fr-k">${FR_SURE[D.sure]}</em>${D.sure ? `<b>${esc(D.top.d)}</b>` : `<b>${D.checks.some(x => x.st === 'none') ? 'Con más datos podría decirte más' : 'Descansas, comes y entrenas bien'}</b>`}<small><b>${esc(D.top.fix.t)}.</b> ${esc(D.top.fix.d)}</small>
        ${c ? `<small>Ya estás probando un cambio en ${esc(c.ex)}. Uno a la vez: así sabemos cuál funcionó.</small>` : ''}
        <button class="block" id="fr-go">${c ? 'Cambiar a esta prueba' : 'Probar 3 semanas'}</button></span></div>`
        : `<div class="tp-prop">${ico('shield', 20)}<span><b>${D.cut ? 'Vas bien: estás en definición' : 'No veo una causa clara'}</b><small>${D.cut ? 'Mientras bajas de peso, sostener tu marca ya es ganar. No cambies nada.' : 'Con los datos que tienes, nada resalta. Sigue registrando y lo vuelvo a revisar.'}</small></span></div>`;
  const alts = !mine && I ? D.checks.filter(x => x.fix && (!D.top || x.k !== D.top.k) && x.st !== 'ok') : [];
  openModal(`<div class="fr"><div class="hx-eyebrow">¿POR QUÉ ME ESTANQUÉ?</div><h3 style="margin:2px 44px 4px 0">${esc(ex)}</h3>
    ${my ? (([a, b]) => `<div class="fr-news ${my.res}">${ico(my.res === 'ok' ? 'check' : 'info', 18)}<span><b>${a}</b><small>${esc(b)}</small></span></div>`)(frNewsText(my)) : ''}
    ${head ? `<p class="small muted" style="margin:0 0 10px">${esc(head)}</p>` : ''}${box}
    <div class="ds-h">Lo que revisé</div><div class="fr-l">${D.checks.map(frRow).join('')}</div>
    ${D.tired ? '<p class="small">También marcas poca energía seguido. Si no se quita en unas semanas aunque duermas y comas bien, un análisis de sangre puede descartar que te falte algo. No tomes suplementos por adivinar.</p>' : ''}
    ${alts.length ? `<details class="fr-alt"><summary>Prefiero probar otra cosa</summary><div class="kit-list">${alts.map(x => `<button class="kit-item" data-fralt="${x.k}"><span class="grow"><b>${esc(x.fix.t)}</b><small>${esc(x.fix.d)}</small></span></button>`).join('')}</div></details>` : ''}
    <button class="ghost block" id="fr-alc">Marcar días con alcohol</button>
    <p class="small muted">Es una pista con tus datos, no un diagnóstico médico.</p>
    <button class="ghost block" id="fr-x">← Volver</button></div>`, m => {
    m.scrollTop = 0;
    if (my) { delete frSt().news; saveData(); }
    const go = $('#fr-go', m); if (go) go.onclick = () => frStart(ex, D.top.fix);
    const sp = $('#fr-stop', m); if (sp) sp.onclick = () => { frEnd('stop', true); openFreno(ex, back); toast('Listo: ya no lo estás probando'); };
    $$('[data-fralt]', m).forEach(b => b.onclick = () => frStart(ex, D.checks.find(x => x.k === b.dataset.fralt).fix));
    $('#fr-alc', m).onclick = () => openAlc(() => openFreno(ex, back));
    $('#fr-x', m).onclick = () => back ? back() : closeModal();
  });
}
/** Lista de ejercicios estancados, la prueba en curso y lo que ya se quedó activo. */
function openFrList(back) {
  frTick();
  const xs = frStalledList(), c = frCur(), K = frSt().keep || [], again = () => openFrList(back), one = c && !xs.includes(c.ex) ? [c.ex].concat(xs) : xs, h = frSt().news;
  const kt = k => k.act === 'var' ? `${k.to} en lugar de ${k.ex}` : `${k.n > 0 ? 'Una serie más' : 'Una serie menos'} en ${(GROUPS[k.g] || k.g).toLowerCase()}`;
  openModal(`<div class="fr"><h3 style="margin:0 44px 4px 0">¿Por qué me estanqué?</h3>
    <p class="small muted" style="margin:0 0 10px">${one.length ? 'Ejercicios con 3 semanas sin superar tu marca. Toca uno para ver qué lo frena.' : 'Ningún ejercicio lleva 3 semanas sin subir. Cuando pase, aquí te digo por qué.'}</p>
    ${h ? (([a, b]) => `<div class="fr-news ${h.res}">${ico(h.res === 'ok' ? 'check' : 'info', 18)}<span><b>${a} · ${esc(h.ex)}</b><small>${esc(b)}</small></span></div>`)(frNewsText(h)) : ''}
    ${one.length ? frRows(one) : ''}
    ${K.length ? `<div class="ds-h">Funcionó y sigue activo</div>${K.map((k, i) => `<div class="fr-r ok">${ico('check', 17)}<span><b>${esc(kt(k))}</b></span><button class="ghost" data-frk="${i}">Quitar</button></div>`).join('')}` : ''}
    <button class="ghost block" id="fr-learn">Por qué pasa</button>
    <button class="ghost block" id="fr-lx">← Volver</button></div>`, m => {
    m.scrollTop = 0;
    if (h) { delete frSt().news; saveData(); }
    frBind(m, again);
    $$('[data-frk]', m).forEach(b => b.onclick = () => { frSt().keep.splice(Number(b.dataset.frk), 1); saveData(); again(); });
    $('#fr-learn', m).onclick = () => openFrGuide(again);
    $('#fr-lx', m).onclick = () => { if (back) back(); else { closeModal(); render(currentTab); } };
  });
}
/** Días con alcohol: opcional, un toque por día. */
function openAlc(back) {
  const t = todayStr(), draw = () => openModal(`<h3 style="margin-right:44px">Días con alcohol</h3>
    <p class="small muted" style="margin-top:0">Opcional y solo se queda en tu teléfono. Sirve para saber si está frenando tu recuperación. Toca los días que tomaste.</p>
    <div class="fr-days">${frRange(addDays(t, -13), t).map(d => `<button data-alc="${d}" class="${frDrank(d) ? 'on' : ''}" aria-pressed="${frDrank(d)}"><small>${WEEKDAYS[weekdayIdx(d)].slice(0, 3)}</small><b>${parseDate(d).getDate()}</b></button>`).join('')}</div>
    <button class="block" id="al-x">Listo</button>`, m => {
    $$('[data-alc]', m).forEach(b => b.onclick = () => { const d = b.dataset.alc, e = day(d), v = !frDrank(d); e.alc = v; if (e.habits) delete e.habits.alcohol; saveData(); b.classList.toggle('on', v); b.setAttribute('aria-pressed', v); });
    $('#al-x', m).onclick = () => back ? back() : closeModal();
  });
  draw();
}
function openFrGuide(back) {
  const R = [
    ['Primero, ¿de verdad te estancaste?', 'Un día malo no cuenta. FIERRO lo marca cuando pasan 3 semanas entrenando sin superar tu mejor marca. En definición, sostenerla ya es ganar.'],
    ['1 · Duerme', 'De 7 a 9 horas. Una noche completa sin dormir bajó 18 % la construcción de músculo en un estudio (Lamon 2021).'],
    ['2 · Come suficiente', 'Si bajas de peso muy rápido, tu fuerza lo paga. Cerca de 0.5 % por semana se conserva mejor el músculo.'],
    ['3 · Cambia el ángulo', 'Si descansas y comes bien y llevas meses con el mismo ejercicio, una variante puede ayudar.'],
    ['4 · Ajusta series y esfuerzo', 'Alrededor de 12 a 20 series por músculo a la semana, terminando con 1 o 2 reps en reserva. Las series muy fáciles casi no cuentan.'],
    ['5 · Proteína y alcohol', 'De 1.6 a 2.2 g de proteína por kg. Tomar mucho alcohol después de entrenar bajó 24 % la construcción de músculo aun con proteína (Parr 2014).'],
    ['¿Y si paro unos días?', 'Unos días libres después de muchos meses están bien si te hacen falta. Descansan, pero no hay prueba de que hagan crecer más.'],
    ['¿Vitaminas?', 'La vitamina D, el zinc y el magnesio solo ayudan si te faltan, y eso lo dice un análisis de sangre.']
  ];
  openModal(`<div class="fr"><h3 style="margin:0 44px 4px 0">Si te estancas</h3><p class="small muted" style="margin-top:0">Qué revisar y en qué orden. Cambia una cosa a la vez.</p>
    <div class="tp-rules">${R.map(([a, b]) => `<div><b>${esc(a)}</b><small>${esc(b)}</small></div>`).join('')}</div>
    <button class="secondary block" id="fg-go" style="margin-top:10px">Ver mis ejercicios</button><button class="ghost block" id="fg-x">← Volver</button></div>`, m => {
    m.scrollTop = 0;
    $('#fg-go', m).onclick = () => openFrList(); $('#fg-x', m).onclick = () => back ? back() : closeModal();
  });
}

/* ---------- Dentro del entreno ---------- */
/** Una línea en el ejercicio: solo si está estancado o si estás probando algo ahí. */
function frLine(s, name) {
  const c = frCur(), wk = c && (c.ex === name || c.to === name);
  if (wk) return `<button class="fr-line" data-frx="${esc(c.ex)}">${ico('timer', 15)}<span>Probando: ${esc(c.p)}</span>${ico('chevron-right', 14)}</button>`;
  return stalled(name) && !dlwActive() ? `<button class="fr-line" data-frx="${esc(name)}">${ico('search', 15)}<span>¿Por qué no subo aquí?</span>${ico('chevron-right', 14)}</button>` : '';
}
/** Aplica a un entreno nuevo la prueba en curso y lo que ya funcionó. */
function frApply(s) {
  if (!s || !s.base || !s.base.length || s.routine === 'libre' || dlwActive() || s.adjust === 'modificar') return false;
  const c = frCur(), E = (frSt().keep || []).concat(c && FR_KEEP.includes(c.act) ? c : []); let hit = false;
  E.forEach(k => {
    if (k.act === 'var') {
      if (s.base.some((e, i) => ((s.swaps && s.swaps[i]) || e[0]) === k.to) || !okForMe(k.to)) return;
      const i = s.base.findIndex((e, j) => ((s.swaps && s.swaps[j]) || e[0]) === k.ex); if (i < 0) return;   // también si tu gimnasio ya lo había cambiado
      s.swaps = s.swaps || {}; s.adapt = s.adapt || {}; s.swaps[i] = k.to; s.adapt[i] = `En vez de ${k.ex} (${k === c ? 'la variante que estás probando' : 'te funcionó'})`; hit = true;
    } else {
      let n = 0; s.base.forEach((e, i) => { const x = (s.swaps && s.swaps[i]) || e[0], v = Number(e[1]) || 0; if (n < 2 && exInfo(x).g === k.g && (k.n > 0 ? v < 6 : v > 2)) { s.base[i] = [e[0], v + k.n].concat(e.slice(2)); n++; hit = true; } });
    }
  });
  return hit;
}

window.addEventListener('load', () => {
  const sd = saveData; saveData = function () { stallReset(); return sd.apply(this, arguments); };
  /* Entreno: la prueba se aplica al empezar; en sueño y estrés no se suben series. */
  const ss = startSession; startSession = function () { const was = DB.active, r = ss.apply(this, arguments), s = activeSession(); try { if (s && DB.active !== was && frApply(s)) saveData(); } catch (e) { console.error(e); } return r; };
  const tps = tpPlanSession; tpPlanSession = function (s) {
    const r = tps(s), c = frCur(); if (!r || !c || !['sleep', 'stress', 'less'].includes(c.act)) return r;
    const add = {}; Object.keys(r.add).forEach(i => { if (r.add[i] < 0) add[i] = r.add[i]; }); const why = r.why.filter(w => w.n < 0);
    return why.length ? { add, why } : null;
  };
  const sg = suggestion; suggestion = function (ex) { const r = sg.apply(this, arguments), c = frCur(); if (r && c && c.act === 'rir' && c.ex === ex && !isDeload()) r.why = 'Termina cuando sientas que solo te quedan 1 o 2 repeticiones.'; return r; };
  const ec = exerciseCard; exerciseCard = function (s, e, i) {
    let h = ec.apply(this, arguments); if (SESS_UI.open !== i) return h;
    try { const l = frLine(s, e[0]); if (l) h = h.replace(/(<details class="rg-more" data-rgd="w|<div class="rg-t">)/, (_, x) => l + x); } catch (err) { console.error(err); }
    return h;
  };
  const rb = rgBind; rgBind = function (s) { const r = rb.apply(this, arguments); frBind($('#view-train')); return r; };
  const xh = exProgHtml; exProgHtml = function (name) { return (stalled(name) || (frCur() && [frCur().ex, frCur().to].includes(name)) ? frLine(null, name) : '') + xh(name); };
  const xb = exProgBind; exProgBind = function (m, name) { const r = xb.apply(this, arguments); frBind(m, () => techniqueSheet(name, null, 'prog')); return r; };
  const ra = renderAnalysis; renderAnalysis = function (el) { const r = ra.apply(this, arguments); frBind(el); return r; };
  /* Entrenar: el aviso ocupa el lugar que tenía "1 señal de cansancio"; nunca salen los dos. */
  const dc = dlwCard; dlwCard = function () {
    const h = dc.apply(this, arguments); if (/dlw-card/.test(h)) return h;
    const st = frSt(), n = st.news, xs = n || st.cur || (st.snz && st.snz > todayStr()) ? [] : frStalledList(); if (!n && !xs.length) return h;
    return `<div class="fr-soft"><button class="dlw-soft" id="fr-open">${ico(n ? 'check' : 'search', 18)}<span><b>${n ? 'Ya hay resultado de tu prueba' : '¿Por qué me estanqué?'}</b><small>${n ? esc(n.ex) : xs.length === 1 ? `${esc(xs[0])}: 3 semanas sin subir.` : `${xs.length} ejercicios llevan 3 semanas sin subir.`}</small></span>${n ? ico('chevron-right', 16) : ''}</button>${n ? '' : `<button class="fr-hide" id="fr-snz" aria-label="Ocultar 2 semanas">${ico('x', 16)}</button>`}</div>`;
  };
  const db = dlwBind; dlwBind = function (v) {
    const r = db.apply(this, arguments), o = $('#fr-open', v), z = $('#fr-snz', v);
    if (o) o.onclick = () => openFrList(); if (z) z.onclick = () => { frSt().snz = addDays(todayStr(), 14); saveData(); $('.fr-soft', v).remove(); snack('Oculto 2 semanas. Lo encuentras en cada ejercicio.', 'Deshacer', () => { delete frSt().snz; saveData(); render(currentTab); }); };
    return r;
  };
  /* Alcohol: opcional, en el chequeo y en Bebidas. */
  const oc = openCheckin; openCheckin = function () {
    const r = oc.apply(this, arguments), b = $('#ck-joint'), y = addDays(todayStr(), -1); if (!b) return r;
    b.closest('label').insertAdjacentHTML('afterend', `<label class="check"><input type="checkbox" id="ck-alc" ${frDrank(y) ? 'checked' : ''}> <span>Ayer tomé alcohol (opcional)</span></label>`);
    $('#ck-alc').onchange = e => { day(y).alc = e.target.checked; saveData(); }; return r;
  };
  const br = bebRender; bebRender = function () {
    const r = br.apply(this, arguments), x = $('#beb-x'); if (!x) return r;
    const lab = () => frDrank(todayStr()) ? '✓ Hoy tomé alcohol' : 'Hoy tomé alcohol (opcional)';
    x.insertAdjacentHTML('beforebegin', `<button class="ghost block" id="beb-alc">${lab()}</button>`);
    $('#beb-alc').onclick = e => { const d = day(todayStr()); d.alc = !frDrank(todayStr()); saveData(); e.currentTarget.textContent = lab(); }; return r;
  };
  if (typeof APR_ITEMS !== 'undefined' && !APR_ITEMS.some(x => x[0] === 'freno')) {
    APR_ITEMS.splice(1, 0, ['freno', 'search', 'Si te estancas', 'Qué revisar y en qué orden']);
    const oa = openAprende; openAprende = function () { const r = oa.apply(this, arguments), x = $('[data-apr="freno"]'); if (x) x.onclick = () => { closeModal(true); openFrGuide(openAprende); }; return r; };
  }
  try { frTick(); } catch (e) { console.error(e); }
  if (currentTab === 'train' || currentTab === 'progress') render(currentTab);
});
