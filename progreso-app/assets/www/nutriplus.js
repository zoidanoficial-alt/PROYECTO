'use strict';
/* =====================================================================
 *  46.0 · Nutrición: pestaña "Aprende", herramientas y lo de los videos
 *  Fuentes: el material de nutrición que pasó el usuario (curso / resúmenes) y tres videos
 *  vistos cuadro por cuadro: Chris Bumstead (comidas libres; alimentos que le facilitan la dieta)
 *  y Chuyst (alimentos para ganar masa: pasta y aguacate).
 *  - Aprende: tu semana (variedad, grupos por comida, 90/10), herramientas y centro de conocimiento.
 *  - Herramientas: ¿hambre o antojo?, comida libre (prueba de CBum), tasa de sudor, leer etiquetas.
 *  - Hoy (definición): "volumen casi gratis" con lechuga, pico de gallo y licuado de proteína.
 *  - Plan: celiaquía (sin gluten) e intolerancia a la lactosa, distintas de la alergia a la leche.
 *  Guarda solo dentro de DB.nutri (free, sweat). No cambia la clave de guardado.
 * ===================================================================== */

/* ---------- Alimentos que faltaban ---------- */
[
  // Receta casera estimada con valores USDA de jitomate, cebolla, chile y cilantro (≈ por 100 g).
  ['pico', 'Pico de gallo', 20, 0.8, 4.3, 0.2, 'ver', '', { '½ taza': 90, 'cucharada': 15 }],
  // USDA FoodData Central, SR Legacy: kéfir bajo en grasa, natural.
  ['kefir', 'Kéfir natural', 41, 3.8, 4.5, 0.9, 'lac', '', { 'vaso': 240 }]
].forEach(f => { if (!NF_BY[f[0]]) { NF.push(f); NF_BY[f[0]] = f; } });
PLAN_DAIRY.add('kefir');

/* ---------- Conocimiento nuevo ---------- */
Object.assign(NKB_TOPIC, { salud: 'Salud y genética', apetito: 'Hambre, saciedad y antojos', calidad: 'Calidad de los alimentos', cond: 'Intolerancias y condiciones', micro: 'Microbiota y micronutrientes', flex: 'Constancia y flexibilidad', videos: 'De los videos' });
Object.assign(NKB_TYPE, { guia: 'Guía de salud pública', educ: 'Material educativo' });
const NKB_SRC_U = 'Material de nutrición que compartiste';
NUTRI_KB.push(
  // Salud y genética
  { t: 'salud', ty: 'guia', h: 'Comer bien no es solo "no enfermarse"', x: 'La salud es bienestar físico, mental y social. Comer bien busca energía, prevención y longevidad, no solo bajar de peso por estética.', s: 'Constitución de la OMS (1946, en vigor desde 1948)' },
  { t: 'salud', ty: 'educ', h: 'No existe una dieta universal', x: 'Cada organismo responde distinto a los mismos alimentos. Por eso la app calibra con tus datos reales en vez de darte una fórmula fija.', s: NKB_SRC_U },
  { t: 'salud', ty: 'educ', h: 'Nutrigenética y nutrigenómica', x: 'La nutrigenética estudia cómo tus variantes genéticas cambian tu respuesta a los nutrientes; la nutrigenómica, cómo los alimentos influyen en qué genes se expresan. Es un campo en desarrollo: hoy las pruebas genéticas comerciales todavía no deberían decidir tu dieta por sí solas.', s: NKB_SRC_U },
  { t: 'salud', ty: 'educ', h: 'Genes no son destino', x: 'Una predisposición no es una sentencia: lo que comes, cuánto te mueves, cómo duermes y el estrés influyen en cómo se expresan tus genes (epigenética: el "software" sobre el "hardware").', s: NKB_SRC_U },
  // Hambre, saciedad y antojos
  { t: 'apetito', ty: 'educ', h: 'El hambre tiene base biológica', x: 'Hormonas como la leptina (saciedad) y la grelina (hambre), y genes asociados al apetito, influyen en cuánto comes. No es solo fuerza de voluntad: por eso ayudan las estrategias de saciedad.', s: NKB_SRC_U },
  { t: 'apetito', ty: 'educ', h: 'Hambre real vs. antojo', x: 'El hambre real llega poco a poco y se calma con cualquier comida. El antojo llega de golpe, pide algo específico y suele venir con estrés, aburrimiento o costumbre. Usa la herramienta "¿Hambre o antojo?".', s: NKB_SRC_U },
  { t: 'apetito', ty: 'ciencia', h: 'Ultraprocesados: comes más sin notarlo', x: 'En un estudio controlado, con una dieta ultraprocesada las personas comieron ≈500 kcal más al día que con alimentos mínimamente procesados, con la misma oferta de macros.', s: 'Hall y col., 2019 · Cell Metabolism 30:67' },
  { t: 'apetito', ty: 'educ', h: 'Azúcar + grasa = recompensa fuerte', x: 'La combinación artificial de grasa y azúcar o harinas refinadas activa mucho los circuitos de recompensa y facilita comer de más. En la naturaleza casi no existe junta.', s: NKB_SRC_U },
  { t: 'apetito', ty: 'educ', h: 'Picos de glucosa', x: 'Los carbohidratos refinados suben rápido la glucosa y la insulina, y el hambre puede volver pronto. No engordan por sí solos: lo que suma grasa es el exceso de calorías.', s: NKB_SRC_U },
  { t: 'apetito', ty: 'practica', h: 'No llegues con hambre extrema', x: 'Comer cada 2–4 horas reduce los atracones y el deseo de dulces o frituras. Piensa en el snack como una comida pequeña (fruta, yogur, frutos secos, avena), no como chatarra.', s: NKB_SRC_U },
  // Calidad
  { t: 'calidad', ty: 'educ', h: 'Menos ingredientes, mejor', x: 'Por regla general, a menor procesamiento y menos ingredientes, mejor aprovechas el alimento. Un grano entero no es lo mismo que un producto refinado con muchos aditivos.', s: NKB_SRC_U },
  { t: 'calidad', ty: 'ciencia', h: 'Granos integrales como base', x: 'Más fibra y granos integrales se asocian con menos mortalidad y enfermedad cardiovascular. Revisa que "integral" sea el primer ingrediente.', s: 'Reynolds y col., 2019 · The Lancet 393:434' },
  { t: 'calidad', ty: 'practica', h: '35 alimentos distintos por semana', x: 'Combina al menos 3 grupos por comida y rota ≈35 alimentos a la semana. Aprende → "Tu semana" lo cuenta con lo que registras.', s: NKB_SRC_U },
  { t: 'calidad', ty: 'practica', h: 'Colores vivos y congelados', x: 'Las frutas y verduras de colores intensos suelen concentrar más nutrientes. Las congeladas conservan bien sus nutrientes; si usas enlatadas, enjuágalas para quitar sodio.', s: NKB_SRC_U },
  { t: 'calidad', ty: 'guia', h: 'Leer etiquetas', x: 'Mira la porción real, los primeros ingredientes, los azúcares con otros nombres y el sodio. En México, los sellos negros (exceso de calorías, azúcares, grasas saturadas, grasas trans o sodio) ya te avisan de lo más importante.', s: 'NOM-051-SCFI/SSA1-2010, modificación 2020' },
  // Intolerancias y condiciones
  { t: 'cond', ty: 'ciencia', h: 'Intolerancia a la lactosa ≠ alergia a la leche', x: 'La intolerancia es digerir mal el azúcar de la leche (menos lactasa); suele tolerarse yogur, quesos maduros o leche deslactosada. La alergia es una reacción inmune a las proteínas de la leche y exige evitarla por completo. En Plan elige la opción correcta.', s: 'Misselwitz y col., 2019 · Gut 68:2080' },
  { t: 'cond', ty: 'ciencia', h: 'Celiaquía, alergia al trigo y sensibilidad', x: 'La celiaquía es autoinmune y exige quitar el gluten de por vida, con diagnóstico médico. Quitar el gluten sin indicación no trae beneficios generales y puede quitarte fibra y granos integrales.', s: 'Rubio-Tapia y col., 2013 · Am J Gastroenterol 108:656' },
  { t: 'cond', ty: 'guia', h: 'Sodio y presión arterial', x: 'La OMS recomienda menos de 2 g de sodio al día (≈5 g de sal). La mayor parte viene oculta en procesados; algunas personas son más sensibles a la sal. Cocina con hierbas y especias.', s: 'OMS, 2012 · Guía de ingesta de sodio para adultos y niños' },
  { t: 'cond', ty: 'guia', h: 'Cuándo ir con un profesional', x: 'Si tienes síntomas persistentes, quieres eliminar grupos completos de alimentos o hacerte pruebas genéticas o de microbiota, hazlo con médico y nutriólogo.', s: NKB_SRC_U },
  // Microbiota y micronutrientes
  { t: 'micro', ty: 'educ', h: 'La microbiota, tu "segundo genoma"', x: 'Los microorganismos del intestino ayudan a digerir, producen compuestos y vitaminas, y participan en la inmunidad y el eje intestino-cerebro. La fibra, el sueño y evitar antibióticos innecesarios la cuidan.', s: NKB_SRC_U },
  { t: 'micro', ty: 'ciencia', h: 'Probióticos y prebióticos', x: 'Probióticos: microorganismos vivos benéficos (yogur, kéfir, chucrut, kimchi). Prebióticos: fibras que alimentan a tus bacterias buenas (ajo, cebolla, plátano, manzana, avena, frijoles).', s: 'Hill y col., 2014 · Nat Rev Gastroenterol Hepatol 11:506 · Gibson y col., 2017 · 14:491' },
  { t: 'micro', ty: 'ciencia', h: 'Hierro y zinc en deportistas', x: 'La falta de hierro causa fatiga. Acompáñalo con vitamina C y evita café o té justo en esa comida. Si eres vegetariano, cuida hierro, zinc, calcio y B12.', s: 'Thomas, Erdman y Burke, 2016 · Med Sci Sports Exerc 48:543' },
  { t: 'micro', ty: 'educ', h: 'Calcio y vitamina D', x: 'Lácteos bajos en grasa o alternativas enriquecidas, más entrenamiento de fuerza, protegen la densidad de tus huesos.', s: NKB_SRC_U },
  { t: 'micro', ty: 'ciencia', h: 'El huevo y el colesterol', x: 'El huevo aporta proteína de calidad, colina, luteína y zeaxantina. Su efecto en el colesterol depende de tu perfil y de tu patrón completo (grasas saturadas y calorías totales).', s: 'Carson y col., 2020 · Circulation 141:e39 (AHA)' },
  // Constancia, combustible y suplementos
  { t: 'flex', ty: 'practica', h: 'Regla 90/10', x: 'Que ≈85–90 % de lo que comes sean alimentos nutritivos y ≈10 % caprichos con moderación, sin alimentos "prohibidos". Aprende → "Tu semana" estima tu porcentaje.', s: NKB_SRC_U },
  { t: 'flex', ty: 'educ', h: 'El mejor plan es el que sostienes', x: 'Un plan que incluye lo que disfrutas evita rebotes y descontrol. Ajusta cada pocas semanas con tu peso, medidas, espejo y rendimiento: lo que sirvió al inicio cambia con tu cuerpo.', s: NKB_SRC_U },
  { t: 'rend', ty: 'ciencia', h: 'Carbohidratos alrededor de entrenar', x: 'Antes de las pesas basta una comida normal de 1 a 3 horas antes. Comer algo sencillo, como un plátano, ayuda si llegas en ayunas o entrenas más de 45 minutos. Durante, solo en ejercicio intenso de más de 60 minutos: 30–60 g por hora. Después no hay prisa, salvo que vuelvas a entrenar en menos de 4 horas.', s: 'Kerksick y col., 2017 · JISSN 14:33 · King y col., 2022 · Henselmans y col., 2022' },
  { t: 'rend', ty: 'practica', h: 'Prueba todo en el entrenamiento', x: 'Nunca estrenes comida, bebida o gel el día de competir: practica en tus entrenos lo que digieres bien.', s: NKB_SRC_U },
  { t: 'rend', ty: 'ciencia', h: 'Suplementos: complemento, no base', x: 'Ningún suplemento compensa calorías o proteína mal planeadas. Úsalos solo cuando la base ya está cubierta y con criterio profesional.', s: 'Maughan y col., 2018 · Br J Sports Med 52:439 (consenso del COI)' },
  { t: 'vol', ty: 'practica', h: 'Fibra y digestión en volumen', x: 'Con mucha comida puede haber pesadez. Ajusta la fibra y el tamaño de las porciones, y usa alimentos fáciles de digerir cerca de entrenar.', s: NKB_SRC_U },
  { t: 'hid', ty: 'ciencia', h: 'Bebe antes de tener sed', x: 'Cuando aparece la sed ya puedes haber perdido ≈1–2 % de tu peso en sudor. Busca orina amarillo claro y calcula tu tasa de sudor (Aprende → Herramientas). Si sudas mucho, repón también sodio.', s: 'Sawka y col., 2007 · ACSM, Med Sci Sports Exerc 39:377' },
  { t: 'def', ty: 'practica', h: 'Saciedad en definición', x: 'Con menos calorías, llena el plato con volumen, fibra y proteína magra: verduras, frutas, frijoles, carnes magras y lácteos bajos en grasa.', s: NKB_SRC_U },
  // Videos
  { t: 'videos', ty: 'practica', h: 'Comidas libres: herramienta, no regla (Chris Bumstead)', x: 'Pueden ayudar o perjudicar según cómo las uses y si de verdad las necesitas. Si saber que el sábado tienes tu comida te deja hacer la dieta toda la semana, funciona. A otros les despierta más antojos esa noche y los días siguientes: entonces conviene restringir menos todos los días. Conócete: la herramienta "Comida libre" lo mide.', s: 'Video corto de Chris Bumstead · no es evidencia científica' },
  { t: 'videos', ty: 'practica', h: 'Lo que le facilitó la dieta (Chris Bumstead)', x: 'Licuados de proteína: llenan y tienen pocas calorías. Lechuga picada en casi cada comida: casi cero calorías, crujiente y volumen. Salsa o pico de gallo: pocas calorías y convierte carne molida con arroz en un platillo mexicano.', s: 'Video corto de Chris Bumstead · no es evidencia científica' },
  { t: 'videos', ty: 'practica', h: 'Para ganar masa: pasta y aguacate (Chuyst)', x: 'Pasta para carbohidratos fáciles de comer en cantidad y aguacate para grasa saludable y calorías densas. Útiles en volumen; en definición, mide las porciones.', s: 'Video corto de Chuyst · no es evidencia científica' }
);

/* ---------- Tu semana: variedad, grupos y 90/10 ---------- */
const NP_TREAT = new Set(['refresco', 'azucar', 'miel', 'choco', 'jugo', 'cereal', 'granola', 'mayonesa']);
const NP_GROUP = { prot: 'P', lac: 'P', leg: 'P', cer: 'C', fru: 'V', ver: 'V', gra: 'F', otr: 'O' };
function npWeek(end) {
  end = end || todayStr();
  const ids = new Set(), plants = new Set(), byMeal = {}; let kcal = 0, treat = 0, free = 0, days = 0;
  for (let i = 0; i < 7; i++) {
    const d = addDays(end, -i), ms = ((DB.days[d] || {}).meals) || []; if (ms.length) days++;
    ms.forEach(m => {
      const k = m.kcal != null ? m.kcal : (m.p || 0) * 4 + (m.c || 0) * 4 + (m.f || 0) * 9; kcal += k;
      const f = m.fid && NF_BY[m.fid];
      if (!f) { free += k; return; }
      ids.add(f[0]); if (f[6] === 'fru' || f[6] === 'ver' || f[6] === 'leg') plants.add(f[0]);
      if (NP_TREAT.has(f[0])) treat += k;
      const key = d + '|' + (m.slot || '?'); (byMeal[key] = byMeal[key] || new Set()).add(NP_GROUP[f[6]]);
    });
  }
  const meals = Object.values(byMeal), g3 = meals.filter(s => ['P', 'C', 'V', 'F'].filter(x => s.has(x)).length >= 3).length;
  return { days, distinct: ids.size, plants: plants.size, meals: meals.length, g3, g3pct: meals.length ? Math.round(g3 / meals.length * 100) : null, treatPct: kcal ? Math.round(treat / kcal * 100) : null, freePct: kcal ? Math.round(free / kcal * 100) : null };
}
function npWeekCard() {
  const w = npWeek();
  if (!w.days) return `<div class="np-card"><small>TU SEMANA</small><p class="small muted" style="margin:4px 0 0">Registra tus comidas con alimentos de la lista y aquí verás tu variedad, cuántas comidas tienen 3 grupos y tu regla 90/10.</p></div>`;
  const pct = Math.min(100, w.distinct / 35 * 100), ok = w.treatPct != null && w.treatPct <= 15;
  return `<div class="np-card"><small>TU SEMANA · ${w.days} DÍA${w.days > 1 ? 'S' : ''} REGISTRADO${w.days > 1 ? 'S' : ''}</small>
    <div class="np-big"><b>${w.distinct}</b><span>/ 35 alimentos distintos</span></div><span class="td-bar"><i style="--w:${pct}%"></i></span>
    <div class="nu-row3" style="margin-top:12px"><div><b>${w.g3pct != null ? w.g3pct + ' %' : '—'}</b><small>comidas con 3 grupos o más</small></div><div><b>${w.plants}</b><small>frutas, verduras y leguminosas</small></div><div><b class="${w.treatPct == null ? '' : ok ? 'np-ok' : 'np-warn'}">${w.treatPct != null ? w.treatPct + ' %' : '—'}</b><small>calorías de caprichos</small></div></div>
    <p class="pv-foot">${w.distinct < 20 ? 'Rota más: cambia una proteína, un cereal y una fruta esta semana.' : w.distinct < 35 ? 'Buena variedad. Suma algunas frutas o verduras de otro color.' : 'Variedad de campeón.'} ${w.treatPct == null ? '' : ok ? 'Tus caprichos están dentro del 10–15 %.' : 'Tus caprichos pasan del 15 %: busca el 90/10, sin prohibir nada.'}${w.freePct ? ` ${w.freePct} % de tus calorías se registró sin alimento de la lista y no se cuenta en la variedad.` : ''}</p></div>`;
}

/* ---------- Herramienta: ¿Hambre o antojo? ---------- */
const NP_HQ = [
  ['¿Llegó poco a poco, no de golpe?', 1], ['¿Te comerías algo sencillo, como pollo con verduras o una manzana?', 1], ['¿Comiste hace más de 3 horas?', 1],
  ['¿Te sientes estresado, aburrido, cansado o triste ahora?', -1], ['¿Se te antoja algo muy específico (dulce, frito o salado)?', -1]
];
function openHunger() {
  const ans = {};
  const draw = () => openModal(`<div class="np-tool"><div class="hx-eyebrow">HERRAMIENTA</div><h3 style="margin:4px 44px 12px 0">¿Hambre o antojo?</h3>
    ${NP_HQ.map(([q], i) => `<div class="np-q"><p>${esc(q)}</p><div class="seg"><button data-hq="${i}|1" class="${ans[i] === 1 ? 'on' : ''}">Sí</button><button data-hq="${i}|0" class="${ans[i] === 0 ? 'on' : ''}">No</button></div></div>`).join('')}
    <div id="np-hr"></div><button class="ghost block" id="np-hx">Cerrar</button></div>`, m => {
    $$('[data-hq]', m).forEach(b => b.onclick = () => { const [i, v] = b.dataset.hq.split('|'); ans[i] = +v; draw(); });
    $('#np-hx', m).onclick = () => closeModal();
    if (Object.keys(ans).length === NP_HQ.length) {
      const sc = NP_HQ.reduce((a, [, w], i) => a + (w > 0 ? ans[i] : 1 - ans[i]), 0), real = sc >= 4, maybe = sc === 3;
      const tg = targets(), left = Math.max(0, tg.kcal - dayTotals(todayStr()).kcal);
      $('#np-hr', m).innerHTML = `<div class="np-res ${real ? 'ok' : maybe ? 'mid' : 'no'}"><b>${real ? 'Parece hambre real' : maybe ? 'Puede ser las dos cosas' : 'Parece antojo'}</b>
        <p>${real ? `Come una comida de verdad con proteína${nOn() ? `: te quedan ≈${nKcal(left)} kcal hoy` : ''}. Saltártela solo hace que llegues con más hambre después.` : maybe ? 'Toma agua y come algo con proteína y fibra. Si después de eso sigues pensando en un alimento específico, sírvete una porción pequeña y disfrútala sin culpa.' : 'Espera 10–15 minutos, toma agua o sal a caminar. Si sigue, sírvete una porción planeada y siéntate a comerla: sin prohibiciones, con medida.'}</p>
        ${real ? '<button class="block" id="np-heat">Registrar una comida</button>' : ''}<p class="small muted" style="margin:8px 0 0">Si sientes que pierdes el control con la comida a menudo, habla con un profesional de la salud.</p></div>`;
      const e = $('#np-heat', m); if (e) e.onclick = () => { closeModal(true); openFoodLog(todayStr(), slotNow()); };
    }
  });
  draw();
}

/* ---------- Herramienta: Comida libre (la prueba de CBum) ---------- */
const NP_WD = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
function npFree() { const s = nState(); s.free = s.free || { wd: null, log: [] }; return s.free; }
function npWdOf(d) { return new Date(d + 'T12:00:00').getDay(); }
/** ¿Toca preguntar hoy cómo te fue con la comida libre de ayer? */
function npFreeAsk() { const F = npFree(), y = addDays(todayStr(), -1); return F.wd != null && npWdOf(y) === F.wd && !F.log.some(l => l.date === y) ? y : null; }
function npFreeVerdict() {
  const L = npFree().log.slice(-4); if (L.length < 3) return null;
  const more = L.filter(l => l.more).length;
  return more >= 2 ? { k: 'no', t: 'A ti la comida libre te prende el antojo', x: `En ${more} de tus últimas ${L.length} semanas tuviste más antojos después. Prueba restringir menos cada día (el 10 % flexible) en lugar de guardar todo para un día.` }
    : { k: 'ok', t: 'La comida libre te funciona', x: `En ${L.length - more} de ${L.length} semanas no te dejó con más antojos. Sigue usándola como herramienta.` };
}
function openFree() {
  const F = npFree(), V = npFreeVerdict();
  openModal(`<div class="np-tool"><div class="hx-eyebrow">HERRAMIENTA · IDEA DE CHRIS BUMSTEAD</div><h3 style="margin:4px 44px 6px 0">Comida libre</h3>
    <p class="small muted" style="margin:0 0 12px">Es una herramienta: a unos les ayuda a sostener la dieta toda la semana y a otros les despierta más antojos. Elige un día y la app te pregunta al siguiente cómo te fue.</p>
    <div class="np-wd">${NP_WD.map((n, i) => `<button data-fwd="${i}" class="${F.wd === i ? 'on' : ''}">${n.slice(0, 3)}</button>`).join('')}<button data-fwd="x" class="${F.wd == null ? 'on' : ''}">Ninguno</button></div>
    ${V ? `<div class="np-res ${V.k}"><b>${esc(V.t)}</b><p>${esc(V.x)}</p></div>` : `<p class="small muted">${F.log.length ? `Llevas ${F.log.length} de 3 semanas para saber cómo te afecta.` : 'Con 3 semanas de respuestas te digo si te ayuda o te perjudica.'}</p>`}
    ${F.log.length ? `<div class="np-flog">${F.log.slice(-6).reverse().map(l => `<span><b>${shortDate(l.date)}</b>${l.more ? 'Más antojos' : 'Sin problema'}</span>`).join('')}</div>` : ''}
    <button class="ghost block" id="np-fx">Cerrar</button></div>`, m => {
    $$('[data-fwd]', m).forEach(b => b.onclick = () => { F.wd = b.dataset.fwd === 'x' ? null : +b.dataset.fwd; saveData(); openFree(); });
    $('#np-fx', m).onclick = () => { closeModal(); if (currentTab === 'food') renderFood(); };
  });
}
function npFreeCard() {
  const F = npFree(); if (F.wd == null) return '';
  const ask = npFreeAsk();
  if (ask) return `<div class="np-card np-ask"><small>COMIDA LIBRE · AYER</small><p>¿Tu comida libre de ayer te dejó con más antojos hoy?</p><div class="row" style="gap:8px"><button class="secondary grow" data-fmore="1">Sí, más antojos</button><button class="secondary grow" data-fmore="0">No, todo bien</button></div></div>`;
  if (npWdOf(todayStr()) === F.wd) return `<div class="np-card"><small>HOY TOCA TU COMIDA LIBRE</small><p class="small" style="margin:4px 0 0">Disfrútala sin culpa y sin "compensar" mañana. Una comida, no un día entero.</p></div>`;
  return '';
}

/* ---------- Herramienta: tasa de sudor ---------- */
function npSweat(pre, post, ml, min) {
  if (!(pre > 0 && post > 0 && min > 0)) return null;
  const lost = pre - post, L = lost + (ml || 0) / 1000, h = min / 60;
  return { rate: L / h, pct: lost / pre * 100, replace: Math.max(0, lost) * 1.5 };
}
function openSweat() {
  const S = nState(), last = (S.sweat || []).slice(-1)[0], cw = currentWeight();
  openModal(`<div class="np-tool"><div class="hx-eyebrow">HERRAMIENTA</div><h3 style="margin:4px 44px 6px 0">Tasa de sudor</h3>
    <p class="small muted" style="margin:0 0 12px">Pésate sin ropa antes y después de entrenar (sécate el sudor) y anota lo que bebiste.</p>
    <div class="np-grid"><label>Peso antes (kg)<input type="number" step="0.1" inputmode="decimal" id="sw-a" value="${cw ? fmt(cw) : ''}"></label><label>Peso después (kg)<input type="number" step="0.1" inputmode="decimal" id="sw-b"></label>
      <label>Bebiste (ml)<input type="number" step="50" inputmode="numeric" id="sw-l" value="0"></label><label>Duración (min)<input type="number" step="5" inputmode="numeric" id="sw-m" value="60"></label></div>
    <div id="sw-r">${last ? `<p class="small muted">Última vez (${shortDate(last.date)}): ${fmt(last.rate, 2)} L/h.</p>` : ''}</div>
    <button class="block" id="sw-go">Calcular</button><button class="ghost block" id="sw-x" style="margin-top:8px">Cerrar</button></div>`, m => {
    $('#sw-x', m).onclick = () => closeModal();
    $('#sw-go', m).onclick = () => {
      const v = id => parseFloat(($('#' + id, m).value || '').replace(',', '.')), r = npSweat(v('sw-a'), v('sw-b'), v('sw-l'), v('sw-m'));
      if (!r) { toast('Completa pesos y duración'); return; }
      S.sweat = (S.sweat || []).concat({ date: todayStr(), rate: Math.round(r.rate * 100) / 100, pct: Math.round(r.pct * 10) / 10 }).slice(-20); saveData();
      $('#sw-r', m).innerHTML = `<div class="np-res ${r.pct > 2 ? 'no' : r.pct > 1 ? 'mid' : 'ok'}"><b>Sudas ≈ ${fmt(r.rate, 2)} L por hora</b>
        <p>Perdiste ${fmt(r.pct, 1)} % de tu peso. ${r.pct > 2 ? 'Pasaste el 2 %: bebe más durante el entreno, en tragos cada 15–20 min.' : r.pct > 1 ? 'Vas bien, pero un poco más de líquido te ayudaría.' : 'Te hidrataste bien.'}${r.replace > 0.05 ? ` Para reponer, bebe ≈ ${fmt(r.replace, 1)} L en las próximas horas${r.rate > 1.2 ? ' e incluye algo con sodio' : ''}.` : ''}</p><small class="muted">Sawka y col., 2007 · ACSM</small></div>`;
    };
  });
}

/* ---------- Herramienta: leer etiquetas ---------- */
function openLabel() {
  const steps = [
    ['Porción real', 'Las calorías son por porción. Si el paquete trae 3 porciones y te lo comes completo, multiplica por 3.'],
    ['Primeros 3 ingredientes', 'Son lo que más tiene el producto. En pan o tortilla "integral", la harina integral debe ir primero.'],
    ['Azúcares con otro nombre', 'Jarabe de maíz, dextrosa, maltodextrina, sacarosa, fructosa, jarabe de agave… cuentan como azúcar añadida.'],
    ['Sellos negros', 'Exceso de calorías, azúcares, grasas saturadas, grasas trans o sodio. Más sellos, más ocasional.'],
    ['Sodio', 'La OMS recomienda menos de 2,000 mg al día. Compara marcas: la diferencia suele ser grande.'],
    ['Lista larga de aditivos', 'Muchos códigos (INS o E) y nombres que no usarías en tu cocina suelen indicar un ultraprocesado.'],
    ['El frente del empaque', '"Natural", "light" o "fit" son mercadotecnia: manda la tabla y la lista de ingredientes.']
  ];
  openModal(`<div class="np-tool"><div class="hx-eyebrow">HERRAMIENTA</div><h3 style="margin:4px 44px 12px 0">Lee la etiqueta en 30 segundos</h3>
    <ol class="pn-steps">${steps.map(([a, b]) => `<li><b>${esc(a)}</b><em class="cb-cue">${esc(b)}</em></li>`).join('')}</ol>
    <p class="small muted">NOM-051 (México) · OMS, 2012.</p><button class="ghost block" id="lb-x">Cerrar</button></div>`, m => { $('#lb-x', m).onclick = () => closeModal(); });
}

/* ---------- Hoy: volumen casi gratis (definición) ---------- */
const NP_VOL = [['lechuga', 'taza', 2, 'Lechuga picada · 2 tazas'], ['pico', '½ taza', 1, 'Pico de gallo · ½ taza'], ['whey', 'scoop', 1, 'Licuado de proteína · 1 scoop']];
function npVolCard() {
  if (!nOn() || nState().mode !== 'definicion') return '';
  return `<div class="np-card np-vol"><small>VOLUMEN CASI GRATIS · IDEA DE CHRIS BUMSTEAD</small><p class="small" style="margin:4px 0 10px">Lechuga picada en cada comida, pico de gallo para darle sabor y un licuado de proteína: llenan con muy pocas calorías.</p>
    <div class="np-vbtns">${NP_VOL.map(([id, u, n, l], i) => { const f = NF_BY[id], g = (f[8][u] || 1) * n, k = nfMacros(f, g).kcal; return `<button data-vol="${i}"><b>＋ ${esc(l.split(' · ')[0])}</b><small>${esc(l.split(' · ')[1])} · ${k} kcal</small></button>`; }).join('')}</div></div>`;
}
function npVolAdd(i) { const [id, u, n] = NP_VOL[i]; FL = { date: todayStr(), slot: slotNow(), q: '', list: 'rec', basket: [], sel: null }; flAdd(id, u, n); flCommit(); }

/* ---------- Pestaña Aprende ---------- */
function nuAprende(el) {
  const V = npFreeVerdict(), sw = (nState().sweat || []).slice(-1)[0];
  const tool = (id, ic, t, d) => `<button class="kit-item" id="${id}">${ico(ic, 22)}<span class="grow"><b>${t}</b><small>${d}</small></span>${ico('chevron-right', 16)}</button>`;
  el.innerHTML = `${npWeekCard()}
    <div class="ds-h">Herramientas</div><div class="kit-list">
      ${tool('np-t-h', 'brain', '¿Hambre o antojo?', '5 preguntas y qué hacer')}
      ${tool('np-t-f', 'utensils', 'Comida libre', V ? V.t : npFree().wd != null ? 'Cada ' + NP_WD[npFree().wd].toLowerCase() + ' · midiendo cómo te afecta' : '¿Te ayuda o te prende el antojo?')}
      ${tool('np-t-s', 'droplet', 'Tasa de sudor', sw ? `Última: ${fmt(sw.rate, 2)} L/h` : 'Cuánto beber al entrenar')}
      ${tool('np-t-l', 'file-text', 'Leer etiquetas', 'Lo que importa en 30 segundos')}</div>
    <div class="ds-h">Centro de conocimiento</div>
    <p class="small muted" style="margin:-4px 0 10px">Cada idea dice de dónde viene: evidencia científica, guía de salud pública, material educativo o práctica de atletas.</p>
    <div class="nu-kb">${Object.keys(NKB_TOPIC).map(tp => { const items = NUTRI_KB.filter(k => k.t === tp); return items.length ? `<details><summary>${esc(NKB_TOPIC[tp])} <span>${items.length}</span></summary>${items.map(k => `<div class="nu-kbi ${k.ty}"><small>${esc(NKB_TYPE[k.ty])}</small><b>${esc(k.h)}</b><p>${esc(k.x)}</p><em>${esc(k.s)}</em></div>`).join('')}</details>` : ''; }).join('')}</div>
    <p class="small muted">Esto es educación, no consejo médico. Ante síntomas, condiciones o dietas muy restrictivas, consulta a un profesional.</p>`;
  $('#np-t-h', el).onclick = openHunger; $('#np-t-f', el).onclick = openFree; $('#np-t-s', el).onclick = openSweat; $('#np-t-l', el).onclick = openLabel;
}

/* ---------- Plan: gluten y lactosa ---------- */
const NP_GLUTEN = new Set(['tortilla_h', 'pasta', 'pasta_c', 'pan_i', 'pan', 'bolillo', 'avena', 'granola', 'cereal']);
const NP_LACTOSE = new Set(['leche', 'leche_d', 'cottage', 'whey']);

/* ---------- Integración ---------- */
N_TABS.splice(N_TABS.length - 1, 0, ['apr', 'Aprende']);
window.addEventListener('load', () => {
  const po0 = planOptions;
  planOptions = function (slot, role) {
    const prefs = nState().plan.prefs || [];
    let ops = po0.apply(this, arguments).filter(id => !(prefs.includes('gluten') && NP_GLUTEN.has(id)) && !(prefs.includes('lactosa') && NP_LACTOSE.has(id)));
    if (!ops.length && role === 'C') ops = ['arroz', 'papa', 'tortilla', 'camote'];
    if (!ops.length && role === 'P') ops = ['huevo', 'frijol_n', 'tofu'];
    return ops;
  };
  const np0 = nuPlan;
  nuPlan = function (el, date) {
    np0.apply(this, arguments);
    const ch = $('.chips', el); if (!ch) return;
    const s = nState(), nl = $('[data-pp="nolac"]', ch); if (nl) nl.textContent = 'Sin lácteos (alergia)';
    const prefs = s.plan.prefs || [];
    ch.insertAdjacentHTML('beforeend', [['lactosa', 'Intolerancia a la lactosa'], ['gluten', 'Sin gluten (celiaquía)']].map(([k, n]) => `<button class="chip-btn ${prefs.includes(k) ? 'on' : ''}" data-pp2="${k}">${n}</button>`).join(''));
    if (prefs.includes('lactosa') || prefs.includes('gluten')) ch.insertAdjacentHTML('afterend', `<p class="small muted np-pnote">${prefs.includes('lactosa') ? 'Lactosa: quité leche, cottage y whey concentrada; usa leche deslactosada o proteína aislada. Yogur griego y quesos maduros suelen tolerarse. ' : ''}${prefs.includes('gluten') ? 'Sin gluten: quité trigo, pasta, pan y avena no certificada. Solo si tienes diagnóstico: sin él no trae beneficios.' : ''}</p>`);
    $$('[data-pp2]', ch).forEach(b => b.onclick = () => { s.plan.prefs = s.plan.prefs || []; const k = b.dataset.pp2, i = s.plan.prefs.indexOf(k); if (i >= 0) s.plan.prefs.splice(i, 1); else s.plan.prefs.push(k); s.planOv[date || todayStr()] = {}; saveData(); nuPlan(el, date); });
  };
  const na0 = nuAjustes;
  nuAjustes = function (el) {
    na0.apply(this, arguments);
    const kb = $('.nu-kb', el); if (!kb) return;
    const h = kb.previousElementSibling; if (h && h.classList.contains('ds-h')) h.remove();
    kb.outerHTML = `<button class="secondary block" id="na-apr">Centro de conocimiento → Aprende</button>`;
    $('#na-apr', el).onclick = () => { nutTab = 'apr'; renderFood(); window.scrollTo(0, 0); };
  };
  const rf0 = renderFood;
  renderFood = function () {
    if (nutTab !== 'apr') {
      rf0.apply(this, arguments);
      if (nutTab === 'hoy') {
        const v = $('#view-food'), anchor = $('.nu-focus', v) || $('.nu-dash', v);
        const html = npFreeCard() + npVolCard();
        if (anchor && html) {
          anchor.insertAdjacentHTML('afterend', html);
          $$('[data-fmore]', v).forEach(b => b.onclick = () => { const y = npFreeAsk(); if (y) { npFree().log.push({ date: y, more: b.dataset.fmore === '1' }); saveData(); const V = npFreeVerdict(); toast(V ? V.t : 'Anotado'); renderFood(); } });
          $$('[data-vol]', v).forEach(b => b.onclick = () => npVolAdd(+b.dataset.vol));
        }
      }
      return;
    }
    const v = $('#view-food');
    v.innerHTML = `<div class="seg wrap scroll nu-tabs">${N_TABS.map(([k, n]) => `<button data-nut="${k}" class="${nutTab === k ? 'on' : ''}">${n}</button>`).join('')}</div><div id="nu-body"></div>`;
    nuAprende($('#nu-body', v));
    $$('[data-nut]', v).forEach(b => b.onclick = () => { nutTab = b.dataset.nut; redrawChart = () => {}; renderFood(); window.scrollTo(0, 0); });
  };
});
