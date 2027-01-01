'use strict';
/* =====================================================================
 *  72.0 · CARDIO, EN SU PROPIO ESPACIO
 *  Pedido del dueño: separar el cardio de las pesas y tener un lugar solo para cardio, con sus máquinas.
 *   1. Arriba en Entrenar: Pesas | Cardio. Cambiar no toca tu rutina ni tu disciplina.
 *   2. Tus aparatos con foto. Cada uno con sesiones guiadas, cronómetro propio y tus marcas en ese aparato.
 *   3. Tu semana en minutos, contra tu meta. La meta sale de tu modo (hipertrofia o déficit) y tú la cambias.
 *   4. Correr con GPS y la caminadora usan el motor que ya existía; todo cae en el mismo historial.
 *  Lo que estaba mezclado con las pesas (Actividad y Otras actividades) se mudó aquí.
 *  Fotos: Free Exercise DB (dominio público). En la copia del dueño, las de los fabricantes (PFM_IMG).
 *  Se guarda en DB.activities { maq, ses, lvl, pisos, m } y DB.profile.ca = { goal, live, mins }.
 *  Las calorías del cardio no se suman a la comida: las consolas las inflan y ya cuentan en tu actividad.
 * ===================================================================== */
/* n nombre · f foto del fabricante · p foto libre · ty actividad · u distancia (km, m, pisos) · lv qué se ajusta · d para qué · c cómo usarla */
const CA_M = {
  cinta: { n: 'Caminadora', p: 'Walking_Treadmill', ty: 'caminar', u: 'km', run: 1, d: 'Camina o corre. Con inclinación trabaja más el glúteo sin golpear la rodilla.', c: ['Sujeta el clip de seguridad a tu ropa.', 'Camina erguido, sin colgarte del manubrio. Si necesitas sostenerte, baja la inclinación.', 'Baja la velocidad poco a poco antes de pararte.'] },
  eliptica: { n: 'Elíptica', p: 'Elliptical_Trainer', ty: 'eliptica', u: 'km', lv: 'Resistencia', d: 'Sin impacto en rodillas, y también trabajan los brazos.', c: ['Todo el pie apoyado y el torso derecho.', 'Empuja y jala las manijas: no solo las sostengas.', 'Si vas muy rápido sin esfuerzo, sube la resistencia.'] },
  bici: { n: 'Bici fija', p: 'Bicycling_Stationary', ty: 'bici', u: 'km', lv: 'Nivel', d: 'De los que menos cansan tus piernas para el día de pesas.', c: ['Asiento a la altura de tu cadera: abajo, la rodilla queda casi estirada.', 'De 70 a 90 vueltas por minuto es un ritmo cómodo.', 'No te encorves sobre el manubrio.'] },
  recumb: { n: 'Recumbente', p: 'Recumbent_Bike', ty: 'bici', u: 'km', lv: 'Nivel', d: 'Bici con respaldo: la más cómoda para la espalda.', c: ['Acerca el asiento hasta que la rodilla quede casi estirada.', 'Espalda pegada al respaldo.', 'Empuja con toda la planta del pie.'] },
  escalera: { n: 'Escaladora', p: 'Stairmaster', ty: 'escalera', u: 'pisos', lv: 'Nivel', d: 'La más intensa para glúteo y pierna.', c: ['Empieza en nivel bajo: sube rápido la respiración.', 'Manos ligeras en el barandal, sin recargarte.', 'Pisa con todo el pie y empuja con el talón.'] },
  remoerg: { n: 'Remo', p: 'Rowing_Stationary', ty: 'remo', u: 'm', lv: 'Palanca', d: 'Cuerpo completo: pierna, espalda y brazo.', c: ['Primero piernas, luego espalda y al final brazos. De regreso, al revés.', 'De 22 a 28 remadas por minuto. Más fuerza, no más prisa.', 'Palanca entre 3 y 5: más alto no es mejor.'] },
  arc: { n: 'Arc Trainer', ty: 'eliptica', u: 'km', lv: 'Resistencia', d: 'Entre elíptica y escaladora, con poca carga en la rodilla.', c: ['Torso derecho y pies completos en el pedal.', 'Más inclinación, más glúteo.', 'Empieza con resistencia baja.'] },
  ube: { n: 'Bici de brazos', ty: 'brazos', u: 'km', lv: 'Nivel', d: 'Para cuando te duele la pierna o quieres descansarla.', c: ['Eje a la altura de tus hombros.', 'Codos siempre un poco doblados.', 'Alterna hacia adelante y hacia atrás.'] },
  recstep: { n: 'Escaladora sentada', ty: 'escalera', u: null, lv: 'Nivel', d: 'Sentado y sin impacto: brazos y piernas a la vez.', c: ['Ajusta el asiento para no estirar por completo la rodilla.', 'Espalda pegada al respaldo.', 'Empuja con piernas y brazos.'] },
  airbike: { n: 'Air bike', ty: 'bici', u: 'km', lv: null, d: 'Brazos y piernas. Entre más fuerte pedaleas, más resiste.', c: ['Asiento a la altura de tu cadera.', 'Empuja y jala con los brazos.', 'Ideal para intervalos cortos: cansa rápido.'] },
  ski: { n: 'SkiErg', ty: 'ski', u: 'm', lv: 'Palanca', d: 'Espalda, abdomen y brazos, casi sin pierna.', c: ['Jala con todo el cuerpo: dobla la cadera al bajar.', 'Brazos casi estirados al subir.', 'Palanca entre 3 y 6.'] },
  cuerda: { n: 'Cuerda', p: 'Rope_Jumping', ty: 'cuerda', u: null, lv: null, out: 1, d: 'Mucho en poco tiempo.', c: ['Saltos bajitos, con la punta del pie.', 'Gira con las muñecas, no con los brazos.', 'Con dolor de rodilla o tobillo, mejor elíptica.'] },
  andar: { n: 'Caminar', ty: 'caminar', u: 'km', lv: null, out: 1, d: 'El más fácil de sostener, y casi no te quita recuperación.', c: ['A buen paso: puedes platicar, pero no cantar.', 'Suma con tus pasos del día.'] },
  calle: { n: 'Bici de calle', ty: 'bici', u: 'km', lv: null, out: 1, d: 'Afuera, a tu ritmo.', c: ['Siempre con casco.', 'Lleva agua si pasas de una hora.'] },
  nado: { n: 'Nadar', ty: 'nadar', u: 'm', lv: null, out: 1, d: 'Sin impacto y de cuerpo completo.', c: ['Alterna vueltas suaves y descansos cortos.', 'Anótalo al salir: no metas el teléfono al agua.'] }
};
ICONS_L.pause = ICONS_L.pause || '<rect x="14" y="3" width="5" height="18" rx="1"/> <rect x="5" y="3" width="5" height="18" rx="1"/>';   // Lucide, licencia ISC
const CA_ICO = { andar: 'footprints', calle: 'bike', nado: 'activity', cuerda: 'timer', correr: 'footprints' };
ACTIVITY_TYPES.brazos = ['💪', 'Bici de brazos']; ACTIVITY_TYPES.ski = ['🎿', 'SkiErg']; ACTIVITY_TYPES.cuerda = ['⏱️', 'Cuerda']; ['brazos', 'ski', 'cuerda'].forEach(k => CARDIO.add(k)); Object.assign(SW_AC, { brazos: ['Br', 'Bici de brazos'], ski: ['Sk', 'SkiErg'], cuerda: ['Cu', 'Cuerda'] });
/** Lo que se anotó sin aparato (correr a mano, deporte, circuito) también se puede corregir. */
const caGen = ty => ({ n: (ACTIVITY_TYPES[ty] || [])[1] || 'Cardio', ty, u: DISTANCE_TYPES.includes(ty) ? 'km' : null, lv: null });
/* Sin foto libre: dibujo propio */
const CA_DRAW = {
  arc: '<circle cx="88" cy="46" r="15"/><circle cx="88" cy="46" r="3"/><path d="M73 48 40 58M76 54 44 68M30 72h72M58 62 48 20M66 58 60 16M48 20l-6-2M60 16l-6-2M96 34l4-18h-12"/>',
  ube: '<path d="M34 72h64M44 72V22h18M62 22v-8H50M84 72V52M72 50h26M98 50V30"/><circle cx="60" cy="36" r="6"/><path d="m56 40-12 8M64 32l12-8M42 46l5 5M73 21l5 5"/>',
  recstep: '<path d="M28 74h70M92 74V56H70M92 56l8-30M34 74l8-34h14v12M42 40l22-14M46 46l24-6M56 58l16 2"/><circle cx="46" cy="34" r="9"/><path d="M60 22v8M68 36v8"/>',
  airbike: '<circle cx="40" cy="46" r="19"/><circle cx="40" cy="46" r="3"/><path d="M40 27v38M21 46h38M27 33l26 26M53 33 27 59M26 74h70M40 46h32l12 26M72 46l6-16M70 30h16M72 46 56 16h-9"/><circle cx="68" cy="58" r="5"/>',
  ski: '<path d="M44 76h32M60 76V10M52 10h16M52 10v6M68 10v6M54 16 36 46M66 16l18 30M33 46l6 3M81 49l6-3"/><circle cx="60" cy="24" r="8"/><path d="M54 58h12"/>'
};
function caPic(id, big) {
  const M = CA_M[id], f = pfmHas(id); if (f) return `<span class="ca-pic f"><img src="${pfmUrl(id)}" alt="" loading="lazy"></span>`;
  if (M && M.p) return `<span class="ca-pic"><img src="img/ex/${M.p}-0.webp" alt="" loading="lazy"></span>`;
  return CA_DRAW[id] ? `<span class="ca-pic d"><svg viewBox="16 4 92 76" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${CA_DRAW[id]}</svg></span>` : `<span class="ca-pic d">${ico(CA_ICO[id] || 'heart-pulse', big ? 48 : 30)}</span>`;
}
const caS = () => DB.profile.ca = DB.profile.ca || {};
const caN = v => fmt(v, v < 10 && v % 1 ? 1 : 0);
/** ¿Está en tu gimnasio? En Planet Fitness manda lo que marcaste. Lo demás sale en "Más aparatos", nunca se bloquea. */
function caHas(id) { if (isPF()) { const m = PF_MACHINES.find(x => x.id === id); return !!m && pfHas(m); } return !['arc', 'ube', 'recstep'].includes(id); }

/* ---------- 1. Un solo historial ---------- */
const CA_OLD = { eliptica: 'eliptica', bici: 'bici', escalera: 'escalera', remo: 'remoerg', caminar: 'andar', nadar: 'nado' };
/** Todo tu cardio, lo más nuevo primero: aparatos, caminadora, carreras y HYROX. */
function caLog() {
  const A = (DB.activities || []).filter(a => CARDIO.has(a.type) && a.type !== 'reto').map(a => ({ src: 'act', id: a.id, date: a.date, t: a.t || parseDate(a.date).getTime(), q: a.maq || (a.wod ? null : CA_OLD[a.type]) || null, n: a.maq && CA_M[a.maq] ? CA_M[a.maq].n : a.note || (ACTIVITY_TYPES[a.type] || [])[1] || 'Cardio', min: a.min || 0, km: a.km || 0, lvl: a.lvl, pisos: a.pisos, rpe: a.rpe, ses: a.ses, disc: a.wod ? (wodById(a.wod) || {}).disc : null }));
  const R = (DB.runs || []).map(r => ({ src: 'run', id: r.id, date: r.date, t: r.start || parseDate(r.date).getTime(), q: r.source === 'cinta' ? 'cinta' : 'correr', n: r.source === 'cinta' ? 'Caminadora' : 'Carrera', min: (r.dur || 0) / 60, km: r.km || 0, rpe: r.rpe, ses: r.title, rs: r.source }));
  const H = DB.hyrox ? (DB.hyrox.sessions || []).map(s => ({ src: 'hx', id: s.id, date: s.date, t: s.t || parseDate(s.date).getTime(), q: null, n: s.n || 'HYROX', min: (s.dur || 0) / 60, km: 0 })) : [];
  return A.concat(R, H).filter(x => x.min > 0).sort((a, b) => b.date < a.date ? -1 : b.date > a.date ? 1 : b.t - a.t);
}
const caMin = (a, b) => Math.round(caLog().filter(x => x.date >= a && x.date <= b).reduce((s, x) => s + x.min, 0));
/** Meta semanal: la tuya, o la que pide tu modo. */
function caGoal() { const g = caS().goal; if (g) return g; const m = hdMode(); if (m === 'def') { const n = ((DB.profile.hd || {}).card || {}).n || 0; return n >= 150 ? n : [60, 100, 150][Math.min(2, hdWeek() - 1)]; } return m === 'vol' ? 60 : 90; }
const caDist = (x, M) => x.pisos ? `${x.pisos} pisos` : x.km ? M && M.u === 'm' ? `${nKcal(Math.round(x.km * 1000))} m` : `${fmt(x.km, 2)} km` : '';
/** Tus marcas en un aparato. */
function caBest(id, skip) {
  const L = caLog().filter(x => x.q === id && x.id !== skip), mx = (f, F) => L.filter(F || (() => true)).reduce((a, x) => f(x) > (a ? f(a) : 0) ? x : a, null);
  return { n: L.length, last: L[0] || null, min: mx(x => x.min), dist: mx(x => x.pisos || x.km || 0), tt: mx(x => x.pisos || x.km || 0, x => x.ses === 'tt'), lvl: mx(x => x.lvl || 0, x => x.min >= 10) };
}

/* ---------- 2. Sesiones ---------- */
const caRep = (n, a, b) => Array.from({ length: n }, (_, i) => i < n - 1 ? [a, b] : [a]).flat();
/* k: 0 afloja · 1 suave · 2 fuerte · 3 con todo */
const CA_SES = {
  sua: { n: 'Suave', d: 'Puedes platicar. Es la base y casi no te quita recuperación.', st: m => [['Suave', m * 60, 1]] },
  int: { n: 'Intervalos 30/90', d: '8 veces: 30 s fuerte y 90 s suave.', h: 1, st: () => [['Calienta', 180, 0], ...caRep(8, ['Fuerte', 30, 2], ['Suave', 90, 0]), ['Afloja', 180, 0]] },
  pir: { n: 'Pirámide', d: '1, 2, 3, 2 y 1 minutos fuertes.', h: 1, st: () => [['Calienta', 300, 0], ['Fuerte', 60, 2], ['Suave', 60, 0], ['Fuerte', 120, 2], ['Suave', 120, 0], ['Fuerte', 180, 2], ['Suave', 120, 0], ['Fuerte', 120, 2], ['Suave', 60, 0], ['Fuerte', 60, 2], ['Afloja', 180, 0]] },
  x44: { n: '4 × 4', d: '4 minutos fuertes y 3 suaves, 4 veces. Sube tu condición (Helgerud 2007).', h: 1, st: () => [['Calienta', 420, 0], ...caRep(4, ['Fuerte', 240, 2], ['Suave', 180, 0]), ['Afloja', 240, 0]] },
  tab: { n: '20/10', d: '8 veces: 20 s con todo y 10 s de descanso. Corto y muy duro.', h: 1, st: () => [['Calienta', 300, 0], ...caRep(8, ['Con todo', 20, 3], ['Descansa', 10, 0]), ['Afloja', 180, 0]] },
  tt: { n: 'Contrarreloj de 10 min', d: 'Lo más lejos que puedas. Tu marca para romper cada mes.', h: 1, st: () => [['Calienta', 180, 0], ['Lo más lejos que puedas', 600, 3], ['Afloja', 120, 0]] },
  lib: { n: 'Libre', d: 'Cronómetro y ya. Tú decides cuándo parar.', st: () => null }
};
const caSesOf = id => ['sua', 'int', 'pir', 'x44', 'tab', 'tt', 'lib'].filter(k => k !== 'tt' || (CA_M[id].u && !CA_M[id].out)).filter(k => !['x44', 'pir'].includes(k) || !['cuerda', 'nado'].includes(id));
const caDur = st => st ? st.reduce((a, s) => a + s[1], 0) : 0;
const CA_ZN = [null, ['Suave: puedes platicar', 0.6, 0.7], ['Fuerte: solo frases cortas', 0.85, 0.95], ['Con todo', 0.9, 1]];
const caZone = k => { const z = CA_ZN[k || 1], x = maxHr(); return `${k ? z[0] : 'Muy suave: recupera'} · ${k ? `${Math.round(x * z[1])} a ${Math.round(x * z[2])}` : `menos de ${Math.round(x * 0.65)}`} ppm`; };

/* ---------- 3. Cronómetro (cuenta con el reloj: cerrar la app no lo descuadra) ---------- */
let CA_T = null;
const caLive = () => caS().live || null;
const caSec = L => Math.max(0, ((L.pauseAt || Date.now()) - L.start - L.paused) / 1000);
/** En qué paso va: { i, left, done } */
function caAt(L) { if (!L.st) return null; let p = caSec(L) + L.skip; for (let i = 0; i < L.st.length; i++) { if (p < L.st[i][1]) return { i, left: Math.ceil(L.st[i][1] - p) }; p -= L.st[i][1]; } return { i: L.st.length - 1, left: 0, done: 1 }; }
function caStart(id, ses, min) {
  if (caLive()) { toast('Ya tienes un cardio en curso'); return caGo(); } const b = caBest(id), st = CA_SES[ses].st(min || 20);
  caS().live = { q: id, ses, n: CA_SES[ses].n + (ses === 'sua' ? ` · ${min} min` : ''), st, start: Date.now(), paused: 0, pauseAt: null, skip: 0, lvl: CA_M[id].lv ? (b.last && b.last.lvl) || 5 : null, lt: 0, ls: 0, i: 0 };
  saveData(); keepScreenOn(true); vibrate(40); say(st ? `${CA_M[id].n}. ${st[0][0]}, ${caTxt(st[0][1])}.` : `${CA_M[id].n}. Empieza a tu ritmo.`); caGo();
}
const caTxt = s => s >= 60 ? `${Math.floor(s / 60)} ${s < 120 ? 'minuto' : 'minutos'}${s % 60 ? ` ${s % 60}` : ''}` : `${s} segundos`;
/** Guarda cuánto tiempo llevas en cada nivel para sacar el promedio. */
function caLvMark(L) { if (L.lvl == null) return; const s = caSec(L); L.ls += L.lvl * Math.max(0, s - L.lt); L.lt = s; }
function caGo() { TRV = 'cardio'; closeModal(true); if (currentTab === 'train') renderTrain(); else showTab('train'); window.scrollTo(0, 0); caTick(); }
function caTick() {
  clearInterval(CA_T); const L = caLive(); if (!L) return; CA_T = setInterval(caStep, 500); caStep();
}
function caStep() {
  const L = caLive(); if (!L) { clearInterval(CA_T); return; } const p = caAt(L), root = $('#ca-live'), put = (id, t) => { const e = document.getElementById(id); if (e && e.textContent !== t) e.textContent = t; };
  put('ca-seg', durStr(caSec(L))); put('ca-bar-t', durStr(caSec(L)));
  if (p && !L.pauseAt) {
    if (p.done && !L.done) {
      const tot = caDur(L.st) - L.skip; L.done = 1; if (caSec(L) > tot + 60) L.pauseAt = L.start + L.paused + tot * 1000; caLvMark(L);   // la app estuvo cerrada: no suma ese tiempo
      vibrate(200); wpBeep(true); say('Terminaste. Buen trabajo.'); if (root) { L.ask = 1; caLiveDraw(); caFinish(); } else snack('Terminaste tu cardio', 'Guardar', () => caGo(), 15000); saveData(); return;
    }
    if (p.i !== L.i && !p.done) { L.i = p.i; saveData(); vibrate(L.st[p.i][2] >= 2 ? 160 : 60); wpBeep(true); say(`${L.st[p.i][0]}, ${caTxt(L.st[p.i][1])}.`); if (root) caLiveDraw(); }
    else if (p.left <= 3 && p.left > 0 && L.bp !== p.i + '|' + p.left) { L.bp = p.i + '|' + p.left; wpBeep(false); }
  }
  if (!root) return; put('ca-big', p && !p.done ? mmss(p.left) : durStr(caSec(L))); put('ca-tot', durStr(caSec(L)));
}
function caLiveHtml() {
  const L = caLive(), M = CA_M[L.q], p = caAt(L), s = p && !p.done ? L.st[p.i] : null, nx = s && L.st[p.i + 1], b = caBest(L.q);
  return `<div class="ca-live k${s ? s[2] : 1}${L.pauseAt ? ' off' : ''}" id="ca-live"><div class="ca-lh">${caPic(L.q)}<span class="grow"><b>${esc(M.n)}</b><small>${esc(L.n)}${L.pauseAt ? ' · en pausa' : ''}</small></span></div>
    <div class="ca-ph" aria-live="polite">${s ? esc(s[0]) : p ? 'Terminaste' : 'Tiempo'}</div><div class="ca-big" id="ca-big">${p && !p.done ? mmss(p.left) : durStr(caSec(L))}</div>
    <p class="ca-zn">${esc(caZone(s ? s[2] : 1))}</p>
    ${L.st && L.st.length > 1 ? `<div class="ca-sg" aria-hidden="true">${L.st.map((x, i) => `<i class="k${x[2]}${i < p.i || p.done ? ' ok' : i === p.i ? ' on' : ''}" style="flex:${Math.max(x[1], caDur(L.st) / 60)}"></i>`).join('')}</div>` : ''}
    ${L.st ? `<div class="ca-nx"><span>${nx ? `Sigue: <b>${esc(nx[0])}</b> ${mmss(nx[1])}` : L.st.length > 1 ? 'Último tramo' : ''}</span><span>Llevas <b id="ca-tot">${durStr(caSec(L))}</b></span></div>` : ''}
    ${L.lvl != null ? `<div class="ca-lv"><span>${M.lv}</span><button data-calv="-1" aria-label="Bajar ${M.lv.toLowerCase()}">−</button><b>${L.lvl}</b><button data-calv="1" aria-label="Subir ${M.lv.toLowerCase()}">+</button></div>` : ''}
    ${L.ses === 'tt' && b.tt ? `<p class="ca-zn">Tu marca: <b>${caDist(b.tt, M)}</b></p>` : ''}
    <div class="ca-bt"><button class="secondary" id="ca-pz">${ico(L.pauseAt ? 'play' : 'pause', 18, 'lead')}${L.pauseAt ? 'Seguir' : 'Pausa'}</button><button id="ca-fin">Terminar</button></div>
    ${s && nx ? '<button class="ghost block" id="ca-sk">Saltar este tramo</button>' : ''}
    <label class="habit ca-vz"><input type="checkbox" id="ca-voz" ${DB.profile.runVoice !== false ? 'checked' : ''}> Avisarme con voz</label></div>`;
}
function caLiveDraw() { const r = $('#ca-live'); if (!r) return; r.outerHTML = caLiveHtml(); caLiveBind($('#view-train')); }
function caLiveBind(v) {
  const L = caLive(), on = (id, f) => { const b = $('#' + id, v); if (b) b.onclick = f; }; if (!L) return;
  on('ca-pz', () => { if (L.pauseAt) { L.paused += Date.now() - L.pauseAt; L.pauseAt = null; keepScreenOn(true); } else { caLvMark(L); L.pauseAt = Date.now(); } saveData(); caLiveDraw(); });
  on('ca-sk', () => { const p = caAt(L); if (!p || p.done) return; L.skip += p.left; caLiveDraw(); caStep(); saveData(); });
  on('ca-fin', () => caFinish()); $$('[data-calv]', v).forEach(b => b.onclick = () => { caLvMark(L); L.lvl = Math.max(1, Math.min(30, L.lvl + Number(b.dataset.calv))); saveData(); caLiveDraw(); });
  const z = $('#ca-voz', v); if (z) z.onchange = () => { DB.profile.runVoice = z.checked; saveData(); };
}
function caDrop() { delete caS().live; clearInterval(CA_T); saveData(); keepScreenOn(false); }

/* ---------- 4. Guardar ---------- */
const CA_RPE = [[3, 'Suave'], [5, 'Medio'], [8, 'Fuerte'], [10, 'Al tope']];
function caFinish() {
  const L = caLive(); if (!L) return; const s = caSec(L); if (s < 45) { const o = JSON.stringify(L); caDrop(); renderTrain(); return snack('Descartado: duró menos de un minuto', 'Seguir', () => { caS().live = JSON.parse(o); saveData(); caGo(); }); }
  caLvMark(L); if (!L.pauseAt) L.pauseAt = Date.now(); saveData(); const h = CA_SES[L.ses].h; caForm({ q: L.q, date: dateStr(new Date(L.start)), min: Math.max(1, Math.round(s / 60)), lvl: L.lvl != null && s ? Math.max(1, Math.round(L.ls / s)) : null, rpe: h ? 8 : 3, ses: L.ses, live: 1 });
}
/** x = { id?, q, date, min, dist, lvl, rpe, ses, live? }. Sirve para guardar, anotar después y corregir. */
function caForm(x, back) {
  const M = CA_M[x.q] || caGen(x.ty), old = x.id && (DB.activities || []).find(a => a.id === x.id), U = M.u, ul = U === 'm' ? 'Metros' : U === 'pisos' ? 'Pisos' : 'Kilómetros'; nnHush();
  openModal(`<div class="ca"><h3 class="mt-t">${x.live ? '¿Cómo te fue?' : old ? esc(M.n) : 'Anotar ' + M.n.toLowerCase()}</h3>
    ${x.live ? `<p class="small muted" style="margin:0 0 12px">${U ? 'Copia lo que marca la pantalla del aparato. Si no lo sabes, déjalo vacío.' : esc(M.n)}</p>` : ''}
    <div class="ca-f"><label>Minutos<input id="cf-min" inputmode="numeric" value="${x.min || ''}"></label>${U ? `<label>${ul}${x.ses === 'tt' ? ' (10 min)' : ''}<input id="cf-d" inputmode="decimal" value="${x.dist || ''}" placeholder="opcional"></label>` : ''}${M.lv ? `<label>${M.lv}<input id="cf-l" inputmode="numeric" value="${x.lvl || ''}" placeholder="opcional"></label>` : ''}</div>
    ${x.live ? '' : `<label class="ca-dt">Fecha<input id="cf-date" type="date" value="${x.date}" max="${todayStr()}"></label>`}
    <small class="mq-lbl">¿Qué tan duro?</small><div class="seg" id="cf-r">${CA_RPE.map(([k, n]) => `<button data-cfr="${k}" class="${x.rpe === k ? 'on' : ''}">${n}</button>`).join('')}</div>
    <button class="block" id="cf-ok" style="margin-top:14px">Guardar</button>
    ${x.live ? '<button class="secondary block" id="cf-go" style="margin-top:8px">Seguir con el cardio</button><button class="ghost block" id="cf-del">Descartar</button>' : `${old ? '<button class="ghost block ca-del" id="cf-del">Borrar</button>' : ''}<button class="ghost block" id="cf-x">← Volver</button>`}</div>`, m => {
    m.scrollTop = 0; let r = x.rpe; const on = (id, f) => { const b = $('#' + id, m); if (b) b.onclick = f; }, v = id => { const i = $('#' + id, m); return i ? num(String(i.value).replace(/,(?=\d{3}\b)/g, '')) : null; };
    $$('[data-cfr]', m).forEach(b => b.onclick = () => { r = Number(b.dataset.cfr); $$('[data-cfr]', m).forEach(c => c.classList.toggle('on', c === b)); });
    on('cf-x', () => back ? back() : closeModal()); on('cf-go', () => { const L = caLive(); if (L && L.pauseAt) { L.paused += Date.now() - L.pauseAt; L.pauseAt = null; if (L.done) { L.st = null; L.done = 0; } saveData(); } caGo(); });
    on('cf-del', () => { if (old) { const i = DB.activities.indexOf(old); DB.activities = DB.activities.filter(a => a !== old); saveData(); back ? back() : closeModal(); render(currentTab); return snack('Borrado', 'Deshacer', () => { DB.activities.splice(i, 0, old); saveData(); render(currentTab); }); } const o = JSON.stringify(caLive()); caDrop(); closeModal(true); renderTrain(); snack('Cardio descartado', 'Deshacer', () => { caS().live = JSON.parse(o); saveData(); caGo(); }); });
    on('cf-ok', () => {
      const min = v('cf-min'), d = v('cf-d'), l = v('cf-l'); if (!(min > 0) || min > 600) return toast('Revisa los minutos'); if (d != null && (d < 0 || d > (U === 'm' ? 60000 : U === 'pisos' ? 2000 : 300))) return toast(`Revisa los ${ul.toLowerCase()}`);
      const B = caBest(x.q, x.id), a = Object.assign(old || { id: uid(), t: Date.now() }, { date: x.live ? x.date : $('#cf-date', m).value || x.date, type: M.ty, maq: CA_M[x.q] ? x.q : null, min: Math.round(min), km: d && U !== 'pisos' ? Math.round((U === 'm' ? d / 1000 : d) * 1000) / 1000 : null, pisos: d && U === 'pisos' ? Math.round(d) : null, lvl: l ? Math.round(l) : null, rpe: r, ses: x.ses || (CA_M[x.q] ? 'lib' : null) });
      if (!old) DB.activities = (DB.activities || []).concat(a); if (x.live) caDrop(); saveData(); closeModal(true); render(currentTab); if (old) return toast('Corregido');
      const dist = a.pisos || a.km || 0, bd = z => z ? z.pisos || z.km || 0 : 0, dt = caDist(a, M);
      if (a.ses === 'tt' && dist > bd(B.tt)) achToast(B.tt ? `Récord en ${M.n.toLowerCase()}` : `Tu primera marca en ${M.n.toLowerCase()}`, `${dt} en 10 minutos${B.tt ? ` · antes ${caDist(B.tt, M)}` : ''}`);
      else if (B.n && dist > bd(B.dist) && bd(B.dist)) achToast(`Récord en ${M.n.toLowerCase()}`, `${dt}, lo más lejos que has llegado`);
      else if (B.n && B.min && a.min > B.min.min) achToast(`Récord en ${M.n.toLowerCase()}`, `${a.min} minutos, tu sesión más larga`);
      const w = caMin(weekKey(todayStr()), todayStr()), g = caGoal(); snack(w >= g && w - a.min < g ? `Meta de la semana cumplida: ${w} minutos` : `Guardado: ${a.min} min en ${M.n.toLowerCase()}`, 'Deshacer', () => { DB.activities = DB.activities.filter(q => q !== a); saveData(); render(currentTab); }); if (typeof mdScanSoon === 'function') mdScanSoon();
    });
  });
}

/* ---------- 5. Pantalla ---------- */
let TRV = 'pesas';
/** El interruptor ocupa el lugar del encabezado: no baja nada. */
const caSwitch = () => { const L = caLive(), d = dqCur(); return `<div class="seg ca-sw" role="tablist">${[['pesas', 'dumbbell', d === 'cali' ? 'Calistenia' : 'Pesas'], ['cardio', 'heart-pulse', 'Cardio']].map(([k, i, n]) => `<button data-trv="${k}" role="tab" aria-selected="${TRV === k}" class="${TRV === k ? 'on' : ''}">${ico(i, 18)}<b>${n}</b>${k === 'cardio' && L ? `<i id="ca-seg">${durStr(caSec(L))}</i>` : ''}</button>`).join('')}</div><button class="icon-btn" id="pn-change" aria-label="Cambiar de disciplina">${ico('ellipsis', 20)}</button>`; };
function caSwBind(v) {
  $$('[data-trv]', v).forEach(b => b.onclick = () => { if (b.dataset.trv === TRV) return; TRV = b.dataset.trv; if (TRV === 'pesas' && dqCur() === 'cardio') return dqSet('gym'); renderTrain(); window.scrollTo(0, 0); }); const c = $('#pn-change', v); if (c) c.onclick = openDiscSwitch;
}
/** Una sola línea, la que más importa hoy. */
function caTip() {
  const t = todayStr(), w = DB.profile.routine === 'custom' || fdHas(t) ? dayPlan(t) : null, done = DB.sessions.some(s => s.end && s.date === t), did = caMin(t, t);
  if (did) return `Hoy ya llevas ${did} minutos.`; if (w && w.ex && w.ex.length && !done) return 'Hoy también te tocan pesas: hazlas primero y el cardio después.';
  if (hdDef()) { const C = hdCardio(); return `${C.t}.`; } if (hdMode() === 'vol') return '2 o 3 días de 20 minutos suaves cuidan tu corazón sin frenar tu músculo.'; return 'Suave la mayoría de los días. Fuerte, uno o dos.';
}
function caHtml() {
  const t = todayStr(), wk = weekKey(t), L = caLog(), W = L.filter(x => x.date >= wk && x.date <= t), m = Math.round(W.reduce((a, x) => a + x.min, 0)), g = caGoal(), use = {}, last = L.find(x => x.q && x.src === 'act' && CA_M[x.q] && CA_SES[x.ses]); L.forEach(x => { if (x.q) use[x.q] = (use[x.q] || 0) + 1; });
  const ids = Object.keys(CA_M).filter(k => !CA_M[k].out), my = ids.filter(k => caHas(k) || use[k]).sort((a, b) => (use[b] || 0) - (use[a] || 0)), more = ids.filter(k => !my.includes(k)), tile = k => { const z = L.find(x => x.q === k); return `<button class="ca-t" data-cam="${k}">${caPic(k)}<b>${CA_M[k].n}</b><small>${z ? `${Math.round(z.min)} min · ${shortDate(z.date)}` : 'Sin usar'}</small></button>`; };
  const oth = (DB.activities || []).filter(a => !CARDIO.has(a.type)).sort((a, b) => (b.t || 0) - (a.t || 0)).slice(0, 5);
  return `<div class="pn-head ca-head">${caSwitch()}</div>${caLive() ? caLiveHtml() : `<button class="ca-w" id="ca-goal"><span class="ca-w1"><b>${m}</b><i>de ${g} min esta semana</i>${ico('pencil', 15)}</span><span class="ca-wb"><i style="width:${Math.min(100, m / g * 100)}%"></i></span><span class="ca-wd">${WEEKDAYS.map((d, i) => { const D = addDays(wk, i), n = Math.round(W.filter(x => x.date === D).reduce((a, x) => a + x.min, 0)); return `<i class="${n ? 'on' : ''}${D === t ? ' hoy' : ''}"><b>${n || '·'}</b>${d.slice(0, d === 'Miércoles' || d === 'Martes' ? 2 : 1)}</i>`; }).join('')}</span></button>
    <p class="ca-tip">${esc(caTip())}</p>
    ${last ? `<button class="qs-card" id="ca-rep">${ico('play', 22)}<span class="grow"><b>Repetir: ${CA_M[last.q].n.toLowerCase()}</b><small>${CA_SES[last.ses].n}${last.ses === 'sua' ? ` · ${caS().mins || 20} min` : ''}${last.lvl ? ` · ${(CA_M[last.q].lv || 'nivel').toLowerCase()} ${last.lvl}` : ''}</small></span>${ico('chevron-right', 18)}</button>` : ''}
    <div class="ds-h">¿En qué aparato?</div><div class="ca-g">${my.map(tile).join('')}</div>
    ${more.length ? `<details class="fr-alt"><summary>Más aparatos</summary><div class="ca-g">${more.map(tile).join('')}</div></details>` : ''}
    <div class="ds-h">Sin aparato</div><div class="ca-o"><button data-cagps>${ico('map-pin', 18)}<b>Correr con GPS</b></button>${Object.keys(CA_M).filter(k => CA_M[k].out).map(k => `<button data-cam="${k}">${ico(CA_ICO[k], 18)}<b>${CA_M[k].n}</b></button>`).join('')}</div>
    <div class="ds-h">Tu historial</div>${L.length ? L.slice(0, 6).map(caRow).join('') + (L.length > 6 ? `<button class="ghost block" id="ca-all">Ver los ${L.length}</button>` : '') : '<p class="small muted">Aquí aparece cada cardio que hagas, con tus marcas por aparato.</p>'}
    <button class="ghost block" id="ca-oth">Anotar yoga, deporte u otra actividad</button>
    ${oth.length ? `<details class="fr-alt"><summary>Otras actividades</summary>${oth.map(a => `<div class="ca-r"><span class="grow"><b>${esc((ACTIVITY_TYPES[a.type] || [])[1] || a.type)}</b><small>${shortDate(a.date)} · ${a.min} min</small></span><button class="icon-btn" data-caod="${a.id}" aria-label="Borrar">${ico('x', 16)}</button></div>`).join('')}</details>` : ''}`}`;
}
function caRow(x) { const M = CA_M[x.q], sp = [CA_SES[x.ses] ? CA_SES[x.ses].n : x.src === 'run' ? x.ses : '', caDist(x, M), x.lvl ? `nivel ${x.lvl}` : ''].filter(Boolean).join(' · '), can = x.src !== 'hx'; return `<button class="ca-r" ${can ? `data-cah="${x.src}|${x.id}"` : 'disabled'}><span class="grow"><b>${esc(x.n)}</b><small>${shortDate(x.date)}${sp ? ' · ' + esc(sp) : ''}</small></span><em>${Math.round(x.min)} min</em></button>`; }
function caRowBind(m, back) { $$('[data-cah]', m).forEach(b => b.onclick = () => { const [s, id] = b.dataset.cah.split('|'); if (s === 'run') { const r = DB.runs.find(x => x.id === id); return openRunDetail(id, r && r.source); } const a = DB.activities.find(x => x.id === id), q = a.maq || CA_OLD[a.type]; caForm({ id, q, ty: a.type, date: a.date, min: a.min, dist: a.pisos || (a.km ? (CA_M[q] || {}).u === 'm' ? Math.round(a.km * 1000) : a.km : ''), lvl: a.lvl, rpe: CA_RPE.reduce((p, c) => Math.abs(c[0] - (a.rpe || 5)) < Math.abs(p[0] - (a.rpe || 5)) ? c : p)[0], ses: a.ses }, back); }); }
function caRender(v) {
  v.innerHTML = caHtml(); caSwBind(v); const on = (id, f) => { const b = $('#' + id, v); if (b) b.onclick = f; }; if (caLive()) { caLiveBind(v); if (!CA_T) caTick(); const L = caLive(); if (L.done && !L.ask) { L.ask = 1; setTimeout(caFinish, 0); } } document.body.classList.toggle('in-session', !!caLive());
  on('ca-goal', openCaGoal); $$('[data-cam]', v).forEach(b => b.onclick = () => openCaM(b.dataset.cam)); on('ca-rep', () => { const x = caLog().find(y => y.q && y.src === 'act' && CA_M[y.q] && CA_SES[y.ses]); caStart(x.q, x.ses, caS().mins || 20); });
  const g = $('[data-cagps]', v); if (g) g.onclick = () => openModal(`<div class="ca"><h3 class="mt-t">Correr con GPS</h3><p>Mide tu distancia, ritmo y ruta con el teléfono. Necesita permiso de ubicación, y todo se queda aquí.</p><button class="block" id="cg-ok">Empezar a correr</button><button class="ghost block" id="cg-x">← Volver</button></div>`, m => { $('#cg-x', m).onclick = () => closeModal(); $('#cg-ok', m).onclick = () => { closeModal(true); startRun({ title: 'Carrera libre', cinta: false }); }; });
  caRowBind(v); on('ca-all', openCaAll); on('ca-oth', () => openActivityForm('yoga')); $$('[data-caod]', v).forEach(b => b.onclick = () => { const a = DB.activities.find(x => x.id === b.dataset.caod), i = DB.activities.indexOf(a); DB.activities = DB.activities.filter(x => x !== a); saveData(); keepScroll(renderTrain); snack('Borrado', 'Deshacer', () => { DB.activities.splice(i, 0, a); saveData(); render(currentTab); }); });
}
function openCaAll() { const L = caLog(); openModal(`<div class="ca"><h3 class="mt-t">Tu cardio</h3>${L.slice(0, 150).map(caRow).join('')}<button class="ghost block" id="ca-x">Cerrar</button></div>`, m => { m.scrollTop = 0; $('#ca-x', m).onclick = () => closeModal(); caRowBind(m, openCaAll); }); }
function openCaGoal() {
  const g = caGoal(), my = caS().goal, k = hdMode();
  openModal(`<div class="ca"><h3 class="mt-t">Mi meta por semana</h3><div class="mt-kin"><button id="cg-m" aria-label="10 menos">−</button><label><input id="cg-v" inputmode="numeric" value="${g}" aria-label="Minutos por semana"><i>min</i></label><button id="cg-p" aria-label="10 más">+</button></div>
    <div class="chips">${[40, 60, 90, 150].map(n => `<button class="chip-btn" data-cgv="${n}">${n}${n === 150 ? ' · salud' : ''}</button>`).join('')}</div>
    <p class="small" style="margin:12px 0">${k === 'def' ? 'En déficit: camina 30 minutos, 5 días. Empieza en 60 y llega a 150 en tres semanas. Sube más solo si te estancas.' : k === 'vol' ? 'Para crecer bastan 2 o 3 días de 20 minutos suaves.' : 'Empieza con lo que sí puedas sostener.'} Para la salud, la OMS recomienda 150 minutos por semana, o 75 si son intensos.</p>
    <button class="block" id="cg-ok">Guardar</button>${my ? '<button class="ghost block" id="cg-au">Usar la de mi modo</button>' : ''}<button class="ghost block" id="cg-x">← Volver</button></div>`, m => {
    m.scrollTop = 0; const i = $('#cg-v', m), set = v => { i.value = Math.max(10, Math.min(1000, v)); }; $('#cg-m', m).onclick = () => set((num(i.value) || 0) - 10); $('#cg-p', m).onclick = () => set((num(i.value) || 0) + 10); $$('[data-cgv]', m).forEach(b => b.onclick = () => set(Number(b.dataset.cgv)));
    const sv = v => { if (v) caS().goal = v; else delete caS().goal; saveData(); closeModal(); render(currentTab); }; $('#cg-ok', m).onclick = () => { const v = Math.round(num(i.value) || 0); if (v < 10 || v > 1000) return toast('Entre 10 y 1,000 minutos'); sv(v); }; const a = $('#cg-au', m); if (a) a.onclick = () => sv(0); $('#cg-x', m).onclick = () => closeModal();
  });
}
/** Un aparato: sesiones, tus marcas y cómo se usa. */
function openCaM(id) {
  const M = CA_M[id], B = caBest(id), mins = caS().mins || 20, t = todayStr(), hard = caLog().filter(x => x.date > addDays(t, -7) && (x.rpe || 0) >= 7).length, W = M.run ? tmWorkouts() : null, L = caLog().filter(x => x.q === id).slice(0, 5);
  const row = (at, n, d, r) => `<button class="kit-item" ${at}><span class="grow"><b>${n}</b><small>${d}</small></span><em>${r}</em></button>`, mk = [B.tt && ['En 10 minutos', caDist(B.tt, M)], B.dist && (B.dist.km || B.dist.pisos) && ['Más lejos', caDist(B.dist, M)], B.min && ['Más tiempo', `${Math.round(B.min.min)} min`], B.lvl && B.lvl.lvl && [`${M.lv || 'Nivel'} más alto`, B.lvl.lvl]].filter(Boolean);
  openModal(`<div class="ca"><div class="ca-mh">${caPic(id, 1)}<div><h3>${M.n}</h3><p>${M.d}</p></div></div>
    ${id === 'nado' ? '' : W ? `<div class="kit-list">${['incl', 'walk', 'int', 'hill', 'free'].map(k => row(`data-catm="${k}"`, W[k].name, W[k].who, W[k].segs ? Math.round(W[k].segs.reduce((a, s) => a + (s.sec || 0), 0) / 60) + ' min' : 'Libre')).join('')}</div>`
      : `<small class="mq-lbl">Suave, ¿cuántos minutos?</small><div class="ca-su"><div class="seg">${[10, 20, 30, 45].map(n => `<button data-camn="${n}" class="${mins === n ? 'on' : ''}">${n}</button>`).join('')}</div><button id="ca-su">Empezar</button></div>
      <p class="small muted" style="margin:6px 0 12px">${CA_SES.sua.d}</p>
      ${hard >= 2 ? `<p class="small ca-hd">Ya llevas ${hard} sesiones fuertes esta semana. Hoy conviene suave.</p>` : ''}
      <div class="kit-list">${caSesOf(id).filter(k => k !== 'sua').map(k => row(`data-cas="${k}"`, CA_SES[k].n, CA_SES[k].d, k === 'lib' ? 'Libre' : Math.round(caDur(CA_SES[k].st()) / 60) + ' min')).join('')}</div>`}
    <button class="secondary block" id="ca-an" style="margin-top:10px">Ya lo hice: anotarlo</button>
    ${mk.length ? `<div class="ds-h">Tus marcas aquí</div><div class="ca-mk">${mk.map(([a, b]) => `<div><b>${b}</b><small>${a}</small></div>`).join('')}</div>` : ''}
    ${L.length ? `<div class="ds-h">Últimas veces</div>${L.map(caRow).join('')}` : ''}
    <details class="fr-alt"><summary>Cómo usarla</summary><ul class="mt-ul">${M.c.map(q => `<li>${esc(q)}</li>`).join('')}</ul>${pfmHas(id) ? '<p class="small muted">La foto es del catálogo del fabricante. La de tu gimnasio puede ser de otra marca.</p>' : ''}</details>
    <p class="small muted">Si tienes un problema del corazón, o te mareas o te duele el pecho con el esfuerzo, consulta antes de las sesiones fuertes.</p>
    <button class="ghost block" id="ca-x">← Volver</button></div>`, m => {
    m.scrollTop = 0; $('#ca-x', m).onclick = () => closeModal(); $$('[data-camn]', m).forEach(b => b.onclick = () => { caS().mins = Number(b.dataset.camn); saveData(); $$('[data-camn]', m).forEach(c => c.classList.toggle('on', c === b)); }); const s = $('#ca-su', m); if (s) s.onclick = () => caStart(id, 'sua', caS().mins || 20);
    $$('[data-cas]', m).forEach(b => b.onclick = () => caStart(id, b.dataset.cas)); $$('[data-catm]', m).forEach(b => b.onclick = () => { const w = W[b.dataset.catm]; TRV = 'cardio'; closeModal(true); startRun({ title: w.name, segs: w.segs, cinta: true, note: w.segs ? w.note : null }); });
    $('#ca-an', m).onclick = () => caForm({ q: id, date: t, min: '', lvl: B.last && B.last.lvl, rpe: 3, ses: 'lib' }, () => openCaM(id)); caRowBind(m, () => openCaM(id));
  });
}
/** Progreso · Cardio */
function caProgress(el) {
  const t = todayStr(), L = caLog(), W = Array.from({ length: 8 }, (_, i) => { const d = addDays(t, -7 * (7 - i)), k = weekKey(d); return { d: k, m: caMin(k, addDays(k, 6)) }; }), tot = Math.round(L.reduce((a, x) => a + x.min, 0)), ids = [...new Set(L.map(x => x.q).filter(q => CA_M[q]))];
  if (!L.length) { el.innerHTML = '<div class="cp-diag empty"><b>Todavía no hay cardio</b><p>Entra a Entrenar, toca Cardio y elige un aparato.</p><button class="secondary" id="ps-ca">Ir a Cardio</button></div>'; $('#ps-ca', el).onclick = () => openCardio(); return; }
  el.innerHTML = `<div class="pl-hero"><small>Cardio</small><b>${nKcal(tot)} minutos</b><div class="pl-chips"><span>${L.length} ${L.length === 1 ? 'sesión' : 'sesiones'}</span><span>${caMin(weekKey(t), t)} de ${caGoal()} min esta semana</span></div></div>${pvCard('Minutos por semana', '', 'Últimas 8 semanas', '', pvBars(W.map(w => w.m), { fmt: v => String(v), dates: W.map(w => shortDate(w.d)) }))}
    ${ids.length ? `<div class="ds-h">Tus marcas por aparato</div>${ids.map(q => { const B = caBest(q), M = CA_M[q], z = [B.tt && `${caDist(B.tt, M)} en 10 min`, B.dist && caDist(B.dist, M) && `más lejos ${caDist(B.dist, M)}`, `más tiempo ${Math.round(B.min.min)} min`].filter(Boolean).join(' · '); return `<button class="ca-r" data-cam="${q}"><span class="grow"><b>${M.n}</b><small>${z}</small></span><em>${B.n} ${B.n === 1 ? 'vez' : 'veces'}</em></button>`; }).join('')}` : ''}<button class="secondary block" id="ps-ca" style="margin-top:10px">Ir a Cardio</button>`;
  $$('[data-cam]', el).forEach(b => b.onclick = () => openCaM(b.dataset.cam)); $('#ps-ca', el).onclick = () => openCardio();
}
/** Abre el espacio de cardio desde cualquier lado. */
function openCardio(id) { TRV = 'cardio'; closeModal(true); if (!['gym', 'cali', 'cardio'].includes(dqCur())) dqSet('cardio'); else showTab('train'); window.scrollTo(0, 0); if (id && CA_M[id]) openCaM(id); }

/* ---------- 6. Medallas ---------- */
MD_CATS.cardio = Object.assign({}, MD_CATS.run, { n: 'Cardio', ico: 'heart-pulse' });
const CA_MD = [['cam', [30, 100, 300, 600, 1000, 2000, 3000, 5000, 7500, 10000], x => `${x.toLocaleString('es-MX')} min de cardio`, x => `Suma ${x.toLocaleString('es-MX')} minutos de cardio.`, 'MIN', 'caMin'], ['cas', [1, 5, 10, 25, 50, 100, 200, 300], x => x === 1 ? 'Primer cardio' : `${x} sesiones de cardio`, x => `Termina ${x} ${x === 1 ? 'sesión' : 'sesiones'} de cardio.`, 'SESIONES', 'caN'], ['caw', [1, 4, 8, 12, 26, 52], x => `${x} ${x === 1 ? 'semana' : 'semanas'} de 150 min`, x => `Llega a 150 minutos de cardio en ${x} ${x === 1 ? 'semana' : 'semanas'}, lo que recomienda la OMS.`, 'SEMANAS', 'caW'], ['cat', [2, 4, 6, 8], x => `${x} aparatos distintos`, x => `Haz cardio en ${x} aparatos distintos.`, 'APARATOS', 'caQ']];

SHELVES.splice(3, 0, { k: 'cardio', n: 'Cardio', ico: 'heart-pulse', cats: ['cardio'], d: 'Minutos, constancia y aparatos' });

/* ---------- 7. Conexión ---------- */
window.addEventListener('load', () => {
  if (caLive()) { TRV = 'cardio'; caTick(); } else if (dqCur() === 'cardio') TRV = 'cardio';
  const mc = mdCatalog; mdCatalog = function () {
    const out = mc.apply(this, arguments); if (out.ca) return out; out.ca = 1; const C = MD_CATS.cardio, add = (f, L, n, d, sub, stat, arg) => L.forEach((x, i) => out.push({ id: `${f}-${x}`, n: n(x), d: d(x), lab: x >= 1000 ? x / 1000 + 'k' : String(x), sub, stat, arg, goal: x, cat: 'cardio', fam: f, tier: Math.min(5, Math.floor(i / L.length * 6)), ord: i, ico: C.ico, dir: 'up', score: i }));
    CA_MD.forEach(a => add(...a)); Object.keys(CA_M).filter(k => !CA_M[k].out).forEach(k => add('caq-' + k, [60, 300, 600, 1500, 3000], x => `${CA_M[k].n} · ${x.toLocaleString('es-MX')} min`, x => `Suma ${x.toLocaleString('es-MX')} minutos en ${CA_M[k].n.toLowerCase()}.`, 'MIN', 'caQm', k)); return out;
  };
  const mx = mdCtx; mdCtx = function () { const c = mx.apply(this, arguments), L = caLog(), wk = {}, q = {}; L.forEach(x => { const k = weekKey(x.date); wk[k] = (wk[k] || 0) + x.min; if (x.q && CA_M[x.q]) q[x.q] = (q[x.q] || 0) + x.min; }); return Object.assign(c, { caMin: L.reduce((a, x) => a + x.min, 0), caN: L.length, caW: Object.values(wk).filter(v => v >= 150).length, caQ: Object.keys(q).filter(k => !CA_M[k].out).length, caQm: q }); };
  const ps = PROG_SECS.find(s => s.k === 'cardio'); if (ps) ps.views = [['cardiosum', 'Resumen']]; PS_EXTRA.cardiosum = caProgress;
  const pz = psSummary; psSummary = function (k) { if (k !== 'cardio') return pz.apply(this, arguments); const L = caLog(); return L.length ? `${L.length} ${L.length === 1 ? 'sesión' : 'sesiones'} · ${caMin(weekKey(todayStr()), todayStr())} min esta semana` : 'Sin sesiones todavía'; };
  const ds = dqSet; dqSet = function (k) { TRV = k === 'cardio' ? 'cardio' : 'pesas'; return ds.apply(this, arguments); };
  const os = openQuickSheet; openQuickSheet = function () { const r = os.apply(this, arguments), a = $('#modal .or-more'); if (a) { a.insertAdjacentHTML('afterbegin', `<button class="ghost" id="qs-ca">${ico('heart-pulse', 16, 'lead')}Cardio</button>`); $('#qs-ca', a).onclick = () => openCardio(); } return r; }; const fb = $('#fab'); if (fb) fb.onclick = () => openQuickSheet();
  const rt = renderTrain; renderTrain = function () {
    const v = $('#view-train'), d = dqCur(), mine = planState() && !planWz && ['gym', 'cali', 'cardio'].includes(d);
    if (!RUN.st && mine && TRV === 'cardio' && (!activeSession() || caLive())) return caRender(v); const r = rt.apply(this, arguments);
    try {
      if (RUN.st || !v || $('.pn-wz', v)) return r; if (activeSession()) { if (caLive()) { v.insertAdjacentHTML('afterbegin', `<button class="ca-lb" id="ca-back">${ico('heart-pulse', 16)}<b>Cardio en curso</b><i id="ca-bar-t"></i>${ico('chevron-right', 16)}</button>`); $('#ca-back', v).onclick = () => caGo(); } return r; }
      const h = $('.pn-head', v); if (h && mine) { h.classList.add('ca-head'); h.innerHTML = caSwitch(); caSwBind(v); }
      const a = $('#tr-act', v); if (a) { a.parentElement.classList.add('ca-3'); a.remove(); } $$('h2, summary b', v).forEach(e => { if (/^Otras actividades/.test(e.textContent.trim())) (e.closest('details, .fold, .card') || e).remove(); });
    } catch (e) { console.error(e); }
    return r;
  };
  if (!caS().md) { caS().md = 1; medalScan({ silent: true }); saveData(); }   // las que ya te habías ganado entran sin aviso
  if (currentTab === 'train') renderTrain();
});
