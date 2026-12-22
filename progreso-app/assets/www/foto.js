'use strict';
/* =====================================================================
 *  48.7 · FOTO DEL PLATO (todo dentro del teléfono)
 *  - Reconocimiento: modelo "AIY Vision Classifier Food V1" de Google (Apache 2.0, 2 023 platillos)
 *    corriendo con MediaPipe Tasks Vision (Apache 2.0) en WebAssembly. La foto NO sale del teléfono.
 *  - El modelo dice QUÉ platillo es; las calorías salen de una porción típica (valores medios
 *    aproximados por 100 g, referencia USDA FoodData Central y recetas típicas mexicanas).
 *    Tú ajustas la porción: es una estimación, no una báscula.
 *  - Platos de gym (pollo + arroz + verdura): "Arma tu plato" con porciones de mano.
 * ===================================================================== */
NF_CATS.pla = 'Platillos preparados';
/* [id, nombre, kcal, P, C, G (por 100 g), 'pla', '', { unidad: g }]  ·  PL_LAB: etiqueta del modelo → id */
const PL_DISH = [
  // México
  ['pl_taco', 'Tacos de carne asada', 215, 13, 18, 10, { 'taco': 75 }, ['Taco', 'Carne asada']],
  ['pl_pastor', 'Tacos al pastor', 220, 12, 19, 11, { 'taco': 70 }, ['Al pastor']],
  ['pl_carnitas', 'Tacos de carnitas', 245, 14, 17, 13, { 'taco': 75 }, ['Carnitas']],
  ['pl_barbacoa', 'Tacos de barbacoa', 200, 15, 16, 8, { 'taco': 80 }, ['Barbacoa']],
  ['pl_taquito', 'Tacos dorados / flautas', 280, 10, 25, 16, { 'pieza': 60 }, ['Taquito']],
  ['pl_birria', 'Birria con consomé', 150, 13, 5, 9, { 'plato': 350 }, ['Birria']],
  ['pl_cochinita', 'Cochinita pibil', 190, 18, 3, 12, { 'porción': 150 }, ['Cochinita pibil']],
  ['pl_chilaq', 'Chilaquiles con crema y queso', 180, 5, 18, 10, { 'plato': 300 }, ['Chilaquiles']],
  ['pl_enchi', 'Enchiladas de pollo con crema y queso', 170, 9, 15, 8, { 'enchilada': 110 }, ['Enchilada']],
  ['pl_quesa', 'Quesadilla de queso (maíz)', 260, 11, 24, 13, { 'pieza': 90 }, ['Quesadilla', 'Queso flameado']],
  ['pl_gringa', 'Gringa de pastor', 270, 13, 22, 14, { 'pieza': 150 }, ['Gringas']],
  ['pl_burrito', 'Burrito de carne y frijol', 205, 10, 24, 7, { 'pieza': 250 }, ['Burrito', 'Mission burrito']],
  ['pl_burrito_d', 'Burrito de desayuno (huevo)', 210, 9, 20, 10, { 'pieza': 220 }, ['Breakfast burrito']],
  ['pl_tamal', 'Tamal', 230, 6, 25, 12, { 'pieza': 130 }, ['Tamale']],
  ['pl_pozole', 'Pozole', 85, 6, 8, 3, { 'plato': 450 }, ['Pozole']],
  ['pl_menudo', 'Menudo / pancita', 75, 8, 4, 3, { 'plato': 450 }, ['Menudo']],
  ['pl_tostada', 'Tostada de pollo con frijoles', 200, 9, 20, 9, { 'pieza': 100 }, ['Tostada', 'Chalupa']],
  ['pl_sope', 'Sope', 220, 8, 24, 10, { 'pieza': 110 }, ['Sope', 'Tlacoyo']],
  ['pl_huarache', 'Huarache', 210, 9, 23, 9, { 'pieza': 220 }, ['Huarache']],
  ['pl_gordita', 'Gordita', 260, 8, 28, 13, { 'pieza': 120 }, ['Gordita']],
  ['pl_panucho', 'Panuchos / salbutes', 240, 9, 22, 13, { 'pieza': 90 }, ['Panucho', 'Salbute']],
  ['pl_tlayuda', 'Tlayuda', 230, 10, 24, 10, { 'pieza': 330 }, ['Tlayuda']],
  ['pl_pambazo', 'Pambazo', 240, 8, 27, 11, { 'pieza': 230 }, ['Pambazo']],
  ['pl_torta', 'Torta (milanesa o jamón)', 245, 11, 28, 10, { 'pieza': 280 }, ['Torta', 'Cemita']],
  ['pl_mollete', 'Molletes', 230, 10, 28, 9, { 'pieza': 90 }, ['Mollete']],
  ['pl_elote', 'Elote con mayonesa y queso', 170, 5, 20, 8, { 'pieza': 180 }, ['Elote']],
  ['pl_chile', 'Chile relleno capeado', 180, 8, 8, 13, { 'pieza': 180 }, ['Chile relleno']],
  ['pl_huevos_r', 'Huevos rancheros / divorciados', 175, 8, 14, 10, { 'plato': 300 }, ['Huevos rancheros', 'Huevos divorciados']],
  ['pl_motul', 'Huevos motuleños', 190, 8, 18, 10, { 'plato': 320 }, ['Huevos motuleños']],
  ['pl_machaca', 'Machaca con huevo', 190, 20, 3, 11, { 'porción': 150 }, ['Machaca']],
  ['pl_tampi', 'Carne a la tampiqueña', 185, 15, 10, 9, { 'plato': 400 }, ['Carne a la tampiqueña']],
  ['pl_charros', 'Frijoles charros', 110, 6, 13, 4, { 'taza': 240 }, ['Frijoles charros']],
  ['pl_caldo', 'Caldo de pollo', 45, 5, 3, 1.5, { 'plato': 450 }, ['Caldo de pollo', 'Caldo tlalpeño']],
  ['pl_7mares', 'Caldo de siete mares', 60, 8, 3, 1.5, { 'plato': 450 }, ['Caldo de siete mares']],
  ['pl_caldoq', 'Caldo de queso', 70, 3, 6, 4, { 'plato': 400 }, ['Caldo de queso']],
  ['pl_ceviche', 'Ceviche / aguachile', 95, 13, 6, 2, { 'taza': 200 }, ['Ceviche', 'Aguachile']],
  ['pl_veracruz', 'Pescado a la veracruzana', 120, 17, 4, 4, { 'porción': 250 }, ['Huachinango a la Veracruzana']],
  ['pl_nachos', 'Nachos con queso', 300, 8, 30, 17, { 'plato': 200 }, ['Nachos']],
  ['pl_fajita', 'Fajitas de pollo con tortilla', 160, 12, 13, 7, { 'plato': 300 }, ['Fajita']],
  ['pl_arroz_r', 'Arroz rojo a la mexicana', 150, 3, 28, 3, { 'taza': 160 }, ['Spanish rice']],
  ['pl_arroz_p', 'Arroz con pollo', 150, 10, 17, 4, { 'plato': 350 }, ['Arroz con pollo', 'Hainanese chicken rice']],
  ['pl_chili', 'Chili con carne', 130, 10, 11, 5, { 'taza': 250 }, ['Chili con carne']],
  ['pl_cafries', 'Papas con carne asada', 280, 10, 22, 17, { 'plato': 400 }, ['Carne asada fries']],
  ['pl_churro', 'Churro', 410, 5, 47, 23, { 'pieza': 40 }, ['Churro']],
  ['pl_tresl', 'Pastel tres leches', 280, 6, 40, 11, { 'rebanada': 120 }, ['Tres leches cake']],
  ['pl_flan', 'Flan', 200, 5, 30, 6, { 'rebanada': 100 }, ['Flan']],
  ['pl_pandulce', 'Pan dulce (concha)', 380, 7, 55, 14, { 'pieza': 80 }, ['Pan dulce', 'Pan de muerto', 'Rosca de reyes']],
  // Comida rápida e internacional
  ['pl_burger', 'Hamburguesa con queso', 265, 14, 22, 13, { 'pieza': 200 }, ['Hamburger', 'Cheeseburger', 'Ciabatta Bacon Cheeseburger', 'Chili burger', 'Buffalo burger', 'Luther Burger']],
  ['pl_vburger', 'Hamburguesa vegetariana', 210, 9, 26, 8, { 'pieza': 180 }, ['Veggie burger']],
  ['pl_hotdog', 'Hot dog', 270, 10, 22, 16, { 'pieza': 110 }, ['Hot dog', 'Chicago-style hot dog', 'Coney Island hot dog', 'Michigan hot dog', 'Chili dog', 'Corn dog']],
  ['pl_sonora', 'Hot dog estilo Sonora', 280, 10, 20, 18, { 'pieza': 180 }, ['Sonoran hot dog']],
  ['pl_pizza', 'Pizza', 266, 11, 33, 10, { 'rebanada': 110 }, ['Neapolitan pizza', 'New York-style pizza', 'Chicago-style pizza', 'California-style pizza', 'Detroit-style pizza', 'St. Louis-style pizza', 'New Haven-style pizza', 'Quad City-style pizza', 'Pizza bagel']],
  ['pl_papas', 'Papas fritas', 312, 3.4, 41, 15, { 'porción mediana': 115 }, ['Home fries', 'Potato wedges', 'Cheese fries']],
  ['pl_pfrito', 'Pollo frito empanizado', 260, 22, 9, 15, { 'pieza': 140 }, ['Fried chicken', 'Crispy fried chicken', 'Hot chicken', 'Chicken fried steak']],
  ['pl_nuggets', 'Nuggets / tiras de pollo', 296, 15, 16, 19, { '6 piezas': 100 }, ['Chicken nugget', 'Chicken fingers']],
  ['pl_alitas', 'Alitas búfalo', 250, 20, 2, 18, { '6 piezas': 180 }, ['Buffalo wing']],
  ['pl_sandw', 'Sándwich de jamón y queso', 260, 13, 26, 11, { 'pieza': 150 }, ['Sandwich', 'Ham and cheese sandwich', 'Cheese sandwich', 'Breakfast sandwich', 'Cuban sandwich', 'Melt sandwich']],
  ['pl_club', 'Sándwich club', 230, 13, 20, 11, { 'pieza': 250 }, ['Club sandwich', 'Dagwood sandwich']],
  ['pl_sub', 'Sub / baguette de 15 cm', 220, 11, 28, 7, { 'pieza': 230 }, ['Submarine sandwich', 'Steak sandwich', 'Cheesesteak', 'Italian beef']],
  ['pl_pollo_s', 'Sándwich de pollo', 240, 15, 24, 9, { 'pieza': 200 }, ['Chicken sandwich']],
  ['pl_atun_s', 'Sándwich de atún', 220, 12, 22, 9, { 'pieza': 180 }, ['Tuna fish sandwich']],
  ['pl_pbj', 'Sándwich de crema de cacahuate y mermelada', 330, 10, 42, 14, { 'pieza': 100 }, ['Peanut butter and jelly sandwich']],
  ['pl_wrap', 'Wrap de pollo', 210, 12, 22, 8, { 'pieza': 220 }, ['Wrap']],
  ['pl_gyro', 'Gyro / shawarma / kebab', 220, 12, 22, 9, { 'pieza': 250 }, ['Gyro', 'Shawarma']],
  ['pl_sushi', 'Sushi (rollo)', 150, 5, 27, 2.5, { '8 piezas': 220 }, ['Sushi']],
  ['pl_poke', 'Poke bowl', 140, 9, 17, 4, { 'bowl': 400 }, ['Poke']],
  ['pl_bibim', 'Bibimbap / bowl de arroz', 130, 6, 18, 4, { 'bowl': 450 }, ['Bibimbap']],
  ['pl_ramen', 'Ramen', 90, 4, 12, 3, { 'plato': 500 }, ['Ramen', 'Wonton noodles', 'Beef noodle soup']],
  ['pl_pho', 'Pho', 60, 4, 7, 1.5, { 'plato': 550 }, ['Pho']],
  ['pl_arrozfr', 'Arroz frito', 165, 5, 25, 5, { 'taza': 200 }, ['Fried rice', 'Kimchi fried rice', 'American fried rice', 'Arroz chaufa']],
  ['pl_chowmein', 'Chow mein / pad thai', 170, 7, 22, 6, { 'taza': 220 }, ['Chow mein', 'Pad thai', 'Chinese noodles', 'Shanghai fried noodles', 'Drunken noodles']],
  ['pl_naranja', 'Pollo a la naranja', 250, 13, 25, 11, { 'porción': 150 }, ['Orange chicken', 'Sesame chicken']],
  ['pl_kungpao', 'Pollo kung pao', 180, 14, 8, 10, { 'porción': 150 }, ['Kung Pao chicken']],
  ['pl_agridulce', 'Cerdo agridulce', 230, 10, 24, 10, { 'porción': 150 }, ['Sweet and sour pork']],
  ['pl_curry', 'Curry de pollo', 150, 12, 6, 9, { 'taza': 240 }, ['Chicken curry', 'Butter chicken', 'Japanese curry', 'Red curry', 'Green curry', 'Massaman curry']],
  ['pl_tandoori', 'Pollo tandoori', 150, 25, 3, 4, { 'porción': 150 }, ['Tandoori chicken']],
  ['pl_dumpling', 'Dumplings', 210, 9, 25, 8, { '6 piezas': 150 }, ['Dumpling']],
  ['pl_espag', 'Espagueti con salsa', 150, 5, 25, 3, { 'plato': 300 }, ['Spaghetti', 'Spaghetti aglio e olio']],
  ['pl_carbonara', 'Pasta carbonara / alfredo', 200, 8, 22, 9, { 'plato': 300 }, ['Carbonara']],
  ['pl_lasana', 'Lasaña', 165, 9, 15, 8, { 'porción': 250 }, ['Lasagne']],
  ['pl_mac', 'Macarrones con queso', 165, 6, 18, 7, { 'taza': 200 }, ['Macaroni and cheese']],
  ['pl_coditos', 'Ensalada de coditos / pasta', 190, 4, 20, 10, { 'taza': 200 }, ['Macaroni salad', 'Pasta salad']],
  ['pl_paella', 'Paella', 160, 9, 20, 5, { 'plato': 350 }, ['Paella']],
  ['pl_albond', 'Albóndigas', 200, 13, 7, 13, { '4 piezas': 120 }, ['Meatball', 'Smyrna meatballs', 'Steamed meatball']],
  ['pl_steak', 'Filete / bistec de res', 230, 27, 0, 13, { 'porción': 200 }, ['Delmonico steak', 'Swiss steak', 'Salisbury steak', 'Steak Diane', 'Carne pizzaiola', 'Steak de Burgo', 'Finger steaks']],
  ['pl_roastb', 'Roast beef', 190, 28, 0, 8, { 'porción': 150 }, ['Roast beef']],
  ['pl_pescado_f', 'Pescado frito empanizado', 230, 17, 12, 13, { 'filete': 150 }, ['Fried fish']],
  ['pl_camaron_e', 'Camarones empanizados', 240, 19, 11, 12, { 'porción': 120 }, ['Fried shrimp', 'Shrimp DeJonghe']],
  ['pl_camaron_a', 'Camarones al ajillo', 190, 20, 2, 11, { 'porción': 150 }, ['Garlic butter shrimp', 'White boiled shrimp', 'Shrimp Creole']],
  // Ensaladas y guarniciones
  ['pl_ens_v', 'Ensalada verde (sin aderezo)', 20, 1.2, 3.5, 0.2, { 'tazón': 150 }, ['Garden salad']],
  ['pl_ens_g', 'Ensalada griega', 100, 3, 5, 8, { 'tazón': 200 }, ['Greek salad', 'Sabich salad']],
  ['pl_ens_c', 'Ensalada Cobb', 150, 10, 4, 11, { 'tazón': 300 }, ['Cobb salad', 'Seven-layer salad', 'Michigan salad']],
  ['pl_caprese', 'Ensalada caprese', 160, 9, 4, 12, { 'plato': 200 }, ['Caprese salad']],
  ['pl_ens_papa', 'Ensalada de papa', 143, 2.7, 11, 8, { 'taza': 250 }, ['Potato salad']],
  ['pl_pure', 'Puré de papa', 113, 2, 16, 4, { 'taza': 210 }, ['Mashed potato']],
  ['pl_papa_h', 'Papa al horno', 93, 2.5, 21, 0.1, { 'pieza': 170 }, ['Baked potato', 'Potato skins']],
  ['pl_hummus', 'Hummus', 166, 8, 14, 10, { '¼ taza': 60 }, ['Hummus']],
  ['pl_falafel', 'Falafel', 333, 13, 32, 18, { '4 piezas': 70 }, ['Falafel']],
  ['pl_frijarroz', 'Frijoles con arroz', 130, 5, 22, 2.5, { 'taza': 240 }, ['Red beans and rice', 'Arroz a la cubana']],
  // Desayunos y postres
  ['pl_hotcakes', 'Hot cakes (sin miel)', 227, 6, 28, 10, { '2 piezas': 150 }, ['Pancake', 'Johnnycake']],
  ['pl_waffle', 'Waffle', 291, 8, 33, 14, { 'pieza': 75 }, ['Waffle', 'Chicken and waffles']],
  ['pl_panfr', 'Pan francés', 230, 8, 25, 11, { 'rebanada': 65 }, ['French toast']],
  ['pl_omelet', 'Omelette', 155, 11, 1.5, 12, { 'pieza': 150 }, ['Omelette', 'Stir-fried tomato and scrambled eggs']],
  ['pl_benedict', 'Huevos benedictinos', 230, 11, 13, 15, { 'plato': 250 }, ['Eggs Benedict', 'Eggs Sardou']],
  ['pl_salchicha', 'Salchicha / chorizo', 300, 12, 2, 27, { 'pieza': 50 }, ['Breakfast sausage', 'Sausage', 'Bratwurst']],
  ['pl_parfait', 'Parfait de yogur con granola', 150, 5, 22, 4, { 'vaso': 250 }, ['Parfait', 'Frozen yogurt']],
  ['pl_crepa', 'Crepa dulce', 230, 6, 30, 9, { 'pieza': 120 }, ['Crêpe']],
  ['pl_empanada', 'Empanada', 300, 9, 30, 16, { 'pieza': 110 }, ['Empanada']],
  ['pl_quiche', 'Quiche', 270, 10, 18, 18, { 'rebanada': 150 }, ['Quiche']],
  ['pl_dona', 'Dona glaseada', 420, 5, 50, 22, { 'pieza': 60 }, ['Doughnut', 'Boston cream doughnut', 'Maple bacon donut']],
  ['pl_galleta', 'Galleta con chispas', 490, 5, 64, 24, { 'pieza': 30 }, ['Chocolate chip cookie', 'Peanut butter cookie', 'Butter cookie']],
  ['pl_brownie', 'Brownie', 466, 6, 62, 22, { 'pieza': 60 }, ['Chocolate brownie']],
  ['pl_cheesecake', 'Pay de queso', 321, 6, 26, 22, { 'rebanada': 110 }, ['Cheesecake']],
  ['pl_pastel', 'Pastel de chocolate / vainilla', 370, 4, 52, 17, { 'rebanada': 100 }, ["Devil's food cake", 'German chocolate cake', 'Red velvet cake', 'Pound cake', 'Bundt cake', 'Coconut cake', 'Ice cream cake']],
  ['pl_cupcake', 'Cupcake / muffin', 380, 4, 55, 17, { 'pieza': 70 }, ['Cupcake', 'Poppyseed muffin']],
  ['pl_rol', 'Rol de canela', 400, 6, 55, 17, { 'pieza': 90 }, ['Cinnamon roll']],
  ['pl_pay', 'Pay de manzana', 265, 2.4, 37, 12, { 'rebanada': 125 }, ['Apple pie']]
];
const PL_LAB = {};
PL_DISH.forEach(d => { const f = [d[0], d[1], d[2], d[3], d[4], d[5], 'pla', '', d[6]]; if (!NF_BY[f[0]]) { NF.push(f); NF_BY[f[0]] = f; } d[7].forEach(l => { PL_LAB[l] = d[0]; }); });

/* Arma tu plato: porciones de mano (palma = proteína, puño = carbohidrato, 2 puños = verdura, pulgar = grasa). */
const PL_HAND = [
  ['Proteína · una palma', [['pollo', 'Pollo', 120], ['bistec', 'Bistec', 120], ['res_m', 'Carne molida', 120], ['tilapia', 'Pescado', 140], ['salmon', 'Salmón', 120], ['atun', 'Atún (lata)', 100], ['camaron', 'Camarón', 120], ['huevo', '2 huevos', 100], ['clara', '4 claras', 132], ['panela', 'Panela', 60]]],
  ['Carbohidrato · un puño', [['arroz', 'Arroz', 150], ['tortilla', '2 tortillas', 60], ['frijol_n', 'Frijoles', 86], ['papa', 'Papa', 150], ['pasta', 'Pasta', 140], ['camote', 'Camote', 150], ['avena', 'Avena', 40], ['pan_i', '2 panes', 56], ['platano', 'Plátano', 118]]],
  ['Verdura · dos puños', [['brocoli', 'Brócoli', 150], ['lechuga', 'Ensalada', 100], ['calabacita', 'Calabacita', 150], ['nopal', 'Nopales', 150], ['ejote', 'Ejotes', 125], ['espinaca', 'Espinaca', 60], ['jitomate', 'Jitomate', 120], ['zanahoria', 'Zanahoria', 80]]],
  ['Grasa · un pulgar', [['aguacate', '⅓ aguacate', 45], ['aceite', 'Aceite (1 cdta)', 5], ['almendra', 'Almendras', 28], ['oaxaca', 'Queso', 30]]]
];

let PH = null;            // estado de la pantalla
let PH_CLS = null;        // promesa del clasificador (se carga una vez)
function phModel() {
  if (!PH_CLS) PH_CLS = (async () => {
    const mp = await import('./vendor/mp/vision_bundle.mjs');
    return mp.ImageClassifier.createFromOptions({ wasmLoaderPath: 'vendor/mp/vision_wasm_internal.js', wasmBinaryPath: 'vendor/mp/vision_wasm_internal.wasm' },
      { baseOptions: { modelAssetPath: 'vendor/mp/aiy_food_v1.tflite' }, maxResults: 20, runningMode: 'IMAGE' });
  })().catch(e => { PH_CLS = null; throw e; });
  return PH_CLS;
}
/** Clasifica un canvas → [{id, label, score}] solo de platillos con datos (máx. 4). */
async function phClassify(canvas) {
  const c = await phModel(), r = c.classify(canvas), seen = new Set(), out = [];
  (r.classifications[0] ? r.classifications[0].categories : []).forEach(k => {
    const nm = k.displayName || k.categoryName, id = PL_LAB[nm];
    if (id && !seen.has(id) && k.score >= 0.02) { seen.add(id); out.push({ id, label: nm, score: k.score }); }
  });
  return out.slice(0, 4);
}
function phConf(s) { return s >= 0.5 ? ['Seguro', 'hi'] : s >= 0.2 ? ['Probable', 'mid'] : ['Quizá', 'lo']; }
function phBack() { PH && PH.stop && PH.stop(); PH = null; if (FL) openModal('<div id="fl-root"></div>', flRender); else closeModal(); }

function openPlatePhoto() {
  if (!FL) FL = { date: todayStr(), slot: slotNow(), q: '', list: 'rec', basket: [], sel: null };
  PH = { step: 'cam', img: null, res: null, sel: null, n: 1, hand: {}, err: null, stream: null };
  PH.stop = () => { if (PH && PH.stream) { PH.stream.getTracks().forEach(t => t.stop()); PH.stream = null; } };
  phModel().catch(() => {});   // empieza a cargar mientras apuntas
  openModal('<div id="ph-root"></div>', phRender);
}
function phRender() {
  const root = $('#ph-root'); if (!root || !PH) return;
  const back = '<button class="ghost block" id="ph-back">← Volver al registro</button>';
  if (PH.step === 'cam') {
    root.innerHTML = `<div class="hx-eyebrow">FOTO DEL PLATO</div><h3 style="margin:2px 44px 10px 0">¿Qué vas a comer?</h3>
      <div class="ph-box"><video id="ph-v" playsinline autoplay muted></video><div class="ph-aim"></div></div>
      <p id="ph-st" class="small muted" style="margin:8px 0">Abriendo la cámara…</p>
      <button class="block ph-shot" id="ph-shot" disabled>${ico('camera', 20)} Tomar foto</button>
      <label class="ghost block ph-gal">Elegir de la galería<input type="file" id="ph-file" accept="image/*" hidden></label>
      <p class="small muted ph-tip">Desde arriba, con buena luz y un platillo a la vez. La foto se analiza <b>dentro de tu teléfono</b>: no se sube a ningún lado ni se guarda.</p>
      <button class="ghost block" id="ph-hand">Mejor armo mi plato a mano</button>${back}`;
    const v = $('#ph-v', root), st = $('#ph-st', root), shot = $('#ph-shot', root);
    $('#ph-back', root).onclick = phBack;
    $('#ph-hand', root).onclick = () => { PH.stop(); PH.step = 'hand'; phRender(); };
    $('#ph-file', root).onchange = e => { const f = e.target.files && e.target.files[0]; if (!f) return; const im = new Image(); im.onload = () => { PH.stop(); phAnalyze(im, im.naturalWidth, im.naturalHeight); URL.revokeObjectURL(im.src); }; im.src = URL.createObjectURL(f); };
    shot.onclick = () => { if (!v.videoWidth) return; phAnalyze(v, v.videoWidth, v.videoHeight); PH.stop(); };
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) { st.textContent = 'La cámara no está disponible aquí: elige una foto de la galería.'; return; }
    navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment', width: { ideal: 1280 }, height: { ideal: 960 } }, audio: false }).then(s => {
      if (!PH || PH.step !== 'cam' || !document.body.contains(v)) { s.getTracks().forEach(t => t.stop()); return; }
      PH.stream = s; v.srcObject = s; v.play().catch(() => {}); st.textContent = 'Encuadra tu plato dentro del círculo.'; shot.disabled = false;
      const watch = setInterval(() => { if (!document.body.contains(v)) { clearInterval(watch); if (PH && PH.stream === s) PH.stop(); else s.getTracks().forEach(t => t.stop()); } }, 700);
    }).catch(() => { st.textContent = 'Sin permiso de cámara (Ajustes → Apps → FIERRO → Permisos). Puedes elegir una foto de la galería.'; });
    return;
  }
  if (PH.step === 'busy') {
    root.innerHTML = `<div class="hx-eyebrow">FOTO DEL PLATO</div><h3 style="margin:2px 44px 10px 0">Analizando…</h3>
      <div class="ph-snap"><img src="${PH.img}" alt=""><i class="ph-scan"></i></div><p class="small muted">El cerebro de FIERRO está viendo tu plato.</p>${back}`;
    $('#ph-back', root).onclick = phBack; return;
  }
  if (PH.step === 'res') {
    const R = PH.res || [], sel = PH.sel && NF_BY[PH.sel];
    const u = sel ? Object.keys(sel[8])[0] : null, g = sel ? Math.round(sel[8][u] * PH.n) : 0, m = sel ? nfMacros(sel, g) : null;
    root.innerHTML = `<div class="hx-eyebrow">FOTO DEL PLATO</div>
      <div class="ph-head"><img src="${PH.img}" alt=""><div><h3 style="margin:0 0 2px">${R.length ? 'Esto es lo que veo' : 'No lo reconocí'}</h3><small class="muted">${R.length ? 'Toca el correcto y ajusta tu porción.' : PH.err ? esc(PH.err) : 'No es un platillo que conozca. Ármalo a mano o búscalo.'}</small></div></div>
      ${R.length ? `<div class="ph-opts">${R.map(r => { const f = NF_BY[r.id], cf = phConf(r.score); return `<button class="ph-opt ${PH.sel === r.id ? 'on' : ''}" data-phid="${r.id}"><span><b>${esc(f[1])}</b><small>${Math.round(f[2] * Object.values(f[8])[0] / 100)} kcal por ${esc(Object.keys(f[8])[0])}</small></span><em class="ph-cf ${cf[1]}">${cf[0]}<i style="--w:${Math.round(Math.min(1, r.score) * 100)}%"></i></em></button>`; }).join('')}</div>` : ''}
      ${sel ? `<div class="ph-por"><b>¿Cuánto?</b><div class="seg">${[0.5, 1, 1.5, 2, 3].map(n => `<button data-phn="${n}" class="${PH.n === n ? 'on' : ''}">${n === 0.5 ? '½' : n === 1.5 ? '1½' : n}</button>`).join('')}</div>
        <small class="muted">${PH.n === 1 ? '1' : PH.n} ${esc(u)} ≈ ${g} g</small>
        <div class="ph-mac"><b>${m.kcal} kcal</b><span>P ${Math.round(m.p)} g</span><span>C ${Math.round(m.c)} g</span><span>G ${Math.round(m.f)} g</span></div>
        <p class="small muted" style="margin:6px 0 0">Estimado de una porción típica. Si lo preparas distinto (más aceite, más queso), ajusta o búscalo exacto.</p>
        <button class="block" id="ph-add">Agregar al plato</button></div>` : ''}
      <div class="ph-alt"><button class="ghost" id="ph-hand">${ico('utensils', 16)} Armar mi plato</button><button class="ghost" id="ph-again">${ico('camera', 16)} Otra foto</button><button class="ghost" id="ph-find">${ico('pencil', 16)} Buscar</button></div>${back}`;
    $$('[data-phid]', root).forEach(b => b.onclick = () => { PH.sel = b.dataset.phid; PH.n = 1; phRender(); });
    $$('[data-phn]', root).forEach(b => b.onclick = () => { PH.n = Number(b.dataset.phn); phRender(); });
    const ad = $('#ph-add', root); if (ad) ad.onclick = () => { flAdd(PH.sel, u, PH.n); const n = NF_BY[PH.sel][1]; phBack(); toast(`✓ ${n} en tu plato`); };
    $('#ph-hand', root).onclick = () => { PH.step = 'hand'; phRender(); };
    $('#ph-again', root).onclick = () => { PH.step = 'cam'; PH.sel = null; PH.res = null; phRender(); };
    $('#ph-find', root).onclick = () => { const q = PH.sel ? NF_BY[PH.sel][1].split(' ')[0] : ''; PH = null; FL.q = q; openModal('<div id="fl-root"></div>', flRender); };
    $('#ph-back', root).onclick = phBack; return;
  }
  // Arma tu plato
  const items = []; PL_HAND.forEach(gr => gr[1].forEach(it => { const n = PH.hand[it[0]] || 0; if (n) items.push([it, n]); }));
  const tot = items.reduce((a, [it, n]) => { const m = nfMacros(it[0], it[2] * n); return { kcal: a.kcal + m.kcal, p: a.p + m.p, c: a.c + m.c, f: a.f + m.f }; }, { kcal: 0, p: 0, c: 0, f: 0 });
  root.innerHTML = `<div class="hx-eyebrow">ARMA TU PLATO</div><h3 style="margin:2px 44px 4px 0">Con tu mano como medida</h3>
    ${PH.img ? `<div class="ph-head sm"><img src="${PH.img}" alt=""><small class="muted">Toca lo que hay en tu plato. Cada toque suma una porción.</small></div>` : '<p class="small muted" style="margin:0 0 8px">Toca lo que hay en tu plato. Cada toque suma una porción.</p>'}
    ${PL_HAND.map(gr => `<div class="ph-grp"><small>${esc(gr[0])}</small><div class="ph-chips">${gr[1].map(it => { const n = PH.hand[it[0]] || 0; return `<button class="ph-chip ${n ? 'on' : ''}" data-phh="${it[0]}">${esc(it[1])}${n ? `<b>×${n}</b>` : ''}</button>`; }).join('')}</div></div>`).join('')}
    ${items.length ? `<div class="ph-mac"><b>${tot.kcal} kcal</b><span>P ${Math.round(tot.p)} g</span><span>C ${Math.round(tot.c)} g</span><span>G ${Math.round(tot.f)} g</span></div>
      <button class="block" id="ph-addh">Agregar ${items.length} ${items.length === 1 ? 'alimento' : 'alimentos'} al plato</button><button class="ghost block" id="ph-clr">Quitar todo</button>` : ''}
    <p class="small muted">Palma = proteína · puño = carbohidrato · dos puños = verdura · pulgar = grasa. Es la guía de porciones de mano: rápida y suficiente para la mayoría de los días.</p>${back}`;
  $$('[data-phh]', root).forEach(b => b.onclick = () => { const k = b.dataset.phh; PH.hand[k] = ((PH.hand[k] || 0) + 1) % 4; phRender(); });
  const ah = $('#ph-addh', root); if (ah) ah.onclick = () => { items.forEach(([it, n]) => flAdd(it[0], 'g', it[2] * n)); const c = items.length; phBack(); toast(`✓ ${c} ${c === 1 ? 'alimento' : 'alimentos'} en tu plato`); };
  const cl = $('#ph-clr', root); if (cl) cl.onclick = () => { PH.hand = {}; phRender(); };
  $('#ph-back', root).onclick = phBack;
}
/** Recorta al centro, reduce a 384 px y clasifica. */
async function phAnalyze(src, w, h) {
  const s = Math.min(w, h), cv = document.createElement('canvas'); cv.width = cv.height = 384;
  cv.getContext('2d').drawImage(src, (w - s) / 2, (h - s) / 2, s, s, 0, 0, 384, 384);
  const th = document.createElement('canvas'); th.width = th.height = 160; th.getContext('2d').drawImage(cv, 0, 0, 160, 160);
  PH.img = th.toDataURL('image/jpeg', 0.75); PH.step = 'busy'; phRender();
  try { PH.res = await phClassify(cv); PH.err = null; }
  catch (e) { console.warn('foto', e); PH.res = []; PH.err = 'No pude cargar el reconocimiento en este teléfono. Arma tu plato a mano o búscalo.'; }
  if (!PH) return;
  PH.sel = PH.res[0] && PH.res[0].score >= 0.35 ? PH.res[0].id : null; PH.n = 1; PH.step = 'res'; phRender();
}

window.addEventListener('load', () => {
  // Botón de cámara junto al buscador del registro de comida
  const fr = flRender; flRender = function () {
    const r = fr.apply(this, arguments);
    try { const sc = $('#fl-scan'); if (sc && !$('#fl-photo')) { sc.insertAdjacentHTML('beforebegin', `<button class="fl-scan fl-photo" id="fl-photo" aria-label="Foto del plato">${ico('camera', 20)}</button>`); $('#fl-photo').onclick = () => { FL.q = ''; openPlatePhoto(); }; } } catch (e) { console.error(e); }
    return r;
  };
  // Comida: botón grande arriba
  const ht = nuHoyTop; nuHoyTop = function () { const h = ht.apply(this, arguments); return nOn() ? `<button class="ph-cta" id="ph-cta">${ico('camera', 22)}<span><b>Foto del plato</b><small>Tómale foto y FIERRO calcula · sin internet</small></span>${ico('chevron-right', 16)}</button>` + h : h; };
  const bt = nuBindTop; nuBindTop = function (v) { bt.apply(this, arguments); const c = $('#ph-cta', v); if (c) c.onclick = () => { FL = { date: todayStr(), slot: slotNow(), q: '', list: 'rec', basket: [], sel: null }; openPlatePhoto(); }; };
});
