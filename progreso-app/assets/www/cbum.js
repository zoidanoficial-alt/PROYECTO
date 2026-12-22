'use strict';
/* =====================================================================
 *  44.0 · Aprende de los mejores: enseñanzas de Chris Bumstead llevadas a FIERRO
 *  Fuente: el resumen con marcas de tiempo que el usuario sacó de dos videos de CBum
 *  (no se copian los videos: solo ideas de entrenamiento, con el link para verlos).
 *  - Dos entrenos listos para empezar: "Pecho y tríceps: pesado + 10×10" y "Brazos: día de bombeo".
 *  - 10×10: peso sugerido para empezar en ~12 reps y terminar en ~8 con el mismo peso.
 *  - Termómetro de fuerza: si tu fuerza cae de golpe mientras bajas de peso, pide recarga o descanso.
 *  - En definición: no persigas marcas pasadas; mantener la fuerza ya es ganar.
 *  - Agarre neutro alterno en el press inclinado (una sesión sí, otra no).
 *  - Nuevas técnicas: drop set mecánico, pausa en ¼ de recorrido, triserie y 10×10.
 *  45.1: fichas "Pecho con apretón" y "Brazo superserie" + contador aprieta 2 s / baja en 4.
 * ===================================================================== */
/* Ejercicios que faltaban en el catálogo */
[
  ['Press JM con barra', 'triceps', 'c', 'triceps-c', 'barra', 0, 'bench'],
  ['Fondos en máquina sentado', 'triceps', 'c', 'triceps-c', 'maq', 1, 'dip'],
  ['Press francés con cuerda en polea', 'triceps', 'a', 'triceps', 'polea', 1, 'triceps'],
  ['Extensión a un brazo en polea alta', 'triceps', 'a', 'triceps', 'polea', 1, 'triceps'],
  ['Extensión de tríceps declinada', 'triceps', 'a', 'triceps', 'manc', 1, 'triceps'],
  ['Curl predicador semipronado', 'biceps', 'a', 'curl', 'maq', 1, 'curl'],
  ['Curl inverso con barra', 'biceps', 'a', 'curl', 'barra', 0, 'curl'],
  ['Remo con pecho apoyado (mancuernas)', 'espalda', 'c', 'remo', 'manc', 1, 'row'],
  ['Colgado en barra con retracción escapular', 'espalda', 'a', 'jalon', 'fija', 1, 'pullup'],
  ['Cruce en polea a un brazo (inclinado)', 'pecho', 'a', 'apertura', 'polea', 1, 'fly'],
  ['Apertura en polea a un brazo de pie', 'pecho', 'a', 'apertura', 'polea', 1, 'fly'],
  ['Jalón de tríceps con cuerda', 'triceps', 'a', 'triceps', 'polea', 1, 'triceps'],
  ['Curl en polea alta a un brazo', 'biceps', 'a', 'curl', 'polea', 1, 'curl']
].forEach(([n, g, t, p, e, pf, icon]) => { if (!EX[n]) EX[n] = { g, t, p, e, pf: !!pf, icon }; });

Object.assign(TECHNIQUES, {
  squeeze: { name: 'Apretón 2 s + bajada en 4 s', short: '2+4', text: 'Arriba aprietas 2 segundos con el músculo contraído; luego bajas contando 4, 3, 2, 1. Pecho arriba y espalda arqueada en las poleas para que trabaje el pecho y no el hombro.' },
  x10: { name: '10 × 10', short: '10×10', text: 'Diez series de 10 con el mismo peso y 60 s de descanso. Elige un peso con el que la primera serie te saldría de ~12 y la última caiga a ~8. Acércate a 10 en todas.' },
  mdrop: { name: 'Drop set mecánico', short: 'MEC', text: 'Sin cambiar el peso: empiezas en la postura más difícil (más estricta) y al llegar al fallo pasas a una más fuerte para sacar más reps. Ej.: extensión en polea sentado e inclinado atrás → de pie inclinado al frente.' },
  partial: { name: 'Pausa en ¼ de recorrido', short: '¼', text: 'Un cuarto de recorrido con una pausa corta en el punto que quieres enfatizar (estiramiento o contracción) antes de completar la rep.' },
  tempo: { name: 'Negativa lenta (tempo)', short: 'TEMPO', text: 'Baja en 4 a 10 segundos o pausa en el estiramiento, sin inercia. Menos peso, más tensión real y conexión mente-músculo.' },
  tri: { name: 'Triserie', short: 'TRI', text: 'Tres ejercicios del mismo músculo seguidos, con ~10 s entre ellos, atacando distintos rangos y longitudes. Descansa al terminar los tres.' }
});

const CB_VIDEOS = [
  {
    id: 'cb-push', yt: '1FOYc2rZIA0', title: 'Pecho y tríceps: pesado + 10×10', src: 'Chris Bumstead · "The Ultimate Winter Arc to Come Back Unrecognizable"', wid: 'cb-w1',
    resumen: 'Un compuesto pesado cuando estás fresco, luego un bloque de volumen 10×10, una triserie de tríceps y un cierre de tríceps más espalda alta.',
    momentos: [[21, 'Press inclinado con mancuernas: el movimiento base, pesado y al inicio'], [52, 'Escápula atrás y agarre neutro alterno para prevenir lesiones'], [115, 'El orden importa: compuestos pesados cuando estás fresco'], [185, 'Press plano 10×10 con 60 s de descanso'], [227, 'Cómo elegir el peso del 10×10: de ~12 a ~8 reps'], [287, 'La fuerza como termómetro objetivo'], [341, 'No persigas marcas pasadas en definición'], [462, 'Triserie de tríceps: JM press, fondos en máquina y press francés con cuerda'], [626, 'Por qué atacar distintos rangos del tríceps'], [784, 'Superserie final: extensión a un brazo + face pull']],
    tips: [
      ['Escápula y agarre', 'Mantén la escápula fija atrás en el press inclinado y alterna al agarre neutro la mitad de las veces: da respiro a la articulación, fortalece y reduce el riesgo de lesión.'],
      ['Orden intencional', 'Los compuestos pesados van cuando estás fresco. Evita encadenar dos presses pesados iguales (mancuerna pesada y luego barra pesada) que cargan el mismo sistema de la misma forma.'],
      ['El peso del 10×10', 'Una carga con la que la primera serie te saldría de ~12 y la última caiga a ~8 (≈ 20 % menos), sin cambiar el peso y acercándote a 10 en todas.'],
      ['La fuerza no miente', 'El espejo engaña; la fuerza es un dato. Si tu peso deja de bajar y tu fuerza cae de golpe, suele ser fatiga acumulada: un día de recarga o descanso extra.'],
      ['En definición avanzada', 'Si la fuerza baja un poco, prioriza el estímulo y el volumen controlado en vez de forzar las marcas de semanas anteriores.']
    ]
  },
  {
    id: 'cb-arms', yt: null, title: 'Brazos: día de bombeo', src: 'Chris Bumstead · video de brazos (pásame el link para ligarlo)', wid: 'cb-w2',
    resumen: 'Cuando toca desconectar de lo rígido: superseries bíceps/tríceps, 2 series por ejercicio con poco descanso, pausas parciales y drop sets hasta ~30 reps al final.',
    momentos: [[0, 'Día de bombeo: sesión simple cuando toca desconectar'], [17, 'Superseries alternadas bíceps / tríceps'], [36, 'Curl semipronado en predicador y trabajo de antebrazo'], [74, 'Pausas en ¼ de recorrido'], [110, 'Tríceps declinado: codo arriba para estirar más'], [204, '2 series por ejercicio, descansos cortos'], [591, 'Su curl favorito: estiramiento profundo'], [686, 'Drop set mecánico en la extensión en polea'], [819, 'Cierre con drop set buscando 30 reps']],
    tips: [
      ['Un día de bombeo', 'Tu plan necesita objetivos y corregir debilidades, pero de vez en cuando una sesión simple enfocada en el pump renueva las ganas.'],
      ['2 series, cerca del fallo', 'Baja de 3–4 series a 2 por ejercicio, con descansos cortos: volumen acumulado sin alargar la sesión.'],
      ['Pausas y estiramiento', 'Un cuarto de recorrido con pausa para enfatizar la contracción o el estiramiento.'],
      ['Drop set mecánico', 'Mismo peso: de la postura estricta a la más fuerte para extender la serie.']
    ]
  }
];
CB_VIDEOS.push(
  {
    id: 'cb-top10', yt: 'mtX-B5gbgmM', title: 'Sus 10 mejores ejercicios', src: 'Chris Bumstead con Jesse James West · "Top 10 Exercises To Build Muscle"', wids: ['cb-w3', 'cb-w4'],
    resumen: 'Del 10 al 1: pantorrilla de pie, press de hombro con mancuernas, remo con pecho apoyado, curl inclinado, rompecráneos declinado, sentadilla con barra, curl femoral tumbado, dominada (o jalón) con palmas hacia ti, press inclinado y peso muerto. Repartidos en tren superior y pierna.',
    momentos: [[22, '#10 Elevación de talones de pie'], [41, 'Rodillas firmes y glúteo apretado: aísla la pantorrilla'], [63, 'Rango completo casi siempre, pero depende'], [88, '#9 Press de hombro con mancuernas'], [129, 'Escápulas atrás, hombros abajo y antebrazos verticales'], [153, 'Por qué mancuernas: cuidar las articulaciones con los años'], [224, '#8 Remo con pecho apoyado · y por qué no todo va al fallo'], [270, 'Quitarle trabajo al abdomen para no ensanchar la cintura'], [334, 'Llevar los codos atrás, como jalados por un hilo'], [396, '#7 Curl inclinado con mancuernas'], [439, 'Pausa abajo y dobla solo el codo'], [519, '#6 Rompecráneos declinado, con mancuernas o polea'], [568, '¿Al fallo? Fallo técnico o máximo, según la fase'], [687, '#5 Sentadilla: usa los seguros y baja profundo'], [715, 'Rango completo con carga: así se construye la pierna'], [742, 'Descalzo o en calcetines: el arco del pie'], [786, '#4 Curl femoral tumbado'], [834, 'El tapete bajo los muslos para estirar más'], [855, 'Baja lento y caliente: aquí se desgarró'], [878, '#3 Dominada o jalón con palmas hacia ti'], [901, 'Contra la postura encorvada del teléfono'], [927, '#2 Press inclinado con mancuernas'], [947, 'El ángulo: unos 35°, no 45°'], [1027, 'Codos cerrados y escápulas atrás para cuidar el hombro'], [1081, '#1 Peso muerto convencional'], [1115, 'Straps solo cuando falla el agarre'], [1134, 'Por qué es el número uno']],
    tips: [
      ['Longevidad primero', 'Tras lesiones y cirugías ajusta ángulos: codos más cerrados y escápula controlada para seguir entrenando con los años.'],
      ['El rango importa, con contexto', 'Un buen estiramiento es una herramienta poderosa, pero no hay una regla rígida: "depende" del objetivo y del momento.'],
      ['No todo al fallo', 'No todas las series van al límite extremo ni a medias: la intensidad cambia con la fase (técnica vs. máxima exigencia).'],
      ['Simple y constante', 'Ejecuta bien los básicos, adapta lo que necesites y sostenlo en el tiempo. Sin parálisis por análisis.'],
      ['Press inclinado a 35°', 'Menos inclinación de la que muchos creen (no 45°), codos recogidos y escápulas atrás: estira el pectoral superior y cuida el hombro.'],
      ['Femoral: la bajada es vital', 'Controla la excéntrica y calienta bien; él se desgarró un isquiotibial por ir rápido o en frío. Un tapete doblado bajo los muslos da más estiramiento.'],
      ['Sentadilla: el pie manda', 'La hace descalzo o en calcetines para abrir los dedos y formar el arco del pie. Solo si tu gym lo permite.'],
      ['Lo que no copias', 'Sus 6,000 kcal, 300 g de proteína y 12 series solo de femoral son de un profesional. Tus números los calcula tu temporada.']
    ]
  },
  {
    id: 'cb-esenciales', yt: null, title: 'Lo esencial para un físico estético', src: 'Chris Bumstead · básicos y estética (pásame el link para ligarlo)', wids: ['cb-w6'], cardio: 'cd6',
    resumen: 'Primero los básicos (sentadilla, banca, peso muerto y press de hombro pesado). Luego lo que más se ve: hombro lateral para la X, femoral completo, braquial y cabeza larga del tríceps, y cardio que no se coma tus piernas.',
    momentos: [[44, 'Sentadilla, banca y peso muerto: la base'], [57, 'Press de hombro pesado antes del aislamiento'], [59, 'Elevaciones laterales: hombro ancho, cintura que se ve más estrecha'], [122, 'Dorsales anchos y erectores gruesos'], [152, 'Cuida el core sin ensanchar la cintura'], [298, 'Curl femoral (parte baja) vs. peso muerto rumano (parte alta)'], [398, 'Tempo: negativas de 4 a 10 segundos'], [475, 'Braquial para llenar el hueco del brazo'], [503, 'Cabeza larga del tríceps: grosor y caída'], [849, 'Caminata inclinada: cardio sin sacrificar músculo']],
    tips: [
      ['Básicos antes que todo', 'Al empezar, sentadilla, banca y peso muerto semana a semana construyen la base de fuerza y técnica.'],
      ['Femoral completo', 'El curl femoral (más flexión de rodilla) trabaja la parte baja; el peso muerto rumano (extensión de cadera), la parte alta.'],
      ['Brazo que se ve grande', 'Braquial (curl martillo) para rellenar el hueco del codo y cabeza larga del tríceps (press francés) para el grosor.'],
      ['Tempo sobre ego', 'Negativas de 4 a 10 segundos o pausas en el estiramiento, con tensión real. Si la inercia se roba el estímulo, baja el peso.'],
      ['Cardio en definición', 'Caminata inclinada: suma gasto y pulsaciones sin desgastar tu recuperación ni tus piernas como el exceso de carrera.']
    ]
  },
  {
    id: 'cb-espalda', yt: null, title: 'Su día de espalda', src: 'Chris Bumstead · espalda (pásame el link para ligarlo)', wids: ['cb-w5'],
    resumen: 'Activa la escápula antes de cargar, varía los agarres, usa remos con apoyo cuando quieras aislar sin la espalda baja, y aprieta cada rep del bíceps en polea.',
    momentos: [[242, 'El apretón y la negativa antes que el ego'], [278, 'Baja el peso si la inercia se roba el estímulo'], [345, 'Jalón con agarre neutro cerrado: espalda media'], [364, 'Dead hang y encogimientos escapulares'], [384, 'Retraer, protraer y extender la escápula'], [428, 'Sentir qué zona trabajas: dorsal vs. espalda media'], [534, 'Remo con barra: moderado, cuida la zona lumbar'], [683, 'Remo con pecho apoyado y agarre neutro'], [817, 'Remo en máquina cargada con discos'], [1420, 'Curl en polea: aprieta como si flexionaras']],
    tips: [
      ['Activación escapular primero', 'Unos segundos de colgado y encogimientos escapulares antes de jalones y remos: sientes qué zona trabajas.'],
      ['Agarres distintos', 'Jalón con agarre neutro cerrado para espalda media; el agarre ancho en pronación queda para otro día.'],
      ['Remo libre, pero moderado', 'El remo con barra pide estabilidad y carga la zona lumbar: mantenlo moderado en vez de forzar el peso.'],
      ['Aísla con apoyo', 'Si sientes la espalda baja, cambia a remo con pecho apoyado o en máquina: llevas la espalda al límite sin depender de la lumbar.'],
      ['Apretón en el bíceps', 'En el curl en polea aprieta al máximo cada rep: fatiga rápida y conexión mente-músculo sin cargas extremas.']
    ]
  }
);
/* 45.1 · Dos videos que el usuario subió: se vieron cuadro por cuadro (subtítulos en pantalla) */
CB_VIDEOS.push(
  {
    id: 'cb-pecho2', yt: null, title: 'Pecho con apretón', src: 'Chris Bumstead con su entrenador · video de pecho', wids: ['cb-w7'], counter: true,
    resumen: 'Dos presses pesados con ayuda en las últimas reps y luego poleas a un brazo con una regla fija: aprieta 2 segundos arriba y baja en 4. Pecho arriba y espalda arqueada.',
    momentos: [[0, 'Press en máquina de discos'], [8, 'Press con mancuernas pesado: "empuja conmigo", "más despacio"'], [26, 'Cruce en polea a un brazo, inclinado: "contrae, aprieta"'], [48, '"Aprieta 2 segundos", "lento… cuatro, tres…"'], [65, 'Apertura en polea a un brazo de pie'], [114, '"Pecho arriba, arquea la espalda"']],
    tips: [
      ['Aprieta 2 segundos', 'En cada rep de polea, sostén la contracción 2 segundos. Si no puedes sostenerla, el peso es demasiado.'],
      ['Baja en 4', 'Cuenta la bajada: 4, 3, 2, 1. La negativa lenta es la mitad del estímulo.'],
      ['Pecho arriba', 'Espalda arqueada y pecho alto en las poleas: así el pectoral hace el trabajo y no el hombro frontal.'],
      ['Ayuda en las últimas', 'En los presses pesados, un compañero que ayude solo lo necesario te deja sacar 1–2 reps más con buena técnica.']
    ]
  },
  {
    id: 'cb-brazo2', yt: null, title: 'Brazo superserie', src: 'Chris Bumstead · video de brazo (sin subtítulos: armado por lo que se ve)', wids: ['cb-w8'], counter: true,
    resumen: 'Tríceps y bíceps alternados: jalón con cuerda, fondos en banco, curl en polea alta a un brazo y curl con barra estricto.',
    momentos: [[0, 'Jalón de tríceps con cuerda, codos pegados'], [15, 'Fondos en banco con pies en el piso'], [36, 'Curl en polea alta a un brazo, mano en el abdomen'], [66, 'Curl con barra de pie, lento y sin balanceo']],
    tips: [
      ['Codos pegados', 'En el jalón con cuerda los codos no se mueven: abre la cuerda abajo y aprieta.'],
      ['Sin girar el torso', 'En el curl en polea alta, la otra mano en el abdomen te mantiene fijo: solo se mueve el antebrazo.'],
      ['Estricto en la barra', 'Curl con barra sin balancear la cadera; si necesitas impulso, baja el peso.']
    ]
  }
);
CB_VIDEOS.forEach(v => { if (!v.wids) v.wids = [v.wid]; });
const CB_WORKOUTS = {
  'cb-w1': { name: 'Pecho y tríceps · pesado + 10×10', ex: [
    ['Press inclinado con mancuernas', 4, '8', 180], ['Chest press (máquina)', 10, '10', 60],
    ['Press JM con barra', 3, '10–12', 10], ['Fondos en máquina sentado', 3, '10–12', 10], ['Press francés con cuerda en polea', 3, '12–15', 120],
    ['Extensión a un brazo en polea alta', 2, '12–15', 10], ['Face pull', 2, '15–20', 60]] },
  'cb-w2': { name: 'Brazos · día de bombeo', ex: [
    ['Curl predicador semipronado', 2, '10–12', 10], ['Extensión de tríceps declinada', 2, '10–12', 60],
    ['Curl inverso con barra', 2, '12–15', 10], ['Press francés con cuerda en polea', 2, '12–15', 60],
    ['Curl inclinado con mancuernas', 2, '10–12', 10], ['Extensión de tríceps en polea', 2, '12–15', 60],
    ['Curl en polea', 1, '30 (drop set)', 10], ['Extensión de tríceps (máquina)', 1, '30 (drop set)', 0]] },
  'cb-w3': { name: 'Top 10 · tren superior', ex: [
    ['Press inclinado con mancuernas', 3, '8–10', 150], ['Remo con pecho apoyado (mancuernas)', 3, '8–12', 120], ['Press militar con mancuernas', 3, '8–10', 120],
    ['Dominadas / chin-ups', 3, '6–10', 120], ['Curl inclinado con mancuernas', 3, '10–12', 75], ['Extensión de tríceps declinada', 3, '10–12', 75]] },
  'cb-w4': { name: 'Top 10 · pierna', ex: [
    ['Sentadilla con barra', 4, '6–8', 180], ['Peso muerto', 3, '5', 180], ['Curl femoral tumbado', 3, '10–12', 90], ['Elevación de talones de pie', 4, '10–15', 60]] },
  'cb-w5': { name: 'Espalda de CBum', ex: [
    ['Colgado en barra con retracción escapular', 2, '30–45 s', 60], ['Jalón al pecho', 3, '10–12', 90], ['Remo con barra', 3, '8–10', 120],
    ['Remo con pecho apoyado (mancuernas)', 3, '10–12', 90], ['Remo sentado (máquina)', 3, '8–12', 90], ['Curl en polea', 3, '12–15', 60]] },
  'cb-w6': { name: 'Estética: hombro, brazo y femoral', ex: [
    ['Press militar con mancuernas', 3, '8–10', 120], ['Elevaciones laterales', 4, '12–15', 60], ['Curl femoral sentado', 3, '10–12', 90],
    ['Peso muerto rumano', 3, '8–10', 120], ['Curl martillo', 3, '10–12', 60], ['Press francés', 3, '10–12', 75]] },
  'cb-w7': { name: 'Pecho con apretón', ex: [
    ['Hammer Strength press', 3, '8–10', 150], ['Press banca con mancuernas', 3, '6–8', 150],
    ['Cruce en polea a un brazo (inclinado)', 3, '12 c/brazo', 60], ['Apertura en polea a un brazo de pie', 3, '12 c/brazo', 60]] },
  'cb-w8': { name: 'Brazo superserie', ex: [
    ['Jalón de tríceps con cuerda', 3, '12–15', 10], ['Curl en polea alta a un brazo', 3, '12 c/brazo', 75],
    ['Fondos en banco', 3, '12–15', 10], ['Curl con barra de pie', 3, '8–10', 90]] }
};
const CB_CUES = {
  'Press inclinado con mancuernas': () => `Banco a ~35°, codos recogidos y escápula atrás. ${cbNeutralToday() ? 'Hoy agarre NEUTRO (palmas enfrentadas).' : 'Hoy agarre normal; la próxima, neutro.'}`,
  'Chest press (máquina)': () => cbX10Txt('Chest press (máquina)'),
  'Press JM con barra': () => 'Triserie 1/3 · ~10 s y pasa a fondos en máquina',
  'Fondos en máquina sentado': () => 'Triserie 2/3 · ~10 s y pasa a press francés con cuerda',
  'Press francés con cuerda en polea': () => 'Triserie 3/3 · máximo estiramiento detrás de la cabeza; ahora sí descansa',
  'Extensión a un brazo en polea alta': () => 'Superserie con face pull, sin descanso',
  'Face pull': () => 'Postura y escápulas: codos altos, aprieta atrás',
  'Curl predicador semipronado': () => 'Superserie con tríceps · pausa en ¼ de recorrido',
  'Extensión de tríceps declinada': () => 'Codos cerrados y hacia arriba: tensión constante y más estiramiento',
  'Remo con pecho apoyado (mancuernas)': () => 'Protracción abajo y lleva los codos atrás como jalados por un hilo; agarre neutro',
  'Press militar con mancuernas': () => 'Escápulas atrás, hombros abajo; empuja sin abrir de más los codos',
  'Dominadas / chin-ups': () => 'Supinas: extensión completa arriba y buen estiramiento abajo',
  'Sentadilla con barra': () => 'Baja hasta que el isquio toque el gemelo; rodillas siguen la punta de los pies',
  'Peso muerto': () => 'Convencional; usa straps cuando el agarre ceda',
  'Curl femoral tumbado': () => 'Bajada controlada (3–4 s) y calienta bien: aquí se desgarran isquios',
  'Elevación de talones de pie': () => 'Rodillas bloqueadas y glúteo apretado para aislar el gemelo',
  'Colgado en barra con retracción escapular': () => 'Cuelga y retrae / protrae la escápula: prepara la espalda',
  'Jalón al pecho': () => 'Agarre neutro cerrado: enfoca la espalda media',
  'Remo con barra': () => 'Moderado: si la zona lumbar trabaja de más, baja el peso',
  'Remo sentado (máquina)': () => 'Pesado pero controlado: aprieta atrás un segundo',
  'Elevaciones laterales': () => 'Hombro ancho para la X: sube controlado, sin impulso',
  'Curl femoral sentado': () => 'Parte baja del femoral: bajada lenta',
  'Peso muerto rumano': () => 'Parte alta del femoral: cadera atrás, espalda neutra',
  'Curl martillo': () => 'Braquial: rellena el hueco del brazo',
  'Press francés': () => 'Cabeza larga del tríceps: grosor y caída del brazo',
  'Curl inverso con barra': () => 'Antebrazo y agarre',
  'Curl inclinado con mancuernas': () => 'Estiramiento profundo abajo, pausa breve y contrae sin balanceo',
  'Extensión de tríceps en polea': () => 'Drop set mecánico: sentado e inclinado atrás → de pie al frente',
  'Curl en polea': () => 'Drop set hasta llegar a 30 reps',
  'Extensión de tríceps (máquina)': () => 'Drop set hasta llegar a 30 reps'
};

const CB_CUES_W = {
  'cb-w5': { 'Curl en polea': () => 'Aprieta al máximo cada rep, como si flexionaras' },
  'cb-w7': {
    'Hammer Strength press': () => 'Pesado al inicio; si tienes compañero, que ayude solo en las últimas 1–2',
    'Press banca con mancuernas': () => 'Pesado y controlado: "más despacio" en la bajada',
    'Cruce en polea a un brazo (inclinado)': () => 'Inclinado al frente, de arriba hacia abajo: aprieta 2 s y baja en 4',
    'Apertura en polea a un brazo de pie': () => 'Pecho arriba, espalda arqueada: aprieta 2 s y baja en 4'
  },
  'cb-w8': {
    'Jalón de tríceps con cuerda': () => 'Superserie con el curl en polea alta · codos pegados, abre la cuerda abajo',
    'Curl en polea alta a un brazo': () => 'Otra mano en el abdomen para no girar · aprieta arriba; ahora descansa',
    'Fondos en banco': () => 'Superserie con el curl con barra · pies en el piso, baja hasta 90°',
    'Curl con barra de pie': () => 'Lento y estricto, sin balancear la cadera; ahora descansa'
  }
};
function cbCue(wid, ex) { const f = (CB_CUES_W[wid] && CB_CUES_W[wid][ex]) || CB_CUES[ex]; return f ? f() : ''; }
/** ¿Toca agarre neutro hoy? Alterna por sesión del press inclinado. */
function cbNeutralToday() { const n = new Set(DB.lifts.filter(l => l.ex === 'Press inclinado con mancuernas').map(l => l.sid || l.date)).size; return n % 2 === 1; }
/** Peso del 10×10: el que te daría ~12 reps (1RM estimado / 1.4). */
function cbX10(ex) {
  const cut = addDays(todayStr(), -60), base = [ex, 'Press banca con mancuernas', 'Press banca con barra', 'Press banca en Smith'];
  for (const name of base) {
    const ls = DB.lifts.filter(l => l.ex === name && l.date >= cut && l.w > 0 && l.r > 0 && l.r <= 15);
    if (!ls.length) continue;
    const best = ls.reduce((a, l) => Math.max(a, e1rm(l.w, l.r)), 0), f = name === ex ? 1 : 0.9;   // otro press: 10 % menos por cambio de máquina
    const u = unitFor(ex), st = stepFor(ex, u), w = roundTo(fromKg(best * f / (1 + 12 / 30), u), st);
    return { w, u, from: name };
  }
  return null;
}
function cbX10Txt(ex) {
  const s = cbX10(ex);
  return s ? `10×10 con ${s.w} ${s.u}${s.from !== ex ? ' (calculado con tu ' + s.from.toLowerCase() + ')' : ''}: la 1ª serie te saldría de ~12, la última de ~8. Mismo peso, 60 s.` : '10×10: elige un peso con el que la 1ª serie te salga de ~12 y la última de ~8. Mismo peso, 60 s.';
}

/** Termómetro de fuerza: tus 3 ejercicios más frecuentes, últimos 10 días vs los 25 anteriores. */
function cbThermo() {
  const t = todayStr(), recent = addDays(t, -10), old = addDays(t, -35);
  const cnt = {}; DB.lifts.filter(l => l.date >= old && l.w > 0).forEach(l => { cnt[l.ex] = (cnt[l.ex] || 0) + 1; });
  const top = Object.keys(cnt).sort((a, b) => cnt[b] - cnt[a]).slice(0, 3);
  const rows = top.map(ex => {
    const best = arr => arr.reduce((a, l) => Math.max(a, e1rm(l.w, l.r)), 0), ls = DB.lifts.filter(l => l.ex === ex && l.r > 0 && l.r <= 15);
    const a = best(ls.filter(l => l.date >= recent)), b = best(ls.filter(l => l.date >= old && l.date < recent));
    return a && b ? { ex, pct: (a / b - 1) * 100 } : null;
  }).filter(Boolean);
  if (rows.length < 2) return null;
  const avg = rows.reduce((s, r) => s + r.pct, 0) / rows.length;
  const W = typeof weightEntries === 'function' ? weightEntries().filter(e => e.date >= addDays(t, -21)) : [];
  const wChange = W.length >= 4 ? W[W.length - 1].w - W[0].w : null, cut = DB.profile.phase === 'definicion';
  if (avg > -6) return { ok: true, avg, rows };
  const stuck = wChange != null && wChange > -0.3;
  return { ok: false, avg, rows, cut, stuck, txt: cut && stuck ? 'Tu fuerza cayó y tu peso dejó de bajar: suele ser fatiga o estrés acumulado. Mete un día de recarga (más carbohidratos, mismas proteínas) o un descanso extra.' : cut ? 'Tu fuerza cayó mientras bajas de peso. En definición avanzada es normal un poco; si sigue, un día de recarga o descanso extra.' : 'Tu fuerza cayó de golpe: revisa sueño y comida, y considera un descanso extra o una semana de descarga.' };
}
function cbThermoCard() {
  const T = cbThermo(); if (!T || T.ok) return '';
  return `<div class="cb-thermo">${ico('triangle-alert', 20)}<span><b>Termómetro de fuerza: ${fmt(T.avg, 1)} %</b><small>${esc(T.txt)}</small><em>${T.rows.map(r => `${esc(r.ex)} ${r.pct >= 0 ? '+' : ''}${fmt(r.pct, 1)} %`).join(' · ')}</em></span></div>`;
}

/** Copia el entreno a "Mis entrenos" (una sola vez) y devuelve su id. */
function cbEnsureWorkout(key) {
  const W = CB_WORKOUTS[key]; let w = DB.workouts.find(x => x.cb === key);
  if (!w) { w = { id: uid(), name: W.name, ex: W.ex.map(e => e.slice()), cb: key }; DB.workouts.push(w); saveData(); }
  return w;
}
function cbStart(key) { const w = cbEnsureWorkout(key); closeModal(true); showTab('train'); startSession('custom', null, w.id); renderTrain(); window.scrollTo(0, 0); }
const cbYtAt = (id, s) => `https://youtu.be/${id}?t=${s}`;
const cbMmss = s => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

function openCbVideo(id, back) {
  const V = CB_VIDEOS.find(v => v.id === id);
  openModal(`<div class="cb">
    <div class="hx-eyebrow">APRENDE DE LOS MEJORES</div><h3 style="margin:4px 44px 2px 0">${esc(V.title)}</h3><p class="small muted" style="margin:0 0 10px">${esc(V.src)}</p>
    <p class="cb-sum">${esc(V.resumen)}</p>
    ${V.yt ? `<a class="cb-yt" href="${cbYtAt(V.yt, 0)}">${ico('play', 18)}<span><b>Ver el video</b><small>Se abre en YouTube</small></span>${ico('chevron-right', 16)}</a>` : ''}
    ${V.wids.map(wid => { const W = CB_WORKOUTS[wid], mine = DB.workouts.find(x => x.cb === wid); return `<div class="pn-hero"><small>${V.wids.length > 1 ? 'ENTRENO ' + (V.wids.indexOf(wid) + 1) + ' DE ' + V.wids.length : 'EL ENTRENO'}</small><h2 style="font-size:20px">${esc(W.name)}</h2>
      <ol class="pn-steps">${W.ex.map(e => { const c = cbCue(wid, e[0]); return `<li><b>${esc(e[0])}</b><span>${e[1]} × ${esc(e[2])}</span>${c ? `<em class="cb-cue">${esc(c)}</em>` : ''}</li>`; }).join('')}</ol>
      <button class="block" data-cbgo="${wid}">${ico('play', 18, 'lead')}Empezar este entreno</button>
      <button class="secondary block" data-cbadd="${wid}" style="margin-top:8px"${mine ? ' disabled' : ''}>${mine ? 'Ya está en Mis entrenos' : 'Agregar a Mis entrenos'}</button></div>`; }).join('')}
    ${V.cardio ? `<button class="kit-item cb-cardio" data-cbcardio="${V.cardio}">${ico('heart-pulse', 22)}<span class="grow"><b>Caminata inclinada</b><small>El cardio que recomienda en definición · 35 min</small></span>${ico('play', 16)}</button>` : ''}
    <div class="ds-h">Sus criterios</div>
    ${V.tips.map(([a, b]) => `<div class="pg-rec"><b>${esc(a)}</b><small>${esc(b)}</small></div>`).join('')}
    <details class="pn-more"><summary>Momentos del video · ${V.momentos.length}</summary><div class="cb-moms">${V.momentos.map(([s, t]) => V.yt ? `<a href="${cbYtAt(V.yt, s)}"><b>${cbMmss(s)}</b><span>${esc(t)}</span></a>` : `<div><b>${cbMmss(s)}</b><span>${esc(t)}</span></div>`).join('')}</div></details>
    <p class="small muted">Ideas de entrenamiento tomadas de un resumen del video; la app no copia ni guarda el video.</p>
    <button class="ghost block" id="cb-x">← Volver</button></div>`, m => {
    $$('[data-cbgo]', m).forEach(b => b.onclick = () => cbStart(b.dataset.cbgo));
    $$('[data-cbadd]', m).forEach(b => { if (!b.disabled) b.onclick = () => { cbEnsureWorkout(b.dataset.cbadd); toast('Agregado a Mis entrenos'); openCbVideo(id, back); }; });
    const cc = $('[data-cbcardio]', m); if (cc) cc.onclick = () => { closeModal(true); startWod(cc.dataset.cbcardio); };
    $('#cb-x', m).onclick = back || (() => closeModal());
  });
}
function cbCard() {
  return `<div class="ds-h">Aprende de los mejores</div><div class="kit-list cb-list">${CB_VIDEOS.map(v => `<button class="kit-item" data-cbv="${v.id}">${ico('play', 22)}<span class="grow"><b>${esc(v.title)}</b><small>Chris Bumstead · ${v.wids.map(w => CB_WORKOUTS[w].ex.length).reduce((a, b) => a + b, 0)} ejercicios${v.wids.length > 1 ? ' en ' + v.wids.length + ' entrenos' : ''}</small></span>${ico('chevron-right', 16)}</button>`).join('')}</div>`;
}

/* Integración: Plan → Gimnasio (termómetro + biblioteca) y avisos dentro de la sesión */
window.addEventListener('load', () => {
  if (typeof gymMinimal === 'function') {
    const g0 = gymMinimal;
    gymMinimal = function (base, v, pl) {
      g0(base, v, pl);
      const th = cbThermoCard(); if (th) v.insertAdjacentHTML('afterbegin', th);
      const anchor = $('.plan-card', v) || $('.routine-card', v);
      if (anchor) anchor.insertAdjacentHTML('afterend', cbCard()); else v.insertAdjacentHTML('beforeend', cbCard());
      $$('[data-cbv]', v).forEach(b => b.onclick = () => openCbVideo(b.dataset.cbv, () => closeModal()));
    };
  }
  const rs0 = renderSession;
  renderSession = function (s) {
    const r = rs0.apply(this, arguments);
    const w = s && typeof workoutById === 'function' ? workoutById(DB.workouts.find(x => x.cb && x.name === s.dayName) ? DB.workouts.find(x => x.cb && x.name === s.dayName).id : null) : null;
    const root = $('#view-train');
    if (root && w && w.cb && !$('.cb-sess', root)) {
      const ex = sessionExercises(s), cut = DB.profile.phase === 'definicion';
      root.insertAdjacentHTML('afterbegin', `<details class="pn-more cb-sess"><summary>Indicaciones de CBum para hoy</summary><ul class="cb-cues">${ex.filter(e => cbCue(w.cb, e[0])).map(e => `<li><b>${esc(e[0])}</b><span>${esc(cbCue(w.cb, e[0]))}</span></li>`).join('')}</ul>${(CB_VIDEOS.find(v => v.wids.includes(w.cb)) || {}).counter ? '<button class="secondary block" id="cb-tempo" style="margin:4px 0 8px">Contador: aprieta 2 s · baja en 4</button>' : ''}${cut ? '<p class="pv-foot">Estás en definición: mantener tu fuerza ya es ganar. No persigas las marcas de semanas pasadas.</p>' : ''}</details>`);
    }
    const tb = root && $('#cb-tempo', root); if (tb) tb.onclick = cbTempo;
    return r;
  };
});

/** Contador de reps con apretón: "Aprieta 2, 1" → "Baja 4, 3, 2, 1", con vibración. */
function cbTempo() {
  let reps = 0, t = null;
  const seq = [['APRIETA', 2], ['APRIETA', 1], ['BAJA', 4], ['BAJA', 3], ['BAJA', 2], ['BAJA', 1]];
  openModal(`<div class="cb-tp"><div class="hx-eyebrow">APRIETA 2 S · BAJA EN 4</div><div class="cb-tp-w" id="cbt-w">LISTO</div><div class="cb-tp-n" id="cbt-n">·</div><p class="small muted" id="cbt-r">Rep 0</p>
    <button class="block" id="cbt-go">Empezar</button><button class="ghost block" id="cbt-x" style="margin-top:8px">Terminar serie</button></div>`, m => {
    const W = $('#cbt-w', m), N = $('#cbt-n', m), R = $('#cbt-r', m), go = $('#cbt-go', m);
    let i = 0;
    const tick = () => {
      if (!m.isConnected) { clearInterval(t); return; }
      const [w, n] = seq[i]; W.textContent = w; N.textContent = n; W.classList.toggle('sq', w === 'APRIETA');
      if (n === seq[i][1] && (i === 0 || i === 2)) vibrate(i === 0 ? 120 : 40);
      i++; if (i === seq.length) { i = 0; reps++; R.textContent = 'Rep ' + reps; }
    };
    go.onclick = () => { if (t) { clearInterval(t); t = null; go.textContent = 'Seguir'; return; } go.textContent = 'Pausa'; tick(); t = setInterval(tick, 1000); };
    $('#cbt-x', m).onclick = () => { clearInterval(t); closeModal(); if (reps) toast(reps + ' reps con apretón'); };
  });
}
