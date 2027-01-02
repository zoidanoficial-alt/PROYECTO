'use strict';
/* =====================================================================
 *  74.0 · ANTEBRAZO Y CINTURA
 *  Fuente: PDF "Antebrazos y grasa de la panza" (34 fuentes).
 *  Bloque 1 · Antebrazo es un músculo propio: antes el curl de muñeca contaba como bíceps. El curl inverso cuenta para los dos.
 *   Plan de 12 semanas: 2 días (2 series, luego 3) y un tercer día desde la semana 9 solo si no hay dolor.
 *   Se agrega al final de cada sesión que lo lleve. No toca tu rutina, así que el Coach no lo borra.
 *  Bloque 2 · Cintura en el modo déficit: tu medida, tu meta, 150 minutos de caminata y qué hacer si no baja.
 *  Criterio propio del PDF, no probado: las fechas del plan y la meta de 12 series.
 *  Se guarda en DB.profile.fa = { on, st, wd:[días]|null, three, no }, DB.measures[].fore.
 * ===================================================================== */
const FA_INV = ['Curl inverso con barra', 'Curl inverso en polea', 'Curl inverso con barra EZ', 'Curl inverso con mancuernas'], FA_SEC = 'Caminata del granjero';
GROUPS.antebrazo = 'Antebrazo'; SW_GN.antebrazo = 'antebrazo'; SW_GC.antebrazo = 'An'; PO2_SYN.antebrazo = 'antebrazo antebrazos muneca agarre';
['Curl de muñeca con mancuerna', 'Curl de muñeca en polea'].forEach(n => { if (EX[n]) EX[n].g = 'antebrazo'; });
[['Curl de muñeca con barra', 'bfija', 'Seated_Palm-Up_Barbell_Wrist_Curl', ['Sentado, antebrazos sobre los muslos y palmas arriba.', 'Deja que la barra ruede hasta los dedos.', 'Cierra la mano y sube la muñeca. Baja lento.'], 'Levantar los antebrazos de las piernas.'],
  ['Extensión de muñeca con mancuerna', 'manc', 'Seated_Dumbbell_Palms-Down_Wrist_Curl', ['Sentado, antebrazos sobre los muslos y palmas abajo.', 'Sube el dorso de la mano lo más que puedas.', 'Baja lento. Usa poco peso.'], 'Rebotar o usar mucho peso.'],
  ['Extensión de muñeca con barra', 'bfija', 'Seated_Palms-Down_Barbell_Wrist_Curl', ['Sentado, antebrazos sobre los muslos y palmas abajo.', 'Sube el dorso de las manos.', 'Baja lento hasta estirar.'], 'Rebotar o usar mucho peso.'],
  ['Extensión de muñeca en polea', 'polea', null, ['Polea baja con barra. Sentado, antebrazos sobre los muslos y palmas abajo.', 'Sube el dorso de las manos sin mover los antebrazos.', 'Baja lento sin soltar la tensión.'], 'Jalar con los brazos.'],
  ['Curl de muñeca por detrás', 'bfija', 'Standing_Palms-Up_Barbell_Behind_The_Back_Wrist_Curl', ['De pie, barra detrás de la espalda y palmas hacia atrás.', 'Deja que ruede hasta los dedos.', 'Cierra la mano y sube la muñeca.'], 'Doblar los codos.']
].forEach(([n, e, ph, st, er]) => { if (!EX[n]) EX[n] = { g: 'antebrazo', t: 'a', p: 'antebrazo', e, pf: true, icon: 'curl' }; if (ph) EX_PHOTO[n] = ph; HOWTO_EX[n] = [st, er]; });
[['Curl inverso con barra EZ', 'bfija', 'Reverse_Barbell_Curl'], ['Curl inverso con mancuernas', 'manc', 'Standing_Dumbbell_Reverse_Curl']].forEach(([n, e, ph]) => { if (!EX[n]) EX[n] = { g: 'biceps', t: 'a', p: 'curl', e, pf: true, icon: 'curl' }; EX_PHOTO[n] = ph; HOWTO_EX[n] = [['De pie, palmas hacia abajo y codos pegados.', 'Sube sin doblar la muñeca.', 'Baja lento hasta casi estirar.'], 'Doblar la muñeca o balancearte.']; });
EX[FA_SEC] = { g: 'antebrazo', t: 'a', p: 'antebrazo', e: 'manc', pf: true, icon: 'curl' }; EX_PHOTO[FA_SEC] = 'Farmers_Walk'; HOWTO_EX[FA_SEC] = [['Una mancuerna pesada en cada mano, sin straps.', 'Camina derecho de 45 a 60 segundos, hombros atrás.', 'Déjalas antes de que se te resbalen.'], 'Encorvarte o usar straps.'];
FA_INV.concat('Curl martillo').forEach(n => { if (EX[n]) EX[n].fa = 1; });
BODY_FRONT.antebrazo = BODY_BACK.antebrazo = '<ellipse cx="21" cy="80" rx="4" ry="9"/><ellipse cx="79" cy="80" rx="4" ry="9"/>';
VT_GROUPS.splice(5, 0, { k: 'antebrazo', n: 'Antebrazo' }); HY_CUE.antebrazo = 'Deja que el peso ruede hasta los dedos y cierra la mano. Poco peso y sin rebotar.';
MD_CATS.ante = { n: 'Antebrazo medido', ico: 'ruler', shape: 'circle', rib: '#ffb84d' }; { const S = SHELVES.find(x => x.k === 'gym'); if (S) S.cats.push('ante'); }

/* ---------- 1. Plan de antebrazo ---------- */
const fa = () => DB.profile.fa || null, faOn = () => !!(fa() && fa().on);
const faWeek = () => Math.floor(Math.max(0, daysBetween(fa().st, todayStr())) / 7) + 1;
const faPain = () => Object.keys(EX).filter(n => EX[n].g === 'antebrazo').some(n => recentPain(n, 14));
/** Series por ejercicio y días por semana que tocan hoy. */
function faDose() { const w = faWeek(), p = faPain(); return { w, sets: p ? 1 : w <= 4 ? 2 : 3, days: w >= 9 && fa().three && !p ? 3 : 2, p }; }
const faPick = L => L.find(n => EX[n] && okForMe(n));
const faEx = s => [[faPick(['Curl de muñeca con barra', 'Curl de muñeca con mancuerna', 'Curl de muñeca en polea']), '12–20'], [faPick(['Extensión de muñeca con mancuerna', 'Extensión de muñeca con barra', 'Extensión de muñeca en polea']), '15–25'], [faPick(['Curl inverso con barra EZ', 'Curl inverso con barra', 'Curl inverso en polea', 'Curl inverso con mancuernas']), '8–12']].filter(x => x[0]).map(([n, r]) => [n, s, r, 60]);
/** Series de antebrazo entre dos fechas: directas y curl inverso. */
const faSets = (a, b) => DB.lifts.filter(l => l.date >= a && l.date <= b && (exInfo(l.ex).g === 'antebrazo' || FA_INV.includes(l.ex))).length;
const faHas = ex => { const c = {}; (ex || []).forEach(e => { const g = exInfo(e[0]).g; c[g] = (c[g] || 0) + Number(e[1] || 1); }); return { e: c.espalda || 0, b: (c.biceps || 0) + (c.triceps || 0) }; };
/** Días de tu semana que lo llevan (0 = lunes): al final de espalda y de brazo, nunca el día antes de espalda si hay otra opción. */
function faDays() {
  const F = fa(), n = faDose().days; if (F.wd && F.wd.length) return F.wd; if (DB.profile.routine !== 'custom') return null;
  const D = planWk().map((id, i) => { const w = workoutById(id); if (!w || w.hyrox || !w.ex.length) return null; const nx = workoutById(planWk()[(i + 1) % 7]), h = faHas(w.ex); return { i, v: h.e * 2 + h.b * 1.5 + 0.1 - (nx && faHas(nx.ex).e >= 6 ? 5 : 0) }; }).filter(Boolean).sort((a, b) => b.v - a.v), out = [];
  for (const x of D) { if (out.length >= n) break; if (out.every(o => { const k = Math.abs(o - x.i); return Math.min(k, 7 - k) > 1; })) out.push(x.i); } for (const x of D) { if (out.length >= n) break; if (!out.includes(x.i)) out.push(x.i); } return out.sort((a, b) => a - b);
}
/** ¿Esta sesión lo lleva? */
function faToday(s) {
  if (!faOn() || isDeload() || s.reop || s.env === 'hotel' || s.routine === 'libre') return false; const t = s.date, D = faDays(), wk = weekKey(t), did = new Set(DB.lifts.filter(l => l.sid !== s.id && l.date >= wk && l.date <= t && exInfo(l.ex).g === 'antebrazo').map(l => l.date));
  if (did.has(t)) return false; if (D) return D.includes(weekdayIdx(t)); const h = faHas(s.base); return (h.e > 0 || h.b > 0) && did.size < faDose().days && !did.has(addDays(t, -1));
}
function faAdd(s) { const has = sessionExercises(s).map(e => e[0]), L = faEx(faDose().sets).filter(e => !has.includes(e[0])); if (!L.length) return false; s.extra = (s.extra || []).concat(L); s.fa = 1; saveData(); return true; }
const faM = () => (DB.measures || []).filter(m => m.fore > 0).sort((a, b) => a.date < b.date ? -1 : 1);

function openFa(back) {
  const F = fa(), on = faOn(), t = todayStr(), d = on ? faDose() : null, D = on ? faDays() : null, n = faSets(weekKey(t), t), M = faM(), l = M[M.length - 1], due = on && (!l || daysBetween(l.date, t) >= 28), again = () => { const y = $('#modal').scrollTop; openFa(back); $('#modal').scrollTop = y; }, s = activeSession(), P = [['1 a 4', 2, 2], ['5 a 8', 2, 3], ['9 a 12', 3, 3]], pi = on ? Math.min(2, Math.floor((d.w - 1) / 4)) : -1;
  openModal(`<div class="hd-s fa"><h3 class="mt-t">Antebrazo</h3>
    ${on ? `<div class="hd-sc"><b>${n}<i> series</i></b><span>esta semana · semana ${Math.min(d.w, 12)} de 12</span></div>
      ${d.p ? '<div class="hd-a"><b>Marcaste dolor</b><p>Bajé a la mitad las series. Si sigue dos semanas, ve con un médico.</p></div>' : d.w >= 9 && F.three == null ? '<div class="hd-a"><b>¿Te duele el codo o la muñeca?</b><p>Si no, ya puedes pasar a 3 días por semana. Los tendones tardan más que el músculo en adaptarse.</p><button class="block" data-fa3="1">No me duele: 3 días</button><button class="secondary block" data-fa3="0">Me molesta: sigo con 2</button></div>' : d.w > 12 ? '<div class="hd-c">' + ico('check', 20) + '<span class="grow"><b>Terminaste las 12 semanas</b><small>Mide tu antebrazo. Puedes seguir igual para conservarlo.</small></span></div>' : ''}
      <div class="ds-h">Lo que toca</div>${faEx(d.sets).map(e => `<button class="cl-x fa-x" data-fah="${esc(e[0])}">${exIcon(e[0], 40)}<span class="grow"><b>${esc(e[0])}</b><small>${e[1]} × ${e[2]}</small></span>${ico('info', 18)}</button>`).join('')}
      ${D ? `<div class="ds-h">Qué días</div><div class="chips">${WEEKDAYS.map((x, i) => `<button class="chip-btn ${D.includes(i) ? 'on' : ''}" data-fad="${i}" ${workoutById(planWk()[i]) ? '' : 'disabled'}>${x.slice(0, 3)}</button>`).join('')}</div><p class="small muted" style="margin:6px 0 0">Se agrega solo al final de ese entreno. Ese día puedes quitarlo.</p>` : '<p class="small muted">Se agrega solo al final de tus días de espalda o brazo, 2 veces por semana.</p>'}
      ${s && !s.fa ? '<button class="block" id="fa-now" style="margin-top:12px">Agregarlo a mi entreno de ahora</button>' : ''}`
      : `<p>Crece si lo entrenas directo, 2 o 3 veces por semana. Son 3 ejercicios y unos 12 minutos, al final de espalda y de brazo.</p><button class="block" id="fa-go">${F ? 'Empezar de nuevo' : 'Empezar mi plan de 12 semanas'}</button><p class="small muted" style="text-align:center;margin:6px 0 0">Tu rutina no cambia. Lo apagas cuando quieras.</p>`}
    <div class="ds-h">Las 12 semanas</div>${P.map(([a, b, c], i) => `<div class="hd-w${i === pi ? ' on' : i < pi ? ' ok' : ''}"><b>${a}</b><span>${b} días · ${c} series de cada uno${i === 2 ? ', si no hay dolor' : ''}</span></div>`).join('')}
    <div class="ds-h">Tu medida</div>${l ? `<div class="hd-c">${ico('ruler', 20)}<span class="grow"><b>${fmt(l.fore, 1)} cm${M.length > 1 ? ` · ${signed(l.fore - M[0].fore, 1)} desde el ${shortDate(M[0].date)}` : ''}</b><small>${due ? 'Ya toca medirlo otra vez.' : `Se mide cada 4 semanas. La última, el ${shortDate(l.date)}.`}</small></span></div>` : '<p class="small muted">Brazo estirado y puño cerrado, en la parte más gruesa. Cada 4 semanas.</p>'}<button class="secondary block" id="fa-med">Medir mi antebrazo</button>
    <details class="fr-alt"><summary>Cómo hacerlo bien</summary><ul class="mt-ul"><li>Aquí sí llega muy cerca del fallo. Cuando completes todas las repeticiones, sube el peso más chico que puedas.</li><li>Nunca antes de espalda: te quedas sin agarre.</li><li>¿Te duele la muñeca sentado? Hazlo de pie, con la barra por detrás.</li><li>La caminata del granjero da agarre; para tamaño gana el curl de muñeca. Agrégala una vez por semana si quieres.</li><li>Straps, solo en tus series más pesadas.</li><li>En déficit sigue igual: se marca más, aunque la cinta no suba.</li></ul></details>
    <details class="fr-alt"><summary>Qué hacían los campeones</summary><ul class="mt-ul"><li><b>Dorian Yates:</b> llegó a 48 cm sin entrenarlos directo. Lo atribuye en parte a su genética.</li><li><b>Jay Cutler:</b> martillo con cuerda, curl inverso y martillo con mancuernas.</li><li><b>Victor Martinez:</b> tres curls de muñeca de 15 a 25, uno por detrás.</li><li><b>Bruce Lee:</b> curl inverso, muñeca arriba y abajo, y rodillo.</li></ul></details>
    <details class="fr-alt"><summary>Qué tan seguro es</summary><p class="small">Que crece con trabajo directo es bastante seguro: en un estudio engrosó 7.1 % en 4 semanas. Son estudios chicos, de 16 a 43 personas. Nadie sabe cuántas series son ideales: las fechas de este plan y una meta de 12 por semana son un punto de partida.</p></details>
    ${on ? '<button class="ghost block" id="fa-off">Apagar el plan</button>' : ''}<button class="ghost block" id="fa-x">${back ? '← Volver' : 'Cerrar'}</button></div>`, m => {
    m.scrollTop = 0; const q = (id, f) => { const b = $('#' + id, m); if (b) b.onclick = f; }, set = (msg, f) => { const o = JSON.stringify(DB.profile.fa || null); f(); faSync(); saveData(); again(); render(currentTab); snack(msg, 'Deshacer', () => { DB.profile.fa = JSON.parse(o) || undefined; faSync(); saveData(); render(currentTab); if ($('.fa')) again(); }); };
    q('fa-x', () => back ? back() : closeModal()); q('fa-go', () => set('Plan de antebrazo encendido', () => { DB.profile.fa = { on: true, st: t, wd: null }; })); q('fa-off', () => set('Plan de antebrazo apagado', () => { DB.profile.fa = Object.assign({}, F, { on: false }); })); q('fa-med', () => openMeasureForm()); q('fa-now', () => { faAdd(s); closeModal(); showTab('train'); toast('Listo, va al final'); });
    $$('[data-fa3]', m).forEach(b => b.onclick = () => set(b.dataset.fa3 === '1' ? 'Ahora 3 días por semana' : 'Sigues con 2 días', () => { DB.profile.fa = Object.assign({}, F, { three: b.dataset.fa3 === '1', wd: null }); }));
    $$('[data-fad]', m).forEach(b => b.onclick = () => { const i = Number(b.dataset.fad), L = D.includes(i) ? D.filter(x => x !== i) : D.concat(i).sort((a, c) => a - c); if (!L.length) return toast('Deja al menos un día'); if (L.length > 3) return toast('Máximo 3 días: el tendón necesita descansar'); set('Días de antebrazo guardados', () => { DB.profile.fa = Object.assign({}, F, { wd: L }); }); });
    $$('[data-fah]', m).forEach(b => b.onclick = () => techniqueSheet(b.dataset.fah, () => openFa(back)));
  });
}
/** La meta de 12 solo aparece en tu mapa si lo entrenas o tienes el plan. */
function faSync() { if (faOn() || DB.lifts.some(l => exInfo(l.ex).g === 'antebrazo' && l.date >= addDays(todayStr(), -60))) WEEKLY_TARGET.antebrazo = 12; else delete WEEKLY_TARGET.antebrazo; }

/* ---------- 2. Cintura ---------- */
/** Cómo va tu cintura en este déficit. → { k, t, d, due } */
function ciNow() {
  const W = pzWaists(), R = pzRatio(), t = todayStr(); if (!W.length) return { k: 'none', t: 'Mide tu cintura', d: 'Es la medida que importa para la panza, más que la báscula.', due: 1 };
  const l = W[W.length - 1], st = hdDef() ? hdStart() : addDays(t, -84), A = W.filter(m => m.date >= addDays(st, -14)), a = A[0], ds = a ? daysBetween(a.date, l.date) : 0, ch = a ? Math.round((l.waist - a.waist) * 10) / 10 : 0, old = daysBetween(l.date, t), due = old >= 14, T = tpTrend(21), pc = T && T.span >= 13 ? T.pctWeek : null, o = { cm: l.waist, R, ch, ds, due, A, old };
  if (!pzCanLose()) return Object.assign(o, { k: 'stop', t: R && R.r < 0.5 ? 'Tu cintura ya está bien' : 'No te conviene bajar más', d: pzAdult() ? 'No hace falta bajarla.' : 'A tu edad no toca hacer déficit.', due: 0 }); if (A.length < 2 || ds < 7) return Object.assign(o, { k: 'start', t: `Punto de partida: ${pzN(l.waist)} cm`, d: due ? 'Ya toca medirla otra vez.' : `Mídela otra vez el ${shortDate(addDays(l.date, 14))}.` });
  if (ch <= -0.5) return Object.assign(o, { k: 'good', t: `Bajaste ${pzN(-ch)} cm`, d: `En ${Math.round(ds / 7)} ${Math.round(ds / 7) === 1 ? 'semana' : 'semanas'}. Sigue igual.` });
  if (pc != null && pc <= -0.15) return Object.assign(o, { k: 'wait', t: 'Baja tu peso, falta la cintura', d: 'Es normal: la grasa bajo la piel baja más despacio al principio. Sigue igual.' });
  if (ds < 20) return Object.assign(o, { k: 'wait', t: 'Espera un poco más', d: 'En dos semanas puede ser agua, sal o digestión.' });
  return Object.assign(o, { k: 'stuck', t: `${Math.round(ds / 7)} semanas sin bajar`, d: pc == null ? 'Pésate 3 o 4 veces por semana para decirte qué mover.' : 'Ni el peso ni la cintura se mueven. Elige un solo cambio.', act: pc != null });
}
function ciCard() {
  const C = ciNow(), R = C.R, bad = C.k === 'stuck'; return `<div class="ci${bad ? ' warn' : ''}"><div class="ci-h"><span class="grow"><small>Cintura${C.cm ? ` · ${pzSiteOf(pzWaists().slice(-1)[0]) === 'navel' ? 'ombligo' : 'punto medio'}` : ''}</small><b>${C.cm ? `${pzN(C.cm)}<i> cm</i>` : '–'}</b></span>${R ? `<span class="ci-g"><small>Meta</small><b>${pzN(R.goal)}<i> cm</i></b></span>` : ''}</div>
    ${R ? `<div class="ca-wb"><i style="width:${Math.max(4, Math.min(100, R.goal / R.cm * 100))}%"></i></div>` : ''}<p><b>${esc(C.t)}.</b> ${esc(C.d)}</p>${C.act ? '<button class="secondary block" data-cia="k">Comer 125 kcal menos</button><button class="secondary block" data-cia="s">Caminar 2,000 pasos más</button>' : ''}<div class="ci-b"><button class="${C.due ? '' : 'secondary'}" data-cim>${C.cm ? 'Medir' : 'Poner mi medida'}</button><button class="ghost" data-cio>Mi plan</button></div></div>`;
}
function ciBind(m, again) {
  $$('[data-cim]', m).forEach(b => b.onclick = () => openMeasureForm()); $$('[data-cio]', m).forEach(b => b.onclick = () => openCintura(() => openMode()));
  $$('[data-cia]', m).forEach(b => b.onclick = () => b.dataset.cia === 'k' ? hdDo('125 kcal menos al día', () => { hdFood(-125); ciReset(); }, again) : hdDo('Tu meta de pasos sube 2,000', () => { DB.profile.steps = (DB.profile.steps || 9000) + 2000; ciReset(); }, again));
}
/** Después de un cambio se vuelve a esperar 3 semanas. */
const ciReset = () => { DB.profile.ciAt = todayStr(); };
function openCintura(back) {
  const C = ciNow(), g = caGoal(), t = todayStr(), m7 = caMin(weekKey(t), t), T = targets(), men = !fem(), lim = men ? 90 : 80, kg = currentWeight() || 75, cut = hdDef(), no = nnNoCut(), hi = C.cm && pzAdult() && (C.cm > lim || (C.R && C.R.r >= 0.5));
  openModal(`<div class="hd-s"><h3 class="mt-t">Bajar panza</h3>${ciCard()}
    ${cut || no ? '' : '<div class="hd-a"><b>Hoy comes para crecer</b><p>Así la panza no baja. Baja cuando comes menos de lo que gastas: eso es el modo déficit. El antebrazo sí lo puedes trabajar ya.</p><button class="block" id="ci-def">Ver el modo déficit</button></div>'}
    ${hi ? `<p class="small muted">${C.cm > lim ? `En México se marca riesgo arriba de ${lim} cm en ${men ? 'hombres' : 'mujeres'}. ` : ''}Vale la pena un chequeo de glucosa, colesterol y presión.</p>` : ''}
    <div class="ds-h">Tu semana</div>
    <div class="hd-c">${ico('footprints', 20)}<span class="grow"><b>Caminata rápida: ${m7} de ${cut ? g : 150} min</b><small>${cut && g < 150 ? 'Sube poco a poco hasta 150 en tres semanas.' : '30 minutos, 5 días.'} Puedes hablar, pero no cantar. Cuenta en Cardio.</small></span></div><button class="secondary block" id="ci-ca">Ir a Cardio</button>
    <div class="hd-c" style="margin-top:8px">${ico('utensils', 20)}<span class="grow"><b>${cut ? `${nKcal(T.kcal)} kcal y ${T.protein} g de proteína` : 'De 400 a 500 kcal menos de las que gastas'}</b><small>Baja cerca de ${fmt(kg * 0.005, 2)} kg por semana.</small></span></div>
    <div class="hd-c">${ico('dumbbell', 20)}<span class="grow"><b>Tus pesas, igual y con el mismo peso</b><small>Abdomen 2 o 3 días, 3 o 4 series, subiendo peso.</small></span></div>
    <div class="hd-c">${ico('moon', 20)}<span class="grow"><b>Dormir 7 horas, sin refresco y poco alcohol</b><small>Con 4 horas por noche creció la grasa de la panza en 2 semanas.</small></span></div>
    <details class="fr-alt"><summary>¿Y los abdominales?</summary><p class="small">Hacen que se marque, pero no queman la panza. Al juntar 13 estudios con 1,158 personas, entrenar una zona no quitó más grasa de ahí. Un estudio de 16 personas dice lo contrario, con sesiones de 84 minutos: no cambia el consejo.</p></details>
    <details class="fr-alt"><summary>Qué funciona, en orden</summary><ul class="mt-ul"><li><b>Comer menos de lo que gastas:</b> casi el doble de efecto que el ejercicio en la grasa interna (40 estudios).</li><li><b>Caminar o cardio:</b> cada 30 minutos por semana quitan 0.56 cm de cintura, en gente con sobrepeso (116 estudios).</li><li><b>Pesas:</b> cuidan tu músculo mientras bajas.</li><li><b>Sueño, proteína y fibra:</b> ayudan. La evidencia es menor.</li><li><b>No funcionan:</b> fajas, cremas, sudar más ni tés. La faja y el sudor solo quitan agua.</li></ul></details>
    <details class="fr-alt"><summary>Hay dos grasas en la panza</summary><p class="small">La interna empuja la panza hacia afuera, es la de más riesgo y baja primero. La que pellizcas está bajo la piel y baja más despacio.</p></details>
    <button class="kit-item" id="ci-pz">${ico('activity', 22)}<span class="grow"><b>¿Cambia mucho en un día?</b><small>Entonces es hinchazón, no grasa. Averígualo aquí</small></span>${ico('chevron-right', 16)}</button>
    <button class="ghost block" id="ci-x">${back ? '← Volver' : 'Cerrar'}</button></div>`, m => {
    m.scrollTop = 0; const q = (id, f) => { const b = $('#' + id, m); if (b) b.onclick = f; }; ciBind(m, () => openCintura(back)); const o = $('[data-cio]', m); if (o) o.remove(); q('ci-x', () => back ? back() : closeModal()); q('ci-ca', () => openCardio()); q('ci-def', () => openModeSwitch('def', () => openCintura(back))); q('ci-pz', () => openPanza());
  });
}

/* ---------- 3. Conexión ---------- */
{ const a = ciNow; ciNow = function () { const C = a(), x = DB.profile.ciAt; if (C.k === 'stuck' && x && daysBetween(x, todayStr()) < 21) return Object.assign(C, { k: 'wait', t: 'Dale tiempo a tu cambio', d: `Revisa otra vez el ${shortDate(addDays(x, 21))}.`, act: 0 }); return C; }; }
window.addEventListener('load', () => {
  faSync();
  const wv = weekVolume; weekVolume = function () { const r = wv.apply(this, arguments), a = addDays(todayStr(), -6), n = DB.lifts.filter(l => l.date >= a && (l.rir == null || l.rir <= 3) && FA_INV.includes(l.ex)).length; if (n) r.groups.antebrazo = (r.groups.antebrazo || 0) + n; return r; };
  const ss = startSession; startSession = function () { const r = ss.apply(this, arguments); try { const s = activeSession(); if (s && !s.faDone) { s.faDone = 1; if (faToday(s)) faAdd(s); saveData(); } } catch (e) { console.error(e); } return r; };
  /* La caminata se anota en segundos: no da récords de repeticiones ni kilos */
  const cr = checkSetRecords; checkSetRecords = function (x) { return x && x.ex === FA_SEC ? [] : cr.apply(this, arguments); };
  const sv = sessionVolume; sessionVolume = function (id) { return sv.apply(this, arguments) - DB.lifts.filter(l => l.sid === id && l.ex === FA_SEC).reduce((a, l) => a + liftKg(l), 0); };
  const ed = exDefaults; exDefaults = function (n) { return n === FA_SEC ? [n, 2, '45–60 s', 90] : EX[n] && EX[n].g === 'antebrazo' ? [n, 3, /^Ext/.test(n) ? '15–25' : '12–20', 60] : ed.apply(this, arguments); };
  const mx = mdCtx; mdCtx = function () { const L = DB.lifts; let c; try { if (L.some(l => l.ex === FA_SEC)) DB.lifts = L.filter(l => l.ex !== FA_SEC); c = mx.apply(this, arguments); } finally { DB.lifts = L; } c.foreMax = Math.max(0, ...faM().map(m => m.fore)); c.foreSes = new Set(L.filter(l => exInfo(l.ex).g === 'antebrazo').map(l => l.date)).size; return c; };
  const mc = mdCatalog; mdCatalog = function () {
    const out = mc.apply(this, arguments); if (out.fa) return out; out.fa = 1; const C = MD_CATS.ante, add = (f, L, n, d, sub, stat) => L.forEach((x, i) => out.push({ id: `${f}-${x}`, n: n(x), d: d(x), lab: String(x), sub, stat, goal: x, cat: 'ante', fam: f, tier: Math.min(5, Math.floor(i / L.length * 6)), ord: i, ico: C.ico, dir: 'up', score: i }));
    add('fore', [24, 26, 28, 30, 31, 32, 33, 34, 35, 36, 37, 38, 39, 40, 42, 44, 46], x => `Antebrazo de ${x} cm`, x => `Mide ${x} cm de antebrazo, brazo estirado y puño cerrado.`, 'CM', 'foreMax'); add('fses', [1, 5, 10, 24, 50, 100], x => x === 1 ? 'Primer día de antebrazo' : `${x} días de antebrazo`, x => `Entrena antebrazo directo ${x} ${x === 1 ? 'día' : 'días'}.`, 'DÍAS', 'foreSes'); return out;
  };
  const vg = vtGroupOf; vtGroupOf = m => m.cat === 'ante' ? 'antebrazo' : vg(m); const vf = vtFamName; vtFamName = (f, m) => m.cat === 'ante' ? f.startsWith('fses') ? 'Antebrazo · días' : 'Antebrazo · cm' : vf(f, m);
  const sm = swMuscles; swMuscles = function (c) { const o = Object.assign({}, c); const rest = Object.keys(o).reduce((a, g) => a + (g !== 'antebrazo' && SW_GN[g] ? o[g] : 0), 0); if (o.antebrazo && rest && o.antebrazo <= rest) delete o.antebrazo; return sm(o); };
  /* Medidas */
  const mf = openMeasureForm; openMeasureForm = function (id) {
    const r = mf.apply(this, arguments), m = $('#modal'), g = $('#m-hip', m), x = DB.measures.find(q => q.id === id); if (!g || $('#m-fore', m)) return r;
    g.closest('.grid2').insertAdjacentHTML('beforeend', `<label>Antebrazo (cm)<input id="m-fore" inputmode="decimal" value="${x && x.fore ? x.fore : ''}" placeholder="puño cerrado"></label>`); const b = $('#m-save', m), f = b.onclick;
    b.onclick = () => { const v = num($('#m-fore', m).value); if (v != null && (v < 12 || v > 70)) return toast('Revisa el antebrazo: va en centímetros'); const d = $('#m-date', m).value || todayStr(), only = v != null && ['waist', 'chest', 'arm', 'hip'].every(k => num($('#m-' + k, m).value) == null);
      if (only) { const o = DB.measures.find(q => q.id === id); if (o) { ['waist', 'chest', 'arm', 'hip'].forEach(k => { o[k] = null; }); o.fore = v; o.date = d; } else DB.measures.push({ id: uid(), date: d, waist: null, chest: null, arm: null, hip: null, fore: v }); saveData(); closeModal(); render(currentTab); if (typeof mdScanSoon === 'function') mdScanSoon(); return toast(`Tu antebrazo: ${fmt(v, 1)} cm`); }
      const had = new Set(DB.measures); f(); const n = DB.measures.find(q => !had.has(q)); if (n && v != null) { n.fore = v; saveData(); if (typeof mdScanSoon === 'function') mdScanSoon(); } }; return r;
  };
  const rm = renderMeasures; renderMeasures = function (el) {
    const r = rm.apply(this, arguments), M = faM(), l = M[M.length - 1]; if (l) { const c = $('#waist-chart', el), k = c && c.closest('.card'); if (k) k.insertAdjacentHTML('afterend', `<button class="kit-item" id="fa-me" style="margin:10px 0">${ico('ruler', 22)}<span class="grow"><b>Antebrazo: ${fmt(l.fore, 1)} cm</b><small>${M.length > 1 ? `${signed(l.fore - M[0].fore, 1)} cm desde el ${shortDate(M[0].date)}` : shortDate(l.date)}</small></span>${ico('chevron-right', 16)}</button>`); const b = $('#fa-me', el); if (b) b.onclick = () => openFa(); } return r;
  };
  /* Entrenar y modo */
  const om = openMode; openMode = function () {
    const r = om.apply(this, arguments), m = $('#modal'), again = () => openMode(1); if (hdDef()) { const g = [...m.querySelectorAll('.ds-h')].find(x => /^Tus series/.test(x.textContent)); if (g) g.insertAdjacentHTML('beforebegin', ciCard()); }
    const k = $('.hd-s .kit-list', m); if (k) { k.insertAdjacentHTML('afterbegin', `<button class="kit-item" id="hd-fa">${ico('dumbbell', 22)}<span class="grow"><b>Antebrazo</b><small>${faOn() ? `Semana ${Math.min(12, faWeek())} de 12` : 'Plan de 12 semanas, 12 minutos'}</small></span>${ico('chevron-right', 16)}</button>${hdDef() ? '' : `<button class="kit-item" id="hd-ci">${ico('ruler', 22)}<span class="grow"><b>Bajar panza</b><small>Qué sí funciona, con tu cintura</small></span>${ico('chevron-right', 16)}</button>`}`); $('#hd-fa', m).onclick = () => openFa(() => openMode()); const c = $('#hd-ci', m); if (c) c.onclick = () => openCintura(() => openMode()); }
    ciBind(m, again); return r;
  };
  const rt = renderTrain; renderTrain = function () {
    const r = rt.apply(this, arguments), a = $('#view-train .tr-as'); if (a && !$('[data-fa]', a)) { const c = $('[data-hdc]', a), h = `<button data-fa class="${faOn() ? 'on' : ''}">${ico('dumbbell', 16)}<b>Antebrazo</b></button><button data-ci>${ico('ruler', 16)}<b>Bajar panza</b></button>`; if (c) c.insertAdjacentHTML('beforebegin', h); else a.insertAdjacentHTML('afterbegin', h); $('[data-fa]', a).onclick = () => openFa(); $('[data-ci]', a).onclick = () => openCintura(); } return r;
  };
  if (!DB.profile.faM) { DB.profile.faM = 1; medalScan({ silent: true }); saveData(); }
  if (currentTab === 'train') renderTrain();
});
