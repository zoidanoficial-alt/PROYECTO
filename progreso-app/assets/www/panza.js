'use strict';
/* =====================================================================
 *  54.0 · ¿Grasa o hinchazón?
 *  1) Primero descarta señales de alarma (si hay una, manda al médico y no da consejos).
 *  2) Cinco preguntas separan grasa (cambia en semanas) de hinchazón (cambia en horas).
 *  3) Grasa: revisa tus datos y propone UN cambio por 4 semanas; el resultado se lee en la cintura.
 *     Hinchazón: pasos en orden (estreñimiento → cómo comes → alimentos → respiración), 2 semanas cada uno.
 *  Además: cintura entre estatura, fibra del día, coincidencias molestia–comida y respiración guiada.
 *  Nada de esto diagnostica ni mide "inflamación": eso solo lo dice un análisis de sangre.
 *  Datos: DB.profile.pz = { last, cur, hist, snz } · DB.profile.waistSite · DB.days[d].gut · DB.days[d].breath
 * ===================================================================== */
const PZ_FAT_DAYS = 28, PZ_GUT_DAYS = 14;
const pzSt = () => DB.profile.pz = DB.profile.pz || { last: null, cur: null, hist: [] };
const pzCur = () => (DB.profile.pz && DB.profile.pz.cur) || null;
const pzF = () => DB.profile.sex === 'f';
const pzN = v => fmt(v, v % 1 ? 1 : 0);

/* ---------- Fibra (g por 100 g) de los básicos que no la traían ---------- */
/* id: [fibra, FDC ID] · USDA FoodData Central, SR Legacy. Carnes, huevo, lácteos y aceites tienen 0. */
const NF_FIB = {
  tortilla: [6.3, 175036], tortilla_h: [3.5, 175037], arroz_c: [1.3, 169756], arroz: [0.4, 168878], arroz_i: [1.6, 169704], avena: [10.1, 173904], pasta_c: [3.2, 169736], pasta: [1.8, 169737],
  pan_i: [6, 172688], pan: [2.7, 174924], bolillo: [2.2, 172675], papa: [1.8, 170438], camote: [3.3, 168483], elote: [2.4, 169999], granola: [5.3, 167542], cereal: [2.7, 174648], harina: [2.7, 168936],
  quinoa: [2.8, 168917], pita_i: [6.1, 174916], platano: [2.6, 173944], manzana: [2.4, 171688], naranja: [2.4, 169097], papaya: [1.7, 169926], mango: [1.6, 169910], fresa: [2, 167762], sandia: [0.4, 167765],
  pina: [1.4, 169124], uva: [0.9, 174683], guayaba: [5.4, 173044], arandano: [2.4, 171711], datil: [6.7, 168191], limon: [0.3, 167747], brocoli: [3.3, 169967], espinaca: [2.2, 168462], jitomate: [1.2, 170457],
  lechuga: [1.3, 169249], calabacita: [1, 169292], nopal: [2, 169388], zanahoria: [2.8, 170393], pepino: [0.5, 168409], ejote: [3.2, 169141], champinon: [1, 169251], cebolla: [1.7, 170000], calabaza_l: [2.9, 168450],
  jengibre: [2, 169231], apio: [1.6, 169988], kale: [4.1, 168421], crema_cac: [5, 174266], crema_alm: [10.3, 168588], tofu: [2.3, 172475], cacao: [37, 169593], canela: [53.1, 171320], jugo: [0.2, 169098], mostaza: [4, 172234],
  catsup: [0.3, 168556], sriracha: [2.2, 171186], pico: [1.9, 174524], miel: [0.2, 169640], leche_alm: [0.2, 174832], agua_coco: [1.1, 170174]
};
'pollo_c pollo muslo res_m_c res_m bistec arrachera cerdo tilapia salmon atun camaron huevo clara whey panela oaxaca griego yogur leche leche_d aceite aceite_v mantequilla mayonesa refresco azucar kefir pavo_m bacalao bisonte pavo_p agua te cafe leche_coco caseina'
  .split(' ').forEach(id => { NF_FIB[id] = [0, 0]; });
if (!NF_X.zeus_whey) NF_X.zeus_whey = [3, 272, null, 'proteina suero whey polvo zeus concentrada'];   // etiqueta del bote
Object.keys(NF_FIB).forEach(id => { if (NF_BY[id] && !NF_X[id]) NF_X[id] = [NF_FIB[id][0], null, NF_FIB[id][1], '']; });

/** Gramos de fibra de una comida registrada, o null si no hay dato (restaurantes, platillos y lo escrito a mano). */
function pzFibOf(m) {
  const f = m.fid && NF_BY[m.fid]; if (!f || !(m.g > 0)) return null;
  const x = NF_X[f[0]], v = x && x[0] != null ? x[0] : f[9] && f[9].fb != null ? f[9].fb : null;
  return v == null ? null : v * m.g / 100;
}
/** → { g, n, nk, share } · share = parte de las calorías del día que sí trae dato de fibra. */
function pzFibDay(d) {
  const ms = (DB.days[d] && DB.days[d].meals) || []; let g = 0, k = 0, K = 0, nk = 0;
  ms.forEach(m => { const c = m.kcal != null ? m.kcal : m.p * 4 + m.c * 4 + m.f * 9, v = pzFibOf(m); K += c; if (v != null) { g += v; k += c; nk++; } });
  return { g, n: ms.length, nk, share: K > 0 ? k / K : 0, kcal: K };
}
const pzFibGoal = () => Math.max(20, Math.min(38, Math.round(targets().kcal * 14 / 1000)));
/** Fibra de los días que se pueden leer: registro casi completo y dato en el 70 % de las calorías. */
const pzFib = (a, b) => { const min = targets().kcal * 0.6; return frRange(a, b).map(pzFibDay).filter(x => x.kcal >= min && x.share >= 0.7).map(x => x.g); };

/* ---------- Cintura ---------- */
const PZ_SITES = { mid: 'Punto medio', navel: 'Ombligo' };
const pzSiteOf = m => m.site || 'navel';   // antes de la 54.0 la app pedía medir en el ombligo
function pzWaistsAll() { return (DB.measures || []).filter(m => m.waist).sort((a, b) => a.date < b.date ? -1 : a.date > b.date ? 1 : 0); }
/** Solo las medidas hechas en el mismo punto que la última: comparar puntos distintos inventa cambios. */
function pzWaists() { const w = pzWaistsAll(); if (!w.length) return w; const s = pzSiteOf(w[w.length - 1]); return w.filter(m => pzSiteOf(m) === s); }
const pzSite = () => { const w = pzWaistsAll(); return DB.profile.waistSite || (w.length ? pzSiteOf(w[w.length - 1]) : 'mid'); };
function pzRatio() {
  const w = pzWaists(), h = Number(DB.profile.height); if (!w.length || !(h > 100)) return null;
  const l = w[w.length - 1], r = l.waist / h; return { r, cm: l.waist, date: l.date, site: pzSiteOf(l), goal: h / 2, old: daysBetween(l.date, todayStr()) };
}
const pzZone = r => r < 0.4 ? ['low', 'Cintura chica para tu estatura'] : r < 0.5 ? ['ok', 'En el rango recomendado'] : r < 0.6 ? ['mid', 'Arriba de la meta'] : ['high', 'Bastante arriba de la meta'];
const pzAdult = () => !(Number(DB.profile.age) < 18);
/** ¿Tiene sentido proponer bajar grasa? No en menores, con peso bajo ni con una cintura ya chica. */
function pzCanLose() { const h = Number(DB.profile.height) / 100, kg = currentWeight(), R = pzRatio(); return pzAdult() && !(h > 1 && kg && kg / (h * h) < 20) && !(R && R.r < 0.43); }
function pzRatioCard() {
  const R = pzRatio();
  if (!R) return `<div class="pz-w"><b>Cintura entre estatura</b><small>${DB.profile.height ? 'Mide tu cintura para ver dónde estás. La meta es que mida menos de la mitad de tu estatura.' : 'Falta tu estatura. Ponla en Perfil.'}</small><button class="linkish" data-pzhow>Cómo medir</button></div>`;
  const [z, t] = pzZone(R.r), over = R.cm - R.goal, pos = Math.max(0, Math.min(100, (R.r - 0.35) / 0.35 * 100)), at = v => (v - 0.35) / 0.35 * 100;
  return `<div class="pz-w"><div class="pz-t"><b>Cintura entre estatura</b><em class="${z}">${fmt(R.r, 2)}</em></div>
    <div class="pz-bar" role="img" aria-label="${fmt(R.r, 2)}: ${t}"><u style="left:${at(0.4)}%;width:${at(0.5) - at(0.4)}%"></u><i style="left:${pos}%"></i></div>
    <small><b>${t}.</b> ${z === 'low' ? 'No hace falta bajarla más.' : over >= 0 ? `Tu meta es menos de ${pzN(R.goal)} cm, la mitad de tu estatura. Te ${over < 1.5 ? 'falta' : 'faltan'} ${pzN(Math.max(0.5, Math.round(over * 2) / 2))} cm.` : `Mides ${pzN(R.cm)} cm y la meta es menos de ${pzN(R.goal)}.`}${z === 'high' ? ' Vale la pena platicarlo con tu médico.' : ''}</small>
    ${R.old >= (typeof hdDef === 'function' && hdDef() ? 14 : 21) ? `<small>Tu última medida es de hace ${R.old} días. Ya puedes medirte otra vez.</small>` : ''}<button class="linkish" data-pzhow>Cómo medir</button></div>`;
}
const pzBindHow = (root, back) => $$('[data-pzhow]', root).forEach(b => b.onclick = () => openWaistHow(back));
function openWaistHow(back) {
  openModal(`<div class="pz"><h3 style="margin:0 44px 4px 0">Cómo medir tu cintura</h3>
    <svg class="pz-fig" viewBox="0 0 220 190" role="img" aria-label="La cinta va a la mitad entre la última costilla y el hueso de la cadera"><path d="M66 6C62 52 74 74 72 100 70 128 54 146 52 186M154 6c4 46-8 68-6 94 2 28 18 46 20 86" class="b"/><path d="M78 40c18 10 24 18 27 34M142 40c-18 10-24 18-27 34M80 56c10 5 15 10 18 18M140 56c-10 5-15 10-18 18" class="r"/><path d="M64 134c14-14 28-10 34 6M156 134c-14-14-28-10-34 6" class="r"/><path d="M71 103h78" class="t"/><circle cx="110" cy="117" r="2.6" class="n"/><text x="160" y="80">Costilla</text><text x="160" y="107" class="k">Cinta</text><text x="172" y="136">Cadera</text></svg>
    <div class="tp-rules"><div><b>1 · Busca el punto medio</b><small>Toca la última costilla y la parte de arriba del hueso de la cadera, a un lado. La cinta va a la mitad.</small></div>
      <div><b>2 · Cinta horizontal y sin apretar</b><small>De pie, sobre la piel. Suelta el aire normal y lee el número. No metas la panza.</small></div>
      <div><b>3 · Siempre igual</b><small>En la mañana, antes de desayunar, cada 2 a 4 semanas. Mide dos veces y anota el promedio.</small></div></div>
    <p class="small muted">Si ya medías en el ombligo puedes seguir así. Lo importante es no cambiar de punto: el número no se puede comparar. Al medir, FIERRO te pregunta cuál usaste.</p>
    <details class="fr-alt"><summary>De dónde sale la meta</summary><p class="small">La guía británica NICE recomienda que la cintura mida menos de la mitad de la estatura: de 0.40 a 0.49 es el rango saludable, de 0.50 a 0.59 sube el riesgo y desde 0.60 es alto. En México, la Secretaría de Salud usa 90 cm en hombres y 80 cm en mujeres. Es una referencia para adultos: no aplica en el embarazo.</p></details>
    <button class="block" id="ph-m">Medirme ahora</button><button class="ghost block" id="ph-x">← Volver</button></div>`, m => { m.scrollTop = 0; $('#ph-m', m).onclick = () => openMeasureForm(); $('#ph-x', m).onclick = () => back ? back() : closeModal(); });
}

/* ---------- Molestias y lo que comiste ---------- */
const PZ_GAS = ['hinchazon', 'gases', 'pesadez', 'dolor'];
/* clave: [nombre, consejo, nombre para "menos …" (null = no se propone quitarlo)] */
const PZ_CAT = {
  lac: ['Lácteos', 'Si es la lactosa, prueba leche deslactosada. El yogur y los quesos maduros suelen caer mejor.', 'lácteos'],
  tri: ['Pan, pasta o harina de trigo', 'No lo quites por tu cuenta: si fuera celiaquía, el análisis sale mal cuando ya no comes trigo. Platícalo con tu médico.', null],
  leg: ['Frijol, lenteja o garbanzo', 'No hace falta dejarlos. Baja la porción a un cuarto de taza, remójalos bien y sube poco a poco.', 'leguminosas'],
  cru: ['Brócoli, col o coliflor', 'Cocidos y en porción chica suelen caer mejor que crudos.', 'brócoli, col y coliflor'],
  ceb: ['Cebolla o ajo', 'Se nota más cruda. Prueba cocinarla o usar solo la parte verde del cebollín.', 'cebolla y ajo'],
  gas: ['Refresco, cerveza u otra bebida con gas', 'El gas de la bebida también infla.', 'bebidas con gas'],
  fri: ['Comida frita o muy grasosa', 'La grasa hace más lenta la digestión. Prueba la versión asada o una porción más chica.', 'comida frita'],
  pic: ['Comida picante', 'Prueba con menos picante unos días.', 'picante'],
  alc: ['Alcohol', 'Irrita la panza, y la cerveza además trae gas.', 'alcohol']
};
const PZ_RX = {
  lac: /\bleche\b(?! de (almendra|coco|soya|avena))|queso|yogur|helado|quesadilla|\bcrema\b(?! de (cacahuate|almendra))|latte|capp?uccino|malteada/i,
  tri: /\bpan\b|bolillo|telera|\bpasta\b|espagueti|harina|galleta|pizza|\btortas?\b|hamburguesa|s[aá]ndwich|\bdonas?\b|pastel|baguette|burrito|gringa|hot ?cakes|\bwrap|\bsub\b|cuernito|concha/i,
  leg: /frijol|lenteja|garbanzo|\bhabas?\b|alubia|hummus|charros/i, cru: /br[oó]coli|coliflor|\bcol\b|coles|repollo/i, ceb: /cebolla|\bajo\b|pico de gallo/i,
  gas: /refresco|coca|pepsi|sprite|fanta|\bsoda\b|cerveza|chela|michelada|energ[eé]tic/i, fri: /\bfrit[oa]s?\b|capead|dorados|empaniz|tenders|nuggets|a la francesa|milanesa|chicharr|alitas|aros de/i,
  pic: /picante|\bchile\b|salsa (roja|verde)|enchilad|aguachile|habanero|sriracha|chilaquil/i
};
function pzCats(d) {
  const o = new Set(); ((DB.days[d] && DB.days[d].meals) || []).forEach(m => {
    const n = m.name || '', c = m.fid && NF_BY[m.fid] && NF_BY[m.fid][6];
    Object.keys(PZ_RX).forEach(k => { if (PZ_RX[k].test(n)) o.add(k); }); if (c === 'lac' && !/almendra|coco|soya/i.test(n)) o.add('lac');
  });
  if (frDrank(d)) o.add('alc'); return o;
}
const pzSym = d => ((DB.days[d] && DB.days[d].gut) || []).some(g => (g.sym || []).some(s => PZ_GAS.includes(s)));
/** Probabilidad de ver esa coincidencia (o una mayor) por pura casualidad: prueba exacta de Fisher de una cola. */
function pzFisher(a, b, c, d) {
  const lf = n => { let s = 0; for (let i = 2; i <= n; i++) s += Math.log(i); return s; }, r1 = a + b, r2 = c + d, c1 = a + c, n = r1 + r2; let p = 0;
  for (let x = a; x <= Math.min(r1, c1); x++) if (c1 - x <= r2) p += Math.exp(lf(r1) + lf(r2) + lf(c1) + lf(n - c1) - lf(n) - lf(x) - lf(r1 - x) - lf(c1 - x) - lf(r2 - c1 + x));
  return p;
}
/** Compara los días con y sin cada grupo de alimentos (últimos 60 días con comida registrada). */
function pzMatch() {
  const t = todayStr(), ds = frRange(addDays(t, -59), t).filter(d => ((DB.days[d] && DB.days[d].meals) || []).length >= 2), C = ds.map(d => [pzCats(d), pzSym(d)]), sick = C.filter(x => x[1]).length;
  const out = sick < 3 ? [] : Object.keys(PZ_CAT).map(k => {
    const w = C.filter(x => x[0].has(k)), o = C.filter(x => !x[0].has(k)), a = w.filter(x => x[1]).length, c = o.filter(x => x[1]).length;
    if (w.length < 4 || o.length < 4 || a < 3) return null;
    const p1 = a / w.length, p0 = c / o.length; return p1 - p0 >= 0.3 && p1 >= 2 * p0 ? { k, a, w: w.length, c, o: o.length, p: pzFisher(a, w.length - a, c, o.length - c) } : null;
  }).filter(x => x && x.p < 0.05).sort((x, y) => x.p - y.p);
  return { days: ds.length, sick, top: out[0] || null };
}
function pzMatchText(M) {
  const x = M.top;
  if (x) return [`Coincide con: ${PZ_CAT[x.k][0].toLowerCase()}`, `Tuviste molestias ${x.a} de ${x.w} días que lo comiste y ${x.c} de ${x.o} días que no. Es una coincidencia, no una prueba. ${PZ_CAT[x.k][1]}`];
  const L = pzLogs(30), n = {}; L.forEach(([, g]) => (g.sus || []).forEach(k => { n[k] = (n[k] || 0) + 1; })); const k = Object.keys(n).sort((p, q) => n[q] - n[p])[0];   // lo que tú marcas también cuenta
  if (L.length >= 3 && k && GUT_SUSPECTS[k] && n[k] >= 2 && n[k] / L.length >= 0.5) return [`Posible patrón: ${GUT_SUSPECTS[k][0].replace(/^\S+ /, '').toLowerCase()}`, `Lo marcaste como sospecha en ${n[k]} de ${L.length} molestias del último mes. ${GUT_SUSPECTS[k][1]}`];
  return M.sick < 3 ? ['Todavía no hay suficientes registros', `Anota tus molestias y tu comida. Empiezo a comparar con 3 días que tengan las dos cosas${M.sick ? ` (llevas ${M.sick})` : ''}.`]
    : ['Ningún alimento resalta', `Comparé ${M.days} días con comida registrada, ${M.sick} con molestias. Sigue anotando, sobre todo los días buenos.`];
}
const pzLogs = n => { const o = []; for (let i = 0; i < n; i++) { const d = addDays(todayStr(), -i); ((DB.days[d] && DB.days[d].gut) || []).slice().reverse().forEach(g => o.push([d, g])); } return o; };
const pzLogRow = ([d, g]) => `<div class="fr-r"><span><b>${esc((g.sym || []).map(k => GUT_SYMPTOMS[k]).filter(Boolean).join(', '))}</b><small>${esc(shortDate(d))} · ${['', 'leve', 'moderada', 'fuerte'][g.sev] || ''}${(g.sus || []).length ? ' · sospechas de ' + esc(g.sus.map(k => (GUT_SUSPECTS[k] || [''])[0].replace(/^\S+ /, '').toLowerCase()).join(', ')) : ''}</small></span><button class="ghost" data-pzdel="${d}|${g.t}" aria-label="Borrar molestia">${ico('trash-2', 16)}</button></div>`;
function pzBindDel(root, again) {
  $$('[data-pzdel]', root).forEach(b => b.onclick = () => {
    const [d, t] = b.dataset.pzdel.split('|'), e = DB.days[d], i = e.gut.findIndex(g => String(g.t) === t); if (i < 0) return; const x = e.gut.splice(i, 1)[0]; saveData(); again();
    snack('Molestia borrada', 'Deshacer', () => { const y = day(d); y.gut = y.gut || []; y.gut.splice(i, 0, x); saveData(); again(); });
  });
}
/** Anotar una molestia: lo que sentiste basta; lo demás es opcional. */
let PZ_GUT_BACK = null;
openGutForm = function () {
  const back = PZ_GUT_BACK; PZ_GUT_BACK = null; const g = { sym: [], sus: [], sev: 2 }; let ago = 0;
  const t = todayStr(), names = Array.from(new Set(((DB.days[t] && DB.days[t].meals) || []).map(x => String(x.name || '').split(' · ')[0].replace(/ \([^)]*\)$/, '')))).filter(Boolean);
  const chip = (a, k, on, l) => `<button class="chip-btn ${on ? 'on' : ''}" aria-pressed="${on}" data-${a}="${k}">${l}</button>`;
  openModal('', function draw(m) {
    m.innerHTML = `<h3 style="margin-right:44px">¿Qué sentiste?</h3>
      <div class="chips">${Object.keys(GUT_SYMPTOMS).map(k => chip('gs', k, g.sym.includes(k), GUT_SYMPTOMS[k])).join('')}</div>
      <div class="ds-h">¿Qué tan fuerte?</div><div class="seg">${[[1, 'Leve'], [2, 'Moderada'], [3, 'Fuerte']].map(([v, l]) => `<button data-gv="${v}" class="${g.sev === v ? 'on' : ''}">${l}</button>`).join('')}</div>
      <div class="ds-h">¿Cuándo?</div><div class="seg">${[[0, 'Hoy'], [1, 'Ayer']].map(([v, l]) => `<button data-ga="${v}" class="${ago === v ? 'on' : ''}">${l}</button>`).join('')}</div>
      <details class="fr-alt" ${g.sus.length ? 'open' : ''}><summary>Sospecho de algo (opcional)</summary><div class="chips">${Object.keys(GUT_SUSPECTS).map(k => chip('gx', k, g.sus.includes(k), GUT_SUSPECTS[k][0])).join('')}</div></details>
      <p class="small muted" style="margin:0 0 10px">${ago ? 'Lo comparo solo con lo que registraste ayer.' : names.length ? `Lo comparo solo con lo que comiste hoy: ${esc(names.slice(0, 5).join(', ').toLowerCase())}${names.length > 5 ? ' y más' : ''}.` : 'Si registras tu comida de hoy, la comparo sola con tus molestias.'}</p>
      <div class="row"><button class="secondary" id="gf-cancel" style="flex:1">Cancelar</button><button id="gf-save" style="flex:1">Guardar</button></div>`;
    const tog = (arr, k) => { const i = arr.indexOf(k); if (i >= 0) arr.splice(i, 1); else arr.push(k); };
    $$('[data-gs]', m).forEach(b => b.onclick = () => { tog(g.sym, b.dataset.gs); draw(m); });
    $$('[data-gx]', m).forEach(b => b.onclick = () => { tog(g.sus, b.dataset.gx); draw(m); });
    $$('[data-gv]', m).forEach(b => b.onclick = () => { g.sev = Number(b.dataset.gv); draw(m); });
    $$('[data-ga]', m).forEach(b => b.onclick = () => { ago = Number(b.dataset.ga); draw(m); });
    $('#gf-cancel', m).onclick = () => back ? back() : closeModal();
    $('#gf-save', m).onclick = () => {
      if (!g.sym.length) { toast('Elige al menos un síntoma'); return; }
      const d = addDays(todayStr(), -ago), e = day(d), rec = Object.assign({ t: Date.now() - ago * 864e5 }, g); e.gut = (e.gut || []).concat(rec); saveData(); closeModal(); render(currentTab);
      snack('Molestia anotada', 'Deshacer', () => { const y = day(d); y.gut = (y.gut || []).filter(x => x.t !== rec.t); saveData(); render(currentTab); });
    };
  });
};

/* ---------- Preguntas ---------- */
/* [texto, 'now' (hoy mismo) | 'soon' (cita pronto) | 'preg', solo mujeres] */
const PZ_ALARM = [
  ['Dolor fuerte de panza, fiebre, vómito que no para o me cuesta respirar', 'now'],
  ['Panza muy dura y no puedo evacuar ni sacar gases', 'now'],
  ['Sangre al ir al baño, o excremento negro', 'now'],
  ['Bajé de peso sin proponérmelo', 'soon'],
  ['Siento una bolita o un bulto en la panza', 'soon'],
  ['Cambió de repente mi forma de ir al baño y no se quita', 'soon'],
  ['Son molestias nuevas y tengo más de 50 años, o hay cáncer de colon en mi familia', 'soon'],
  ['Llevo 3 semanas o más hinchada casi diario, me lleno muy rápido, me duele la pelvis u orino mucho más', 'soon', 1],
  ['Estoy embarazada o podría estarlo', 'preg', 1]
];
/* clave, pregunta, [respuesta, puntos hinchazón, puntos grasa] */
const PZ_Q = [
  ['day', '¿Cómo cambia tu panza en el día?', [['Amanece plana y crece', 3, 0], ['Unos días sí y otros no', 2, 0], ['Está igual todo el día', 0, 3]]],
  ['feel', '¿Cómo se siente?', [['Tensa o con presión', 2, 0], ['Blanda, la puedo pellizcar', 0, 2], ['No sé', 0, 0]]],
  ['gas', '¿Tienes gases o pesadez después de comer?', [['Seguido', 2, 0], ['A veces', 1, 0], ['Casi nunca', 0, 1]]],
  ['bath', '¿Cómo vas al baño?', [['Menos de 3 veces por semana o con esfuerzo', 2, 0], ['Normal', 0, 0], ['Suelto seguido', 1, 0]]],
  ['since', '¿Cómo empezó?', [['Poco a poco, en meses o años', 0, 2], ['Hace unos días o semanas', 1, 0]]]
];
const pzQs = () => pzF() ? PZ_Q.concat([['cyc', '¿Te pasa sobre todo antes de tu regla?', [['Sí', 1, 0], ['No', 0, 0], ['No aplica', 0, 0]]]]) : PZ_Q;
/** → 'gut' | 'fat' | 'both' | 'none' (función pura; ratio = cintura ÷ estatura o null). */
function pzScore(a, ratio) {
  let g = 0, f = 0; pzQs().forEach(([k, , o]) => { const x = o[a[k]]; if (x) { g += x[1]; f += x[2]; } });
  if (ratio != null) f += ratio >= 0.5 ? 2 : ratio < 0.45 ? -2 : 0;
  if (g >= 4 && f >= 4) return 'both'; if (g < 3 && f < 3) return 'none'; return g === f ? 'both' : g > f ? 'gut' : 'fat';
}

function openPanza(back) {
  pzTick(); const l = DB.profile.pz && DB.profile.pz.last;
  if (l && l.kind !== 'doc' && daysBetween(l.date, todayStr()) <= 60) return pzResult(back);
  pzAlarm(back);
}
const pzExit = back => { if (back) back(); else { closeModal(); render(currentTab); } };
function pzAlarm(back) {
  const on = new Set(), L = PZ_ALARM.filter(x => !x[2] || pzF());
  openModal(`<div class="pz"><div class="hx-eyebrow">¿GRASA O HINCHAZÓN?</div><h3 style="margin:2px 44px 4px 0">Primero, ¿te pasa algo de esto?</h3>
    <p class="small muted" style="margin-top:0">Marca lo que aplique. Son señales que debe ver un médico, no una app.</p>
    <div class="pz-ck">${L.map((x, i) => `<button data-pza="${i}" aria-pressed="false"><i>${ico('check', 14)}</i><span>${esc(x[0])}</span></button>`).join('')}</div>
    <button class="block" id="pz-go">Nada de esto</button><button class="ghost block" id="pz-x">← Volver</button></div>`, m => {
    m.scrollTop = 0;
    $$('[data-pza]', m).forEach(b => b.onclick = () => { const i = Number(b.dataset.pza), v = !on.has(i); if (v) on.add(i); else on.delete(i); b.classList.toggle('on', v); b.setAttribute('aria-pressed', v); $('#pz-go', m).textContent = on.size ? 'Continuar' : 'Nada de esto'; });
    $('#pz-go', m).onclick = () => on.size ? pzDoc([...on].map(i => L[i]), back) : pzAsk(back);
    $('#pz-x', m).onclick = () => pzExit(back);
  });
}
function pzDoc(xs, back) {
  const now = xs.some(x => x[1] === 'now'), preg = !now && xs.every(x => x[1] === 'preg');
  pzSt().last = { date: todayStr(), kind: 'doc' }; saveData();
  openModal(`<div class="pz"><h3 style="margin:0 44px 8px 0">${now ? 'Que te vea un médico hoy' : preg ? 'Mejor con tu médico' : 'Haz una cita pronto'}</h3>
    <div class="rq-box">${ico('stethoscope', 20)}<span><b>${preg ? 'En el embarazo no toca bajar de peso ni quitar alimentos por tu cuenta.' : 'Marcaste:'}</b>${preg ? '<small>Si no sabes si lo estás, empieza por una prueba. Después, tu médico te dice qué comer y cómo entrenar.</small>' : xs.map(x => `<small>• ${esc(x[0])}</small>`).join('')}</span></div>
    ${preg ? '' : `<p class="small">Muchas veces la causa es sencilla, pero hay que revisarla. ${now ? 'Si el dolor es muy fuerte o te cuesta respirar, ve a urgencias.' : 'Lleva anotado desde cuándo te pasa y qué comes.'}</p>`}
    <p class="small muted">Por eso no te propongo cambios de comida ni de ejercicio.</p>
    <button class="block" id="pz-ok">Entendido</button><button class="ghost block" id="pz-x">← Volver</button></div>`, m => { m.scrollTop = 0; $('#pz-ok', m).onclick = () => { closeModal(); render(currentTab); }; $('#pz-x', m).onclick = () => pzAlarm(back); });
}
function pzAsk(back) {
  const Q = pzQs(), a = {}; let i = 0;
  const draw = () => openModal(`<div class="pz"><div class="hx-eyebrow">PREGUNTA ${i + 1} DE ${Q.length}</div><h3 style="margin:2px 44px 12px 0">${esc(Q[i][1])}</h3>
    <div class="pz-op">${Q[i][2].map(([l], k) => `<button class="secondary block${a[Q[i][0]] === k ? ' on' : ''}" data-pzo="${k}">${esc(l)}</button>`).join('')}</div>
    <button class="ghost block" id="pz-b">← ${i ? 'Anterior' : 'Volver'}</button></div>`, m => {
    $$('[data-pzo]', m).forEach(b => b.onclick = () => { a[Q[i][0]] = Number(b.dataset.pzo); if (++i < Q.length) return draw(); const R = pzRatio(); pzSt().last = { date: todayStr(), kind: pzScore(a, R && R.old <= 90 ? R.r : null), a }; saveData(); pzResult(back); });
    $('#pz-b', m).onclick = () => { if (i) { i--; draw(); } else pzAlarm(back); };
  });
  draw();
}

/* ---------- Camino 1 · Grasa: qué revisar en tus datos ---------- */
const pzStrength = (a, b) => new Set(DB.lifts.filter(l => l.date >= a && l.date <= b).map(l => l.date)).size;
const pzCardio = (a, b) => { let s = 0; const m = trLoads().m; frRange(a, b).forEach(d => { if (m[d]) s += m[d].aer; }); return s; };
const pzWeeks = (a, b) => (daysBetween(a, b) + 1) / 7;
const pzMid = v => Math.round(v / 5) * 5;
function pzFatDiag() {
  const t = todayStr(), a = addDays(t, -27), C = [], put = (k, n, st, d, fix) => C.push({ k, n, st, d, fix: fix || null }), R = pzRatio(), lose = pzCanLose(), def = isCutting(), vol = DB.profile.phase === 'volumen';
  // 1 · Comida y peso
  const T = tpTrend(21), p = T && T.span >= 13 ? T.pctWeek : null, tg = targets(), kg = currentWeight() || 70, floor = Math.max(pzF() ? 1200 : 1500, nBmr(DB.profile.sex, kg, Number(DB.profile.height) || 170, Number(DB.profile.age) || 30));
  const logged = frRange(addDays(t, -14), addDays(t, -1)).filter(d => nIntake(d)).length, go = { act: 'phase', t: 'Cambia tu fase a definición', d: 'La cintura baja cuando comes un poco menos de lo que gastas. FIERRO calcula cuánto y cuida tu proteína.', btn: 'Ver mis fases' };
  if (!lose) put('food', 'Comida y peso', 'ok', pzAdult() ? 'Con tu peso y tu cintura no te conviene bajar más.' : 'A tu edad no toca hacer dieta para bajar: comer bien y moverte es suficiente.');
  else if (p == null) put('food', 'Comida y peso', 'none', 'Me faltan pesos. Pésate 3 o 4 veces por semana durante 2 semanas.');
  else if (p < -1.05) put('food', 'Comida y peso', 'bad', `Bajas ${fmt(-p, 1)} % de tu peso por semana: muy rápido, y ahí también se va músculo.`, { act: 'kcal', n: 150, p: 'comer 150 kcal más al día', t: 'Come 150 kcal más al día', d: 'Bajar entre 0.5 y 1 % por semana cuida tu músculo.' });
  else if (def && p > -0.2) put('food', 'Comida y peso', 'bad', `Estás en definición y tu peso casi no baja (${p > 0 ? '+' : ''}${fmt(p, 1)} % por semana).`, logged < 10 ? { act: 'log', p: 'registrar tu comida casi diario', t: 'Registra tu comida 6 días por semana', d: `Anotaste ${logged} de los últimos 14 días. Antes de bajar calorías hay que saber cuánto comes.` }
    : tg.kcal - 150 >= floor ? { act: 'kcal', n: -150, p: 'comer 150 kcal menos al día', t: 'Come 150 kcal menos al día', d: 'Un ajuste chico. Tu proteína se queda igual.' } : null);
  else if (p <= -0.2) put('food', 'Comida y peso', 'ok', `Bajas ${fmt(-p, 1)} % por semana: buen ritmo. Sigue igual.`);
  else if (vol) put('food', 'Comida y peso', 'mid', 'Estás en volumen: es normal que la cintura suba un poco.', go);
  else put('food', 'Comida y peso', R && R.r < 0.5 ? 'ok' : 'mid', 'Tu peso está estable. Así la cintura baja muy lento.', R && R.r < 0.5 ? null : go);
  // 2 · Cardio
  const c = Math.round(pzCardio(a, t) / 4), G = c < 45 ? 90 : Math.min(150, Math.ceil((c + 40) / 10) * 10), st = frRange(a, t).map(d => DB.days[d] && DB.days[d].steps).filter(Boolean), sp = st.length >= 7 ? Math.round(avgOfArr(st) / 100) * 100 : null;
  const fc = { act: 'aer', n: G, p: `llegar a ${G} minutos de cardio por semana`, t: G === 90 ? 'Camina 30 minutos, 3 días por semana' : `Llega a ${G} minutos de cardio por semana`, d: 'A paso rápido: puedes hablar, pero no cantar. Cuenta caminar, bici, nadar o correr. La meta es llegar poco a poco a 150.' };
  const cw = c ? `Haces unos ${pzMid(c) || c} minutos por semana` : 'No tienes cardio registrado en 4 semanas';
  if (c >= 145) put('aer', 'Cardio', 'ok', `${cw}: llegas a los 150 recomendados.`);
  else if (sp && sp >= 8000) put('aer', 'Cardio', 'ok', `Caminas unos ${sp.toLocaleString('es-MX')} pasos al día.`);
  else put('aer', 'Cardio', c < 75 ? 'bad' : 'mid', `${cw}. Desde 150 minutos la cintura baja más.`, fc);
  // 3 · Fuerza
  const s = pzStrength(a, t) / 4;
  if (s >= 1.75) put('str', 'Fuerza', 'ok', `Entrenas ${pzN(Math.round(s * 2) / 2)} días por semana: eso cuida tu músculo mientras bajas.`);
  else put('str', 'Fuerza', 'bad', s ? `Entrenas menos de 2 días por semana.` : 'No hay entrenos de fuerza en 4 semanas.', { act: 'str', p: 'entrenar fuerza 2 días por semana', t: 'Entrena fuerza 2 días por semana', d: 'Todo el cuerpo y con ejercicios grandes. Así lo que bajas es grasa y no músculo.' });
  // 4 · Sueño y estrés
  const S = frSleep(addDays(t, -20), t), sl = avgOfArr(S), E = frRec('stress', addDays(t, -20), t), er = avgOfArr(E), fs = { act: 'sleep', p: 'dormir 7 horas o más', t: 'Duerme 7 horas o más', d: 'Dormir poco da más hambre y hace más difícil bajar. Prueba acostarte 30 minutos antes.' };
  if (S.length >= 4 && sl < 6.95) put('rest', 'Sueño y estrés', sl < 6.5 ? 'bad' : 'mid', `Duermes ${pzN(sl)} h en promedio (${S.length} noches anotadas).`, fs);
  else if (E.length >= 4 && er >= 3.5) put('rest', 'Sueño y estrés', 'mid', `Tu estrés promedia ${pzN(er)} de 5.`, PZ_BR_FIX());
  else if (S.length >= 4) put('rest', 'Sueño y estrés', 'ok', `Duermes ${pzN(sl)} h en promedio.`);
  else put('rest', 'Sueño y estrés', 'none', 'Me faltan noches anotadas. Se anotan en el chequeo.');
  // 5 · Fibra
  const F = pzFib(addDays(t, -14), addDays(t, -1)), fg = pzFibGoal(), fa = avgOfArr(F), add = Math.max(5, Math.min(10, Math.round(fg - fa)));
  if (F.length < 4) put('fib', 'Fibra', 'none', 'Faltan días con dato de fibra. Muchos platillos y restaurantes no lo publican.');
  else if (fa < fg * 0.85) put('fib', 'Fibra', fa < fg * 0.55 ? 'bad' : 'mid', `Comes unos ${Math.round(fa)} g al día; tu meta es ${fg}.`, { act: 'fib', n: Math.round(fa + add), p: `sumar ${add} g de fibra al día`, t: `Suma ${add} g de fibra al día`, d: 'Media taza de frijoles da 7 g, una pera 5 y una cucharada de chía 4. Llena más con menos calorías. Súbela poco a poco.' });
  else put('fib', 'Fibra', 'ok', `Comes unos ${Math.round(fa)} g al día. Tu meta es ${fg}.`);
  // 6 · Alcohol, solo si hay algo que decir
  const al = frAlc(a, t); if (al >= 6) put('alc', 'Alcohol', al >= 10 ? 'bad' : 'mid', `Tomaste ${al} de los últimos 28 días.`, { act: 'alc', p: 'tomar alcohol como máximo 1 día por semana', t: 'Alcohol: máximo 1 día por semana', d: 'Trae muchas calorías que no llenan. Marca los días que tomes para poder comparar.' });
  // Con un ritmo demasiado rápido no se proponen más recortes ni más cardio
  if (p != null && p < -1.05) C.forEach(x => { if (x.fix && x.k === 'aer') x.fix = null; });
  const no = (pzSt().hist || []).filter(h => h.res === 'no' && h.end >= addDays(t, -56)); C.forEach(x => { if (x.fix && no.some(h => h.act === x.fix.act)) { x.st = 'tried'; x.d += ' Ya lo probaste y tu cintura no cambió.'; x.fix = null; } });
  const top = C.find(x => x.st === 'bad' && x.fix) || C.find(x => x.st === 'mid' && x.fix) || null;
  return { checks: C, top, lose, R };
}

/* ---------- Camino 2 · Hinchazón: pasos en orden ---------- */
const PZ_BR_FIX = () => ({ act: 'br', p: 'respirar 5 minutos al día', t: 'Respira 5 minutos al día', d: 'Lento y con la panza. Ayuda a relajar el abdomen y el estrés. FIERRO te guía.', btn2: 'Respirar ahora' });
function pzGutSteps() {
  const l = pzSt().last, a = (l && l.a) || {}, M = pzMatch(), x = M.top, S = [];
  if (a.bath === 0) S.push({ act: 'bath', p: 'caminar diario y tomar tu agua', t: 'Camina 30 minutos al día y llega a tu meta de agua', d: 'Ir poco al baño es de las causas más comunes de hinchazón. Si comes poca fibra, súbela despacio: de golpe da más gases.' });
  S.push({ act: 'eat', p: 'comer despacio y sin bebidas con gas', t: 'Come despacio, al menos 20 minutos', d: 'Mastica bien y haz porciones más chicas. Mientras lo pruebas, deja refrescos, agua mineral, chicles y dulces sin azúcar.' });
  if (x && PZ_CAT[x.k][2]) S.push({ act: 'food', k: x.k, p: `comer menos ${PZ_CAT[x.k][2]}`, t: `Dos semanas con menos ${PZ_CAT[x.k][2]}`, d: `${PZ_CAT[x.k][1]} Si no cambia nada, regrésalo: no hace falta quitarlo.` });
  S.push(PZ_BR_FIX());
  const H = (pzSt().hist || []).filter(h => h.kind === 'gut' && h.end >= addDays(todayStr(), -84)), tried = s => H.some(h => h.act === s.act && (h.k || null) === (s.k || null) && h.res !== 'stop');
  S.forEach(s => { s.tried = tried(s); });
  return { steps: S, top: S.find(s => !s.tried) || null, M, wheat: !!(x && x.k === 'tri') };
}

/* ---------- Un cambio a la vez ---------- */
function pzVal(c, a, b) {
  const w = pzWeeks(a, b), k = c.act;
  if (k === 'aer') return pzCardio(a, b) / w; if (k === 'str') return pzStrength(a, b) / w; if (k === 'alc') return frAlc(a, b) / w;
  if (k === 'sleep') { const s = frSleep(a, b); return s.length >= 3 ? avgOfArr(s) : null; } if (k === 'fib') { const f = pzFib(a, b); return f.length >= 4 ? avgOfArr(f) : null; }
  if (k === 'log') return frRange(a, b).filter(d => nIntake(d)).length / w; if (k === 'br') return frRange(a, b).filter(d => DB.days[d] && DB.days[d].breath).length / w;
  return null;
}
const PZ_OK = { aer: (v, c) => v >= c.n * 0.8, str: v => v >= 1.7, alc: v => v <= 1.3, sleep: v => v >= 6.8, fib: (v, c) => v >= c.n * 0.85, log: v => v >= 5, br: v => v >= 4 };
const pzDone = c => { const f = PZ_OK[c.act]; if (!f) return true; const v = pzVal(c, c.start, addDays(todayStr(), -1)); return v == null ? null : f(v, c); };
const pzGutDays = (a, b) => frRange(a, b).filter(pzSym).length;
function pzStart(fix, kind, back) {
  const t = todayStr(), snap = JSON.stringify([DB.profile, DB.nutri || null]), st = pzSt(); if (frCur()) frEnd('stop', true); if (st.cur) pzEnd('stop');
  const n = kind === 'gut' ? PZ_GUT_DAYS : PZ_FAT_DAYS, w = pzWaists(), l = w[w.length - 1], c = st.cur = { id: uid(), kind, act: fix.act, k: fix.k || null, n: fix.n || 0, p: fix.p, t: fix.t, start: t, end: addDays(t, n), w0: l && daysBetween(l.date, t) <= 14 ? l.waist : null, site: l ? pzSiteOf(l) : null, g0: pzGutDays(addDays(t, -13), t) };
  delete st.news;
  if (c.act === 'kcal') { if (nOn()) nApply(c.n, ['¿Grasa o hinchazón?']); else { const g = targets(); Object.assign(DB.profile, { autoMacros: false, kcal: g.kcal + c.n, protein: g.protein, fatG: DB.profile.fatG || null }); } }
  saveData(); closeModal(true); render(currentTab);
  snack(`En marcha hasta el ${shortDate(c.end)}. Ahí vemos si cambió algo.`, 'Deshacer', () => { const [p, x] = JSON.parse(snap); DB.profile = p; if (x) DB.nutri = x; else delete DB.nutri; saveData(); if (typeof tpSync === 'function') tpSync(); render(currentTab); });
}
function pzEnd(res, x) {
  const st = pzSt(), c = st.cur; if (!c) return null;
  if (res === 'stop' && c.act === 'kcal') { if (nOn()) nApply(-c.n, ['Dejaste la prueba de cintura']); else DB.profile.kcal = Math.max(pzF() ? 1200 : 1500, (DB.profile.kcal || 0) - c.n); }
  const h = Object.assign({ kind: c.kind, act: c.act, k: c.k, p: c.p, start: c.start, end: todayStr(), res }, x); st.hist = (st.hist || []).concat(h).slice(-30); st.cur = null; if (res !== 'stop') st.news = h; saveData(); return h;
}
/** Grasa: se cierra sola cuando hay una cintura nueva al final. Hinchazón: la cierras tú con una respuesta. */
function pzTick() {
  const c = pzCur(); if (!c || c.kind !== 'fat') return; const t = todayStr(); if (t < c.end) return;
  const w = pzWaistsAll().filter(m => pzSiteOf(m) === (c.site || pzSite())), base = c.w0 != null ? c.w0 : (w.find(m => m.date >= c.start && m.date <= addDays(c.start, 10)) || {}).waist, last = w.filter(m => m.date >= addDays(c.end, -5)).pop();
  if (base == null || !last) { if (daysBetween(c.end, t) > 14) pzEnd('nodata'); return; }
  const dl = Math.round((last.waist - base) * 10) / 10, ok = pzDone(c); pzEnd(dl <= -1 ? 'ok' : ok === true ? 'no' : 'skip', { d: dl });
}
/** ¿La prueba terminó y falta algo de tu parte? */
const pzDue = () => { const c = pzCur(); return !!c && todayStr() >= c.end; };
function pzNewsText(h) {
  if (h.kind === 'gut') return h.res === 'ok' ? ['Mejoró', `Probaste ${h.p} y te sientes mejor. Quédate con ese hábito.`] : h.res === 'worse' ? ['Empeoró', 'Deja ese cambio. Si sigue así unos días, coméntalo con tu médico.'] : ['Sigue igual', `Probaste ${h.p}. Pasamos al siguiente paso.`];
  const d = h.d == null ? '' : h.d < 0 ? `bajó ${pzN(-h.d)} cm` : h.d > 0 ? `subió ${pzN(h.d)} cm` : 'mide igual';
  return h.res === 'ok' ? ['Vas bien', `Tu cintura ${d} mientras probabas ${h.p}. Sigue así.`] : h.res === 'no' ? ['Con eso no bastó', `Hiciste el cambio (${h.p}) y tu cintura ${d}. Pasamos a lo siguiente.`]
    : h.res === 'skip' ? ['Todavía no se sabe', `Tu cintura ${d}, pero no veo en tus registros que el cambio se hiciera. La idea era ${h.p}.`] : ['Faltaron medidas', 'Sin cintura al principio y al final no puedo comparar.'];
}
const pzNews = h => { const [a, b] = pzNewsText(h); return `<div class="fr-news ${h.res}">${ico(h.res === 'ok' ? 'check' : 'info', 18)}<span><b>${a}</b><small>${esc(b)}</small></span></div>`; };
function pzCurBox() {
  const c = pzCur(); if (!c) return ''; const n = daysBetween(c.start, c.end), d = Math.min(n, daysBetween(c.start, todayStr()) + 1), due = pzDue();
  const how = c.act === 'br' ? '<button class="block" data-pzbr>Respirar ahora</button>' : '';
  if (due && c.kind === 'gut') return `<div class="tp-prop">${ico('timer', 20)}<span><b>¿Cómo va tu hinchazón?</b><small>Terminaron las 2 semanas de ${esc(c.p)}. ${c.g0 || pzGutDays(c.start, todayStr()) ? `Anotaste molestias ${pzGutDays(addDays(todayStr(), -13), todayStr())} días; antes, ${c.g0}.` : ''}</small><div class="seg" style="margin-top:8px">${[['ok', 'Mejor'], ['no', 'Igual'], ['worse', 'Peor']].map(([k, l]) => `<button data-pzr="${k}">${l}</button>`).join('')}</div></span></div>`;
  if (due) return `<div class="tp-prop">${ico('ruler', 20)}<span><b>Mide tu cintura</b><small>Terminaron las 4 semanas de ${esc(c.p)}. Con la medida te digo si cambió.</small><button class="block" data-pzm>Medirme ahora</button></span></div>`;
  return `<div class="tp-prop">${ico('timer', 20)}<span><b>Estás probando: ${esc(c.p)}</b><small>Día ${d} de ${n}. El ${esc(shortDate(c.end))} vemos si cambió algo.</small>${c.kind === 'fat' && c.w0 == null && !pzWaistsAll().some(m => m.date >= c.start) ? '<button class="block" data-pzm>Medir mi cintura para comparar</button>' : ''}${how}<button class="secondary block" data-pzstop>Dejar de probar</button></span></div>`;
}
function pzBindCur(root, again) {
  $$('[data-pzstop]', root).forEach(b => b.onclick = () => { pzEnd('stop'); toast('Listo: ya no lo estás probando'); again(); });
  $$('[data-pzr]', root).forEach(b => b.onclick = () => { pzEnd(b.dataset.pzr); again(); });
  $$('[data-pzm]', root).forEach(b => b.onclick = () => openMeasureForm()); $$('[data-pzbr]', root).forEach(b => b.onclick = () => openBreath(again));
}

/* ---------- Resultado ---------- */
const PZ_KIND = { gut: 'Parece más hinchazón', fat: 'Parece más grasa', both: 'Parece un poco de las dos', none: 'No es claro todavía' };
let PZ_TAB = null;
function pzResult(back) {
  const st = pzSt(), l = st.last, k = l.kind, tab = k === 'both' ? PZ_TAB || 'gut' : k, again = () => pzResult(back), c = pzCur(), h = st.news, a = l.a || {}; let body = '', fix = null, kind = tab;
  const other = c && c.kind !== tab ? `<small>Ya estás probando ${esc(c.p)}. Uno a la vez: así sabemos cuál sirvió.</small>` : frCur() && !c ? `<small>Ya estás probando un cambio en ${esc(frCur().ex)}. Uno a la vez.</small>` : '', mine = c && c.kind === tab;
  const box = f => `<div class="tp-prop">${ico('target', 20)}<span><em class="fr-k">Empieza por aquí</em><b>${esc(f.t)}</b><small>${esc(f.d)}</small>${other}<button class="block" id="pz-try">${f.act === 'phase' ? f.btn : other ? 'Cambiar a esta prueba' : `Probar ${tab === 'gut' ? 2 : 4} semanas`}</button>${f.btn2 ? `<button class="secondary block" data-pzbr>${f.btn2}</button>` : ''}</span></div>`;
  if (tab === 'gut') {
    const G = pzGutSteps(), [mt, md] = pzMatchText(G.M); fix = G.top;
    body = `<p class="small muted" style="margin:0 0 10px">La hinchazón cambia en horas o de un día a otro. La grasa no.</p>${mine ? pzCurBox() : fix ? box(fix) : `<div class="tp-prop">${ico('stethoscope', 20)}<span><b>Ya probaste los pasos</b><small>Si la hinchazón sigue, un médico o nutriólogo puede buscar una intolerancia. No quites más alimentos por tu cuenta.</small></span></div>`}
      ${a.cyc === 0 ? '<p class="small">Hincharse unos días antes de la regla es común y suele quitarse sola cuando empieza.</p>' : ''}${a.bath === 2 ? '<p class="small">Si llevas más de 4 semanas yendo suelto seguido, coméntalo con tu médico.</p>' : ''}
      <div class="ds-h">Los pasos</div><div class="fr-l">${G.steps.map((s, i) => `<div class="fr-r ${s.tried ? 'ok' : ''}">${ico(s.tried ? 'check' : c && c.act === s.act ? 'timer' : 'minus', 17)}<span><b>${i + 1}. ${esc(s.t)}</b>${s.tried ? '<small>Ya lo probaste.</small>' : ''}</span></div>`).join('')}</div>
      <div class="ds-h">Tus molestias y tu comida</div><div class="rq-box">${ico('utensils', 20)}<span><b>${esc(mt)}</b><small>${esc(md)}</small><button class="linkish" id="pz-gut">Anotar una molestia</button></span></div>
      <p class="small muted">Si dura más de 4 semanas aunque hagas los cambios, o empeora, ve al médico.</p>`;
  } else if (tab === 'fat') {
    const D = pzFatDiag(), R = D.R; fix = D.top && D.top.fix;
    body = `<p class="small muted" style="margin:0 0 10px">No se puede elegir de dónde se quita la grasa. Baja en todo el cuerpo y la cintura lo muestra en 8 a 12 semanas.</p>${mine ? pzCurBox() : fix ? box(fix) : `<div class="tp-prop">${ico('shield', 20)}<span><b>${D.lose ? 'Vas bien' : 'No te conviene bajar más'}</b><small>${D.lose ? 'Con tus datos no veo nada urgente que cambiar. Sigue y mídete cada 2 a 4 semanas.' : 'Si quieres marcar más el abdomen, lo que ayuda es ganar músculo y comer suficiente.'}</small></span></div>`}
      ${pzRatioCard()}${R && R.r < 0.5 && D.lose ? '<p class="small">Tu cintura ya está en rango. Bajarla más es cosa de gusto, no de salud.</p>' : ''}
      <div class="ds-h">Lo que revisé</div><div class="fr-l">${D.checks.map(frRow).join('')}</div>`;
  } else body = `<p class="small">Tus respuestas no apuntan claro a ninguna de las dos. Haz esta prueba 3 días:</p><div class="tp-rules"><div><b>Mide tu cintura al despertar y otra vez en la noche</b><small>Si en la noche mide bastante más, es hinchazón. Si mide casi igual, es más bien grasa.</small></div></div>${pzRatioCard()}`;
  openModal(`<div class="pz"><div class="hx-eyebrow">¿GRASA O HINCHAZÓN?</div><h3 style="margin:2px 44px 6px 0">${PZ_KIND[k]}</h3>${h ? pzNews(h) : ''}
    ${k === 'both' ? `<div class="seg" style="margin-bottom:10px"><button data-pzt="gut" class="${tab === 'gut' ? 'on' : ''}">Hinchazón</button><button data-pzt="fat" class="${tab === 'fat' ? 'on' : ''}">Grasa</button></div>` : ''}${body}
    <p class="small muted">Es una pista con lo que contestaste el ${esc(shortDate(l.date))}, no un diagnóstico.</p>
    <button class="ghost block" id="pz-re">Contestar de nuevo</button><button class="ghost block" id="pz-x">← Volver</button></div>`, m => {
    m.scrollTop = 0; if (h) { delete st.news; saveData(); }
    const go = $('#pz-try', m); if (go) go.onclick = () => fix.act === 'phase' ? (closeModal(), nutTab = 'estr', showTab('food')) : pzStart(fix, kind, back);
    $$('[data-pzt]', m).forEach(b => b.onclick = () => { PZ_TAB = b.dataset.pzt; again(); }); pzBindCur(m, again); pzBindHow(m, again);
    const gu = $('#pz-gut', m); if (gu) gu.onclick = () => { PZ_GUT_BACK = again; openGutForm(); };
    $('#pz-re', m).onclick = () => pzAlarm(back); $('#pz-x', m).onclick = () => pzExit(back);
  });
}

/* ---------- Respiración guiada ---------- */
const PZ_IN = 4, PZ_OUT = 6;   // 6 respiraciones por minuto, con la salida más larga
let PZ_BR = null;
function pzBrStop() { if (PZ_BR) { clearInterval(PZ_BR); PZ_BR = null; keepScreenOn(false); } }
function openBreath(back, m0) {   // m0: antes de entrenar, un minuto basta (58.0)
  let min = m0 || (DB.profile.pz && DB.profile.pz.brMin) || 5;
  const intro = () => { pzBrStop(); openModal(`<div class="pz"><h3 style="margin:0 44px 4px 0">Respiración guiada</h3>
    <p class="small muted" style="margin-top:0">Entra aire por la nariz ${PZ_IN} segundos y sale por la boca ${PZ_OUT}. Pon una mano en la panza: esa es la que se mueve, no el pecho.</p>
    <div class="seg" style="margin:6px 0 12px">${(m0 ? [1, 3, 5] : [3, 5, 10]).map(v => `<button data-brm="${v}" class="${v === min ? 'on' : ''}">${v} min</button>`).join('')}</div>
    <button class="block" id="br-go">Empezar</button><p class="small muted">Baja el estrés del momento y relaja el abdomen. No quema grasa. Si te mareas, para y respira normal.</p><button class="ghost block" id="br-x">← Volver</button></div>`, m => {
      $$('[data-brm]', m).forEach(b => b.onclick = () => { min = Number(b.dataset.brm); if (!m0) { pzSt().brMin = min; saveData(); } intro(); }); $('#br-go', m).onclick = run; $('#br-x', m).onclick = () => pzExit(back);
    }); };
  const run = () => openModal(`<div class="pz pz-br"><div class="pz-circ" id="br-c"><span><b id="br-w">Prepárate</b><small id="br-n"></small></span></div><p id="br-t" class="small muted"></p><button class="secondary block" id="br-end">← Terminar</button></div>`, m => {
    const t0 = Date.now() + 3000, tot = min * 60, cyc = PZ_IN + PZ_OUT; let ph = null; keepScreenOn(true); pzBrStop(); keepScreenOn(true);
    const save = s => { const n = Math.round(s / 60); if (n < 1) return false; const e = day(todayStr()); e.breath = (e.breath || 0) + n; saveData(); return n; };
    const fin = () => { const s = Math.min(tot, (Date.now() - t0) / 1000), n = save(s); pzBrStop(); if (s >= tot - 1) { vibrate(200); openModal(`<div class="pz"><h3 style="margin-right:44px">Listo</h3><p>${n === 1 ? '1 minuto' : n + ' minutos'} de respiración. ${m0 ? 'Cabeza fría. A entrenar.' : '¿Notas la panza más suelta?'}</p><button class="block" id="br-ok">← Cerrar</button></div>`, x => { $('#br-ok', x).onclick = () => pzExit(back); }); } else { if (n) toast(`${n} min guardados`); pzExit(back); } };
    const tick = () => {
      const c = $('#br-c'); if (!c || !c.isConnected) { const s = (Date.now() - t0) / 1000; save(Math.min(tot, s)); return pzBrStop(); }   // cerraste la hoja: se guarda lo que hiciste
      const s = (Date.now() - t0) / 1000; if (s >= tot) return fin(); if (s < 0) { $('#br-n').textContent = Math.ceil(-s); return; }
      const x = s % cyc, inn = x < PZ_IN; if (inn !== ph) { ph = inn; c.style.transitionDuration = (inn ? PZ_IN : PZ_OUT) + 's'; c.classList.toggle('in', inn); $('#br-w').textContent = inn ? 'Entra aire' : 'Suelta'; vibrate(inn ? 40 : 20); }
      $('#br-n').textContent = Math.ceil(inn ? PZ_IN - x : cyc - x); $('#br-t').textContent = 'Quedan ' + mmss(Math.max(0, Math.ceil(tot - s)));
    };
    PZ_BR = setInterval(tick, 200); tick(); $('#br-end', m).onclick = fin;
  });
  intro();
}

/* ---------- Progreso → Cuerpo → Panza ---------- */
function pzFibHtml() {
  const t = todayStr(), ds = frRange(addDays(t, -6), t).map(d => [d, pzFibDay(d)]), g = pzFibGoal(), T = ds[6][1], any = ds.some(x => x[1].n);
  const note = T.n ? `Hoy llevas ${T.nk ? Math.round(T.g) : 0} g${T.nk < T.n ? ' o más' : ''} de ${g}.${T.nk < T.n ? ` Falta el dato de ${T.n - T.nk} de ${T.n} alimentos.` : ''}` : any ? 'Hoy no hay comida registrada.' : 'Registra tu comida y aquí verás tu fibra.', mx = Math.max(g, ...ds.map(x => x[1].g));
  return `<div class="pz-w"><div class="pz-t"><b>Fibra</b><em>meta ${g} g</em></div>${any ? `<div class="pz-fib" role="img" aria-label="Fibra de los últimos 7 días">${ds.map(([d, x]) => `<span><u><i class="${x.n && x.share < 0.7 ? 'part' : ''}" style="height:${Math.round(x.g / mx * 100)}%"></i></u><b>${x.nk ? Math.round(x.g) : '–'}</b><small>${WEEKDAYS[weekdayIdx(d)].slice(0, 1)}</small></span>`).join('')}</div>` : ''}
    <small>${note}</small>${ds.some(x => x[1].n && x[1].share < 0.7) ? '<small>Con “–” o barra clara faltan datos de ese día. Restaurantes y platillos casi nunca publican la fibra.</small>' : ''}</div>`;
}
function pzView(el) {
  pzTick(); const L = pzLogs(30), M = pzMatch(), [mt, md] = pzMatchText(M), c = pzCur(), h = pzSt().news, l = pzSt().last, again = () => { if (el.isConnected) keepScroll(() => renderProgress()); };
  const br = frRange(addDays(todayStr(), -6), todayStr()).reduce((a, d) => a + ((DB.days[d] && DB.days[d].breath) || 0), 0);
  el.innerHTML = `<div class="pz">${h ? pzNews(h) : ''}${c ? pzCurBox() : ''}
    <div class="kit-list" style="margin-bottom:12px"><button class="kit-item" id="pz-open">${ico('search', 20)}<span class="grow"><b>¿Grasa o hinchazón?</b><small>${l && PZ_KIND[l.kind] ? `${PZ_KIND[l.kind]} · ${esc(shortDate(l.date))}` : 'Unas preguntas y un solo cambio para probar'}</small></span>${ico('chevron-right', 16)}</button></div>
    ${pzRatioCard()}${pzFibHtml()}
    <div class="ds-h">Molestias <span class="ds-h-r">${L.length ? `${L.length} en 30 días` : ''}</span></div>
    <div class="rq-box">${ico('utensils', 20)}<span><b>${esc(mt)}</b><small>${esc(md)}</small></span></div>
    <button class="secondary block" id="pz-gut">Anotar una molestia</button>${L.length ? `<details class="fr-alt"><summary>Ver mis registros</summary><div class="fr-l">${L.slice(0, 12).map(pzLogRow).join('')}</div></details>` : ''}
    <div class="kit-list" style="margin-top:10px"><button class="kit-item" id="pz-brg">${ico('wind', 20)}<span class="grow"><b>Respiración guiada</b><small>${br ? `${br} min esta semana` : 'Para la panza tensa o el estrés'}</small></span>${ico('chevron-right', 16)}</button></div></div>`;
  if (h) { delete pzSt().news; saveData(); }
  $('#pz-open', el).onclick = () => openPanza(); $('#pz-gut', el).onclick = () => openGutForm(); $('#pz-brg', el).onclick = () => openBreath();
  pzBindCur(el, again); pzBindHow(el); pzBindDel(el, again);
}
function pzGoView() { closeModal(true); progSec = 'cuerpo'; progSub.cuerpo = 'panza'; progMode = 'panza'; progLast = 'panza'; showTab('progress'); const s = $('[data-psec="cuerpo"]'); if (s) s.scrollIntoView({ block: 'start' }); }

/* ---------- Enlaces con lo que ya existía ---------- */
if (typeof ICONS_L === 'object') {
  ICONS_L.wind = ICONS_L.wind || '<path d="M12.8 19.6A2 2 0 1 0 14 16H2"/> <path d="M17.5 8a2.5 2.5 0 1 1 2 4H2"/> <path d="M9.8 4.4A2 2 0 1 1 11 8H2"/>';
  ICONS_L.search = ICONS_L.search || '<path d="m21 21-4.34-4.34"/> <circle cx="11" cy="11" r="8"/>';
  ICONS_L.stethoscope = ICONS_L.stethoscope || '<path d="M11 2v2"/> <path d="M5 2v2"/> <path d="M5 3H4a2 2 0 0 0-2 2v4a6 6 0 0 0 12 0V5a2 2 0 0 0-2-2h-1"/> <path d="M8 15a6 6 0 0 0 12 0v-3"/> <circle cx="20" cy="10" r="2"/>';
}
B3_MYTHS.push(
  ['Los tés detox y laxantes desinflaman', 'Lo que se va es agua y excremento, no grasa. Usarlos seguido puede deshidratarte, descontrolar tu potasio y hacer que falle la pastilla anticonceptiva.', ''],
  ['La faja reductora quema grasa', 'Sudas más y pierdes agua, que regresa cuando bebes. No cambia la grasa de la panza.', ''],
  ['Los quemagrasas naturales son seguros', 'La FDA ha encontrado medicamentos escondidos en productos que se venden como naturales. Los extractos concentrados de té verde y la garcinia se han ligado a daño en el hígado.', 'FDA'],
  ['Los probióticos quitan la hinchazón', 'No hay pruebas suficientes: la asociación de gastroenterología de Estados Unidos no los recomienda para eso. El yogur y el kéfir son buena comida, pero no un tratamiento.', 'AGA 2023'],
  ['Hay alimentos que inflaman a todo el mundo', 'Lo que más cuenta es el conjunto: más verduras, leguminosas, fruta y pescado, y menos ultraprocesados. Un alimento suelto no te inflama ni te desinflama.', '']
);
window.addEventListener('load', () => {
  const cu = PROG_SECS.find(x => x.k === 'cuerpo'); if (cu && !cu.views.some(v => v[0] === 'panza')) cu.views.splice(2, 0, ['panza', 'Panza']);
  PS_EXTRA.panza = pzView;
  if (!APR_ITEMS.some(x => x[0] === 'pz')) {
    const i = APR_ITEMS.findIndex(x => x[0] === 'food'); APR_ITEMS.splice(i + 1, 0, ['pz', 'search', '¿Grasa o hinchazón?', 'Unas preguntas y un solo cambio'], ['pzbr', 'wind', 'Respiración guiada', 'Para la panza tensa o el estrés']);
    const oa = openAprende; openAprende = function () { const r = oa.apply(this, arguments), A = $('[data-apr="pz"]'), B = $('[data-apr="pzbr"]'); if (A) A.onclick = () => openPanza(openAprende); if (B) B.onclick = () => openBreath(openAprende); return r; };
  }
  /* Guía "Panza en paz" en Comida → Aprende: mismo botón de siempre, más el camino completo */
  gutCard = function () {
    const [a, b] = pzMatchText(pzMatch());
    return `<div class="card"><h2>Panza en paz <small>· molestias digestivas</small></h2>
      <p class="small muted" style="margin-top:0">Si algo te cae mal, anótalo. FIERRO lo compara solo con lo que comiste.</p>
      <button class="secondary block" id="fd-gut">+ Anotar molestia</button>
      <div class="rq-box" style="margin:10px 0">${ico('utensils', 20)}<span><b>${esc(a)}</b><small>${esc(b)}</small></span></div>
      <button class="ghost block" data-pzopen>¿Es grasa o hinchazón?</button><button class="ghost block" data-pzview>Ver mi registro</button>
      <p class="small muted" style="margin:10px 0 0">Si se te hinchan labios o lengua, te falta el aire, hay sangre, fiebre o bajas de peso sin querer, ve al médico. Esto no es un diagnóstico.</p></div>`;
  };
  const mc = microbiomeCard; microbiomeCard = function () { const x = pzFibDay(todayStr()); return mc.apply(this, arguments).replace(/Meta de fibra: <b>[^<]*<\/b> \([^)]*\)\./, `Tu meta de fibra: <b>${pzFibGoal()} g al día</b> (14 g por cada 1000 kcal).${x.nk ? ` Hoy llevas ${Math.round(x.g)} g${x.nk < x.n ? ' o más' : ''}.` : ''}`); };
  const rf = renderFood; renderFood = function () {
    const r = rf.apply(this, arguments), v = $('#view-food');
    $$('[data-pzopen]', v).forEach(b => b.onclick = () => openPanza()); $$('[data-pzview]', v).forEach(b => b.onclick = pzGoView);
    return r;
  };
  /* Botón +: molestia */
  const qa = quickAction; quickAction = function (k) { return k === 'gut' ? openGutForm() : qa.apply(this, arguments); };
  const qs = openQuickSheet; openQuickSheet = function () {
    const r = qs.apply(this, arguments), g = $('#modal .sheet-grid'), x = g && $('[data-qs="export"]', g);
    if (g && !isSimple() && !$('[data-qs="gut"]', g)) { (x || g.lastElementChild).insertAdjacentHTML('beforebegin', '<button data-qs="gut"><span>🎈</span>Molestia</button>'); $('[data-qs="gut"]', g).onclick = () => { closeModal(); quickAction('gut'); }; }
    return r;
  };
  /* Hoy: un renglón, solo cuando terminó tu prueba y falta tu respuesta. Se puede quitar. */
  const rh = renderHome; renderHome = function () {
    const r = rh.apply(this, arguments);
    try {
      const v = $('#view-home'), a = $('.hero', v), c = pzCur(), t = todayStr(), z = DB.profile.pz && DB.profile.pz.snz;
      if (a && c && pzDue() && !(z && z > t) && !$('.fr-soft', v) && !$('.pz-soft', v)) {
        a.insertAdjacentHTML('afterend', `<div class="fr-soft pz-soft"><button class="dlw-soft" id="pz-h">${ico(c.kind === 'gut' ? 'check' : 'ruler', 18)}<span><b>${c.kind === 'gut' ? '¿Cómo va tu hinchazón?' : 'Toca medir tu cintura'}</b><small>Terminó tu prueba: ${esc(c.p)}.</small></span></button><button class="fr-hide" id="pz-hz" aria-label="Ocultar una semana">${ico('x', 16)}</button></div>`);
        $('#pz-h', v).onclick = pzGoView; $('#pz-hz', v).onclick = () => { pzSt().snz = addDays(t, 7); saveData(); renderHome(); snack('Oculto una semana. Está en Progreso → Cuerpo → Panza.', 'Deshacer', () => { delete pzSt().snz; saveData(); renderHome(); }); };
      }
    } catch (e) { console.error(e); }
    return r;
  };
  if (['food', 'progress', 'home'].includes(currentTab)) render(currentTab);
});
