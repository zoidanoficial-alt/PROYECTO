'use strict';
/* =====================================================================
 *  47.5 · Bebidas: batidos, licuados, tés, café, aguas y recuperación.
 *  Dos objetivos: "Para marcar" (pocas calorías, proteína alta o casi cero kcal)
 *  y "Para aumento muscular" (calorías y proteína fáciles de tomar).
 *  Macros con la base de la app (USDA/SMAE); se pueden registrar en el día.
 *  Formato: [nombre, objetivo 'def'|'vol', categoría, 'id:gramos,…', tip]
 * ===================================================================== */
if (typeof ICONS_L !== 'undefined' && !ICONS_L['cup-soda']) ICONS_L['cup-soda'] = '<path d="m6 8 1.75 12.28a2 2 0 0 0 2 1.72h4.54a2 2 0 0 0 2-1.72L18 8"/><path d="M5 8h14"/><path d="M7 15a6.47 6.47 0 0 1 5 0 6.47 6.47 0 0 0 5 0"/><path d="m12 8 1-6h2"/>';
[
  ['agua', 'Agua natural o mineral', 0, 0, 0, 0, 'otr', '', { 'vaso': 250 }],
  ['te', 'Té o infusión preparada (sin azúcar)', 1, 0, 0.2, 0, 'otr', '', { 'taza': 240 }],
  ['cafe', 'Café negro', 2, 0.3, 0, 0, 'otr', '', { 'taza': 240 }],
  ['matcha', 'Matcha en polvo', 300, 29.6, 38.5, 5.3, 'otr', '', { 'cucharadita': 2 }],
  ['cacao', 'Cacao en polvo sin azúcar', 228, 19.6, 57.9, 13.7, 'otr', '', { 'cucharada': 5 }],
  ['canela', 'Canela molida', 247, 4, 80.6, 1.2, 'otr', '', { 'cucharadita': 2.6 }],
  ['jengibre', 'Jengibre fresco', 80, 1.8, 17.8, 0.8, 'ver', '', { 'rodaja': 5 }],
  ['limon', 'Jugo de limón', 22, 0.4, 6.9, 0.2, 'fru', '', { 'limón': 30 }],
  ['apio', 'Apio', 14, 0.7, 3, 0.2, 'ver', '', { 'tallo': 40 }],
  ['kale', 'Kale', 35, 2.9, 4.4, 1.5, 'ver', '', { 'taza': 21 }],
  ['kefir', 'Kéfir natural', 41, 3.8, 4.5, 1, 'lac', '', { 'taza': 243 }],
  ['datil', 'Dátil', 282, 2.5, 75, 0.4, 'fru', '', { 'pieza': 8 }],
  ['linaza', 'Linaza molida', 534, 18.3, 28.9, 42.2, 'gra', '', { 'cucharada': 7 }],
  ['leche_coco', 'Bebida de coco sin azúcar', 20, 0.2, 1, 1.9, 'otr', '', { 'taza': 240 }],
  ['agua_coco', 'Agua de coco', 19, 0.7, 3.7, 0.2, 'otr', '', { 'vaso': 240 }],
  ['zeus_whey', 'Zeus 100% Whey (con creatina)', 386, 61, 22, 6, 'prot', '', { 'scoop': 36 }],   // 56.0: de la etiqueta
  ['caseina', 'Proteína caseína (polvo)', 357, 78, 10, 1.5, 'prot', '', { 'scoop': 33 }],
  ['leche_alm', 'Leche de almendra sin azúcar', 15, 0.6, 0.6, 1.1, 'otr', '', { 'taza': 240 }],
  ['crema_alm', 'Crema de almendra', 614, 21, 18.8, 55.5, 'gra', '', { 'cucharada': 16 }],
  ['calabaza_l', 'Calabaza en puré (lata, sin sal)', 34, 1.1, 8.1, 0.3, 'ver', '', { '¼ taza': 61 }]
].forEach(f => { if (!NF_BY[f[0]]) { NF.push(f); NF_BY[f[0]] = f; } });

const BEB_CAT = { bat: ['Batidos de proteína', 'cup-soda'], lic: ['Licuados', 'apple'], te: ['Tés e infusiones', 'leaf'], caf: ['Café', 'coffee'], agua: ['Aguas', 'droplet'], rec: ['Recuperación', 'heart-pulse'] };
const BEB_PASOS = {
  bat: ['Pon primero el líquido y luego lo demás.', 'Licúa 30–45 s con hielo hasta que quede espeso.'],
  lic: ['Lava y pica la fruta y la verdura.', 'Licúa con el líquido y hielo; no lo cueles para conservar la fibra.'],
  te: ['Calienta el agua: ~80 °C para té verde y matcha, hirviendo para negro e infusiones.', 'Deja reposar 3–5 min y cuela. Caliente o con hielo.'],
  caf: ['Prepara el café (filtro, prensa, espresso o cold brew de 12–18 h en frío).', 'Agrega lo demás y mezcla o licúa con hielo.'],
  agua: ['Licúa la fruta con un poco del agua, o déjala en trozos para infusionar.', 'Completa con agua fría y hielo. Sin azúcar.'],
  rec: ['Mezcla todo bien frío.', 'Tómalo en los 30–60 min después de entrenar o al sudar mucho.']
};
const BEB = [
  // ======================= PARA MARCAR =======================
  ['Batido ligero de fresa', 'def', 'bat', 'whey:30,fresa:150,leche_alm:250', 'Dulce sin azúcar: la fresa congelada lo hace espeso.'],
  ['Batido de chocolate y canela', 'def', 'bat', 'whey:30,cacao:5,canela:2,leche_alm:250', 'El cacao da sabor a chocolate con casi nada de calorías.'],
  ['Proffee (café con proteína)', 'def', 'bat', 'whey:30,cafe:200,leche_alm:100', 'Desayuno rápido: cafeína y 25 g de proteína.'],
  ['Batido de vainilla y frutos rojos', 'def', 'bat', 'whey:30,arandano:80,leche_alm:250', 'Frutos rojos congelados: más fibra, menos azúcar.'],
  ['Batido verde proteico', 'def', 'bat', 'whey:30,espinaca:40,pepino:100,pina:80,leche_alm:200', 'La espinaca no se nota; la piña tapa el sabor.'],
  ['Piña colada fit', 'def', 'bat', 'whey:30,pina:120,leche_coco:250', 'Bebida de coco ligera en lugar de crema de coco.'],
  ['Batido de yogur griego y fresa', 'def', 'bat', 'griego:170,fresa:120,leche_d:100', 'Sin polvo: la proteína viene del yogur.'],
  ['Batido de cottage y piña', 'def', 'bat', 'cottage:120,pina:100,leche_alm:150', 'El cottage queda cremoso y llena mucho.'],
  ['Batido de kéfir y arándano', 'def', 'bat', 'kefir:250,arandano:80,whey:15', 'Kéfir: probióticos para tu digestión.'],
  ['Batido de papaya', 'def', 'bat', 'whey:30,papaya:200,leche_alm:200', 'Papaya: mucho volumen con pocas calorías.'],
  ['Batido de mango con limón', 'def', 'bat', 'whey:30,mango:100,limon:15,leche_alm:200', 'Un toque de chile en polvo lo vuelve "mangonada" fit.'],
  ['Batido de manzana y canela', 'def', 'bat', 'whey:30,manzana:150,canela:2,leche_alm:250', 'Sabe a pay de manzana.'],
  ['Batido de cacao y menta', 'def', 'bat', 'whey:30,cacao:8,espinaca:30,leche_alm:250', 'Agrega hojas de menta o hierbabuena al licuar.'],
  ['Batido de calabaza especiada', 'def', 'bat', 'whey:30,calabaza_l:100,canela:2,leche_alm:250', 'Calabaza en puré: cremoso y bajo en calorías.'],
  ['Batido nocturno de caseína', 'def', 'bat', 'caseina:30,cacao:5,leche_alm:250', 'La caseína se digiere lento: buena antes de dormir.'],
  ['Batido de claras y fresa', 'def', 'bat', 'clara:200,fresa:120', 'Solo con claras pasteurizadas de cartón, nunca crudas de huevo fresco.'],
  ['Batido de sandía', 'def', 'bat', 'whey:25,sandia:250', 'Muy hidratante para días de calor.'],
  ['Batido de naranja y yogur', 'def', 'bat', 'griego:170,naranja:150', 'Sabe a "dreamsicle"; agrega vainilla.'],
  ['Batido de guayaba', 'def', 'bat', 'whey:30,guayaba:120,leche_alm:250', 'Guayaba: más vitamina C que la naranja.'],
  ['Moka helado proteico', 'def', 'bat', 'whey:30,cafe:150,cacao:5,leche_alm:100', 'Con mucho hielo sabe a frappé de cafetería.'],
  ['Jugo verde clásico', 'def', 'lic', 'espinaca:50,pepino:150,apio:80,pina:80,limon:15', 'Licuado, no colado: la fibra es lo que llena.'],
  ['Licuado verde de nopal', 'def', 'lic', 'nopal:100,pina:100,pepino:100,limon:15', 'El clásico mexicano para la mañana.'],
  ['Licuado de kale y manzana', 'def', 'lic', 'kale:40,manzana:120,limon:15,jengibre:5,agua:200', 'El jengibre le quita lo amargo al kale.'],
  ['Licuado de pepino y hierbabuena', 'def', 'lic', 'pepino:200,limon:20,agua:150', 'Agrega un puño de hierbabuena. Casi sin calorías.'],
  ['Licuado de papaya y linaza', 'def', 'lic', 'papaya:200,linaza:7,leche_alm:150', 'Fibra para la digestión.'],
  ['Licuado de fresa y chía', 'def', 'lic', 'fresa:150,chia:10,leche_alm:200', 'Deja reposar 5 min: la chía lo espesa.'],
  ['Licuado rojo', 'def', 'lic', 'fresa:100,arandano:60,espinaca:30,agua:200', 'Antioxidantes con muy pocas calorías.'],
  ['Naranja, zanahoria y jengibre', 'def', 'lic', 'naranja:150,zanahoria:100,jengibre:5,agua:100', 'Mejor la naranja entera que el jugo: conserva la fibra.'],
  ['Jitomate tipo "V8" casero', 'def', 'lic', 'jitomate:250,apio:60,limon:15', 'Sal, pimienta y unas gotas de salsa picante.'],
  ['Sandía y pepino', 'def', 'lic', 'sandia:250,pepino:100,limon:10', 'Refrescante y casi todo agua.'],
  ['Té verde', 'def', 'te', 'te:300', 'Sin azúcar. Su efecto en la grasa es pequeño: ayuda si sustituye refrescos.'],
  ['Té verde con limón y jengibre', 'def', 'te', 'te:300,limon:15,jengibre:5', 'Con hielo es buen sustituto de bebidas dulces.'],
  ['Matcha con agua', 'def', 'te', 'matcha:2,agua:200', 'Bátelo con un batidor o un frasco para que haga espuma.'],
  ['Matcha latte ligero', 'def', 'te', 'matcha:2,leche_alm:250', 'Leche de almendra: casi sin calorías.'],
  ['Té de jamaica sin azúcar', 'def', 'te', 'te:400', 'Usa 1 puño de flor de jamaica por litro. Endulza con stevia si quieres.'],
  ['Té de jengibre y limón', 'def', 'te', 'jengibre:10,limon:15,te:300', 'Hierve el jengibre en rodajas 5 min.'],
  ['Té de canela', 'def', 'te', 'canela:3,te:300', 'Usa una raja de canela: endulza sin azúcar.'],
  ['Té de manzanilla', 'def', 'te', 'te:300', 'Para la noche: relaja y no tiene cafeína.'],
  ['Té de hierbabuena', 'def', 'te', 'te:300', 'Bueno después de comer.'],
  ['Té negro', 'def', 'te', 'te:300', 'Tiene cafeína: evítalo en la tarde-noche.'],
  ['Chai ligero', 'def', 'te', 'te:250,leche_alm:100,canela:2,jengibre:3', 'Agrega clavo, cardamomo y pimienta.'],
  ['Leche dorada ligera (cúrcuma)', 'def', 'te', 'leche_alm:250,canela:2,jengibre:3', 'Media cucharadita de cúrcuma y una pizca de pimienta.'],
  ['Té helado de limón', 'def', 'te', 'te:400,limon:20', 'Té negro o verde frío con limón y hielo.'],
  ['Rooibos', 'def', 'te', 'te:300', 'Sin cafeína y con sabor dulce natural.'],
  ['Jamaica con canela', 'def', 'te', 'te:400,canela:2', 'Hierve la jamaica con una raja de canela.'],
  ['Té oolong', 'def', 'te', 'te:300', 'Entre té verde y negro; con cafeína.'],
  ['Café americano', 'def', 'caf', 'cafe:250', 'Hasta 400 mg de cafeína al día (unas 4 tazas). No en la tarde.'],
  ['Café con canela', 'def', 'caf', 'cafe:250,canela:1', 'La canela da sensación de dulce.'],
  ['Cold brew', 'def', 'caf', 'cafe:300', 'Más suave y menos ácido; ideal con hielo.'],
  ['Café con leche descremada', 'def', 'caf', 'cafe:150,leche_d:100', 'Un poco de proteína sin mucha grasa.'],
  ['Café de olla sin azúcar', 'def', 'caf', 'cafe:250,canela:2', 'Con canela y una cáscara de naranja, sin piloncillo.'],
  ['Agua de pepino con limón', 'def', 'agua', 'pepino:100,limon:20,agua:400', 'La de siempre, sin azúcar.'],
  ['Agua de pepino, limón y chía', 'def', 'agua', 'pepino:80,limon:20,chia:8,agua:400', 'La chía llena y aporta fibra.'],
  ['Agua de sandía sin azúcar', 'def', 'agua', 'sandia:150,agua:300', 'La sandía ya es dulce: no necesita azúcar.'],
  ['Agua de piña con hierbabuena', 'def', 'agua', 'pina:100,agua:350', 'Licúa la piña con hojas de hierbabuena.'],
  ['Agua de fresa y albahaca', 'def', 'agua', 'fresa:100,agua:400', 'Unas hojas de albahaca le dan un toque distinto.'],
  ['Agua de limón con chía', 'def', 'agua', 'limon:30,chia:10,agua:400', 'Endulza con stevia si lo necesitas.'],
  ['Agua de naranja y jengibre', 'def', 'agua', 'naranja:100,jengibre:5,agua:350', 'Rodajas de naranja y jengibre en agua fría.'],
  ['Agua de guayaba ligera', 'def', 'agua', 'guayaba:100,agua:400', 'Licúa y cuela si no te gustan las semillas.'],
  ['Agua mineral con limón', 'def', 'agua', 'agua:350,limon:20', 'La burbuja ayuda a dejar el refresco.'],
  ['Suero casero', 'def', 'rec', 'agua:500,limon:20,miel:10', 'Agrega ¼ de cucharadita de sal: repone sodio cuando sudas mucho.'],
  ['Agua de coco', 'def', 'rec', 'agua_coco:330', 'Potasio natural después de cardio largo.'],
  ['Agua de coco con limón', 'def', 'rec', 'agua_coco:250,limon:15', 'Hidratación con muy pocas calorías.'],
  // ======================= PARA AUMENTO MUSCULAR =======================
  ['Batido de crema de cacahuate y plátano', 'vol', 'bat', 'whey:30,platano:118,crema_cac:32,leche:300,avena:40', 'El clásico para subir: cerca de 800 kcal.'],
  ['Batido de avena y chocolate', 'vol', 'bat', 'whey:30,avena:60,cacao:10,leche:300,platano:100', 'Muele la avena primero para que quede suave.'],
  ['Batido de mango y yogur', 'vol', 'bat', 'griego:200,mango:150,avena:40,miel:15,leche:200', 'Tipo lassi con más proteína.'],
  ['Batido de dátil y almendra', 'vol', 'bat', 'whey:30,datil:40,almendra:25,leche:300', 'Los dátiles endulzan y dan carbohidrato rápido.'],
  ['Licuado de Thor (Hemsworth)', 'vol', 'bat', 'leche_alm:300,platano:118,crema_cac:16,whey:60', 'El que su entrenador le hacía 2–3 veces al día.'],
  ['Batido de fresa y avena', 'vol', 'bat', 'whey:30,fresa:150,avena:50,leche:300,miel:10', 'Fresa congelada para que quede espeso.'],
  ['Batido de café ganador', 'vol', 'bat', 'whey:30,cafe:150,avena:50,platano:100,leche:200', 'Desayuno completo con cafeína.'],
  ['Batido tropical', 'vol', 'bat', 'whey:30,pina:100,mango:100,platano:100,leche:300', 'Mucha fruta: carbohidrato para entrenar.'],
  ['Batido de cottage y frutos rojos', 'vol', 'bat', 'cottage:200,arandano:100,avena:40,leche:200,miel:15', 'Proteína lenta y rápida a la vez.'],
  ['Batido de aguacate y cacao', 'vol', 'bat', 'aguacate:80,cacao:10,platano:118,whey:30,leche:300', 'Sabe a mousse de chocolate.'],
  ['Batido de nuez y miel', 'vol', 'bat', 'nuez:25,avena:50,whey:30,leche:300,miel:15', 'Grasas buenas para sumar calorías.'],
  ['Batido nocturno con crema de cacahuate', 'vol', 'bat', 'caseina:40,crema_cac:16,leche:300', 'Proteína lenta para la noche.'],
  ['Batido de granola y yogur', 'vol', 'bat', 'granola:50,griego:170,platano:100,leche:200', 'Licúa poco para que quede con textura.'],
  ['Batido de calabaza y avena', 'vol', 'bat', 'calabaza_l:120,avena:50,whey:30,leche:300,canela:2,miel:15', 'Sabe a pay de calabaza.'],
  ['Batido de guayaba y avena', 'vol', 'bat', 'guayaba:150,avena:50,whey:30,leche:300', 'Cuela si no te gustan las semillas.'],
  ['Batido de papaya y avena', 'vol', 'bat', 'papaya:200,avena:50,griego:170,leche:200', 'Ligero para el estómago aunque tenga muchas calorías.'],
  ['Leche con chocolate proteica', 'vol', 'bat', 'leche:400,whey:30,cacao:10,miel:20', 'Post-entreno clásico: carbohidrato y proteína.'],
  ['Batido de kéfir, plátano y avena', 'vol', 'bat', 'kefir:300,platano:118,avena:50,miel:15', 'Probióticos y calorías en un vaso.'],
  ['Batido de crema de almendra y arándano', 'vol', 'bat', 'crema_alm:32,arandano:100,whey:30,leche:300', 'Si te cae pesado el cacahuate.'],
  ['Batido de chía y coco', 'vol', 'bat', 'chia:15,leche_coco:300,platano:118,whey:30', 'Deja reposar 5 min para que espese.'],
  ['Batido de linaza y manzana', 'vol', 'bat', 'linaza:15,manzana:150,avena:40,whey:30,leche:300', 'Omega-3 vegetal y fibra.'],
  ['Batido Spider-Man (Holland)', 'vol', 'bat', 'avena:60,arandano:60,fresa:60,nuez:20,whey:30,leche:300', 'Su desayuno de avena, frutos rojos y nueces, en vaso.'],
  ['Batido de cacahuate y chocolate', 'vol', 'bat', 'cacahuate:30,cacao:10,whey:30,leche:300,platano:100', 'Cacahuate entero: más barato que la crema.'],
  ['Batido de cereal y leche', 'vol', 'bat', 'cereal:40,leche:300,whey:30,platano:100', 'Sabe a la leche del cereal.'],
  ['Batido de mango con chía', 'vol', 'bat', 'mango:150,chia:12,griego:170,leche:200', 'Mango congelado para que quede como helado.'],
  ['Batido verde de volumen', 'vol', 'bat', 'espinaca:40,platano:118,avena:50,crema_cac:16,whey:30,leche:300', 'Verduras y calorías en uno.'],
  ['Horchata proteica', 'vol', 'bat', 'arroz:100,leche:300,canela:2,whey:30,miel:15', 'Arroz cocido licuado con canela: sabe a horchata.'],
  ['Batido de camote', 'vol', 'bat', 'camote:150,leche:300,canela:2,whey:30,miel:10', 'Camote cocido y frío; sabe a pay.'],
  ['Licuado de plátano', 'vol', 'lic', 'platano:150,leche:300,avena:30,miel:10', 'El de toda la vida, con avena para más energía.'],
  ['Licuado de fresa con leche', 'vol', 'lic', 'fresa:200,leche:300,miel:15', 'Clásico mexicano para el desayuno.'],
  ['Licuado de papaya con leche', 'vol', 'lic', 'papaya:250,leche:300', 'Bueno para la digestión.'],
  ['Atole frío de avena', 'vol', 'lic', 'avena:50,leche:300,canela:2,miel:15', 'Remoja la avena 10 min antes de licuar.'],
  ['Licuado de nuez y dátil', 'vol', 'lic', 'nuez:30,leche:300,datil:30', 'Denso en calorías y sin azúcar añadida.'],
  ['Licuado de chocolate y plátano', 'vol', 'lic', 'cacao:10,platano:150,leche:300,miel:15', 'Sin proteína en polvo.'],
  ['Licuado de yogur y granola', 'vol', 'lic', 'yogur:250,granola:40,fresa:100', 'Desayuno para llevar.'],
  ['Licuado de uva y yogur', 'vol', 'lic', 'uva:150,griego:170,leche:150', 'Uvas congeladas: lo dejan frío y espeso.'],
  ['Jugo verde con avena', 'vol', 'lic', 'espinaca:40,pina:150,avena:30,platano:100,agua:200', 'Verde pero con carbohidrato para entrenar.'],
  ['Matcha latte con miel', 'vol', 'te', 'matcha:3,leche:300,miel:15', 'Energía estable: cafeína con L-teanina.'],
  ['Chai latte', 'vol', 'te', 'te:200,leche:250,miel:15,canela:2,jengibre:3', 'Especiado y con leche entera.'],
  ['Leche dorada con miel', 'vol', 'te', 'leche:300,miel:15,canela:2,jengibre:3', 'Con cúrcuma y pimienta; buena antes de dormir.'],
  ['Té verde con miel', 'vol', 'te', 'te:300,miel:20', 'Carbohidrato suave antes de entrenar.'],
  ['Té de jengibre, limón y miel', 'vol', 'te', 'jengibre:10,limon:15,miel:20,te:300', 'Bueno en días fríos o con garganta irritada.'],
  ['Té negro con leche', 'vol', 'te', 'te:250,leche:100,miel:10', 'Estilo inglés.'],
  ['Chocolate caliente proteico', 'vol', 'te', 'leche:300,cacao:15,whey:30,miel:10', 'Agrega la proteína ya tibia para que no haga grumos.'],
  ['Atole de avena caliente', 'vol', 'te', 'avena:50,leche:300,canela:2,miel:20', 'Cocina la avena en la leche con canela 5 min.'],
  ['Rooibos latte', 'vol', 'te', 'te:200,leche:200,miel:15', 'Sin cafeína, para la noche.'],
  ['Manzanilla con leche y miel', 'vol', 'te', 'te:250,leche:150,miel:15', 'Calorías suaves antes de dormir.'],
  ['Café latte', 'vol', 'caf', 'cafe:60,leche:300', 'Leche entera: proteína y calorías.'],
  ['Moka proteico', 'vol', 'caf', 'cafe:150,leche:250,cacao:10,whey:30', 'Chocolate, café y proteína.'],
  ['Frappé de proteína', 'vol', 'caf', 'cafe:150,leche:200,whey:30,platano:100', 'Con mucho hielo; el plátano lo espesa.'],
  ['Café de olla con leche y miel', 'vol', 'caf', 'cafe:250,canela:2,miel:20,leche:100', 'Versión con más calorías del clásico.'],
  ['Café con crema de cacahuate', 'vol', 'caf', 'cafe:200,leche:200,crema_cac:16', 'Licúalo para que se integre.'],
  ['Cold brew con leche y avena', 'vol', 'caf', 'cafe:200,leche:200,avena:30,miel:10', 'Licúa la avena: queda como "café con cereal".'],
  ['Leche con chocolate post-entreno', 'vol', 'rec', 'leche:400,cacao:10,miel:25', 'Estudios la comparan bien con bebidas deportivas para recuperar.'],
  ['Jugo de naranja con proteína', 'vol', 'rec', 'jugo:300,whey:30', 'Carbohidrato rápido y proteína después de entrenar.'],
  ['Agua de coco, plátano y proteína', 'vol', 'rec', 'agua_coco:300,platano:118,whey:30', 'Rehidrata y recupera a la vez.'],
  ['Batido de recuperación', 'vol', 'rec', 'leche:300,platano:118,whey:30,miel:15', 'Después de entrenar pierna o sesiones largas.'],
  ['Sandía con agua de coco', 'vol', 'rec', 'sandia:250,agua_coco:250,miel:10', 'Para días de mucho calor o HYROX.'],
  ['Horchata casera', 'vol', 'agua', 'arroz:120,leche:250,canela:2,azucar:15', 'Calorías fáciles; la proteína sale de la leche.'],
  ['Agua de jamaica con miel', 'vol', 'agua', 'te:400,miel:25', 'Carbohidrato para tomar durante el entrenamiento.'],
  ['Agua de avena', 'vol', 'agua', 'avena:40,leche:200,agua:200,canela:2,miel:15', 'Típica de mercado: licúa y cuela.'],
  ['Agua de mango', 'vol', 'agua', 'mango:200,agua:300,miel:10', 'Mango maduro: casi no necesita endulzar.'],
  ['Agua de guayaba con miel', 'vol', 'agua', 'guayaba:150,agua:300,miel:15', 'Vitamina C y carbohidrato.']
].map(([n, goal, cat, s, tip], k) => ({ id: 'b' + k, n, goal, cat, tip, i: s.split(',').map(x => { const [id, g] = x.split(':'); return [id, Number(g)]; }) }));

let BEB_UI = { goal: null, cat: 'all', q: '', r: null };
function bebMac(b) { return cbkMac(b.i); }
function openBebidas(goal) {
  BEB_UI.goal = goal || BEB_UI.goal || ((typeof nState === 'function' && nState().mode === 'volumen') || DB.profile.phase === 'volumen' ? 'vol' : 'def');
  BEB_UI.r = null; openModal('<div class="np-tool" id="beb-root"></div>', bebRender);
}
function bebRender() {
  const root = $('#beb-root'); if (!root) return;
  const b = BEB_UI.r && BEB.find(x => x.id === BEB_UI.r);
  if (!b) {
    const q = BEB_UI.q.trim().toLowerCase();
    const list = BEB.filter(x => x.goal === BEB_UI.goal && (BEB_UI.cat === 'all' || x.cat === BEB_UI.cat) && (!q || x.n.toLowerCase().includes(q)));
    const nG = g => BEB.filter(x => x.goal === g).length;
    root.innerHTML = `<p class="hx-eyebrow">${BEB.length} bebidas</p><h3 style="margin:0 0 8px">Bebidas</h3>
      <div class="seg beb-goal"><button data-bg="def" class="${BEB_UI.goal === 'def' ? 'on' : ''}">Para marcar (${nG('def')})</button><button data-bg="vol" class="${BEB_UI.goal === 'vol' ? 'on' : ''}">Aumento muscular (${nG('vol')})</button></div>
      <p class="small muted" style="margin:6px 0 8px">${BEB_UI.goal === 'def' ? 'Pocas calorías: proteína alta o casi cero kcal. Ninguna bebida "quema grasa"; ayudan si sustituyen refrescos y jugos.' : 'Calorías y proteína fáciles de tomar cuando ya no te cabe más comida.'}</p>
      <div class="chips" data-hscroll><button class="chip-btn ${BEB_UI.cat === 'all' ? 'on' : ''}" data-bc="all">Todas</button>${Object.entries(BEB_CAT).map(([k, [n]]) => `<button class="chip-btn ${BEB_UI.cat === k ? 'on' : ''}" data-bc="${k}">${n}</button>`).join('')}</div>
      <input id="beb-q" placeholder="Buscar (ej. matcha, fresa, café)…" value="${esc(BEB_UI.q)}" style="margin:8px 0">
      <div class="cbk-list beb-list">${list.map(x => { const m = bebMac(x); return `<button class="cbk-item" data-br="${x.id}"><span class="cbk-mom">${BEB_CAT[x.cat][0]}</span><b>${esc(x.n)}</b><small>${Math.round(m.kcal)} kcal · P ${Math.round(m.p)} · C ${Math.round(m.c)} · G ${Math.round(m.f)}</small></button>`; }).join('') || '<div class="empty">Sin resultados.</div>'}</div>
      <button class="ghost block" id="beb-x" style="margin-top:8px">Cerrar</button>`;
    $$('[data-bg]', root).forEach(e => e.onclick = () => { BEB_UI.goal = e.dataset.bg; bebRender(); });
    $$('[data-bc]', root).forEach(e => e.onclick = () => { BEB_UI.cat = e.dataset.bc; bebRender(); });
    $$('[data-br]', root).forEach(e => e.onclick = () => { BEB_UI.r = e.dataset.br; bebRender(); });
    const qi = $('#beb-q', root); qi.oninput = () => { BEB_UI.q = qi.value; const pos = qi.selectionStart; bebRender(); const n = $('#beb-q'); if (n) { n.focus(); n.setSelectionRange(pos, pos); } };
    $('#beb-x', root).onclick = closeModal;
    return;
  }
  const m = bebMac(b);
  root.innerHTML = `<button class="ghost cbk-back" id="beb-back">${ico('arrow-left', 16)} Bebidas</button>
    <p class="hx-eyebrow">${b.goal === 'def' ? 'Para marcar' : 'Aumento muscular'} · ${BEB_CAT[b.cat][0]}</p><h3 style="margin:0 0 6px">${esc(b.n)}</h3>
    <p class="small" style="margin:0 0 8px">${esc(b.tip)}</p>
    <div class="cbk-mac"><b>${Math.round(m.kcal)}</b><span>kcal</span><b>${Math.round(m.p)}</b><span>P</span><b>${Math.round(m.c)}</b><span>C</span><b>${Math.round(m.f)}</b><span>G</span></div>
    <div class="cbk-ing">${b.i.map(([id, g]) => `<div><span>${esc(nfName(NF_BY[id]))}</span><b>${g} ${/agua|te|cafe|leche|jugo|kefir|coco/.test(id) ? 'ml' : 'g'}</b></div>`).join('')}</div>
    <ol class="cbk-pasos">${BEB_PASOS[b.cat].map(p => `<li>${esc(p)}</li>`).join('')}</ol>
    <button class="block" id="beb-log">Registrar en hoy</button>`;
  $('#beb-back', root).onclick = () => { BEB_UI.r = null; bebRender(); };
  $('#beb-log', root).onclick = () => { closeModal(); openFoodLog(todayStr(), slotNow()); b.i.forEach(([id, g]) => flAdd(id, 'g', g)); flRender(); };
}
function bebCard() {
  return `<button class="cd-card" id="beb-open"><span class="cd-faces">🥤🍵☕</span><span class="grow"><b>Bebidas</b><small>${BEB.length} batidos, licuados, tés, cafés y aguas · para marcar o para aumento muscular</small></span>${ico('chevron-right', 18)}</button>`;
}

window.addEventListener('load', () => {
  if (typeof renderFood === 'function') {
    const _rf = renderFood;
    renderFood = function () {
      const out = _rf.apply(this, arguments);
      try {
        const v = $('#view-food');
        if (v && (nutTab === 'plan' || nutTab === 'hoy') && !$('#beb-open', v)) {
          const anchor = $('#cd-open', v) || $('.or-nu-sub', v) || $('.or-nu', v);
          if (anchor) anchor.insertAdjacentHTML('afterend', bebCard()); else v.insertAdjacentHTML('afterbegin', bebCard());
          $('#beb-open', v).onclick = () => openBebidas();
        }
      } catch (e) { console.error(e); }
      return out;
    };
  }
  if (typeof nuAprende === 'function') {
    const _ap = nuAprende;
    nuAprende = function (el) {
      _ap(el);
      const after = el.querySelector('#np-t-cd') || el.querySelector('#np-t-cb') || el.querySelector('#np-t-l'); if (!after || $('#np-t-beb', el)) return;
      after.insertAdjacentHTML('afterend', `<button class="kit-item" id="np-t-beb">${ico('cup-soda', 22)}<span class="grow"><b>Bebidas</b><small>${BEB.length} batidos, tés y más · marcar o aumento muscular</small></span>${ico('chevron-right', 16)}</button>`);
      $('#np-t-beb', el).onclick = () => openBebidas();
    };
  }
});
