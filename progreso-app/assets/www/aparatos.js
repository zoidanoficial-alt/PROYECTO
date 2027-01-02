'use strict';
/* =====================================================================
 *  51.0 · ¿QUÉ APARATO ES? (foto → aparato → ejercicios)
 *  1) Lee la placa con el nombre, si sale en la foto: es la pista que sirve en cualquier gym.
 *  2) Compara la foto con 51 tipos de aparato.
 *  3) Recuerda los que tú confirmas: guarda una huella numérica, nunca la foto.
 *  Si duda, lo dice y pregunta. Todo corre en el teléfono (vendor/mac/mqcore.mjs).
 * ===================================================================== */
/* id: [nombre, qué haces, ejercicios de la app, para qué sirve (si no hay ejercicio), actividad de cardio] */
const MQ_CAT = {
  chest: ['Press de pecho', 'emp', ['Chest press (máquina)', 'Hammer Strength press', 'Press de pecho Magnum (discos)']],
  incl: ['Press inclinado', 'emp', ['Press inclinado (máquina)']],
  decl: ['Press declinado', 'emp', ['Press declinado en máquina']],
  peck: ['Pec deck / aperturas', 'emp', ['Pec deck (aperturas en máquina)', 'Pájaro posterior (reverse pec deck)']],
  hombro: ['Press de hombro', 'emp', ['Shoulder press (máquina)', 'Press de hombro Hammer Strength']],
  lateral: ['Elevaciones laterales', 'emp', ['Elevaciones laterales (máquina)']],
  tri: ['Extensión de tríceps', 'emp', ['Extensión de tríceps (máquina)']],
  fondos: ['Fondos sentado', 'emp', ['Fondos en máquina (sentado)']],
  jalon: ['Jalón al pecho', 'jal', ['Jalón al pecho', 'Jalón con triángulo (agarre cerrado)', 'Jalón supino (palmas hacia ti)']],
  remo: ['Remo en máquina', 'jal', ['Remo sentado (máquina)', 'Remo Hammer Strength', 'Remo alto en máquina']],
  remopol: ['Remo en polea baja', 'jal', ['Remo en polea agarre estrecho', 'Remo sentado en polea agarre abierto']],
  tbar: ['Remo en T', 'jal', ['Remo en T (Magnum)']],
  asist: ['Dominadas y fondos asistidos', 'jal', ['Dominadas asistidas (máquina)', 'Fondos asistidos (máquina)']],
  bic: ['Curl de bíceps', 'jal', ['Curl de bíceps (máquina)']],
  predic: ['Banco predicador', 'jal', ['Curl predicador']],
  prensa: ['Prensa de pierna', 'pie', ['Prensa de piernas (máquina)', 'Prensa 45°', 'Elevación de talones en prensa']],
  extcuad: ['Extensión de pierna', 'pie', ['Extensión de cuádriceps']],
  curlfem: ['Curl femoral sentado', 'pie', ['Curl femoral sentado']],
  curltumb: ['Curl femoral acostado', 'pie', ['Curl femoral tumbado']],
  curlpie: ['Curl femoral de pie', 'pie', ['Curl femoral de pie']],
  abd: ['Abductor y aductor', 'pie', ['Abductor (máquina)', 'Aductor (máquina)']],
  gluteo: ['Glúteo (patada o hip thrust)', 'pie', ['Patada de glúteo (máquina)', 'Glute drive Magnum (discos)']],
  hack: ['Hack squat', 'pie', ['Hack squat']],
  pantsent: ['Pantorrilla sentado', 'pie', ['Elevación de talones sentado']],
  pantpie: ['Pantorrilla de pie', 'pie', ['Elevación de talones de pie']],
  crunch: ['Abdominales en máquina', 'cen', ['Crunch abdominal (máquina)', 'Torso rotation (máquina)']],
  lumbar: ['Extensión de espalda', 'cen', ['Hiperextensiones', 'Extensión de espalda (máquina)']],
  rueda: ['Rueda abdominal', 'cen', [], 'Abdomen: rueda al frente con la espalda recta y regresa sin arquear la zona lumbar.'],
  pelota: ['Pelota de ejercicio', 'cen', ['Crunch en el suelo'], 'Abdomen, equilibrio y movilidad.'],
  smith: ['Máquina Smith', 'lib', ['Sentadilla en Smith', 'Press banca en Smith', 'Press inclinado en Smith', 'Press militar en Smith', 'Peso muerto rumano en Smith', 'Zancadas en Smith']],
  rack: ['Rack / jaula con barra', 'lib', ['Sentadilla con barra', 'Press militar con barra', 'Peso muerto', 'Press banca con barra']],
  poleas: ['Poleas / cables', 'lib', ['Cruces en polea', 'Extensión de tríceps en polea', 'Curl en polea', 'Face pull', 'Elevaciones laterales en polea', 'Remo a una mano en polea']],
  bancos: ['Banco de pesas', 'lib', ['Press banca con barra', 'Press banca con mancuernas', 'Press inclinado con mancuernas']],
  manc: ['Mancuernas', 'lib', ['Press banca con mancuernas', 'Remo con mancuerna', 'Sentadilla goblet con mancuerna', 'Curl martillo', 'Elevaciones laterales']],
  barra: ['Barra con discos', 'lib', ['Peso muerto', 'Remo con barra', 'Peso muerto rumano', 'Curl con barra de pie']],
  kettle: ['Kettlebells', 'lib', ['Sentadilla goblet con mancuerna', 'Peso muerto rumano'], 'Con la pesa rusa haces la misma sentadilla goblet y el mismo peso muerto que con mancuerna.'],
  paralelas: ['Paralelas / torre de rodillas', 'lib', ['Fondos en paralelas', 'Elevaciones de rodillas colgado']],
  dominada: ['Barra de dominadas', 'lib', ['Dominadas / chin-ups', 'Negativas de dominada', 'Elevaciones de piernas colgado']],
  trx: ['TRX / suspensión', 'lib', ['Remo en TRX']],
  cajon: ['Cajón de saltos', 'lib', ['Subidas al banco con mancuernas'], 'Saltos y subidas. Empieza con un cajón bajo.'],
  step: ['Step', 'lib', ['Subidas al banco con mancuernas'], 'Subidas y cardio de bajo impacto.'],
  cinta: ['Caminadora', 'car', [], 'Caminar, trotar o caminar en inclinación.', 'cinta'],
  eliptica: ['Elíptica', 'car', [], 'Cardio sin impacto en rodillas.', 'eliptica'],
  bici: ['Bicicleta fija / spinning', 'car', [], 'Cardio de pierna con bajo impacto.', 'bici'],
  recumb: ['Bicicleta recumbente', 'car', [], 'Cardio con respaldo: la más cómoda para la espalda.', 'bici'],
  airbike: ['Air bike', 'car', [], 'Cardio de brazos y piernas: ideal para intervalos cortos.', 'bici'],
  escalera: ['Escaladora', 'car', [], 'Cardio con mucho glúteo y pierna.', 'escalera'],
  remoerg: ['Remo (ergómetro)', 'car', [], 'Cardio de todo el cuerpo: empuja con las piernas y luego jala.', 'remo'],
  cuerdas: ['Cuerdas de batalla', 'car', [], 'Intervalos de 20–30 s con brazos y abdomen.'],
  costal: ['Costal de box', 'car', [], 'Cardio y coordinación. Usa vendas y guantes.'],
  trineo: ['Trineo', 'car', [], 'Empuje y arrastre: piernas y resistencia.']
};
const MQ_GR = { emp: 'Empujo', jal: 'Jalo', pie: 'Pierna', cen: 'Abdomen o espalda baja', lib: 'Peso libre o poleas', car: 'Cardio' };
/* Nombres que traen las placas (inglés y español). Gana la frase más larga. Una sola palabra solo cuenta si va sola en su renglón. */
const MQ_PLACA = {
  chest: 'chest press|vertical press|bench press|supine press|wide chest|press de pecho|press pecho|press de banca', incl: 'incline press|incline chest press|incline chest|press inclinado|super incline press', decl: 'decline press|decline chest press|press declinado',
  peck: 'pec fly|pectoral fly|pec deck|chest fly|rear delt|rear deltoid|butterfly|peck deck|aperturas|contractor de pecho|contractora', hombro: 'shoulder press|overhead press|press de hombro|press hombro|press militar', lateral: 'lateral raise|side lateral|deltoid raise|elevacion lateral|elevaciones laterales',
  tri: 'triceps extension|triceps press|arm extension|triceps pushdown|extension de triceps|triceps', fondos: 'seated dip|dip machine|fondos sentado', jalon: 'lat pulldown|lat pull down|pulldown|pull down|lat machine|front pulldown|jalon al pecho|jalon dorsal|polea al pecho|dorsal',
  remo: 'seated row|low row|high row|iso lateral row|vertical row|vertical traction|remo sentado|row rear delt|rowing machine back|remo bajo|remo alto', remopol: 'cable row|seated cable row|long pull|low pulley row|remo en polea|polea baja', tbar: 't bar row|tbar row|incline lever row|remo en t|remo t',
  asist: 'assisted chin dip|assisted dip chin|assisted chin|chin dip|dip chin|assisted pull up|gravitron|dominadas asistidas|fondos asistidos', bic: 'biceps curl|bicep curl|arm curl|curl de biceps|biceps', predic: 'preacher curl|preacher bench|banco predicador|predicador',
  prensa: 'leg press|prensa de pierna|prensa de piernas|prensa pierna|prensa inclinada|linear leg press|seated leg press', extcuad: 'leg extension|extension de pierna|extension de piernas|extension de cuadriceps|extension pierna', curlfem: 'seated leg curl|leg curl|curl femoral sentado|curl de pierna|curl femoral|femoral sentado', curltumb: 'prone leg curl|lying leg curl|femoral acostado|curl femoral acostado|curl femoral tumbado', curlpie: 'standing leg curl|kneeling leg curl|femoral de pie',
  abd: 'hip abductor|hip adductor|hip abduction|hip adduction|inner thigh|outer thigh|abductor|adductor|aductor|abductores|aductores', gluteo: 'glute drive|glute trainer|glute bridge|hip thrust|glute kickback|glute extension|rear kick|hip extension|patada de gluteo|glute|gluteo|gluteos', hack: 'hack squat|sentadilla hack', pantsent: 'seated calf|seated calf raise|pantorrilla sentado', pantpie: 'standing calf|standing calf raise|calf raise|calf extension|pantorrilla de pie|pantorrilla',
  crunch: 'abdominal crunch|ab crunch|abdominal|torso rotation|rotary torso|total abdominal|abdominales|rotacion de torso', lumbar: 'back extension|lower back|low back|roman chair|hyperextension|extension de espalda|espalda baja|lumbar', smith: 'smith machine|smith|maquina smith', rack: 'power rack|half rack|squat rack', poleas: 'dual adjustable pulley|adjustable pulley|functional trainer|cable crossover|cable cross|crossover|cruce de poleas|polea ajustable', paralelas: 'vertical knee raise|dip leg raise|leg raise dip|captains chair',
  cinta: 'treadmill|caminadora', eliptica: 'elliptical|eliptica|crosstrainer|cross trainer', bici: 'upright bike|spinning|indoor cycle', recumb: 'recumbent bike|recumbent', airbike: 'air bike|assault bike|airbike|echo bike', escalera: 'stairmaster|stair climber|stairclimber|climbmill|stepmill|escaladora', remoerg: 'concept2|indoor rower|rowerg'
};
const mqLimpia = s => String(s || '').toLowerCase().normalize('NFD').replace(/[^a-z0-9]/g, '');
const MQ_FR = Object.entries(MQ_PLACA).flatMap(([id, v]) => v.split('|').map(p => [mqLimpia(p), id, p.includes(' '), p.toUpperCase()])).sort((a, b) => b[0].length - a[0].length);
function mqLev(a, b, max) {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let p = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) { const c = [i]; for (let j = 1; j <= b.length; j++) c[j] = Math.min(p[j] + 1, c[j - 1] + 1, p[j - 1] + (a[i - 1] !== b[j - 1])); p = c; }
  return p[b.length];
}
/** Renglones leídos → { id, t: nombre, h: alto de la letra } del aparato que nombra la placa, o null. */
function mqPlaca(lines) {
  const L = lines.map(l => [mqLimpia(l.t), l.h || 0]), rows = L.concat(L.slice(1).map((r, i) => [L[i][0] + r[0], Math.max(L[i][1], r[1])])).filter(r => r[0].length > 3);
  for (const [f, id, multi, p] of MQ_FR) {
    const max = f.length >= 16 ? 2 : f.length >= 8 ? 1 : 0;
    for (const [c, h] of rows) {
      if (!multi) { if (c.length <= f.length + 1 && mqLev(c, f, max) <= max) return { id, t: p, h }; continue; }
      if (c.includes(f)) return { id, t: p, h };
      if (max) for (let i = 0; i + f.length - 1 <= c.length; i++) if (mqLev(c.slice(i, i + f.length), f, max) <= max) return { id, t: p, h };
    }
  }
  return null;
}

/* ---------- Motor: worker y, si no se puede, en la página ---------- */
let MQ_W = null, MQ_N = 0; const MQ_P = {};
function mqWorker() {
  if (MQ_W) return MQ_W;
  MQ_W = new Promise(ok => {
    const page = () => import('./vendor/mac/mqcore.mjs').then(M => ok((op, img) => op === 'lista' ? Promise.resolve(true) : M[op](img)), e => { MQ_W = null; ok(() => Promise.reject(e)); });
    try {
      const w = new Worker('vendor/mac/mqcore.mjs', { type: 'module' }); let vivo = false;
      const t = setTimeout(() => { if (!vivo) { w.terminate(); page(); } }, 25000);
      const run = (op, img) => new Promise((a, b) => { const n = ++MQ_N; MQ_P[n] = [a, b]; w.postMessage({ n, op, img }); });
      w.onerror = () => { const P = Object.values(MQ_P); Object.keys(MQ_P).forEach(k => delete MQ_P[k]); w.terminate(); if (!vivo) { vivo = true; clearTimeout(t); page(); } else { MQ_W = MQ_FIN = null; P.forEach(p => p[1](new Error('worker'))); } };
      w.onmessage = e => { const { n, r, err } = e.data, p = MQ_P[n]; delete MQ_P[n]; if (p) err ? p[1](new Error(err)) : p[0](r); };
      run('lista').then(() => { if (!vivo) { vivo = true; clearTimeout(t); MQ_FIN = () => w.terminate(); ok(run); } }, () => { if (!vivo) { vivo = true; clearTimeout(t); w.terminate(); page(); } });
    } catch (e) { page(); }
  });
  return MQ_W;
}
/** Tras 2 minutos sin uso se cierra el worker: el modelo ocupa memoria que el teléfono necesita para lo demás. */
let MQ_T = null, MQ_FIN = null;
function mqRun(op, img) { clearTimeout(MQ_T); MQ_T = setTimeout(mqSuelta, 120000); return mqWorker().then(f => f(op, img)); }
function mqSuelta() { if (Object.keys(MQ_P).length) { MQ_T = setTimeout(mqSuelta, 60000); return; } if (MQ_FIN) { MQ_FIN(); MQ_FIN = null; MQ_W = null; } }

/* ---------- Memoria de tus aparatos: huellas, no fotos ---------- */
/* Medido con 154 fotos y 60 aparatos guardados: reconoce 7 de 10 de los enseñados y confunde 3 de 100 de los nunca enseñados.
   Por eso pide ganarle por margen a los demás y, si el parecido no es altísimo, que la foto también lo tenga entre sus 3 primeros. */
const mqMem = () => Array.isArray(DB.profile.macMem) ? DB.profile.macMem : (DB.profile.macMem = []);
function mqPack(e) { let s = ''; for (const v of e) s += String.fromCharCode(Math.max(-127, Math.min(127, Math.round(v * 400))) & 255); return btoa(s); }
function mqCos(e, b) { const s = atob(b); let a = 0, q = 0; for (let i = 0; i < e.length; i++) { const c = s.charCodeAt(i), v = c > 127 ? c - 256 : c; a += e[i] * v; q += v * v; } return q ? a / Math.sqrt(q) : 0; }
function mqKnown(e, top) {
  const B = {}; mqMem().forEach(x => { if (MQ_CAT[x.m]) B[x.m] = Math.max(B[x.m] || 0, mqCos(e, x.e)); });
  const [a, b] = Object.entries(B).sort((x, y) => y[1] - x[1]);
  return a && a[1] - (b ? b[1] : 0) >= 0.015 && (a[1] >= 0.95 || (a[1] >= 0.93 && top.includes(a[0]))) ? { id: a[0], c: a[1] } : null;
}
function mqLearn(id, e) {
  if (!e) return false; const M = mqMem();
  if (M.some(x => x.m === id && mqCos(e, x.e) > 0.985)) return false;
  DB.profile.macMem = M.filter(x => x.m === id || mqCos(e, x.e) < 0.97).concat({ m: id, e: mqPack(e), d: todayStr() }).slice(-80); saveData(); return true;
}

/* ---------- Decidir ---------- */
const MQ_AMB = /^(LEG CURL|CURL DE PIERNA|CURL FEMORAL)$/;   // la placa no dice si es sentado, acostado o de pie
/** Junta placa, memoria y foto. → { ids, conf: 'placa' | 'amb' | 'mem' | 'hi' | 'mid' | 'lo' | 'no' } */
function mqDecide(v, placa, gr) {
  const S = v ? v.s.filter(x => MQ_CAT[x[0]]) : [], known = v && mqKnown(v.e, S.slice(0, 3).map(x => x[0]));
  const ids = S.filter(x => !gr || MQ_CAT[x[0]][1] === gr).map(x => x[0]), up = id => { ids.splice(0, ids.length, id, ...ids.filter(x => x !== id)); };
  if (placa && MQ_AMB.test(placa.t) && !gr) { const F = ['curlfem', 'curltumb', 'curlpie'], r = id => (ids.indexOf(id) + 99) % 99; return { ids: F.sort((a, b) => r(a) - r(b)), conf: 'amb' }; }
  if (placa && !gr) { up(placa.id); return { ids, conf: 'placa' }; }
  if (known && !gr) { up(known.id); return { ids, conf: 'mem' }; }
  if (v && v.no > -0.02 && !gr) return { ids, conf: 'no' };
  const T = S.filter(x => !gr || MQ_CAT[x[0]][1] === gr), d = T.length > 1 ? T[0][1] - T[1][1] : 0;
  return { ids, conf: d >= 0.09 ? 'hi' : d >= 0.045 ? 'mid' : 'lo' };
}

/* ---------- Pantalla ---------- */
let MQ = null;
/** opts: { onPick(nombre), pickLabel, back() } cuando se abre desde el selector de ejercicios. */
function openAparato(opts) {
  MQ = { step: 'cam', o: opts || {}, img: null, v: null, placa: null, gr: null, sel: null, ex: null, all: false, err: null, leyendo: false, stream: null, solo: false, n: 0 };
  mqRun('lista').catch(() => {});   // carga mientras apuntas
  openModal('<div id="mq-root"></div>', mqRender);
}
function mqStop() { if (MQ && MQ.stream) { MQ.stream.getTracks().forEach(t => t.stop()); MQ.stream = null; } }
function mqBack() { const o = MQ && MQ.o; mqStop(); MQ = null; if (o && o.back) o.back(); else closeModal(); }
const mqNom = id => MQ_CAT[id][0];
const mqExs = id => MQ_CAT[id][2].filter(n => EX[n]).sort((a, b) => okForMe(b) - okForMe(a));
function mqPic(id) { const n = mqExs(id)[0]; return n ? exIcon(n, 52) : ico(MQ_CAT[id][1] === 'car' ? 'footprints' : 'dumbbell', 24); }

function mqRender() {
  const root = $('#mq-root'); if (!root || !MQ) return;
  const back = `<button class="ghost block" id="mq-back">← ${MQ.o.back ? 'Volver a los ejercicios' : 'Volver'}</button>`;
  if (MQ.step === 'cam') {
    const mem = mqMem().length;
    root.innerHTML = `<h3 style="margin:2px 44px 10px 0">${MQ.solo ? 'Acércate a la placa' : '¿Qué aparato es?'}</h3>
      <div class="ph-box mq-box"><video id="mq-v" playsinline autoplay muted></video></div>
      <p id="mq-st" class="small muted" style="margin:8px 0">Abriendo la cámara…</p>
      <button class="block ph-shot" id="mq-shot" disabled>${ico('camera', 20)} Tomar foto</button>
      <label class="ghost block ph-gal">Elegir de la galería<input type="file" id="mq-file" accept="image/*" hidden></label>
      <p class="small muted ph-tip">${MQ.solo ? 'Que se lea el nombre del aparato: LEG PRESS, PRENSA…' : 'Que salga el aparato completo. Si se ve la placa con su nombre, mejor.'} La foto se analiza <b>en tu teléfono</b> y no se guarda.</p>
      ${mem && !MQ.solo ? `<p class="small muted ph-tip">Recuerda ${mem} ${mem === 1 ? 'foto' : 'fotos'} de tus aparatos. <button class="linkish" id="mq-olv">Olvidar</button></p>` : ''}${back}`;
    const v = $('#mq-v', root), st = $('#mq-st', root), shot = $('#mq-shot', root);
    $('#mq-back', root).onclick = MQ.solo ? () => { mqStop(); MQ.solo = false; MQ.step = 'res'; mqRender(); } : mqBack;
    const ol = $('#mq-olv', root); if (ol) ol.onclick = () => { const old = DB.profile.macMem; DB.profile.macMem = []; saveData(); mqStop(); mqRender(); snack('Olvidé tus aparatos', 'Deshacer', () => { DB.profile.macMem = old; saveData(); if (MQ && MQ.step === 'cam') { mqStop(); mqRender(); } }); };
    $('#mq-file', root).onchange = e => { const f = e.target.files && e.target.files[0]; if (!f) return; const im = new Image(); im.onload = () => { mqStop(); if (MQ) mqAnalyze(im, im.naturalWidth, im.naturalHeight); URL.revokeObjectURL(im.src); }; im.onerror = () => { st.textContent = 'No pude abrir esa imagen. Prueba con otra.'; }; im.src = URL.createObjectURL(f); };
    shot.onclick = () => { if (!v.videoWidth) return; const p = mqAnalyze(v, v.videoWidth, v.videoHeight); mqStop(); return p; };
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) { st.textContent = 'La cámara no está disponible aquí: elige una foto de la galería.'; return; }
    const yo = MQ;
    navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment', width: { ideal: 1280 }, height: { ideal: 960 } }, audio: false }).then(s => {
      if (MQ !== yo || MQ.step !== 'cam' || !document.body.contains(v)) { s.getTracks().forEach(t => t.stop()); return; }
      MQ.stream = s; v.srcObject = s; v.play().catch(() => {}); st.textContent = MQ.solo ? 'Encuadra el letrero.' : 'Aléjate un poco para que quepa completo.'; shot.disabled = false;
      const w = setInterval(() => { if (!document.body.contains(v)) { clearInterval(w); s.getTracks().forEach(t => t.stop()); if (MQ && MQ.stream === s) MQ.stream = null; } }, 700);
    }).catch(() => { st.textContent = 'Sin permiso de cámara (Ajustes → Apps → FIERRO → Permisos). Puedes elegir una foto de la galería.'; });
    return;
  }
  if (MQ.step === 'busy') {
    root.innerHTML = `<h3 style="margin:2px 44px 10px 0">Viendo tu aparato…</h3><div class="ph-snap"><img src="${MQ.img}" alt=""><i class="ph-scan"></i></div><p class="small muted">La primera vez tarda unos segundos más.</p>${back}`;
    $('#mq-back', root).onclick = mqBack; return;
  }
  const D = MQ.err ? { ids: [], conf: 'no' } : mqDecide(MQ.v, MQ.placa, MQ.gr), ok = ['placa', 'mem', 'hi'].includes(D.conf);
  if (!MQ.sel && ok) MQ.sel = D.ids[0];
  const sel = MQ.sel;
  if (MQ.all) return mqAll(root);
  const T = sel && (ok || MQ.tocado) ? esc(mqNom(sel)) : ['mid', 'amb'].includes(D.conf) ? 'Creo que es uno de estos' : D.conf === 'no' ? (MQ.err ? 'No pude analizarla' : 'No veo un aparato claro') : 'No estoy seguro';
  const sub = MQ.leyendo ? 'Leyendo la placa…' : MQ.tocado ? 'Lo elegiste tú' : D.conf === 'placa' ? `Lo leí en la placa: «${esc(MQ.placa.t)}»` : D.conf === 'amb' ? `La placa dice «${esc(MQ.placa.t)}»: toca cuál es` : D.conf === 'mem' ? 'Se parece a uno que ya me enseñaste. ¿No es? Toca otro.' : D.conf === 'hi' ? 'Por cómo se ve. ¿No es? Toca otro.' : MQ.err ? esc(MQ.err) : MQ.gr ? 'Toca el tuyo.' : 'Dime qué haces en él o toca el tuyo.';
  const list = D.conf === 'placa' && !MQ.tocado ? [] : (sel && !D.ids.slice(0, 4).includes(sel) ? [sel] : []).concat(D.ids.slice(0, ok && !MQ.gr ? 3 : 4)), exs = sel ? mqExs(sel) : [];
  if (sel && !exs.includes(MQ.ex)) MQ.ex = exs[0] || null;
  const c = sel && MQ_CAT[sel], lt = MQ.ex && lastTime(MQ.ex), pf = sel && typeof PF_MACHINES === 'object' && isPF() && PF_MACHINES.find(m => m.ex && m.ex.some(n => exs.includes(n)) && !pfHas(m));
  const h = MQ.ex && (HOWTO_EX[MQ.ex] || HOWTO[exInfo(MQ.ex).p]), act = c && c[4];
  root.innerHTML = `<div class="ph-head mq-head"><img src="${MQ.img}" alt="Tu foto"><div aria-live="polite"><h3 style="margin:0 36px 2px 0">${T}</h3><small class="muted">${sub}</small></div></div>
    ${(!ok && D.conf !== 'amb') || MQ.gr ? `<div class="ph-chips mq-gr">${Object.keys(MQ_GR).map(k => `<button class="ph-chip ${MQ.gr === k ? 'on' : ''}" data-mqg="${k}">${MQ_GR[k]}</button>`).join('')}</div>` : ''}
    ${list.length && !(D.conf === 'no' && !MQ.tocado) ? `<div class="mq-opts">${list.map(id => `<button class="mq-opt ${sel === id ? 'on' : ''}" data-mq="${id}" aria-pressed="${sel === id}"><span class="mq-pic">${mqPic(id)}</span><b>${esc(mqNom(id))}</b></button>`).join('')}</div>` : ''}
    ${sel ? `<div class="mq-card">
      ${exs.length ? `<small class="mq-lbl">${exs.length > 1 ? 'Qué puedes hacer aquí' : 'Tu ejercicio'}</small>${exs.map(n => `<div class="mq-ex ${MQ.ex === n ? 'on' : ''}"><button data-mqx="${esc(n)}" aria-pressed="${MQ.ex === n}"><b>${esc(n)}</b><small>${esc(GROUPS[exInfo(n).g] || '')}${okForMe(n) ? '' : ' · ojo con tus molestias'}</small></button><button class="icon-btn" data-mqi="${esc(n)}" aria-label="Ver cómo se hace ${esc(n)}">${ico('info', 18)}</button></div>`).join('')}` : ''}
      ${c[3] ? `<p class="small" style="margin:6px 0">${esc(c[3])}</p>` : ''}
      ${h ? `<ol class="howto-steps mq-how">${h[0].map(t => `<li>${esc(t)}</li>`).join('')}</ol>` : ''}
      ${lt ? `<p class="small muted" style="margin:6px 0">Última vez (${shortDate(lt.date)}): <b>${lt.top.w ? wFmt(lt.top.w, unitFor(MQ.ex)) + ' × ' : ''}${lt.top.r}${lt.top.w ? '' : ' reps'}</b></p>` : ''}
      ${MQ.ex ? `<button class="block" id="mq-go">${MQ.o.onPick ? esc(MQ.o.pickLabel || 'Elegir este ejercicio') : activeSession() ? 'Añadir a mi entreno' : 'Entrenar aquí ahora'}</button>` : act ? `<button class="block" id="mq-act">${'Hacer cardio aquí'}</button>` : ''}
      ${pf ? `<button class="ghost block" id="mq-pf">Marcar que sí hay en mi Planet Fitness</button>` : ''}</div>` : ''}
    <div class="ph-alt"><button class="ghost" id="mq-pl">${ico('scan-text', 16)} Leer placa</button><button class="ghost" id="mq-otra">${ico('camera', 16)} Otra foto</button><button class="ghost" id="mq-todos">${ico('search', 16)} Es otro</button></div>${back}`;
  const ap = () => !MQ.cerca && (MQ.tocado || D.conf === 'placa') && mqLearn(sel, MQ.v && MQ.v.e);   // un puro letrero no se memoriza: todos se parecen
  $$('[data-mqg]', root).forEach(b => b.onclick = () => { MQ.gr = MQ.gr === b.dataset.mqg ? null : b.dataset.mqg; if (!MQ.tocado) MQ.sel = null; mqRender(); });
  $$('[data-mq]', root).forEach(b => b.onclick = () => { MQ.sel = b.dataset.mq; MQ.tocado = true; mqKeep(); });
  $$('[data-mqx]', root).forEach(b => b.onclick = () => { MQ.ex = b.dataset.mqx; mqKeep(); });
  $$('[data-mqi]', root).forEach(b => b.onclick = () => { const s = MQ; techniqueSheet(b.dataset.mqi, () => { MQ = s; openModal('<div id="mq-root"></div>', mqRender); }); });
  const go = $('#mq-go', root); if (go) go.onclick = () => { const n = MQ.ex, o = MQ.o, l = ap(); MQ = null; mqUse(n, o); if (l) setTimeout(() => toast('Guardado: la próxima vez lo reconozco'), 1600); };
  const ac = $('#mq-act', root); if (ac) ac.onclick = () => { ap(); MQ = null; if (typeof CA_M === 'object' && CA_M[sel]) openCardio(sel); else if (act === 'cinta') openTreadmillPicker(); else openActivityForm(act); };
  const pb = $('#mq-pf', root); if (pb) pb.onclick = () => { DB.profile.pfMachines = Object.assign({}, pfMarks(), { [pf.id]: 'si' }); saveData(); mqKeep(); toast('Listo: ya entra en tus rutinas'); };
  $('#mq-pl', root).onclick = () => { MQ.solo = true; MQ.step = 'cam'; mqRender(); };
  $('#mq-otra', root).onclick = () => { const o = MQ.o; openAparato(o); };
  $('#mq-todos', root).onclick = () => { MQ.all = true; mqRender(); $('#modal').scrollTop = 0; };
  $('#mq-back', root).onclick = mqBack;
}
function mqKeep() { const m = $('#modal'), y = m.scrollTop; mqRender(); m.scrollTop = y; }
/** Lista completa, para enseñarle el que no reconoció. */
function mqAll(root) {
  root.innerHTML = `<h3 style="margin:2px 44px 4px 0">¿Cuál es?</h3><p class="small muted" style="margin:0 0 8px">Elígelo y la próxima vez que le tomes foto lo reconozco.</p>
    <input id="mq-q" placeholder="Buscar: prensa, remo, jalón…" autocomplete="off"><div id="mq-l"></div><button class="ghost block" id="mq-b">← Volver al resultado</button>`;
  const draw = () => {
    const q = mqLimpia($('#mq-q', root).value), hit = id => !q || mqLimpia(mqNom(id) + mqExs(id).join('')).includes(q) || (MQ_PLACA[id] || '').split('|').some(p => mqLimpia(p).includes(q));
    $('#mq-l', root).innerHTML = Object.keys(MQ_GR).map(g => { const L = Object.keys(MQ_CAT).filter(id => MQ_CAT[id][1] === g && hit(id)); return L.length ? `<small class="mq-lbl">${MQ_GR[g]}</small><div class="mq-opts">${L.map(id => `<button class="mq-opt" data-mqa="${id}"><span class="mq-pic">${mqPic(id)}</span><b>${esc(mqNom(id))}</b></button>`).join('')}</div>` : ''; }).join('') || '<p class="small muted">No está en la lista. Búscalo en Ejercicios o créalo ahí.</p>';
    $$('[data-mqa]', root).forEach(b => b.onclick = () => { MQ.sel = b.dataset.mqa; MQ.tocado = true; MQ.all = false; MQ.gr = null; mqRender(); $('#modal').scrollTop = 0; });
  };
  $('#mq-q', root).oninput = draw; $('#mq-b', root).onclick = () => { MQ.all = false; mqRender(); }; draw();
}
function mqUse(n, o) {
  if (o.onPick) return o.onPick(n);
  closeModal(true); let s = activeSession();
  if (s) { s.extra = s.extra || []; s.extra.push(exDefaults(n)); SESS_UI.open = sessionExercises(s).length - 1; s.open = SESS_UI.open; saveData(); }
  else { startSession('libre'); s = activeSession(); if (!s) return; s.extra = [exDefaults(n)]; s.dayName = exAutoName(s.extra); s.adjustDone = true; s.painAsked = true; saveData(); }
  showTab('train'); render('train'); setTimeout(() => { const c = $$('#view-train .ex-card'); if (c.length > 1) c[c.length - 1].scrollIntoView({ behavior: 'smooth', block: 'center' }); }, 60);
  toast('✓ ' + n);
}
/** Primero lo que se ve (rápido) y luego la placa. Con "solo placa" se conserva la foto del aparato. */
async function mqAnalyze(src, w, h) {
  const yo = MQ, k = Math.min(1, 1280 / Math.max(w, h)), c = document.createElement('canvas'); c.width = Math.round(w * k); c.height = Math.round(h * k);
  const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(src, 0, 0, c.width, c.height);
  const img = { data: x.getImageData(0, 0, c.width, c.height).data, w: c.width, h: c.height }, vivo = () => MQ === yo && $('#mq-root');
  if (!yo.solo || !yo.img) { const t = document.createElement('canvas'), s = Math.min(w, h); t.width = t.height = 160; t.getContext('2d').drawImage(src, (w - s) / 2, (h - s) / 2, s, s, 0, 0, 160, 160); yo.img = t.toDataURL('image/jpeg', 0.75); }
  yo.step = 'busy'; mqRender();
  if (!yo.solo) {
    try { yo.v = await mqRun('ver', img); yo.err = null; }
    catch (e) { console.warn('aparato', e); yo.err = 'Este teléfono no pudo cargar el reconocimiento. Toca «Es otro» y búscalo en la lista.'; }
    if (!vivo()) return;
    yo.step = 'res'; yo.leyendo = !yo.err; mqRender(); if (yo.err) return;
  }
  let p = null, L = []; try { L = await mqRun('leer', img); p = mqPlaca(L); } catch (e) { console.warn('placa', e); }
  if (!vivo()) return;
  const solo = yo.solo; if (!solo) yo.cerca = L.some(l => l.h > img.h * 0.05); yo.leyendo = false; yo.solo = false; yo.step = 'res';
  if (p) { yo.placa = p; if (!yo.tocado || solo) { yo.sel = null; yo.tocado = false; yo.gr = null; } }
  if (!yo.all) mqKeep(); if (solo && !p) toast('No alcancé a leer el nombre. Acércate más o búscalo en la lista');
}

/* ---------- Dónde vive: dos botones de cámara, sin bloques nuevos ---------- */
const MQ_ON = typeof __Z !== 'function';   // la versión HTML no lleva el modelo (pesaría el triple)
Object.assign(ICONS_L, { search: '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>', 'scan-text': '<path d="M3 7V5a2 2 0 0 1 2-2h2"/><path d="M17 3h2a2 2 0 0 1 2 2v2"/><path d="M21 17v2a2 2 0 0 1-2 2h-2"/><path d="M7 21H5a2 2 0 0 1-2-2v-2"/><path d="M7 8h8"/><path d="M7 12h10"/><path d="M7 16h6"/>' });
if (MQ_ON) {
  const p2 = openExercisePicker2;
  openExercisePicker2 = function (opts) {
    opts = opts || {}; const r = p2.call(this, opts), q = $('#p2-q');
    if (q && !$('#mq-pk')) {
      const row = document.createElement('div'); row.className = 'fl-qrow mq-q'; q.before(row); row.append(q);
      row.insertAdjacentHTML('beforeend', `<button class="fl-scan" id="mq-pk" aria-label="Foto del aparato: te digo cuál es">${ico('camera', 22)}</button>`);
      $('#mq-pk').onclick = () => { const back = () => openExercisePicker2(opts); openAparato({ back, pickLabel: opts.browse ? 'Ver cómo se hace' : opts.multi ? 'Añadir a mi selección' : 'Elegir este ejercicio',
        onPick: n => { if (opts.browse) return techniqueSheet(n, back); if (!opts.multi) return opts.onDone([n]); const s = opts.pre || (opts.pre = []); if (!s.includes(n)) s.push(n); back(); toast('✓ ' + n); } }); };
    }
    return r;
  };
  window.addEventListener('load', () => {
    const rt = renderTrain; renderTrain = function () {
      const r = rt.apply(this, arguments);
      try { const g = $('#qs-go'); if (g && !$('#mq-go-tr')) { const row = document.createElement('div'); row.className = 'mq-row'; g.before(row); row.append(g); row.insertAdjacentHTML('beforeend', `<button class="mq-cam" id="mq-go-tr" aria-label="Foto del aparato: te digo cuál es">${ico('camera', 24)}<small>¿Qué es?</small></button>`); $('#mq-go-tr').onclick = () => openAparato(); } } catch (e) { console.error(e); }
      return r;
    };
    if (currentTab === 'train') render('train');
  });
}
