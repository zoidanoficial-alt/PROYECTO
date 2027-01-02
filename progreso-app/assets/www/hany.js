'use strict';
/* =====================================================================
 *  70.0 · MÉTODO HANY · el cerebro de Entrenar, con lo que Hany Rambod ha explicado en público
 *  Pedido del dueño: que el entreno tenga su sensibilidad y sepa cómo adaptaba a cada atleta.
 *  Fuentes: PDF "Dietas de campeones y Hany Rambod" y 60 notas de Fitness Volt, BarBend y Generation Iron leídas el 31 dic 2026.
 *  Es un método inspirado en lo que él cuenta. No es él, no hay afiliación y ninguna frase se le inventa: aquí se resume.
 *   1. Diagnóstico con tus datos: qué cambiaría y con qué atleta hizo algo parecido.
 *   2. Tu semana: el músculo débil abre la semana y se repite; un solo FST-7, en ese músculo, y rota cada 4 semanas.
 *   3. En la sesión: qué toca en cada serie (prueba, fuerte, con todo) y la señal del músculo.
 *   4. Cómo adaptó a cada campeón, y sus sesiones publicadas.
 *  Lo que NO se afirma: que estirar la fascia haga crecer más (no hay estudios del método; es su teoría).
 *  Se guarda en DB.profile.hy = { w, at, ex, e0, n, on }.
 * ===================================================================== */
const hyS = () => DB.profile.hy || null;
const hyOn = () => !!(hyS() && hyS().on !== false);
const HY_NAME = 'Método Hany';
const HY_LEG = ['pierna', 'femoral', 'gluteo', 'pantorrilla'], HY_BIG = ['pecho', 'espalda', 'pierna', 'femoral', 'gluteo'];
const HY_G = { pecho: 'pecho', espalda: 'espalda', hombro: 'hombro', biceps: 'bíceps', triceps: 'tríceps', pierna: 'cuádriceps', femoral: 'femoral', gluteo: 'glúteo', pantorrilla: 'pantorrilla' };

/* ---------- 1. Ejercicios por músculo (el primero que tengas) ---------- */
const HY_L = {
  pecho: { b: [['Press inclinado (máquina)', 'Press inclinado con mancuernas', 'Press inclinado en Smith'], ['Chest press (máquina)', 'Press banca con mancuernas']], a: [['Aperturas inclinadas en polea', 'Aperturas con mancuernas']], f: ['Pec deck (aperturas en máquina)', 'Cruces en polea'] },
  espalda: { b: [['Jalón al pecho', 'Dominadas / chin-ups'], ['Remo con pecho apoyado (mancuernas)', 'Remo sentado (máquina)', 'Remo en T (Magnum)']], a: [['Remo en polea agarre estrecho', 'Remo con mancuerna']], f: ['Pullover en polea con cuerda', 'Pullover en polea (brazos rectos)'] },
  hombro: { b: [['Shoulder press (máquina)', 'Press militar con mancuernas']], a: [['Elevaciones laterales', 'Elevaciones laterales (máquina)'], ['Cruce inverso en polea (deltoide posterior)', 'Face pull']], f: ['Elevaciones laterales en polea', 'Elevaciones laterales (máquina)'] },
  biceps: { b: [], a: [['Curl con barra EZ', 'Curl con barra de pie', 'Curl inclinado con mancuernas'], ['Curl martillo']], f: ['Curl en polea', 'Curl predicador en polea'] },
  triceps: { b: [], a: [['Extensión de tríceps sobre la cabeza en polea', 'Press francés'], ['Extensión de tríceps en polea', 'Extensión de tríceps (máquina)']], f: ['Jalón de tríceps con cuerda', 'Extensión de tríceps en polea'] },
  pierna: { b: [['Hack squat', 'Sentadilla en Smith', 'Sentadilla con barra'], ['Prensa de piernas (máquina)', 'Prensa 45°']], a: [['Zancadas / split squat búlgaro']], f: ['Extensión de cuádriceps'] },
  femoral: { b: [['Peso muerto rumano', 'Peso muerto rumano en Smith']], a: [['Curl femoral sentado', 'Curl femoral tumbado']], f: ['Curl femoral tumbado', 'Curl femoral sentado'] },
  gluteo: { b: [['Hip thrust', 'Glute drive Magnum (discos)'], ['Zancadas / split squat búlgaro', 'Zancadas en Smith']], a: [], f: ['Patada de glúteo en polea'] },
  pantorrilla: { b: [], a: [['Elevación de talones de pie', 'Elevación de talones en prensa']], f: ['Elevación de talones sentado'] }
};
/* Pedidos de cada día: [músculo, qué: b base · a accesorio · f FST-7, cuántos] */
function hyPlan(w, n) {
  const leg = HY_LEG.includes(w), arm = ['biceps', 'triceps'].includes(w), sm = w === 'espalda' ? 'biceps' : w === 'biceps' ? 'triceps' : w === 'triceps' ? 'biceps' : 'triceps', W = (k, c) => [w, k, c];
  if (!leg) {
    const D = [
      { n: `${swCap(HY_G[w])} y ${HY_G[sm]}`, d: 'Tu punto débil, descansado. Aquí va el FST-7.', p: [W('b', 2), W('a', arm ? 2 : 1), W('f', 1), [sm, 'a', 2]] },
      { n: 'Cuádriceps', d: 'Pierna, con el cuádriceps al frente.', p: [['femoral', 'a', 1], ['pierna', 'b', 2], ['pierna', 'x', 1], ['pantorrilla', 'a', 1]] },
      w === 'espalda' ? { n: 'Pecho y hombro', d: 'Empuje completo.', p: [['pecho', 'b', 2], ['pecho', 'a', 1], ['hombro', 'b', 1], ['hombro', 'a', 1], ['triceps', 'a', 1]] } : { n: 'Espalda y deltoide posterior', d: 'Pausa de 1 segundo al centro y varios agarres.', p: [['espalda', 'b', 2], ['espalda', 'a', 1], ['hombro', 'r', 1]].concat(w === 'biceps' ? [] : [['biceps', 'a', 1]]) },
      { n: `${swCap(HY_G[w])}, segunda vuelta`, d: 'Se repite sin FST-7.', p: (w === 'hombro' ? [W('a', 1)] : [W('b', 1), W('a', arm ? 2 : 1)]).concat(w === 'pecho' ? [['hombro', 'b', 1], ['hombro', 'a', 2]] : w === 'hombro' ? [['hombro', 'r', 1], ['pecho', 'b', 2], ['pecho', 'a', 1]] : w === 'espalda' ? [['hombro', 'r', 1], ['biceps', 'a', 1], ['hombro', 'a', 1]] : [['pecho', 'b', 2], ['hombro', 'b', 1], ['hombro', 'a', 1]]) },
      { n: 'Femoral y glúteo', d: 'Bajadas de 3 segundos.', p: [['femoral', 'b', 1], ['femoral', 'a', 1], ['gluteo', 'b', 1], ['pierna', 'y', 1], ['pantorrilla', 'a', 1]] }];
    if (n !== 4) return D;
    // Con 4 días el torso cabe en dos: ningún músculo se queda fuera
    const top = w === 'espalda' ? { n: 'Pecho, hombro y espalda', d: 'Torso completo, con tu punto débil otra vez.', p: [['pecho', 'b', 2], W('a', 1), ['hombro', 'b', 1], ['hombro', 'a', 1], ['triceps', 'a', 1]] }
      : { n: w === 'pecho' ? 'Espalda, pecho y hombro' : `Espalda, pecho y ${HY_G[w]}`, d: 'Torso completo, con tu punto débil otra vez.', p: [['espalda', 'b', 2], ['pecho', w === 'pecho' ? 'y' : 'b', 1], W('a', 1), ['hombro', w === 'hombro' ? 'r' : 'a', 1], ['hombro', 'r', 1]].concat(w === 'biceps' ? [] : [['biceps', 'a', 1]]) };
    return [Object.assign({}, D[0], { p: D[0].p.slice(0, 3).concat([[sm, 'a', 1]], ['pecho', 'espalda'].includes(w) ? [['hombro', 'b', 1]] : [['pecho', 'b', 1]]) }), D[1], top, D[4]];
  }
  const hams = w !== 'pierna', D = [
    { n: swCap(HY_G[w]) + (w === 'pierna' ? '' : ' primero'), d: 'Tu punto débil, descansado. Aquí va el FST-7.', p: hams ? [['femoral', 'b', 1], ['gluteo', 'b', 1], ['femoral', 'a', 1], W('f', 1), ['pantorrilla', 'a', 1]] : [['femoral', 'a', 1], ['pierna', 'b', 2], W('f', 1), ['pantorrilla', 'a', 1]] },
    { n: 'Pecho y hombro', d: 'Empuje completo.', p: [['pecho', 'b', 2], ['pecho', 'a', 1], ['hombro', 'b', 1], ['hombro', 'a', 1], ['triceps', 'a', 1]] },
    { n: 'Espalda y deltoide posterior', d: 'Pausa de 1 segundo al centro y varios agarres.', p: [['espalda', 'b', 2], ['espalda', 'a', 1], ['hombro', 'r', 1], ['biceps', 'a', 1]] },
    { n: hams ? 'Cuádriceps y segunda vuelta' : 'Femoral y segunda vuelta', d: 'Se repite sin FST-7.', p: hams ? [['pierna', 'b', 2], ['pierna', 'x', 1], [w === 'pantorrilla' ? 'femoral' : w, w === 'gluteo' ? 'b' : 'a', 1], ['pantorrilla', 'a', 1]] : [['femoral', 'b', 1], ['femoral', 'a', 1], ['gluteo', 'b', 1], ['pierna', 'y', 1], ['pantorrilla', 'a', 1]] },
    { n: 'Torso y brazos', d: 'Segunda vuelta de torso.', p: [['pecho', 'y', 1], ['espalda', 'y', 1], ['hombro', 'a', 1], ['biceps', 'a', 1], ['triceps', 'a', 1]] }];
  return n === 4 ? D.slice(0, 4) : D;
}
/** Convierte un pedido en ejercicios de tu gimnasio, sin repetir. x, y = una variante distinta; r = deltoide posterior. */
function hyEx(day) {
  const used = [], out = [], ok = n => EX[n] && okForMe(n) && !used.includes(n), pick = c => c.find(ok) || (adaptFor(c.find(x => EX[x]) || c[0], used) || {}).alt || null;
  day.p.forEach(([g, k, n]) => {
    const L = HY_L[g], S = k === 'f' ? [L.f] : k === 'b' ? L.b : k === 'r' ? [L.a[1]] : k === 'x' ? [L.f.concat(L.a[0] || [])] : k === 'y' ? [(L.b[1] || L.b[0]).concat(L.b[0])] : g === 'hombro' && n === 1 ? [L.a[0]] : L.a.length ? L.a : L.b;
    S.slice(0, n).forEach(c => { const e = pick(c); if (!e || used.includes(e)) return; used.push(e); const big = k === 'b' || k === 'y'; out.push(k === 'f' ? [e, 7, '8–12 · FST-7', 35] : big ? [e, 3, '8–12', 150] : [e, 3, g === 'pantorrilla' || (g === 'hombro' && k !== 'b') ? '12–15' : '10–15', 75]); });
  });
  return out;
}
const HY_WD = { 4: [0, 1, 3, 5], 5: [0, 1, 3, 4, 5] };   // lunes, martes, jueves, viernes y sábado
const hyWeak = () => { const S = hyS(); if (S && S.w) return S.w; const w = itWk(), x = w || itWeak(); return x ? x.g : (tpState() && (tpState().prio || [])[0]) || 'hombro'; };
function hyDays(w, n) { const D = hyPlan(w || hyWeak(), n || (hyS() && hyS().n) || 5); return D.map((d, i) => ({ id: 'h' + (i + 1), name: `Día ${i + 1} · ${d.n}`, d: d.d, ex: hyEx(d) })); }
const hySets = L => { const by = {}; L.forEach(d => d.ex.forEach(e => { const g = exInfo(e[0]).g; by[g] = (by[g] || 0) + e[1]; })); return by; };
function hyInstall(w, n) {
  const L = hyDays(w, n), ex = itMainEx(w), t = todayStr(), b = ex && itBest(ex, addDays(t, -27), t);
  mrDo(`Tu semana: ${HY_NAME}`, () => {
    mrKeepPrev(); DB.workouts = DB.workouts.filter(x => !x.hany); const p = DB.profile, plan = Array(7).fill(null);
    L.forEach((d, i) => { const x = { id: uid(), name: 'Hany · ' + d.name.split(' · ')[1], ex: d.ex, hany: i + 1, coach: 'hany' }; DB.workouts.push(x); plan[HY_WD[n][i]] = x.id; });
    DB.plan = plan; p.routine = 'custom'; p.customName = HY_NAME; p.hy = { w, n, at: t, ex, e0: b ? b.v : null, on: true }; mrSyncDays();
  });
}
const hyActive = () => (DB.plan || []).some(id => (workoutById(id) || {}).hany);

/* ---------- 2. Sesiones que publicó con sus atletas (series y repeticiones de su marca) ---------- */
const HY_SES = [
  { v: 'hys:lunsford-pierna', n: 'Pierna con Derek Lunsford', ex: [['Extensión de cuádriceps', 5, '10–15', 90], ['Curl femoral tumbado', 4, '10–15', 90], ['Sentadilla en Smith', 5, '8–12', 150], ['Hack squat', 7, '10–15 · FST-7', 45]] },
  { v: 'hys:deiu-espalda', n: 'Espalda con Deiu', ex: [['Remo sentado (máquina)', 5, '10–15', 120], ['Remo en polea agarre estrecho', 4, '10–15', 120], ['Remo con pecho apoyado (mancuernas)', 4, '10–12', 120], ['Pullover en polea (brazos rectos)', 4, '10–12', 90], ['Jalón a un brazo', 4, '10–12', 90], ['Hiperextensiones', 4, '10–15', 75]] },
  { v: 'hys:lunsford-pecho', n: 'Pecho con Derek Lunsford', ex: [['Press inclinado (máquina)', 4, '10–15', 150], ['Aperturas inclinadas en polea', 4, '12–15', 90], ['Press inclinado con mancuernas', 4, '8–12', 150], ['Press de pecho en polea de pie', 4, '10–15', 75], ['Lagartijas', 4, '12–15', 75]] },
  { v: 'hys:bernardo-brazo', n: 'Brazo con Bernardo', ex: [['Curl con barra EZ', 7, '8–12 · FST-7', 30], ['Curl martillo', 4, '12–15', 75], ['Jalón de tríceps con cuerda', 4, '12–15', 75], ['Curl en polea', 3, '12–15', 75], ['Extensión a un brazo en polea alta', 4, '12–15', 60], ['Lagartijas diamante', 3, '10–15', 75]] },
  { v: 'hys:hombro3', n: 'Hombro: sus tres favoritos', ex: [['Elevaciones laterales', 4, '10–15', 75], ['Press militar con mancuernas', 4, '10–12', 150], ['Pájaro en polea', 4, '12–15', 75]] },
  { v: 'hys:natural-pecho', n: 'Pecho para un natural', ex: [['Aperturas inclinadas en polea', 3, '10–12', 90], ['Press inclinado con mancuernas', 3, '10–12', 150], ['Cruces en polea', 3, '10–12', 75], ['Press de pecho en polea de pie', 3, '10', 60], ['Lagartijas', 3, '10', 75]] }
];
const HY_NOTE = { 'hys:lunsford-pierna': 'Empezó con femoral y extensión para calentar la rodilla antes de lo pesado. Es una sesión de profesional: si te deja adolorido más de 3 días, baja series.', 'hys:lunsford-pecho': 'En el press inclinado, las 2 últimas series fueron descendentes: baja el peso y sigue.', 'hys:bernardo-brazo': 'Aquí el FST-7 va al inicio, con peso ligero, para sentir el bíceps antes de lo demás.', 'hys:deiu-espalda': 'Pausa de 1 segundo apretando la espalda en cada remo.', 'hys:hombro3': 'Las series de esta las puse yo: él solo dio los ejercicios y de 10 a 15 repeticiones en la lateral.', 'hys:natural-pecho': 'La que recomendó para alguien natural: pocas series, casi todo de 10 a 12.' };
HY_SES.forEach(s => { s.ex = s.ex.filter(e => EX[e[0]]); });

/* ---------- 3. Cómo adaptó a cada uno ---------- */
const HY_ATH = [
  { n: 'Jay Cutler', y: '2009, cuando recuperó el título', v: 'Ya hacía muchísimo volumen y la espalda no se veía redonda.', h: 'No le puso más de todo: eligió unos cuantos ejercicios de espalda y ahí metió las 7 series con 30 segundos. Cambió la barra por cuerda en el pullover para tener más recorrido.', k: 'weak' },
  { n: 'Phil Heath', y: '7 veces Mr. Olympia', v: 'Hombros y brazos enormes, y el pecho alto se quedaba atrás.', h: 'El pecho alto fue prioridad siempre, para cerrar ese hueco. También le insistía en dominar el peso antes de subirlo.', k: 'weak' },
  { n: 'Hadi Choopan', y: 'Mr. Olympia 2022', v: 'Es bajo y muy proporcionado: dos kilos ya cambiaban su figura.', h: 'No buscaron más peso corporal, sino pecho, cuádriceps y espalda con la tensión en el músculo. Prefería un poco menos peso si se le iba al hombro.', k: 'heavy' },
  { n: 'Derek Lunsford', y: 'Mr. Olympia 2023 y 2025', v: 'Llevaba tiempo sin hacer sentadilla en Smith y podía cargar más.', h: 'Lo paró en cinco discos: primero acostumbrar el cuerpo, después subir. Y empezó por femoral para calentar la rodilla.', k: 'new' },
  { n: 'Chris Bumstead', y: 'de 2022 en adelante', v: 'Brazos largos, y una enfermedad que obliga a ser conservador.', h: 'Si un aparato no le daba estiramiento, lo cambiaba por otro. Llegaban al fallo y nada más, sin arriesgar. Cuando bajó de peso demasiado rápido, le subió la comida.', k: 'fast' },
  { n: 'Terrence Ruffin', y: '2025', v: 'De lado le faltaba deltoide posterior, y traía el codo sentido.', h: 'Puso ese músculo al frente, con la bajada controlada: soltar el peso es el error número uno ahí. Y no lo hizo cargar pesado en todo.', k: 'forgot' },
  { n: 'Wesley Vissers', y: '2026', v: 'Aparatos nuevos a pocas semanas de competir.', h: 'Primero una serie para sentir cada máquina, sin cansarse. Descansos de 2 a 3 minutos: fallar por el músculo, no por falta de aire.', k: 'rest' },
  { n: 'Sean "Shizzy" Taaffe', y: 'natural', v: 'Quería entrenar pecho, y le tocó pierna.', h: 'Repeticiones lentas y profundas, sin bloquear la rodilla arriba. Menos peso, más recorrido.', k: 'depth' }
];

/* ---------- 4. Diagnóstico con tus datos ---------- */
/** → [{ k, st: 'do'|'ok', t, d, who, go }] ordenado por importancia. Función de lectura: no cambia nada. */
function hyDiag() {
  const t = todayStr(), a = addDays(t, -13), out = [], L = DB.lifts.filter(l => l.date >= a && l.r > 0), days = new Set(L.map(l => l.date)).size, put = (k, st, tt, d, who, go) => out.push({ k, st, t: tt, d, who, go });
  if (days < 4) return [{ k: 'data', st: 'ok', t: 'Todavía no tengo con qué opinar', d: `Llevas ${days} ${days === 1 ? 'día' : 'días'} de gimnasio en 2 semanas. Con 4 ya te digo qué cambiaría.` }];
  const by = {}; L.forEach(l => { const g = exInfo(l.ex).g; (by[g] = by[g] || { d: new Set(), n: 0 }).d.add(l.date); by[g].n++; });
  // Dolor primero
  const pain = [...new Set(L.map(l => l.ex))].filter(x => recentPain(x)); if (pain.length) put('pain', 'do', `Cambia ${pain[0].toLowerCase()}`, 'Marcaste dolor ahí. Prueba otro aparato u otro ángulo que no moleste, con menos peso. Si sigue, pide que te lo revisen.', 'Terrence Ruffin', null);
  // Músculo débil
  const W = itWeak(), S = hyS(), cur = S && S.w, scan = itScan();
  if (S && S.at && daysBetween(S.at, t) >= 28 && hyActive()) { const b = S.ex && itBest(S.ex, addDays(t, -13), t), up = b && S.e0 ? Math.round((b.v / S.e0 - 1) * 100) : null, nx = scan && scan.find(x => x.g !== cur && !x.pain); put('rotate', 'do', `Ya van 4 semanas con ${HY_G[cur]} al frente`, `${up != null ? `${S.ex}: ${up >= 0 ? '+' : '−'}${Math.abs(up)} %. ` : ''}Toca rotar${nx ? `: lo que más te falta ahora es ${HY_G[nx.g]}` : ' a otro músculo'}.`, null, 'week'); }
  else if (W && W.g !== cur) put('weak', 'do', `Abre la semana con ${HY_G[W.g]}`, `Es lo que más se te queda atrás: ${itN(Math.round(W.v))} series por semana de ${itN(W.goal)}. Lunes, descansado, y otra vez el jueves o viernes.`, HY_BIG.includes(W.g) ? 'Phil Heath' : 'Terrence Ruffin', 'week');
  else if (cur) put('weak', 'ok', `${swCap(HY_G[cur])} va primero`, 'Tu punto débil ya abre la semana. Sigue así.', null, null);
  // Demasiado peso
  const hv = {}; L.forEach(l => { if (!l.w || exInfo(l.ex).t !== 'c') return; (hv[l.ex] = hv[l.ex] || []).push(l.r); }); const h = Object.keys(hv).filter(x => hv[x].length >= 4 && hv[x].filter(r => r < 6).length / hv[x].length >= 0.6)[0];
  if (h) put('heavy', 'do', `Domina el peso en ${h.toLowerCase()}`, 'La mayoría de tus series quedan en menos de 6. Baja un poco hasta sacar de 8 a 10 limpias, y de ahí sube. Para él, cargar de más es el error número uno.', 'Hadi Choopan', null);
  // Al fallo en todo
  const R = L.filter(l => l.rir != null), z = R.length ? R.filter(l => l.rir === 0).length / R.length : 0; if (R.length >= 20 && z > 0.5) put('fail', 'do', 'No todas al fallo', `Llegaste al fallo en ${Math.round(z * 10)} de cada 10 series. Con una o dos por ejercicio basta: la última.`, 'Chris Bumstead', null);
  else if (R.length >= 20 && R.filter(l => l.rir >= 3).length / R.length > 0.5) put('easy', 'do', 'La última serie, con todo', 'En más de la mitad de tus series te sobraron 3 o más. Deja una de prueba y que la última sí cueste.', 'Wesley Vissers', null);
  // Olvidados
  const rear = L.filter(l => exInfo(l.ex).p === 'deltoide-post').length, calf = (by.pantorrilla || { n: 0 }).n, fo = [rear < 4 && 'el deltoide posterior', calf < 4 && 'la pantorrilla'].filter(Boolean);
  if (fo.length) put('forgot', 'do', `No olvides ${fo.join(' ni ')}`, 'Son los dos que la mayoría deja fuera. Con 3 o 4 series, dos veces por semana, ya cambia.', 'Terrence Ruffin', null);
  // Frecuencia
  const one = Object.keys(by).filter(g => HY_G[g] && g !== 'pantorrilla' && by[g].d.size <= 2 && by[g].n >= 6); if (one.length && !out.some(x => x.k === 'weak' && x.st === 'do')) put('freq', 'do', `${swCap(HY_G[one[0]])}, dos veces por semana`, `Lo entrenas ${by[one[0]].d.size === 1 ? 'una vez cada dos semanas' : 'una vez por semana'}. Reparte las mismas series en dos días.`, 'Jay Cutler', 'week');
  // FST-7 de más
  const fs = stFst(); if (fs > 2) put('fst', 'do', `Traes ${fs} FST-7 en la semana`, 'Hoy él pone como máximo uno o dos ejercicios por semana, porque la mayoría no se recupera de más. Deja el de tu músculo débil.', null, 'week');
  // Fase
  const mode = DB.nutri && DB.nutri.mode, T = tpTrend(21), pc = T && T.span >= 13 ? T.pctWeek : null;
  if (mode === 'definicion' && pc != null && pc < -1) put('fast', 'do', 'Estás bajando demasiado rápido', `Vas a ${fmt(-pc, 1)} % de tu peso por semana. Come un poco más, no menos: así cuidas el músculo.`, 'Chris Bumstead', 'food');
  else if (mode === 'definicion') put('cut', 'ok', 'En déficit, el peso de la barra no baja', 'Mismos pesos y mismas repeticiones. Hacer más repeticiones no marca más.', null, null);
  const o = { pain: 0, fast: 1, rotate: 2, weak: 3, fst: 4, heavy: 5, fail: 6, easy: 6, forgot: 7, freq: 8, cut: 9 }; return out.sort((x, y) => (x.st === 'ok') - (y.st === 'ok') || o[x.k] - o[y.k]);
}
/** FST-7 puestos en tu semana. */
const stFst = () => (DB.plan || []).reduce((n, id) => n + (((workoutById(id) || {}).ex) || []).filter(e => /FST/.test(String(e[2]))).length, 0);

/* ---------- 5. En la sesión ---------- */
const HY_CUE = {
  espalda: 'Lleva el codo hacia la cadera y pausa 1 segundo al centro. Cambia de agarre entre sesiones.', femoral: 'Baja en 3 segundos y estira por completo. Piernas un poco juntas y puntas de los pies estiradas.', pecho: 'Estira bien abajo y aprieta arriba. Si lo sientes en el hombro, es mucho peso.', biceps: 'Aprieta 1 segundo arriba y baja lento.', triceps: 'Codos quietos. Aprieta al estirar y regresa lento.',
  pierna: 'Baja profundo y no bloquees la rodilla arriba.', gluteo: 'Empuja con los talones y no te inclines al frente.', pantorrilla: 'Es de las que más se olvidan: hazla con la misma seriedad que lo demás.', hombro: 'Torso derecho y sin impulso.'
};
const hyGroupCue = n => { const x = exInfo(n); return x.p === 'deltoide-post' ? 'No sueltes el peso: bájalo controlado. Ese es el error más común en deltoide posterior.' : x.p === 'empuje-v' ? 'Sube casi hasta estirar, sin bloquear el codo.' : HY_CUE[x.g] || ''; };
/** Lo que toca en la serie que sigue. '' si no aplica. */
function hyCue(s, e) {
  const n = rgSets(s, e[0]), k = n.length, tot = e[1], last = n[k - 1]; if (!k || k >= tot || rgIsSec(e[2])) return '';
  if (/FST/.test(String(e[2]))) return `Serie ${k + 1} de ${tot}: aprieta el músculo 5 segundos y sigue. Si ya no salen 8, baja un poco el peso.`;
  if (isDeload() || dlwActive() || s.adjust === 'modificar') return ''; if (recentPain(e[0])) return 'Con molestia no se va al fallo. Deja 3 en reserva o cambia el ejercicio.';
  if (!lastTime(e[0], s.id)) return k + 1 === tot ? 'Primera vez aquí: termina dejando 2. Ya habrá tiempo de cargar.' : 'Primera vez: siente el movimiento, sin forzar.';
  const lo = repRange(e[2])[0]; if (last && last.w && last.r < Math.min(8, lo)) return `Salieron ${last.r}. Baja un poco el peso y busca ${lo} limpias.`;
  return k + 1 === tot ? 'La última va con todo: hasta que el peso ya no suba, con buena forma.' : 'Fuerte, pero deja 1 en reserva.';
}
/** ¿Sigues adolorido? Entonces hoy no toca FST-7. */
function hySore(s, e) { if (s.hyAsk || !/FST/.test(String(e[2])) || rgSets(s, e[0]).length) return null; const g = exInfo(e[0]).g, t = s.date, d = DB.lifts.filter(l => l.sid !== s.id && exInfo(l.ex).g === g && l.date < t).reduce((m, l) => l.date > m ? l.date : m, ''); const n = d ? daysBetween(d, t) : 99; return n >= 2 && n <= 7 ? { g, n } : null; }

/* ---------- 6. Pantalla ---------- */
let HU = null;
function openHany(back) {
  HU = HU && HU.keep ? HU : { w: hyWeak(), n: (hyS() && hyS().n) || (Number(DB.profile.weeklyTarget) === 4 ? 4 : 5), back }; HU.keep = false; const D = hyDiag(), L = hyDays(HU.w, HU.n), act = hyActive(), S = hyS(), same = act && S.w === HU.w && S.n === HU.n, by = hySets(L), again = () => { const y = $('#modal').scrollTop; HU.keep = true; openHany(HU.back); $('#modal').scrollTop = y; };
  const di = x => `<div class="hy-d ${x.st}">${ico(x.st === 'ok' ? 'check' : 'zap', 18)}<div><b>${esc(x.t)}</b><p>${esc(x.d)}</p>${x.who ? `<small>Algo parecido hizo con ${esc(x.who)}</small>` : ''}${x.go === 'food' ? '<button class="linkish" data-hyf>Ver mi comida</button>' : ''}</div></div>`;
  openModal(`<div class="hy"><div class="hx-eyebrow">INSPIRADO EN HANY RAMBOD</div><h3 class="mt-t">${HY_NAME}</h3>
    <p class="small muted" style="margin:0 0 12px">El entrenador de Cutler, Heath, Choopan, Lunsford y CBum. Esto junta lo que él ha explicado en público con tus propios datos. No es él ni hay afiliación.</p>
    <div class="ds-h">Lo que cambiaría en tu entreno</div>${D.slice(0, 3).map(di).join('')}${D.length > 3 ? `<details class="fr-alt"><summary>Ver ${D.length - 3} más</summary>${D.slice(3).map(di).join('')}</details>` : ''}
    <div class="ds-h">Tu semana, a su manera</div>
    <p class="small" style="margin:0 0 8px">¿Qué músculo quieres poner al frente?</p>
    <div class="chips hy-w">${Object.keys(HY_G).map(g => `<button class="chip-btn ${HU.w === g ? 'on' : ''}" data-hyw="${g}">${swCap(HY_G[g])}</button>`).join('')}</div>
    <div class="seg" style="margin:10px 0">${[4, 5].map(n => `<button data-hyn="${n}" class="${HU.n === n ? 'on' : ''}">${n} días</button>`).join('')}</div>
    <div class="cn-days">${L.map((d, i) => `<details${i ? '' : ' open'}><summary><b>${WEEKDAYS[HY_WD[HU.n][i]]} · ${esc(d.name.split(' · ')[1])}</b><small>${esc(d.d)}</small></summary><ol>${d.ex.map(e => `<li class="${/FST/.test(e[2]) ? 'fst' : ''}"><span>${esc(e[0])}</span><em>${e[1]} × ${esc(e[2])}</em></li>`).join('')}</ol></details>`).join('')}</div>
    <p class="small muted">Series por semana: ${Object.keys(HY_G).filter(g => by[g]).map(g => `${HY_G[g]} ${by[g]}`).join(' · ')}.</p>
    <button class="block" id="hy-go" ${same ? 'disabled' : ''}>${same ? 'Ya es tu semana' : act ? 'Cambiar mi semana' : 'Usar esta semana'}</button>
    <p class="small muted" style="text-align:center;margin:6px 0 0">Tu rutina de ahora se guarda, y después puedes editar cada día.</p>
    <label class="habit" style="margin-top:10px"><input type="checkbox" id="hy-on" ${hyOn() ? 'checked' : ''}> Avisarme en cada serie qué toca, con cualquier rutina</label>
    <div class="ds-h">Cómo adaptó a cada uno</div>
    ${HY_ATH.map(a => { const m = D.find(x => x.k === a.k && x.st === 'do'); return `<details class="rp-day"><summary><b>${esc(a.n)}</b>${m ? '<i class="hy-m">Te pasa algo parecido</i>' : ''}<small>${esc(a.y)}</small></summary><p class="small"><b>Lo que vio:</b> ${esc(a.v)}</p><p class="small"><b>Lo que cambió:</b> ${esc(a.h)}</p>${m ? `<p class="small"><b>En ti:</b> ${esc(m.t)}. ${esc(m.d)}</p>` : ''}</details>`; }).join('')}
    <div class="ds-h">Sesiones que publicó</div><p class="small muted" style="margin:0 0 8px">Ponlas en el día que quieras.</p>
    <button class="kit-item" id="hy-ses">${ico('dumbbell', 22)}<span class="grow"><b>Entrenar una de sus sesiones</b><small>Pierna con Lunsford, brazo con Bernardo, pecho para un natural…</small></span>${ico('chevron-right', 16)}</button>
    <details class="fr-alt"><summary>Sus reglas, y qué dice la ciencia</summary>
      <p class="small"><b>Coincide con los estudios:</b> cada músculo dos veces por semana, una o dos series al fallo y no todas, y mantener el peso al definir.</p>
      <p class="small"><b>Es su teoría:</b> que estirar la fascia deja crecer más al músculo. No hay estudios del FST-7. Sirve para meter mucho trabajo en poco tiempo, y cansa.</p>
      <p class="small"><b>Cambió de opinión:</b> antes lo ponía dos o tres veces por semana. En 2026 dijo que uno o dos ejercicios por semana es lo máximo.</p>
      <p class="small"><b>El reparto de la semana es mío,</b> armado con sus reglas. No es un programa publicado por él. Él también vende suplementos con su marca: aquí no te recomiendo ninguno.</p></details>
    <button class="ghost block" id="hy-x">${HU.back ? '← Volver' : 'Cerrar'}</button></div>`, m => {
    if (!HU.keep) m.scrollTop = 0; $('#hy-x', m).onclick = () => { const b = HU.back; HU = null; b ? b() : closeModal(); };
    $$('[data-hyw]', m).forEach(b => b.onclick = () => { HU.w = b.dataset.hyw; again(); }); $$('[data-hyn]', m).forEach(b => b.onclick = () => { HU.n = Number(b.dataset.hyn); again(); });
    $('#hy-go', m).onclick = () => { hyInstall(HU.w, HU.n); again(); }; $('#hy-on', m).onchange = e => { DB.profile.hy = Object.assign({}, DB.profile.hy, { on: e.target.checked }); saveData(); };
    $('#hy-ses', m).onclick = () => { closeModal(true); openHyDay(); }; $$('[data-hyf]', m).forEach(b => b.onclick = () => { closeModal(); nutTab = 'estr'; showTab('food'); });
  });
}
/** Elige el día y abre sus sesiones. */
function openHyDay() {
  openModal(`<div class="hy"><h3 class="mt-t">¿Qué día?</h3><div class="hy-days">${Array.from({ length: 7 }, (_, i) => addDays(todayStr(), i)).map(d => { const w = clPlan(d); return `<button class="dp-r" data-hyd="${d}"><span class="grow"><b>${fdShort(d)}</b><small>${w ? 'Ahora: ' + esc(w.name) : 'Descanso'}</small></span>${ico('chevron-right', 18)}</button>`; }).join('')}</div><button class="ghost block" id="hy-x">← Volver</button></div>`, m => { m.scrollTop = 0; $('#hy-x', m).onclick = () => openHany(); $$('[data-hyd]', m).forEach(b => b.onclick = () => { openDayPick(b.dataset.hyd); const c = $('#modal [data-dpw="hany"]'); if (c) c.click(); }); });
}

/* ---------- 7. Conexión ---------- */
COACH_NAMES.hany = 'Hany'; ROUTINE_COACH.hany = 'hany';
COACHES.hany = { tag: HY_NAME, ico: '🧠', ex: {}, tips: ['De tus series, una es de prueba, otra fuerte y solo la última va con todo.', 'En lo pesado descansa de 2 a 3 minutos: que falle el músculo, no el aire.', 'Fallo no es cansancio: es que el peso ya no sube con buena forma. Parar porque arde no cuenta.', 'Si no sacas de 8 a 10 limpias, quédate en ese peso o bájalo.', 'Entre series, aprieta el músculo unos 5 segundos.', 'FST-7 solo en máquina o polea. Nunca en sentadilla, peso muerto ni press libre.', '¿Sigues adolorido después de 3 días? Hoy no toca FST-7.', 'Después de pierna: estira, camina suave y usa rodillo. Ayuda a llegar mejor al siguiente día.'] };
/* Mismos objetos mientras no cambie nada: el resto de la app los busca por identidad. */
const HYC = { k: '', d: null };
ROUTINES.hany = { name: HY_NAME + ' · inspirado en Hany Rambod', famous: true, desc: 'Tu músculo débil abre la semana y se repite. Un solo FST-7, en ese músculo. No es un programa publicado por él.', get days() { const p = DB.profile, k = JSON.stringify([hyWeak(), (hyS() || {}).n, p.gym, p.equip, p.pfMachines, p.limits]); if (HYC.k === k) return HYC.d; HYC.k = k; const L = hyDays(), n = L.length, W = HY_WD[n] || HY_WD[5]; return HYC.d = Array.from({ length: 7 }, (_, i) => { const k = W.indexOf(i); return k >= 0 ? L[k] : { id: 'hr' + i, name: 'Descanso', rest: true, ex: [] }; }); } };
ROUTINE_ICO.hany = '🧠'; ROUTINE_LEVEL.hany = 'Intermedio';
FAM_GROUPS.unshift({ who: 'hany', label: 'Entrena con el método de Hany Rambod', items: () => uniqDays('hany').concat(HY_SES) });
{ const o = Object.assign({}, DP_WHO); Object.keys(DP_WHO).forEach(k => delete DP_WHO[k]); DP_WHO.cbum = o.cbum; DP_WHO.hany = { n: HY_NAME, d: 'El entrenador de 5 campeones', wk: [['hany', 'La semana']], story: () => b => openHany(b), st: ['Qué cambiaría en tu entreno', 'Con tus datos, y cómo adaptó a cada campeón'] }; Object.keys(o).forEach(k => { DP_WHO[k] = o[k]; }); }
{ const sn = sessionNote; sessionNote = function (s) { const d = s.routine === 'custom' && s.dayId ? weekRoutine().days.find(x => x.id === s.dayId) : null, w = d && workoutById(d.wid); return HY_NOTE[w && (w.fam || w.src)] || sn.apply(this, arguments); }; }
window.addEventListener('load', () => {
  const ct = coachTip; coachTip = function (s, name) { const r = ct.apply(this, arguments); if (r || !(hyOn() || sessionCoach(s) === 'hany')) return r; const c = hyGroupCue(name); return c ? `<div class="cb-extip">🧠 <b>${HY_NAME}:</b> ${esc(c)}</div>` : r; };
  const rs = renderSession; renderSession = function (s) {
    const r = rs.apply(this, arguments);
    try {
      const v = $('#view-train'); if (!v || !s || isBeginner()) return r; const on = hyOn() || sessionCoach(s) === 'hany', E = sessionExercises(s);
      $$('.ex-card.open', v).forEach(c => { const i = Number(c.dataset.card), e = E[i], b = $('.ex-body', c); if (!e || !b) return;
        const so = hySore(s, e); if (so) { b.insertAdjacentHTML('afterbegin', `<div class="hy-sore"><span>¿${so.n > 3 ? 'Todavía te duele' : 'Sigue adolorido'} ${{ espalda: 'la espalda', pierna: 'el cuádriceps', pantorrilla: 'la pantorrilla' }[so.g] || 'el ' + (HY_G[so.g] || 'músculo')} de hace ${so.n} días? Entonces hoy no toca FST-7.</span><div><button class="secondary" data-hyy>Sí, 3 normales</button><button class="ghost" data-hyno>No</button></div></div>`);
          $('[data-hyno]', b).onclick = () => { s.hyAsk = 1; saveData(); keepScroll(() => renderSession(s)); };
          $('[data-hyy]', b).onclick = () => { const o = JSON.stringify([s.base, s.sets || null]); s.hyAsk = 1; s.sets = s.sets || {}; s.sets[i] = 3; if (s.base && s.base[i]) { s.base[i] = s.base[i].slice(); s.base[i][2] = String(s.base[i][2]).replace(/\s*·\s*FST-7/, ''); s.base[i][3] = 75; } SESS_UI.draft = {}; saveData(); keepScroll(() => renderSession(s)); snack('Hoy, 3 series normales', 'Deshacer', () => { const [x, y] = JSON.parse(o); s.base = x; if (y) s.sets = y; else delete s.sets; SESS_UI.draft = {}; saveData(); keepScroll(() => renderSession(s)); }); }; }
        const q = on && !$('.rm-up', c) ? hyCue(s, e) : '', t = $('.rg-t', c); if (q && t) t.insertAdjacentHTML('beforebegin', `<p class="hy-cue">${ico('brain', 15)}<span>${esc(q)}</span></p>`); });
    } catch (e) { console.error(e); }
    return r;
  };
  // 70.1 · A la vista en Entrenar: una fila debajo de Entreno rápido
  const rt = renderTrain; renderTrain = function () {
    const r = rt.apply(this, arguments), q = $('#view-train #qs-go'), at = q && (q.parentElement.id === 'view-train' ? q : q.parentElement);
    if (at && !isBeginner() && !$('.tr-as')) {
      at.insertAdjacentHTML('afterend', `<div class="nn-line mk-s tr-as" data-hscroll><button class="${hyActive() ? 'on' : ''}" data-tas="hany">${ico('brain', 16)}<b>${HY_NAME}</b></button>${Object.keys(DP_WHO).filter(k => k !== 'hany').map(k => `<button data-tas="${k}"><b>${esc(DP_WHO[k].n)}</b></button>`).join('')}</div>`);
      $$('[data-tas]').forEach(b => b.onclick = () => { if (b.dataset.tas === 'hany') return openHany(); openDayPick(todayStr()); const c = $(`#modal [data-dpw="${b.dataset.tas}"]`); if (c) c.click(); });
    }
    return r;
  };
  const oa = openAthletes; openAthletes = function () { const r = oa.apply(this, arguments), box = $('#or-ath-box'); if (box && !$('#hy-a', box)) { box.insertAdjacentHTML('afterbegin', `<button class="kit-item" id="hy-a" style="margin-bottom:8px">${ico('brain', 22)}<span class="grow"><b>${HY_NAME}</b><small>Qué cambiaría en tu entreno, con tus datos</small></span>${ico('chevron-right', 16)}</button>`); $('#hy-a', box).onclick = () => openHany(openAthletes); } return r; };
  // CBum natural que ya usabas con cinco FST-7: queda uno, con aviso y Deshacer
  try {
    const W = DB.workouts.filter(w => w.cbn), n = W.reduce((k, w) => k + w.ex.filter(e => /FST/.test(String(e[2]))).length, 0);
    if (W.length && n > 2 && DB.profile.cbn && !DB.active && !DB.profile.cbn.f70) { const old = JSON.stringify(DB.workouts), c = DB.profile.cbn; c.f70 = 1; c.fst = cnFst(); cnApplyStage(c.stage || 'vol', true); const lab = ['pecho', 'espalda', 'cuádriceps', 'hombro', 'femoral'][c.fst[0]]; setTimeout(() => snack(`Tu CBum natural traía ${n} FST-7. Dejé el de ${lab}: es lo que hoy recomienda su creador`, 'Deshacer', () => { DB.workouts = JSON.parse(old); saveData(); render(currentTab); }, 12000), 1500); }
  } catch (e) { console.error(e); }
  if (currentTab === 'train') renderTrain();
});
