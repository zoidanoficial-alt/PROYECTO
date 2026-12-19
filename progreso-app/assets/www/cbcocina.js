'use strict';
/* =====================================================================
 *  46.4 · Cocina de CBum: recetas de lo que Chris Bumstead mostró que come,
 *  ligadas a su entrenamiento (cardio en ayunas, pre-entreno, última comida).
 *  Fuentes:
 *   - Sus videos "full day of eating" (YouTube), resumidos por BarBend
 *     (prep Olympia 2022), Fitness Volt (feb 2023 y off-season 2023) y
 *     Generation Iron (off-season 2023).
 *   - Los videos de CBum que compartió el usuario (lechuga, pico, licuados).
 *  Las cantidades son las que él dijo; si no las dijo, la receta lo marca y la
 *  app usa una porción razonable. Los macros se calculan con la base de la app
 *  (USDA/SMAE); cuando él dio los de su app, se muestran aparte.
 *  "Tu porción" escala la receta a tu proteína por comida (metas ÷ comidas del plan).
 * ===================================================================== */

/* Ingredientes que faltaban (USDA SR Legacy, por 100 g). */
[
  ['calabaza_l', 'Calabaza en puré (lata, sin sal)', 34, 1.1, 8.1, 0.3, 'ver', '', { 'cucharada': 15, '¼ taza': 61 }],
  ['crema_alm', 'Crema de almendra', 614, 21, 18.8, 55.5, 'gra', '', { 'cucharada': 16 }],
  ['pavo_m', 'Pavo molido 93/7', 213, 27.1, 0, 11.6, 'prot', 'cocido', { 'taza': 120 }],
  ['bacalao', 'Bacalao (pescado blanco)', 105, 22.8, 0, 0.9, 'prot', 'cocido', { 'filete': 180 }],
  ['bisonte', 'Bisonte molido', 179, 25.5, 0, 8.6, 'prot', 'cocido', { 'porción': 150 }],
  ['mostaza', 'Mostaza amarilla', 60, 3.7, 5.8, 3.3, 'otr', '', { 'cucharadita': 5 }],
  ['catsup', 'Cátsup', 101, 1, 27.4, 0.1, 'otr', '', { 'cucharada': 15 }],
  ['sriracha', 'Salsa sriracha', 93, 1.9, 19.2, 0.9, 'otr', '', { 'cucharadita': 6 }],
  ['harina', 'Harina de trigo', 364, 10.3, 76.3, 1, 'cer', '', { '¼ taza': 31 }]
].forEach(f => { if (!NF_BY[f[0]]) { NF.push(f); NF_BY[f[0]] = f; } });

const CBK_SRC = {
  p22: 'Chris Bumstead · "FULL DAY OF EATING | 5 WEEKS OUT THE OLYMPIA" (YouTube, nov. 2022), resumido por BarBend.',
  r23: 'Chris Bumstead · día de comida después del Olympia 2022 (YouTube, feb. 2023), resumido por Fitness Volt.',
  v23: 'Chris Bumstead · día de comida en volumen antes del Olympia 2023 (YouTube, ago. 2023), resumido por Fitness Volt y Generation Iron.',
  vid: 'Los videos de CBum que compartiste (alimentos que le ayudan a definir).'
};
const CBK_FASES = {
  def: ['Definición', 'Prep del Olympia 2022, a 5 semanas: comida simple, casi sin salsas (indicación de su coach Hany Rambod).'],
  reg: ['Regreso', 'Febrero de 2023, recién salido del Olympia: sube la comida poco a poco cuidando peso y grasa; la prioridad es la proteína.'],
  vol: ['Volumen', 'Off-season 2023: ~3,700 kcal en 5 comidas, más grasas (aceite, aguacate) y carnes variadas.'],
  vid: ['De tus videos', 'Lo que dijo que le facilita la dieta: volumen con pocas calorías.']
};
const CBK_MOM = { cardio: 'Después del cardio en ayunas', pre: 'Antes de entrenar', post: 'Después de entrenar', dia: 'A media jornada', noche: 'Última comida', snack: 'Entre comidas', libre: 'Cualquier momento' };

/* i: [id, gramos, nota?]  ·  his: macros que él dio (de su app)  ·  falta: no dijo cantidades. */
const CBK = [
  { id: 'pk22', f: 'def', src: 'p22', mom: 'cardio', n: 'Hot cakes de proteína con calabaza',
    why: 'Su primera comida, justo después de 45 min de cardio por la mañana: proteína alta y avena para recargar sin mucha grasa.',
    i: [['avena', 90, 'molida en harina'], ['clara', 210], ['huevo', 50, '1 pieza'], ['whey', 30, 'sabor vainilla'], ['calabaza_l', 65], ['crema_alm', 16, 'encima']],
    pasos: ['Muele la avena hasta que quede como harina.', 'Mezcla con claras, huevo, proteína, calabaza, vainilla, canela y especias de calabaza.', 'Cocina como hot cakes en sartén antiadherente.', 'Sirve con la crema de almendra encima.'] },
  { id: 'pr22a', f: 'def', src: 'p22', mom: 'dia', n: 'Pollo, arroz y ejotes',
    why: 'Su comida de oficina en prep: ya preparada, ligeramente salada y sin salsas. "Literal, eso es todo."',
    i: [['pollo', 180], ['arroz', 200], ['ejote', 70]],
    pasos: ['Cocina el pollo a la plancha con sal.', 'Sirve con el arroz blanco y los ejotes al vapor.'], mx: 'Si no estás en prep, un poco de salsa verde o pico de gallo casi no suma calorías.' },
  { id: 'pr22b', f: 'def', src: 'p22', mom: 'pre', n: 'Pescado blanco, arroz, brócoli y lechuga',
    why: 'Normalmente es su pre-entreno: proteína magra y arroz para tener energía, poca grasa para que se digiera rápido.',
    i: [['bacalao', 200, 'bacalao o eglefino'], ['arroz', 200], ['brocoli', 80, 'él no dijo cuánto'], ['lechuga', 60, 'picada; él no dijo cuánto']],
    pasos: ['Cocina el pescado al horno o a la plancha.', 'Sirve con arroz, brócoli y lechuga picada.', 'Él le pone aminos de coco para dar sabor; una salsa baja en calorías sirve igual.'], mx: 'Tilapia o cualquier pescado blanco funciona igual.' },
  { id: 'pr22c', f: 'def', src: 'p22', mom: 'post', n: 'Pescado con papa y "helado" de proteína',
    why: 'A veces lo cambia por un licuado. Lleva papa como carbohidrato y cierra con proteína batida con hielo, que se siente como helado.',
    i: [['bacalao', 250], ['papa', 350, 'él la pesa cruda'], ['whey', 50, '2 scoops con hielo y agua']],
    pasos: ['Hornea o hierve la papa y cocina el pescado.', 'Para el "helado": licúa 2 scoops de proteína con mucho hielo y poca agua hasta que espese.'] },
  { id: 'pr22d', f: 'def', src: 'p22', mom: 'noche', n: 'Salmón con ejotes en air fryer',
    why: 'Su última comida: aquí sí van las grasas (salmón). Dice que bisonte o bistec sirven de cambio porque también traen un poco más de grasa.',
    i: [['salmon', 200], ['ejote', 75]],
    pasos: ['Salmón y ejotes en la air fryer a 200 °C unos 10–12 min.'] },

  { id: 'pk23', f: 'reg', src: 'r23', mom: 'post', n: 'Hot cakes con plátano y moras',
    why: 'Ese día entrenó hombro y tríceps en ayunas (café con sal de mar y aminoácidos antes); esto fue lo primero al terminar.',
    i: [['avena', 50], ['harina', 70, 'él usa harina para hot cakes'], ['huevo', 50], ['clara', 260], ['whey', 30], ['platano', 118, '1 pieza'], ['arandano', 50, 'encima']],
    his: { kcal: 704, p: 72, c: 57, f: 19 },
    pasos: ['Licúa avena, harina, huevo, claras, proteína y plátano con vainilla.', 'Cocina en sartén y sirve con moras encima (él agrega chispas de chocolate sin azúcar).'] },
  { id: 'pv23', f: 'reg', src: 'r23', mom: 'dia', n: 'Pavo con papas al air fryer y calabacita',
    why: 'Su comida 4 mientras volvía a subir la comida poco a poco.',
    i: [['pavo_m', 210, 'él usa 95/5'], ['papa', 350], ['aceite', 5, 'para la papa'], ['calabacita', 100, 'él no dijo cuánto'], ['catsup', 15], ['sriracha', 6]],
    pasos: ['Papa en cubos con un poco de aceite de oliva a la air fryer, 20 min a 200 °C.', 'Dora el pavo molido con sal y la calabacita.', 'Sirve con cátsup y sriracha.'], mx: 'Cambia la sriracha por salsa Valentina o chile de árbol.' },
  { id: 'mug23', f: 'reg', src: 'r23', mom: 'noche', n: 'Pastel en taza de proteína',
    why: 'Su "postre" de proteína. Dice que la proteína vegana se hornea mejor que el whey porque no queda seca.',
    i: [['huevo', 50], ['clara', 65], ['whey', 30, 'él usa proteína vegana'], ['harina', 50], ['calabaza_l', 30], ['crema_alm', 16, 'encima']],
    pasos: ['Mezcla todo en un tazón apto para horno o microondas.', 'Hornea 15–20 min a 180 °C (o 2–3 min en microondas).', 'Termina con crema de almendra.'] },

  { id: 'sh23', f: 'vol', src: 'v23', mom: 'cardio', n: 'Licuado de moras y pan con crema de almendra',
    why: 'Su desayuno en volumen. Le pone fibra extra (Sunfiber); los días de entreno toma además un licuado verde.',
    i: [['whey', 60, '1 de vainilla y 1 de crema de cacahuate'], ['arandano', 148, '1 taza'], ['platano', 59, '½ pieza'], ['pan_i', 56, '2 rebanadas; él usa pan de granos germinados'], ['crema_alm', 16]],
    his: { kcal: 797, p: 80, c: 87, f: 20 },
    pasos: ['Licúa la proteína con las moras, el plátano y agua o hielo.', 'Tuesta el pan y úntale la crema de almendra.'] },
  { id: 'bis23', f: 'vol', src: 'v23', mom: 'dia', n: 'Bisonte con papitas al horno',
    why: 'Rota proteínas (bisonte, atún, huevo, pollo) para no comer siempre lo mismo.',
    i: [['bisonte', 225], ['papa', 300, 'papitas cambray'], ['aceite', 5, 'aceite de aguacate']],
    his: { kcal: 718, p: 54 },
    pasos: ['Hornea las papitas 45–60 min y luego dóralas con aceite de aguacate.', 'Cocina el bisonte con sal y pimienta.'], mx: 'En México: carne molida de res magra en lugar de bisonte.' },
  { id: 'pa23', f: 'vol', src: 'v23', mom: 'pre', n: 'Pollo, arroz y aceite de oliva',
    why: 'La versión de volumen de su clásico: el aceite de oliva sube las calorías sin aumentar el plato. Busca 40–50 g de proteína por comida.',
    i: [['pollo', 220], ['arroz', 250], ['aceite', 15, '1 cucharada']],
    his: { kcal: 690, p: 50 },
    pasos: ['Pollo a la plancha.', 'Sirve sobre el arroz y rocía el aceite de oliva al final.'] },
  { id: 'tun23', f: 'vol', src: 'v23', mom: 'snack', n: 'Ensalada de atún con aderezo de miel y mostaza',
    why: 'En lugar de mayonesa usa 2 cucharadas de miel con mostaza y medio aguacate.',
    i: [['atun', 128], ['aguacate', 75, '½ pieza'], ['miel', 42, '2 cucharadas'], ['mostaza', 10], ['pan_i', 56, '2 rebanadas; él usa pan de granos germinados']],
    pasos: ['Machaca el aguacate con la miel y la mostaza.', 'Mezcla con el atún escurrido.', 'Sírvelo sobre el pan tostado.'] },
  { id: 'st23', f: 'vol', src: 'v23', mom: 'noche', n: 'Bistec, arroz y aguacate',
    why: 'Su cena de las 10 p. m. en volumen: la carne roja y el aguacate cargan las grasas al final del día.',
    i: [['bistec', 230], ['arroz', 200, 'él no dijo cuánto'], ['aguacate', 75, 'como aderezo']],
    pasos: ['Bistec a la plancha.', 'Licúa o machaca el aguacate con limón y sal para usarlo de aderezo.', 'Sirve con el arroz.'] },

  { id: 'mx', f: 'vid', src: 'vid', mom: 'pre', n: 'Pavo con arroz "a la mexicana"', falta: true,
    why: 'En tu video dice que la salsa o el pico de gallo convierten el pavo molido con arroz en un platillo mexicano, y que le pone lechuga picada a casi todo.',
    i: [['pavo_m', 180], ['arroz', 200], ['pico', 90, '½ taza'], ['lechuga', 60, 'picada']],
    pasos: ['Dora el pavo molido con sal, ajo y comino.', 'Sirve sobre el arroz con pico de gallo y mucha lechuga picada.'] },
  { id: 'sh', f: 'vid', src: 'vid', mom: 'snack', n: 'Licuado de proteína para el hambre', falta: true,
    why: 'Según tu video: llena mucho y tiene pocas calorías.',
    i: [['whey', 30]],
    pasos: ['Licúa 1 scoop con agua y mucho hielo; entre más hielo, más volumen.'] }
];
const CBK_REGLAS = [
  ['flame', 'Cardio en ayunas, luego proteína con avena', 'Su primera comida llega después del cardio o de entrenar en ayunas.'],
  ['dumbbell', 'Carbohidrato antes y después de entrenar', 'Arroz o papa con proteína magra alrededor del entreno; poca grasa para que se digiera rápido.'],
  ['moon', 'Las grasas, al final del día', 'Salmón, bistec o aguacate en la última comida.'],
  ['target', '40–50 g de proteína por comida', 'Cinco comidas y, si no le da tiempo, un licuado.'],
  ['sprout', 'Volumen barato', 'Lechuga picada, pico de gallo y licuados para llenarse con pocas calorías.'],
  ['utensils', 'La comida libre es una herramienta', 'Le sirve solo si le ayuda a sostener la semana. Pruébalo en Comida libre.']
];

function cbkMac(items) { return items.reduce((a, [id, g]) => { const m = nfMacros(id, g); return { kcal: a.kcal + m.kcal, p: a.p + m.p, c: a.c + m.c, f: a.f + m.f }; }, { kcal: 0, p: 0, c: 0, f: 0 }); }
/** Factor para llevar la receta a tu proteína por comida (metas ÷ comidas del plan). */
function cbkScale(r) {
  const tg = targets(), n = (nState().plan && nState().plan.meals) || 4, pm = tg.protein / n, rp = cbkMac(r.i).p;
  if (!(pm > 0) || !(rp > 0)) return { k: 1, pm: 0 };
  return { k: Math.min(1.5, Math.max(0.35, pm / rp)), pm: Math.round(pm) };
}
function cbkItems(r, mine) {
  if (!mine) return r.i.map(x => x.slice());
  const { k } = cbkScale(r);
  return r.i.map(([id, g, note]) => [id, Math.max(5, Math.round(g * k / 5) * 5), note && /^(\d|½)/.test(note) && Math.abs(k - 1) > .05 ? '' : note]);
}

let CBK_UI = { f: 'def', r: null, mine: true };
function openCbKitchen(rid) {
  if (rid) { CBK_UI.r = rid; const r = CBK.find(x => x.id === rid); if (r) CBK_UI.f = r.f; } else CBK_UI.r = null;
  openModal('<div class="np-tool" id="cbk-root"></div>', cbkRender);
}
function cbkRender() {
  const root = $('#cbk-root'); if (!root) return;
  const r = CBK_UI.r && CBK.find(x => x.id === CBK_UI.r);
  if (!r) {
    const list = CBK.filter(x => x.f === CBK_UI.f);
    root.innerHTML = `<p class="hx-eyebrow">Recetas de lo que él come</p><h3 style="margin:0 0 6px">Cocina de CBum</h3>
      <div class="chips cbk-fases" data-hscroll>${Object.entries(CBK_FASES).map(([k, [n]]) => `<button class="chip-btn ${CBK_UI.f === k ? 'on' : ''}" data-cbf="${k}">${n}</button>`).join('')}</div>
      <p class="small muted" style="margin:6px 0 10px">${esc(CBK_FASES[CBK_UI.f][1])}</p>
      <div class="cbk-list">${list.map(x => { const m = cbkMac(x.i); return `<button class="cbk-item" data-cbr="${x.id}"><span class="cbk-mom">${esc(CBK_MOM[x.mom])}</span><b>${esc(x.n)}</b><small>${Math.round(m.kcal)} kcal · P ${Math.round(m.p)} · C ${Math.round(m.c)} · G ${Math.round(m.f)} · su porción</small></button>`; }).join('')}</div>
      <details class="cbk-reglas"><summary>Cómo come alrededor del entreno</summary>${CBK_REGLAS.map(([ic, t, d]) => `<div class="cbk-regla">${ico(ic, 18)}<span><b>${t}</b><small>${d}</small></span></div>`).join('')}</details>
      <p class="small muted" style="margin:10px 0 4px">Son las comidas que él mostró en sus videos, no un plan para ti. Su porción es para alguien de unos 110–120 kg; abre una receta para ver "Tu porción".</p>
      <button class="ghost block" id="cbk-x">Cerrar</button>`;
    $$('[data-cbf]', root).forEach(b => b.onclick = () => { CBK_UI.f = b.dataset.cbf; cbkRender(); });
    $$('[data-cbr]', root).forEach(b => b.onclick = () => { CBK_UI.r = b.dataset.cbr; cbkRender(); });
    $('#cbk-x', root).onclick = closeModal;
    return;
  }
  const sc = cbkScale(r), its = cbkItems(r, CBK_UI.mine), m = cbkMac(its);
  root.innerHTML = `<button class="ghost cbk-back" id="cbk-back">${ico('arrow-left', 16)} Recetas</button>
    <p class="hx-eyebrow">${esc(CBK_FASES[r.f][0])} · ${esc(CBK_MOM[r.mom])}</p><h3 style="margin:0 0 6px">${esc(r.n)}</h3>
    <p class="small" style="margin:0 0 10px">${esc(r.why)}</p>
    <div class="seg cbk-seg"><button data-cbm="1" class="${CBK_UI.mine ? 'on' : ''}">Tu porción</button><button data-cbm="0" class="${CBK_UI.mine ? '' : 'on'}">Su porción</button></div>
    ${CBK_UI.mine && sc.pm ? `<p class="small muted" style="margin:6px 0 0">Ajustada a ${sc.pm} g de proteína por comida (tus metas ÷ ${(nState().plan && nState().plan.meals) || 4} comidas del plan).</p>` : ''}
    <div class="cbk-mac"><b>${Math.round(m.kcal)}</b><span>kcal</span><b>${Math.round(m.p)}</b><span>P</span><b>${Math.round(m.c)}</b><span>C</span><b>${Math.round(m.f)}</b><span>G</span></div>
    ${!CBK_UI.mine && r.his ? `<p class="small muted" style="margin:-4px 0 8px">Su app decía: ${r.his.kcal} kcal${r.his.p ? ' · P ' + r.his.p : ''}${r.his.c ? ' · C ' + r.his.c : ''}${r.his.f ? ' · G ' + r.his.f : ''}. La diferencia sale de marcas y de si pesa crudo o cocido.</p>` : ''}
    <div class="cbk-ing">${its.map(([id, g, note]) => `<div><span>${esc(nfName(NF_BY[id]))}${note ? `<small>${esc(note)}</small>` : ''}</span><b>${g} g</b></div>`).join('')}</div>
    <ol class="cbk-pasos">${r.pasos.map(p => `<li>${esc(p)}</li>`).join('')}</ol>
    ${r.mx ? `<p class="small cbk-mx">${ico('lightbulb', 16)} ${esc(r.mx)}</p>` : ''}
    ${r.falta ? '<p class="small muted">En el video no dice cantidades: estas son porciones razonables, ajústalas.</p>' : ''}
    <p class="small muted" style="margin:8px 0">Fuente: ${esc(CBK_SRC[r.src])} Los macros se calculan con la base de la app (USDA/SMAE).</p>
    <button class="block" id="cbk-log">Registrar en hoy</button>`;
  $('#cbk-back', root).onclick = () => { CBK_UI.r = null; cbkRender(); };
  $$('[data-cbm]', root).forEach(b => b.onclick = () => { CBK_UI.mine = b.dataset.cbm === '1'; cbkRender(); });
  $('#cbk-log', root).onclick = () => {
    const slot = { cardio: 'des', pre: 'com', post: 'com', dia: 'com', noche: 'cen', snack: 'sna', libre: slotNow() }[r.mom] || slotNow();
    closeModal(); openFoodLog(todayStr(), slot); its.forEach(([id, g]) => flAdd(id, 'g', g)); flRender();
  };
}

/* Herramienta en Aprende (después de las demás). */
window.addEventListener('load', () => {
  if (typeof nuAprende !== 'function') return;
  const _ap = nuAprende;
  nuAprende = function (el) {
    _ap(el);
    const kit = el.querySelector('#np-t-l'); if (!kit || $('#np-t-cb', el)) return;
    kit.insertAdjacentHTML('afterend', `<button class="kit-item" id="np-t-cb">${ico('flame', 22)}<span class="grow"><b>Cocina de CBum</b><small>${CBK.length} recetas de lo que come según su fase</small></span>${ico('chevron-right', 16)}</button>`);
    $('#np-t-cb', el).onclick = () => openCbKitchen();
  };
});
