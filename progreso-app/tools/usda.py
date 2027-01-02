#!/usr/bin/env python3
"""49.0 · Genera assets/www/alimentos.js con USDA FoodData Central, SR Legacy (dominio público).
Uso: python3 tools/usda.py <carpeta con food.csv y food_nutrient.csv>
Los macros salen del archivo de USDA; aquí solo se eligen el nombre, la medida casera y los sinónimos.
Las medidas caseras (g) son aproximadas."""
import csv, json, sys, os
L = [  # id | nombre | cat | estado | descripción exacta en USDA | medidas | sinónimos
"tenders|Tenders de pollo empanizados|prot|cocido|Fast foods, chicken tenders|pieza:30,pieza grande:50|tender dedos de pollo tiras de pollo fingers strips boneless",
"aros|Aros de cebolla|cer||Fast foods, onion rings, breaded and fried|pieza:15,orden:115|onion rings",
"palitos_pes|Palitos de pescado empanizados|prot|cocido|Fish, fish sticks, frozen, prepared|pieza:28|dedos de pescado",
"bbq|Salsa BBQ|otr||Sauce, barbecue|cucharada:17|barbecue barbacoa barbiquiu",
"salsa_mx|Salsa roja o verde (frasco)|otr||Sauce, salsa, ready-to-serve|cucharada:16|salsa mexicana",
"picante|Salsa picante|otr||Sauce, ready-to-serve, pepper or hot|cucharadita:5|valentina tabasco bufalo cholula hot sauce",
"soya_s|Salsa de soya|otr||Soy sauce made from soy and wheat (shoyu)|cucharada:16|soja soy",
"teriyaki|Salsa teriyaki|otr||Sauce, teriyaki, ready-to-serve|cucharada:18|",
"inglesa|Salsa inglesa|otr||Sauce, worcestershire|cucharadita:6|worcestershire",
"tomate_s|Salsa de tomate para pasta|otr||Sauce, pasta, spaghetti/marinara, ready-to-serve|½ taza:125|marinara jitomate",
"ranch|Aderezo ranch|gra||Salad dressing, ranch dressing, regular|cucharada:15|",
"cesar|Aderezo césar|gra||Salad dressing, caesar dressing, regular|cucharada:15|caesar",
"milislas|Aderezo mil islas|gra||Salad dressing, thousand island, commercial, regular|cucharada:16|",
"bluech|Aderezo blue cheese|gra||Salad dressing, blue or roquefort cheese dressing, commercial, regular|cucharada:15|queso azul",
"mayo_l|Mayonesa light|gra||Salad dressing, mayonnaise, light|cucharada:15|",
"balsam|Vinagre balsámico|otr||Vinegar, balsamic|cucharada:16|",
"crema_a|Crema ácida|lac||Cream, sour, cultured|cucharada:12|crema mexicana",
"media_c|Media crema|lac||Cream, fluid, half and half|cucharada:15|",
"queso_cr|Queso crema|lac||Cheese, cream|cucharada:15|philadelphia",
"cheddar|Queso cheddar|lac||Cheese, cheddar, sharp, sliced|rebanada:28|",
"mozza|Queso mozzarella|lac||Cheese, mozzarella, whole milk|porción:28|mozarela",
"parme|Queso parmesano rallado|lac||Cheese, parmesan, grated|cucharada:5|",
"suizo|Queso suizo|lac||Cheese, swiss|rebanada:28|",
"gouda|Queso gouda|lac||Cheese, gouda|rebanada:28|",
"manchego|Queso tipo Monterey / manchego|lac||Cheese, monterey|rebanada:28|chihuahua",
"feta|Queso feta|lac||Cheese, feta|porción:28|",
"cabra|Queso de cabra|lac||Cheese, goat, soft type|porción:28|",
"ricotta|Requesón / ricotta|lac||Cheese, ricotta, whole milk|½ taza:124|",
"leche_sd|Leche semidescremada|lac||Milk, reduced fat, fluid, 2% milkfat, with added vitamin A and vitamin D|vaso:244|light",
"leche_ch|Leche con chocolate|lac||Milk, chocolate, fluid, commercial, whole, with added vitamin A and vitamin D|vaso:250|choco milk",
"leche_ev|Leche evaporada|lac||Milk, canned, evaporated, with added vitamin A|cucharada:16|",
"lechera|Leche condensada|lac||Milk, canned, condensed, sweetened|cucharada:19|lechera",
"yogur_f|Yogur con fruta|lac||Yogurt, fruit, low fat, 10 grams protein per 8 ounce|vaso:150|yoghurt",
"griego_v|Yogur griego vainilla sin grasa|lac||Yogurt, Greek, vanilla, nonfat|vaso:150|yoghurt",
"jamon|Jamón de cerdo|prot||Ham, sliced, regular (approximately 11% fat)|rebanada:28|",
"jamon_pv|Pechuga de pavo en rebanadas|prot||Turkey breast, sliced, prepackaged|rebanada:28|jamon de pavo",
"tocino|Tocino|prot|cocido|Pork, cured, bacon, pre-sliced, cooked, pan-fried|rebanada:8|bacon",
"salch|Salchicha|prot||Frankfurter, meat|pieza:45|hot dog",
"salch_pv|Salchicha de pavo|prot||Frankfurter, turkey|pieza:45|",
"chorizo|Chorizo|prot|crudo|Sausage, pork, chorizo, link or ground, raw|pieza:60|",
"salami|Salami|prot||Salami, dry or hard, pork, beef|rebanada:10|",
"peppe|Pepperoni|prot||Pepperoni, beef and pork, sliced|rebanada:2|",
"higado|Hígado de res|prot|cocido|Beef, variety meats and by-products, liver, cooked, pan-fried|bistec:100|",
"higado_p|Hígado de pollo|prot|cocido|Chicken, liver, all classes, cooked, simmered|pieza:44|higaditos",
"lengua|Lengua de res|prot|cocido|Beef, variety meats and by-products, tongue, cooked, simmered|porción:100|",
"pancita|Pancita / callo|prot|cocido|Beef, variety meats and by-products, tripe, cooked, simmered|porción:100|menudo",
"molleja|Mollejas de pollo|prot|cocido|Chicken, gizzard, all classes, cooked, simmered|porción:100|",
"alita|Alita de pollo asada (con piel)|prot|cocido|Chicken, broilers or fryers, wing, meat and skin, cooked, roasted|pieza:34|alitas",
"pierna_p|Pierna de pollo asada (con piel)|prot|cocido|Chicken, broilers or fryers, drumstick, meat and skin, cooked, roasted|pieza:70|",
"costilla|Costilla de cerdo|prot|cocido|Pork, fresh, spareribs, separable lean and fat, cooked, braised|porción:120|costillitas ribs",
"cerdo_m|Carne molida de cerdo|prot|cocido|Pork, fresh, ground, cooked|taza:120|puerco",
"cordero|Cordero molido|prot|cocido|Lamb, ground, cooked, broiled|porción:120|borrego",
"cabrito|Cabrito|prot|cocido|Game meat, goat, cooked, roasted|porción:120|chivo",
"conejo|Conejo|prot|cocido|Game meat, rabbit, domesticated, composite of cuts, cooked, roasted|porción:120|",
"pulpo|Pulpo|prot|cocido|Mollusks, octopus, common, cooked, moist heat|taza:130|",
"calamar|Calamar frito|prot|cocido|Mollusks, squid, mixed species, cooked, fried|porción:100|calamares",
"cangrejo|Cangrejo / jaiba|prot|cocido|Crustaceans, crab, blue, cooked, moist heat|taza:118|",
"mejillon|Mejillones|prot|cocido|Mollusks, mussel, blue, cooked, moist heat|porción:100|",
"ostion|Ostiones|prot|cocido|Mollusks, oyster, Pacific, cooked, moist heat|pieza:25|ostras",
"trucha|Trucha|prot|cocido|Fish, trout, rainbow, wild, cooked, dry heat|filete:140|",
"huachi|Huachinango|prot|cocido|Fish, snapper, mixed species, cooked, dry heat|filete:170|pargo",
"atun_f|Atún fresco|prot|cocido|Fish, tuna, yellowfin, fresh, cooked, dry heat|filete:150|",
"atun_ac|Atún en aceite (escurrido)|prot||Fish, tuna, light, canned in oil, drained solids|lata (escurrida):100|",
"sardina|Sardinas en aceite|prot||Fish, sardine, Atlantic, canned in oil, drained solids with bone|lata:92|",
"huevo_f|Huevo frito o estrellado|prot||Egg, whole, cooked, fried|pieza:46|",
"huevo_r|Huevo revuelto|prot||Egg, whole, cooked, scrambled|pieza:61|",
"huevo_d|Huevo duro|prot||Egg, whole, cooked, hard-boiled|pieza:50|cocido hervido",
"yema|Yema de huevo|gra||Egg, yolk, raw, fresh|pieza:17|",
"tempeh|Tempeh|prot||Tempeh|porción:85|",
"carne_seca|Carne seca (jerky)|prot||Snacks, beef jerky, chopped and formed|porción:28|cecina machaca",
"chicharron|Chicharrón|gra||Snacks, pork skins, plain|porción:28|",
"cuscus|Cuscús|cer|cocido|Couscous, cooked|taza:157|couscous",
"fideo_h|Fideos de huevo|cer|cocido|Noodles, egg, enriched, cooked|taza:160|tallarines sopa de pasta",
"soba|Fideos soba|cer|cocido|Noodles, japanese, soba, cooked|taza:114|",
"pasta_int|Pasta integral|cer|cocido|Pasta, whole-wheat, cooked (Includes foods for USDA's Food Distribution Program)|taza:117|espagueti",
"bagel|Bagel|cer||Bagels, plain, enriched, with calcium propionate (includes onion, poppy, sesame)|pieza:105|",
"cuernito|Cuernito / croissant|cer||Croissants, butter|pieza:57|",
"muffin_i|English muffin|cer||Muffins, English, plain, enriched, with ca prop (includes sourdough)|pieza:57|",
"pan_hb|Pan para hamburguesa o hot dog|cer||Rolls, hamburger or hotdog, plain|pieza:44|bimbollo medias noches",
"pita|Pan pita|cer||Bread, pita, white, enriched|pieza:60|arabe",
"saladas|Galletas saladas|cer||Crackers, saltines (includes oyster, soda, soup)|pieza:3|saladitas",
"marias|Galletas Marías|cer||Cookies, Marie biscuit|pieza:6|",
"animalit|Galletas de animalitos|cer||Cookies, animal crackers (includes arrowroot, tea biscuits)|puño:28|",
"gal_avena|Galleta de avena con pasas|cer||Cookies, oatmeal, with raisins|pieza:15|",
"arroz_inf|Galleta de arroz inflado|cer||Snacks, rice cakes, brown rice, plain, unsalted|pieza:9|rice cake tortita",
"palomitas|Palomitas naturales (sin aceite)|cer||Snacks, popcorn, air-popped|taza:8|",
"palomit_a|Palomitas con aceite|cer||Snacks, popcorn, oil-popped, white popcorn, salt added|taza:11|palomitas de cine",
"pretzel|Pretzels|cer||Snacks, pretzels, hard, plain, salted|porción:28|",
"totopos|Totopos|cer||Snacks, tortilla chips, plain, white corn, salted|porción:28|nachos tortilla chips tostitos doritos",
"papas_b|Papas de bolsa|cer||Snacks, potato chips, plain, salted|porción:28|sabritas chips papitas",
"yuca|Yuca (cruda)|cer|crudo|Cassava, raw|taza:206|",
"macho_v|Plátano macho frito|cer|cocido|Plantains, yellow, fried, Latino restaurant|taza:169|platano frito",
"macho_h|Plátano macho al horno|cer|cocido|Plantains, yellow, baked|taza:139|",
"chicharo|Chícharos|leg|cocido|Peas, green, cooked, boiled, drained, without salt|½ taza:80|guisantes",
"edamame|Edamames|leg|cocido|Edamame, frozen, prepared|½ taza:78|soya verde",
"frij_ref|Frijoles refritos (lata)|leg|cocido|Refried beans, canned, traditional style|½ taza:119|",
"alubia|Alubias|leg|cocido|Beans, white, mature seeds, cooked, boiled, without salt|½ taza:90|frijol blanco",
"frij_rojo|Frijol rojo|leg|cocido|Beans, kidney, red, mature seeds, cooked, boiled, without salt|½ taza:89|",
"haba|Habas|leg|cocido|Broadbeans (fava beans), mature seeds, cooked, boiled, without salt|½ taza:85|",
"nuez_ind|Nuez de la India|gra||Nuts, cashew nuts, raw|puño:28|cashew",
"pistache|Pistaches|gra||Nuts, pistachio nuts, raw|puño:28|pistachos",
"pecana|Nuez pecana|gra||Nuts, pecans|puño:28|",
"macadam|Macadamia|gra||Nuts, macadamia nuts, raw|puño:28|",
"avellana|Avellanas|gra||Nuts, hazelnuts or filberts|puño:28|",
"coco|Coco fresco|gra||Nuts, coconut meat, raw|pedazo:45|",
"girasol|Semillas de girasol|gra||Seeds, sunflower seed kernels, dried|cucharada:9|",
"pepita|Pepitas de calabaza|gra||Seeds, pumpkin and squash seed kernels, dried|cucharada:9|semillas de calabaza",
"ajonjoli|Ajonjolí|gra||Seeds, sesame seeds, whole, dried|cucharada:9|sesamo",
"aceituna|Aceitunas verdes|gra||Olives, pickled, canned or bottled, green|pieza:4|olivas",
"aceite_co|Aceite de coco|gra||Oil, coconut|cucharada:14|",
"aceite_ag|Aceite de aguacate|gra||Oil, avocado|cucharada:14|",
"manteca|Manteca de cerdo|gra||Lard|cucharada:13|",
"margarina|Margarina|gra||Margarine, regular, 80% fat, composite, tub, with salt|cucharada:14|",
"pera|Pera|fru||Pears, raw|pieza:178|",
"durazno|Durazno|fru||Peaches, yellow, raw|pieza:150|melocoton",
"ciruela|Ciruela|fru||Plums, raw|pieza:66|",
"ciruela_p|Ciruela pasa|fru||Plums, dried (prunes), uncooked|pieza:9|",
"kiwi|Kiwi|fru||Kiwifruit, green, raw|pieza:69|",
"melon|Melón|fru||Melons, cantaloupe, raw|taza:160|",
"toronja|Toronja|fru||Grapefruit, raw, pink and red, all areas|½ pieza:123|pomelo",
"mandarina|Mandarina|fru||Tangerines, (mandarin oranges), raw|pieza:88|",
"cereza|Cerezas|fru||Cherries, sweet, raw|taza:138|",
"frambuesa|Frambuesas|fru||Raspberries, raw|taza:123|",
"zarzamora|Zarzamoras|fru||Blackberries, raw|taza:144|moras",
"higo|Higo|fru||Figs, raw|pieza:50|",
"granada|Granada|fru||Pomegranates, raw|½ taza:87|",
"maracuya|Maracuyá|fru||Passion-fruit, (granadilla), purple, raw|pieza:18|",
"guanabana|Guanábana|fru||Soursop, raw|taza:225|",
"mamey|Mamey|fru||Sapote, mamey, raw|taza:175|",
"zapote|Chicozapote|fru||Sapodilla, raw|pieza:170|",
"tamarindo|Tamarindo|fru||Tamarinds, raw|pieza:2|",
"chabacano|Chabacano|fru||Apricots, raw|pieza:35|albaricoque",
"arand_s|Arándano deshidratado con azúcar|fru||Cranberries, dried, sweetened (Includes foods for USDA's Food Distribution Program)|cucharada:8|",
"coliflor|Coliflor|ver|cocido|Cauliflower, cooked, boiled, drained, without salt|taza:124|",
"col|Col / repollo|ver||Cabbage, raw|taza:89|",
"acelga|Acelgas|ver|cocido|Chard, swiss, cooked, boiled, drained, without salt|taza:175|",
"esparrago|Espárragos|ver|cocido|Asparagus, cooked, boiled, drained|pieza:15|",
"berenjena|Berenjena|ver|cocido|Eggplant, cooked, boiled, drained, without salt|taza:99|",
"betabel|Betabel|ver|cocido|Beets, cooked, boiled, drained|½ taza:85|remolacha",
"rabano|Rábanos|ver||Radishes, raw|pieza:5|",
"pimiento|Pimiento rojo|ver||Peppers, sweet, red, raw|pieza:119|pimenton morron",
"pimiento_v|Pimiento verde|ver||Peppers, sweet, green, raw|pieza:119|morron",
"jalapeno|Chile jalapeño|ver||Peppers, jalapeno, raw|pieza:14|",
"tomatillo|Tomate verde|ver||Tomatillos, raw|pieza:34|tomatillo",
"ajo|Ajo|ver||Garlic, raw|diente:3|",
"chayote|Chayote|ver|cocido|Chayote, fruit, cooked, boiled, drained, without salt|taza:160|",
"jicama|Jícama|ver||Yambean (jicama), raw|taza:120|",
"col_bru|Coles de Bruselas|ver|cocido|Brussels sprouts, cooked, boiled, drained, without salt|taza:156|",
"alcachofa|Alcachofa|ver|cocido|Artichokes, (globe or french), cooked, boiled, drained, without salt|pieza:120|",
"elote_l|Elote en lata|cer||Corn, sweet, yellow, canned, whole kernel, drained solids|½ taza:82|maiz",
"germinado|Germinado de alfalfa|ver||Alfalfa seeds, sprouted, raw|taza:33|",
"pepinillo|Pepinillos|ver||Pickles, cucumber, dill or kosher dill|pieza:65|",
"pozolero|Maíz pozolero|cer|cocido|Hominy, canned, white|taza:165|",
"jugo_mz|Jugo de manzana|otr||Apple juice, canned or bottled, unsweetened, without added ascorbic acid|vaso:248|",
"jugo_uv|Jugo de uva|otr||Grape juice, canned or bottled, unsweetened, without added ascorbic acid|vaso:253|",
"energ|Bebida energética|otr||Beverages, Energy drink, RED BULL|lata 250 ml:258|red bull monster",
"cerveza|Cerveza|otr||Alcoholic beverage, beer, regular, all|lata:355|chela",
"cerveza_l|Cerveza light|otr||Alcoholic beverage, beer, light|lata:355|",
"vino|Vino tinto|otr||Alcoholic beverage, wine, table, red|copa:147|",
"tequila|Tequila, vodka, ron o whisky|otr||Alcoholic beverage, distilled, all (gin, rum, vodka, whiskey) 80 proof|caballito:42|mezcal ginebra shot",
"cocoa|Cacao en polvo sin azúcar|otr||Cocoa, dry powder, unsweetened|cucharada:5|",
"choco_l|Chocolate con leche|otr||Candies, milk chocolate|barra:44|carlos v hersheys",
"bombon|Bombones|otr||Candies, marshmallows|pieza:7|malvaviscos",
"cajeta|Caramelos suaves|otr||Candies, caramels|pieza:10|",
"mermelada|Mermelada|otr||Jams and preserves|cucharada:20|",
"maple|Miel de maple|otr||Syrups, maple|cucharada:20|jarabe hot cakes",
"choco_j|Jarabe de chocolate|otr||Syrups, chocolate, fudge-type|cucharada:19|",
"helado|Helado de vainilla|otr||Ice creams, vanilla|bola:66|nieve",
"helado_c|Helado de chocolate|otr||Ice creams, chocolate|bola:66|nieve",
"yogur_h|Yogur helado|otr||Frozen yogurts, vanilla, soft-serve|½ taza:72|",
"gelatina|Gelatina de agua|otr||Gelatin desserts, dry mix, prepared with water|½ taza:135|",
"pudin|Pudín de chocolate|otr||Puddings, chocolate, ready-to-eat|vaso:108|natilla",
"arroz_lec|Arroz con leche|otr||Puddings, rice, ready-to-eat|vaso:113|",
"barra_gr|Barra de granola|cer||Snacks, granola bars, hard, plain|pieza:21|nature valley",
"cereal_az|Cereal azucarado de maíz|cer||Cereals ready-to-eat, MALT-O-MEAL, Frosted Flakes|taza:40|zucaritas",
"cereal_av|Cereal de avena (aros)|cer||Cereals ready-to-eat, GENERAL MILLS, CHEERIOS|taza:28|cheerios",
"salvado|Salvado de avena|cer|crudo|Oat bran, raw|cucharada:6|",
"germen|Germen de trigo|cer||Wheat germ, crude|cucharada:7|",
"azucar_m|Azúcar mascabado|otr||Sugars, brown|cucharadita:4|morena",
"caldo_fid|Sopa de pollo con fideos (lata)|pla||Soup, chicken noodle, canned, prepared with equal volume water|taza:241|",
"champ_c|Champiñones cocidos|ver|cocido|Mushrooms, white, cooked, boiled, drained, without salt|taza:156|hongos setas",
]
# alimentos que ya estaban: solo fibra y sodio, para las etiquetas (id | descripción USDA)
X = ["frijol_n|Beans, black, mature seeds, cooked, boiled, without salt", "frijol_p|Beans, pinto, mature seeds, cooked, boiled, without salt", "lenteja|Lentils, mature seeds, cooked, boiled, without salt",
"garbanzo|Chickpeas (garbanzo beans, bengal gram), mature seeds, cooked, boiled, without salt", "almendra|Nuts, almonds", "chia|Seeds, chia seeds, dried", "aguacate|Avocados, raw, all commercial varieties",
"linaza|Seeds, flaxseed", "nuez|Nuts, walnuts, english", "cacahuate|Peanuts, all types, raw", "choco|Chocolate, dark, 70-85% cacao solids", "cottage|Cheese, cottage, creamed, large or small curd", "pasas|Raisins, dark, seedless (Includes foods for USDA's Food Distribution Program)"]
d = sys.argv[1]
food = {r['description']: r['fdc_id'] for r in csv.DictReader(open(os.path.join(d, 'food.csv')))}
want, rows, miss = {}, [], []
for l in L:
    i, n, c, st, desc, u, al = l.split('|')
    if desc not in food: miss.append(desc); continue
    rows.append((i, n, c, st, food[desc], u, al)); want[food[desc]] = {}
ex = []
for l in X:
    i, desc = l.split('|')
    if desc not in food: miss.append(desc); continue
    ex.append((i, food[desc])); want[food[desc]] = {}
if miss:
    for m in miss:
        w = m.lower().replace(',', '').split()
        print('FALTA', m, '->', sorted([k for k in food if all(x[:5] in k.lower() for x in w[:3])], key=len)[:6])
    sys.exit(1)
N = {'1008': 'k', '1003': 'p', '1005': 'c', '1004': 'f', '1093': 'na', '1079': 'fi'}
for r in csv.DictReader(open(os.path.join(d, 'food_nutrient.csv'))):
    if r['fdc_id'] in want and r['nutrient_id'] in N: want[r['fdc_id']][N[r['nutrient_id']]] = float(r['amount'])
def num(v): v = round(v, 1); return int(v) if v == int(v) else v
out, xs = [], {}
for i, n, c, st, fid, u, al in rows:
    v = want[fid]
    for k in 'kpcf': assert k in v, (i, k, v)
    units = {a.split(':')[0]: int(a.split(':')[1]) for a in u.split(',') if a}
    out.append([i, n, round(v['k']), num(v['p']), num(v['c']), num(v['f']), c, st, units])
    xs[i] = [num(v['fi']) if 'fi' in v else None, round(v['na']) if 'na' in v else None, int(fid), al]
for i, fid in ex: v = want[fid]; xs[i] = [num(v['fi']) if 'fi' in v else None, round(v['na']) if 'na' in v else None, int(fid), '']
js = lambda o: json.dumps(o, ensure_ascii=False, separators=(',', ':'))
p = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'assets', 'www', 'alimentos.js')
with open(p, 'w') as f:
    f.write("'use strict';\n/* 49.0 · Más alimentos. GENERADO con tools/usda.py: no editar a mano.\n *  Macros por 100 g: USDA FoodData Central, SR Legacy (dominio público). Medidas caseras aproximadas. */\n")
    f.write('const NF_MORE = [\n' + ',\n'.join('  ' + js(o) for o in out) + '\n];\n')
    f.write('/* id: [fibra g, sodio mg, FDC ID, sinónimos] · por 100 g */\nconst NF_X = {\n' + ',\n'.join('  ' + js(k) + ':' + js(v) for k, v in xs.items()) + '\n};\n')
    f.write("NF_MORE.forEach(f => { if (!NF_BY[f[0]]) { NF.push(f); NF_BY[f[0]] = f; } });\n")
print(len(out), 'alimentos')
