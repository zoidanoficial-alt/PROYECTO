'use strict';
/* =====================================================================
 *  47.4 · Dietas de película: qué comieron para sus papeles.
 *  Tom Holland (Spider-Man), Chris Hemsworth (Thor), Brad Pitt (Aquiles, Troya)
 *  y Zac Efron (Baywatch), en 5 momentos: Desayuno, Entretiempo, Comida,
 *  Entrenamiento y Cena.
 *  Honestidad: casi ninguno publicó un menú oficial. Cada platillo dice de dónde sale:
 *   · 'dijo'  → lo dijo el actor o su entrenador en entrevista.
 *   · 'rep'   → lo reportó la prensa de fitness (sin confirmación directa).
 *   · 'rec'   → ejemplo armado por la app con las reglas que sí se conocen.
 *  Los macros se calculan con la base de la app; "Tu porción" escala a tu proteína por comida
 *  (reusa cbkMac / cbkScale / cbkItems de cbcocina.js).
 * ===================================================================== */

/* Ingredientes que faltaban (USDA, por 100 g). */
[
  ['quinoa', 'Quinoa cocida', 120, 4.4, 21.3, 1.9, 'cer', 'cocido', { 'taza': 185 }],
  ['pasas', 'Pasas', 299, 3.1, 79.2, 0.5, 'fru', '', { 'cucharada': 10 }],
  ['leche_alm', 'Leche de almendra sin azúcar', 15, 0.6, 0.6, 1.1, 'otr', '', { 'taza': 240 }],
  ['pita_i', 'Pan pita integral', 266, 9.8, 55, 2.6, 'cer', '', { 'pieza': 64 }],
  ['pavo_p', 'Pechuga de pavo asada', 147, 30.1, 0, 2.1, 'prot', 'cocido', { 'porción': 120 }],
  ['bacalao', 'Bacalao (pescado blanco)', 105, 22.8, 0, 0.9, 'prot', 'cocido', { 'filete': 180 }]
].forEach(f => { if (!NF_BY[f[0]]) { NF.push(f); NF_BY[f[0]] = f; } });

const CD_MOM = [['des', 'Desayuno'], ['ent', 'Entretiempo'], ['com', 'Comida'], ['entr', 'Entrenamiento'], ['cen', 'Cena']];
const CD_SLOT = { des: 'des', ent: 'sna', com: 'com', entr: 'sna', cen: 'cen' };
const CD_SRC = { dijo: ['Lo dijo él o su entrenador', 'ok'], rep: ['Reportado por la prensa', 'rep'], rec: ['Ejemplo con sus reglas', 'rec'] };

const CD = [
  { id: 'holland', n: 'Tom Holland', rol: 'Spider-Man', ico: '🕷️',
    meta: 'Entrenador: George Ashwell. Cuerpo ligero y atlético para acrobacias: más proteína y comida sencilla.',
    kcal: 'Sin cifra oficial',
    reglas: ['"80 % dieta y 20 % ejercicio", en sus palabras.', 'Desayuno rápido: si tiene que cocinar, "se le hace lento el día".', 'Si no está en volumen, se salta la comida del mediodía.', 'Le encantan las papas "en cualquier forma"; proteína de bacalao o pollo.', 'Comida libre: hamburguesa doble con cebolla cruda; dice que las tiene seguido.'],
    fuente: 'Entrevistas de Tom Holland con Men\'s Health, resumidas por Generation Iron y Fitness Volt (Spider-Man: Far From Home y siguientes).',
    menu: {
      des: { n: 'Avena con frutos rojos, nueces y licuado', src: 'dijo', i: [['avena', 60], ['leche_d', 200], ['arandano', 60], ['fresa', 80], ['nuez', 15], ['whey', 30, 'en licuado aparte']], pasos: ['Cocina la avena con la leche 3–4 min.', 'Sirve con frutos rojos y nueces.', 'Acompaña con un licuado de proteína.'], why: 'Él explica: la avena da energía duradera, los frutos rojos fibra y las nueces grasa buena.' },
      ent: { n: 'Fruta y almendras', src: 'rec', i: [['manzana', 180], ['almendra', 20]], pasos: ['Una fruta entera y un puño pequeño de almendras.'], why: 'Snack simple que encaja con su regla de no complicarse.' },
      com: { n: 'Chili de lentejas', src: 'dijo', i: [['lenteja', 250], ['frijol_n', 100], ['jitomate', 150], ['cebolla', 60], ['aceite', 8], ['arroz', 120, 'opcional']], pasos: ['Sofríe la cebolla en el aceite.', 'Agrega jitomate picado, lentejas cocidas, frijoles, comino y chile en polvo.', 'Hierve 15 min. Prepara varias porciones para la semana.'], why: 'Lo cocina en tanda y cambia la carne molida por lentejas. Fuera de volumen él se salta esta comida.' },
      entr: { n: 'Bacalao en papel aluminio con papas', src: 'dijo', i: [['bacalao', 200], ['papa', 250], ['brocoli', 100]], pasos: ['Pon el bacalao en papel aluminio con ajo, chile y limón.', 'Hornea 15–18 min a 200 °C junto a las papas en gajos.', 'Sirve con brócoli al vapor.'], why: 'Es su proteína favorita porque es fácil de cocinar; papa como carbohidrato antes o después de entrenar.' },
      cen: { n: 'Pollo con papas al horno y verduras', src: 'rep', i: [['pollo', 180], ['papa', 200], ['calabacita', 120], ['aceite', 8]], pasos: ['Hornea las papas y la calabacita con aceite y sal.', 'Asa el pollo a la plancha.', 'Sirve todo junto.'], why: 'Pollo y papas son lo que más repite; la prensa también menciona bistec asado en la cena.' }
    } },
  { id: 'hemsworth', n: 'Chris Hemsworth', rol: 'Thor', ico: '⚡',
    meta: 'Entrenador: Luke Zocchi. Volumen: unas 8 comidas de ~450 kcal cada 2 horas (alrededor de 4,000–4,500 kcal).',
    kcal: '≈ 4,000–4,500 kcal',
    reglas: ['Comer cada 2 horas en porciones medianas: decía que una comida enorme lo dejaba "demasiado pesado".', 'Proteína en todas: bistec, pollo o pescado.', 'Carbohidrato: camote o arroz blanco.', 'Cuando ya no podía comer más, un licuado (2–3 al día después de entrenar).', 'Para papeles más ligeros (Extraction 2) bajó a 3–4 comidas y unas 2,500 kcal.'],
    fuente: 'Luke Zocchi (entrenador) en entrevistas con Elite Daily, News24 y otras; detalles del licuado reportados por Tom\'s Guide y Yahoo.',
    menu: {
      des: { n: 'Omelette de 4 huevos con avena', src: 'dijo', i: [['huevo', 200], ['espinaca', 40, 'opcional'], ['avena', 60], ['leche_d', 150]], pasos: ['Bate 4 huevos y cocínalos como omelette (con espinaca si quieres).', 'Prepara un tazón de avena con leche.'], why: 'El desayuno que describió Zocchi para Thor: Ragnarok.' },
      ent: { n: 'Licuado de plátano y crema de cacahuate', src: 'rep', i: [['leche_alm', 300], ['platano', 118, 'congelado'], ['crema_cac', 16], ['whey', 60, '2 scoops']], pasos: ['Licúa todo con hielo.'], why: 'Su "comida" cuando ya no le cabía más: Zocchi le hacía 2 o 3 al día.' },
      com: { n: 'Bistec con camote y ensalada', src: 'dijo', i: [['bistec', 180], ['camote', 200], ['lechuga', 80], ['jitomate', 80], ['aceite', 5]], pasos: ['Asa el bistec al término que te guste.', 'Hornea o hierve el camote.', 'Ensalada con aceite de oliva y limón.'], why: 'Zocchi: un día huevos, al siguiente "bistec, ensalada y papas". Variar ayudaba a sostenerlo.' },
      entr: { n: 'Pollo con arroz y brócoli', src: 'dijo', i: [['pollo', 160], ['arroz', 180], ['brocoli', 100]], pasos: ['Pollo a la plancha con sal y pimienta.', 'Arroz blanco y brócoli al vapor.'], why: 'Sus comidas grandes eran proteína con arroz blanco o camote; buena opción antes de entrenar.' },
      cen: { n: 'Salmón con camote y brócoli', src: 'rep', i: [['salmon', 170], ['camote', 150], ['brocoli', 100]], pasos: ['Hornea el salmón 12–15 min a 200 °C.', 'Sirve con camote y brócoli.'], why: 'Pescado con camote, de lo que más se repite en sus comidas.' }
    } },
  { id: 'pitt', n: 'Brad Pitt', rol: 'Aquiles (Troya)', ico: '🛡️',
    meta: 'Para Troya subió masa magra (de unos 70 a unos 84 kg según la prensa): proteína alta, carbohidrato limpio, poco azúcar, comer varias veces al día.',
    kcal: 'Sin cifra confiable',
    reglas: ['Varias comidas pequeñas al día (6–7 según la prensa).', 'Proteína magra en todas: pollo, pavo, atún, claras.', 'Carbohidrato de grano entero; casi nada de azúcar.', 'Pesas pesadas y poco cardio.', 'Ojo: no hay entrevista directa con su menú; todas las páginas repiten la misma lista.', 'Para El club de la pelea circula "menos de 2,000 kcal", pero ese menú suma alrededor de 3,000.'],
    fuente: 'Menú repetido por Men\'s Fitness, Superhero Jacked y otras; sin confirmación de Brad Pitt ni de su entrenador.',
    menu: {
      des: { n: 'Claras y huevos con avena y pasas', src: 'rep', i: [['clara', 200, '6 claras'], ['huevo', 100, '2 piezas'], ['avena', 75], ['pasas', 20]], pasos: ['Revuelve claras y huevos.', 'Avena cocida con pasas.', 'Si no hay tiempo, la prensa dice que lo cambiaba por un licuado de proteína.'], why: 'Es el desayuno que más se repite en su plan de Troya.' },
      ent: { n: 'Atún en pan pita integral', src: 'rep', i: [['atun', 140], ['pita_i', 64], ['lechuga', 30], ['jitomate', 40]], pasos: ['Mezcla el atún con limón y pimienta.', 'Rellena el pan pita con atún, lechuga y jitomate.'], why: 'Su colación de media mañana según la prensa.' },
      com: { n: 'Dos pechugas con arroz integral y verduras', src: 'rep', i: [['pollo', 300], ['arroz_i', 200], ['brocoli', 100]], pasos: ['Asa dos pechugas.', 'Sirve con arroz integral y brócoli o ejotes.'], why: '"Pollo, brócoli y arroz integral" es el resumen que más se repite.' },
      entr: { n: 'Licuado de proteína con plátano', src: 'rep', i: [['whey', 30], ['platano', 118], ['leche_d', 250]], pasos: ['Licúa todo con hielo.'], why: 'Antes o después de las pesas.' },
      cen: { n: 'Pescado a la plancha con ensalada', src: 'rep', i: [['tilapia', 200], ['brocoli', 100], ['lechuga', 80], ['jitomate', 80], ['aceite', 8]], pasos: ['Pescado blanco a la plancha con limón.', 'Verduras al vapor y ensalada con aceite de oliva.'], why: 'Cena ligera de proteína y verduras.' }
    } },
  { id: 'efron', n: 'Zac Efron', rol: 'Baywatch', ico: '🏖️',
    meta: 'Entrenador: Patrick Murphy. Comida orgánica sin procesar; calorías y macros cambiaban cada 2 semanas. Una revista dice 12 semanas y otra, de 4 a 6 meses.',
    kcal: 'Murphy no quiso revelar calorías ni gramos',
    reglas: ['Proteína magra: pechuga de pollo o pavo, lomo de cerdo, claras, pescado y bistec magro.', 'Granos enteros: quinoa, arroz integral y avena.', 'Grasas: semillas, nueces y aguacate.', 'Fruta con fibra: manzana, pera y frutos rojos. Verduras, todas.', 'Proteína de suero sin sabor y sin ningún otro ingrediente.', 'Mínimo 100 onzas de agua al día, unos 3 litros.', '¿Carbohidratos? Las fuentes no coinciden: unas dicen casi nada por meses; otras, avena, arroz y camote. En 2016 publicó 9 días sin nada y después contó que le afectó el ánimo.', '⚠️ En 2022 contó que usó diuréticos y que tuvo insomnio y depresión, y en 2026 dijo que aquel cuerpo no era sostenible. Úsalo como idea de menú, no como meta. La app nunca recomienda diuréticos.', 'De The Iron Claw nunca contó qué comió: las 4,000 kcal que circulan son un ejemplo de Men\'s Health.'],
    fuente: 'Patrick Murphy en Men\'s Health y Men\'s Fitness; Zac Efron en Men\'s Health (2022), reportado por Variety, People y Fox News. El menú diario nunca se publicó: este lo arma FIERRO con sus alimentos.',
    menu: {
      des: { n: 'Claras con espinaca y aguacate', src: 'rec', i: [['clara', 200], ['huevo', 50], ['espinaca', 60], ['aguacate', 50]], pasos: ['Revuelve claras y un huevo con espinaca.', 'Sirve con aguacate.'], why: 'Desayuno bajo en carbohidratos con comida entera, como pedía Murphy.' },
      ent: { n: 'Huevos duros, almendras y pepino', src: 'rec', i: [['huevo', 150, '3 piezas'], ['almendra', 15], ['pepino', 120]], pasos: ['Cuece 3 huevos 10 min.', 'Acompaña con pepino y unas almendras.'], why: 'La prensa menciona huevos duros como colación en su plan.' },
      com: { n: 'Salmón con ensalada mixta', src: 'rep', i: [['salmon', 170], ['lechuga', 100], ['jitomate', 80], ['pepino', 80], ['aguacate', 40], ['aceite', 5]], pasos: ['Salmón a la plancha o al horno.', 'Ensalada grande con aguacate, aceite de oliva y limón.'], why: 'Ejemplo que se repite en su plan de Baywatch.' },
      entr: { n: 'Proteína sin sabor con fresas', src: 'dijo', i: [['whey', 35, 'sin sabor'], ['fresa', 100]], pasos: ['Licúa la proteína sin sabor con agua, hielo y fresas.'], why: 'Murphy usaba proteína sin sabor para no meter azúcares ni aditivos.' },
      cen: { n: 'Bistec con camote y verduras', src: 'dijo', i: [['bistec', 180], ['camote', 150], ['brocoli', 100]], pasos: ['Bistec a la plancha.', 'Camote al horno y brócoli al vapor.'], why: 'Efron lo describió así después: pescado o carne con camote.' }
    } }
];

let CD_UI = { a: 'holland', m: null, mine: true };
function cdDayMac(a) { return CD_MOM.reduce((t, [k]) => { const m = cbkMac(a.menu[k].i); return { kcal: t.kcal + m.kcal, p: t.p + m.p }; }, { kcal: 0, p: 0 }); }
function openCineDietas(aid) { if (aid) CD_UI.a = aid; CD_UI.m = null; openModal('<div class="np-tool" id="cd-root"></div>', cdRender); }
function cdRender() {
  const root = $('#cd-root'); if (!root) return;
  const a = CD.find(x => x.id === CD_UI.a) || CD[0];
  if (!CD_UI.m) {
    const day = cdDayMac(a);
    root.innerHTML = `<p class="hx-eyebrow">Qué comieron para sus papeles</p><h3 style="margin:0 0 8px">Dietas de película</h3>
      <div class="chips cd-actors" data-hscroll>${CD.map(x => `<button class="chip-btn ${x.id === a.id ? 'on' : ''}" data-cda="${x.id}">${x.ico} ${esc(x.n)}</button>`).join('')}</div>
      <div class="cd-head"><b>${esc(a.n)} · ${esc(a.rol)}</b><small>${esc(a.meta)}</small></div>
      <div class="cd-day">${CD_MOM.map(([k, lab]) => { const r = a.menu[k], m = cbkMac(r.i), s = CD_SRC[r.src];
        return `<button class="cbk-item cd-item" data-cdm="${k}"><span class="cbk-mom">${lab}</span><b>${esc(r.n)}</b><small>${Math.round(m.kcal)} kcal · P ${Math.round(m.p)} · C ${Math.round(m.c)} · G ${Math.round(m.f)}</small><em class="cd-src ${s[1]}">${s[0]}</em></button>`; }).join('')}</div>
      <p class="small muted" style="margin:8px 0">Estas 5 comidas suman ${Math.round(day.kcal).toLocaleString('es-MX')} kcal y ${Math.round(day.p)} g de proteína en su porción. Su total real: ${esc(a.kcal)}.</p>
      <details class="cbk-reglas"><summary>Sus reglas</summary><ul class="cd-reglas">${a.reglas.map(t => `<li>${esc(t)}</li>`).join('')}</ul></details>
      <p class="small muted" style="margin:10px 0 4px">Fuente: ${esc(a.fuente)} Es lo que ellos comieron para un papel, no un plan para ti; abre un platillo para ver "Tu porción".</p>
      <button class="ghost block" id="cd-x">Cerrar</button>`;
    $$('[data-cda]', root).forEach(b => b.onclick = () => { CD_UI.a = b.dataset.cda; cdRender(); });
    $$('[data-cdm]', root).forEach(b => b.onclick = () => { CD_UI.m = b.dataset.cdm; cdRender(); });
    $('#cd-x', root).onclick = closeModal;
    return;
  }
  const r = a.menu[CD_UI.m], lab = CD_MOM.find(x => x[0] === CD_UI.m)[1], s = CD_SRC[r.src];
  const sc = cbkScale(r), its = cbkItems(r, CD_UI.mine), m = cbkMac(its);
  root.innerHTML = `<button class="ghost cbk-back" id="cd-back">${ico('arrow-left', 16)} ${esc(a.n)}</button>
    <p class="hx-eyebrow">${esc(a.rol)} · ${lab}</p><h3 style="margin:0 0 6px">${esc(r.n)}</h3>
    <p class="small" style="margin:0 0 6px">${esc(r.why)}</p><em class="cd-src ${s[1]}">${s[0]}</em>
    <div class="seg cbk-seg" style="margin-top:10px"><button data-cdp="1" class="${CD_UI.mine ? 'on' : ''}">Tu porción</button><button data-cdp="0" class="${CD_UI.mine ? '' : 'on'}">Su porción</button></div>
    ${CD_UI.mine && sc.pm ? `<p class="small muted" style="margin:6px 0 0">Ajustada a ${sc.pm} g de proteína por comida (tus metas ÷ ${(nState().plan && nState().plan.meals) || 4} comidas del plan).</p>` : ''}
    <div class="cbk-mac"><b>${Math.round(m.kcal)}</b><span>kcal</span><b>${Math.round(m.p)}</b><span>P</span><b>${Math.round(m.c)}</b><span>C</span><b>${Math.round(m.f)}</b><span>G</span></div>
    <div class="cbk-ing">${its.map(([id, g, note]) => `<div><span>${esc(nfName(NF_BY[id]))}${note ? `<small>${esc(note)}</small>` : ''}</span><b>${g} g</b></div>`).join('')}</div>
    <ol class="cbk-pasos">${r.pasos.map(p => `<li>${esc(p)}</li>`).join('')}</ol>
    ${r.src !== 'dijo' ? '<p class="small muted">Las cantidades son una porción razonable: ninguna fuente las dio exactas.</p>' : ''}
    <button class="block" id="cd-log">Registrar en ${lab.toLowerCase()} de hoy</button>`;
  $('#cd-back', root).onclick = () => { CD_UI.m = null; cdRender(); };
  $$('[data-cdp]', root).forEach(b => b.onclick = () => { CD_UI.mine = b.dataset.cdp === '1'; cdRender(); });
  $('#cd-log', root).onclick = () => { closeModal(); openFoodLog(todayStr(), CD_SLOT[CD_UI.m] || slotNow()); its.forEach(([id, g]) => flAdd(id, 'g', g)); flRender(); };
}
function cdCard() {
  return `<button class="cd-card" id="cd-open"><span class="cd-faces">🕷️⚡🛡️🏖️🦁</span><span class="grow"><b>Dietas de película</b><small>Qué comieron Tom Holland, Chris Hemsworth, Brad Pitt, Zac Efron y Aaron Taylor-Johnson: desayuno, entretiempo, comida, entrenamiento y cena</small></span>${ico('chevron-right', 18)}</button>`;
}

window.addEventListener('load', () => {
  // En Comida: arriba de Plan del día y en las herramientas de Aprende
  if (typeof renderFood === 'function') {
    const _rf = renderFood;
    renderFood = function () {
      const out = _rf.apply(this, arguments);
      try {
        const v = $('#view-food');
        if (v && (nutTab === 'plan' || nutTab === 'hoy') && !$('#cd-open', v)) {
          const anchor = $('.or-nu-sub', v) || $('.or-nu', v);
          if (anchor) anchor.insertAdjacentHTML('afterend', cdCard()); else v.insertAdjacentHTML('afterbegin', cdCard());
          $('#cd-open', v).onclick = () => openCineDietas();
        }
      } catch (e) { console.error(e); }
      return out;
    };
  }
  if (typeof nuAprende === 'function') {
    const _ap = nuAprende;
    nuAprende = function (el) {
      _ap(el);
      const after = el.querySelector('#np-t-cb') || el.querySelector('#np-t-l'); if (!after || $('#np-t-cd', el)) return;
      after.insertAdjacentHTML('afterend', `<button class="kit-item" id="np-t-cd">${ico('flame', 22)}<span class="grow"><b>Dietas de película</b><small>Holland, Hemsworth, Pitt, Efron y Taylor-Johnson · 5 comidas cada uno</small></span>${ico('chevron-right', 16)}</button>`);
      $('#np-t-cd', el).onclick = () => openCineDietas();
    };
  }
});
