'use strict';
/* =====================================================================
 *  61.0 · Lo que dice la evidencia (PDF "FIERRO: qué dice la evidencia", 30 dic 2026)
 *  1. Plan de 6 semanas: 5 de carga con esfuerzo creciente (3, 3, 2, 2 y 1 reps en reserva) y 1 de descarga.
 *     10 series por músculo y 2 veces por semana salen de la guía ACSM 2026; los ejercicios, el reparto y las
 *     repeticiones en reserva son criterio propio, y así se dice en la app.
 *  2. Qué comió Aaron Taylor-Johnson para Kraven (prensa; el menú exacto no se publicó).
 *  3. Seguridad: sin déficit para menores ni con peso bajo, por cualquier camino de la app.
 *  Los pesos tras la descarga, el salto de peso y la descarga programada viven en app.js y cargadescarga.js.
 * ===================================================================== */
ROUTINES.base6 = {
  name: 'Torso y pierna · plan de 6 semanas',
  desc: 'Para quien ya entrena 4 días. Cinco semanas de carga y una de descarga. Cada músculo grande recibe unas 10 series, repartidas en 2 días. El peso casi no cambia: cada semana buscas una repetición más y te acercas un poco al fallo. Las series y los días salen de la guía ACSM 2026; los ejercicios y el esfuerzo de cada semana son criterio nuestro. Si hoy haces más series y te recuperas bien, sigue con tu número.',
  days: [
    { id: 'b1', name: 'Día 1 · Torso A', ex: [
      ['Press banca con barra', 3, '8–12', 150], ['Remo con barra', 3, '8–12', 150], ['Press inclinado con mancuernas', 2, '8–12', 120], ['Jalón al pecho', 2, '8–12', 120],
      ['Elevaciones laterales', 3, '8–12', 75], ['Curl con barra de pie', 2, '8–12', 75], ['Extensión de tríceps en polea', 2, '8–12', 75]] },
    { id: 'b2', name: 'Día 2 · Pierna A', ex: [
      ['Sentadilla con barra', 3, '8–12', 180], ['Peso muerto rumano', 3, '8–12', 150], ['Prensa 45°', 2, '8–12', 150], ['Curl femoral sentado', 2, '8–12', 90], ['Elevación de talones de pie', 4, '8–12', 75]] },
    { id: 'b3', name: 'Descanso', rest: true, ex: [] },
    { id: 'b4', name: 'Día 3 · Torso B', ex: [
      ['Press inclinado con barra', 3, '8–12', 150], ['Dominadas / chin-ups', 3, '8–12', 150], ['Aperturas en máquina / polea', 2, '8–12', 90], ['Remo en polea agarre estrecho', 2, '8–12', 120],
      ['Elevaciones laterales', 3, '8–12', 75], ['Curl martillo', 2, '8–12', 75], ['Press francés', 2, '8–12', 75]] },
    { id: 'b5', name: 'Día 4 · Pierna B', ex: [
      ['Prensa 45°', 3, '8–12', 150], ['Curl femoral tumbado', 3, '8–12', 90], ['Extensión de cuádriceps', 2, '8–12', 90], ['Peso muerto rumano', 2, '8–12', 150], ['Elevación de talones sentado', 4, '8–12', 75]] },
    { id: 'b6', name: 'Descanso · camina 20–30 min', rest: true, ex: [] },
    { id: 'b7', name: 'Descanso', rest: true, ex: [] }
  ]
};
ROUTINE_ICO.base6 = '📈'; ROUTINE_LEVEL.base6 = 'Intermedio';
const B6_RIR = [3, 3, 2, 2, 1];
/** Activo tal cual o copiado a tu semana (aunque lo hayas editado). */
const b6On = () => DB.profile.routine === 'base6' || (DB.profile.routine === 'custom' && (DB.plan || []).some(id => { const w = id && workoutById(id); return w && w.from === 'base6'; }));
/** Semana del ciclo (1 a 5; más de 5 = ya toca descarga). Vuelve a 1 al terminar una descarga. */
function b6Week() {
  if (!b6On()) return null; const p = DB.profile, end = dlwLastEnd(); if (!p.b6) p.b6 = todayStr();
  const from = end && addDays(end, 1) > p.b6 ? addDays(end, 1) : p.b6; return Math.floor(Math.max(0, daysBetween(weekKey(from), todayStr())) / 7) + 1;
}
const b6Rir = () => b6On() ? (dlwActive() ? 4 : B6_RIR[Math.min(5, b6Week()) - 1]) : null;
const b6Text = () => { const w = b6Week(), r = b6Rir(); return dlwActive() ? 'Descarga: deja 4 repeticiones o más en reserva.' : `Semana ${Math.min(5, w)} de 5: deja ${r} ${r === 1 ? 'repetición' : 'repeticiones'} en reserva.`; };

/* ---------- Aaron Taylor-Johnson en "Dietas de película" ---------- */
CD.push({ id: 'taylor', n: 'Aaron Taylor-Johnson', rol: 'Kraven', ico: '🦁',
  meta: 'Entrenador: David Kingsbury. Primero ganó músculo y luego bajó grasa un par de meses. Comida entera y fácil de digerir.',
  kcal: 'no hay cifra oficial',
  reglas: ['Más o menos un tercio de sus calorías de proteína, un tercio de carbohidratos y un tercio de grasa.', 'No contaban calorías: más comida los días de mucha actividad, menos los tranquilos.', 'Huevo, res, pescado, pollo, papa, fruta, arroz blanco y miel.', '⚠️ No copies lo demás: para Bullet Train hizo keto muy estricta y se desmayó en el set, y las 500 kcal al día fueron para verse desnutrido en Werwulf. Él mismo lo desaconsejó.'],
  fuente: 'Men\'s Health y Fitbook, entrevistas a su entrenador. Dieron los alimentos y la proporción, no un menú: los platillos los armó FIERRO con eso.',
  menu: {
    des: { n: 'Huevos con papa y fruta', src: 'rec', i: [['huevo', 200, '4 piezas'], ['papa', 200], ['fresa', 120]], pasos: ['Cuece o dora la papa en cubos.', 'Agrega los huevos y revuelve.', 'Fruta aparte.'], why: 'Tres de los alimentos que nombró su entrenador, en un solo plato.' },
    ent: { n: 'Plátano con miel y huevos duros', src: 'rec', i: [['platano', 118], ['miel', 10], ['huevo', 100, '2 piezas']], pasos: ['Cuece los huevos 10 min.', 'Plátano con un chorrito de miel.'], why: 'Energía rápida y algo de proteína entre comidas.' },
    com: { n: 'Bistec con arroz blanco', src: 'rec', i: [['bistec', 200], ['arroz', 180], ['aguacate', 60]], pasos: ['Bistec a la plancha.', 'Sirve con arroz blanco y aguacate.'], why: 'Res y arroz blanco: caen ligero antes de entrenar.' },
    entr: { n: 'Pollo con arroz y miel', src: 'rec', i: [['pollo', 150], ['arroz', 150], ['miel', 10], ['aceite', 8]], pasos: ['Pollo en trozos a la sartén.', 'Un toque de miel al final y arroz blanco.'], why: 'Proteína y carbohidrato fácil de digerir alrededor de las pesas.' },
    cen: { n: 'Salmón con papa', src: 'rec', i: [['salmon', 180], ['papa', 200], ['aceite', 5]], pasos: ['Hornea la papa en gajos 30 min.', 'Agrega el salmón los últimos 12–15 min.'], why: 'Pescado y papa, de su lista.' }
  } });

/* ---------- Seguridad: sin déficit para menores ni con peso bajo ---------- */
const svBmi = () => { const h = Number(DB.profile.height) / 100, kg = currentWeight(); return h > 1 && kg ? kg / (h * h) : null; };
/** Aquí no se usa un déficit aunque ya estuviera elegido. (Para empezar uno nuevo la regla es más amplia: pzCanLose.) */
const svHard = () => !pzAdult() || (svBmi() != null && svBmi() < 18.5);
const SV_ED = 'Si has tenido un trastorno de la alimentación, o contar calorías te hace sentir mal, no empieces un déficit por tu cuenta: habla con un profesional.';
window.addEventListener('load', () => {
  const ni = nInputs; nInputs = function () { const x = ni.apply(this, arguments); return x && x.mode === 'definicion' && svHard() ? Object.assign({}, x, { mode: 'mantener' }) : x; };
  const no = () => !pzCanLose(), say = () => setTimeout(() => toast(pzAdult() ? 'Con tu peso de hoy no te conviene bajar: te puse en mantenimiento' : 'A tu edad no toca hacer déficit: te puse en mantenimiento'), 900);
  const ns = nStartPhase; nStartPhase = function (mode, why) { if (mode === 'definicion' && no()) { say(); mode = 'mantener'; } return ns.call(this, mode, why); };
  const sp = tpSetPhase; tpSetPhase = function (ph, why) { if (ph === 'definicion' && no()) { say(); ph = 'mant'; } return sp.call(this, ph, why); };
  const te = tpEnable; tpEnable = function (goal, ph, prio) { if (goal === 'fisico' && ph === 'definicion' && no()) { say(); ph = 'mant'; } return te.call(this, goal, ph, prio); };
  const nh = nuHoyTop; nuHoyTop = function () { const h = nh.apply(this, arguments); return DB.profile.phase === 'definicion' && svHard() ? h + `<p class="small muted">${pzAdult() ? 'Tu peso está bajo para tu estatura' : 'A tu edad no toca hacer déficit'}: tus calorías son para mantenerte.</p>` : h; };
  /* Plan de 6 semanas */
  const rt = render; render = function () { if (b6On()) { if (!DB.profile.b6) { DB.profile.b6 = todayStr(); saveData(); } } else if (DB.profile.b6) { delete DB.profile.b6; saveData(); } return rt.apply(this, arguments); };
  const sg = suggestion; suggestion = function () { const r = sg.apply(this, arguments); if (r && b6On()) r.why = b6Text() + (dlwActive() ? '' : ' ' + r.why); return r; };
  COACHES.base6 = { get tag() { return b6On() ? 'Plan de 6 semanas · ' + (dlwActive() ? 'descarga' : 'semana ' + Math.min(5, b6Week())) : 'Plan de 6 semanas'; }, ico: '📈', ex: {},
    tips: ['Cada semana busca una repetición más con el mismo peso. Al llegar a 12 en todas las series, sube el peso y vuelve a 8.', 'Si una semana no puedes subir, repite la anterior.', 'Dos semanas seguidas rindiendo menos, o molestias en las articulaciones: adelanta la descarga.', 'Después de descargar deberías igualar la semana 5 en una o dos semanas. Si no, quita 2 series por semana a ese músculo.'] };
  COACH_NAMES.base6 = 'FIERRO'; ROUTINE_COACH.base6 = 'base6';
  const sc = sessionCoach; sessionCoach = function (s) { const r = sc.apply(this, arguments); return r || !s || s.routine !== 'custom' || !b6On() ? r : 'base6'; };
});
