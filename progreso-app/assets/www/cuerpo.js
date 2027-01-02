'use strict';
/* =====================================================================
 *  48.3 · BLOQUE 3: definir sin perder músculo y entender tu cuerpo
 *  - Proteína por comida en Comida (0.4–0.55 g/kg en cada comida) y aviso de sueño en definición.
 *  - Calculadora de suplementos con dosis por tu peso y nivel de evidencia.
 *  - Guía de fotos de progreso.
 *  - Mitos, qué pasa en tu cuerpo y riesgos reales (definición extrema, diuréticos, esteroides).
 *  Sin protocolos de fármacos ni cortes de agua o sodio.
 * ===================================================================== */
function b3Kg() { return currentWeight() || 75; }
function b3Back(back) { return back ? `<button class="ghost block" id="b3-x">← Volver</button>` : `<button class="ghost block" id="b3-x">Cerrar</button>`; }
function b3BindBack(m, back) { $('#b3-x', m).onclick = () => back ? back() : closeModal(); }
/** Proteína de comida promedio de los últimos 7 días con registro. */
function b3FoodProtein() {
  const t = todayStr(), xs = [];
  for (let i = 1; i <= 7; i++) { const ms = (DB.days[addDays(t, -i)] || {}).meals || []; if (ms.length) xs.push(ms.reduce((a, m) => a + (Number(m.p) || 0), 0)); }
  return xs.length >= 3 ? Math.round(xs.reduce((a, b) => a + b, 0) / xs.length) : null;
}

/* ---------- Proteína por comida ---------- */
function b3MealProtein(day) {
  const ms = (DB.days[day || todayStr()] || {}).meals || [], by = {};
  ms.forEach(m => { by[m.slot] = (by[m.slot] || 0) + (Number(m.p) || 0); });
  return by;
}
function b3ProteinStrip() {
  const kg = b3Kg(), lo = Math.round(kg * 0.4), hi = Math.round(kg * 0.55), by = b3MealProtein();
  const ks = Object.keys(SLOTS).filter(k => k !== 'sna' || by.sna), ok = ks.filter(k => (by[k] || 0) >= lo).length;
  return `<div class="b3-pm"><div class="b3-pm-h"><b>Proteína por comida</b><small>${lo}–${hi} g en cada una · ${ok}/${ks.length} hoy</small></div>
    <div class="b3-pm-row">${ks.map(k => { const v = Math.round(by[k] || 0); return `<span class="${v >= lo ? 'ok' : v ? 'mid' : ''}"><small>${SLOTS[k]}</small><b>${v ? v + ' g' : '—'}</b></span>`; }).join('')}</div></div>`;
}
function b3SleepAlert() {
  if (DB.profile.phase !== 'definicion' || typeof tpSleep !== 'function') return '';
  const s = tpSleep(); if (!s || s.avg >= 7) return '';
  return `<button class="nu-alert check" id="b3-sleep">${ico('bed', 18)}<span><b>Duermes ${fmt(s.avg, 1)} h: tu déficit rinde menos</b><small>En un estudio chico (10 personas), dormir 5.5 h en vez de 8.5 h hizo perder menos grasa y más masa magra con la misma dieta. Apunta a 7–9 h.</small></span>${ico('chevron-right', 16)}</button>`;
}

/* ---------- Calculadora de suplementos ---------- */
function openSuppCalc(back) {
  const kg = b3Kg(), tg = typeof targets === 'function' ? targets() : { protein: Math.round(kg * 2) }, food = b3FoodProtein();
  const gap = food != null ? Math.max(0, tg.protein - food) : null, scoops = gap != null ? Math.round(gap / 25 * 2) / 2 : null;
  const S = [
    ['A', 'Creatina monohidratada', `3–5 g al día, a cualquier hora y todos los días (también los de descanso). Carga opcional: ${Math.round(kg * 0.3)} g al día en 4 tomas durante 5–7 días.`, 'Más fuerza y más músculo con el entreno. Subes ~1 kg de agua dentro del músculo: no es grasa. Segura en riñones sanos; si tienes enfermedad renal, primero tu médico.'],
    ['A', 'Cafeína', `${Math.round(kg * 3)}–${Math.round(kg * 6)} mg, 30–60 min antes de entrenar (empieza por la dosis baja). Máximo 400 mg al día.`, 'Más fuerza y aguante. Nada después de las 4 pm: dormir mal te cuesta más de lo que te da.'],
    ['A', 'Proteína en polvo', gap == null ? 'Registra tu comida 3 días y te digo cuánta te falta.' : gap < 10 ? `Ya comes ~${food} g de ${tg.protein} g: no la necesitas.` : `Comes ~${food} g de ${tg.protein} g: te faltan ~${gap} g, unos ${scoops} scoops de 25 g.`, 'Es comida, no magia: solo sirve para llegar a tu meta de proteína.'],
    ['B', 'Beta-alanina', '3.2–6.4 g al día repartidos en 2–4 tomas, por 4 semanas o más.', 'Ayuda en esfuerzos de 1–4 minutos (series largas, HYROX). El hormigueo es normal e inofensivo.'],
    ['B', 'Citrulina malato', '6–8 g 1 hora antes de entrenar.', 'Efecto pequeño en reps y bombeo. Opcional.'],
    ['C', 'Vitamina D y omega-3', 'Solo si un análisis dice que te falta, o si casi no tomas sol ni comes pescado.', 'Corrigen una deficiencia; no suman músculo extra.']
  ];
  openModal(`<div class="hx-eyebrow">BLOQUE 3</div><h3 style="margin:2px 0 4px">Suplementos con tu peso</h3>
    <p class="small muted" style="margin-top:0">Dosis calculadas para ${fmt(kg, 1)} kg. A = mucha evidencia, B = evidencia moderada, C = solo en casos concretos. Ninguno compensa comida o sueño mal planeados.</p>
    <div class="tp-rules">${S.map(([e, n, d, w]) => `<div><b><span class="b3-ev ev-${e}">${e}</span>${esc(n)}</b><small class="b3-dose">${esc(d)}</small><small>${esc(w)}</small></div>`).join('')}</div>
    <div class="ds-h">No gastes en</div>
    <ul class="tp-list no"><li>BCAA, si ya llegas a tu proteína</li><li>"Quemadores de grasa"</li><li>"Potenciadores de testosterona"</li><li>Glutamina para crecer</li></ul>
    <p class="small muted">Si tomas medicamentos, tienes presión alta, problemas de corazón o de riñón, o estás embarazada, consulta a tu médico antes de cualquier suplemento.</p>
    ${b3Back(back)}`, m => b3BindBack(m, back));
}

/* ---------- Fotos de progreso ---------- */
function openPhotoGuide(back) {
  openModal(`<div class="hx-eyebrow">BLOQUE 3</div><h3 style="margin:2px 0 4px">Cómo tomar tus fotos de progreso</h3>
    <p class="small muted" style="margin-top:0">El espejo engaña y la báscula se mueve por agua. Fotos + cintura + tendencia de peso dicen la verdad.</p>
    <div class="tp-rules">
      <div><b>1 · Cada 4 semanas</b><small>El mismo día de la semana, al despertar, en ayunas y después del baño. Antes de entrenar: el bombeo engaña.</small></div>
      <div><b>2 · Mismo lugar y luz</b><small>Luz de frente o de arriba, nunca a contraluz. La misma pared, la misma distancia (unos 2 m) y la cámara a la altura del ombligo.</small></div>
      <div><b>3 · Mismas poses</b><small>Frente relajado, perfil y espalda; los brazos a los lados sin apretar. Si quieres, agrega frente con doble bíceps.</small></div>
      <div><b>4 · Misma ropa</b><small>Short o ropa interior que deje ver cintura y piernas. Siempre la misma.</small></div>
      <div><b>5 · Compara bien</b><small>Usa Comparar → Superposición con la cuadrícula para ver la cintura, los hombros y la espalda en la misma escala.</small></div>
    </div>
    <p class="small muted">Tus fotos se quedan solo en tu teléfono.</p>
    ${b3Back(back)}`, m => b3BindBack(m, back));
}

/* ---------- Mitos ---------- */
const B3_MYTHS = [
  ['Hay que llegar al fallo en cada serie', 'Dejar 1–3 reps en reserva hace crecer casi igual y cansa menos. El fallo sirve en la última serie, sobre todo en máquinas y aislamientos.', 'Refalo 2023'],
  ['El cardio se come tu músculo', '43 estudios: el cardio no frena el crecimiento muscular. Bici o caminar interfieren menos con la fuerza de piernas que correr.', 'Schumann 2022'],
  ['Muchas repeticiones queman más grasa', 'A dieta, entrenar pesado o más ligero bajó casi la misma grasa: 0.67 contra 0.55 kg en 4 semanas. Lo decide lo que comes. Entrena igual que para ganar músculo e intenta mantener el peso en la barra.', 'Carlson 2022'],
  ['Solo el peso alto da músculo', 'Crece parecido con mucho o con poco peso, si terminas a pocas repeticiones de no poder más. El peso alto sí da más fuerza. Lo que no sirve es una serie ligera que te sobró.', 'López 2021 y Currier 2023'],
  ['Solo aprovechas 30 g de proteína por comida', 'Tu cuerpo usa más, pero repartir 0.4–0.55 g/kg en 3–6 comidas da el mejor resultado. El total del día es lo que más pesa.', 'Schoenfeld y Aragon 2018'],
  ['Comer cada 3 horas acelera el metabolismo', 'El metabolismo responde al total de calorías, no a cuántas veces comes. Elige la frecuencia que mejor controle tu hambre.', ''],
  ['Abdominales para quemar la grasa del abdomen', 'No se puede quemar grasa de una sola zona. Los abdominales crecen con el ejercicio y se ven cuando baja la grasa de todo el cuerpo.', ''],
  ['Un día de recarga reactiva tu metabolismo', 'Su efecto es pequeño. Ayudan con el ánimo y a entrenar mejor, no hacen magia.', ''],
  ['Más series siempre es mejor', 'Crece hasta donde te recuperas: ~10–20 series por músculo a la semana, subiendo poco a poco. Muy por encima de 20, el cansancio pesa más que lo que ganas.', 'Schoenfeld 2017'],
  ['Si no hay agujetas, no creciste', 'Las agujetas miden que algo fue nuevo, no cuánto creces. Lo que mide crecimiento es que subas reps o peso.', ''],
  ['El cortisol de entrenar duro te quita músculo', 'El que sube al entrenar baja solo y no frena el crecimiento. El que sí estorba es el que se queda alto por semanas: dormir poco, mucho estrés o una dieta muy agresiva.', 'West y Phillips 2012'],
  ['Vitamina D, zinc y magnesio dan más músculo', 'Solo ayudan si te faltan, y eso lo dice un análisis de sangre. Si tus niveles están bien, tomar más no suma nada.', ''],
  ['Descargar cada mes te hace crecer', 'En un programa de 9 semanas, parar una a la mitad no dio más músculo y la fuerza subió menos. Sirve cuando estás cansado, no por calendario.', 'Coleman 2024'],
  ['Hay que cambiar la rutina seguido para confundir al músculo', 'El músculo crece con tensión que va subiendo. Cambia un ejercicio cuando llevas semanas sin avanzar y ya revisaste sueño, comida y esfuerzo.', ''],
  ['El músculo se vuelve grasa si dejas de entrenar', 'Son tejidos distintos. Si dejas de entrenar y comes igual, pierdes músculo y ganas grasa al mismo tiempo, pero uno no se convierte en el otro.', '']
];
function openMyths(back) {
  openModal(`<div class="hx-eyebrow">BLOQUE 3</div><h3 style="margin:2px 0 4px">Mitos del gimnasio</h3>
    <p class="small muted" style="margin-top:0">Lo que se repite en el gym contra lo que dicen los estudios.</p>
    <div class="b3-myths">${B3_MYTHS.map(([m, r, s]) => `<details><summary><span class="b3-x">✕</span>${esc(m)}</summary><p>${esc(r)}${s ? ` <em>${esc(s)}</em>` : ''}</p></details>`).join('')}</div>
    ${b3Back(back)}`, m => b3BindBack(m, back));
}

/* ---------- Qué pasa en tu cuerpo ---------- */
function openBody(back) {
  const ph = DB.profile.phase === 'definicion' ? 'def' : 'vol';
  const draw = k => openModal(`<div class="hx-eyebrow">BLOQUE 3</div><h3 style="margin:2px 0 4px">Qué pasa en tu cuerpo</h3>
    <p class="small muted" style="margin-top:0">Para que la báscula y el espejo no te asusten.</p>
    <div class="seg" style="margin-bottom:10px"><button data-b3b="vol" class="${k === 'vol' ? 'on' : ''}">En volumen</button><button data-b3b="def" class="${k === 'def' ? 'on' : ''}">En definición</button></div>
    <div class="tp-rules">${(k === 'vol' ? [
      ['Semanas 1–2: subes 0.5–1.5 kg de golpe', 'Es glucógeno y agua (cada gramo de glucógeno guarda ~3 g de agua). No es grasa: el músculo se ve más lleno.'],
      ['El músculo real es lento', 'Principiante ~0.5–1 kg al mes, intermedio ~0.25–0.5 kg y avanzado menos. Por eso el superávit es chico.'],
      ['La fuerza llega antes que el tamaño', 'Las primeras 4–8 semanas tu sistema nervioso aprende a usar el músculo. El tamaño viene después.'],
      ['Cada entreno construye 24–48 h', 'La síntesis de proteína sigue alta 1–2 días. Por eso conviene entrenar cada músculo 2–3 veces por semana.'],
      ['Si subes más de 0.7 % por semana', 'Lo extra ya es grasa. La app te propone bajar calorías.']
    ] : [
      ['Semana 1: bajas rápido', 'Es agua y glucógeno. La grasa baja más despacio: lo ideal es 0.5–0.7 % de tu peso por semana.'],
      ['Mesetas y bajones de golpe', 'El cortisol del déficit retiene agua: la báscula se frena 1–2 semanas y luego baja de golpe. Mira la tendencia, no el día.'],
      ['El hambre sube', 'Baja la leptina y sube la grelina. Ayudan la proteína alta, las verduras de volumen, dormir bien y más comidas si te funciona.'],
      ['Te mueves menos sin darte cuenta', 'Tu cuerpo ahorra energía con menos movimiento diario. Por eso la app primero te pide pasos.'],
      ['La fuerza puede bajar un poco al final', 'Es normal cerca de tu grasa más baja. Si baja mucho y rápido, el déficit es demasiado grande.']
    ]).map(([a, b]) => `<div><b>${esc(a)}</b><small>${esc(b)}</small></div>`).join('')}
      <div><b>Tu peso diario varía 1–2 kg</b><small>Por la sal, los carbohidratos, las hormonas y el baño. La app usa tu promedio de 2–3 semanas.</small></div></div>
    ${b3Back(back)}`, m => { $$('[data-b3b]', m).forEach(b => b.onclick = () => draw(b.dataset.b3b)); b3BindBack(m, back); });
  draw(ph);
}

/* ---------- Riesgos reales ---------- */
function openRisks(back) {
  openModal(`<div class="hx-eyebrow">BLOQUE 3</div><h3 style="margin:2px 0 4px">Lo que no te dicen</h3>
    <p class="small muted" style="margin-top:0">Riesgos reales de llevar el físico al extremo. Aquí no hay protocolos: hay datos para que decidas informado.</p>
    <div class="tp-rules">
      <div><b>Definición extrema, aun natural</b><small>Un competidor natural seguido durante su preparación: su testosterona bajó de 9.22 a 2.27 ng/mL, el cortisol se duplicó y su sentadilla cayó 13.8 %. Tardó 3–6 meses en recuperarse (Rossow 2013). En mujeres, la grasa muy baja puede quitar la menstruación y debilitar los huesos.</small></div>
      <div><b>Diuréticos y cortes de agua</b><small>Causan calambres, arritmias por pérdida de potasio, desmayos y daño renal; están detrás de muertes de competidores. Además te ves más plano, no más marcado. Por eso la app nunca calcula cortes de agua ni de sodio.</small></div>
      <div><b>Esteroides anabólicos</b><small>Agrandan y endurecen el corazón, bajan el colesterol bueno y suben el malo, suben la presión y apagan tu propia testosterona (infertilidad que puede tardar meses o años en volver). También acné, caída de pelo, crecimiento de pecho en hombres, cambios de ánimo y daño en hígado y riñón. Estudios de registro encontraron alrededor de 3 veces más mortalidad en usuarios.</small></div>
      <div><b>SARMs, "prohormonas" e insulina</b><small>Los SARMs no están aprobados y también apagan tus hormonas y dañan el hígado. La insulina sin control médico puede causar una baja de azúcar mortal.</small></div>
      <div><b>Si ya usas algo</b><small>No estás solo y no te juzgamos: hazte análisis (perfil de lípidos, hematocrito, función de hígado y riñón, presión) y habla con un médico.</small></div>
    </div>
    ${b3Back(back)}`, m => b3BindBack(m, back));
}

/* ---------- Ganchos ---------- */
window.addEventListener('load', () => {
  if (typeof nuHoyTop === 'function') {
    const nh = nuHoyTop; nuHoyTop = function () {
      const h = nh.apply(this, arguments);
      if (typeof nOn === 'function' && !nOn()) return h;
      return h.replace('<div class="nu-focus', b3SleepAlert() + b3ProteinStrip() + '<div class="nu-focus');
    };
    const nb = nuBindTop; nuBindTop = function (v) { const r = nb.apply(this, arguments); const s = $('#b3-sleep', v); if (s) s.onclick = () => openBody(); return r; };
  }
  if (typeof renderPhotos === 'function') {
    const rp = renderPhotos; renderPhotos = async function (el) {
      const r = await rp.apply(this, arguments);
      try { if (el && el.isConnected && !$('#b3-pg', el)) { const g = $('.grid2', el); const html = `<button class="kit-item" id="b3-pg" style="margin:8px 0">${ico('camera', 20)}<span class="grow"><b>Cómo tomar tus fotos</b><small>Luz, poses y cada cuánto</small></span>${ico('chevron-right', 16)}</button>`; if (g) g.insertAdjacentHTML('afterend', html); else el.insertAdjacentHTML('afterbegin', html); $('#b3-pg', el).onclick = () => openPhotoGuide(); } } catch (e) { console.error(e); }
      return r;
    };
  }
  if (typeof openTp === 'function') {
    const ot = openTp; openTp = function () {
      const r = ot.apply(this, arguments);
      const k = $('#modal .kit-list');
      if (k && !$('#b3-body', k)) {
        k.insertAdjacentHTML('beforeend', [['b3-body', 'activity', 'Qué pasa en tu cuerpo', 'Por qué la báscula sube o se frena'], ['b3-sup', 'pill', 'Suplementos con tu peso', 'Dosis y qué sí sirve'], ['b3-myth', 'info', 'Mitos del gimnasio', 'Fallo, cardio, pesos ligeros…'], ['b3-risk', 'triangle-alert', 'Lo que no te dicen', 'Definición extrema, diuréticos y esteroides']].map(([id, ic, n, d]) => `<button class="kit-item" id="${id}">${ico(ic, 22)}<span class="grow"><b>${n}</b><small>${d}</small></span>${ico('chevron-right', 16)}</button>`).join(''));
        $('#b3-body', k).onclick = () => openBody(openTp); $('#b3-sup', k).onclick = () => openSuppCalc(openTp); $('#b3-myth', k).onclick = () => openMyths(openTp); $('#b3-risk', k).onclick = () => openRisks(openTp);
      }
      return r;
    };
  }
  if (typeof APR_ITEMS !== 'undefined' && !APR_ITEMS.some(x => x[0] === 'b3sup')) {
    const i = APR_ITEMS.findIndex(x => x[0] === 'supps');
    APR_ITEMS.splice(i + 1, 0, ['b3sup', 'pill', 'Suplementos con tu peso', 'Dosis para ti y qué no comprar']);
    APR_ITEMS.push(['b3body', 'activity', 'Qué pasa en tu cuerpo', 'Volumen y definición sin sustos'], ['b3myth', 'info', 'Mitos del gimnasio', 'Lo que dicen contra lo que dicen los estudios'], ['b3risk', 'triangle-alert', 'Lo que no te dicen', 'Definición extrema, diuréticos y esteroides'], ['b3foto', 'camera', 'Fotos de progreso', 'Cómo tomarlas para comparar bien']);
    const F = { b3sup: openSuppCalc, b3body: openBody, b3myth: openMyths, b3risk: openRisks, b3foto: openPhotoGuide };
    const oa = openAprende; openAprende = function () {
      const r = oa.apply(this, arguments);
      Object.keys(F).forEach(k => { const x = document.querySelector(`[data-apr="${k}"]`); if (x) x.onclick = () => { closeModal(true); F[k](openAprende); }; });
      return r;
    };
  }
});
