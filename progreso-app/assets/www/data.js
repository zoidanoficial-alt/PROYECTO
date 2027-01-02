'use strict';
/*
 * Contenido de la app: ejercicios, rutinas, nutrición, suplementos, hábitos y
 * mentalidad. Resumido de los libros que compartió el usuario (estilo "Get The
 * Pump", Arnold Schwarzenegger, Marc McLean y Jeff Olson) más el plan inicial.
 */

/* ------------------------------------------------------------------ *
 *  Ejercicios
 *  [nombre, grupo, tipo (c = compuesto, a = aislamiento), patrón, equipo, ¿Planet Fitness?, ícono]
 *  El patrón agrupa ejercicios intercambiables (para sustituir una máquina ocupada).
 *  El equipo decide la unidad por defecto: máquinas y poleas en lb, como sus placas.
 * ------------------------------------------------------------------ */
const EX_LIST = [
  // Sentadilla / prensa
  ['Sentadilla con barra', 'pierna', 'c', 'sentadilla', 'barra', 0, 'squat'],
  ['Sentadilla en Smith', 'pierna', 'c', 'sentadilla', 'smith', 1, 'squat'],
  ['Hack squat', 'pierna', 'c', 'sentadilla', 'maq', 0, 'squat'],
  ['Prensa 45°', 'pierna', 'c', 'sentadilla', 'maq', 0, 'legpress'],
  ['Prensa de piernas (máquina)', 'pierna', 'c', 'sentadilla', 'maq', 1, 'legpress'],
  ['Sentadilla goblet con mancuerna', 'pierna', 'c', 'sentadilla', 'manc', 1, 'squat'],
  ['Zancadas / split squat búlgaro', 'pierna', 'c', 'zancada', 'manc', 1, 'lunge'],
  ['Zancadas en Smith', 'pierna', 'c', 'zancada', 'smith', 1, 'lunge'],
  ['Extensión de cuádriceps', 'pierna', 'a', 'ext-cuad', 'maq', 1, 'legext'],
  // Bisagra / femoral / glúteo
  ['Peso muerto', 'espalda', 'c', 'bisagra', 'barra', 0, 'hinge'],
  ['Peso muerto rumano', 'femoral', 'c', 'bisagra', 'manc', 1, 'hinge'],
  ['Peso muerto rumano en Smith', 'femoral', 'c', 'bisagra', 'smith', 1, 'hinge'],
  ['Hip thrust', 'gluteo', 'c', 'gluteo', 'smith', 1, 'hipthrust'],
  ['Patada de glúteo (máquina)', 'gluteo', 'a', 'gluteo', 'maq', 1, 'hipthrust'],
  ['Curl femoral tumbado', 'femoral', 'a', 'curl-fem', 'maq', 0, 'legcurl'],
  ['Curl femoral sentado', 'femoral', 'a', 'curl-fem', 'maq', 1, 'legcurl'],
  ['Abductor (máquina)', 'gluteo', 'a', 'abductor', 'maq', 1, 'abduct'],
  ['Aductor (máquina)', 'pierna', 'a', 'aductor', 'maq', 1, 'abduct'],
  ['Hiperextensiones', 'espalda', 'a', 'lumbar', 'maq', 0, 'backext'],
  ['Extensión de espalda (máquina)', 'espalda', 'a', 'lumbar', 'maq', 1, 'backext'],
  // Pecho
  ['Press banca con barra', 'pecho', 'c', 'empuje-h', 'barra', 0, 'bench'],
  ['Press banca con mancuernas', 'pecho', 'c', 'empuje-h', 'manc', 1, 'bench'],
  ['Press banca en Smith', 'pecho', 'c', 'empuje-h', 'smith', 1, 'bench'],
  ['Chest press (máquina)', 'pecho', 'c', 'empuje-h', 'maq', 1, 'bench'],
  ['Hammer Strength press', 'pecho', 'c', 'empuje-h', 'maq', 0, 'bench'],
  ['Press inclinado con barra', 'pecho', 'c', 'empuje-inc', 'barra', 0, 'incline'],
  ['Press inclinado con mancuernas', 'pecho', 'c', 'empuje-inc', 'manc', 1, 'incline'],
  ['Press inclinado en Smith', 'pecho', 'c', 'empuje-inc', 'smith', 1, 'incline'],
  ['Fondos en paralelas (con lastre)', 'pecho', 'c', 'fondos', 'fija', 0, 'dip'],
  ['Fondos asistidos (máquina)', 'pecho', 'c', 'fondos', 'maq', 1, 'dip'],
  ['Aperturas con mancuernas', 'pecho', 'a', 'apertura', 'manc', 1, 'fly'],
  ['Aperturas en máquina / polea', 'pecho', 'a', 'apertura', 'maq', 1, 'fly'],
  ['Pec deck (aperturas en máquina)', 'pecho', 'a', 'apertura', 'maq', 1, 'fly'],
  ['Cruces en polea', 'pecho', 'a', 'apertura', 'polea', 1, 'fly'],
  // Espalda
  ['Remo con barra', 'espalda', 'c', 'remo', 'barra', 0, 'row'],
  ['Remo con mancuerna', 'espalda', 'c', 'remo', 'manc', 1, 'row'],
  ['Remo inclinado con mancuernas', 'espalda', 'c', 'remo', 'manc', 1, 'row'],
  ['Remo en Smith', 'espalda', 'c', 'remo', 'smith', 1, 'row'],
  ['Remo sentado (máquina)', 'espalda', 'c', 'remo', 'maq', 1, 'seatedrow'],
  ['Remo en polea agarre estrecho', 'espalda', 'c', 'remo', 'polea', 1, 'seatedrow'],
  ['Remo a una mano en polea', 'espalda', 'c', 'remo', 'polea', 1, 'seatedrow'],
  ['Jalón al pecho', 'espalda', 'c', 'jalon', 'maq', 1, 'pulldown'],
  ['Dominadas / chin-ups', 'espalda', 'c', 'jalon', 'fija', 0, 'pullup'],
  ['Dominadas asistidas (máquina)', 'espalda', 'c', 'jalon', 'maq', 1, 'pullup'],
  // Hombro
  ['Press militar con barra', 'hombro', 'c', 'empuje-v', 'barra', 0, 'ohp'],
  ['Press militar con mancuernas', 'hombro', 'c', 'empuje-v', 'manc', 1, 'ohp'],
  ['Press militar en Smith', 'hombro', 'c', 'empuje-v', 'smith', 1, 'ohp'],
  ['Shoulder press (máquina)', 'hombro', 'c', 'empuje-v', 'maq', 1, 'ohp'],
  ['Press de hombro Hammer Strength', 'hombro', 'c', 'empuje-v', 'maq', 0, 'ohp'],
  ['Remo al cuello', 'hombro', 'c', 'remo-cuello', 'manc', 1, 'curl'],
  ['Elevaciones laterales', 'hombro', 'a', 'elev-lat', 'manc', 1, 'lateral'],
  ['Elevaciones laterales sentado', 'hombro', 'a', 'elev-lat', 'manc', 1, 'lateral'],
  ['Elevaciones laterales en polea', 'hombro', 'a', 'elev-lat', 'polea', 1, 'lateral'],
  ['Elevaciones frontales', 'hombro', 'a', 'elev-front', 'manc', 1, 'lateral'],
  ['Pájaro posterior (reverse pec deck)', 'hombro', 'a', 'deltoide-post', 'maq', 1, 'reardelt'],
  ['Pájaros con mancuernas', 'hombro', 'a', 'deltoide-post', 'manc', 1, 'reardelt'],
  ['Face pull', 'hombro', 'a', 'deltoide-post', 'polea', 1, 'seatedrow'],
  // Brazos
  ['Press banca agarre cerrado', 'triceps', 'c', 'triceps-c', 'barra', 0, 'bench'],
  ['Curl con barra de pie', 'biceps', 'a', 'curl', 'barra', 1, 'curl'],
  ['Curl inclinado con mancuernas', 'biceps', 'a', 'curl', 'manc', 1, 'curl'],
  ['Curl predicador', 'biceps', 'a', 'curl', 'maq', 0, 'curl'],
  ['Curl martillo', 'biceps', 'a', 'curl', 'manc', 1, 'curl'],
  ['Curl de bíceps (máquina)', 'biceps', 'a', 'curl', 'maq', 1, 'curl'],
  ['Curl en polea', 'biceps', 'a', 'curl', 'polea', 1, 'curl'],
  ['Extensión de tríceps en polea', 'triceps', 'a', 'triceps', 'polea', 1, 'triceps'],
  ['Extensión de tríceps (máquina)', 'triceps', 'a', 'triceps', 'maq', 1, 'triceps'],
  ['Press francés', 'triceps', 'a', 'triceps', 'manc', 1, 'triceps'],
  // Pantorrilla y abdomen
  ['Elevación de talones de pie', 'pantorrilla', 'a', 'pantorrilla', 'smith', 1, 'calf'],
  ['Elevación de talones sentado', 'pantorrilla', 'a', 'pantorrilla', 'maq', 0, 'calf'],
  ['Elevación de talones en prensa', 'pantorrilla', 'a', 'pantorrilla', 'maq', 1, 'calf'],
  ['Donkey calf raise', 'pantorrilla', 'a', 'pantorrilla', 'corporal', 0, 'calf'],
  // En casa / poco equipo
  ['Lagartijas', 'pecho', 'c', 'empuje-h', 'corporal', 1, 'bench'],
  ['Lagartijas inclinadas (manos en banco)', 'pecho', 'c', 'empuje-h', 'corporal', 1, 'bench'],
  ['Press de piso con mancuernas', 'pecho', 'c', 'empuje-h', 'manc', 1, 'bench'],
  ['Sentadilla sin peso', 'pierna', 'c', 'sentadilla', 'corporal', 1, 'squat'],
  ['Zancadas sin peso', 'pierna', 'c', 'zancada', 'corporal', 1, 'lunge'],
  ['Zancadas con barra', 'pierna', 'c', 'zancada', 'barra', 0, 'lunge'],
  ['Subidas al banco con mancuernas', 'pierna', 'c', 'zancada', 'manc', 1, 'lunge'],
  ['Puente de glúteo', 'gluteo', 'a', 'gluteo', 'corporal', 1, 'hipthrust'],
  ['Puente de glúteo con barra', 'gluteo', 'c', 'gluteo', 'barra', 0, 'hipthrust'],
  ['Puente de glúteo a una pierna', 'gluteo', 'a', 'gluteo', 'corporal', 1, 'hipthrust'],
  ['Patada de glúteo en el suelo', 'gluteo', 'a', 'gluteo', 'corporal', 1, 'hipthrust'],
  ['Peso muerto rumano con barra', 'femoral', 'c', 'bisagra', 'barra', 0, 'hinge'],
  ['Fondos en banco', 'triceps', 'c', 'triceps-c', 'corporal', 1, 'dip'],
  ['Remo invertido', 'espalda', 'c', 'remo', 'fija', 0, 'row'],
  ['Remo con dos mancuernas', 'espalda', 'c', 'remo', 'manc', 1, 'row'],
  ['Superman', 'espalda', 'a', 'lumbar', 'corporal', 1, 'backext'],
  ['Crunch en el suelo', 'abdomen', 'a', 'abdomen', 'corporal', 1, 'abs'],
  ['Dead bug', 'abdomen', 'a', 'abdomen', 'corporal', 1, 'abs'],
  ['Crunch en polea', 'abdomen', 'a', 'abdomen', 'polea', 1, 'abs'],
  ['Crunch abdominal (máquina)', 'abdomen', 'a', 'abdomen', 'maq', 1, 'abs'],
  ['Torso rotation (máquina)', 'abdomen', 'a', 'abdomen', 'maq', 1, 'rotation'],
  ['Elevaciones de piernas colgado', 'abdomen', 'a', 'abdomen', 'fija', 1, 'abs'],
  ['Plancha', 'abdomen', 'a', 'abdomen', 'corporal', 1, 'plank']
];

const EX = {};
EX_LIST.forEach(([n, g, t, p, e, pf, icon]) => { EX[n] = { g, t, p, e, pf: !!pf, icon }; });

const EQUIP = { barra: 'Barra', manc: 'Mancuernas', maq: 'Máquina', polea: 'Polea', smith: 'Smith', fija: 'Barra fija / paralelas', corporal: 'Peso corporal' };

/** Dónde entrena el usuario → qué equipo tiene. Se puede ajustar a mano en Más. */
const GYM_PRESETS = {
  pf: { name: 'Planet Fitness', ico: '🟣', equip: ['maq', 'polea', 'smith', 'manc', 'fija', 'corporal'] },
  completo: { name: 'Gimnasio completo', ico: '🏋️', equip: ['barra', 'manc', 'maq', 'polea', 'smith', 'fija', 'corporal'] },
  casa: { name: 'En casa', ico: '🏠', equip: ['manc', 'corporal'] },
  nada: { name: 'Sin equipo', ico: '🤸', equip: ['corporal'] }
};

/**
 * Molestias o lesiones: qué ejercicios conviene evitar con cada una.
 * La app los cambia por una alternativa que no cargue esa zona (o avisa si no hay).
 */
const LIMITS = {
  rodilla: { name: 'Rodilla', ico: '🦵', patterns: ['sentadilla', 'zancada', 'ext-cuad'], ex: [], tip: 'Prioriza puente de glúteo, curl femoral y prensa con rango corto y sin dolor.' },
  hombro: { name: 'Hombro', ico: '💪', patterns: ['empuje-v', 'fondos', 'remo-cuello', 'elev-front'], ex: ['Press banca con barra', 'Press inclinado con barra', 'Dominadas / chin-ups', 'Press banca agarre cerrado', 'Fondos en banco'], tip: 'Mancuernas y máquinas con agarre neutro suelen ser más amables con el hombro.' },
  espalda: { name: 'Espalda baja', ico: '🔙', patterns: ['bisagra', 'lumbar'], ex: ['Sentadilla con barra', 'Remo con barra', 'Press militar con barra', 'Zancadas con barra', 'Remo inclinado con mancuernas'], tip: 'Elige versiones con apoyo de pecho o espalda (máquinas, banco inclinado).' },
  muneca: { name: 'Muñeca', ico: '✋', patterns: [], ex: ['Press francés', 'Curl con barra de pie', 'Lagartijas', 'Lagartijas inclinadas (manos en banco)', 'Fondos en banco', 'Fondos en paralelas (con lastre)', 'Press banca agarre cerrado'], tip: 'Agarre neutro (martillo) y máquinas reducen la carga en la muñeca.' },
  codo: { name: 'Codo', ico: '🦾', patterns: [], ex: ['Press francés', 'Press banca agarre cerrado', 'Fondos en banco', 'Fondos en paralelas (con lastre)', 'Fondos asistidos (máquina)'], tip: 'Tríceps en polea con cuerda suele molestar menos.' },
  impacto: { name: 'Sin impacto / saltos', ico: '🚫', patterns: [], ex: [], tip: 'La app no incluye saltos, burpees ni ejercicios de impacto.' }
};
function limitsFor(name, limits) {
  const x = EX[name];
  if (!x) return [];
  const ks = Array.isArray(limits) ? limits : typeof limits === 'string' ? [limits] : limits && typeof limits === 'object' ? Object.keys(limits).filter(k => limits[k]) : [];   // 36.0: datos antiguos guardaban el dolor como objeto
  return ks.filter(k => LIMITS[k] && (LIMITS[k].patterns.includes(x.p) || LIMITS[k].ex.includes(name)));
}

const GROUPS = {
  pecho: 'Pecho', espalda: 'Espalda', hombro: 'Hombro', biceps: 'Bíceps', triceps: 'Tríceps',
  pierna: 'Cuádriceps', femoral: 'Femoral', gluteo: 'Glúteo', pantorrilla: 'Pantorrilla', abdomen: 'Abdomen'
};

/** Series efectivas por semana que se consideran óptimas por grupo (meta del mapa de calor). */
const WEEKLY_TARGET = { pecho: 16, espalda: 18, hombro: 16, biceps: 12, triceps: 12, pierna: 16, femoral: 12, gluteo: 12, pantorrilla: 12, abdomen: 12 };
/** Por encima de esta proporción de la meta se avisa de sobreentrenamiento. */
const OVERREACH = 1.4;

/* Nivel de fuerza relativo: 1RM estimado / peso corporal (aproximado; cutsF = referencias para mujer). */
const STRENGTH_LEVELS = ['Principiante', 'Intermedio', 'Avanzado', 'Élite'];
const STRENGTH_LIFTS = [
  { name: 'Press banca', ex: ['Press banca con barra', 'Press banca en Smith'], cuts: [0.75, 1.25, 1.75], cutsF: [0.5, 0.75, 1.0] },
  { name: 'Sentadilla', ex: ['Sentadilla con barra', 'Sentadilla en Smith'], cuts: [1.0, 1.5, 2.25], cutsF: [0.75, 1.25, 1.75] },
  { name: 'Peso muerto', ex: ['Peso muerto'], cuts: [1.25, 1.75, 2.5], cutsF: [1.0, 1.5, 2.0] },
  { name: 'Press militar', ex: ['Press militar con barra', 'Press militar en Smith'], cuts: [0.5, 0.8, 1.1], cutsF: [0.35, 0.55, 0.75] }
];

/* ------------------------------------------------------------------ *
 *  Ilustraciones (pictogramas SVG por movimiento)
 * ------------------------------------------------------------------ */
const ICONS = {
  squat: [[30, 11], 'M30 16L28 32M28 32L40 34L38 50M35 50H44M14 18H46M14 13V23M46 13V23M30 20L22 18'],
  legpress: [[16, 19], 'M17 24L23 42M23 42L35 32L45 40M45 28L53 46M40 56L58 22M10 22L18 48'],
  hinge: [[22, 13], 'M25 17L40 29M40 29L40 52M28 21L29 41M16 42H44M16 36V48M44 36V48'],
  hipthrust: [[12, 25], 'M6 32H20M16 28L34 29L42 40L44 52M28 22H40M28 18V26M40 18V26'],
  bench: [[14, 33], 'M8 40H50M48 40L50 52M18 36H40L50 46V54M24 35V20M10 20H40M10 15V25M40 15V25'],
  incline: [[17, 40], 'M12 50L42 30M20 42L38 32M38 32L48 44V54M26 38L20 22M10 20H34M10 15V25M34 15V25'],
  dip: [[32, 11], 'M14 30H26M38 30H50M32 16V36M32 20L22 30M32 20L42 30M32 36L28 50M32 36L36 50'],
  ohp: [[32, 20], 'M32 25V42M32 42L26 56M32 42L38 56M32 28L22 12M32 28L42 12M14 10H50M14 5V15M50 5V15'],
  pulldown: [[32, 24], 'M14 10H50M32 4V10M32 29V44M24 46H42M32 44H44V54M32 32L18 12M32 32L46 12'],
  pullup: [[32, 18], 'M10 8H54M32 23V42M32 42L30 56M32 26L24 8M32 26L40 8'],
  row: [[18, 17], 'M22 21L40 31M40 31L42 54M28 25L31 38M25 40H37M25 36V44M37 36V44'],
  seatedrow: [[18, 22], 'M10 48H30M20 27L22 46M22 46L44 44M46 38V52M21 32L36 34M36 34H54M54 18V50'],
  fly: [[32, 11], 'M32 16V40M32 22Q20 16 10 26M32 22Q44 16 54 26M32 40L28 56M32 40L36 56'],
  lateral: [[32, 11], 'M32 16V40M32 22L12 24M32 22L52 24M10 19V29M54 19V29M32 40L28 56M32 40L36 56'],
  reardelt: [[18, 20], 'M22 24L40 32M40 32L40 54M28 27L14 22M28 27L42 20'],
  curl: [[32, 11], 'M32 16V40M32 22L29 32L40 24M38 19L42 29M32 40L28 56M32 40L36 56'],
  triceps: [[28, 11], 'M50 6V50M50 10H40V28M28 16V40M28 22L30 32L40 30M28 40L24 56M28 40L32 56'],
  legext: [[18, 20], 'M12 28V48H30M18 25L20 44M20 44H34M34 44L50 38M48 34V42'],
  legcurl: [[18, 20], 'M12 28V48H30M18 25L20 44M20 44H34M34 44L30 57M26 54H34'],
  calf: [[32, 10], 'M32 15V36M32 36V50M32 50L36 54M22 56H44M22 15H42'],
  abs: [[18, 35], 'M8 54H56M22 38L32 48M32 48L42 38L50 52'],
  plank: [[12, 34], 'M8 52H56M16 36L52 44M18 38V50H26'],
  abduct: [[32, 14], 'M32 19V38M32 38L18 54M32 38L46 54M14 50V58M50 50V58M22 40H42'],
  backext: [[16, 30], 'M20 32L40 36M40 36L52 52M24 52L40 36'],
  rotation: [[32, 12], 'M32 17V40M22 26L42 22M18 42Q32 50 46 42M32 40L28 56M32 40L36 56'],
  lunge: [[30, 10], 'M30 15V34M30 34L42 40V54M30 34L22 46L16 52']
};
function exIcon(name, size) {
  const id = EX_PHOTO[name];
  if (id) return `<img class="ex-photo" src="img/ex/${id}-0.webp" width="${size || 44}" height="${size || 44}" loading="lazy" alt="">`;
  const info = EX[name], def = ICONS[(info && info.icon) || 'curl'];
  return `<svg class="ex-ico" width="${size || 44}" height="${size || 44}" viewBox="0 0 64 64" aria-hidden="true">
    <circle cx="${def[0][0]}" cy="${def[0][1]}" r="4.5" fill="currentColor"/>
    <path d="${def[1]}" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
}


/* ------------------------------------------------------------------ *
 *  Fotos reales de cada ejercicio (posición inicial y final).
 *  Fuente: Free Exercise DB (github.com/yuhonas/free-exercise-db), dominio público (Unlicense).
 * ------------------------------------------------------------------ */
const EX_PHOTO = {
  "Lagartijas": "Pushups",
  "Lagartijas inclinadas (manos en banco)": "Incline_Push-Up",
  "Press de piso con mancuernas": "Dumbbell_Floor_Press",
  "Sentadilla sin peso": "Bodyweight_Squat",
  "Zancadas sin peso": "Bodyweight_Walking_Lunge",
  "Zancadas con barra": "Barbell_Lunge",
  "Subidas al banco con mancuernas": "Dumbbell_Step_Ups",
  "Puente de glúteo": "Butt_Lift_Bridge",
  "Puente de glúteo con barra": "Barbell_Glute_Bridge",
  "Puente de glúteo a una pierna": "Single_Leg_Glute_Bridge",
  "Patada de glúteo en el suelo": "Glute_Kickback",
  "Peso muerto rumano con barra": "Romanian_Deadlift",
  "Fondos en banco": "Bench_Dips",
  "Remo invertido": "Inverted_Row",
  "Remo con dos mancuernas": "Bent_Over_Two-Dumbbell_Row",
  "Superman": "Superman",
  "Crunch en el suelo": "Crunches",
  "Dead bug": "Dead_Bug",
  "Sentadilla con barra": "Barbell_Squat",
  "Sentadilla en Smith": "Smith_Machine_Squat",
  "Hack squat": "Hack_Squat",
  "Prensa 45°": "Leg_Press",
  "Prensa de piernas (máquina)": "Leg_Press",
  "Sentadilla goblet con mancuerna": "Goblet_Squat",
  "Zancadas / split squat búlgaro": "Split_Squat_with_Dumbbells",
  "Zancadas en Smith": "Smith_Single-Leg_Split_Squat",
  "Extensión de cuádriceps": "Leg_Extensions",
  "Peso muerto": "Barbell_Deadlift",
  "Peso muerto rumano": "Stiff-Legged_Dumbbell_Deadlift",
  "Peso muerto rumano en Smith": "Smith_Machine_Stiff-Legged_Deadlift",
  "Hip thrust": "Barbell_Hip_Thrust",
  "Patada de glúteo (máquina)": "Glute_Kickback",
  "Curl femoral tumbado": "Lying_Leg_Curls",
  "Curl femoral sentado": "Seated_Leg_Curl",
  "Abductor (máquina)": "Thigh_Abductor",
  "Aductor (máquina)": "Thigh_Adductor",
  "Hiperextensiones": "Hyperextensions_Back_Extensions",
  "Extensión de espalda (máquina)": "Hyperextensions_Back_Extensions",
  "Press banca con barra": "Barbell_Bench_Press_-_Medium_Grip",
  "Press banca con mancuernas": "Dumbbell_Bench_Press",
  "Press banca en Smith": "Smith_Machine_Bench_Press",
  "Chest press (máquina)": "Machine_Bench_Press",
  "Hammer Strength press": "Leverage_Chest_Press",
  "Press inclinado con barra": "Barbell_Incline_Bench_Press_-_Medium_Grip",
  "Press inclinado con mancuernas": "Incline_Dumbbell_Press",
  "Press inclinado en Smith": "Smith_Machine_Incline_Bench_Press",
  "Fondos en paralelas (con lastre)": "Dips_-_Chest_Version",
  "Fondos asistidos (máquina)": "Dip_Machine",
  "Aperturas con mancuernas": "Dumbbell_Flyes",
  "Aperturas en máquina / polea": "Butterfly",
  "Pec deck (aperturas en máquina)": "Butterfly",
  "Cruces en polea": "Cable_Crossover",
  "Remo con barra": "Bent_Over_Barbell_Row",
  "Remo con mancuerna": "One-Arm_Dumbbell_Row",
  "Remo inclinado con mancuernas": "Dumbbell_Incline_Row",
  "Remo en Smith": "Smith_Machine_Bent_Over_Row",
  "Remo sentado (máquina)": "Leverage_Iso_Row",
  "Remo en polea agarre estrecho": "Seated_Cable_Rows",
  "Remo a una mano en polea": "Seated_One-arm_Cable_Pulley_Rows",
  "Jalón al pecho": "Wide-Grip_Lat_Pulldown",
  "Dominadas / chin-ups": "Chin-Up",
  "Dominadas asistidas (máquina)": "Band_Assisted_Pull-Up",
  "Press militar con barra": "Standing_Military_Press",
  "Press militar con mancuernas": "Dumbbell_Shoulder_Press",
  "Press militar en Smith": "Smith_Machine_Overhead_Shoulder_Press",
  "Shoulder press (máquina)": "Machine_Shoulder_Military_Press",
  "Press de hombro Hammer Strength": "Leverage_Shoulder_Press",
  "Remo al cuello": "Standing_Dumbbell_Upright_Row",
  "Elevaciones laterales": "Side_Lateral_Raise",
  "Elevaciones laterales sentado": "Seated_Side_Lateral_Raise",
  "Elevaciones laterales en polea": "Cable_Seated_Lateral_Raise",
  "Elevaciones frontales": "Front_Dumbbell_Raise",
  "Pájaro posterior (reverse pec deck)": "Reverse_Machine_Flyes",
  "Pájaros con mancuernas": "Seated_Bent-Over_Rear_Delt_Raise",
  "Face pull": "Face_Pull",
  "Press banca agarre cerrado": "Close-Grip_Barbell_Bench_Press",
  "Curl con barra de pie": "Barbell_Curl",
  "Curl inclinado con mancuernas": "Alternate_Incline_Dumbbell_Curl",
  "Curl predicador": "Preacher_Curl",
  "Curl martillo": "Hammer_Curls",
  "Curl de bíceps (máquina)": "Machine_Bicep_Curl",
  "Curl en polea": "Standing_Biceps_Cable_Curl",
  "Extensión de tríceps en polea": "Triceps_Pushdown",
  "Extensión de tríceps (máquina)": "Machine_Triceps_Extension",
  "Press francés": "EZ-Bar_Skullcrusher",
  "Elevación de talones de pie": "Smith_Machine_Calf_Raise",
  "Elevación de talones sentado": "Seated_Calf_Raise",
  "Elevación de talones en prensa": "Calf_Press_On_The_Leg_Press_Machine",
  "Donkey calf raise": "Donkey_Calf_Raises",
  "Crunch en polea": "Cable_Crunch",
  "Crunch abdominal (máquina)": "Ab_Crunch_Machine",
  "Torso rotation (máquina)": "Cable_Russian_Twists",
  "Elevaciones de piernas colgado": "Hanging_Leg_Raise",
  "Plancha": "Plank"
};

/** Pasos en español por patrón de movimiento: [pasos, error común]. */
const HOWTO = {
  sentadilla: [['Pies a la anchura de hombros, puntas ligeramente hacia afuera.', 'Baja como si te sentaras: cadera atrás y rodillas en la dirección de las puntas.', 'Baja hasta que el muslo quede paralelo al suelo y sube empujando con todo el pie.'], 'Que las rodillas se vayan hacia adentro o que se levanten los talones.'],
  zancada: [['Da un paso largo; el pie de atrás apoyado en la punta (o en un banco en la búlgara).', 'Baja recto hasta que la rodilla de atrás casi toque el suelo.', 'Sube empujando con el talón de la pierna de adelante.'], 'Inclinar el torso hacia adelante o dejar que la rodilla delantera se vaya hacia adentro.'],
  'ext-cuad': [['Ajusta el respaldo para que la rodilla quede alineada con el eje de la máquina.', 'Estira las piernas hasta casi bloquear y aprieta el cuádriceps 1 segundo.', 'Baja despacio, en 2–3 segundos.'], 'Usar impulso y dejar caer el peso.'],
  bisagra: [['Pies a la anchura de cadera, rodillas ligeramente flexionadas.', 'Lleva la cadera hacia atrás con la espalda recta; el peso baja pegado a las piernas.', 'Sube apretando glúteos hasta quedar erguido.'], 'Redondear la espalda baja.'],
  gluteo: [['Coloca el apoyo (banco o almohadilla) de modo que la cadera quede libre.', 'Empuja con los talones y eleva la cadera hasta alinearla con el torso.', 'Aprieta los glúteos 1 segundo arriba y baja controlado.'], 'Arquear la zona lumbar en lugar de mover la cadera.'],
  'curl-fem': [['Ajusta el rodillo justo arriba de los talones y la rodilla alineada con el eje.', 'Flexiona las piernas llevando los talones hacia los glúteos.', 'Regresa despacio sin dejar que el peso golpee.'], 'Levantar la cadera del asiento o del banco.'],
  abductor: [['Siéntate con la espalda apoyada y las almohadillas por fuera de las rodillas.', 'Abre las piernas lo más que puedas de forma controlada.', 'Regresa despacio sin que choquen las placas.'], 'Ir demasiado rápido y rebotar.'],
  aductor: [['Siéntate con la espalda apoyada y las almohadillas por dentro de las rodillas.', 'Cierra las piernas apretando la parte interna del muslo.', 'Abre despacio hasta sentir el estiramiento.'], 'Abrir más de lo que te permite tu flexibilidad.'],
  lumbar: [['Apoya la cadera en la almohadilla y cruza los brazos sobre el pecho.', 'Baja el torso con la espalda recta.', 'Sube hasta quedar en línea recta con las piernas, sin pasarte hacia atrás.'], 'Hiperextender la espalda al final del movimiento.'],
  'empuje-h': [['Acuéstate o siéntate con los omóplatos juntos y los pies firmes.', 'Baja el peso hasta la mitad del pecho con los codos a ~45°.', 'Empuja hacia arriba hasta casi estirar los brazos.'], 'Abrir los codos a 90° o rebotar el peso en el pecho.'],
  'empuje-inc': [['Banco a 30–45°, omóplatos juntos y pies firmes.', 'Baja el peso a la parte alta del pecho.', 'Empuja hacia arriba y ligeramente hacia atrás.'], 'Despegar la espalda del banco para empujar.'],
  fondos: [['Agarra las barras con los brazos estirados (o arrodíllate en la plataforma de asistencia).', 'Baja inclinando un poco el torso hacia adelante hasta que el hombro quede a la altura del codo.', 'Empuja hasta estirar los brazos.'], 'Bajar demasiado: estresa el hombro.'],
  apertura: [['Brazos abiertos con los codos ligeramente flexionados y fijos.', 'Junta las manos frente al pecho como si abrazaras un árbol.', 'Abre despacio hasta sentir el estiramiento en el pecho.'], 'Flexionar y estirar los codos: se convierte en un press.'],
  remo: [['Espalda recta y pecho afuera (inclinado o sentado según el ejercicio).', 'Jala llevando los codos hacia atrás y junta los omóplatos.', 'Regresa estirando los brazos sin encorvar la espalda.'], 'Jalar con los brazos y balancear el torso.'],
  jalon: [['Agarra la barra un poco más ancho que los hombros; muslos fijos bajo el rodillo.', 'Jala la barra hacia la parte alta del pecho llevando los codos hacia abajo.', 'Sube despacio hasta estirar los brazos.'], 'Echarse muy atrás o bajar la barra por detrás de la nuca.'],
  'empuje-v': [['Peso a la altura de los hombros, abdomen firme.', 'Empuja hacia arriba hasta casi estirar los brazos.', 'Baja controlado hasta la altura de la barbilla.'], 'Arquear la espalda baja para empujar.'],
  'remo-cuello': [['Peso frente a los muslos, agarre a la anchura de hombros.', 'Sube el peso pegado al cuerpo llevando los codos hacia arriba y afuera.', 'Para cuando los codos lleguen a la altura de los hombros y baja despacio.'], 'Subir de más: puede lastimar el hombro.'],
  'elev-lat': [['De pie o sentado, mancuernas a los lados y codos ligeramente flexionados.', 'Sube los brazos hacia los lados hasta la altura de los hombros.', 'Baja despacio en 2–3 segundos.'], 'Usar impulso o subir los hombros hacia las orejas.'],
  'elev-front': [['Mancuernas frente a los muslos.', 'Sube un brazo (o los dos) al frente hasta la altura de los hombros.', 'Baja despacio.'], 'Balancear el cuerpo.'],
  'deltoide-post': [['Pecho apoyado (máquina) o torso inclinado hacia adelante.', 'Abre los brazos hacia atrás apretando la parte trasera del hombro.', 'Regresa despacio.'], 'Juntar los omóplatos en exceso: trabaja más la espalda que el hombro.'],
  'triceps-c': [['Acostado en el banco, agarre a la anchura de hombros.', 'Baja la barra a la parte baja del pecho con los codos pegados.', 'Empuja hasta estirar los brazos.'], 'Agarre demasiado cerrado: lastima las muñecas.'],
  curl: [['Codos pegados al cuerpo y fijos.', 'Sube el peso flexionando el codo, sin mover el hombro.', 'Baja despacio hasta casi estirar el brazo.'], 'Balancear el torso para subir el peso.'],
  triceps: [['Codos pegados al cuerpo (o apuntando al techo en el press francés).', 'Estira el codo por completo apretando el tríceps.', 'Regresa despacio sin mover los codos.'], 'Abrir los codos o mover los hombros.'],
  pantorrilla: [['Coloca la punta de los pies en la plataforma con los talones libres.', 'Sube lo más alto posible sobre las puntas y aguanta 1 segundo.', 'Baja hasta sentir el estiramiento completo.'], 'Hacer rebotes cortos sin rango completo.'],
  abdomen: [['Contrae el abdomen antes de empezar.', 'Enrolla el torso llevando las costillas hacia la cadera.', 'Regresa despacio sin perder la tensión.'], 'Jalar con los brazos o el cuello.']
};
const HOWTO_EX = {
  'Lagartijas': [['Manos un poco más abiertas que los hombros y cuerpo recto de cabeza a talones.', 'Baja el pecho hasta casi tocar el suelo con los codos a ~45°.', 'Empuja hasta estirar los brazos sin hundir la cadera.'], 'Dejar caer la cadera o abrir los codos a 90°.'],
  'Lagartijas inclinadas (manos en banco)': [['Manos en un banco o mesa firme, cuerpo recto.', 'Baja el pecho hacia el borde.', 'Empuja hasta estirar los brazos.'], 'Arquear la espalda baja.'],
  'Superman': [['Acostado boca abajo con brazos estirados al frente.', 'Levanta brazos, pecho y piernas a la vez unos centímetros.', 'Aguanta 2 segundos y baja despacio.'], 'Echar la cabeza hacia atrás.'],
  'Dead bug': [['Boca arriba con brazos al techo y rodillas a 90°.', 'Estira un brazo y la pierna contraria sin despegar la espalda baja del suelo.', 'Regresa y alterna.'], 'Arquear la espalda baja.'],
  'Remo invertido': [['Acuéstate bajo una barra firme (o mesa) y agárrala con los brazos estirados.', 'Con el cuerpo recto, jala el pecho hacia la barra.', 'Baja despacio.'], 'Dejar caer la cadera.'],
  'Fondos en banco': [['Manos en el borde de un banco detrás de ti, piernas al frente.', 'Baja flexionando los codos hasta ~90°.', 'Empuja hasta estirar los brazos.'], 'Bajar demasiado: estresa el hombro.'],
  'Plancha': [['Antebrazos bajo los hombros y cuerpo en línea recta de cabeza a talones.', 'Aprieta abdomen y glúteos.', 'Aguanta el tiempo indicado respirando normal.'], 'Dejar caer la cadera o levantarla demasiado.'],
  'Elevaciones de piernas colgado': [['Cuélgate de la barra con los brazos estirados.', 'Sube las piernas (rectas o con rodillas flexionadas) hasta la altura de la cadera o más.', 'Baja despacio sin balancearte.'], 'Usar impulso con el cuerpo.'],
  'Torso rotation (máquina)': [['Siéntate con el torso fijo en la máquina (en la foto, versión con polea).', 'Gira el torso hacia un lado usando el abdomen.', 'Regresa despacio y repite hacia el otro lado.'], 'Girar con los brazos en lugar del tronco.'],
  'Prensa 45°': [['Espalda pegada al respaldo, pies a la anchura de hombros en el centro de la plataforma.', 'Baja hasta que las rodillas formen ~90°.', 'Empuja sin bloquear las rodillas al final.'], 'Despegar la cadera del asiento al bajar.'],
  'Prensa de piernas (máquina)': [['Espalda pegada al respaldo, pies a la anchura de hombros.', 'Baja hasta que las rodillas formen ~90°.', 'Empuja sin bloquear las rodillas al final.'], 'Despegar la cadera del asiento al bajar.'],
  'Peso muerto': [['Barra sobre la mitad del pie, agarre justo por fuera de las piernas.', 'Espalda recta y pecho afuera; empuja el suelo con las piernas.', 'Sube la barra pegada al cuerpo hasta quedar erguido.'], 'Redondear la espalda o alejar la barra del cuerpo.']
};
/** Músculos que trabaja cada patrón (principal y secundarios), para la ficha del ejercicio. */
const MUSCLES = {
  sentadilla: 'Cuádriceps y glúteo · también femoral y abdomen', zancada: 'Cuádriceps y glúteo · también femoral', 'ext-cuad': 'Cuádriceps',
  bisagra: 'Femoral, glúteo y espalda baja', gluteo: 'Glúteo · también femoral', 'curl-fem': 'Femoral', abductor: 'Glúteo medio (parte externa de la cadera)',
  aductor: 'Aductores (parte interna del muslo)', lumbar: 'Espalda baja · también glúteo', 'empuje-h': 'Pecho · también tríceps y hombro frontal',
  'empuje-inc': 'Pecho superior · también hombro frontal y tríceps', fondos: 'Pecho inferior y tríceps', apertura: 'Pecho', remo: 'Espalda media y dorsal · también bíceps',
  jalon: 'Dorsal ancho · también bíceps', 'empuje-v': 'Hombro · también tríceps', 'remo-cuello': 'Hombro lateral y trapecio', 'elev-lat': 'Hombro lateral',
  'elev-front': 'Hombro frontal', 'deltoide-post': 'Hombro posterior y espalda alta', 'triceps-c': 'Tríceps · también pecho', curl: 'Bíceps · también antebrazo',
  triceps: 'Tríceps', pantorrilla: 'Pantorrilla', abdomen: 'Abdomen'
};

/** Patrones cercanos que también sirven de sustituto (ej. prensa ocupada → sentadilla búlgara). */
const RELATED = {
  sentadilla: ['zancada'], zancada: ['sentadilla'], 'empuje-h': ['empuje-inc', 'fondos'], 'empuje-inc': ['empuje-h'],
  fondos: ['empuje-h', 'triceps-c'], 'triceps-c': ['triceps', 'fondos'], triceps: ['triceps-c'], jalon: ['remo'], remo: ['jalon'],
  bisagra: ['gluteo', 'curl-fem'], gluteo: ['bisagra'], 'curl-fem': ['bisagra'], 'elev-lat': ['remo-cuello'], 'remo-cuello': ['elev-lat'],
  apertura: ['empuje-h'], lumbar: ['bisagra']
};

/** Sustitutos ordenados: mismo patrón, luego patrones cercanos, luego mismo grupo; Planet Fitness primero en cada nivel. */
function substitutes(name) {
  const me = EX[name];
  if (!me) return [];
  const all = Object.keys(EX).filter(n => n !== name);
  const pf = (a, b) => EX[b].pf - EX[a].pf;
  const same = all.filter(n => EX[n].p === me.p).sort(pf);
  const near = all.filter(n => (RELATED[me.p] || []).includes(EX[n].p)).sort(pf);
  const group = all.filter(n => EX[n].g === me.g && !same.includes(n) && !near.includes(n)).sort(pf);
  return same.concat(near, group);
}

/* Máquinas típicas de Planet Fitness (el equipo varía por sucursal). */
const PF_NOTE = 'Equipo típico de Planet Fitness: máquinas de placas (en lb), Smith, poleas, mancuernas hasta ~75 lb y estaciones de piernas. Cada sucursal varía.';

/* ------------------------------------------------------------------ *
 *  Rutinas predefinidas
 *  Cada ejercicio: [nombre, series, reps (texto), descanso en s]
 * ------------------------------------------------------------------ */
const CALVES = [['Elevación de talones de pie', 2, '25', 60], ['Elevación de talones sentado', 2, '25', 60], ['Donkey calf raise', 2, '25', 60]];

const ROUTINES = {
  inicio: {
    name: 'Primeros pasos · cuerpo completo',
    desc: 'Para empezar desde cero, en casa o en el gym: 3 días de 20 minutos, con tu propio peso. Sin presión: suma confianza.',
    days: [
      { id: 'i1', name: 'Día A · Cuerpo completo', ex: [
        ['Sentadilla sin peso', 2, '8–12', 60], ['Lagartijas inclinadas (manos en banco)', 2, '6–10', 60],
        ['Puente de glúteo', 2, '10–15', 45], ['Superman', 2, '8–10', 45], ['Plancha', 2, '20–30 s', 45]] },
      { id: 'i2', name: 'Descanso activo · camina 15 min', rest: true, ex: [] },
      { id: 'i3', name: 'Día B · Cuerpo completo', ex: [
        ['Zancadas sin peso', 2, '6–8 por pierna', 60], ['Remo invertido', 2, '6–10', 60],
        ['Puente de glúteo', 2, '12–15', 45], ['Dead bug', 2, '8 por lado', 45], ['Lagartijas inclinadas (manos en banco)', 2, '6–10', 60]] },
      { id: 'i4', name: 'Descanso activo · camina 15 min', rest: true, ex: [] }
    ]
  },
  pro: {
    name: 'Pro Split · Get The Pump',
    desc: 'Alta intensidad y volumen por grupo muscular. Ciclo de 7 días; pantorrillas 2 días sí, 1 no, 2 sí.',
    days: [
      { id: 'd1', name: 'Día 1 · Pierna', ex: [
        ['Hack squat', 4, '12–15', 120], ['Prensa 45°', 3, '12–15', 120],
        ['Sentadilla en Smith', 3, '6–7 explosivas', 150],
        ['Curl femoral tumbado', 4, '12–15', 75], ['Curl femoral sentado', 4, '8', 75]].concat(CALVES) },
      { id: 'd2', name: 'Día 2 · Pecho', ex: [
        ['Press inclinado con mancuernas', 3, '15', 120], ['Press inclinado con barra', 3, '10–12', 120],
        ['Fondos en paralelas (con lastre)', 3, '10–12', 120],
        ['Aperturas con mancuernas', 4, '10–12 (2 inclinado + 2 plano)', 75]].concat(CALVES) },
      { id: 'd3', name: 'Día 3 · Descanso', rest: true, ex: [] },
      { id: 'd4', name: 'Día 4 · Espalda', ex: [
        ['Remo en polea agarre estrecho', 4, '12–15', 105], ['Jalón al pecho', 4, '15', 105],
        ['Remo inclinado con mancuernas', 4, '12', 105], ['Remo a una mano en polea', 3, '12–15', 90],
        ['Hiperextensiones', 2, '15–20', 60]].concat(CALVES) },
      { id: 'd5', name: 'Día 5 · Hombro', ex: [
        ['Elevaciones laterales sentado', 5, '2 de calentamiento + 3 × 10–12', 60],
        ['Elevaciones frontales', 4, '10–12', 60], ['Press militar con barra', 4, '12', 120],
        ['Remo al cuello', 3, '15, 12, 10 (subiendo peso)', 90],
        ['Pájaro posterior (reverse pec deck)', 3, '10', 60]].concat(CALVES) },
      { id: 'd6', name: 'Día 6 · Descanso', rest: true, ex: [] },
      { id: 'd7', name: 'Día 7 · Brazos', ex: [
        ['Curl con barra de pie', 4, '15, 12, 10, 8', 75], ['Curl inclinado con mancuernas', 4, '15, 12, 10, 8', 75],
        ['Extensión de tríceps en polea', 4, '15, 12, 10, 8', 75], ['Press francés', 4, '15, 12, 10, 8', 75],
        ['Curl predicador', 4, '10–12', 75], ['Press banca agarre cerrado', 4, '10–12', 120]] }
    ]
  },
  heroe: {
    name: 'Héroe ágil · inspirada en Tom Holland',
    desc: 'Inspirada en lo documentado de su preparación para Spider-Man: el circuito de fuerza de George Ashwell (Far From Home), un día de peso corporal con lastre opcional (Brand New Day), cardio para no repetir su error y un reto semanal (Cindy o escalera, en Entreno → Retos). El circuito: 1 serie de cada ejercicio seguida, 30 s entre ejercicios, 5 rondas (la primera ligera, de calentamiento). Su peso muerto era a 2× su peso corporal: tú empieza con lo que te permita 8 repeticiones limpias.',
    days: [
      { id: 'h1', name: 'Día 1 · Circuito de fuerza', ex: [
        ['Peso muerto', 5, '8', 30], ['Press inclinado con mancuernas', 5, '10', 30],
        ['Elevaciones de piernas colgado', 5, '15', 30], ['Fondos en paralelas (con lastre)', 5, '12', 30]] },
      { id: 'h2', name: 'Cardio · corre o caminadora 20–30 min', rest: true, ex: [] },
      { id: 'h3', name: 'Día 2 · Peso corporal + lastre', ex: [
        ['Dominadas / chin-ups', 4, '6–10', 120], ['Fondos en paralelas (con lastre)', 4, '8–12', 120],
        ['Lagartijas', 3, '15–20', 60], ['Sentadilla goblet con mancuerna', 3, '15', 75], ['Plancha', 3, '45 s', 45]] },
      { id: 'h4', name: 'Descanso · movilidad 10 min', rest: true, ex: [] },
      { id: 'h5', name: 'Día 3 · Circuito de fuerza', ex: [
        ['Peso muerto', 5, '8', 30], ['Press inclinado con mancuernas', 5, '10', 30],
        ['Elevaciones de piernas colgado', 5, '15', 30], ['Fondos en paralelas (con lastre)', 5, '12', 30]] },
      { id: 'h6', name: 'Reto de la semana · Cindy o escalera (Entreno → Retos)', rest: true, ex: [] },
      { id: 'h7', name: 'Descanso', rest: true, ex: [] }
    ]
  },
  gluteo: {
    name: 'Glúteo y tonificación · 4 días',
    desc: 'Más glúteo y pierna, con torso para postura y hombros definidos: 2 días de glúteo/pierna y 2 de torso + abdomen.',
    days: [
      { id: 'g1', name: 'Día 1 · Glúteo y femoral', ex: [
        ['Hip thrust', 4, '8–12', 120], ['Peso muerto rumano', 3, '10–12', 120], ['Zancadas / split squat búlgaro', 3, '10 por pierna', 90],
        ['Curl femoral sentado', 3, '12–15', 75], ['Patada de glúteo (máquina)', 3, '12–15', 60]] },
      { id: 'g2', name: 'Día 2 · Torso y postura', ex: [
        ['Jalón al pecho', 3, '10–12', 90], ['Remo sentado (máquina)', 3, '10–12', 90], ['Press militar con mancuernas', 3, '10–12', 90],
        ['Elevaciones laterales', 3, '12–15', 60], ['Face pull', 3, '15', 60], ['Plancha', 3, '30–45 s', 45]] },
      { id: 'g3', name: 'Descanso activo · camina 20–30 min', rest: true, ex: [] },
      { id: 'g4', name: 'Día 3 · Pierna y glúteo', ex: [
        ['Sentadilla goblet con mancuerna', 4, '10–12', 90], ['Prensa 45°', 3, '12–15', 120], ['Puente de glúteo con barra', 3, '12–15', 75],
        ['Extensión de cuádriceps', 3, '12–15', 60], ['Elevación de talones de pie', 3, '12–15', 60]] },
      { id: 'g5', name: 'Día 4 · Torso y abdomen', ex: [
        ['Press inclinado con mancuernas', 3, '10–12', 90], ['Remo con mancuerna', 3, '10–12', 90], ['Elevaciones laterales', 3, '12–15', 60],
        ['Extensión de tríceps en polea', 2, '12–15', 60], ['Curl martillo', 2, '12', 60], ['Dead bug', 3, '8 por lado', 45]] },
      { id: 'g6', name: 'Descanso', rest: true, ex: [] }
    ]
  },
  tp4: {
    name: 'Torso / Pierna · 4–5 días',
    desc: 'El plan de definición inicial: básicos pesados, 1–2 repeticiones en reserva.',
    days: [
      { id: 'ta', name: 'Torso A · Fuerza', ex: [
        ['Press banca con mancuernas', 4, '6–8', 150], ['Remo con mancuerna', 4, '8–10', 120],
        ['Press militar con mancuernas', 3, '8–10', 120], ['Jalón al pecho', 3, '8–10', 120],
        ['Elevaciones laterales', 3, '12–15', 60], ['Curl martillo', 2, '10–12', 60], ['Extensión de tríceps en polea', 2, '10–12', 60]] },
      { id: 'pa', name: 'Pierna A', ex: [
        ['Sentadilla en Smith', 4, '6–8', 150], ['Peso muerto rumano', 3, '8–10', 120],
        ['Zancadas / split squat búlgaro', 3, '10 por pierna', 90], ['Curl femoral sentado', 3, '10–12', 75], ['Elevación de talones de pie', 3, '12–15', 60]] },
      { id: 'tb', name: 'Torso B · Volumen', ex: [
        ['Press inclinado con mancuernas', 4, '8–12', 120], ['Dominadas / chin-ups', 4, '8–12', 120],
        ['Aperturas en máquina / polea', 3, '12–15', 75], ['Remo en polea agarre estrecho', 3, '10–12', 90],
        ['Elevaciones laterales', 4, '12–15', 60], ['Face pull', 3, '15', 60]] },
      { id: 'pb', name: 'Pierna B + abdomen', ex: [
        ['Prensa 45°', 4, '10–12', 120], ['Hip thrust', 3, '10–12', 90], ['Extensión de cuádriceps', 3, '12–15', 75],
        ['Curl femoral tumbado', 3, '12', 75], ['Crunch en polea', 3, '12–15', 60], ['Elevaciones de piernas colgado', 3, '10–15', 60]] },
      { id: 'op', name: 'Opcional · Hombros, brazos y abdomen', ex: [
        ['Elevaciones laterales', 4, '15', 60], ['Pájaro posterior (reverse pec deck)', 3, '15', 60],
        ['Curl martillo', 3, '10–12', 60], ['Curl inclinado con mancuernas', 2, '12', 60],
        ['Press francés', 3, '10–12', 75], ['Crunch en polea', 3, '12–15', 60]] }
    ]
  }
};

/* ------------------------------------------------------------------ *
 *  Técnicas de intensidad
 * ------------------------------------------------------------------ */
const TECHNIQUES = {
  normal: { name: 'Normal', short: '' },
  drop: { name: 'Drop set / running the rack', short: 'DROP', text: 'Al llegar al fallo baja el peso y sigue sin descansar. Running the rack: recorre el rack de mancuernas hacia abajo.' },
  forced: { name: 'Repeticiones forzadas', short: 'FORZ', text: 'Al fallo, tu compañero te ayuda lo justo para sacar 2–3 repeticiones más.' },
  neg: { name: 'Negativas', short: 'NEG', text: 'Bajada lenta y controlada (3–5 s) con más peso del que puedes subir; el compañero ayuda en la subida.' },
  shock: { name: 'Choque (método Arnold)', short: 'CHOQUE', text: 'Sesión de volumen muy alto y fuera de lo habitual para romper un estancamiento. Úsala de vez en cuando, nunca como rutina.' }
};

/* ------------------------------------------------------------------ *
 *  Nutrición (Marc McLean)
 * ------------------------------------------------------------------ */
const KG_TO_LB = 2.20462;
const KCAL_FACTOR = { mantener: 15, definicion: 12, volumen: 17 };   // × peso en lb
const SOMATOTYPES = {
  ecto: { name: 'Ectomorfo', c: 55, p: 25, f: 20, desc: 'Delgado, le cuesta ganar peso.' },
  meso: { name: 'Mesomorfo', c: 40, p: 30, f: 30, desc: 'Atlético, gana músculo con facilidad.' },
  endo: { name: 'Endomorfo', c: 25, p: 35, f: 40, desc: 'Estructura ancha, acumula grasa con facilidad.' }
};

const PROTEIN_SOURCES = ['Huevos enteros', 'Claras de huevo', 'Pechuga de pollo', 'Res magra (eye of round)', 'Pavo', 'Pescado', 'Proteína de suero (whey)', 'Proteína vegetal (arroz integral / mezcla vegana)'];

/** Alimentos rápidos: [nombre, proteína, carbohidratos, grasa, azúcar] en gramos (valores aproximados). */
const FOODS = [
  ['Pechuga de pollo cocida 150 g', 46, 0, 5, 0],
  ['Arroz blanco cocido 200 g', 5, 56, 1, 0],
  ['Huevo entero', 6, 1, 5, 0],
  ['Claras de huevo (3)', 11, 1, 0, 1],
  ['Whey 1 scoop (30 g)', 24, 3, 2, 2],
  ['Avena 50 g', 7, 33, 3, 1],
  ['Plátano', 1, 27, 0, 14],
  ['Papa cocida 200 g', 4, 40, 0, 2],
  ['Res magra cocida 150 g', 42, 0, 9, 0],
  ['Atún en agua (lata)', 25, 0, 1, 0],
  ['Yogur griego natural 170 g', 17, 6, 0, 6],
  ['Aguacate ½', 1, 6, 11, 0],
  ['Pan integral (2 rebanadas)', 8, 24, 2, 4],
  ['Miel 1 cucharada', 0, 17, 0, 17],
  // 6.2 · alimentos "indispensables" (Nutrición y Genética)
  ['Brócoli cocido 1 taza', 4, 11, 1, 2],
  ['Nueces 20 g (5 piezas)', 3, 3, 13, 1],
  ['Aceite de oliva 1 cucharada', 0, 0, 14, 0],
  ['Manzana mediana', 0, 25, 0, 19],
  ['Kiwi (2)', 2, 20, 1, 12],
  ['Kéfir natural 250 ml', 9, 11, 8, 11],
  ['Lentejas cocidas 1 taza', 18, 40, 1, 4],
  ['Chocolate 70 % 20 g', 2, 9, 8, 5]
];

/* ------------------------------------------------------------------ *
 *  6.2 · Nutrición y Genética (Jorge Dotto), ideas en palabras propias
 *  y solo lo que tiene buen respaldo; lo dudoso del libro se dejó fuera.
 * ------------------------------------------------------------------ */
// "¿Hambre o antojo?": [id, pregunta, respuesta que apunta a hambre real]
const HUNGER_QS = [
  ['any', '¿Te comerías cualquier cosa, por ejemplo pollo con arroz o una fruta?', true],
  ['sudden', '¿Las ganas llegaron de golpe, no poco a poco?', false],
  ['hours', '¿Hace más de 3–4 horas de tu última comida?', true],
  ['trigger', '¿Hay algo detrás: estrés, aburrimiento, tristeza, festejo o estar con gente?', false],
  ['sleep', '¿Dormiste mal anoche?', false]
];
const TRIGGERS = { estres: '😤 Estrés', aburrido: '🥱 Aburrimiento', triste: '😔 Tristeza o soledad', festejo: '🎉 Festejo', social: '👥 Con gente', cansado: '😴 Cansancio', ninguno: '🤷 Nada en especial' };
// Los alimentos más adictivos (escala de Yale) y un cambio que se parece y no rompe el día
const CRAVING_SWAPS = [
  ['🍕 Pizza', 'Tortilla o pan integral con pollo, tomate y un poco de queso al horno'],
  ['🍫 Chocolate', '2 cuadritos (20 g) de chocolate 70 % o más, despacio'],
  ['🍟 Papas o frituras', 'Palomitas naturales, aceitunas o zanahoria y pepino con limón'],
  ['🍪 Galletas o pan dulce', 'Manzana con 5 nueces'],
  ['🍦 Helado', 'Yogur griego congelado con fruta picada'],
  ['🍔 Hamburguesa', 'Hamburguesa casera de res magra con pan integral'],
  ['🥤 Refresco', 'Agua mineral con limón y hielo, o refresco sin azúcar'],
  ['🧀 Queso', 'Queso fresco o cottage en porción medida']
];
const CRAVING_STEPS = [
  'Toma un vaso grande de agua (medio litro también ayuda antes de comer).',
  'Espera 10 minutos haciendo otra cosa: camina, ordena, sal a tomar aire.',
  'Si sigue, elige el cambio de la lista o una porción pequeña y medida, y disfrútala sin culpa.',
  'Anótalo: ver el patrón (cuándo y por qué) es lo que lo cambia.'
];
// Calidad del día: lo que más repiten las listas de Harvard y la Clínica Mayo
const QUALITY = [
  ['verde', '🥦', 'Verdura verde o crucífera', 'brócoli, espinaca, kale, col'],
  ['fruta', '🍎', '2 frutas o más', 'manzana, kiwi, frutos rojos, plátano'],
  ['fibra', '🌾', 'Integral o legumbre', 'avena, frijoles, lentejas, arroz integral'],
  ['grasa', '🫒', 'Grasa buena', 'aceite de oliva, aguacate, 5 nueces'],
  ['fermentado', '🥛', 'Fermentado', 'yogur, kéfir, chucrut, kimchi'],
  ['color', '🌈', 'Plato de colores', '3 colores distintos en una comida']
];
// Molestias digestivas: síntomas y posibles culpables para ver patrones
const GUT_SYMPTOMS = { hinchazon: 'Hinchazón', gases: 'Gases', dolor: 'Dolor de panza', acidez: 'Acidez', diarrea: 'Diarrea', pesadez: 'Pesadez o sueño', retencion: 'Retención de líquidos' };
const GUT_SUSPECTS = {
  lacteos: ['🥛 Lácteos', 'Si es la lactosa: los quesos curados casi no tienen y el yogur suele caer mejor. Hay leche deslactosada y pastillas de lactasa.'],
  trigo: ['🍞 Pan, harina o pasta', 'No dejes el gluten por tu cuenta si sospechas celiaquía: primero el análisis de sangre, porque sin gluten sale falso negativo.'],
  sal: ['🧂 Mucha sal', 'Meta: menos de 5 g de sal al día. Lo que más trae: embutidos, sopas instantáneas y snacks; condimenta con hierbas y limón.'],
  procesados: ['📦 Ultraprocesados', 'Revisa la lista de ingredientes: entre menos ingredientes, mejor. Algunos emulsionantes (E4xx) caen mal a ciertas personas.'],
  picante: ['🌶️ Picante o grasa', 'Prueba porciones más chicas y no cenar pesado justo antes de dormir.'],
  alcohol: ['🍺 Alcohol', 'El alcohol irrita y además frena la recuperación muscular.'],
  legumbres: ['🫘 Legumbres o crucíferas', 'Dan gases por su fibra (que tu microbiota sí agradece). Súbelas poco a poco y remójalas bien.']
};
const PROBIOTICS = ['Yogur natural', 'Kéfir (más de 30 cepas)', 'Chucrut sin pasteurizar', 'Kimchi', 'Tempeh', 'Miso (sin hervirlo)', 'Natto', 'Kombucha (lleva algo de alcohol)'];
const PREBIOTICS = ['Plátano', 'Manzana con cáscara', 'Cebolla', 'Ajo', 'Espárrago', 'Poro (puerro)', 'Avena', 'Cebada', 'Linaza', 'Jícama'];
// Productos de temporada (Anexo II, hemisferio sur; en el norte se recorre 6 meses)
const SEASONS_SOUTH = {
  verano: { months: [11, 0, 1], fruits: 'Pera, uva, durazno, chabacano, ciruela, melón, sandía, fresa, cereza, piña', veg: 'Jitomate, papa, cebolla, espárrago, elote, albahaca, pimiento, acelga, berenjena, calabacita' },
  otono: { months: [2, 3, 4], fruits: 'Plátano, manzana, naranja, toronja, mandarina, limón, aguacate', veg: 'Lechuga, brócoli, col, coliflor, zanahoria, calabaza, camote, acelga, ejote, betabel, rábano' },
  invierno: { months: [5, 6, 7], fruits: 'Plátano, manzana, naranja, toronja, mandarina, limón, aguacate', veg: 'Brócoli, col, coliflor, zanahoria, calabaza, camote, coles de Bruselas, betabel, rábano' },
  primavera: { months: [8, 9, 10], fruits: 'Plátano, fresa, manzana, limón, piña, aguacate', veg: 'Lechuga, papa, betabel, acelga, calabacita, alcachofa, apio, chícharos' }
};
// Mitos y datos con buen respaldo
const FOOD_FACTS = [
  ['La sal rosa o de mar es más sana', 'Tienen el mismo sodio que la sal de mesa. La de mesa además lleva yodo, que previene el bocio. Lo que importa es la cantidad: menos de 5 g al día.'],
  ['El huevo sube el colesterol', 'En personas sanas el colesterol del huevo sube muy poco el de la sangre. Es muy saciante y ayuda en definición. Si tienes colesterol alto o diabetes, pregúntale a tu médico cuántos.'],
  ['Si me cae mal la leche, dejo todos los lácteos', 'Los quesos curados casi no tienen lactosa y el yogur suele tolerarse bien por la fermentación. Intolerancia a la lactosa no es lo mismo que alergia a la proteína de la leche.'],
  ['Sin gluten es más sano', 'Solo para celiacos o sensibles diagnosticados. Para el resto, los integrales (avena, cebada, centeno) protegen el corazón. Y si sospechas celiaquía, no lo quites antes del análisis.'],
  ['Los tests de intolerancias en sangre (ALCAT) sirven', 'No tienen validez científica. Una alergia real se confirma con un alergólogo.'],
  ['Un test de ADN me dice la dieta perfecta', 'Los estudios no muestran que una dieta según tus genes adelgace más que una dieta bien hecha. Calorías, proteína y constancia siguen mandando.'],
  ['La chía adelgaza', 'Aporta fibra y omega-3 vegetal, pero no quema grasa. 2 cucharadas (28 g) son unas 140 kcal.'],
  ['"Integral" en la etiqueta es suficiente', 'Mira los ingredientes: si el primero es harina de trigo refinada y el segundo azúcar, no es integral de verdad.'],
  ['El kiwi es un somnífero natural', 'Comer 2 kiwis antes de dormir ayudó un poco en un estudio pequeño. Puede sumar, pero no sustituye dormir 7–9 horas con buena rutina.']
];

/* ------------------------------------------------------------------ *
 *  Suplementos
 * ------------------------------------------------------------------ */
const SUPPLEMENTS = [
  { id: 'multi', name: 'Multivitamínico y minerales', what: 'Cubre deficiencias y ayuda contra radicales libres.', when: '1 dosis con el desayuno.' },
  { id: 'protein', name: 'Proteína de suero / vegetal', what: 'Aminoácidos esenciales de absorción rápida.', when: 'Después de entrenar y/o en ayunas.' },
  { id: 'creatine', name: 'Creatina', what: 'Recarga ATP: más fuerza y volumen celular.', when: '3–5 g diarios, con cualquier comida.' },
  { id: 'no', name: 'Precursor de óxido nítrico', what: 'Vasodilatación: más bombeo y transporte de nutrientes.', when: '30–60 min antes de entrenar.', caution: true },
  { id: 'glycerin', name: 'Glicerina farmacéutica', what: 'Hiperhidratación celular y tensión muscular.', when: '50 ml diluidos en mucha agua, 1 h antes de entrenar.', caution: true },
  { id: 'mag', name: 'Magnesio / ZMA', what: 'Rendimiento, relajación muscular y descanso.', when: 'Tópico u oral antes de dormir.' }
];

const PUMP_STEPS = [
  ['Hiperemia activa', 'La contracción intensa multiplica 3–4 veces el flujo de sangre hacia el músculo trabajado.'],
  ['Óxido nítrico (NO)', 'La enzima NOS produce NO, que dilata los vasos y satura el tejido de sangre y nutrientes.'],
  ['IGF-1', 'Estimula la síntesis de proteína y activa las células satélite.'],
  ['VEGF', 'Crea nuevos capilares (angiogénesis): más vías para que lleguen nutrientes.'],
  ['Volumen celular', 'El bombeo mete agua en la célula; esa hidratación es una señal de crecimiento que hace que las células satélite se fusionen con la fibra.']
];

/* ------------------------------------------------------------------ *
 *  Hábitos: 7 reglas de oro (se suma 1 por semana)
 * ------------------------------------------------------------------ */
const HABITS = [
  { id: 'water', name: 'Agua 2.5–3 L (limón en ayunas)', auto: 'water' },
  { id: 'sugar', name: 'Azúcar refinada ≤ 35 g', auto: 'sugar' },
  { id: 'alcohol', name: 'Sin alcohol' },
  { id: 'fresh', name: 'Cociné fresco, sin procesados ni comida rápida' },
  { id: 'meals', name: '3–4 comidas completas', auto: 'meals' },
  { id: 'soda', name: 'Agua en vez de refresco' },
  { id: 'journal', name: 'Anoté mi entreno en el diario', auto: 'journal' }
];

/* ------------------------------------------------------------------ *
 *  Mentalidad: una idea por día (ideas de los libros, en palabras propias)
 * ------------------------------------------------------------------ */
const MINDSET = [
  ['Conexión mente-músculo', 'En cada repetición pon la mente dentro del músculo que trabajas. Si no lo sientes, no lo estás reclutando del todo.', 'Arnold Schwarzenegger'],
  ['Visualiza antes de la serie', 'Antes de agarrar la barra, imagina el músculo creciendo y la repetición perfecta. Después ejecútala.', 'Arnold Schwarzenegger'],
  ['El ardor es progreso', 'El dolor de las últimas repeticiones es la señal de que estás construyendo. Las repeticiones que duelen son las que cuentan.', 'Arnold Schwarzenegger'],
  ['Ten la imagen clara', 'Ten una imagen concreta del físico que buscas: tu foto objetivo. La mente va primero y el cuerpo la sigue.', 'Arnold Schwarzenegger'],
  ['La pequeña ventaja', 'Los resultados vienen de acciones simples repetidas todos los días. Son fáciles de hacer y también fáciles de no hacer.', 'Jeff Olson, The Slight Edge'],
  ['El efecto compuesto', 'Un 1 % mejor cada día no se nota hoy. En un año es otra persona.', 'Jeff Olson, The Slight Edge'],
  ['Un hábito a la vez', 'No cambies todo de golpe. Un hábito nuevo por semana y en dos meses tienes un estilo de vida distinto.', 'Marc McLean'],
  ['Choca al músculo', 'Si llevas semanas estancado, haz algo que tu cuerpo no espera: más volumen, otra técnica u otro orden.', 'Arnold Schwarzenegger'],
  ['Anótalo todo', 'Lo que no se anota no se puede superar. Tu diario de entreno es tu biblia: pesos, series, reps y sensaciones.', 'Gym Bible'],
  ['Supera tu marca', 'Hoy tu único rival es tu registro de la semana pasada: una repetición más o un poco más de peso.', 'Sobrecarga progresiva'],
  ['Compromiso de lunes a viernes', 'Come limpio entre semana y date flexibilidad el fin de semana. Ser constante gana a ser perfecto.', 'Marc McLean'],
  ['Elige el camino difícil', 'Cada decisión de hoy (la comida, el entreno, la hora de dormir) suma o resta. No hay decisiones neutras.', 'Jeff Olson, The Slight Edge'],
  ['Calidad sobre ego', 'Rango completo y control. El músculo no sabe cuánto pesa la barra, solo siente la tensión.', 'Get The Pump'],
  ['Disfruta el bombeo', 'El bombeo es sangre y nutrientes llenando el músculo. Persíguelo con series controladas y descansos cortos en aislamiento.', 'Get The Pump']
];

/* Ventana post-entreno */
const PWO_MINUTES = 45;
const PWO_ITEMS = [
  ['pwo_protein', 'Proteína rápida (whey o vegetal)', '5–15 min después de entrenar'],
  ['pwo_carbs', 'Carbohidratos de alto índice glucémico', 'Dextrosa, fruta, miel o jugo'],
  ['pwo_creatine', 'Creatina 3–5 g', 'Con esta comida o con otra: el momento no importa']
];

/* ------------------------------------------------------------------ *
 *  RIR / RPE
 * ------------------------------------------------------------------ */
const RIR_OPTIONS = [
  [0, 'RIR 0 · RPE 10 · al fallo'], [1, 'RIR 1 · RPE 9'], [2, 'RIR 2 · RPE 8'], [3, 'RIR 3 · RPE 7'], [4, 'RIR 4+ · RPE ≤6 · fácil']
];

/* ------------------------------------------------------------------ *
 *  McDonald's México (del Excel del usuario: FatSecret México, datos no oficiales)
 *  [nombre, kcal, proteína, carbohidratos, grasa]; null = la fuente no trae el dato
 * ------------------------------------------------------------------ */
const MCDONALDS = [
  ['Hamburguesa', 258, 11.6, 36.5, 7.3],
  ['Hamburguesa con Queso', 409, null, null, null],
  ['Hamburguesa Doble con Queso', 450, null, null, null],
  ['Hamburguesa Triple con Queso', 548, null, null, null],
  ['Cuarto de Libra con Queso', 530, null, null, null],
  ['Cuarto de Libra Doble con Queso', 778, null, null, null],
  ['Big Mac', 540, 25, 52, 27],
  ['McNífica', 539, 27, 40, 30],
  ['McNífica Doble', 787, 47, 41, 48],
  ['McPollo', 516, 19, 34, 25],
  ['McNuggets 4', 166, null, null, null],
  ['McNuggets 10', 430, null, null, null],
  ['McMuffin Huevo Salchicha', 494, null, null, null],
  ['McBurrito a la Mexicana', 519, 22, 9, 36, 'Los carbohidratos (9 g) parecen bajos para la porción'],
  ['Papas Kids', 95, null, null, null],
  ['Papas Medianas', 281, null, null, null],
  ['Papas Grandes', 255, null, null, null, 'Menos kcal que las medianas en la fuente; verificar'],
  ['Papa Hashbrown', 142, null, null, null],
  ['Cono Vanilla', 162, null, null, null],
  ['Sundae Chocolate', 262, null, null, null],
  ['Sundae Fresa', 199, null, null, null],
  ['McFlurry Chocolate Oreo Mix', 424, null, null, null],
  ['Malteada Vainilla', 351, null, null, null],
  ['Pay de Manzana', 241, null, null, null],
  ['Pay de Queso', 257, null, null, null],
  ['Angus Premium Tocino', 869, 46, 71, 44, 'Descontinuado según la fuente']
];


/* ------------------------------------------------------------------ *
 *  8.0 · Tu camino: etapas, actividades, compromisos, equipo y lugares
 * ------------------------------------------------------------------ */
const STAGES = {
  1: { ico: '🌱', name: 'Empezar', who: 'Nunca he entrenado o hace años que no lo hago', goal: 'Perder el miedo y sumar confianza con acciones pequeñas.', next: 'Muévete 2 semanas seguidas (2 días activos por semana).' },
  2: { ico: '🧱', name: 'Construir el hábito', who: 'A veces entreno, pero me cuesta ser constante', goal: 'Una rutina que quepa en tu vida real.', next: 'Cumple tu meta semanal 6 de las últimas 8 semanas.' },
  3: { ico: '🚀', name: 'Mejorar', who: 'Entreno seguido y quiero resultados', goal: 'Más fuerza, más resistencia, mejor físico: con datos.', next: 'Sostén 6 meses de constancia y mejora real en tus marcas.' },
  4: { ico: '🌎', name: 'Vivir en movimiento', who: 'Ya es parte de mi vida y quiero mantenerlo', goal: 'Disfrutar, probar deportes nuevos y conservar tu autonomía física.', next: '' }
};
const ACTIVITY_TYPES = {
  fuerza: ['🏋️', 'Fuerza'], correr: ['🏃', 'Correr'], caminar: ['🚶', 'Caminar'], bici: ['🚴', 'Bici'], nadar: ['🏊', 'Natación'],
  yoga: ['🧘', 'Yoga'], pilates: ['🤸', 'Pilates'], movilidad: ['🧎', 'Movilidad'], casa: ['🏠', 'En casa'], deporte: ['⚽', 'Deporte'], bajo: ['🌿', 'Bajo impacto'],
  eliptica: ['🌀', 'Elíptica'], escalera: ['🪜', 'Escaladora'], remo: ['🚣', 'Remo'], circuito: ['⏱️', 'Circuito 30 min'], reto: ['🏅', 'Reto peso corporal']
};
const DISTANCE_TYPES = ['correr', 'caminar', 'bici', 'nadar', 'remo'];
const BARRIERS = {
  tiempo: ['⏰', 'Falta de tiempo', 'Sesiones de 15–20 min y un plan de mantenimiento para semanas pesadas.'],
  motivacion: ['🔋', 'Se me va la motivación', 'Metas pequeñas, retos semanales y ver tu propio progreso.'],
  nosaber: ['❓', 'No sé qué hacer', 'Cada ejercicio con foto, pasos y una misión clara.'],
  verguenza: ['🙈', 'Me da pena el gym', 'Empieza en casa; cuando quieras, rutinas de gym con máquinas sencillas.'],
  cansancio: ['😮‍💨', 'Llego cansado', 'Chequeo antes de entrenar: si estás cansado, la app reduce el plan.'],
  dolor: ['🩹', 'Molestias o lesiones', 'Ejercicios adaptados y botón de dolor que frena la progresión.'],
  viajes: ['🧳', 'Viajo o cambio de horarios', 'Sesiones de hotel y reprogramar sin romper tu constancia.']
};
const HELPERS = { manana: '🌅 Entrenar temprano', amigos: '👥 Con alguien', musica: '🎧 Música', meta: '🎯 Meta pequeña', noche: '🎒 Preparé todo la noche anterior', agenda: '📅 Lo tenía agendado', corto: '⏱️ Sesión corta' };
const COMMIT_IDEAS = [
  ['Caminar 10 min después de comer', 5], ['5 min de movilidad al levantarme', 7], ['Llevar la mochila del gym lista', 3],
  ['Dormir antes de las 11 pm', 5], ['Proteína en el desayuno', 5], ['Subir escaleras en vez de elevador', 5]
];
// Equipo útil según tu situación: sin enlaces de afiliado ni comisiones, y nada de suplementos de "milagro".
const GEAR = [
  { need: 'Entrenar en casa', items: [['Bandas elásticas de resistencia (set de 3–5)', 'Lo más versátil y barato; caben en una maleta.'], ['Mancuernas ajustables', 'Si vas en serio en casa: una sola pieza reemplaza un rack.'], ['Tapete o colchoneta', 'Para core, movilidad y yoga.'], ['Barra de dominadas de puerta', 'Solo si tu marco la soporta.']] },
  { need: 'Empezar a correr', items: [['Tenis de running probados en tienda', 'Lo único realmente importante: que te queden cómodos. No necesitas los más caros.'], ['Calcetines técnicos', 'Evitan ampollas.'], ['Reloj o app con GPS', 'Opcional; tu teléfono basta al inicio.']] },
  { need: 'Gimnasio', items: [['Botella de agua y toalla', 'Lo básico.'], ['Cinturón de levantamiento', 'Solo cuando ya levantes pesado en sentadilla o peso muerto; no hace falta al principio.'], ['Straps', 'Para remos y peso muerto pesados cuando el agarre falla antes que la espalda.']] },
  { need: 'Viajes', items: [['Bandas elásticas + liga mini', 'Con eso y tu peso corporal tienes una sesión completa en el hotel.'], ['Cuerda para saltar', 'Cardio en 2 m².']] }
];
const SUPPLEMENT_HONEST = 'Lo único con evidencia sólida para la mayoría: proteína (si no llegas comiendo) y creatina monohidratada. Lo demás es opcional o marketing.';
const PLACES = [['🏋️', 'Gimnasios', 'gimnasio'], ['🧘', 'Clases de yoga', 'clases de yoga'], ['🤸', 'Pilates', 'pilates'], ['🏊', 'Albercas', 'alberca pública'], ['🏃', 'Parques para correr', 'parque para correr'], ['⚽', 'Canchas y ligas', 'cancha deportiva'], ['🧗', 'Escalada', 'muro de escalada'], ['🥊', 'Box o artes marciales', 'gimnasio de box']];
const HOTEL_SESSION = [['Sentadilla sin peso', 3, '15–20', 45], ['Lagartijas', 3, '8–15', 60], ['Zancadas sin peso', 3, '10 por pierna', 45], ['Puente de glúteo', 3, '15–20', 45], ['Superman', 2, '12', 45], ['Plancha', 3, '30–45 s', 45]];
const LEVEL_NAMES = ['Primer paso', 'En marcha', 'Constante', 'Comprometido', 'Atleta en construcción', 'Atleta', 'Referente', 'Leyenda personal'];
