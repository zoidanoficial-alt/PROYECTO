'use strict';
/* =====================================================================
 *  55.0 · Música de FIERRO (audios de Daniel)
 *  - data/snd/inicio.mp3 al empezar a entrenar, con «DALO TODO CARAJOOOOOOO».
 *  - data/snd/logro.mp3 en récords, medallas y meta de nutrición, con una frase de Paddy Pimblett.
 *  Se usa Web Audio y no <audio>: así se mezcla con la música que ya traes puesta en vez de pausarla.
 *  Las frases son citas publicadas (traducidas); aquí no se inventa ninguna.
 * ===================================================================== */
const FX_SRC = { inicio: 'data/snd/inicio.mp3', logro: 'data/snd/logro.mp3' };
const FX_DROP = 1.8;   // segundo en que pega el golpe después del silencio: ahí entra CARAJOOO
const fxOn = k => DB.profile['fx' + k] !== false;   // In: inicio · Vo: voz · Lo: logro · Pa: frases · Vl: volumen del teléfono
/* [español, original, de dónde sale, para qué sirve: r récord · m medalla · n nutrición] */
const FX_PADDY = [
  ['Soy de Liverpool. A nosotros no nos noquean.', 'I’m a Scouser. We don’t get knocked out.', 'Entrevista en la jaula, debut en UFC, 2021', 'rm'],
  ['¿Para qué ponerte nervioso si ya sabes que vas a ganar?', 'What’s the point in being nervous when you know you’re going to win?', 'UFC.com, 2022', 'rm'],
  ['Vine a tomar el mando, hermano.', 'I’m here to take over, lad.', 'A Michael Bisping, en Bleacher Report, 2022', 'rm'],
  ['He convertido a los que dudaban en creyentes.', 'I’ve turned doubters into believers.', 'UFC.com, antes de UFC 282, 2022', 'rm'],
  ['Ríanse de mí todo lo que quieran.', 'Laugh at me all you want.', 'Después de ganar en UFC 314, 2025', 'r'],
  ['Así es como ganamos.', 'This is how we win.', 'Después de ganar en UFC 314, 2025', 'rmn'],
  ['Llevo la mitad de mi vida en el gimnasio todos los días, trabajando.', 'For half my life, I’ve been in the gym every day, putting the work in.', 'UFC.com, antes de UFC 324, 2026', 'm'],
  ['Para mí es un día más en la oficina.', 'This is just another day at the office for me.', 'ESPN MMA, antes de su debut en UFC, 2021', 'n'],
  ['No hay presión.', 'There is no pressure.', 'UFC.com, antes de UFC Londres, 2022', 'n']
];
ICONS_L['volume-x'] = '<path d="M11 4.7a.7.7 0 0 0-1.2-.5L6.4 7.6A1.4 1.4 0 0 1 5.4 8H3a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h2.4a1.4 1.4 0 0 1 1 .4l3.4 3.4a.7.7 0 0 0 1.2-.5z"/> <path d="m22 9-6 6"/> <path d="m16 9 6 6"/>';   // Lucide, licencia ISC
const FX = { ctx: null, raw: {}, buf: {}, now: null, startAt: 0 };

function fxRaw(k) { return FX.raw[k] || (FX.raw[k] = fetch(FX_SRC[k]).then(r => { if (!r.ok) throw new Error('falta ' + k); return r.arrayBuffer(); }).catch(e => { FX.raw[k] = null; throw e; })); }
function fxBuf(k) { return FX.buf[k] || (FX.buf[k] = fxRaw(k).then(b => FX.ctx.decodeAudioData(b.slice(0))).catch(e => { FX.buf[k] = null; throw e; })); }
/** Toca un audio. Devuelve true si empezó. No encima dos: el logro que ya suena no se reinicia. */
async function fxPlay(k) {
  if (FX.now && FX.now.k === k) return true;
  fxStop(0.25, true);
  const me = FX.now = { k, src: null, g: null };
  try {
    FX.ctx = FX.ctx || new (window.AudioContext || window.webkitAudioContext)({ latencyHint: 'playback' });   // la vía normal de música: suena más lleno que la de baja latencia
    if (FX.ctx.state !== 'running') FX.ctx.resume().catch(() => {});
    const t0 = performance.now(), b = await fxBuf(k);
    if (FX.now !== me || performance.now() - t0 > 1500) { if (FX.now === me) { FX.now = null; fxNative(false); } return false; }   // tarde: mejor nada que fuera de tiempo
    const s = FX.ctx.createBufferSource(), g = FX.ctx.createGain();
    s.buffer = b; g.gain.value = 1; s.connect(g).connect(FX.ctx.destination);
    me.src = s; me.g = g;
    s.onended = () => { if (FX.now === me) { FX.now = null; fxNative(false); } fxPill(); };
    fxNative(true, k); s.start(); fxPill(); return true;
  } catch (e) { if (FX.now === me) { FX.now = null; fxNative(false); } return false; }
}
/** En Android: baja la música de otras apps y sube el volumen del teléfono mientras suena; al acabar regresa todo.
 *  Con audífonos no lo sube. El logro no lo sube si el teléfono está en vibrar (puede sonar en la oficina). */
function fxNative(on, k) { try { if (!bridge || !bridge.fxBegin) return; if (on) bridge.fxBegin(fxOn('Vl') ? 90 : 0, k === 'inicio'); else bridge.fxEnd(); } catch (e) {} }
function fxStop(fade, next) {
  const n = FX.now; FX.now = null; fxPill(); if (!n || !n.src) return;
  if (!next) setTimeout(() => { if (!FX.now) fxNative(false); }, (fade == null ? 0.3 : fade) * 1000 + 30);
  const t = FX.ctx.currentTime, f = fade == null ? 0.3 : fade;
  try { n.g.gain.cancelScheduledValues(t); n.g.gain.setValueAtTime(n.g.gain.value, t); n.g.gain.linearRampToValueAtTime(0.0001, t + f); n.src.stop(t + f + 0.02); } catch (e) {}
}
/** Botón chico para callar la música de inicio; solo existe mientras suena. */
function fxPill() {
  const on = FX.now && FX.now.src && FX.now.k === 'inicio'; let p = document.getElementById('fx-pill');
  if (!on) { if (p) p.remove(); return; }
  if (p) return;
  p = document.createElement('button'); p.id = 'fx-pill'; p.className = 'fx-pill'; p.setAttribute('aria-label', 'Silenciar la música'); p.innerHTML = ico('volume-x', 16) + 'Silenciar'; p.onclick = () => fxStop(0.2);
  document.body.appendChild(p);
}

/* ---------- Inicio del entreno ---------- */
function fxVoice(text) {
  try { if (bridge && bridge.speak && bridge.speak(text)) return true; } catch (e) {}
  try { if (window.speechSynthesis) { const u = new SpeechSynthesisUtterance(text); u.lang = 'es-MX'; u.rate = 1.1; speechSynthesis.cancel(); speechSynthesis.speak(u); return true; } } catch (e) {}
  return false;
}
/** o.quiet: en carrera, la voz ya va dando indicaciones: suena la música, pero sin el grito. */
async function fxStart(o) {
  o = o || {}; if (!fxOn('In')) return;
  const t = Date.now(); if (t - FX.startAt < 1500) return; FX.startAt = t;
  await fxPlay('inicio');   // a todo: no se baja ni mientras habla la voz
  if (!o.quiet && fxOn('Vo')) fxVoice('¡Dalo todo, carajo!');
  fxShout();
}
/** La frase en grande, 4 segundos. No tapa toques: el primero la quita y también cuenta en la app. */
function fxShout() {
  const old = document.getElementById('fx-shout'); if (old) old.remove();
  const el = document.createElement('div'); el.id = 'fx-shout'; el.className = 'fx-shout'; el.setAttribute('role', 'status'); el.setAttribute('aria-label', '¡Dalo todo, carajo!');
  el.innerHTML = `<div aria-hidden="true"><b class="fx-1">DALO TODO</b><b class="fx-2">CARAJ${Array.from({ length: 7 }, (_, i) => `<i style="--o:${i}">O</i>`).join('')}</b></div>`;
  document.body.appendChild(el);
  const t = Date.now(), end = () => { document.removeEventListener('pointerdown', tap, true); el.classList.add('out'); setTimeout(() => el.remove(), 300); }, tap = () => { if (Date.now() - t > 400) end(); };
  document.addEventListener('pointerdown', tap, true);
  vibrate([90, 260, 70, 480, 110, 340, 80, 370, 400]);   // al ritmo de la batería: 0, 0.35, 0.9, 1.35 y 1.8 s
  setTimeout(end, 4300);
}

/* ---------- Logros ---------- */
/** Va rotando: no repite hasta dar la vuelta. use: r, m o n. */
function fxQuote(use) {
  if (!fxOn('Pa')) return null;
  const L = FX_PADDY.filter(q => q[3].includes(use)), I = DB.profile.fxI = DB.profile.fxI || {}, i = (I[use] || 0) % L.length;
  I[use] = i + 1; saveData(); return L[i];
}
const fxQuoteHtml = (q, cls) => q ? `<span class="${cls}">«${esc(q[0])}»<small>Paddy Pimblett</small></span>` : '';

/** Meta de nutrición del día: proteína completa y calorías dentro de ±10 %. Una vez al día. */
function fxNutOk() {
  const d = todayStr(), e = DB.days[d]; if (!e || !(e.meals || []).length) return false;
  const x = targets(), t = dayTotals(d); if (!x || !x.kcal || !x.protein) return false;
  return t.p >= x.protein - 0.5 && t.kcal >= x.kcal * 0.9 && t.kcal <= x.kcal * 1.1;
}
let fxNutT = null;
function fxNutCheck(silent) {
  try {
    const e = DB.days[todayStr()]; if (!e || e.nutOk || !fxNutOk()) return;
    e.nutOk = 1; saveData(); if (silent) return;
    const t = dayTotals(todayStr()); achToast('Meta de nutrición cumplida', `${Math.round(t.p)} g de proteína · ${t.kcal.toLocaleString('es-MX')} kcal`, 'n');
  } catch (e) { console.error(e); }
}

window.addEventListener('load', () => {
  // Sonidos: tu audio primero; si no se pudo cargar, el tono de antes
  const hs = hypeSound; hypeSound = function (kind) { if (kind !== 'win' || !fxOn('Lo')) return hs.apply(this, arguments); fxPlay('logro').then(ok => { if (!ok && !FX.now) hs(kind); }); };
  const zc = zeldaChime; zeldaChime = function (tier) { if (!fxOn('Lo')) return zc(tier); fxPlay('logro').then(ok => { if (!ok && !FX.now) zc(tier); }); };
  achToast = function (title, sub, use) {
    if (!hypeOn()) return;
    hypeSound('win'); vibrate(120);
    hypeShow(`<span class="hy-badge">${ico(use === 'n' ? 'utensils' : 'trophy', 26)}</span><span class="hy-txt"><small>LOGRO DESBLOQUEADO</small><b>${esc(title)}</b>${sub ? `<em>${esc(sub)}</em>` : ''}${fxQuoteHtml(fxQuote(use || 'r'), 'fx-q')}</span>`, 'hy-win', 6600);
  };
  document.addEventListener('click', e => { if (e.target.closest && e.target.closest('.hype.hy-win') && FX.now && FX.now.k === 'logro') fxStop(); });
  const mc = mdCelebrate; mdCelebrate = function () {
    const r = mc.apply(this, arguments), el = document.getElementById('md-pop'), act = el && el.querySelector('.zl-act');
    if (act && !el.querySelector('.zl-q')) { act.insertAdjacentHTML('beforebegin', fxQuoteHtml(fxQuote('m'), 'zl-q')); el.addEventListener('click', () => setTimeout(() => { if (!el.isConnected || el.classList.contains('out')) fxStop(); }, 0)); }
    return r;
  };
  // Inicio: gimnasio, WOD, HYROX y carrera
  const ss = startSession; startSession = function () { const was = DB.active, r = ss.apply(this, arguments); if (DB.active && DB.active !== was) fxStart(); return r; };
  const sw = startWod; startWod = function (id) { const r = sw.apply(this, arguments); if (wodById(id)) fxStart(); return r; };
  const sh = hxStartSession; hxStartSession = function () { const was = hx().active, r = sh.apply(this, arguments); if (hx().active && hx().active !== was) fxStart(); return r; };
  const sr = startRun; startRun = function () { const r = sr.apply(this, arguments); fxStart({ quiet: DB.profile.runVoice !== false }); return r; };
  const cs = closeSession; closeSession = function () { if (FX.now && FX.now.k === 'inicio') fxStop(); return cs.apply(this, arguments); };
  document.addEventListener('visibilitychange', () => { if (document.hidden) fxStop(0.1); });
  // Nutrición: se revisa al guardar; lo que ya estaba cumplido al abrir no se festeja otra vez
  fxNutCheck(true);
  const sd = saveData; saveData = function () { const r = sd.apply(this, arguments); clearTimeout(fxNutT); fxNutT = setTimeout(fxNutCheck, 700); return r; };
  setTimeout(() => { fxRaw('inicio').catch(() => {}); fxRaw('logro').catch(() => {}); }, 1500);

  const lt = renderLogrosTab; renderLogrosTab = function () {
    const r = lt.apply(this, arguments), box = document.querySelector('#lg-body .hy-set'); if (!box || $('#fx-in')) return r;
    const row = (id, k, t) => `<label class="habit"><input type="checkbox" id="${id}" ${fxOn(k) ? 'checked' : ''}> ${t}</label>`;
    box.insertAdjacentHTML('afterend', `<div class="ds-h">Música</div><div class="hy-set" id="fx-set">
      ${row('fx-in', 'In', '“Dalo todo carajo” al empezar a entrenar')}${row('fx-vo', 'Vo', 'Que la voz del teléfono lo grite')}
      ${row('fx-lo', 'Lo', 'Música en récords, medallas y meta de nutrición')}${row('fx-pa', 'Pa', 'Frases de Paddy Pimblett')}${row('fx-vl', 'Vl', 'Subir el volumen del teléfono mientras suena (con audífonos no)')}
      <div class="row" style="gap:8px"><button class="secondary" id="fx-t1" style="flex:1">Probar inicio</button><button class="secondary" id="fx-t2" style="flex:1">Probar logro</button></div>
      <details class="fx-src"><summary>De dónde salen las frases</summary>${FX_PADDY.map(q => `<p><b>${esc(q[0])}</b><small>“${esc(q[1])}” ${esc(q[2])}</small></p>`).join('')}<p><small>Traducidas del inglés. Paddy Pimblett no tiene relación con FIERRO.</small></p></details></div>`);
    [['fx-in', 'In'], ['fx-vo', 'Vo'], ['fx-lo', 'Lo'], ['fx-pa', 'Pa'], ['fx-vl', 'Vl']].forEach(([id, k]) => { $('#' + id).onchange = e => { DB.profile['fx' + k] = e.target.checked; saveData(); if (!e.target.checked && k !== 'Pa' && k !== 'Vl') fxStop(); }; });
    $('#fx-t1').onclick = () => { FX.startAt = 0; if (!fxOn('In')) return toast('Activa primero la música de inicio'); fxStop(0.05); fxStart(); };
    $('#fx-t2').onclick = () => { if (!hypeOn()) return toast('Activa primero “Logro desbloqueado”'); achToast('Nuevo récord · Press de banca', '100 kg × 5'); };
    return r;
  };
});
