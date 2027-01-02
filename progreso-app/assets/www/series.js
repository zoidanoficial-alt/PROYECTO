'use strict';
/* =====================================================================
 *  82.0 · TIPOS DE SERIE
 *  En cada ejercicio: qué tipo quieres hacer, para qué sirve, y la app arma pesos, repeticiones y pausas.
 *  Base: PDF "Todos los tipos de series" (53 tipos, con su nivel de comprobación) y los estudios de la 3-7 y la descendente.
 *  s.st[i] = { k, ex, off, rows | last }   plan del ejercicio en ESTA sesión; la rutina no cambia
 *  lift.st = tipo · lift.seg = [[kg, reps]…] todos los tramos (w y r son los del primero, que sí sirve para récords)
 *  lift.odd = 1: no mide tu fuerza (3-7, cluster, 21…): fuera de récords, "última vez" y estancamiento. lift.sp = cómo se repartió
 *  Una serie especial cuenta como 1 serie. Porcentajes de bajada y pausas sin estudio: criterio de FIERRO.
 * ===================================================================== */
/* k: [grupo, nombre, cómo, para qué, cansancio 1-3, nivel, metas]   nivel: c comprobada · p poca evidencia · s solo práctica · m mixta */
const SE = {
  rectas: ['b', 'Normal', 'Mismo peso y mismas repeticiones en todas.', 'La base para músculo y fuerza. Es la más fácil de medir.', 1, 'c', 'mf'],
  doce: ['b', 'Series de 12', '12 repeticiones en cada serie. Te deben quedar 1 o 2 más.', 'Ganar músculo cuidando más las articulaciones.', 1, 'c', 'm'],
  x55: ['b', '5×5', '5 series de 5. Las dos primeras más ligeras, sin llegar al fallo.', 'Fuerza en ejercicios grandes.', 2, 'c', 'f'],
  rampa: ['b', 'En rampa', 'Mismas 5 repeticiones, subiendo el peso en cada serie.', 'Encontrar tu peso del día.', 2, 's', 'f'],
  tope: ['b', 'Tope y bajada', 'Una serie muy pesada de 3 y luego 3 más ligeras de 9.', 'Fuerza y músculo en el mismo ejercicio.', 2, 's', 'fm'],
  fallo: ['b', 'Última al fallo', 'Haces tus series normales y en la última sigues hasta no poder otra bien hecha.', 'Aprovechar pesos ligeros. Cansa más.', 2, 'c', 'mr'],
  unica: ['b', 'Una sola serie', 'Una serie fuerte y ya.', 'Semanas ocupadas. Varias series dan más resultado.', 1, 'c', 't'],
  amrap: ['b', 'Las que puedas (AMRAP)', 'En la última serie haces todas las que salgan bien.', 'Medir tu progreso.', 2, 's', 'mr'],
  asc: ['p', 'Pirámide', 'Subes el peso y bajas las repeticiones en cada serie.', 'Calentar mientras subes. La más segura para empezar.', 1, 'c', 'mf'],
  desc: ['p', 'Pirámide invertida', 'Empiezas con lo más pesado y vas bajando. Calienta bien antes.', 'Hacer lo pesado estando fresco.', 2, 'c', 'mf'],
  doble: ['p', 'Pirámide doble', 'Subes el peso y luego regresas.', 'Más series en un solo ejercicio.', 3, 'c', 'm'],
  trunc: ['p', 'Pirámide truncada', 'Subes y cierras con el peso ligero del inicio.', 'Terminar con más repeticiones.', 2, 'c', 'm'],
  dset: ['p', 'Descendente (drop set)', 'Cerca del fallo quitas peso y sigues sin descansar, dos veces.', 'El mismo músculo en menos tiempo. Cansa más.', 3, 'c', 'mtr'],
  s61225: ['p', '6-12-25', '6 pesadas, 12 medias y 25 ligeras, casi sin descanso.', 'Tocar tres rangos en una serie.', 3, 's', 'r'],
  ondas: ['p', 'Ondas', '7, 5 y 3 subiendo el peso. Repites con un poco más.', 'Fuerza en ejercicios grandes.', 3, 's', 'f'],
  contr: ['p', 'Contraste', '2 muy pesadas, descansas 2 minutos y haces 6 con menos.', 'Que el peso medio se sienta más ligero.', 2, 's', 'f'],
  mec: ['p', 'Descendente mecánica', 'No cambias el peso: pasas a una versión más fácil, como de press inclinado a plano.', 'Seguir sin cambiar de mancuernas.', 3, 's', ''],
  rack: ['p', 'Correr el rack', 'Bajas mancuerna por mancuerna por todo el rack.', 'Rematar hombro o bíceps.', 3, 's', ''],
  d110: ['p', '1 al 10', 'Una pesada, bajas y haces 2, luego 3… hasta 10. Son 55.', 'Reto ocasional. En press, solo con ayudante.', 3, 's', ''],
  rp: ['d', 'Pausa-descanso', 'Cerca del fallo, descansas 15 segundos y sacas más con el mismo peso. Dos veces.', 'Músculo y fuerza en menos tiempo.', 3, 'c', 'mtr'],
  myo: ['d', 'Myo-reps', 'Una serie larga dejando 1. Luego 4 miniseries de 4 con unos 12 segundos.', 'Aislamiento rápido, con menos trabajo total.', 2, 'p', 'mtr'],
  s37: ['d', '3-7', '3, 4, 5, 6 y 7 repeticiones con 15 segundos entre cada una. Dos vueltas.', 'Brazo en poco tiempo. Solo se ha estudiado en el brazo.', 2, 'p', 'mtr'],
  clu: ['d', 'Cluster', '3 grupos de 4 con 20 segundos entre grupos.', 'Levantar pesado con mejor técnica y menos fatiga.', 2, 'c', 'f'],
  fst: ['d', 'FST-7', '7 series de 10 con 30 segundos. En el último ejercicio.', 'Bombeo al final. Máximo 1 o 2 ejercicios por semana.', 3, 's', 'r'],
  widow: ['d', 'Widowmaker', 'Con tu peso de 10 haces 20, respirando sin soltar.', 'Pierna en una sola serie. Muy dura.', 3, 's', ''],
  sst: ['d', 'SST', 'Tres veces al fallo con 20 segundos, y luego bajas el peso varias veces.', 'Bombeo extremo. Causa más molestia.', 3, 'p', ''],
  dc: ['d', 'DC', 'Una serie de unas 10 y dos vueltas más con 10 a 15 respiraciones.', 'Poco volumen y mucha intensidad. Para avanzados.', 3, 's', ''],
  t30: ['d', 'Treintas', 'Con tu peso de 6 a 8 descansas 30 segundos y sigues hasta juntar 30.', 'Cerrar un ejercicio con una meta clara.', 3, 's', ''],
  sup: ['j', 'Superserie', 'Dos ejercicios seguidos de músculos contrarios, como bíceps y tríceps.', 'La mejor para ahorrar tiempo.', 2, 'c', 'mt'],
  comp: ['j', 'Compuesta', 'Dos seguidos del mismo músculo: press y luego cruces.', 'Cansar mucho un músculo.', 3, 'c', 'r'],
  pre: ['j', 'Prefatiga', 'Primero el aislado y luego el grande.', 'Sentir el músculo. Para crecer, el orden normal fue algo mejor.', 3, 'c', ''],
  post: ['j', 'Postfatiga', 'Primero el grande y luego el aislado.', 'Rematar sin perder fuerza en el grande.', 2, 's', 'r'],
  tri: ['j', 'Triserie', 'Tres ejercicios seguidos.', 'Lo mismo en menos tiempo.', 3, 'p', 't'],
  gig: ['j', 'Gigante', 'Cuatro a seis ejercicios seguidos del mismo músculo.', 'Mucho volumen.', 3, 'p', ''],
  circ: ['j', 'Circuito', 'Varios ejercicios de todo el cuerpo con poco descanso.', 'Condición y algo de músculo.', 2, 'c', ''],
  cpl: ['j', 'Compleja', 'Un ejercicio pesado y luego un salto.', 'Salto y velocidad, no tamaño.', 2, 'p', ''],
  cbar: ['j', 'Complejo con barra', 'Seis ejercicios sin soltar la barra.', 'Condición y técnica.', 3, 's', ''],
  x21: ['r', '21', '7 de abajo a la mitad, 7 de la mitad arriba y 7 completas. Peso ligero.', 'Bombeo de bíceps.', 2, 's', 'r'],
  pausa: ['r', 'Con pausa', 'Detienes el peso 1 o 2 segundos abajo.', 'Quitar el rebote y mejorar tu técnica.', 1, 's', 'k'],
  lenta: ['r', 'Lenta', 'Bajas en 3 segundos.', 'Control. Para crecer da casi lo mismo.', 1, 'c', 'k'],
  parc: ['r', 'Parciales al final', 'En la última serie, cuando ya no salen completas, sigues con medias en la parte estirada.', 'Alargar la última serie.', 2, 'c', 'r'],
  media: ['r', 'Repetición y media', 'Una completa, bajas a la mitad, subes y bajas todo. Cuenta como una.', 'Insistir en la parte difícil.', 2, 's', 'k'],
  neg: ['r', 'Negativas', 'Bajas lento un peso mayor al que subes. Con ayudante.', 'Cargar más en la bajada. Cansan más.', 3, 'm', ''],
  forz: ['r', 'Forzadas', 'Al fallo, te ayudan a sacar 2 o 3 más.', 'Aguantar más. No dieron más fuerza.', 3, 'p', ''],
  tramp: ['r', 'Con trampa', 'Un poco de impulso al final.', 'Seguir la serie. Ni ayudó ni estorbó.', 2, 'p', ''],
  iso: ['r', 'Isométrica', 'Aguantas quieto el peso.', 'Fuerza en esa posición.', 2, 'c', ''],
  estir: ['r', 'Con estiramiento', 'Estiras el músculo entre series.', 'Posible ayuda en pantorrilla.', 1, 'p', ''],
  bfr: ['r', 'Con oclusión', 'Banda apretada en brazo o pierna y poco peso.', 'Entrenar con poco peso. No la hagas sola si tienes presión alta, várices o coágulos: consúltalo con un médico.', 2, 'c', ''],
  x10: ['v', '10×10', '10 series de 10 con 2 minutos. Usa un peso de 12 a 15.', 'Un cambio fuerte por pocas semanas. Cinco series dieron igual o más.', 3, 'p', 'm'],
  x88: ['v', '8×8', '8 series de 8 con 30 segundos.', 'Bombeo y condición por un mes.', 3, 's', 'r'],
  esc: ['v', 'Escalera', '2, 4, 6, 8 y 10 repeticiones con descansos cortos.', 'Juntar muchas dominadas o lagartijas.', 2, 's', 't'],
  r24: ['v', 'Regla de 24', '24 repeticiones repartidas: aquí, 6 series de 4.', 'El mismo trabajo, más pesado.', 2, 'p', 'f'],
  cien: ['v', 'De 100', 'Un tercio de tu peso de 10. Llegas a 60 o 70 y pausas hasta juntar 100.', 'Entrenar con articulaciones sensibles.', 3, 's', ''],
  emom: ['v', 'EMOM', 'Haces tus repeticiones al iniciar cada minuto y descansas lo que sobre.', 'Ritmo, técnica y condición.', 2, 's', ''],
  edt: ['v', 'Densidad', 'Dos ejercicios durante 15 minutos. La próxima vez buscas más repeticiones.', 'Progresar con el tiempo fijo.', 3, 's', '']
};
const SE_G = { b: 'Básicas', p: 'Cambia el peso', d: 'Pausas cortas', j: 'Juntan ejercicios', r: 'Cambia la repetición', v: 'Mucho volumen o reloj' };
const SE_EV = { c: 'Comprobada', p: 'Poca evidencia', s: 'Solo práctica', m: 'Resultados mixtos' }, SE_T = ['', 'Cansa poco', 'Cansa medio', 'Cansa mucho'];
const SE_M = [['y', 'Para ti'], ['m', 'Músculo'], ['f', 'Fuerza'], ['t', 'Menos tiempo'], ['r', 'Rematar'], ['k', 'Técnica'], ['*', 'Todas']];
const SE_JOIN = ['sup', 'comp', 'pre', 'post', 'tri'], SE_SEG = ['dset', 'rp', 'myo', 's37', 'clu', 's61225', 'x21'], SE_ODD = ['s37', 'clu', 'x21', 'fst', 'x88', 'esc', 'pausa', 'lenta', 'media'];
/* Con estos la última serie es la especial; las demás quedan normales. */
const SE_LAST = ['fallo', 'amrap', 'dset', 'rp', 'parc', 's61225'];
[['dset', '↓', 'DESC'], ['rp', 'P', 'PAUSA'], ['myo', 'M', 'MYO'], ['s37', '37', '3-7'], ['clu', 'K', 'CLUSTER'], ['s61225', '6', '6-12-25'], ['x21', '21', '21'], ['parc', '½', 'PARC'], ['amrap', '+', 'AMRAP']].forEach(([k, c, sh]) => { RG_TY[k] = [c, SE[k][1], SE[k][3]]; TECHNIQUES[k] = { name: SE[k][1], short: sh, text: SE[k][2] + ' ' + SE[k][3] }; });
RG_TY.normal[2] = SE.rectas[3]; RG_TY.fallo[2] = 'Sigues hasta no poder otra bien hecha'; RG_TY.drop = ['D', 'Bajada suelta', 'Una serie con menos peso, pegada a la anterior']; RG_TY.forced[2] = SE.forz[3]; RG_TY.neg[2] = SE.neg[3];

/* ---------- Armar los números ---------- */
/** Tramos de una serie. w en la unidad del ejercicio. t = segundos antes de ese tramo. */
function seSeg(k, w, r, ex) {
  const st = stepFor(ex, unitFor(ex)), W = f => w > 0 ? Math.max(st, Math.round(w * f / st) * st) : 0, low = (a, b) => w > 0 ? Math.min(W(a), Math.max(st, b - st)) : 0;
  if (k === 'dset') { const a = low(0.8, w), c = low(0.64, a); return [[w, r, 0], [a, 6, 0], [c, 6, 0]]; }
  if (k === 'rp') return [[w, r, 0], [w, Math.max(2, Math.round(r * 0.4)), 15], [w, Math.max(2, Math.round(r * 0.3)), 15]];
  if (k === 'myo') return [[w, r, 0], [w, 4, 12], [w, 4, 12], [w, 4, 12], [w, 4, 12]];
  if (k === 's37') return [3, 4, 5, 6, 7].map((n, i) => [w, n, i ? 15 : 0]); if (k === 'clu') return [0, 20, 20].map(t => [w, 4, t]);
  if (k === 's61225') { const a = low(0.8, w), c = low(0.55, a); return [[w, 6, 0], [a, 12, 0], [c, 25, 0]]; } if (k === 'x21') return [[w, 7, 0], [w, 7, 0], [w, 7, 0]]; return null;
}
const SE_LAB = { x21: ['De abajo a la mitad', 'De la mitad arriba', 'Completas'], dset: ['Cerca del fallo', 'Baja el peso y sigue', 'Última bajada'], myo: ['Deja 1 en reserva'], s61225: ['Pesadas', 'Medias', 'Ligeras'] };
/** Filas del esquema: [reps, reserva, descanso, ajuste]. El peso sale de tu marca con esas reps y esa reserva. */
const SE_ROWS = {
  doce: [[12, 2, 90], [12, 2, 90], [12, 2, 90]], x55: [[5, 2, 120, 0.85], [5, 2, 120, 0.93], [5, 2, 150], [5, 2, 150], [5, 2, 150]], rampa: [[5, 1, 90, 0.7], [5, 1, 90, 0.8], [5, 1, 120, 0.88], [5, 1, 150, 0.95], [5, 1, 150]],
  tope: [[3, 1, 180], [9, 2, 120], [9, 2, 120], [9, 2, 120]], unica: [[10, 0, 120]], asc: [[12, 3, 90], [10, 2, 90], [8, 2, 120], [6, 1, 120]], desc: [[6, 1, 120], [8, 1, 120], [10, 1, 90], [12, 1, 90]], doble: [[10, 3, 90], [8, 2, 120], [6, 1, 120], [8, 2, 120], [10, 2, 90]], trunc: [[12, 3, 90], [10, 2, 90], [8, 1, 120], [12, 1, 90]],
  ondas: [[7, 2, 120], [5, 2, 120], [3, 2, 150], [7, 2, 120, 1.03], [5, 2, 120, 1.03], [3, 2, 150, 1.03]], contr: [[2, 1, 120], [6, 2, 120], [2, 1, 120], [6, 2, 120]], myo: [[15, 1, 120]], s37: [[12, 0, 150], [12, 0, 150]], clu: [[7, 0, 150], [7, 0, 150], [7, 0, 150]], fst: Array(7).fill([10, 2, 30, 0.85]), x21: [[12, 1, 90, 0.7], [12, 1, 90, 0.7]],
  pausa: [[10, 2, 90, 0.9], [10, 2, 90, 0.9], [10, 2, 90, 0.9]], lenta: [[10, 2, 90, 0.9], [10, 2, 90, 0.9], [10, 2, 90, 0.9]], media: [[8, 2, 90, 0.75], [8, 2, 90, 0.75], [8, 2, 90, 0.75]], x10: Array(10).fill([10, 4, 120]), x88: Array(8).fill([8, 8, 30]), esc: [2, 4, 6, 8, 10].map(n => [n, 3, 30]), r24: Array(6).fill([4, 2, 120])
};
const SE_TY = { myo: 'myo', s37: 's37', clu: 'clu', x21: 'x21' }, seReal = { s37: 25, clu: 12, x21: 21 };   // repeticiones que de verdad se hacen
const seTot = l => l.sp ? l.sp.split('-').reduce((a, x) => a + Number(x), 0) : l.r;   // en 3-7, cluster y 21, lift.r es el tramo más largo: así nadie lo toma por récord
/** Tu referencia: la última vez con ese mismo tipo; si no hay, tu última vez normal. */
function seRef(s, name, reps, k) {
  const u = unitFor(name), L = liftsOf(name).filter(l => l.st === k && l.sid !== s.id), d = L.reduce((a, l) => l.date > a ? l.date : a, ''), A = L.filter(l => l.date === d).sort((a, b) => a.t - b.t), R = SE_ROWS[k], st = stepFor(name, u);
  if (A.length && R) { const w = fromKg(A[0].w, u), ok = A.length >= R.length && A.every((l, i) => !R[i] || seTot(l) >= (seReal[k] || R[i][0])), up = ok && w > 0 && st / w <= 0.1001; return { w0: roundTo(w + (up ? st : 0), st), why: ok ? up ? 'La última vez completaste todo: sube un escalón.' : w > 0 ? 'Completaste todo, pero el siguiente peso es mucho salto. Repítelo con buena técnica.' : '' : 'Mismo peso que la última vez, hasta completar todas.' }; }
  const g = suggestion(name, reps, s.id); return g && g.a.w > 0 ? { e1: fromKg(g.last.top.w, u) * (1 + (g.last.top.r + Math.min(4, g.last.top.rir == null ? 2 : g.last.top.rir)) / 30), why: '' } : { why: ['corporal', 'fija'].includes(exInfo(name).e) ? '' : 'Pon tu peso en la primera y las demás se calculan.' };
}
/** q: peso de cada fila contra la primera. Si cambias una, las siguientes se acomodan. */
function seBuild(s, i, k, mode) {
  const e = sessionExercises(s)[i], name = e[0], st = stepFor(name, unitFor(name)), off = rgSets(s, name).length, R = SE_ROWS[k], F = ([r, x, , f]) => (f || 1) / (1 + (r + x) / 30);
  if (SE_LAST.includes(k)) return { k, ex: name, off, last: k, all: mode === 'all' ? 1 : 0, n: mode === 'all' ? off + 1 : Math.max(e[1], off + 1) };
  const ref = seRef(s, name, e[2], k), f0 = F(R[0]), w0 = ref.w0 != null ? ref.w0 : ref.e1 ? roundTo(ref.e1 * f0, st) : exInfo(name).e === 'corporal' || exInfo(name).e === 'fija' ? 0 : null;
  return { k, ex: name, off, n: off + R.length, w0, why: ref.why, rows: R.map(x => [x[0], Math.min(4, x[1]), x[2], F(x) / f0]) };
}
/** Plan vigente del ejercicio i, o null. */
const seOn = (s, i) => { const P = s && s.st && s.st[i], e = P && sessionExercises(s)[i]; return e && e[0] === P.ex ? P : null; };
function seRow(P, sets, n) { if (P.last) return n === sets - 1 || P.all ? { ty: P.last } : null; const R = P.rows[n - P.off]; return R ? { r: R[0], rir: R[1], rest: R[2], q: R[3], ty: SE_TY[P.k] || 'normal' } : null; }

/* Las series que faltan, ya con el tipo elegido */
{ const a = rgPending; rgPending = function (s, e, i) {
  const P = seOn(s, i), D = (SESS_UI.draft || {})[i] || [], name = e[0], st = stepFor(name, unitFor(name)), done = rgSets(s, name); let L = a.apply(this, arguments);
  if (P && P.rows) {
    const qd = done.length > P.off ? P.rows[done.length - 1 - P.off] : null; let base = qd ? fromKg(done[done.length - 1].w, unitFor(name)) / qd[3] : P.w0, sh = P.why && P.w0 == null;
    L = L.map((v, p) => { const R = seRow(P, e[1], done.length + p), d = D[p] || {}; if (!R) return v; const w = d.w != null ? d.w : base == null ? '' : Math.max(base > 0 ? st : 0, roundTo(base * R.q, st)); if (d.w != null && num(d.w) != null) base = num(d.w) / R.q; return { w, r: d.r != null ? d.r : R.r, rir: d.rir != null ? d.rir : R.rir, ty: d.ty || R.ty, rest: R.rest, sh }; });
  } else if (P) L = L.map((v, p) => { const R = seRow(P, e[1], done.length + p), d = D[p] || {}; if (!R || d.ty) return v; return Object.assign({}, v, { ty: R.ty, rir: d.rir != null ? d.rir : ['fallo', 'amrap'].includes(R.ty) ? 0 : 1, r: d.r != null ? d.r : R.ty === 's61225' ? 6 : v.r, rest: 120 }); });
  return L.map((v, p) => { if (!SE_SEG.includes(v.ty)) return v; const d = D[p] || {}, w = num(v.w), g = d.seg && d.segW === String(v.w) ? d.seg : seSeg(v.ty, w == null ? 0 : w, seReal[v.ty] ? 0 : Number(v.r) || 1, name); if (seReal[v.ty] && !d.seg && num(d.r) > 0) { let x = num(d.r) - seReal[v.ty], n = g.length - 1; if (x > 0) g[n][1] += x; for (; x < 0 && n >= 0; n--) { const q = Math.min(g[n][1], -x); g[n][1] -= q; x += q; } while (g.length > 1 && !g[g.length - 1][1]) g.pop(); } return Object.assign({}, v, { seg: g, r: seReal[v.ty] ? g.reduce((a, x) => a + x[1], 0) : d.seg ? g[0][1] : v.r }); });
}; }
/** Lo que se agrega al guardar una serie. */
function seSave(s, i, v, set) {
  const P = seOn(s, i), u = unitFor(set.ex), k = P && (P.rows || v.ty === P.last) ? P.k : SE_SEG.includes(v.ty) ? v.ty : null; if (k && k !== 'rectas') set.st = k;
  if (v.seg) { const g = v.seg.map(x => [Math.round(toKg(x[0], u) * 1000) / 1000, x[1]]); if (seReal[v.ty]) { set.seg = g; set.sp = g.map(x => x[1]).join('-'); set.r = Math.max(...g.map(x => x[1])); } else if (g.length > 1) { g[0] = [set.w, set.r]; set.seg = g; } }
  if (SE_ODD.includes(k) || SE_ODD.includes(v.ty)) set.odd = 1; return set;
}
const seTxt = (v, u) => !v.seg ? '' : seReal[v.ty] ? `${v.seg.map(x => x[1]).join(', ').replace(/, (\d+)$/, ' y $1')} reps${v.seg[1][2] ? `, ${v.seg[1][2]} s entre cada grupo` : ' seguidas'}` : v.seg.slice(1).map(x => x[0] !== v.seg[0][0] ? `luego ${x[0]} ${u} × ${x[1]}` : `${x[2]} s y ${x[1]} más`).join(', ');

/* ---------- ¿Conviene aquí? ---------- */
/** Razón para pensarlo dos veces; nunca lo prohíbe. */
function seWarn(s, i, k) {
  const e = sessionExercises(s)[i], x = exInfo(e[0]), hard = SE[k][4] === 3 || SE_SEG.includes(k) && k !== 'clu'; if (!hard) return '';
  if (recentPain(e[0])) return 'Tuviste molestia en este ejercicio. Hoy mejor series normales.'; if (isDeload() || dlwActive() || s.adjust) return 'Hoy toca ir ligero. Déjala para otro día.';
  if (x.e === 'barra' && /sentad|bisagra/.test(x.p)) return 'Con barra libre no conviene llegar al fallo. Va mejor en máquina, polea o mancuernas.';
  const same = sessionExercises(s).findIndex((q, j) => j !== i && seOn(s, j) && SE[s.st[j].k][4] === 3 && exInfo(q[0]).g === x.g); if (same >= 0) return `Ya llevas una pesada para este músculo en ${sessionExercises(s)[same][0]}. Con una basta.`;
  const T = typeof rcTrend === 'function' ? rcTrend().lvl : ''; if (T === 'alto' || T === 'ojo') return 'Hay señales de cansancio esta semana. Hoy mejor una normal.'; if (isBeginner()) return 'Para empezar, las normales te dan casi lo mismo y se miden mejor.'; return '';
}
/** Tres que le quedan a este ejercicio, con tu meta y tu tiempo. */
function seForYou(s, i) {
  const e = sessionExercises(s)[i], x = exInfo(e[0]), iso = x.t !== 'c', arm = ['biceps', 'triceps'].includes(x.g), g = (DB.profile.plan || {}).goal, L = ['rectas'], calm = ['dset', 'myo'].some(k => seWarn(s, i, k));
  if (rgIsSec(e[2])) return L; if (isBeginner()) return L.concat('asc', 'doce'); if (calm) return L.concat('asc', iso ? 'doce' : 'x55'); if (s.tm || s.short) return L.concat(iso ? ['myo', arm ? 's37' : 'rp', 'sup'] : ['rp', 'sup']);
  if (hdDef()) return L.concat('sup', iso ? 'myo' : 'asc'); if (g === 'fuerza' && !iso) return L.concat('x55', 'tope', 'clu'); return L.concat(iso ? ['dset', arm ? 's37' : 'rp', 'myo'] : ['asc', 'tope', 'desc']);
}
const seCan = k => k === 'rectas' || SE_ROWS[k] || SE_LAST.includes(k) || SE_JOIN.includes(k);

/* ---------- Pantallas ---------- */
let SE_F = 'y';
function openSeries(s, i, keep) {
  const e = sessionExercises(s)[i], P = seOn(s, i), cur = P ? P.k : ssGroup(s, i).length > 1 ? 'sup' : 'rectas'; if (!keep) SE_F = 'y';
  const F = isSimple() ? SE_M.filter(x => 'y*'.includes(x[0])) : SE_M, K = SE_F === 'y' ? seForYou(s, i) : SE_F === '*' ? Object.keys(SE) : Object.keys(SE).filter(k => SE[k][6].includes(SE_F));
  const it = k => { const x = SE[k]; return `<button class="se-i ${k === cur ? 'on' : ''}" data-sek="${k}"><span class="grow"><b>${x[1]}</b><small>${x[3]}</small><em>${SE_T[x[4]]}${seCan(k) ? '' : ' · para leer'}</em></span>${k === cur ? ico('check', 20) : ico('chevron-right', 16)}</button>`; };
  openModal(`<div class="se"><h3>Tipo de serie</h3><p class="se-x">${esc(e[0])}</p><div class="se-f">${F.map(([k, n]) => `<button class="chip-btn ${k === SE_F ? 'on' : ''}" data-sef="${k}">${n}</button>`).join('')}</div>
    ${SE_F === '*' ? Object.keys(SE_G).map(g => `<div class="ds-h">${SE_G[g]}</div>${K.filter(k => SE[k][0] === g).map(it).join('')}`).join('') : K.map(it).join('')}
    <p class="small muted">Ninguna es mágica: con el mismo esfuerzo, casi todas dan un músculo parecido. Cambian el tiempo y lo que te cansas.</p><button class="ghost block" id="se-x">Cerrar</button></div>`, m => {
    $('#se-x', m).onclick = closeModal; $$('[data-sef]', m).forEach(b => b.onclick = () => { SE_F = b.dataset.sef; openSeries(s, i, 1); }); $$('[data-sek]', m).forEach(b => b.onclick = () => openSerie(s, i, b.dataset.sek));
    const on = $('.se-f .on', m); if (on) on.parentElement.scrollLeft = Math.max(0, on.offsetLeft - 120);
  });
}
/** Vista previa con los números de hoy. */
function sePrev(s, i, k, mode) {
  const e = sessionExercises(s)[i], u = unitFor(e[0]), T = JSON.parse(JSON.stringify(s)), D = SESS_UI.draft; if (k === 'rectas') { if (T.st) delete T.st[i]; } else { T.st = T.st || {}; T.st[i] = seBuild(s, i, k, mode); T.sets = T.sets || {}; T.sets[i] = T.st[i].n; }
  SESS_UI.draft = {}; try { return { n: rgPending(T, sessionExercises(T)[i], i), why: T.st && T.st[i] ? T.st[i].why : '', u }; } finally { SESS_UI.draft = D; }
}
function openSerie(s, i, k, mode) {
  const x = SE[k], e = sessionExercises(s)[i], P = seOn(s, i), on = P ? P.k === k : k === 'rectas', can = seCan(k) && !(rgIsSec(e[2]) && k !== 'rectas'), join = SE_JOIN.includes(k), two = SE_LAST.includes(k) && ['dset', 'rp', 's61225'].includes(k); mode = two ? mode || (P && P.k === k && P.all ? 'all' : s.tm ? 'all' : 'last') : null;
  const V = can && !join ? sePrev(s, i, k, mode) : null, warn = k === 'rectas' ? '' : seWarn(s, i, k), al = (DB.profile.se || {})[e[0]] === k, left = V ? V.n.length : 0;
  openModal(`<div class="se"><h3>${x[1]}</h3><div class="se-g"><div><small>Para qué sirve</small><p>${x[3]}</p></div><div><small>Cómo se hace</small><p>${x[2]}</p></div></div><p class="se-m">${SE_T[x[4]]} · ${SE_EV[x[5]]}</p>
    ${warn ? `<div class="status warn">${esc(warn)}</div>` : ''}${two ? `<div class="se-s"><button class="${mode === 'last' ? '' : 'secondary'}" data-sem="last">Solo la última</button><button class="${mode === 'all' ? '' : 'secondary'}" data-sem="all">En lugar de todas</button></div>` : ''}
    ${V && left ? `<div class="se-p"><b>Así te queda en ${esc(e[0])}</b>${V.n.map((v, n) => ({ v, n, key: [v.w, v.r, v.ty].join() })).reduce((a, q) => { const l = a[a.length - 1]; if (l && l.key === q.key) l.c++; else a.push(Object.assign(q, { c: 1 })); return a; }, []).map(q => `<div><span>${q.c > 1 ? q.c + ' × ' : ''}${q.v.w === '' ? '' : Number(q.v.w) ? `${q.v.w} ${V.u} × ` : ''}${q.v.r}${q.v.w === '' || !Number(q.v.w) ? ' reps' : ''}${q.v.ty === 'fallo' ? ' al fallo' : q.v.ty === 'amrap' ? ' o más' : q.v.ty === 'parc' ? ' y parciales' : ''}</span>${q.v.seg ? `<small>${seTxt(q.v, V.u)}</small>` : ''}</div>`).join('')}${V.why ? `<small>${esc(V.why)}</small>` : ''}</div>` : ''}
    ${!can ? `<p class="small muted">${rgIsSec(e[2]) ? 'Este ejercicio va por tiempo, así que aquí solo aplica la normal.' : 'Por ahora es para leer: FIERRO todavía no la guía. Puedes hacerla y anotar tus series.'}</p>` : on && !two ? '' : `<button class="block" id="sr-ok">${join ? 'Elegir con qué ejercicio' : k === 'rectas' ? 'Usar normales' : on ? 'Cambiar' : 'Usar hoy'}</button>`}
    ${can && !join && k !== 'rectas' ? `<label class="se-a"><span class="grow"><b>Siempre en este ejercicio</b><small>FIERRO revisa en 4 semanas si te sirvió</small></span><input type="checkbox" role="switch" id="sr-al" ${al ? 'checked' : ''}></label>` : ''}
    <button class="ghost block" id="sr-x">← Volver</button></div>`, m => {
    m.scrollTop = 0; $('#sr-x', m).onclick = () => openSeries(s, i, 1); $$('[data-sem]', m).forEach(b => b.onclick = () => openSerie(s, i, k, b.dataset.sem)); const ok = $('#sr-ok', m), a = $('#sr-al', m);
    if (a) a.onchange = () => { seAlways(e[0], k, a.checked); if (a.checked && !(seOn(s, i) || {}).k) { closeModal(); seUse(s, i, k, mode); } };
    if (ok) ok.onclick = () => { closeModal(); join ? openSuperset(s, i, () => keepScroll(() => renderSession(s))) : seUse(s, i, k, mode); };
  });
}
function seUse(s, i, k, mode) {
  const e = sessionExercises(s)[i], n = rgSets(s, e[0]).length, base = ((s.base || []).concat(s.extra || [])[i] || e)[1];
  coDo(s, k === 'rectas' ? 'Series normales' : SE[k][1] + ' en ' + e[0], () => { const old = s.st && s.st[i]; if (SESS_UI.draft) delete SESS_UI.draft[i]; s.sets = s.sets || {}; s.st = s.st || {};
    if (k === 'rectas') { delete s.st[i]; if (old) s.sets[i] = Math.max(1, n, old.was || base); return; } const P = seBuild(s, i, k, mode); P.was = old ? old.was : e[1]; s.st[i] = P; s.sets[i] = P.n; });
}
/** Elegir una para siempre en un ejercicio. Queda en FIERRO Intelligence para revisar si sirvió. */
function seAlways(n, k, on) { const Q = DB.profile.se = DB.profile.se || {}, S = fiS(), key = 'serie-' + n; if (on) Q[n] = k; else delete Q[n]; S.log = S.log.filter(e => !(e.k === key && !e.res)); if (on) S.log.push({ id: uid(), k: key, t: `${SE[k][1]} en ${n}`, at: todayStr(), due: 28, base: { ex: n, st: k }, d: ['La elegiste tú.'] }); saveData(); }
{ const a = fiEval; fiEval = function (e) {
  if (!/^serie-/.test(e.k)) return a.apply(this, arguments); if (e.res || todayStr() < addDays(e.at, e.due)) return null; const by = {}; liftsOf(e.base.ex).filter(l => l.st === e.base.st && l.date >= e.at).forEach(l => { const v = l.w ? l.w * (1 + seTot(l) / 30) : seTot(l); by[l.date] = Math.max(by[l.date] || 0, v); });
  const D = Object.keys(by).sort(); if (D.length < 4) return { v: 'nose', d: `Solo la hiciste ${D.length} ${D.length === 1 ? 'vez' : 'veces'}.` }; const p = (by[D[D.length - 1]] / by[D[0]] - 1) * 100; return p >= 1 ? { v: 'si', d: `Avanzaste ${fiP(p)} en ${D.length} sesiones.` } : p <= -2 ? { v: 'no', d: `Bajaste ${fiP(p)} en ${D.length} sesiones.` } : { v: 'nose', d: `Quedó casi igual en ${D.length} sesiones.` };
}; }

/* ---------- La guía: te lleva tramo por tramo ---------- */
let SEG = null;
function openGuia(s, i, p) {
  const v = rgPending(s, sessionExercises(s)[i], i)[p]; if (!v || !v.seg) return; if (num(v.w) == null) { toast('Escribe el peso'); const el = $(`#rgw-${i}-${p}`); if (el) el.focus(); return; }
  SEG = { s, i, p, ty: v.ty, seg: v.seg.map(x => x.slice()), at: 0, end: 0, out: [], w: String(v.w) }; stopRest(); const q = $('#snack'); if (q) q.classList.remove('show'); seDraw();
}
function seDraw() {
  const G = SEG; if (!G) return; const e = sessionExercises(G.s)[G.i], u = unitFor(e[0]), c = G.seg[G.at], wait = G.end > Date.now(), lb = (SE_LAB[G.ty] || [])[G.at] || (G.ty === 'rp' ? G.at ? 'Las que salgan bien' : 'Cerca del fallo' : G.ty === 'myo' ? 'Miniserie' : '');
  openModal(`<div class="se se-u"><div class="hx-eyebrow">${SE[G.ty][1]}</div><div class="se-d">${G.seg.map((_, n) => `<i class="${n < G.at ? 'on' : n === G.at ? 'now' : ''}"></i>`).join('')}</div>
    ${wait ? `<p class="se-k">Descansa. Sigue${c[1] === 1 ? '' : 'n'} ${c[1]}</p><div class="se-n" id="sg-t">${Math.ceil((G.end - Date.now()) / 1000)}</div><button class="secondary block" id="sg-sk">Ya estoy listo</button>`
      : `<p class="se-k">${c[0] ? `${c[0]} ${u}` : 'Con tu peso'}${lb ? ' · ' + lb : ''}</p><div class="se-c"><button class="secondary" data-sg="-1" aria-label="Una menos">−</button><div class="se-n">${c[1]}<small>reps</small></div><button class="secondary" data-sg="1" aria-label="Una más">+</button></div><button class="block" id="sg-ok">Listo</button>`}
    ${G.out.length ? '<button class="ghost block" id="sg-end">Terminar aquí y guardar</button>' : ''}<button class="ghost block" id="sg-x">Cancelar</button></div>`, m => {
    const f = (q, h) => { const b = $('#' + q, m); if (b) b.onclick = h; }; $$('[data-sg]', m).forEach(b => b.onclick = () => { c[1] = Math.max(1, Math.min(60, c[1] + Number(b.dataset.sg))); $('.se-n', m).firstChild.textContent = c[1]; });
    f('sg-ok', () => { G.out.push(c.slice()); G.at++; const n = G.seg[G.at]; vibrate(30); if (!n) return seEnd(); if (n[2]) { G.end = Date.now() + n[2] * 1000; seTick(); } seDraw(); }); f('sg-sk', () => { G.end = 0; seDraw(); }); f('sg-end', seEnd); f('sg-x', () => { SEG = null; closeModal(); });
  });
}
function seTick() { const G = SEG; if (!G || !G.end) return; const el = $('#sg-t'), l = Math.ceil((G.end - Date.now()) / 1000); if (!$('.se-u') && l < (G.seg[G.at] || [])[2] - 1) { SEG = null; return; } if (l <= 0) { G.end = 0; vibrate(400); rgBeep('rest'); return seDraw(); } if (el) el.textContent = l; setTimeout(seTick, 200); }
function seEnd() {
  const G = SEG; SEG = null; closeModal(); if (!G || activeSession() !== G.s) return; const o = G.out; rgDraft(G.i, G.p, { seg: o, segW: G.w, w: G.w, r: seReal[G.ty] ? o.reduce((a, x) => a + x[1], 0) : o[0][1] }); if (!rgLog(G.s, G.i, G.p)) keepScroll(() => renderSession(G.s));
}
/** Menos tiempo: el brazo con series más rápidas, en vez de quitar series. */
function seFast(s) { return sessionExercises(s).map((e, i) => ({ e, i, x: exInfo(e[0]) })).filter(q => q.x.t !== 'c' && ['biceps', 'triceps'].includes(q.x.g) && ['polea', 'maq', 'manc'].includes(q.x.e) && !seOn(s, q.i) && ssGroup(s, q.i).length < 2 && !rgSets(s, q.e[0]).length && !rgIsSec(q.e[2]) && !seWarn(s, q.i, 'dset')).filter((q, n, L) => L.findIndex(z => z.x.g === q.x.g) === n).map(q => [q.i, q.x.g === 'biceps' ? 's37' : 'dset', q.e[0]]); }

window.addEventListener('load', () => {
  const ec = exerciseCard; exerciseCard = function (s, e, i) {
    let h = ec.apply(this, arguments); const P = seOn(s, i); if (P) h = h.replace(/<div class="ex-meta">[\s\S]*?<\/div>/, `<div class="ex-meta">${SE[P.k][1]} · ${e[1]} ${e[1] === 1 ? 'serie' : 'series'}</div>`); if (P && P.rows) h = h.replace(/<div class="rg-goal">[\s\S]*?<\/span><\/div>/, ''); if (!h.includes('class="rg-tools"')) return h; const L = rgPending(s, e, i), v = L[0], u = unitFor(e[0]), sg = v && v.seg, ss = ssGroup(s, i).length > 1;
    const x = P ? SE[P.k] : ss ? SE.sup : SE.rectas, hint = sg ? seTxt(v, u) : P ? P.last && v && v.ty !== P.last ? 'Toca en la última serie' : x[2] : 'Cambiar y ver para qué sirve cada una';
    return h.replace('<div class="rg-tools">', `<div class="se-b ${P ? 'on' : ''}"><button class="se-o" data-seo="${i}">${ico('layers', 20)}<span class="grow"><b>${P || ss ? x[1] : 'Tipo de serie: normal'}</b><small>${esc(hint)}</small></span>${sg ? '' : ico('chevron-right', 16)}</button>${sg ? `<button class="se-go" data-seg="${i}">${ico('play', 15)}Guíame</button>` : ''}</div><div class="rg-tools">`);
  };
  const rt = rgTable; rgTable = function (s, e) { let h = rt.apply(this, arguments); rgSets(s, e[0]).filter(l => l.seg || l.sp).forEach(l => { const u = unitFor(e[0]); let z, k = h.indexOf(`data-rgx="${l.id}|`); if (k > 0 && l.sp) h = h.slice(0, h.lastIndexOf('<div class="rg-r', k)) + h.slice(h.lastIndexOf('<div class="rg-r', k)).replace(`repeticiones">${l.r}</button>`, `repeticiones">${seTot(l)}</button>`); z = h.indexOf('</div>', h.indexOf(`data-rgx="${l.id}|`)); if (k > 0) h = h.slice(0, z + 6) + `<div class="se-l">${l.sp ? l.sp.split('-').join(', ') + ' reps' : l.seg.slice(1).map(q => `+ ${Math.abs(q[0] - l.w) > 0.01 ? rgW(q[0], u) + ' × ' : ''}${q[1]}`).join('  ')}</div>` + h.slice(z + 6); }); return h; };
  const rs = renderSession; renderSession = function (s) { const r = rs.apply(this, arguments), v = $('#view-train'); $$('[data-seo]', v).forEach(b => b.onclick = () => openSeries(s, Number(b.dataset.seo))); $$('[data-seg]', v).forEach(b => b.onclick = () => openGuia(s, Number(b.dataset.seg), 0)); return r; };
  /* Vienes de una serie con otras repeticiones: se convierte a tu rango en vez de pedirte una más con ese peso */
  const sg = suggestion; suggestion = function (n, reps) { const r = sg.apply(this, arguments); if (!r || !r.last || !r.last.sets.some(x => x.st) || r.last.back || isDeload()) return r; const [lo, hi] = repRange(reps), t = r.last.top; if (t.r >= lo - 1 && t.r <= hi + 3 || !t.w) return r; const u = r.u, st = stepFor(n, u), q = Math.round((lo + hi) / 2), w = Math.max(st, Math.floor(fromKg(t.w, u) * (1 + (t.r + Math.min(4, t.rir == null ? 2 : t.rir)) / 30) / (1 + (q + 2) / 30) / st) * st); return Object.assign({}, r, { a: { w, r: q }, b: null, why: `La última vez hiciste ${SE[(r.last.sets.find(x => x.st) || {}).st][1].toLowerCase()}. Este peso equivale para ${q} repeticiones.` }); };
  const cd = coDelSet; coDelSet = function (s, i, p) { const P = seOn(s, i), n = P && rgSets(s, P.ex).length; if (P && P.rows && p != null && sessionExercises(s)[i][1] > 1) { const a = coDo; coDo = function (x, m, f) { return a(x, m, () => { f(); s.st[i].rows.splice(n + p - P.off, 1); }); }; try { return cd.apply(this, arguments); } finally { coDo = a; } } return cd.apply(this, arguments); };
  const sS = startSession; startSession = function () { const r = sS.apply(this, arguments), s = activeSession(), Q = DB.profile.se || {}; if (s && !s.adjust && !s.short && !dlwActive()) { sessionExercises(s).forEach((e, i) => { const k = Q[e[0]]; if (!k || !seCan(k) || (s.st || {})[i] || rgSets(s, e[0]).length || rgIsSec(e[2])) return; const P = seBuild(s, i, k); P.was = e[1]; (s.st = s.st || {})[i] = P; (s.sets = s.sets || {})[i] = P.n; }); saveData(); } return r; };
  const ot = openTime; openTime = function (s) { const r = ot.apply(this, arguments), F = seFast(s), x = $('#rt-x'); if (F.length && x) { x.insertAdjacentHTML('beforebegin', `<button class="kit-item" id="se-fast" style="width:100%">${ico('zap', 20)}<span class="grow"><b>Brazo en menos tiempo</b><small>${F.map(f => `${SE[f[1]][1].replace(' (drop set)', '')} en ${esc(f[2])}`).join(' y ')}</small></span>${ico('chevron-right', 16)}</button>`); $('#se-fast').onclick = () => { closeModal(); coDo(s, 'Listo: brazo con series rápidas', () => { s.st = s.st || {}; s.sets = s.sets || {}; F.forEach(([i, k]) => { const P = seBuild(s, i, k, 'all'); P.was = sessionExercises(s)[i][1]; s.st[i] = P; s.sets[i] = P.n; }); }); }; } return r; };
});
