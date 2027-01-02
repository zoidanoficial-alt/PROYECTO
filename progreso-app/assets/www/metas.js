'use strict';
/* =====================================================================
 *  70.0 · METAS: COMER COMO UN CAMPEÓN, HECHO PARA TU CUERPO
 *  Pedido del dueño y PDF "Dietas de campeones y Hany Rambod" (31 dic 2026).
 *  1. Los 11 personajes del PDF, en hipertrofia y déficit, con la cifra como la publicaron y su etiqueta de origen.
 *  2. Tres formas de usarlos: "Su estilo, mi medida" (tus calorías, su forma de repartir), "A escala de mi peso" y "Tal cual él".
 *  3. "Hoy voy a comer ___ kcal": reparte proteína, carbohidratos, grasa, fibra, sodio, azúcar y grasa saturada SOLO para hoy.
 *  Las reglas del reparto son las del PDF y sus tablas salen iguales (tests/unit/metas.test.mjs).
 *  Seguridad: nunca menos que el gasto en reposo; el déficit no se ofrece a menores ni con peso bajo; no se ofrecen las 500 kcal de
 *  Holland en Cherry ni las 1,698 de Breon. El sodio es una referencia de salud pública: la app no calcula cortes de sal ni de agua.
 *  Se guarda en DB.days[fecha].mt (un día), DB.nutri.mtR (varios días) y DB.nutri.sty (estilo fijo).
 * ===================================================================== */
const MT_SRC = { el: ['Lo dijo él', 'ok'], pr: ['Sumado por la prensa', 'mid'], si: ['Estimación de un sitio', 'low'], ej: ['Ejemplo, no su dieta', 'low'], no: ['Sin cifra confiable', 'low'] };
/* v = hipertrofia, d = déficit. Cada cifra: [cuándo, kcal, P, C, G, su peso, origen, nota, aviso del peso]. null = no lo publicó.
   sv / sd = estilo: { f: parte de la grasa en lo que no es proteína } | { c: carbohidratos por kilo } | 'carb' | 'gra' | null */
const MT_CH = [
  { id: 'cbum', n: 'Chris Bumstead', c: 'CBum', i: 'CB', rol: '6 veces campeón de Classic Physique', g: 'fis', ck: 1,
    v: [['2023', 3559, 240, 369, 121, 115, 'el'], ['2022', 5203, 290, 666, 156, 115, 'pr', '', 'Uso su peso de 2023.'], ['2024', 3807, 280, 280, 130, 115, 'el', 'Sus macros suman unas 3,400 kcal, no 3,807.', 'Uso su peso de 2023.'], ['2019', 4670, 327, 575, 154, 115, 'pr', '', 'Uso su peso de 2023.']],
    d: [['2023, a 6.5 semanas', 2730, 331, 257, 31, 113, 'el', '', 'Uso su peso de 2022.'], ['2022, a 2.5 semanas', 2177, 284, 199, 18, 113, 'pr'], ['2023, a 1 semana', 2700, 351, 200, 42, 113, 'el', '', 'Uso su peso de 2022.']],
    t: ['Desde 2022 bajó mucho su volumen: quería crecer sin engordar.', 'En 2023 recortó unas 830 kcal, con un equipo completo cuidándolo. Aun así sentía hambre y náusea. Tú no pases de 500.', 'En definición pasó de cinco a seis comidas, con 180 a 200 g de carne o pescado en cada una.'] },
  { id: 'arnold', n: 'Arnold Schwarzenegger', c: 'Arnold', i: 'AS', rol: '7 veces Mr. Olympia', g: 'fis', sv: 'gra', sd: 'gra', sn: 'El reparto es el de su época: más grasa y menos carbohidratos. Él nunca lo publicó.',
    v: [['Años 70', 3825, 250, null, null, 113, 'pr', 'Otras notas dicen de 2,700 a 5,000. Él cuenta que nunca contó calorías.']], d: [['Años 70', null, 250, null, null, 113, 'pr', 'Solo se sabe que bajaba los carbohidratos.']],
    t: ['Agregaba o quitaba un alimento, como el pan, y veía qué pasaba.', 'No hacía volumen y definición como hoy: fuera de temporada pesaba menos.', 'Lo firme es la proteína: un gramo por libra de peso.'] },
  { id: 'coleman', n: 'Ronnie Coleman', c: 'Coleman', i: 'RC', rol: '8 veces Mr. Olympia', g: 'fis', sd: { c: 125 / 135 },
    v: [['En volumen', 5562, 546, 474, 150, 136, 'si', 'Otros sitios dicen 5,332 y 6,000.']], d: [['En definición', null, 600, 125, null, 135, 'el', 'No dijo calorías ni grasa. Contó que se quedaba sin fuerza para cargar sus pesas.']],
    t: ['600 g de proteína eran de más: un análisis calcula que con 300 a 450 bastaba para sus 136 kg.', 'En definición medía todo y hacía dos horas de cardio.'] },
  { id: 'hester', n: 'Danny Hester', c: 'Hester', i: 'DH', rol: 'Primer campeón de Classic Physique, 2016', g: 'fis', sv: { c: 140 / 80 }, sd: { c: 140 / 80 },
    v: [['Todo el año', null, 300, 140, null, 80, 'el', 'No cuenta calorías ni separa fases.']], d: [['Todo el año', null, 300, 140, null, 80, 'el', 'Primero dijo la mínima grasa posible y años después, mucha grasa.']],
    t: ['Se mantiene en forma todo el año, entre 79 y 84 kg.', 'Come cada dos horas y media, cuando tiene hambre.'] },
  { id: 'breon', n: 'Breon Ansley', c: 'Breon', i: 'BA', rol: 'Campeón de Classic Physique 2017 y 2018', g: 'fis',
    v: [['2020', 7100, 312, 607, 380, 95, 'el', 'No dijo el total: sus gramos suman unas 7,100.', 'Uso su peso de 2024.']], d: [['2020', 2850, null, null, null, 95, 'el', 'Dijo entre 2,700 y 3,000. En 2021 bajó a 1,698 a nueve semanas del Olympia: esa no la copio.', 'Uso su peso de 2024.']], sd: 'gra', sn: 'En definición no publicó cómo repartía. Uso su costumbre de comer más grasa.',
    t: ['Su volumen parece imposible, pero lo dijo en dos videos: cinco comidas con crema de almendra y aceite.', 'En 2024 comía carbohidratos solo en el desayuno.'] },
  { id: 'dino', n: 'Ramon Dino', c: 'Dino', i: 'RD', rol: 'Campeón de Classic Physique 2025', g: 'fis',
    v: [['2025', 4850, 453, 586, 74, 124, 'el']], d: [['2025, al empezar', 4460, 437, 427, 99, 124, 'el', 'Apenas iniciaba, a 20 semanas. Sus calorías finales no se publicaron.']],
    t: ['Es el dato más completo de todos.', 'Su primer recorte fue chico: 390 kcal. Quitó 159 g de carbohidratos y subió un poco la grasa.'] },
  { id: 'darwen', n: 'Niall Darwen', c: 'Darwen', i: 'ND', rol: 'Campeón de Classic Physique 2026', g: 'fis', sv: 'carb',
    v: [['En volumen', null, null, 1000, null, 100, 'el', 'Solo dijo los carbohidratos, y que le costó mucho comerlos.']], d: [['Hacia 2022', 2476, 316, 185, 43, 100, 'el', '', 'Uso el punto medio de su rango de peso.']],
    t: ['Su consejo: simplificar y repetir lo que digieres bien.'] },
  { id: 'cutler', n: 'Jay Cutler', c: 'Cutler', i: 'JC', rol: '4 veces Mr. Olympia', g: 'fis', sd: 'carb',
    v: [['En volumen', 5100, 490, 650, 70, 136, 'pr', 'Él habla de 1,000 g de carbohidratos y 400 de proteína.']], d: [['Día bajo', null, 425, 288, null, 136, 'pr', 'De su libro, resumido. Los carbohidratos iban de 250 a 325.'], ['Día medio', null, 363, 425, null, 136, 'pr'], ['Día alto, cada cuarto día', null, 275, 725, null, 136, 'pr']],
    t: ['Definía por ciclos: días bajos, medios y uno alto. No contaba la grasa.', 'Ya retirado come unas 3,500 kcal.'] },
  { id: 'pitt', n: 'Brad Pitt', c: 'Pitt', i: 'BP', rol: 'Troya y El club de la pelea', g: 'act', sv: 'gra', sd: 'gra', cd: 'pitt', sn: 'Su entrenador de Troya la describió alta en proteína y baja en carbohidratos, sin cifras.',
    v: [['Troya', null, null, null, null, null, 'no', 'Un sitio estima de 2,800 a 3,200 kcal sin decir de dónde.']], d: [['El club de la pelea', null, null, null, null, 70, 'no', 'Circula "menos de 2,000", pero su propio menú suma alrededor de 3,000.']],
    t: ['Pitt habló de cuatro comidas al día con proteína.'] },
  { id: 'efron', n: 'Zac Efron', c: 'Efron', i: 'ZE', rol: 'The Iron Claw y Baywatch', g: 'act', sv: { f: 900 / 2800 }, sd: { c0: 50 }, pk: 2.2, cd: 'efron',
    v: [['The Iron Claw', 4000, 300, null, 100, null, 'ej', 'Es un ejemplo de Men\'s Health. Él nunca contó qué comió.']], d: [['Baywatch', 2400, 261, null, null, null, 'si', 'De una página que no explica el origen. Decía que casi no comía carbohidratos.']],
    t: ['Su entrenador de Baywatch no quiso dar calorías ni gramos.', 'Efron ha dicho que esa etapa le hizo daño. Tómalo como idea de reparto, no como meta.'] },
  { id: 'holland', n: 'Tom Holland', c: 'Holland', i: 'TH', rol: 'Spider-Man', g: 'act', sv: 'fie', sd: 'fie', cd: 'holland', sn: 'No publicó cifras: uso tu reparto normal y te dejo sus comidas.',
    v: [['Spider-Man', null, null, null, null, null, 'no', 'Avena con frutos rojos y nueces, licuado, bacalao o pollo y papas.']], d: [],
    t: ['Se salta la comida si no está subiendo de peso.', 'La meta para su primer Spider-Man fue subir 7 kg en 6 semanas.'] }
];
const mtCh = id => MT_CH.find(x => x.id === id);
const MT_ST = {
  fie: { n: 'FIERRO', d: 'Tu reparto de siempre' }, carb: { n: 'Más carbohidratos', d: 'Grasa en el mínimo. Para entrenar fuerte y con volumen.' },
  bal: { n: 'Balanceado', d: 'La grasa da entre 25 y 30 % de las calorías. Le queda a la mayoría.' }, gra: { n: 'Más grasa', d: 'Menos carbohidratos. Para quien se llena mejor así o entrena poco.' }
};

/* ---------- Cuentas (funciones puras) ---------- */
const mtClamp = (x, a, b) => Math.max(a, Math.min(b, x));
/** Proteína por kilo al estilo de alguien, dentro de lo que marca la evidencia para gente sin fármacos. */
function mtProt(goal, kg, ref, pk) { if (goal === 'definicion') return 2.2 * kg; const r = pk || (ref && ref.p && ref.kg ? ref.p / ref.kg : 1.8); return mtClamp(r, 1.6, 2.2) * kg; }
/**
 * Reparte kcal en P, C y G. sty: 'carb' | 'bal' | 'gra' | { f } | { c } | { c0 }.
 * La grasa nunca baja de 0.6 g por kilo ni pasa de 1.5; lo que sobra se va a carbohidratos.
 */
function mtSplit(kcal, kg, p, sty) {
  const lo = 0.6 * kg, hi = 1.5 * kg; let P = p, rest = kcal - P * 4;
  if (rest < lo * 9) { P = Math.max(1.2 * kg, (kcal - lo * 9) / 4); rest = Math.max(0, kcal - P * 4); }   // muy pocas calorías: cede un poco la proteína
  let F;
  if (sty === 'carb') F = lo; else if (sty === 'gra') F = Math.min(hi, kcal * 0.45 / 9); else if (sty === 'bal' || !sty) F = kcal * 0.275 / 9;
  else if (sty.f != null) F = rest * sty.f / 9; else F = (rest - (sty.c0 != null ? sty.c0 : sty.c * kg) * 4) / 9;
  F = mtClamp(F, Math.min(lo, rest / 9), Math.max(hi, 0)); return { kcal: Math.round(kcal), p: Math.round(P), c: Math.max(0, Math.round((rest - F * 9) / 4)), f: Math.round(F) };
}
/** Estilo de una persona en una fase: lo que publicó o, si no alcanzó, el de su época o su descripción. */
function mtStyle(ch, goal, i) {
  const k = goal === 'definicion' ? 'd' : 'v', s = ch['s' + k], r = (ch[k] || [])[i || 0]; if (s) return s;
  return r && r[3] != null && r[4] != null ? { f: r[4] * 9 / (r[3] * 4 + r[4] * 9) } : 'bal';
}
const mtRow = r => r && { y: r[0], kcal: r[1], p: r[2], c: r[3], f: r[4], kg: r[5], src: r[6], note: r[7], kn: r[8] };
/** Lo demás del día, según las calorías. Fibra: 14 g por 1,000 kcal (IOM). Azúcar añadida y grasa saturada: menos de 10 % (OMS). Sodio: de 1,500 a 2,300 mg (NASEM 2019). */
const mtMicro = kcal => ({ fib: Math.round(mtClamp(kcal * 14 / 1000, 20, 45)), na: Math.round(mtClamp(kcal, 1500, 2300) / 50) * 50, az: Math.round(kcal * 0.1 / 4), sat: Math.round(kcal * 0.1 / 9) });

/* ---------- Tus datos ---------- */
/** Tus calorías para una meta, con el motor de siempre. */
function mtMine(goal, o) { o = o || {}; return nnAs(o.w, () => nCalc(Object.assign(nInputs(), { mode: goal, af: o.af || nnAf(), adj: nState().mode === goal ? nState().adj || 0 : 0 }))); }
const mtFloor = () => { const p = DB.profile; return Math.round(Math.max(nBmr(fem() ? 'f' : 'm', currentWeight(), Number(p.height) || 170, Number(p.age) || 30), fem() ? 1200 : 1500)); };
/** how: 'est' su estilo con tus calorías · 'esc' a escala de tu peso · 'lit' tal cual. → { kcal, p, c, f, ok, why, warn[] } */
function mtPlan(ch, goal, how, i) {
  const r = mtRow((ch[goal === 'definicion' ? 'd' : 'v'] || [])[i || 0]), kg = currentWeight(), me = mtMine(goal), warn = [], sty = mtStyle(ch, goal, i), no = goal === 'definicion' ? nnNoCut() : null;
  if (no) return { ok: false, why: no, me };
  if (how === 'est') { const x = sty === 'fie' ? { kcal: me.kcal, p: me.protein, c: me.carbs, f: me.fat } : mtSplit(me.kcal, kg, mtProt(goal, kg, r, ch.pk), sty); return Object.assign(x, { ok: true, me, warn }); }
  if (!r || r.kcal == null) return { ok: false, me, why: `${ch.c} no publicó sus calorías ${goal === 'definicion' ? 'en definición' : 'en volumen'}. Usa su estilo con tu medida.` };
  if (how === 'esc' && !r.kg) return { ok: false, me, why: `No se sabe cuánto pesaba, así que no puedo hacer la escala. Usa su estilo con tu medida.` };
  const k = how === 'esc' ? kg / r.kg : 1, bw = how === 'esc' || !r.kg ? kg : r.kg, kcal = r.kcal * k; let p = r.p != null ? r.p * k : null, c = r.c != null ? r.c * k : null, f = r.f != null ? r.f * k : null, fill = false;
  if (p == null || c == null || f == null) { fill = true; const x = mtSplit(kcal, bw, p != null ? p : mtProt(goal, bw, null, ch.pk), sty === 'fie' ? 'bal' : sty); p = x.p; c = x.c; f = x.f; }
  if (kcal < mtFloor()) return { ok: false, me, why: `Son ${nKcal(kcal)} kcal, menos de lo que tu cuerpo gasta en reposo (${nKcal(mtFloor())}). Esa no la copio.` };
  if (!pzAdult()) return { ok: false, me, why: 'A tu edad no conviene copiar la dieta de un profesional. Usa su estilo con tu medida.' };
  const d = kcal - me.tdee; if (fill) warn.push(`${ch.c} no dio todos sus gramos: completé los que faltan.`);
  if (d > me.tdee * 0.2) warn.push(`Son ${nKcal(d)} kcal más de las que gastas. Un día no pasa nada; repetido, la mayor parte se guarda como grasa.`);
  if (goal === 'definicion' && d > -50) warn.push('Con tu peso, eso no es un déficit.'); else if (goal === 'definicion' && d < -750) warn.push(`Son ${nKcal(-d)} kcal menos de las que gastas. Lo sensato es no pasar de 500.`);
  if (p > 3 * kg) warn.push(`Trae ${Math.round(p)} g de proteína. A tu cuerpo le bastan unos ${Math.round(2.2 * kg)}; si tienes algún problema de riñón, no lo hagas.`);
  if (f < 0.5 * kg) warn.push('Trae muy poca grasa. Solo por un día.');
  return { kcal: Math.round(kcal), p: Math.round(p), c: Math.round(c), f: Math.round(f), ok: true, me, warn, d };
}
/** "Hoy voy a comer X": objetivo hipertrofia o déficit y un estilo. */
/** o = { p, f }: gramos que tú fijas; los carbohidratos completan tus calorías. */
function mtDay(kcal, goal, st, o) {
  o = o || {}; const no0 = goal === 'volumen' && !pzCanLose() ? pzAdult() ? 'Con tu peso de hoy no te conviene bajar.' : 'A tu edad no toca comer de menos.' : null, kg = currentWeight(), me = mtMine(goal), fl = mtFloor(), ch = mtCh(st), no = goal === 'definicion' ? nnNoCut() : null, notes = [];
  if (!(kcal > 0)) return { ok: false, me, why: '' }; if (no) return { ok: false, me, why: no };
  if (kcal < fl) return { ok: false, me, why: `Tu cuerpo gasta unas ${nKcal(fl)} kcal solo en reposo. No calculo menos que eso.`, fix: Math.ceil(fl / 10) * 10 };
  if (no0 && kcal < me.tdee - 150) return { ok: false, me, why: `${no0} Con lo que gastas, pon al menos ${nKcal(Math.ceil((me.tdee - 150) / 10) * 10)} kcal.`, fix: Math.ceil((me.tdee - 150) / 10) * 10 };
  if (kcal > 8000) return { ok: false, me, why: 'Hasta 8,000 kcal. Más que eso no lo digiere casi nadie en un día.' };
  const sty = ch ? mtStyle(ch, goal, 0) : st, p = o.p != null ? o.p : sty === 'fie' || !ch ? me.protein : mtProt(goal, kg, mtRow((ch[goal === 'definicion' ? 'd' : 'v'] || [])[0]), ch.pk), x = mtSplit(kcal, kg, p, sty === 'fie' ? { f: me.fat * 9 / Math.max(1, me.kcal - me.protein * 4) } : sty), d = kcal - me.tdee;
  if (o.f != null || o.p != null) { const f = o.f != null ? o.f : x.f; x.p = Math.round(p); x.f = Math.round(f); x.c = Math.round((kcal - x.p * 4 - x.f * 9) / 4); if (x.c < 0) return { ok: false, me, why: 'La proteína y la grasa ya suman más que tus calorías. Baja alguna o sube las calorías.' }; if (x.f < 0.5 * kg) notes.push(`Es muy poca grasa para tu peso. Procura no bajar de ${Math.round(0.6 * kg)} g.`); if (x.p > 3 * kg) notes.push(`A tu cuerpo le bastan unos ${Math.round(2.2 * kg)} g de proteína.`); }
  if (goal === 'volumen') notes.unshift(d < 50 ? `Gastas unas ${nKcal(me.tdee)}. Con ${nKcal(kcal)} hoy ${d < -50 ? 'bajas en vez de subir' : 'te mantienes'}: para crecer, come cerca de ${nKcal(me.kcal)}.` : d > me.tdee * 0.2 ? `Son ${nKcal(d)} más de las que gastas. El músculo no crece más rápido por pasar de ${nKcal(me.kcal)}; lo demás se guarda como grasa.` : `Son ${nKcal(d)} más de las que gastas: buen margen para crecer.`);
  else notes.unshift(d > -50 ? `Gastas unas ${nKcal(me.tdee)}. Con ${nKcal(kcal)} hoy no hay déficit: para bajar, come cerca de ${nKcal(me.kcal)}.` : d < -505 ? `Son ${nKcal(-d)} menos de las que gastas. Arriba de 500 empiezas a perder músculo y fuerza.` : `Son ${nKcal(-d)} menos de las que gastas: buen déficit, sin sacrificar músculo.`);
  return Object.assign(x, { ok: true, me, notes, d, mi: mtMicro(kcal) });
}

/* ---------- Lo que está puesto ---------- */
const MT = { off: 0 };
const mtBase = fn => { MT.off++; try { return fn(); } finally { MT.off--; } };
/** Lo que aplica en una fecha: primero lo de ese día, luego lo de varios días. */
const mtOn = d => MT.off ? null : mtRaw(d);
function mtRaw(d) { const x = DB.days[d] && DB.days[d].mt; if (x) return x; const r = DB.nutri && DB.nutri.mtR; return r && d >= r.from && d <= r.to ? r : null; }
const mtName = m => m.w ? (mtCh(m.w) || {}).c || '' : `${nKcal(m.k)} kcal`;
const MT_HOW = { est: 'su estilo, tu medida', esc: 'a escala de tu peso', lit: 'tal cual' };
/** Con Deshacer. dur: 1 día, 7 días o 0 = siempre (solo estilo). */
function mtUse(x, o, dur) {
  const t = todayStr(), s = nState(), B = { n: JSON.stringify(DB.nutri), p: JSON.stringify(DB.profile), w: JSON.stringify(DB.workouts), m: DB.days[t] && DB.days[t].mt };
  if (!s.mode || (dur === 0 && s.mode !== o.g)) { NN = { mode: o.g, w: nnW(), w0: nnW(), af: nnAf(), af0: nnAf() }; const T = DB.profile.tp, ph = { volumen: 'volumen', definicion: 'definicion' }[o.g]; if (T && T.on && T.goal === 'fisico' && T.phase !== ph) tpSetPhase(ph, 'Elegida en Metas'); else nStartPhase(o.g, 'Elegida por ti'); }
  DB.profile.autoMacros = true; const rec = { k: x.kcal, p: x.p, c: x.c, f: x.f, g: o.g, w: o.w || null, h: o.h || null, s: o.s || null };
  if (dur === 0 && o.own) { s.own = Object.assign({}, s.own, { [o.g]: { k: x.kcal, p: x.p, c: x.c, f: x.f, s: o.s || 'fie', mp: o.mp, mf: o.mf } }); delete s.sty; delete s.mtR; if (DB.days[t]) delete DB.days[t].mt; }
  else if (dur === 0) { if (s.own) delete s.own[o.g]; s.sty = o.w ? { w: o.w, i: o.i || 0 } : { s: o.s }; delete s.mtR; if (DB.days[t]) delete DB.days[t].mt; }
  else if (dur > 1) { s.mtR = Object.assign({ from: t, to: addDays(t, dur - 1) }, rec); if (DB.days[t]) delete DB.days[t].mt; } else day(t).mt = rec;
  saveData(); closeModal(true); nutTab = 'hoy'; showTab('food'); vibrate(30);
  snack(o.own && dur === 0 ? `Tu meta: ${nKcal(x.kcal)} kcal al día` : dur === 0 ? `Listo: siempre al estilo de ${o.w ? mtCh(o.w).c : MT_ST[o.s].n.toLowerCase()}` : `${dur > 1 ? 'Por 7 días' : 'Hoy'}: ${nKcal(x.kcal)} kcal`, 'Deshacer', () => {
    DB.nutri = JSON.parse(B.n); DB.profile = JSON.parse(B.p); DB.workouts = JSON.parse(B.w); if (B.m) day(t).mt = B.m; else if (DB.days[t]) { delete DB.days[t].mt; if (!Object.keys(DB.days[t]).length) delete DB.days[t]; } if (DB.profile.tp && DB.profile.tp.on) tpSync(); saveData(); render(currentTab);
  });
}
/** Tus calorías fijas para la meta que llevas, o null. */
const mtOwn = () => { const s = DB.nutri; return s && s.own && s.own[s.mode] || null; };
function mtClear() { const t = todayStr(), s = nState(), m = DB.days[t] && DB.days[t].mt, r = s.mtR, y = s.sty, w = mtOwn(); if (m) delete DB.days[t].mt; else if (r) delete s.mtR; else if (w) delete s.own[s.mode]; else delete s.sty; saveData(); return () => { if (m) day(t).mt = m; else if (r) s.mtR = r; else if (w) s.own[s.mode] = w; else s.sty = y; saveData(); }; }
/** Sodio y grasa saturada de lo registrado, y de qué parte de las calorías se sabe. */
function mtEat(d) {
  const ms = (DB.days[d] && DB.days[d].meals) || []; let na = 0, sat = 0, kn = 0, ks = 0, K = 0;
  ms.forEach(m => { const c = cmKcal(m), f = m.fid && NF_BY[m.fid], g = m.g; K += c; if (!f || !(g > 0)) return; const x = NF_NA[f[0]], y = NF_X[f[0]], v = x ? x[0] : y && y[1] != null ? y[1] : f[9] && f[9].na != null ? f[9].na : null; if (v != null) { na += v * g / 100; kn += c; } if (x && x[1] != null) { sat += x[1] * g / 100; ks += c; } });
  const fb = pzFibDay(d); return { na: Math.round(na), nk: K ? kn / K : 0, sat: Math.round(sat * 10) / 10, sk: K ? ks / K : 0, fib: Math.round(fb.g), fk: fb.share, n: ms.length };
}

/* ---------- Pantallas ---------- */
let MU = { g: 'volumen', back: null };
const mtFace = c => `<span class="mt-f${c.g === 'act' ? ' act' : ''}" aria-hidden="true">${c.i}</span>`;
const mtTag = s => `<i class="mt-tag ${MT_SRC[s][1]}">${MT_SRC[s][0]}</i>`;
const mtMac = (x, big) => `<div class="mt-mac${big ? ' xl' : ''}">${[['p', 'Proteína', x.p], ['c', 'Carbohidratos', x.c], ['f', 'Grasa', x.f]].map(([k, n, v]) => `<div class="${k}"><b>${v == null ? '–' : v}<i>${v == null ? '' : ' g'}</i></b><small>${n}</small></div>`).join('')}</div>`;
const mtSeg = (g, a) => `<div class="nn-two sm">${Object.entries(NN_GOAL).map(([k, G]) => `<button data-${a}="${k}" class="${g === k ? 'on' : ''}" aria-pressed="${g === k}">${ico(G.ico, 18)}<span><b>${G.n}</b></span></button>`).join('')}</div>`;
/** Tus datos, editables ahí mismo: de aquí salen todas las cuentas. */
function mtDataHtml() {
  const p = DB.profile, af = nnAf(), plan = Number(p.weeklyTarget) || 0, low = !nState().af && plan >= 3 && ['sed', 'lig'].includes(af);
  return `<details class="mt-me" id="mt-me" ${low || !(Number(p.height) > 0) ? 'open' : ''}><summary>${ico('user', 16)}<span>${nnKg(nnW())} kg · ${Number(p.height) || '–'} cm · ${Number(p.age) || '–'} años</span><em>Cambiar</em></summary>
    <div class="mt-in"><label>Peso (kg)<input id="mt-w" inputmode="decimal" value="${nnW()}"></label><label>Estatura (cm)<input id="mt-h" inputmode="numeric" value="${Number(p.height) || ''}"></label><label>Edad<input id="mt-e" inputmode="numeric" value="${Number(p.age) || ''}"></label></div>
    <small class="mq-lbl">Días de ejercicio por semana</small><div class="seg">${NN_ACT.concat(af === 'muy' ? [['muy', '2 al día']] : []).map(([k, t]) => `<button data-mta="${k}" class="${af === k ? 'on' : ''}">${t}</button>`).join('')}</div>
    ${low ? `<p class="small mt-low">Dijiste que entrenas ${plan} días, pero con lo registrado cuento menos. Si de verdad entrenas ${plan >= 6 ? '6 o 7' : 'de 3 a 5'}, márcalo: cambia mucho tus calorías.</p>` : ''}</details>`;
}
function mtDataBind(m, again) {
  const p = DB.profile, set = (id, lo, hi, fn) => { const i = $('#' + id, m); if (i) i.onchange = () => { const v = num(i.value); if (v == null || v < lo || v > hi) { toast('Revisa el número'); return again(true); } fn(v); saveData(); again(true); }; };
  set('mt-w', 30, 300, v => { day(todayStr()).weight = Math.round(v * 10) / 10; }); set('mt-h', 120, 230, v => { p.height = Math.round(v); }); set('mt-e', 12, 95, v => { p.age = Math.round(v); });
  $$('[data-mta]', m).forEach(b => b.onclick = () => { nState().af = b.dataset.mta; saveData(); again(true); });
}
function openMetas(back, keep) {
  nnHush(); if (!keep) MU = { g: nState().mode === 'definicion' ? 'definicion' : 'volumen', back }; const g = MU.g, t = todayStr(), on = mtOn(t), s = nState(), own = !on && mtOwn(), sty = !on && !own && s.sty, me = mtMine(g), no = g === 'definicion' ? nnNoCut() : null, again = open => { openMetas(MU.back, true); if (open) { const d = $('#mt-me'); if (d) d.open = true; } };
  const card = c => { const r = mtRow((c[g === 'definicion' ? 'd' : 'v'] || [])[0]); if (!r) return ''; const x = no ? null : mtPlan(c, g, 'est'); return `<button class="mt-c" data-mtc="${c.id}">${mtFace(c)}<span class="grow"><b>${esc(c.n)}</b><small>${r.kcal ? `Él: ${nKcal(r.kcal)} kcal` : r.p ? `Él: ${r.p} g de proteína` : r.c ? `Él: ${nKcal(r.c)} g de carbohidratos` : 'Sin cifra confiable'}</small></span>${x ? `<em><small>Para ti</small><b>${x.c}<i> C</i> · ${x.f}<i> G</i></b></em>` : ''}${ico('chevron-right', 18)}</button>`; };
  openModal(`<div class="mt"><h3 class="mt-t">Metas</h3>
    ${on || own || sty ? `<div class="mt-on">${ico('target', 20)}<span class="grow"><b>${on ? `Hoy: ${esc(mtName(on))}${on.h ? ', ' + MT_HOW[on.h] : ''}` : own ? `Tu meta: ${nKcal(own.k)} kcal` : `Siempre al estilo de ${esc(sty.w ? mtCh(sty.w).c : MT_ST[sty.s].n.toLowerCase())}`}</b><small>${on ? `${nKcal(on.k)} kcal · P ${on.p} · C ${on.c} · G ${on.f}${on.to ? ` · hasta el ${shortDate(on.to)}` : ''}` : own ? `P ${own.p} · C ${own.c} · G ${own.f} · las pusiste tú` : 'Tus calorías, con su forma de repartir'}</small></span><button class="secondary" id="mt-off">Quitar</button></div>` : ''}
    <button class="mt-day" id="mt-day">${ico('pencil', 22)}<span class="grow"><b>Mis calorías</b><small>Pon las tuyas, solo hoy o siempre, y calculo todo lo demás</small></span>${ico('chevron-right', 18)}</button>
    ${mtSeg(g, 'mtg')}${mtDataHtml()}
    ${no ? `<div class="status info" style="margin-top:12px"><b>Mejor no bajar por ahora</b>${esc(no)}</div>` : `<p class="mt-sum">Tú: <b>${nKcal(me.kcal)} kcal</b> al día. Gastas unas ${nKcal(me.tdee)}.<small>Con cualquiera comes esas calorías. Lo que cambia es cuánto va a carbohidratos (C) y cuánto a grasa (G).</small></p>`}
    <div class="ds-h">Comer como un fisicoculturista</div>${MT_CH.filter(c => c.g === 'fis').map(card).join('')}
    <div class="ds-h">Comer como un actor</div>${MT_CH.filter(c => c.g === 'act').map(card).join('')}
    <details class="fr-alt"><summary>¿Qué tan ciertos son estos números?</summary><p class="small">Son días sueltos que contaron en videos y entrevistas, o sumas de la prensa. Cada cifra trae su etiqueta. "Para ti" usa tu peso, estatura, edad y actividad; de ellos solo toma cómo reparten carbohidratos y grasa.</p><p class="small">Son atletas de élite y varios han reconocido usar esteroides: sus cantidades no aplican tal cual a alguien natural. Si tienes problemas de riñón, diabetes o tomas medicamentos, consulta antes de subir la proteína o hacer déficit.</p></details>
    <button class="ghost block" id="mt-x">${MU.back ? '← Volver' : 'Cerrar'}</button></div>`, m => {
    if (!keep) m.scrollTop = 0; $('#mt-x', m).onclick = () => MU.back ? MU.back() : closeModal(); $('#mt-day', m).onclick = () => openMyDay(null, () => openMetas(MU.back, true));
    $$('[data-mtg]', m).forEach(b => b.onclick = () => { MU.g = b.dataset.mtg; again(); }); $$('[data-mtc]', m).forEach(b => b.onclick = () => openChamp(b.dataset.mtc));
    const o = $('#mt-off', m); if (o) o.onclick = () => { const un = mtClear(); again(); if (currentTab === 'food') renderFood(); snack('Regresas a tu meta normal', 'Deshacer', () => { un(); render(currentTab); if ($('.mt')) again(); }); };
    mtDataBind(m, again);
  });
}
/** Ficha de una persona. */
function openChamp(id, st) {
  const c = mtCh(id), D = c[MU.g === 'definicion' ? 'd' : 'v'] || []; st = Object.assign({ g: D.length ? MU.g : 'volumen', i: 0, h: 'est', d: 1 }, st); MU.g = st.g;
  const L = c[st.g === 'definicion' ? 'd' : 'v'] || [], r = mtRow(L[st.i]), x = mtPlan(c, st.g, st.h, st.i), again = o => openChamp(id, Object.assign({}, st, o)), kg = currentWeight();
  const H = [['est', 'Su estilo, mi medida', 'Recomendado'], ['esc', 'A escala de mi peso', ''], ['lit', 'Tal cual él', '']];
  const say = { est: `Tus calorías para ${NN_GOAL[st.g].n.toLowerCase()}, repartidas como ${c.c}. La proteína va donde la marca la ciencia para alguien natural.`, esc: `Lo que comería ${c.c} si pesara ${nnKg(nnW())} kg.${r && r.kn ? ' ' + r.kn : ''}`, lit: `Exactamente lo de ${c.c}${r && r.kg && !r.kn ? `, que pesaba unos ${r.kg} kg` : ''}.` }[st.h];
  if (st.h !== 'est' && st.d === 0) st.d = 1;
  openModal(`<div class="mt"><div class="mt-top">${mtFace(c)}<div><h3>${esc(c.n)}</h3><small>${esc(c.rol)}</small></div></div>
    ${c.d.length ? mtSeg(st.g, 'mtg') : ''}
    ${L.length > 1 ? `<div class="chips" data-hscroll>${L.map((q, i) => `<button class="chip-btn ${i === st.i ? 'on' : ''}" data-mti="${i}">${esc(q[0])}</button>`).join('')}</div>` : ''}
    <div class="mt-him"><div class="mt-hh"><small>Él · ${esc(r.y)}</small>${mtTag(r.src)}</div><b class="mt-k">${r.kcal ? nKcal(r.kcal) + '<i> kcal</i>' : 'No dijo calorías'}</b>${r.p != null || r.c != null ? mtMac(r) : ''}${r.note ? `<p class="small muted">${esc(r.note)}</p>` : ''}</div>
    <div class="ds-h">¿Cómo lo quieres?</div>
    <div class="mt-how">${H.map(([k, n, e]) => `<button data-mth="${k}" class="${st.h === k ? 'on' : ''}" aria-pressed="${st.h === k}"><b>${n}</b>${e ? `<small>${e}</small>` : ''}</button>`).join('')}</div>
    <div class="mt-you">${x.ok ? `<small>Tú · ${nnKg(nnW())} kg y ${Number(DB.profile.height) || '–'} cm</small><b class="mt-k">${nKcal(x.kcal)}<i> kcal</i></b>${mtMac(x, 1)}<p class="small">${say}${st.h === 'est' && c.sn ? ' ' + esc(c.sn) : ''}</p>${(x.warn || []).map(w => `<p class="small mt-w">${ico('info', 15)}<span>${esc(w)}</span></p>`).join('')}` : `<p class="small" style="margin:0">${esc(x.why)}</p>`}</div>
    ${x.ok ? `<div class="seg mt-dur">${[[1, 'Solo hoy'], [7, '7 días']].concat(st.h === 'est' ? [[0, 'Siempre']] : []).map(([k, n]) => `<button data-mtd="${k}" class="${st.d === k ? 'on' : ''}">${n}</button>`).join('')}</div>
      <button class="block" id="mt-ok">${st.d === 0 ? `Comer siempre a su estilo` : st.d === 7 ? 'Comer así 7 días' : `Hoy como ${st.h === 'est' ? 'al estilo de' : 'como'} ${esc(c.c)}`.replace('como al estilo', 'al estilo')}</button>` : ''}
    <div class="ds-h">Lo que vale la pena saber</div><ul class="mt-ul">${c.t.map(q => `<li>${esc(q)}</li>`).join('')}</ul>
    ${c.ck ? `<button class="kit-item" id="mt-ck">${ico('utensils', 20)}<span class="grow"><b>Sus comidas reales</b><small>Recetas de sus videos, con tu porción</small></span>${ico('chevron-right', 16)}</button>` : c.cd ? `<button class="kit-item" id="mt-cd">${ico('utensils', 20)}<span class="grow"><b>Sus comidas</b><small>Un día completo, con tu porción</small></span>${ico('chevron-right', 16)}</button>` : ''}
    <button class="ghost block" id="mt-x">← Volver a Metas</button></div>`, m => {
    if (!st.keep) m.scrollTop = 0; const re = o => { const y = m.scrollTop; again(Object.assign({ keep: 1 }, o)); $('#modal').scrollTop = y; };
    $('#mt-x', m).onclick = () => openMetas(MU.back, true); $$('[data-mtg]', m).forEach(b => b.onclick = () => re({ g: b.dataset.mtg, i: 0 })); $$('[data-mti]', m).forEach(b => b.onclick = () => re({ i: Number(b.dataset.mti) }));
    $$('[data-mth]', m).forEach(b => b.onclick = () => re({ h: b.dataset.mth })); $$('[data-mtd]', m).forEach(b => b.onclick = () => re({ d: Number(b.dataset.mtd) }));
    const ok = $('#mt-ok', m); if (ok) ok.onclick = () => mtUse(x, { g: st.g, w: c.id, h: st.h, i: st.i }, st.d);
    const k = $('#mt-ck', m); if (k) k.onclick = () => openCbKitchen(); const q = $('#mt-cd', m); if (q) q.onclick = () => openCineDietas(c.cd);
  });
}

/* ---------- Mis calorías (70.1) ----------
 *  El campo no se vuelve a dibujar mientras escribes: en el teléfono eso cerraba el teclado. */
let MD = null;
function openMyDay(kcal, back) {
  nnHush(); const m0 = nState().mode, g = m0 === 'definicion' ? 'definicion' : m0 === 'volumen' ? 'volumen' : MU.g || 'volumen', on = mtOn(todayStr()), w = !on && mtOwn(), me = mtMine(g);
  const rv = !kcal && !on && !w && nTargets().rev ? targets().kcal : 0;   // subiendo por pasos: empieza en lo que te toca hoy
  MD = { k: kcal || (on && on.k) || (w && w.k) || rv || me.kcal, g: on ? on.g : g, s: on && !on.w && on.s || (w && w.s) || 'fie', p: w && w.mp != null ? w.mp : null, f: w && w.mf != null ? w.mf : null, auto: !kcal && !on && !w, back };
  openModal('<div class="mt mk" id="md-root"></div>', m => { m.scrollTop = 0; mdDraw(); });
}
function mdDraw() {
  const root = $('#md-root'); if (!root) return;
  root.innerHTML = `<h3 class="mt-t">Mis calorías</h3>
    <div class="mt-kin"><button id="md-m" aria-label="50 menos">−</button><label><input id="md-k" inputmode="numeric" autocomplete="off" value="${MD.k}" aria-label="Mis calorías"><i>kcal</i></label><button id="md-p" aria-label="50 más">+</button></div>
    <div id="md-rec"></div>
    ${mtSeg(MD.g, 'mdg')}
    <div class="mk-g">${[['p', 'Proteína'], ['c', 'Carbohidratos'], ['f', 'Grasa']].map(([k, n]) => `<label><input id="md-${k}g" inputmode="numeric" autocomplete="off" aria-label="${n} en gramos"><small>${n}</small></label>`).join('')}</div>
    <div id="md-say"></div>
    <small class="mq-lbl">¿Cuántos días entrenas de verdad?</small><div class="seg" id="md-act"></div>
    <small class="mq-lbl">¿Cómo lo reparto?</small><div class="chips" data-hscroll id="md-sty"></div>
    <div id="md-more"></div>
    <div class="mk-ft"><button class="secondary" id="md-ok">Solo hoy</button><button id="md-all">Siempre</button></div>`;
  const set = v => { MD.k = mtClamp(Math.round(v), 0, 9999); MD.auto = false; mdPaint(); }, val = i => Math.round(num(i.value.replace(/[,\s]/g, '')) || 0);
  $('#md-m', root).onclick = () => set((MD.k || 0) - 50); $('#md-p', root).onclick = () => set((MD.k || 0) + 50);
  const i = $('#md-k', root); i.oninput = () => { MD.k = val(i); MD.auto = false; mdPaint('md-k'); };
  $$('.mk-g input', root).forEach(j => j.oninput = () => {
    const x = MD.x || {}, k = j.id[3], v = val(j); MD.auto = false; if (k === 'c') { const p = MD.p != null ? MD.p : x.p || 0, f = MD.f != null ? MD.f : x.f || 0; MD.p = p; MD.f = f; MD.k = p * 4 + v * 4 + f * 9; } else MD[k] = v; mdPaint(j.id);
  });
  $$('input', root).forEach(j => { let nw = false; const sel = () => { try { j.setSelectionRange(0, j.value.length); } catch (e) {} }; j.maxLength = 6; j.onfocus = () => { nw = true; sel(); }; j.onclick = () => { if (nw) { nw = false; sel(); } }; j.onblur = () => mdNums();   // sin redibujar botones: si no, el primer toque a "Usar" se perdería
     });
  $$('[data-mdg]', root).forEach(b => b.onclick = () => { MD.g = b.dataset.mdg; MD.p = MD.f = null; if (MD.auto) MD.k = mtMine(MD.g).kcal; $$('[data-mdg]', root).forEach(c => { c.classList.toggle('on', c === b); c.setAttribute('aria-pressed', c === b); }); mdPaint(); });
  const go = d => { const x = MD.x, ch = mtCh(MD.s); if (!x || !x.ok) return; mtUse(x, { g: MD.g, w: d === 1 && ch ? ch.id : null, h: d === 1 && ch ? 'est' : null, s: ch && d === 1 ? null : MD.s, own: 1, mp: MD.p, mf: MD.f }, d); };
  $('#md-ok', root).onclick = () => go(1); $('#md-all', root).onclick = () => go(0); MD.go = go; mdPaint();
}
function mdNums(skip) {
  const root = $('#md-root'), x = MD.x; if (!root || !x) return; const put = (id, v) => { if (id !== skip) $('#' + id, root).value = v; };
  put('md-k', MD.k); put('md-pg', x.ok ? x.p : MD.p != null ? MD.p : ''); put('md-cg', x.ok ? x.c : ''); put('md-fg', x.ok ? x.f : MD.f != null ? MD.f : '');
}
/** Actualiza todo menos el campo donde estás escribiendo. */
function mdPaint(skip) {
  const root = $('#md-root'); if (!root) return; const x = mtDay(MD.k, MD.g, MD.s, { p: MD.p, f: MD.f }), n = (nState().plan && nState().plan.meals) || 4, E = mtEat(todayStr()), ch = mtCh(MD.s), tr = !!workoutById((DB.plan || [])[weekdayIdx(todayStr())]), me = x.me, af = nnAf(), keep = $('#md-sty', root).scrollLeft;
  MD.x = Object.assign({ kcal: MD.k }, x); mdNums(skip);
  const no = MD.g === 'definicion' && nnNoCut(), rv = MD.g === nState().mode && mtBase(() => nTargets()).rev;
  $('#md-rec', root).innerHTML = no ? '' : rv ? `<div class="mk-rv"><p>Hoy te tocan <b>${nKcal(mtBase(() => nTargets().kcal))}</b> porque vienes de déficit: subes ${nKcal(rv.step)} por semana hasta ${nKcal(rv.to)}.</p><button class="secondary" id="md-dir">Ir directo a ${nKcal(rv.to)}</button></div>` : Math.abs(MD.k - me.kcal) < 10 ? `<p class="mk-rec">Es lo que te calculo para ${NN_GOAL[MD.g].n.toLowerCase()}</p>` : `<button class="mk-rec" id="md-use">Yo te calculo ${nKcal(me.kcal)} · <b>Usar</b></button>`;
  const got = (v, k, u) => E.n && k > 0.05 ? `<small>Llevas ${nKcal(v)}${u}${k < 0.95 ? ` · sé el dato de ${Math.round(k * 100)} % de lo que comiste` : ''}</small>` : '';
  $('#md-say', root).innerHTML = x.ok ? x.notes.map(q => `<p class="small mk-say">${esc(q)}</p>`).join('') : `<p class="small mk-say">${esc(x.why || 'Escribe cuántas calorías.')}</p>${x.fix ? `<button class="secondary" id="md-fix">Usar ${nKcal(x.fix)}</button>` : ''}`;
  $('#md-act', root).innerHTML = NN_ACT.concat(af === 'muy' ? [['muy', '2 al día']] : []).map(([k, q]) => `<button data-mda="${k}" class="${af === k ? 'on' : ''}">${q}</button>`).join('');
  $('#md-sty', root).innerHTML = Object.entries(MT_ST).map(([k, q]) => [k, q.n]).concat(MT_CH.filter(c => mtStyle(c, MD.g, 0) !== 'fie' && (MD.g !== 'definicion' || c.d.length)).map(c => [c.id, 'Como ' + c.c])).map(([k, q]) => `<button class="chip-btn ${MD.s === k ? 'on' : ''}" data-mds="${k}">${esc(q)}</button>`).join(''); $('#md-sty', root).scrollLeft = keep;
  const op = $$('#md-more details', root).map(d => d.open), W = mtOwn();
  $('#md-more', root).innerHTML = x.ok ? `<details class="fr-alt"><summary>Sodio, fibra y por comida</summary><table class="mt-tb"><tbody>
      <tr><th>Sodio</th><td>hasta ${nKcal(x.mi.na)} mg${got(E.na, E.nk, ' mg')}</td></tr>
      <tr><th>Fibra</th><td>${x.mi.fib} g o más${got(E.fib, E.fk, ' g')}</td></tr>
      <tr><th>Azúcar añadida</th><td>menos de ${x.mi.az} g</td></tr>
      <tr><th>Grasa saturada</th><td>menos de ${x.mi.sat} g${got(E.sat, E.sk, ' g')}</td></tr>
      <tr><th>Por comida</th><td>${Math.round(x.p / n)} P · ${Math.round(x.c / n)} C · ${Math.round(x.f / n)} G<small>En ${n} comidas.${tr && x.c > 100 ? ` Hoy entrenas: pon unos ${Math.round(x.c * 0.5 / 5) * 5} g de tus carbohidratos entre la comida de antes y la de después.` : ''}</small></td></tr></tbody></table></details>
      <details class="fr-alt"><summary>¿De dónde sale cada número?</summary><p class="small">Proteína: ${fmt(x.p / currentWeight(), 1)} g por kilo de tu peso. Lo que queda después de proteína y grasa son carbohidratos. Si cambias los carbohidratos, se mueven tus calorías.</p><p class="small">Fibra: 14 g por cada 1,000 kcal. Azúcar añadida y grasa saturada: menos de 10 % de tus calorías cada una (OMS). Sodio: de 1,500 a 2,300 mg es lo sano para un adulto; crece con tus calorías hasta ese tope. 2,300 mg son una cucharadita de sal en todo el día. Si sudas mucho más de una hora puedes necesitar más; con presión alta, sigue lo que diga tu médico. No la quites para verte más seco.</p></details>
      <button class="linkish mk-l" id="md-menu">Usar hoy y ver qué comer</button>${W ? `<button class="linkish mk-l" id="md-off">Quitar mis calorías y volver a las calculadas</button>` : ''}` : '';
  $$('#md-more details', root).forEach((d, i) => { d.open = !!op[i]; }); ['md-ok', 'md-all'].forEach(i => { $('#' + i, root).disabled = !x.ok; });
  const on = (id, f) => { const b = $('#' + id, root); if (b) b.onclick = f; }, set = v => { MD.k = v; mdPaint(); };
  on('md-dir', () => { const s = nState(), o = s.reverse; delete s.reverse; saveData(); closeModal(); render(currentTab); snack(`Tu meta: ${nKcal(targets().kcal)} kcal al día`, 'Deshacer', () => { s.reverse = o; saveData(); render(currentTab); }); });
  on('md-use', () => { MD.auto = true; MD.p = MD.f = null; set(me.kcal); }); on('md-fix', () => set(x.fix)); on('md-menu', () => { MD.go(1); nutTab = 'plan'; renderFood(); window.scrollTo(0, 0); });
  on('md-off', () => { const s = nState(), o = s.own[s.mode], k = s.mode; delete s.own[k]; saveData(); closeModal(); renderFood(); snack(`Regresas a ${nKcal(targets().kcal)} kcal, las calculadas`, 'Deshacer', () => { s.own[k] = o; saveData(); render(currentTab); }); });
  $$('[data-mda]', root).forEach(b => b.onclick = () => { nState().af = b.dataset.mda; saveData(); if (MD.auto) MD.k = mtMine(MD.g).kcal; mdPaint(); if (currentTab === 'food') renderFood(); });
  $$('[data-mds]', root).forEach(b => b.onclick = () => { MD.s = b.dataset.mds; MD.p = MD.f = null; mdPaint(); });
}

/* ---------- Conexión con el resto de la app ---------- */
{
  const t0 = targets; targets = function () { const r = t0.apply(this, arguments), m = mtOn(todayStr()); return m ? Object.assign({}, r, { kcal: m.k, protein: m.p, carbs: m.c, fat: m.f, mt: m }) : r; };
}
window.addEventListener('load', () => {
  // Estilo fijo: mismas calorías, su forma de repartir
  const nt = nTargets; nTargets = function () {
    const n = nt.apply(this, arguments), w = DB.nutri && DB.nutri.own && DB.nutri.own[n.mode]; if (w) return Object.assign({}, n, { kcal: w.k, protein: w.p, carbs: w.c, fat: w.f, delta: w.k - n.tdee, own: true, cyc: null });
    const y = DB.nutri && DB.nutri.sty; if (!y || !['volumen', 'definicion'].includes(n.mode)) return n;
    const c = y.w && mtCh(y.w), st = c ? mtStyle(c, n.mode, y.i) : y.s; if (!st || st === 'fie') return n; const kg = currentWeight(), x = mtSplit(n.kcal, kg, c ? mtProt(n.mode, kg, mtRow((c[n.mode === 'definicion' ? 'd' : 'v'] || [])[y.i || 0] || (c.v || [])[0]), c.pk) : n.protein, st);
    return Object.assign({}, n, { protein: x.p, carbs: x.c, fat: x.f });
  };
  // Lo de un día no debe mover los consejos de la semana
  ['nAdvice', 'nApply', 'nPhaseReview'].forEach(k => { if (typeof window[k] !== 'function') return; const f = window[k]; window[k] = function () { return mtBase(() => f.apply(this, arguments)); }; });
  // Con tus propias calorías, aceptar un consejo mueve las tuyas
  { const f = nApply; nApply = function (d) { const w = mtOwn(); if (w) { w.k += d; w.c = Math.max(0, w.c + Math.round(d / 4)); } return f.apply(this, arguments); }; }
  /* 70.1 · A la vista: una fila con tus calorías y los campeones, en el lugar de la línea que nadie encontraba. */
  const mkStrip = () => {
    const s = DB.nutri || {}, m = mtOn(todayStr()), w = !m && mtOwn(), y = !m && !w && s.sty, cur = m ? m.w : y ? y.w : null, g = s.mode === 'definicion' ? 'd' : 'v', L = MT_CH.filter(c => (c[g] || []).length).sort((a, b) => (b.id === cur) - (a.id === cur));
    return `<div class="nn-line mk-s" data-hscroll><button class="mk-me ${w || (m && !m.w) ? 'on' : ''}" data-mk>${ico('pencil', 16)}<b>Mis kcal</b></button>${s.mode && !NN_GOAL[s.mode] ? `<button data-nng="${s.mode}"><b>${esc(NUTRI_MODES[s.mode].short)}</b></button>` : ''}<button data-mtopen>${ico('target', 16)}<b>Metas</b></button>${L.map(c => { const r = mtRow(c[g][0]); return `<button data-mkc="${c.id}" class="${c.id === cur ? 'on' : ''}"><b>${esc(c.c)}</b>${r.kcal ? ` <i>${nKcal(r.kcal)}</i>` : ''}</button>`; }).join('')}<button data-nneat>Qué comer</button></div>`;
  };
  const top = nnTop; nnTop = function () {
    const h = top.apply(this, arguments); if (!nOn()) return h.replace('</section>', mkStrip() + '</section>');
    return h.replace(/<div class="nn-line">[\s\S]*<\/div>(?=<\/section>)/, mkStrip()).replace(/(class="on" aria-pressed="true">[\s\S]*?<b>[^<]*<\/b>)/, `$1<small>Con ${nnKg(nnW())} kg</small>`);
  };
  const ht = nuHoyTop; nuHoyTop = function () {
    const h = ht.apply(this, arguments); if (!nOn()) return h; const k = nKcal(targets().kcal);
    // La meta ocupa el renglón que repetía "Hipertrofia": así el resumen no crece y la lista del día no baja
    let wk = ''; return h.replace(/(<div class="nu-dash-top"><div>)<small>([^<]*)<\/small>/, (x, d, q) => { wk = (q.match(/SEMANA \d+/) || [''])[0].toLowerCase(); return `${d}<button class="mk-t" data-mk aria-label="Cambiar mis calorías">Meta <b>${k}</b> kcal ${ico('pencil', 15)}</button>`; })
      .replace(/ · (?:<span style="white-space:nowrap">tu rango [^<]*<\/span>|objetivo [\d,]+|(ya estás en tu rango))<\/span>/, (x, q) => `${q || wk ? ' · ' + (q || wk) : ''}</span>`);
  };
  const nb = nnBind; nnBind = function (v) {
    const r = nb.apply(this, arguments); $$('[data-mtopen]', v).forEach(b => b.onclick = () => openMetas()); $$('[data-mk]', v).forEach(b => b.onclick = () => openMyDay());
    $$('[data-mkc]', v).forEach(b => b.onclick = () => { MU = { g: nState().mode === 'definicion' ? 'definicion' : 'volumen', back: null }; openChamp(b.dataset.mkc); }); return r;
  };
  // Días grandes: más comidas, y porciones que sí alcanzan
  const ps = planSlots; planSlots = function (n) { const k = targets().kcal; if (mtOn(todayStr()) && k / n > 950) n = Math.min(7, Math.ceil(k / 850)); return n <= 5 ? ps(n) : n === 6 ? ['des', 'sna', 'com', 'sna', 'cen', 'sna'] : ['des', 'sna', 'com', 'sna', 'com', 'cen', 'sna']; };
  if (currentTab === 'food') render('food');
});
