'use strict';
/* =====================================================================
 *  46.8 · Cada ejercicio con su imagen
 *  1) Foto real (Free Exercise DB, dominio público · img/ex/CREDITS.txt), posición inicial ↔ final.
 *  2) Ilustración propia animada (HYROX, yoga y pilates que no tienen foto libre).
 *  3) Fases de cardio (calentamiento, fuerte, descanso…) → figura corriendo o icono con intensidad.
 * ===================================================================== */
const EX_PHOTO_MORE = {"Press landmine a una mano": "Single-Arm_Linear_Jammer", "Aperturas en el suelo con mancuernas": "Dumbbell_Flyes", "Pullover con mancuerna (banco transversal)": "Bent-Arm_Dumbbell_Pullover", "Elevaciones laterales (máquina)": "Cable_Seated_Lateral_Raise", "Glute drive Magnum (discos)": "Barbell_Hip_Thrust", "Pendulum squat": "Barbell_Hack_Squat", "Belt squat": "Dumbbell_Squat", "Pullover en máquina": "Straight-Arm_Dumbbell_Pullover", "Elevación tibial": "Smith_Machine_Reverse_Calf_Raises", "Press JM con barra": "JM_Press", "Fondos en máquina sentado": "Dip_Machine", "Press francés con cuerda en polea": "Cable_Rope_Overhead_Triceps_Extension", "Extensión a un brazo en polea alta": "Cable_One_Arm_Tricep_Extension", "Extensión de tríceps declinada": "Decline_EZ_Bar_Triceps_Extension", "Curl predicador semipronado": "Preacher_Hammer_Dumbbell_Curl", "Curl inverso con barra": "Reverse_Barbell_Curl", "Colgado en barra con retracción escapular": "Scapular_Pull-Up", "Cruce en polea a un brazo (inclinado)": "Single-Arm_Cable_Crossover", "Apertura en polea a un brazo de pie": "Single-Arm_Cable_Crossover", "Jalón de tríceps con cuerda": "Triceps_Pushdown_-_Rope_Attachment", "Curl en polea alta a un brazo": "High_Cable_Curls", "Thrusters con mancuernas": "Kettlebell_Thruster", "Swings con kettlebell": "One-Arm_Kettlebell_Swings", "Saltos al cajón o step-ups": "Front_Box_Jump", "Saltos al cajón": "Front_Box_Jump", "Abdominales sit-up": "Sit-Up", "Remo (calorías)": "Rowing_Stationary", "Sentadilla goblet": "Goblet_Squat", "Saltos de cuerda": "Rope_Jumping", "Zancadas caminando": "Bodyweight_Walking_Lunge", "Zancadas": "Dumbbell_Lunges", "Push press con mancuernas": "Push_Press", "Dominadas o remo invertido": "Pullups", "Dominadas o jalón": "Pullups", "Sentadillas": "Bodyweight_Squat", "Farmer carry pesado": "Farmers_Walk", "Farmer carry": "Farmers_Walk", "Colgado de barra": "Scapular_Pull-Up", "Lanzamientos de balón medicinal": "One-Arm_Medicine_Ball_Slam", "Arrastre de oso": "Bear_Crawl_Sled_Drags", "Subida (caminadora inclinada o cuesta)": "Walking_Treadmill", "Caminadora a 10–12 % · 5–5.5 km/h (sin agarrarte)": "Walking_Treadmill", "Calentamiento: caminata plana": "Walking_Treadmill", "5 km en bici, caminadora o remo": "Bicycling_Stationary", "Ritmo conversacional (zona 2)": "Jogging_Treadmill", "Sentadilla con saco": "Goblet_Squat", "Postura del niño": "Childs_Pose", "Gato-vaca": "Cat_Stretch", "Puente": "Butt_Lift_Bridge", "Plancha lateral": "Side_Bridge", "Oruga (pliegue sentado)": "Seated_Floor_Hamstring_Stretch", "Estocada baja": "Kneeling_Hip_Flexor", "Figura 4 acostado": "Lying_Glute", "Mariposa": "Intermediate_Groin_Stretch", "Criss-cross": "Cross-Body_Crunch", "Natación (swimming)": "Superman", "Estiramiento de columna": "Seated_Floor_Hamstring_Stretch", "Patada de glúteo en cuadrupedia": "Glute_Kickback", "Plancha con toque de hombros": "Plank", "Puente a una pierna": "Single_Leg_Glute_Bridge", "Bicho muerto (dead bug)": "Dead_Bug", "Sentadilla con pausa": "Bodyweight_Squat", "Dominadas": "Pullups", "Flexiones": "Pushups", "Fondos": "Dips_-_Chest_Version", "Abdominales": "Crunches"};
Object.assign(EX_PHOTO_MORE, { 'Fondos en paralelas': 'Fondos_Paralelas', 'Lagartijas declinadas (pies en banco)': 'Lagartijas_Declinadas', 'Elevaciones de rodillas colgado': 'Rodillas_Colgado' });   // 66.0
Object.keys(EX_PHOTO_MORE).forEach(k => { if (!EX_PHOTO[k]) EX_PHOTO[k] = EX_PHOTO_MORE[k]; });

/* ---------- Figura por cinemática: pelvis + ángulos (0 = arriba, 90 = adelante, 180 = abajo) ---------- */
function xk(px, py, t, kfT, kfS, knT, knS, efU, efF, enU, enF) {
  const d = (a, l, [x, y]) => { const r = a * Math.PI / 180; return [Math.round((x + Math.sin(r) * l) * 10) / 10, Math.round((y - Math.cos(r) * l) * 10) / 10]; };
  const p = [px, py], n = d(t, 34, p), h = d(t, 12, n), kf = d(kfT, 22, p), ff = d(kfS, 22, kf), kn = d(knT, 22, p), fn = d(knS, 22, kn);
  const ef = d(efU, 17, n), hf = d(efF, 16, ef), en = d(enU, 17, n), hn = d(enF, 16, en);
  return { h, n, p, kf, ff, kn, fn, ef, hf, en, hn };
}
const XV_MAT = '<rect x="26" y="125" width="148" height="4" rx="2" fill="#2f3d10"/>';
/* Cada postura: [A, B, extra?]. B = segunda fase (respiración o movimiento). */
const XV_POSES = {
  mont: [xk(100, 80, 0, 178, 180, 182, 180, 176, 180, 184, 180), xk(100, 80, 0, 178, 180, 182, 180, 355, 0, 5, 0)],
  sol: [xk(100, 80, 0, 178, 180, 182, 180, 355, 0, 5, 0), xk(96, 80, 130, 180, 180, 180, 180, 150, 110, 155, 110)],
  perro: [xk(104, 83, 125, 200, 200, 200, 200, 125, 125, 125, 125), xk(103, 80, 128, 198, 198, 198, 198, 128, 128, 128, 128)],
  g1: [xk(100, 91, 0, 220, 220, 120, 180, 355, 0, 5, 0), xk(100, 93, 0, 220, 220, 122, 180, 0, 0, 0, 0)],
  g2: [xk(100, 91, 0, 220, 220, 120, 180, 270, 270, 90, 90), xk(100, 93, 0, 220, 220, 122, 180, 268, 268, 92, 92)],
  g3: [xk(100, 80, 90, 270, 270, 180, 180, 90, 90, 90, 90), xk(100, 80, 95, 265, 265, 180, 180, 95, 95, 95, 95)],
  tri: [xk(100, 90, 110, 220, 220, 140, 140, 0, 0, 120, 170), xk(100, 90, 112, 220, 220, 140, 140, 2, 2, 122, 172)],
  paloma: [xk(100, 116, 10, 270, 270, 95, 260, 175, 180, 185, 180), xk(100, 116, 30, 270, 270, 95, 260, 150, 150, 160, 160)],
  silla: [xk(92, 92, 35, 120, 200, 122, 200, 5, 5, 8, 8), xk(94, 90, 30, 118, 198, 120, 198, 0, 0, 3, 3)],
  sava: [xk(100, 118, 270, 90, 90, 92, 92, 100, 96, 104, 98), xk(100, 118, 270, 90, 90, 92, 92, 102, 98, 106, 100)],
  sukha: [xk(100, 112, 0, 80, 245, 100, 250, 160, 130, 165, 130), xk(100, 111, 0, 80, 245, 100, 250, 160, 130, 165, 130)],
  tors: [xk(100, 118, 270, 60, 120, 64, 124, 330, 330, 30, 30), xk(100, 118, 270, 70, 128, 74, 132, 330, 330, 30, 30)],
  pared: [xk(100, 118, 270, 0, 0, 2, 2, 260, 260, 280, 280), xk(100, 118, 270, 0, 0, 2, 2, 262, 262, 278, 278)],
  arbol: [xk(100, 80, 0, 180, 180, 130, 250, 345, 15, 15, 345), xk(100, 80, 0, 180, 180, 130, 250, 355, 5, 5, 355)],
  barco: [xk(100, 116, 330, 60, 60, 62, 62, 90, 90, 92, 92), xk(100, 116, 335, 50, 110, 52, 112, 88, 88, 90, 90)],
  cuervo: [xk(100, 74, 120, 135, 225, 137, 227, 180, 180, 182, 182), xk(100, 76, 116, 140, 230, 142, 232, 178, 180, 180, 182)],
  esfinge: [xk(100, 116, 70, 270, 270, 270, 270, 180, 90, 180, 90), xk(100, 116, 64, 270, 270, 270, 270, 180, 90, 180, 90)],
  medsep: [xk(100, 102, 70, 180, 270, 120, 120, 180, 180, 182, 182), xk(100, 102, 60, 180, 270, 120, 120, 175, 175, 177, 177)],
  cien: [xk(100, 118, 290, 60, 60, 62, 62, 95, 95, 97, 97), xk(100, 118, 290, 60, 60, 62, 62, 85, 85, 87, 87)],
  rollup: [xk(100, 118, 270, 90, 90, 92, 92, 270, 270, 272, 272), xk(100, 118, 50, 90, 90, 92, 92, 100, 100, 102, 102)],
  slstr: [xk(100, 118, 290, 70, 70, 330, 90, 120, 60, 130, 70), xk(100, 118, 290, 330, 90, 70, 70, 120, 60, 130, 70)],
  dlstr: [xk(100, 118, 290, 330, 90, 332, 92, 120, 70, 130, 80), xk(100, 118, 290, 60, 60, 62, 62, 280, 280, 282, 282)],
  almeja: [xk(100, 116, 270, 100, 240, 102, 242, 200, 330, 200, 330), xk(100, 116, 270, 100, 240, 55, 200, 200, 330, 200, 330)],
  patlat: [xk(100, 116, 270, 92, 92, 70, 70, 200, 330, 200, 330), xk(100, 116, 270, 92, 92, 112, 112, 200, 330, 200, 330)],
  cisne: [xk(100, 116, 75, 270, 270, 270, 270, 180, 90, 180, 90), xk(100, 116, 50, 270, 270, 270, 270, 160, 190, 160, 190)],
  bird: [xk(100, 102, 75, 180, 270, 182, 272, 178, 182, 180, 184), xk(100, 102, 80, 270, 270, 182, 272, 178, 182, 80, 80)],
  sierra: [xk(100, 116, 0, 90, 90, 80, 80, 270, 270, 90, 90), xk(100, 116, 50, 90, 90, 80, 80, 250, 250, 100, 100)],
  teaser: [xk(100, 116, 320, 50, 50, 52, 52, 50, 50, 52, 52), xk(100, 116, 305, 68, 68, 70, 70, 65, 65, 67, 67)],
  hollow: [xk(100, 118, 285, 75, 75, 77, 77, 280, 280, 282, 282), xk(100, 118, 290, 80, 80, 82, 82, 284, 284, 286, 286)]
};
const XV_EQ = { pared: '<rect x="104" y="20" width="8" height="106" fill="#262626"/>' };
const XV_POSE = {
  'Postura de montaña': 'mont', 'Saludo al sol (5 vueltas)': 'sol', 'Perro boca abajo': 'perro', 'Guerrero I': 'g1', 'Guerrero II': 'g2', 'Guerrero III': 'g3',
  'Triángulo': 'tri', 'Paloma': 'paloma', 'Silla': 'silla', 'Relajación final': 'sava', 'Respiración y postura fácil': 'sukha', 'Torsión supina': 'tors',
  'Torsión acostado': 'tors', 'Piernas en la pared': 'pared', 'Árbol': 'arbol', 'Barco': 'barco', 'Cuervo (o preparación)': 'cuervo', 'Esfinge': 'esfinge',
  'Media separación': 'medsep', 'El cien (hundred)': 'cien', 'Roll up': 'rollup', 'Estiramiento de una pierna': 'slstr', 'Estiramiento de dos piernas': 'dlstr',
  'Almeja': 'almeja', 'Patadas laterales': 'patlat', 'Cisne (swan)': 'cisne', 'Bird dog': 'bird', 'Sierra (saw)': 'sierra', 'Teaser': 'teaser', 'Hollow hold': 'hollow'
};
/* Movimientos de HYROX y carrera → ilustración de hxart.js */
const XV_ART = {
  'Sled push': 'push', 'Sled pull': 'pull', 'Burpee broad jumps': 'bbj', 'Burpees': 'bbj', 'Burpees sobre la barra': 'bbj', 'Burpees (penalización)': 'bbj',
  'Carrera': 'run', '1 km a ritmo de carrera': 'run', '2 km fuerte pero sostenible': 'run', 'SkiErg': 'ski', 'Wall balls': 'wb', 'Sandbag lunges': 'lunge'
};
/* Fases de cardio: [arte o icono, intensidad 0–5, etiqueta] */
const XV_PHASE = {
  'Calentamiento': ['run', 1, 'Suave'], 'Calentamiento suave': ['run', 1, 'Suave'], 'Suave': ['run', 2, 'Cómodo'], 'Fuerte': ['run', 4, 'Fuerte'],
  'Fuerte (85–95 % FC máx.)': ['run', 4, 'Fuerte'], 'Máximo esfuerzo': ['run', 5, 'Máximo'], 'Descanso': ['hourglass', 0, 'Descanso'],
  'Recupera': ['hourglass', 0, 'Recupera'], 'Recupera caminando': ['footprints', 0, 'Camina'], 'Vuelta a la calma': ['moon', 1, 'Afloja']
};
/* 46.9 · Fotos reales (Free Exercise DB) donde antes había dibujo: trineo, carrera, torsión y estiramientos de pilates. */
const XV_REAL = { 'Sled push': 'Sled_Push', 'Sled pull': 'Sled_Row', 'Carrera': 'Trail_Running_Walking', '1 km a ritmo de carrera': 'Trail_Running_Walking',
  '2 km fuerte pero sostenible': 'Trail_Running_Walking', 'Torsión supina': 'Knee_Across_The_Body', 'Torsión acostado': 'Knee_Across_The_Body',
  'Estiramiento de una pierna': 'One_Knee_To_Chest', 'Estiramiento de dos piernas': 'Hug_Knees_To_Chest', 'Teaser': 'Jackknife_Sit-Up' };
Object.keys(XV_REAL).forEach(k => { if (!EX_PHOTO[k]) EX_PHOTO[k] = XV_REAL[k]; });
const XV_RUN_PH = 'Trail_Running_Walking';
/* Estaciones del cronómetro HYROX con foto real. */
const XV_ST_PH = { run: XV_RUN_PH, push: 'Sled_Push', pull: 'Sled_Row', row: 'Rowing_Stationary', farm: 'Farmers_Walk', lunge: 'Bodyweight_Walking_Lunge' };
const xvPh = (id, cls) => `<div class="xv xv-ph${cls ? ' ' + cls : ''}"><img src="img/ex/${id}-0.webp" alt="" loading="lazy"><img class="xv-b" src="img/ex/${id}-1.webp" alt="" loading="lazy" onerror="this.remove()"></div>`;
/** Imagen de una estación en el cronómetro: foto real si existe; si no, la ilustración. */
function hxStVisual(k, pf, h) { return XV_ST_PH[k] && !pf ? xvPh(XV_ST_PH[k]).replace(/^<div class="xv xv-ph">|<\/div>$/g, '') : hxArt(k, pf, h); }

/* 46.9 · Tu propia foto: para los ejercicios que aún tienen dibujo, tomas o eliges una foto real.
   Se guarda solo en este teléfono (clave aparte para no inflar tus datos), reducida a 420 px. */
const XV_OWN_KEY = 'fierro.exfotos';
let XV_OWN = {};
try { XV_OWN = JSON.parse(localStorage.getItem(XV_OWN_KEY) || '{}') || {}; } catch (e) { XV_OWN = {}; }
function xvOwnSave() {
  try { localStorage.setItem(XV_OWN_KEY, JSON.stringify(XV_OWN)); return true; } catch (e) { return false; }
}
const xvOwn = n => XV_OWN[n] || XV_OWN[xvBase(n)] || null;
/** Botón dentro de la ficha del ejercicio (solo si no tiene foto real de la app). */
function xvOwnBtn(name) {
  if (EX_PHOTO[name] && !xvOwn(name)) return '';
  const has = !!xvOwn(name);
  return `<div class="xv-own"><label class="secondary xv-own-btn">${ico('camera', 17, 'lead')}${has ? 'Cambiar mi foto' : 'Poner foto real'}<input type="file" accept="image/*" id="xv-own-in" hidden></label>
    ${has ? '<button class="ghost" id="xv-own-del">Quitar mi foto</button>' : '<small class="muted">Tómate una foto haciendo el ejercicio. Se queda solo en tu teléfono.</small>'}</div>`;
}
function xvOwnBind(m, name, redraw) {
  const i = $('#xv-own-in', m);
  if (i) i.onchange = async ev => {
    const f = ev.target.files && ev.target.files[0]; if (!f) return;
    try {
      const url = await shrinkImage(f, 420, 0.72);
      XV_OWN[xvBase(name)] = url;
      if (!xvOwnSave()) { delete XV_OWN[xvBase(name)]; toast('No cabe otra foto: quita alguna que ya no uses'); return; }
      toast('✓ Foto guardada'); redraw();
    } catch (e) { toast('No se pudo leer la imagen'); }
  };
  const d = $('#xv-own-del', m);
  if (d) d.onclick = () => { delete XV_OWN[name]; delete XV_OWN[xvBase(name)]; xvOwnSave(); toast('Foto quitada'); redraw(); };
}

/** Nombre base: quita "(cada lado)" y similares para encontrar la imagen. */
function xvBase(n) { return String(n || '').replace(/\s*\((cada lado|por lado|c\/l)\)\s*$/i, '').trim(); }
function xvFind(n) {
  const b = xvBase(n), cands = [n, b];
  if (xvOwn(n)) return { k: 'own', id: xvOwn(n) };
  for (const c of cands) {
    if (EX_PHOTO[c]) return { k: 'ph', id: EX_PHOTO[c] };
    if (XV_ART[c]) return { k: 'art', id: XV_ART[c] };
    if (XV_POSE[c]) return { k: 'pose', id: XV_POSE[c] };
    if (XV_PHASE[c]) return { k: 'phase', id: c };
  }
  const low = b.toLowerCase();
  const hit = (m) => Object.keys(m).find(x => x.toLowerCase() === low);
  let x;
  if ((x = hit(EX_PHOTO))) return { k: 'ph', id: EX_PHOTO[x] };
  if ((x = hit(XV_POSE))) return { k: 'pose', id: XV_POSE[x] };
  if (/^\d+(\.\d+)?\s*km\b|carrera|trote|corre/i.test(b)) return { k: 'ph', id: XV_RUN_PH };
  if (/calentamiento/i.test(b)) return { k: 'phase', id: 'Calentamiento' };
  if (/descanso|recupera/i.test(b)) return { k: 'phase', id: 'Descanso' };
  return null;
}
function xvPose(k, h) {
  const p = XV_POSES[k]; if (!p) return '';
  return `<svg class="hx-art xv-art" viewBox="0 0 200 140" ${h ? `height="${h}"` : ''} aria-hidden="true">
    <rect width="200" height="140" rx="14" fill="#0e0e0e"/>${XV_MAT}${XV_EQ[k] || ''}${artFigure(p[0], p[1])}</svg>`;
}
function xvPhase(name, h) {
  const [what, lv, lab] = XV_PHASE[name];
  const bars = [1, 2, 3, 4, 5].map(i => `<i class="${i <= lv ? 'on' : ''}"></i>`).join('');
  const pic = what === 'run' ? `<div class="xv-ph xv-ph-in"><img src="img/ex/${XV_RUN_PH}-0.webp" alt="" loading="lazy"><img class="xv-b" src="img/ex/${XV_RUN_PH}-1.webp" alt="" loading="lazy"></div>`
    : ART[what] ? hxArt(what, false, h) : `<div class="xv-ic">${ico(what, 46)}</div>`;
  return `<div class="xv-phase">${pic}<div class="xv-lv"><span>${esc(lab)}</span><b>${bars}</b></div></div>`;
}
/** Imagen grande de un ejercicio (reproductor, fichas). Devuelve '' si no hay nada. */
function exVisual(name, h) {
  const f = xvFind(name); if (!f) return '';
  if (f.k === 'own') return `<div class="xv xv-ph xv-own-ph"><img src="${f.id}" alt=""></div>`;
  if (f.k === 'ph') return xvPh(f.id);
  if (f.k === 'art') return `<div class="xv">${hxArt(f.id, false, h)}</div>`;
  if (f.k === 'pose') return `<div class="xv">${xvPose(f.id, h)}</div>`;
  return `<div class="xv">${xvPhase(f.id, h)}</div>`;
}
/** Miniatura cuadrada para listas. */
function exThumb(name, size) {
  const s = size || 44, f = xvFind(name);
  if (!f) return exIcon(name, s);
  if (f.k === 'ph') return `<img class="ex-photo" src="img/ex/${f.id}-0.webp" width="${s}" height="${s}" loading="lazy" alt="">`;
  if (f.k === 'own') return `<img class="ex-photo" src="${f.id}" width="${s}" height="${s}" alt="">`;
  const svg = f.k === 'art' ? hxArt(f.id, false) : f.k === 'pose' ? xvPose(f.id) : XV_PHASE[f.id] && ART[XV_PHASE[f.id][0]] ? hxArt(XV_PHASE[f.id][0], false) : '';
  if (svg) return `<span class="xv-th" style="width:${s}px;height:${s}px">${svg.replace('<svg ', '<svg preserveAspectRatio="xMidYMid slice" ')}</span>`;
  return `<span class="xv-th xv-th-ic" style="width:${s}px;height:${s}px">${ico(XV_PHASE[f.id][0], Math.round(s * .55))}</span>`;
}
/* exIcon de data.js ahora también conoce posturas e ilustraciones. */
const _exIcon0 = exIcon;
exIcon = function (name, size) { return xvOwn(name) ? exThumb(name, size) : EX_PHOTO[name] ? _exIcon0(name, size) : (xvFind(name) ? exThumb(name, size) : _exIcon0(name, size)); };
