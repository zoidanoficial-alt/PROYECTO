'use strict';
/* =====================================================================
 *  68.0 · MODO OLYMPIA · las cuentas (las pantallas están en arena-ui.js)
 *  Pedido del dueño: competencias que motiven, con mapa y rivales. No es un videojuego aparte: ni control ni pantallas de consola,
 *  todo con el diseño normal de FIERRO. Base: PDF "Gana tu Mr. Olympia" (30 dic 2026).
 *   1. FANTASMA: cada ejercicio es un round contra tu mejor marca de las últimas 3 veces. Con "la última vez" bastaba alternar
 *      8 y 9 reps para ganar la mitad sin mejorar; así no.
 *   2. GIRA: cada semana, un Olympia real. Calificación: sesiones 30 · fantasma 40 · series 20 · descanso y proteína 10 (opcional).
 *      Lo que no aplica no cuenta en contra: se reparte entre lo demás. Los puntos y las varas son diseño propio, no un estudio.
 *   3. DUELOS: marcas reales de los campeones ajustadas a tu peso, en 5 rounds. Barra libre y Smith van por separado.
 *   4. TÍTULOS: pocos y con historia. Las medallas siguen aparte. Un título ganado no se quita.
 *   5. LIGA: retas a tus amigos con un código. Sin servidor: solo viaja lo que tú mandas (nombre y puntos, nunca tu peso).
 *  Nunca premia bajar de peso, entrenar de más, probar máximos ni entrenar con dolor. En descarga el fantasma descansa.
 *  Se guarda en DB.profile.arena. Los nombres propios viven en AR_BRAND para cambiarlos en un solo lugar.
 * ===================================================================== */
const AR_BRAND = { m: 'Mr. Olympia', f: 'Ms. Olympia', mode: 'Modo Olympia' };
/* año | campeón | 2.º | 3.º. Mr.: Wikipedia, campeones cotejados con Fitness Volt. Ms.: Fitness Volt (sin 2.º donde las fuentes no coinciden). */
const AR_MR = `1965|Larry Scott|Harold Poole|Earl Maynard
1966|Larry Scott|Harold Poole|Chuck Sipes
1967|Sergio Oliva|Chuck Sipes|Harold Poole
1968|Sergio Oliva
1969|Sergio Oliva|Arnold Schwarzenegger
1970|Arnold Schwarzenegger|Sergio Oliva|Reg Lewis
1971|Arnold Schwarzenegger
1972|Arnold Schwarzenegger|Sergio Oliva|Serge Nubret
1973|Arnold Schwarzenegger|Franco Columbu|Serge Nubret
1974|Arnold Schwarzenegger|Franco Columbu|Lou Ferrigno y Frank Zane
1975|Arnold Schwarzenegger|Franco Columbu|Serge Nubret y Ed Corney
1976|Franco Columbu|Ken Waller|Mike Katz y Frank Zane
1977|Frank Zane|Ed Corney|Robby Robinson
1978|Frank Zane|Robby Robinson|Roy Callender
1979|Frank Zane|Mike Mentzer|Dennis Tinerino y Boyer Coe
1980|Arnold Schwarzenegger|Chris Dickerson|Frank Zane
1981|Franco Columbu|Chris Dickerson|Tom Platz
1982|Chris Dickerson|Frank Zane|Casey Viator
1983|Samir Bannout|Mohamed Makkawy|Lee Haney
1984|Lee Haney|Mohamed Makkawy|Jusup Wilkosz
1985|Lee Haney|Albert Beckles|Rich Gaspari
1986|Lee Haney|Rich Gaspari|Mike Christian
1987|Lee Haney|Rich Gaspari|Lee Labrada
1988|Lee Haney|Rich Gaspari|Berry de Mey
1989|Lee Haney|Lee Labrada|Vince Taylor
1990|Lee Haney|Lee Labrada|Shawn Ray
1991|Lee Haney|Dorian Yates|Vince Taylor
1992|Dorian Yates|Kevin Levrone|Lee Labrada
1993|Dorian Yates|Flex Wheeler|Shawn Ray
1994|Dorian Yates|Shawn Ray|Kevin Levrone
1995|Dorian Yates|Kevin Levrone|Nasser El Sonbaty
1996|Dorian Yates|Shawn Ray|Kevin Levrone
1997|Dorian Yates|Nasser El Sonbaty|Shawn Ray
1998|Ronnie Coleman|Flex Wheeler|Nasser El Sonbaty
1999|Ronnie Coleman|Flex Wheeler|Chris Cormier
2000|Ronnie Coleman|Kevin Levrone|Flex Wheeler
2001|Ronnie Coleman|Jay Cutler|Kevin Levrone
2002|Ronnie Coleman|Kevin Levrone|Chris Cormier
2003|Ronnie Coleman|Jay Cutler|Dexter Jackson
2004|Ronnie Coleman|Jay Cutler|Gustavo Badell
2005|Ronnie Coleman|Jay Cutler|Gustavo Badell
2006|Jay Cutler|Ronnie Coleman|Victor Martinez
2007|Jay Cutler|Victor Martinez|Dexter Jackson
2008|Dexter Jackson|Jay Cutler|Phil Heath
2009|Jay Cutler|Branch Warren|Dexter Jackson
2010|Jay Cutler|Phil Heath|Branch Warren
2011|Phil Heath|Jay Cutler|Kai Greene
2012|Phil Heath|Kai Greene|Shawn Rhoden
2013|Phil Heath|Kai Greene|Dennis Wolf
2014|Phil Heath|Kai Greene|Shawn Rhoden
2015|Phil Heath|Dexter Jackson|Shawn Rhoden
2016|Phil Heath|Shawn Rhoden|Dexter Jackson
2017|Phil Heath|Mamdouh Elssbiay|William Bonac
2018|Shawn Rhoden|Phil Heath|Roelly Winklaar
2019|Brandon Curry|William Bonac|Hadi Choopan
2020|Mamdouh Elssbiay|Brandon Curry|Phil Heath
2021|Mamdouh Elssbiay|Brandon Curry|Hadi Choopan
2022|Hadi Choopan|Derek Lunsford|Nick Walker
2023|Derek Lunsford|Hadi Choopan|Samson Dauda
2024|Samson Dauda|Hadi Choopan|Derek Lunsford
2025|Derek Lunsford|Hadi Choopan|Andrew Jacked
2026|Nick Walker|Samson Dauda|Derek Lunsford`;
const AR_MS = `1980|Rachel McLish|Auby Paulick
1981|Kike Elomaa|Rachel McLish
1982|Rachel McLish|Carla Dunlap
1983|Carla Dunlap|Candy Csencsits
1984|Cory Everson|Rachel McLish
1985|Cory Everson|Mary Roberts
1986|Cory Everson|Clare Furr
1987|Cory Everson|Ellen Van Maris
1988|Cory Everson|Anja Langer
1989|Cory Everson|Sandy Riddell
1990|Lenda Murray|Bev Francis
1991|Lenda Murray|Bev Francis
1992|Lenda Murray|Laura Creavalle
1993|Lenda Murray|Denise Rutkowski
1994|Lenda Murray|Laura Creavalle
1995|Lenda Murray|Kim Chizevsky
1996|Kim Chizevsky|Lenda Murray
1997|Kim Chizevsky|Lenda Murray
1998|Kim Chizevsky|Yolanda Hughes
1999|Kim Chizevsky
2000|Valentina Chepiga
2001|Juliette Bergmann|Iris Kyle
2002|Lenda Murray|Iris Kyle
2003|Lenda Murray
2004|Iris Kyle|Lenda Murray
2005|Yaxeni Oriquen|Iris Kyle
2006|Iris Kyle|Dayana Cadeau
2007|Iris Kyle|Dayana Cadeau
2008|Iris Kyle|Betty Viana
2009|Iris Kyle|Heather Armbrust
2010|Iris Kyle|Yaxeni Oriquen
2011|Iris Kyle|Yaxeni Oriquen
2012|Iris Kyle|Debi Laszewski
2013|Iris Kyle|Alina Popa
2014|Iris Kyle|Alina Popa
2020|Andrea Shaw|Margie Martin
2021|Andrea Shaw|Helle Trevino
2022|Andrea Shaw|Angela Yeo
2023|Andrea Shaw|Angela Yeo
2024|Andrea Shaw|Angela Yeo
2025|Andrea Shaw|Ashley Lynnette Jones
2026|Andrea Shaw|Ashley Lynnette Jones`;
const arParse = t => t.split('\n').map(l => { const [y, a, b, c] = l.split('|'); return { y: Number(y), p: [a, b || '', c || ''] }; });
const AR_ED = { m: arParse(AR_MR), f: arParse(AR_MS) };
const AR_ERA = { 1960: 'Los pioneros', 1970: 'La era dorada', 1980: 'La era Haney', 1990: 'Los monstruos', 2000: 'La era Coleman', 2010: 'El Regalo', 2020: 'La era moderna' };
const AR_ERA_F = { 1980: 'Las pioneras', 1990: 'La era Murray', 2000: 'La reina Kyle', 2010: 'La reina Kyle, parte 2', 2020: 'La era Shaw' };
const AR_BAR = { m: { 1960: 56, 1970: 60, 1980: 63, 1990: 66, 2000: 69, 2010: 72, 2020: 75 }, f: { 1980: 56, 1990: 61, 2000: 65, 2010: 70, 2020: 75 } };
/* Marcas reales. t = kilos si pesas 80 (misma cuenta del PDF: × (tu peso ÷ el suyo)^0.67) · r = repeticiones · v = qué tan comprobada está. */
const AR_V = { of: 'Oficial', vi: 'En video', el: 'La dice él', re: 'Reportada' };
const AR_DUEL = {
  bench: { n: 'press de banca', s: 'Press de banca', ex: { b: ['Press banca con barra'], s: ['Press banca en Smith'] }, L: [
    ['Frank Zane', 130, 1, '129.3 kg × 1', 're', 'De joven'], ['Mamdouh Elssbiay', 119, 10, '165.6 kg × 10', 'vi'], ['Arnold Schwarzenegger', 165, 1, '200 kg × 1', 'of', 'En 1968, a los 20 años'], ['Ronnie Coleman', 158, 5, '224.5 kg × 5', 'vi'],
    ['Phil Heath', 186, 1, '229.1 kg × 1', 'el'], ['Franco Columbu', 197, 1, '185 kg × 1', 'of', 'En 1968'], ['Jay Cutler', 193, 2, '249.5 kg × 2', 'el']] },
  squat: { n: 'sentadilla', s: 'Sentadilla', ex: { b: ['Sentadilla con barra'], s: ['Sentadilla en Smith'] }, L: [
    ['Arnold Schwarzenegger', 177, 1, '215 kg × 1', 'of', 'En 1968. Era su punto débil'], ['Dorian Yates', 163, 10, '210.9 kg × 10', 'el'], ['Phil Heath', 183, 8, '224.5 kg × 8', 'el'], ['Frank Zane', 178, 10, '183.7 kg × 10', 're'],
    ['Franco Columbu', 245, 1, '230 kg × 1', 'of', 'En 1968'], ['Sergio Oliva', 193, 10, '226.8 kg × 10', 're'], ['Ronnie Coleman', 256, 2, '362.9 kg × 2', 'vi', 'Con traje y vendas']] },
  dead: { n: 'peso muerto', s: 'Peso muerto', ex: { b: ['Peso muerto'], s: ['Peso muerto rumano en Smith'] }, L: [
    ['Frank Zane', 194, 1, '192.8 kg × 1', 're', 'De joven'], ['Nick Walker', 178, 6, '224.5 kg × 6', 'vi'], ['Jay Cutler', 205, 3, '265.4 kg × 3', 'el'], ['Arnold Schwarzenegger', 255, 1, '310 kg × 1', 'of', 'En 1968, récord alemán'],
    ['Ronnie Coleman', 256, 2, '362.9 kg × 2', 'vi', 'Con straps'], ['Chris Bumstead', 260, 3, '306.2 kg × 3', 'vi', 'Con straps'], ['Franco Columbu', 288, 1, '270 kg × 1', 'of', 'En 1968']] }
};
const AR_RND = [0.4, 0.55, 0.7, 0.85, 1];   // empieza en 40 %: con 60 % un principiante se quedaba en cero
const AR_MODE = { b: 'Barra libre', s: 'Smith' };

/* ---------- Estado ---------- */
const arS = () => DB.profile.arena = DB.profile.arena || {};
const arAdult = () => !(DB.profile.age > 0 && DB.profile.age < 18);
const arOn = () => gamify() && arS().off !== true;
const arFull = () => arOn() && arAdult();          // menores: solo el fantasma
const arSex = () => fem() ? 'f' : 'm';
const arEds = () => AR_ED[arSex()];
const arDec = y => Math.floor(y / 10) * 10;
const arBrand = () => AR_BRAND[arSex()];
const arEraN = y => (arSex() === 'f' ? AR_ERA_F : AR_ERA)[arDec(y)];
const arShort = n => ({ 'Arnold Schwarzenegger': 'Arnold', 'Ronnie Coleman': 'Coleman', 'Mamdouh Elssbiay': 'Big Ramy', 'Chris Bumstead': 'CBum' }[n] || n.split(' y ')[0].replace(/^El /, '').split(' ').pop());

/* ---------- 1. Fantasma ---------- */
const AR = { c: null };
const arVal = (l, bw) => bw ? l.r : e1rm(l.w || 0, l.r);
const arTop = (L, bw) => L.reduce((a, l) => arVal(l, bw) > arVal(a, bw) || (arVal(l, bw) === arVal(a, bw) && l.w > a.w) ? l : a);
/** Función pura. 1 gana el round · 0 empate · -1 lo pierde. Subir de peso como te recomienda la app nunca es perder por un pelo. */
function arDuelSet(b, g) {
  const bw = !b.w && !g.w, x = arVal(b, bw), y = arVal(g, bw);
  if (bw || Math.abs((b.w || 0) - (g.w || 0)) < 0.06) return b.r > g.r ? 1 : b.r === g.r ? 0 : -1;
  return x > y * 1.0005 ? 1 : x >= y * (b.w > g.w ? 0.97 : 0.985) ? 0 : -1;
}
/** Todos los rounds de tu historia. Descargas, dolor y volver después de 6 semanas no cuentan. */
function arRounds() {
  if (AR.c) return AR.c;
  const light = lightTest(), by = {}, out = [];
  DB.lifts.forEach(l => { if (!(l.r > 0) || light(l)) return; const e = by[l.ex] = by[l.ex] || {}, k = l.date + '|' + (l.sid || ''); (e[k] = e[k] || []).push(l); });
  Object.keys(by).forEach(ex => {
    const D = Object.keys(by[ex]).sort((a, b) => a.slice(0, 10) < b.slice(0, 10) ? -1 : a.slice(0, 10) > b.slice(0, 10) ? 1 : (by[ex][a][0].t || 0) - (by[ex][b][0].t || 0)).map(k => ({ date: k.slice(0, 10), sid: k.slice(11), L: by[ex][k] }));
    const bw = D.every(d => d.L.every(l => !l.w));
    D.forEach((d, i) => {
      const P = D.slice(Math.max(0, i - 3), i).filter(p => p.date >= addDays(d.date, -42)); if (!P.length) return;
      if (((DB.days[d.date] && DB.days[d.date].pain) || []).some(p => p.ex === ex)) return;
      const g = arTop(P.flatMap(p => p.L), bw), b = arTop(d.L, bw); out.push({ ex, date: d.date, sid: d.sid, res: arDuelSet(b, g), g, b });
    });
  });
  return AR.c = out;
}
/** El rival de hoy en un ejercicio: tu mejor serie de las últimas 3 veces. null si no hay con quién pelear. */
function arGhost(ex, sid) {
  const light = lightTest(), L = DB.lifts.filter(l => l.ex === ex && l.sid !== sid && l.r > 0 && !light(l)); if (!L.length) return null;
  const days = [...new Set(L.map(l => l.date))].sort().slice(-3).filter(d => d >= addDays(todayStr(), -42)); if (!days.length) return null;
  return arTop(L.filter(l => days.includes(l.date)), L.every(l => !l.w));
}
const arRest = s => isDeload() || !!dlwActive() || (s && s.adjust === 'modificar');
/** Marcador del entreno abierto. Un round se decide al ganarlo o al completar el ejercicio. */
function arLive(s) {
  if (!s || arRest(s)) return null; const seen = new Set(), R = [];
  sessionExercises(s).forEach((e, i) => {
    if (seen.has(e[0])) return; seen.add(e[0]); if (recentPain(e[0], 1)) return; const g = arGhost(e[0], s.id); if (!g) return;
    const L = DB.lifts.filter(l => l.sid === s.id && l.ex === e[0] && l.r > 0), odd = L.some(l => l.odd) || (typeof seOn === 'function' && SE_ODD.includes((seOn(s, i) || {}).k)); if (odd) return; const r = L.length ? arDuelSet(arTop(L, !g.w && L.every(l => !l.w)), g) : null;
    R.push({ i, ex: e[0], g, n: L.length, res: r === 1 ? 1 : L.length >= e[1] ? r : null });
  });
  return R.length ? { R, w: R.filter(x => x.res === 1).length, l: R.filter(x => x.res === -1).length, d: R.filter(x => x.res === 0).length } : null;
}
/** Marcador de por vida: rounds y peleas (una pelea = una sesión). */
function arLife() {
  const R = arRounds().filter(r => r.res === 1 || !DB.active || r.sid !== DB.active), F = {}, o = { w: 0, l: 0, d: 0, fw: 0, fl: 0, fd: 0, run: 0, best: 0 };
  R.forEach(r => { o[r.res === 1 ? 'w' : r.res ? 'l' : 'd']++; const k = r.date + '|' + r.sid; (F[k] = F[k] || [0, 0])[r.res === 1 ? 0 : 1] += r.res ? 1 : 0; });
  Object.keys(F).sort().forEach(k => { if (DB.active && k.endsWith('|' + DB.active)) return; const [w, l] = F[k]; if (w > l) { o.fw++; o.run++; o.best = Math.max(o.best, o.run); } else { o.run = 0; o[w === l ? 'fd' : 'fl']++; } });
  return o;
}

/* ---------- 2. La semana ---------- */
const arJ = () => { const S = arS(); if (S.jn && S.jn.wk <= weekKey(todayStr())) { S.j = S.jn.j; delete S.jn; } return S.j || {}; };
const arSleep = d => { const x = DB.days[d]; return x ? x.sleep || (x.rec && x.rec.sleepH) || 0 : 0; };
function arDeloadWeek(wk) {
  const end = addDays(wk, 6); return (DB.profile.dlwHist || []).concat(DB.profile.dlw || []).some(w => { const a = w.start > wk ? w.start : wk, b = w.end < end ? w.end : end; return b >= a && daysBetween(a, b) >= 3; });
}
/** Calificación de una semana, de 0 a 100. extra = entrenos imaginarios, para saber qué te falta. */
function arScore(wk, extra) {
  const end = addDays(wk, 6), tg = Math.max(1, weekTarget(wk)), act = activeDaysInWeek(wk), f = Math.min(1, (act + (extra || 0)) / tg), J = arJ(), dl = arDeloadWeek(wk);
  const S = DB.sessions.filter(s => s.date >= wk && s.date <= end && (s.end || s.id === DB.active) && DB.lifts.some(l => l.sid === s.id)), R = arRounds().filter(r => r.date >= wk && r.date <= end && (r.res === 1 || r.sid !== DB.active));
  const P = [{ k: 'ses', n: 'Entrenos', ico: 'calendar', max: 30, v: 30 * f, t: `${act} de ${tg}` }];
  if (dl) P.push({ k: 'gh', n: 'Fantasma', ico: 'ghost', max: 40, v: 40, t: 'Descansa: es descarga' }, { k: 'ser', n: 'Series', ico: 'layers', max: 20, v: 20 * f, t: 'Descarga cumplida' });
  else {
    const w = R.filter(r => r.res === 1).length, d = R.filter(r => r.res === 0).length; if (R.length) P.push({ k: 'gh', n: 'Fantasma', ico: 'ghost', max: 40, v: 40 * (w + d / 2) / R.length, t: `${w} ${w === 1 ? 'ganado' : 'ganados'}, ${d} ${d === 1 ? 'empate' : 'empates'}, ${R.length - w - d} ${R.length - w - d === 1 ? 'perdido' : 'perdidos'}` });
    let a = 0, b = 0; S.forEach(s => sessionExercises(s).forEach(e => { const n = DB.lifts.filter(l => l.sid === s.id && l.ex === e[0] && (l.rir == null || l.rir <= 3)).length; if (s.id === DB.active && !n) return; a += Math.min(n, e[1]); b += e[1]; }));
    if (b) P.push({ k: 'ser', n: 'Series', ico: 'layers', max: 20, v: 20 * a / b * f, t: `${a} de ${b} con esfuerzo` });
  }
  if (J.sl || J.pr) {
    const T = J.pr ? targets().protein : 0, N = Array.from({ length: 7 }, (_, i) => addDays(wk, i)), sl = N.filter(d => arSleep(d) >= 7).length, pr = N.filter(d => T && dayTotals(d).p >= T * 0.9).length, m = (J.sl ? 1 : 0) + (J.pr ? 1 : 0);
    P.push({ k: 'des', n: 'Descanso y proteína', ico: 'moon', max: 10, v: 10 * ((J.sl ? sl : 0) + (J.pr ? pr : 0)) / 7 / m, t: [J.sl && `${sl} ${sl === 1 ? 'noche' : 'noches'} de 7 h`, J.pr && `${pr} ${pr === 1 ? 'día' : 'días'} de proteína`].filter(Boolean).join(' · ') });
  }
  const max = P.reduce((a, p) => a + p.max, 0), v = P.reduce((a, p) => a + p.v, 0); P.forEach(p => { p.pts = p.v / max * 100; p.of = p.max / max * 100; });
  return { wk, s: Math.round(v / max * 100), P, act, tg, gym: S.length, dl, none: !S.length };
}

/* ---------- 3. La gira ---------- */
const arNow = () => { const E = arEds(), i = Math.min((arS().i || 0), E.length - 1); return Object.assign({ i }, E[i]); };
const arSolo = e => arSex() === 'm' && !e.p[1];   // 1968 y 1971: el campeón no tuvo rival
/** Lo que hay que sacar: [campeón, 2.º, 3.º]. Los años sin rival piden menos. */
function arBar(e) { const S = arS(), b = AR_BAR[arSex()][arDec(e.y)] + (S.adj || 0) + (S.ng || 0) * 4 - (arSolo(e) ? 8 : 0), c = Math.max(40, Math.min(92, b)); return [c, c - 5, c - 10]; }
const arPlace = (s, b) => s >= b[0] ? 1 : s >= b[1] ? 2 : s >= b[2] ? 3 : 4;
function arStart() {
  const S = arS(), t = todayStr(), wk = weekKey(t); if (S.wk) return [];
  S.i = 0; S.h = []; S.adj = 0; S.at = t; const D = Array.from({ length: 14 }, (_, i) => addDays(t, -i));
  if (!S.j) S.j = { sl: D.filter(d => arSleep(d) > 0).length >= 5, pr: D.filter(d => ((DB.days[d] || {}).meals || []).length).length >= 5 };
  // Ventaja de salida: tus últimas 4 semanas completas ya pelearon (solo suman, nunca restan)
  const got = []; for (let k = 4; k > 0; k--) { const w = addDays(wk, -7 * k), x = arScore(w), e = arNow(), b = arBar(e); if (!x.none && !DB.pauses.includes(w) && x.P.length > 1 && x.s >= b[0]) got.push(arLog(w, x, e, b, 1)); }
  S.wk = weekdayIdx(t) >= 4 && !activeDaysInWeek(wk) ? addDays(wk, 7) : wk; arTitles(); saveData(); return got;
}
function arLog(wk, x, e, b, retro) {
  const S = arS(), pl = arPlace(x.s, b), r = { id: wk, y: e.y, s: x.s, b: b[0], pl, P: x.P.map(p => [p.k, Math.round(p.pts), Math.round(p.of)]), dl: x.dl ? 1 : 0 }; if (retro) r.retro = 1; if (S.ng) r.ng = S.ng;
  S.h = S.h || []; S.h.push(r);
  if (pl === 1) { S.i = (S.i || 0) + 1; S.run = (S.run || 0) + 1; S.bad = 0; if (S.run % 6 === 0) S.adj = Math.min(6, (S.adj || 0) + 3); if (S.i >= arEds().length) { S.i = 0; S.ng = (S.ng || 0) + 1; S.adj = 0; } }
  else { S.run = 0; S.bad = (S.bad || 0) + 1; if (S.bad % 3 === 0) S.adj = Math.max(-6, (S.adj || 0) - 3); }
  return r;
}
/** Cierra las semanas que ya terminaron. En pausa o sin entrenar no hay pelea: el campeón te espera. */
function arSettle() {
  const S = arS(); if (!S.wk || !arFull()) return; const wk = weekKey(todayStr()); let ch = false;
  for (let g = 0; S.wk < wk && g < 60; g++) { const w = S.wk, x = arScore(w), e = arNow(); if (!x.none && !DB.pauses.includes(w)) arLog(w, x, e, arBar(e)); S.wk = addDays(w, 7); ch = true; }
  if (arTitles().length || ch) saveData();
}
const arPend = () => (arS().h || []).filter(r => !r.seen);
/** ¿Ya puedes reclamar el título antes del domingo? Cuando cumpliste tus entrenos y ya lo pasaste. */
function arCan() { const S = arS(); if (!S.wk || S.wk !== weekKey(todayStr()) || DB.active) return false; const x = arScore(S.wk); return !x.none && x.act >= x.tg && x.s >= arBar(arNow())[0]; }
function arClaim() { if (!arCan()) return null; const S = arS(), e = arNow(), r = arLog(S.wk, arScore(S.wk), e, arBar(e)); S.wk = addDays(S.wk, 7); arTitles(); saveData(); return r; }
/** Qué te falta, en una frase. */
function arTip() {
  const S = arS(), t = todayStr(); if (!S.wk) return ''; const e = arNow(), b = arBar(e)[0]; if (S.wk > weekKey(t)) return `Tu siguiente pelea empieza el lunes ${shortDate(S.wk)}.`;
  const x = arScore(S.wk), left = 7 - weekdayIdx(t) - (activeDates().has(t) ? 1 : 0), can = Math.max(0, Math.min(left, x.tg - x.act)); if (DB.pauses.includes(S.wk)) return 'Semana en pausa: el campeón te espera.';
  if (x.none && !x.act) return `Necesitas ${b} puntos. Tu primer entreno abre la pelea.`;
  if (x.s >= b) return x.act >= x.tg ? 'Ya lo pasaste. Reclama tu título.' : `Vas ganando. ${x.tg - x.act === 1 ? 'Te falta 1 entreno' : `Te faltan ${x.tg - x.act} entrenos`} para cerrar la pelea.`;
  for (let n = 1; n <= can; n++) if (arScore(S.wk, n).s >= b) return n === 1 ? 'Con un entreno más como los que llevas, ganas.' : `Con ${n} entrenos más como los que llevas, ganas.`;
  return `Te ${b - x.s === 1 ? 'falta 1 punto' : `faltan ${b - x.s} puntos`}. Cada round que le ganes a tu fantasma suma.`;
}

/* ---------- 4. Duelos ---------- */
const arEst = (w, r) => r === 1 ? w : w * (1 + r / 30);
const arDefMode = () => arS().dm || (DB.profile.gym === 'pf' ? 's' : 'b');
/** Tu mejor máximo estimado con series de 10 o menos. */
function arMax(k, m) { const X = AR_DUEL[k].ex[m]; return DB.lifts.reduce((a, l) => X.includes(l.ex) && l.w > 0 && l.r > 0 && l.r <= 10 && !l.odd ? Math.max(a, arEst(l.w, l.r)) : a, 0); }
function arDuel(k, i, m) {
  const [who, t, r, mark, v, note] = AR_DUEL[k].L[i], bw = currentWeight() || 80, goal = arEst(t, r) * Math.pow(bw / 80, 0.67), me = arMax(k, m), id = `${k}-${m}-${who}`, S = arS(), was = (S.du || {})[id] || null;
  const now = AR_RND.filter(p => me >= goal * p - 0.01).length, n = Math.max(now, was ? was[0] : 0); return { id, k, i, m, who, mark, v, note, goal, me, n, d: was && was[0] >= 5 ? was[1] : null, next: n < 5 ? goal * AR_RND[n] : null };
}
const arDuels = m => Object.keys(AR_DUEL).flatMap(k => AR_DUEL[k].L.map((_, i) => arDuel(k, i, m)));
/** Guarda los rounds ganados: si después cambia tu peso, no se pierden. Devuelve los rivales recién vencidos. */
function arDuelScan() {
  if (arSex() === 'f') return []; const S = arS(), out = []; S.du = S.du || {};
  ['b', 's'].forEach(m => arDuels(m).forEach(d => { const w = S.du[d.id]; if (d.n > (w ? w[0] : 0)) { S.du[d.id] = [d.n, todayStr()]; if (d.n === 5) out.push(d); } })); return out;
}
/** Peso para 8 repeticiones que equivale a esos kilos: nadie tiene que probar su máximo. */
const arFor8 = (kg, ex) => { const u = unitFor(ex), st = stepFor(ex, u), w = Math.ceil(fromKg(kg / (1 + 8 / 30), u) / st - 1e-6) * st; return `${roundTo(w, st)} ${u} × 8`; };

/* ---------- 5. Títulos ---------- */
const AR_RAR = ['Común', 'Raro', 'Épico', 'Legendario'];
/** Catálogo: {id, n, d (cómo se gana), g (grupo), q (rareza), p [van, meta]} */
function arCatalog() {
  const S = arS(), E = arEds(), H = S.h || [], W = H.filter(r => r.pl === 1), wy = new Set(W.map(r => r.y)), out = [], B = arBrand(), L = arLife();
  const run = (a, b) => { let k = 0, best = 0, prev = null; H.forEach(r => { if (r.pl === 1 && r.y >= a && r.y <= b && (prev == null || r.y === prev + 1 || !k)) { k = prev === r.y - 1 || !k ? k + 1 : 1; best = Math.max(best, k); prev = r.y; } else { k = 0; prev = null; } }); return best; };
  const by = {}; E.forEach(e => { (by[e.p[0]] = by[e.p[0]] || []).push(e.y); });
  Object.keys(by).forEach(n => { const ys = by[n], v = ys.filter(y => wy.has(y)).length; out.push({ id: 'c-' + n, g: 'camp', who: n, n: `Destronaste a ${n}`, d: ys.length > 1 ? `Gana sus ${ys.length} ${B}.` : `Gana el ${B} de ${ys[0]}.`, q: ys.length >= 6 ? 3 : ys.length >= 3 ? 2 : ys.length === 2 ? 1 : 0, p: [v, ys.length] }); });
  const de = {}; E.forEach(e => { (de[arDec(e.y)] = de[arDec(e.y)] || []).push(e.y); });
  Object.keys(de).forEach(k => out.push({ id: 'e-' + k, g: 'era', y: Number(k), n: `Rey de los ${String(k).slice(2)}s`.replace('00s', '2000').replace('10s', '2010').replace('los 20s', 'los 2020'), d: `Completa la era "${arEraN(Number(k))}".`, q: 2, p: [de[k].filter(y => wy.has(y)).length, de[k].length] }));
  out.push({ id: 'all', g: 'era', n: 'El más grande de todos', d: `Gana las ${E.length} ediciones.`, q: 3, p: [S.ng ? E.length : wy.size, E.length] });
  if (arSex() === 'm') ['b', 's'].forEach(m => arDuels(m).forEach(d => { if (m === arDefMode() || d.n > 0) out.push({ id: 'd-' + d.id, g: 'duel', who: d.who, dk: [d.k, d.i, d.m], n: `Venciste a ${arShort(d.who)} en ${AR_DUEL[d.k].n}`, d: `${d.mark} · ${AR_V[d.v].toLowerCase()}, ajustada a tu peso${m === 's' ? ' · en Smith' : ''}.`, q: d.i < 1 ? 1 : d.i < 4 ? 2 : 3, p: [d.n, 5] }); }));
  const seq = (f) => H.some((r, i) => r.pl === 1 && f(H.slice(0, i), r)), one = b => [b ? 1 : 0, 1], F = (id, n, d, q, p) => out.push({ id: 'h-' + id, g: 'haz', n, d, q, p });
  F('libra', 'Una libra más', 'Así entrenaba Coleman. Le ganas a tu fantasma en 8 entrenos seguidos.', 2, [Math.min(8, L.best), 8]);
  F('estim', 'Estimula, no aniquiles', 'La regla de Haney. Ganas una pelea en semana de descarga.', 1, one(H.some(r => r.pl === 1 && r.dl)));
  F('regreso', 'El regreso', 'Arnold volvió en 1980, tras cinco años fuera, y ganó. Ganas después de 4 semanas o más sin entrenar.', 2, one(seq((P, r) => { const a = Array.from(activeDates()).filter(d => d < r.id).sort().pop(); return !r.retro && a && daysBetween(a, r.id) >= 28; })));
  F('paciencia', 'La paciencia de Cutler', 'Quedó segundo cuatro veces antes de ganar. Ganas después de sumar cuatro segundos lugares.', 2, [Math.min(5, Math.min(4, H.filter(r => r.pl === 2).length) + (seq(P => P.filter(x => x.pl === 2).length >= 4) ? 1 : 0)), 5]);
  F('noveno', 'Del noveno al trono', 'Coleman fue noveno en 1997 y campeón en 1998. Quedas fuera del podio y ganas la siguiente.', 1, one(seq(P => P.length && P[P.length - 1].pl === 4)));
  F('perfecta', 'Tarjeta perfecta', 'Sacas 90 puntos o más en una semana.', 3, [Math.min(90, Math.max(0, ...H.map(r => r.s))), 90]);
  if (arSex() === 'm') { F('haney', 'Las ocho de Haney', 'Ganas de 1984 a 1991 sin perder ninguna.', 3, [run(1984, 1991), 8]); F('coleman', 'Las ocho de Coleman', 'Ganas de 1998 a 2005 sin perder ninguna.', 3, [run(1998, 2005), 8]); }
  else F('kyle', 'Las nueve de Kyle', 'Ganas de 2006 a 2014 sin perder ninguna.', 3, [run(2006, 2014), 9]);
  return out;
}
/** Revisa y guarda los títulos nuevos. Un título ganado no se quita. */
function arTitles() { const S = arS(); S.tt = S.tt || {}; if (arAdult()) arDuelScan(); const n = arCatalog().filter(x => !S.tt[x.id] && x.p[0] >= x.p[1]); n.forEach(x => { S.tt[x.id] = todayStr(); }); return n; }
const AR_RANK = [[0, 'Novato'], [1, 'Amateur'], [5, 'Semipro'], [10, 'Pro'], [20, 'Contendiente'], [30, 'Élite'], [40, 'Campeón'], [50, 'Leyenda']];
const arWins = () => (arS().h || []).filter(r => r.pl === 1).length;
function arRank() { const w = arWins(), i = AR_RANK.reduce((a, r, k) => w >= r[0] ? k : a, 0); return { n: AR_RANK[i][1], i, next: AR_RANK[i + 1] || null, w }; }

/* ---------- 6. Liga entre amigos (sin servidor) ---------- */
const arB64 = s => btoa(String.fromCharCode(...new TextEncoder().encode(s))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const arUn64 = s => new TextDecoder().decode(Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0)));
const arChk = s => { let h = 7; for (const c of s) h = (h * 31 + c.charCodeAt(0)) % 1679616; return h.toString(36).padStart(4, '0'); };
/** Tu ficha: nombre y puntos. Nunca peso, medidas ni kilos. */
function arMine(wk) {
  const S = arS(); S.uid = S.uid || uid(); const w = wk || weekKey(todayStr()), x = arScore(w), g = k => { const p = x.P.find(q => q.k === k); return p ? Math.round(p.v / p.max * 100) : null; };
  return { id: S.uid, n: (DB.profile.name || 'Sin nombre').slice(0, 24), wk: w, s: x.none ? 0 : x.s, a: g('ses'), f: x.none ? null : g('gh'), e: g('ser'), r: trainingStreakWeeks(), o: arWins(), t: Object.keys(S.tt || {}).length };
}
const AR_FK = ['id', 'n', 'wk', 's', 'a', 'f', 'e', 'r', 'o', 't'];
function arCode() { const m = arMine(), b = arB64(JSON.stringify(AR_FK.map(k => m[k]))); return `FIERRO1-${b}-${arChk(b)}`; }
/** Función pura: saca todas las fichas válidas de un texto pegado (puede ser un chat entero). */
function arRead(text) {
  const out = []; for (const m of String(text).matchAll(/FIERRO1-([\w-]+)-([0-9a-z]{4})(?![\w-])/g)) try {
    if (arChk(m[1]) !== m[2]) continue; const a = JSON.parse(arUn64(m[1])); if (!Array.isArray(a) || a.length !== AR_FK.length) continue; const o = {}; AR_FK.forEach((k, i) => { o[k] = a[i]; });
    const N = (v, hi) => v == null ? null : Math.max(0, Math.min(hi, Math.round(Number(v)) || 0)); if (!/^\d{4}-\d\d-\d\d$/.test(o.wk) || typeof o.id !== 'string') continue;
    out.push({ id: o.id.slice(0, 24), n: String(o.n).slice(0, 24), wk: o.wk, s: N(o.s, 100), a: N(o.a, 100), f: N(o.f, 100), e: N(o.e, 100), r: N(o.r, 999), o: N(o.o, 999), t: N(o.t, 999) });
  } catch (e) { /* código dañado */ } return out;
}
/** Agrega fichas a tu liga (una por persona y semana). Devuelve los nombres. */
function arJoin(text) {
  const S = arS(), F = arRead(text).filter(f => f.id !== S.uid); S.lg = S.lg || [];
  F.forEach(f => { const i = S.lg.findIndex(x => x.id === f.id); if (i < 0) S.lg.push(f); else if (f.wk >= S.lg[i].wk) S.lg[i] = f; }); S.lg = S.lg.slice(-40); if (F.length) saveData(); return [...new Set(F.map(f => f.n))];
}
const AR_VS = [['s', 'Calificación'], ['a', 'Entrenos'], ['f', 'Fantasma'], ['e', 'Series'], ['r', 'Racha en semanas']];
/** Función pura: pelea a 5 rounds entre dos fichas. */
function arVersus(a, b) { const R = AR_VS.map(([k, n]) => ({ n, a: a[k], b: b[k], w: (a[k] || 0) === (b[k] || 0) ? 0 : (a[k] || 0) > (b[k] || 0) ? 1 : -1 })), w = R.filter(r => r.w === 1).length, l = R.filter(r => r.w === -1).length; return { R, w, l, res: Math.sign(w - l) || Math.sign((a.s || 0) - (b.s || 0)) }; }
