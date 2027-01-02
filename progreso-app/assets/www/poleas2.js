'use strict';
/* =====================================================================
 *  69.0 · Polea, segunda parte
 *  "Faltan varios ejercicios de polea... hay uno para deltoides donde solo una mano" — Daniel.
 *  1. 23 ejercicios nuevos, sobre todo a un brazo y de pierna, con pasos propios.
 *  2. Dibujo animado propio (exfotos.js) para los que no tienen foto libre: se ve en todas las copias.
 *  3. Clips en movimiento, SOLO en la copia del dueño, en personal/ex/cl y fuera del repositorio: son de BarBend, cuyos términos
 *     autorizan una copia para uso personal y no comercial con su aviso. Sin esa carpeta XCL no existe y nada cambia.
 *  4. Buscador: entiende acentos, "una mano", "deltoides", "cable" y palabras en cualquier orden.
 * ===================================================================== */
/* [nombre, grupo, tipo, patrón, ícono, foto libre, [pasos], error, dibujo] */
const PO2 = [
  ['Elevación lateral inclinada a un brazo en polea', 'hombro', 'a', 'elev-lat', 'lateral', null, ['Polea abajo. Sujétate del poste con una mano y deja caer el cuerpo hacia el otro lado.', 'Con el brazo libre, sube la manija hacia afuera hasta la altura del hombro.', 'Baja lento. Termina un lado y cambia.'], 'Subir el hombro hacia la oreja o jalar con el cuerpo.', 'pLatInc'],
  ['Pájaro a un brazo en polea de pie', 'hombro', 'a', 'deltoide-post', 'reardelt', null, ['Polea a la altura del hombro, de lado. Toma el cable con la mano contraria, cruzando el pecho.', 'Abre el brazo casi recto hacia afuera y atrás, sin girar el torso.', 'Regresa lento cruzando otra vez. Cambia de lado.'], 'Girar el tronco para ayudarte.', 'pPajaro'],
  ['Elevación frontal a un brazo en polea', 'hombro', 'a', 'elev-front', 'lateral', 'Front_Cable_Raise', ['De espaldas a la polea baja, manija en una mano.', 'Sube el brazo al frente, casi recto, hasta la altura del hombro.', 'Baja lento. Termina un lado y cambia.'], 'Echar el cuerpo hacia atrás para subir.', null],
  ['Elevación frontal con cuerda en polea', 'hombro', 'a', 'elev-front', 'lateral', null, ['De espaldas a la polea baja, la cuerda pasa entre las piernas.', 'Sube los dos brazos al frente hasta la altura del hombro.', 'Baja lento sin soltar la tensión.'], 'Arquear la espalda baja.', 'pFrontal'],
  ['Press de hombro a un brazo en polea', 'hombro', 'c', 'empuje-v', 'ohp', null, ['Polea abajo, manija a la altura del hombro y abdomen firme.', 'Empuja hacia arriba hasta casi estirar el brazo.', 'Baja lento a la altura de la barbilla. Cambia de lado.'], 'Inclinar el cuerpo hacia el otro lado.', 'pPress1'],
  ['Rotación externa a 90° en polea', 'hombro', 'a', 'manguito', 'rotation', null, ['De frente a la polea, codo a la altura del hombro y doblado a 90°.', 'Gira el antebrazo hacia arriba sin mover el codo.', 'Baja lento. Usa poco peso.'], 'Bajar el codo o usar demasiado peso.', 'pRot90'],
  ['Press cruzado a un brazo en polea', 'pecho', 'c', 'empuje-h', 'bench', null, ['De lado, polea a la altura del pecho y la otra mano en el poste.', 'Empuja y cruza el brazo por delante del pecho.', 'Regresa lento hasta sentir el estiramiento. Cambia de lado.'], 'Girar todo el cuerpo en lugar de mover el brazo.', 'pCruza'],
  ['Remo inclinado en polea', 'espalda', 'c', 'remo', 'row', null, ['Polea abajo. Cadera atrás, espalda recta y rodillas un poco dobladas.', 'Jala hacia el ombligo juntando los omóplatos.', 'Estira los brazos lento sin perder la postura.'], 'Redondear la espalda o levantarte en cada repetición.', 'pRemoInc'],
  ['Remo a un brazo en polea de pie', 'espalda', 'c', 'remo', 'row', null, ['Polea a la altura del ombligo, un pie adelante.', 'Jala el codo hacia la cadera sin girar el torso.', 'Estira el brazo lento. Cambia de lado.'], 'Girar el tronco para jalar más.', 'pRemo1'],
  ['Pullover a un brazo en polea', 'espalda', 'a', 'jalon', 'row', null, ['De frente a la polea alta, torso un poco inclinado y brazo casi recto.', 'Baja la mano en arco hasta el muslo usando el dorsal.', 'Sube lento hasta estirar la espalda. Cambia de lado.'], 'Doblar el codo y jalar con el brazo.', 'pPull1'],
  ['Curl arrastrado en polea', 'biceps', 'a', 'curl', 'curl', null, ['Polea abajo, barra pegada a los muslos.', 'Sube la barra rozando el cuerpo y lleva los codos hacia atrás.', 'Baja por el mismo camino, lento.'], 'Llevar los codos al frente.', 'pDrag'],
  ['Jalón de tríceps inclinado (jackhammer)', 'triceps', 'a', 'triceps', 'triceps', null, ['Polea alta con barra. Inclínate sobre ella con los codos abiertos.', 'Empuja hacia abajo hasta estirar los brazos.', 'Sube lento hasta la altura del pecho.'], 'Usar tanto peso que la barra te levante.', 'pJack'],
  ['Extensión cruzada con dos poleas', 'triceps', 'a', 'triceps', 'triceps', null, ['Entre dos poleas altas, cruza los cables: cada mano toma el del lado contrario.', 'Estira los codos hacia abajo y afuera, con los brazos pegados al cuerpo.', 'Regresa lento.'], 'Mover los hombros en lugar de los codos.', 'pDosTri'],
  ['Extensión horizontal a un brazo en polea', 'triceps', 'a', 'triceps', 'triceps', null, ['De lado, polea a la altura del hombro y la otra mano en el poste. El codo queda arriba, a la altura del hombro.', 'Estira el brazo hacia el lado contrario sin mover el codo.', 'Regresa lento frente al pecho. Cambia de lado.'], 'Bajar el codo.', 'pHoriz'],
  ['Sentadilla goblet en polea', 'pierna', 'c', 'sentadilla', 'squat', null, ['Polea abajo, manija o cuerda pegada al pecho y pies al ancho de los hombros.', 'Baja con el pecho arriba hasta que los muslos queden paralelos al piso.', 'Sube empujando el piso con todo el pie.'], 'Dejar que el cable te jale hacia adelante.', 'pGoblet'],
  ['Peso muerto a una pierna en polea', 'femoral', 'c', 'bisagra', 'hinge', null, ['De frente a la polea baja, parado en una pierna con la rodilla un poco doblada.', 'Lleva la cadera atrás y la otra pierna hacia atrás, con la espalda recta.', 'Sube apretando el glúteo. Cambia de lado.'], 'Abrir la cadera hacia un lado.', 'pSldl'],
  ['Zancada inversa en polea', 'pierna', 'c', 'zancada', 'lunge', null, ['De frente a la polea baja, con una manija en cada mano o una sola.', 'Da un paso atrás y baja hasta que la rodilla casi toque el piso.', 'Sube empujando con la pierna de adelante.'], 'Impulsarte con la pierna de atrás.', 'pZanca'],
  ['Flexión de cadera en polea', 'pierna', 'a', 'ext-cuad', 'legext', null, ['Tobillera en la polea baja, de espaldas a la torre. Sujétate de algo firme.', 'Sube la rodilla al frente hasta la altura de la cadera.', 'Baja lento. Cambia de lado.'], 'Inclinar el torso hacia atrás.', 'pCadera'],
  ['Extensión de cuádriceps en polea', 'pierna', 'a', 'ext-cuad', 'legext', null, ['Sentado en un banco de espaldas a la polea baja, con la tobillera puesta.', 'Estira la rodilla hasta dejar la pierna recta y aprieta 1 s.', 'Baja lento. Cambia de lado.'], 'Despegar el muslo del banco.', 'pCuad'],
  ['Elevación de talones en polea', 'pantorrilla', 'a', 'pantorrilla', 'calf', null, ['De frente a la polea baja, barra en las manos y las puntas de los pies en un escalón.', 'Sube los talones lo más alto que puedas y aguanta 1 s.', 'Baja hasta sentir el estiramiento.'], 'Rebotar abajo.', 'pCalf'],
  ['Pallof con brazos arriba', 'abdomen', 'a', 'abdomen', 'plank', null, ['De espaldas a la polea a media altura, manija junto al pecho.', 'Empuja hacia arriba hasta estirar los brazos, sin arquear la espalda.', 'Regresa lento al pecho.'], 'Arquear la espalda baja.', 'pPalArr'],
  ['Plancha con remo en polea', 'abdomen', 'c', 'abdomen', 'plank', null, ['Posición de plancha frente a la polea baja, apoyado en una mano.', 'Con la otra, jala la manija hacia las costillas sin mover la cadera.', 'Estira lento. Cambia de lado.'], 'Girar la cadera.', 'pPlanRem'],
  ['Bicho muerto en polea', 'abdomen', 'a', 'abdomen', 'abs', null, ['Acostado, polea detrás de la cabeza y brazos rectos hacia el techo sosteniendo la barra.', 'Estira una pierna sin que toque el piso y sin despegar la espalda baja.', 'Regresa y alterna.'], 'Despegar la espalda baja del piso.', 'pBicho']
];
/* Otros nombres con los que la gente busca lo que ya existe. El primero se muestra debajo del nombre. */
const EX_AKA = {
  'Elevaciones laterales en polea': ['A un brazo, sujeto del poste', 'elevacion lateral a una mano unilateral'],
  'Pájaro inclinado a un brazo en polea baja': ['Deltoide posterior a una mano', 'vuelo posterior'], 'Elevación lateral en polea por detrás': ['A un brazo, cable por la espalda', ''],
  'Cruce inverso en polea (deltoide posterior)': ['Pájaro con dos poleas', 'vuelo inverso'], 'Extensión a un brazo en polea alta': ['Jalón de tríceps a una mano', 'pushdown'], 'Extensión a un brazo desde polea baja': ['Sobre la cabeza, a una mano', 'copa'],
  'Pallof press con rotación': ['Leñador horizontal', 'woodchopper'], 'Curl en polea alta a un brazo': ['Curl alto a una mano', ''], 'Patada de glúteo en polea': ['A una pierna, con tobillera', 'kickback'], 'Jalón de tríceps con cuerda': ['Pushdown con cuerda', ''],
  'Press cruzado a un brazo en polea': ['Press around', ''], 'Pull-through en polea': ['Jalón entre piernas', 'cadera']
};

/* ---------- Dibujos (figura por ángulos de exfotos.js): torre + cable que sigue a la mano o al pie ---------- */
const P2_ST = [178, 180, 182, 180];   // piernas de pie
const po2F = (px, py, t, L, far, near) => xk(px, py, t, L[0], L[1], L[2], L[3], far[0], far[1], near[0], near[1]);
/* [A, B, x torre, y polea, qué sigue el cable ('hn' mano, 'fn' pie), extra] */
const PO2_DRAW = {
  pLatInc: [po2F(92, 82, 18, [196, 192, 188, 190], [300, 296], [186, 186]), po2F(92, 82, 18, [196, 192, 188, 190], [300, 296], [98, 96]), 36, 118, 'hn'],
  pPajaro: [po2F(104, 80, 0, [186, 184, 174, 176], [205, 140], [272, 276]), po2F(104, 80, 0, [186, 184, 174, 176], [205, 140], [88, 86]), 36, 47, 'hn'],
  pFrontal: [po2F(104, 80, 0, P2_ST, [172, 172], [176, 176]), po2F(104, 80, 0, P2_ST, [90, 90], [94, 94]), 36, 118, 'hn'],
  pPress1: [po2F(104, 80, 0, P2_ST, [190, 184], [140, 12]), po2F(104, 80, 0, P2_ST, [190, 184], [8, 2]), 36, 118, 'hn'],
  pRot90: [po2F(92, 80, 0, P2_ST, [190, 184], [92, 92]), po2F(92, 80, 0, P2_ST, [190, 184], [90, 8]), 168, 50, 'hn'],
  pCruza: [po2F(104, 80, 0, [186, 184, 174, 176], [292, 296], [250, 240]), po2F(104, 80, 0, [186, 184, 174, 176], [292, 296], [112, 70]), 36, 52, 'hn'],
  pRemoInc: [po2F(84, 88, 62, [160, 200, 164, 202], [148, 146], [150, 148]), po2F(84, 88, 58, [160, 200, 164, 202], [246, 128], [250, 128]), 168, 118, 'hn'],
  pRemo1: [po2F(92, 82, 6, [200, 200, 160, 184], [190, 170], [104, 100]), po2F(92, 82, 2, [200, 200, 160, 184], [190, 170], [222, 92]), 168, 64, 'hn'],
  pPull1: [po2F(88, 82, 28, [172, 192, 176, 194], [190, 176], [66, 64]), po2F(88, 82, 24, [172, 192, 176, 194], [190, 176], [182, 178]), 168, 18, 'hn'],
  pDrag: [po2F(96, 80, 0, P2_ST, [176, 172], [180, 172]), po2F(96, 80, 0, P2_ST, [226, 56], [230, 54]), 168, 118, 'hn'],
  pJack: [po2F(88, 84, 36, [166, 196, 170, 198], [220, 80], [224, 78]), po2F(88, 84, 36, [166, 196, 170, 198], [160, 162], [164, 164]), 150, 14, 'hn'],
  pDosTri: [po2F(100, 80, 0, [188, 184, 172, 176], [188, 70], [172, 290]), po2F(100, 80, 0, [188, 184, 172, 176], [196, 206], [164, 154]), 34, 18, 'x2'],
  pHoriz: [po2F(104, 80, 0, [186, 184, 174, 176], [292, 296], [86, 268]), po2F(104, 80, 0, [186, 184, 174, 176], [292, 296], [86, 88]), 36, 50, 'hn'],
  pGoblet: [po2F(100, 80, 0, P2_ST, [150, 40], [154, 36]), po2F(80, 99, 22, [96, 190, 100, 190], [150, 50], [154, 46]), 168, 118, 'hn'],
  pSldl: [po2F(94, 81, 2, [182, 184, 178, 180], [172, 172], [176, 176]), po2F(94, 82, 78, [272, 270, 174, 186], [168, 168], [172, 172]), 168, 118, 'hn'],
  pZanca: [po2F(98, 80, 0, P2_ST, [172, 172], [176, 176]), po2F(84, 101, 4, [184, 262, 88, 184], [168, 168], [172, 172]), 168, 118, 'hn'],
  pCadera: [po2F(104, 80, 0, [180, 180, 188, 196], [80, 82], [200, 160]), po2F(104, 80, 0, [180, 180, 82, 176], [80, 82], [200, 160]), 36, 118, 'fn', '<rect x="138" y="44" width="6" height="84" rx="3" fill="#3b3b3b"/>'],
  pCuad: [po2F(92, 92, 350, [92, 182, 90, 196], [196, 190], [200, 188]), po2F(92, 92, 350, [92, 182, 90, 94], [196, 190], [200, 188]), 36, 118, 'fn', '<rect x="66" y="98" width="42" height="8" rx="3" fill="#4a4a4a"/><rect x="72" y="106" width="6" height="22" fill="#3b3b3b"/><rect x="96" y="106" width="6" height="22" fill="#3b3b3b"/>'],
  pCalf: [po2F(98, 76, 0, P2_ST, [172, 172], [176, 176]), po2F(98, 68, 0, P2_ST, [172, 172], [176, 176]), 168, 118, 'hn', '<rect x="84" y="121" width="34" height="8" rx="2" fill="#4a4a4a"/>'],
  pPalArr: [po2F(106, 80, 0, P2_ST, [150, 40], [154, 36]), po2F(106, 80, 0, P2_ST, [4, 0], [8, 2]), 36, 62, 'hn'],
  pPlanRem: [po2F(88, 102, 70, [244, 244, 246, 246], [180, 180], [98, 98]), po2F(88, 102, 70, [244, 244, 246, 246], [180, 180], [262, 100]), 172, 112, 'hn'],
  pCurlAlto: [po2F(108, 80, 0, [186, 184, 174, 176], [160, 230], [272, 272]), po2F(108, 80, 0, [186, 184, 174, 176], [160, 230], [272, 52]), 36, 46, 'hn'],
  pBicho: [po2F(104, 119, 270, [2, 88, 4, 90], [0, 0], [4, 4]), po2F(104, 119, 270, [2, 88, 76, 78], [0, 0], [4, 4]), 24, 92, 'hn']
};
const po2Draw = (k, h) => {
  const [A, B, x, y, f, extra] = PO2_DRAW[k], tw = tx => `<rect x="${tx - 5}" y="12" width="10" height="116" rx="4" fill="#3b3b3b"/>`, wh = (tx, ty) => `<circle cx="${tx}" cy="${ty}" r="5.5" fill="#5c5c5c"/>`, two = f === 'x2';
  const c = two ? artFollow(166, y, A, B, 'hf', LIME) + artFollow(x, y, A, B, 'hn', LIME) : artFollow(x, y, A, B, f, LIME);
  const grip = p => `<circle r="4" cx="${A[p][0]}" cy="${A[p][1]}" fill="${LIME}">${artAnim('cx', A[p][0], B[p][0])}${artAnim('cy', A[p][1], B[p][1])}</circle>`;
  return `<svg class="hx-art xv-art" viewBox="0 0 200 140" ${h ? `height="${h}"` : ''} aria-hidden="true"><rect width="200" height="140" rx="14" fill="#0e0e0e"/><path d="M14 129 H186" stroke="#262626" stroke-width="2"/>${tw(x)}${two ? tw(166) : ''}${extra || ''}${c}${artFigure(A, B)}${wh(x, y)}${two ? wh(166, y) + grip('hf') : ''}${grip(two ? 'hn' : f)}</svg>`;
};
{ const f0 = xvPose; xvPose = function (k, h) { return PO2_DRAW[k] ? po2Draw(k, h) : f0(k, h); }; }
PO2.forEach(([n, g, t, p, icon, photo, steps, err, dr]) => {
  if (!EX[n]) EX[n] = { g, t, p, e: 'polea', pf: true, icon: ICONS[icon] ? icon : 'curl' };
  if (photo && !EX_PHOTO[n]) EX_PHOTO[n] = photo; if (!HOWTO_EX[n]) HOWTO_EX[n] = [steps, err]; if (dr) { XV_POSE[n] = dr; XV_POSES[dr] = PO2_DRAW[dr]; }
});

/* ---------- Clips en movimiento (solo en la copia del dueño) ---------- */
const xclU = f => { const p = window.XCL.dir + f + '.webp'; return typeof __A === 'function' ? __A(p) : p; };
const xclOf = n => window.XCL && window.XCL.map[n] ? xclU(window.XCL.map[n]) : null;
const xclStill = n => window.XCL && window.XCL.map[n] ? xclU(window.XCL.map[n] + '-p') : null;
{ const f0 = exIcon; exIcon = function (name, size) { const u = !EX_PHOTO[name] && !xvOwn(name) && !(window.XIL && window.XIL.map[name]) && xclStill(name); return u ? `<img class="ex-photo" src="${u}" width="${size || 44}" height="${size || 44}" loading="lazy" alt="">` : f0(name, size); }; }

/* ---------- Buscador ---------- */
const PO2_SYN = { hombro: 'hombro hombros deltoide deltoides', pierna: 'cuadriceps pierna piernas', gluteo: 'gluteo gluteos nalga pierna', femoral: 'femoral isquios pierna', espalda: 'espalda dorsal dorsales', abdomen: 'abdomen abdominales core', biceps: 'biceps brazo', triceps: 'triceps brazo', pecho: 'pecho pectoral pectorales', pantorrilla: 'pantorrilla pantorrillas gemelos chamorro' };
const po2N = s => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''), PO2_HAY = {};
/** ¿Este ejercicio contiene todas las palabras? Sin importar acentos ni orden. */
function exHit(n, q) {
  const w = po2N(q).split(/[^a-z0-9°]+/).filter(x => x && !/^(de|del|en|con|la|el|los|las|a|al|para|y|solo)$/.test(x)); if (!w.length) return true;
  const x = exInfo(n), h = PO2_HAY[n] = PO2_HAY[n] || (() => { const a = po2N(n + ' ' + (EX_AKA[n] || []).join(' ')); return ` ${a} ${PO2_SYN[x.g] || x.g} ${po2N(EQUIP[x.e])}${x.e === 'polea' ? ' polea poleas cable cables' : ''}${/un brazo|una mano|unilateral/.test(a) ? ' un brazo una mano unilateral' : ''} `; })();
  return w.every(t => h.includes(t) || (t.length > 4 && t.endsWith('s') && h.includes(t.slice(0, -1))) || (t === 'solo' || t === 'sola'));
}

/* ---------- Pasos propios para los de polea que mostraban los del grupo (algunos hablaban de mancuernas) ---------- */
const PO2_HOW = {
  'Elevaciones laterales en polea': [['De lado a la polea baja. Sujétate del poste y toma la manija con la otra mano, cruzada frente al cuerpo.', 'Sube el brazo hacia afuera, casi recto, hasta la altura del hombro.', 'Baja en 2 o 3 segundos. Termina un lado y cambia.'], 'Subir el hombro hacia la oreja o balancear el cuerpo.'],
  'Aperturas en máquina / polea': [['Ajusta el asiento para que las manos queden a la altura del pecho.', 'Junta las manos al frente con los codos un poco doblados.', 'Abre lento hasta sentir el estiramiento.'], 'Doblar mucho los codos y convertirlo en un press.'],
  'Cruces en polea': [['Entre las dos poleas, un pie adelante y el torso un poco inclinado.', 'Junta las manos en arco frente al pecho, con los codos casi fijos.', 'Abre lento hasta sentir el estiramiento.'], 'Empujar con los brazos en lugar de cerrar con el pecho.'],
  'Remo en polea agarre estrecho': [['Sentado, pies en la plataforma, rodillas un poco dobladas y espalda recta.', 'Jala hacia el ombligo con los codos pegados y junta los omóplatos.', 'Estira los brazos lento sin encorvarte.'], 'Balancear el torso para mover más peso.'],
  'Remo a una mano en polea': [['Sentado, manija en una mano y espalda recta.', 'Jala el codo hacia la cadera sin girar el torso.', 'Estira el brazo lento. Cambia de lado.'], 'Girar el tronco para jalar más.'],
  'Face pull': [['Polea a la altura de la cara, cuerda con los pulgares hacia ti.', 'Jala hacia la frente abriendo los codos y separando la cuerda.', 'Regresa lento sin perder la postura.'], 'Usar mucho peso y echar el cuerpo hacia atrás.'],
  'Curl en polea': [['De frente a la polea baja, codos pegados al cuerpo.', 'Sube la barra o las manijas hacia los hombros sin mover los codos.', 'Baja lento hasta estirar los brazos.'], 'Llevar los codos al frente o balancearte.'],
  'Curl en polea alta a un brazo': [['De lado a la polea, a la altura del hombro o un poco más arriba, con el brazo estirado hacia ella.', 'Dobla el codo y lleva la mano hacia la cabeza.', 'Estira lento sin bajar el codo. Cambia de lado.'], 'Bajar el codo.'],
  'Extensión de tríceps en polea': [['Polea alta, codos pegados al cuerpo.', 'Empuja hacia abajo hasta estirar los brazos.', 'Sube lento sin despegar los codos.'], 'Abrir los codos o empujar con el cuerpo.'],
  'Jalón de tríceps con cuerda': [['Polea alta con cuerda, codos pegados al cuerpo.', 'Empuja hacia abajo y separa la cuerda al final.', 'Sube lento sin despegar los codos.'], 'Inclinarte sobre la cuerda para empujar.'],
  'Extensión a un brazo en polea alta': [['Polea alta, manija en una mano y codo pegado al cuerpo.', 'Empuja hacia abajo hasta estirar el brazo.', 'Sube lento. Cambia de lado.'], 'Mover el codo.'],
  'Press francés con cuerda en polea': [['De espaldas a la polea, cuerda detrás de la cabeza y codos apuntando al frente.', 'Estira los brazos hacia arriba o al frente sin mover los codos.', 'Dobla lento hasta sentir el estiramiento.'], 'Abrir los codos.'],
  'Crunch en polea': [['De rodillas frente a la polea alta, cuerda junto a la cabeza.', 'Enrolla el torso llevando las costillas hacia la cadera.', 'Sube lento sin sentarte sobre los talones.'], 'Jalar con los brazos o doblar solo la cadera.'],
  'Cruce en polea a un brazo (inclinado)': [['De lado a la polea alta, torso inclinado al frente y manija en una mano.', 'Baja el brazo en arco cruzando el pecho y aprieta 1 o 2 segundos.', 'Regresa lento hasta sentir el estiramiento. Cambia de lado.'], 'Girar el torso.'],
  'Apertura en polea a un brazo de pie': [['De lado, polea a la altura del pecho y manija en una mano.', 'Cierra el brazo en arco hasta quedar frente al pecho.', 'Abre lento. Cambia de lado.'], 'Doblar el codo y empujar.']
};
Object.keys(PO2_HOW).forEach(n => { if (!HOWTO_EX[n] && !(typeof EX_META === 'object' && EX_META[n])) HOWTO_EX[n] = PO2_HOW[n]; });
EX_PHOTO['Elevaciones laterales en polea'] = 'Standing_Low-Pulley_Deltoid_Raise';   // la de antes era sentado
{ const n = 'Curl en polea alta a un brazo'; delete EX_PHOTO[n]; XV_POSE[n] = 'pCurlAlto'; XV_POSES.pCurlAlto = PO2_DRAW.pCurlAlto; }   // su foto era otro curl, acostado y a dos manos
