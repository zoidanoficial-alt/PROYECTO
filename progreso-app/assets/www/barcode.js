'use strict';
/* =====================================================================
 *  46.5 · Código de barras, por capas:
 *   1) Escanear con la cámara (lector del sistema si existe; si no, ZXing
 *      empaquetado en vendor/, sin internet). También se puede teclear.
 *   2) Buscar en "Mis productos" (lo ya escaneado o capturado, en el teléfono).
 *   3) Si no está y el interruptor está encendido: Open Food Facts. Solo se
 *      envía el número del código. Datos de la comunidad, licencia ODbL.
 *   4) Si no está en ningún lado: capturarlo de la etiqueta y guardarlo.
 *  Los productos viven en DB.nutri.prods = { código: {n, b, k, p, c, f, na, sg, pk, src, t} }
 *  con macros por 100 g y sodio en mg por 100 g.
 * ===================================================================== */

NF_CATS.emp = 'Empacados';
ICONS_L['scan-barcode'] = '<path d="M3 7V5a2 2 0 0 1 2-2h2"/> <path d="M17 3h2a2 2 0 0 1 2 2v2"/> <path d="M21 17v2a2 2 0 0 1-2 2h-2"/> <path d="M7 21H5a2 2 0 0 1-2-2v-2"/> <path d="M8 7v10"/> <path d="M12 7v10"/> <path d="M17 7v10"/>';
const BC_OFF = 'https://world.openfoodfacts.org/api/v2/product/';
const BC_SRC = { off: 'Open Food Facts (openfoodfacts.org, licencia ODbL): datos de la comunidad, revísalos contra tu etiqueta.', yo: 'Capturado por ti de la etiqueta.' };

function bcProds() { const s = nState(); if (!s.prods || typeof s.prods !== 'object' || Array.isArray(s.prods)) s.prods = {}; return s.prods; }
function bcOnline() { return nState().bcOnline !== false; }
/** Dígito verificador GTIN (EAN-8, UPC-A, EAN-13, GTIN-14). */
function bcValid(code) {
  if (!/^\d{8}$|^\d{12,14}$/.test(code)) return false;
  const d = code.split('').map(Number), chk = d.pop();
  const sum = d.reverse().reduce((a, x, i) => a + x * (i % 2 ? 1 : 3), 0);
  return (10 - sum % 10) % 10 === chk;
}
function bcRow(code, p) {
  const u = {}; if (p.sg > 0) u['porción'] = p.sg; if (p.pk > 0 && p.pk !== p.sg) u['paquete'] = p.pk;
  const r2 = x => Math.round((+x || 0) * 100) / 100;
  return ['bc_' + code, (p.n || 'Producto ' + code) + (p.b ? ' · ' + p.b : ''), r2(p.k), r2(p.p), r2(p.c), r2(p.f), 'emp', '', u, { code, na: p.na == null ? null : +p.na, fb: p.fb == null ? null : +p.fb, src: p.src }];
}
function bcInject(code, p) {
  const r = bcRow(code, p), old = NF_BY[r[0]];
  if (old) NF.splice(NF.indexOf(old), 1, r); else NF.push(r);
  NF_BY[r[0]] = r; return r;
}
/** Mete en la base todos los productos guardados (también tras importar un respaldo). */
function bcSync() { const P = bcProds(); Object.keys(P).forEach(c => { const id = 'bc_' + c; if (!NF_BY[id] || NF_BY[id][9].src !== P[c].src || NF_BY[id][9].fb !== (P[c].fb == null ? null : +P[c].fb) || NF_BY[id][2] !== Math.round((+P[c].k || 0) * 100) / 100) bcInject(c, P[c]); }); }
function bcSave(code, p) { p.t = Date.now(); bcProds()[code] = p; saveData(); return bcInject(code, p); }

/** Vuelve al registro con el producto abierto en el editor. */
function bcBackToLog(code, how) {
  const P = bcProds()[code]; if (!FL) FL = { date: todayStr(), slot: slotNow(), q: '', list: 'emp', basket: [], sel: null };
  FL.q = ''; FL.list = 'emp'; FL.sel = { id: 'bc_' + code, u: P.sg > 0 ? 'porción' : 'g', n: P.sg > 0 ? 1 : 100 };
  openModal('<div id="fl-root"></div>', flRender);
  if (how) toast(how);
}

/* ---------- Capa 3: Open Food Facts ---------- */
async function bcFetch(code) {
  const ctl = new AbortController(), to = setTimeout(() => ctl.abort(), 9000);
  try {
    const r = await fetch(BC_OFF + code + '.json?fields=code,product_name,product_name_es,generic_name_es,brands,nutriments,serving_quantity,product_quantity', { signal: ctl.signal, headers: { Accept: 'application/json' } });
    if (r.status === 404) return null;
    if (!r.ok) throw new Error('HTTP ' + r.status);
    const j = await r.json(), P = j && j.product; if (!P || j.status === 0) return null;
    const N = P.nutriments || {}, n = v => (v == null || v === '' || isNaN(+v)) ? null : +v;
    let k = n(N['energy-kcal_100g']); if (k == null && n(N.energy_100g) != null) k = N.energy_100g / 4.184;
    const na = n(N.sodium_100g) != null ? N.sodium_100g * 1000 : n(N.salt_100g) != null ? N.salt_100g * 400 : null;
    const sg = n(P.serving_quantity), pk = n(P.product_quantity);
    const out = { n: String(P.product_name_es || P.product_name || P.generic_name_es || '').trim().slice(0, 60), b: String(P.brands || '').split(',')[0].trim().slice(0, 30),
      k: k == null ? null : Math.round(k), p: n(N.proteins_100g), c: n(N.carbohydrates_100g), f: n(N.fat_100g), fb: n(N.fiber_100g), na: na == null ? null : Math.round(na),
      sg: sg > 0 && sg < 3000 ? Math.round(sg) : 0, pk: pk > 0 && pk < 10000 ? Math.round(pk) : 0, src: 'off' };
    out.ok = !!out.n && [out.k, out.p, out.c, out.f].every(v => v != null);
    return out;
  } finally { clearTimeout(to); }
}

/** Lo que pasa con un código leído o tecleado. */
async function bcLookup(code, st) {
  code = String(code || '').replace(/\D/g, '');
  if (!bcValid(code)) { if (st) st.textContent = 'Ese número no es un código de barras válido. Revísalo.'; return false; }
  if (bcProds()[code]) { bcSync(); vibrate(40); bcBackToLog(code, 'De Mis productos'); return true; }
  if (!bcOnline()) { bcForm(code, null, 'No está en Mis productos y la búsqueda en internet está apagada. Captúralo de la etiqueta.'); return true; }
  if (st) st.textContent = 'Buscando ' + code + ' en Open Food Facts…';
  let r;
  try { r = await bcFetch(code); } catch (e) { bcForm(code, null, 'Sin conexión o Open Food Facts no respondió. Captúralo de la etiqueta; queda guardado.'); return true; }
  if (r && r.ok) { delete r.ok; bcSave(code, r); vibrate(40); bcBackToLog(code, 'Encontrado en Open Food Facts'); return true; }
  bcForm(code, r, r ? 'Open Food Facts lo tiene incompleto. Completa con tu etiqueta.' : 'Open Food Facts no lo tiene. Captúralo de la etiqueta; la próxima vez sale solo.');
  return true;
}

/* ---------- Capa 1: escanear ---------- */
let BC_ZX = null;
function bcLoadZx() {
  if (window.ZXing) return Promise.resolve();
  return BC_ZX || (BC_ZX = new Promise((ok, ko) => { const s = document.createElement('script'); s.src = 'vendor/zxing-0.21.3.min.js'; s.onload = ok; s.onerror = () => { BC_ZX = null; ko(new Error('zxing')); }; document.head.appendChild(s); }));
}
/** Devuelve una función que lee un código de un <video> o <canvas> (o null). */
async function bcDecoder() {
  const F = ['ean_13', 'ean_8', 'upc_a', 'upc_e'];
  if ('BarcodeDetector' in window) {
    try {
      const sup = await BarcodeDetector.getSupportedFormats(), fm = F.filter(f => sup.includes(f));
      if (fm.includes('ean_13')) { const d = new BarcodeDetector({ formats: fm }); return async src => { const r = await d.detect(src); return r && r[0] ? r[0].rawValue : null; }; }
    } catch (e) { /* cae a ZXing */ }
  }
  await bcLoadZx();
  const Z = window.ZXing, hints = new Map();
  hints.set(Z.DecodeHintType.POSSIBLE_FORMATS, [Z.BarcodeFormat.EAN_13, Z.BarcodeFormat.EAN_8, Z.BarcodeFormat.UPC_A, Z.BarcodeFormat.UPC_E]);
  hints.set(Z.DecodeHintType.TRY_HARDER, true);
  const rd = new Z.MultiFormatReader(); rd.setHints(hints);
  const cv = document.createElement('canvas'), ctx = cv.getContext('2d', { willReadFrequently: true });
  return async src => {
    const W = src.videoWidth || src.width, H = src.videoHeight || src.height; if (!W || !H) return null;
    // franja central (donde está la guía), reducida para ir rápido
    const sy = Math.round(H * 0.2), sh = Math.round(H * 0.6), sc = Math.min(1, 900 / W);
    cv.width = Math.round(W * sc); cv.height = Math.round(sh * sc);
    ctx.drawImage(src, 0, sy, W, sh, 0, 0, cv.width, cv.height);
    try { return rd.decode(new Z.BinaryBitmap(new Z.HybridBinarizer(new Z.HTMLCanvasElementLuminanceSource(cv)))).getText(); }
    catch (e) { return null; } finally { rd.reset(); }
  };
}
function bcScan() {
  let stream = null, alive = true, busy = false;
  const stop = () => { alive = false; if (stream) stream.getTracks().forEach(t => t.stop()); stream = null; };
  openModal(`<div class="bc-scan"><h3 style="margin:0 44px 10px 0">Escanear código de barras</h3>
    <div class="bc-box"><video id="bc-v" playsinline autoplay muted></video><div class="bc-aim"><i></i></div></div>
    <p id="bc-st" class="small" style="margin:10px 0">Abriendo la cámara…</p>
    <div class="bc-type"><input id="bc-code" inputmode="numeric" maxlength="14" placeholder="O escribe el número" autocomplete="off"><button id="bc-go">Buscar</button></div>
    <p class="small muted" style="margin:10px 0 8px">${bcOnline() ? 'Primero se busca en Mis productos. Si no está, se consulta Open Food Facts enviando <b>solo el número del código</b>: ni tu nombre ni lo que comes. Puedes apagarlo en Nutrición → Ajustes.' : 'Búsqueda en internet apagada (Nutrición → Ajustes): solo Mis productos y captura de la etiqueta.'}</p>
    <button class="ghost block" id="bc-back">Volver al registro</button></div>`, async m => {
    const v = $('#bc-v', m), st = $('#bc-st', m), inp = $('#bc-code', m);
    const done = () => !alive || !document.body.contains(v);
    const go = async code => { if (busy) return; busy = true; const ok = await bcLookup(code, st); busy = false; if (ok) stop(); };
    $('#bc-go', m).onclick = () => go(inp.value);
    inp.onkeydown = e => { if (e.key === 'Enter') go(inp.value); };
    $('#bc-back', m).onclick = () => { stop(); openModal('<div id="fl-root"></div>', flRender); };
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) { st.textContent = 'La cámara no está disponible aquí: escribe el número.'; return; }
    try {
      stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment', width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false });
      if (done()) { stop(); return; }
      v.srcObject = stream; await v.play().catch(() => {});
    } catch (e) { st.textContent = 'Sin permiso de cámara (Ajustes → Apps → FIERRO → Permisos) o la cámara está ocupada. Puedes escribir el número.'; return; }
    let dec;
    try { dec = await bcDecoder(); } catch (e) { st.textContent = 'No se pudo cargar el lector. Escribe el número.'; return; }
    st.textContent = 'Centra el código en el recuadro y acerca el teléfono hasta que se vea nítido.';
    const seen = {};
    const tick = async () => {
      if (done()) { stop(); return; }
      if (!busy && v.readyState >= 2) {
        let code = null; try { code = await dec(v); } catch (e) { /* cuadro ilegible */ }
        // Se pide la misma lectura dos veces seguidas para evitar errores con mala luz.
        if (code && bcValid(code)) { seen[code] = (seen[code] || 0) + 1; if (seen[code] >= 2) { await go(code); if (done()) return; } }
      }
      setTimeout(tick, 120);
    };
    tick();
  });
}

/* ---------- Capa 4: capturar de la etiqueta ---------- */
/** pre: datos parciales (de OFF o ya guardados) por 100 g. El formulario puede mostrarse por 100 g o por porción. */
function bcForm(code, pre, why) {
  const base = pre || bcProds()[code] || {};
  let per = base.src === 'yo' && base.sg > 0 ? 'por' : '100';
  const M = ['k', 'p', 'c', 'f', 'fb', 'na'];
  const V = { n: base.n || '', b: base.b || '', sg: base.sg || null, pk: base.pk || 0 };
  const conv = (x, fac) => x == null ? null : Math.round(x * fac * 10) / 10;
  M.forEach(k => { V[k] = base[k] == null ? null : per === 'por' ? conv(base[k], base.sg / 100) : base[k]; });
  const draw = () => openModal(`<div class="np-tool bc-form"><div class="hx-eyebrow">${/^mio_/.test(code) ? 'SIN CÓDIGO DE BARRAS' : 'CÓDIGO ' + esc(code)}</div><h3 style="margin:4px 44px 8px 0">${/^mio_/.test(code) ? (base.src ? 'Corrige tu alimento' : 'Crear alimento') : base.n ? 'Revisa el producto' : 'Captura el producto'}</h3>
    ${why ? `<p class="small" style="margin:0 0 10px">${esc(why)}</p>` : ''}
    <label>Nombre<input id="bf-n" value="${esc(V.n)}" maxlength="60" placeholder="Ej. Yogur griego natural"></label>
    <label>Marca<input id="bf-b" value="${esc(V.b)}" maxlength="30" placeholder="Opcional"></label>
    <label>Porción de la etiqueta (g o ml)<input id="bf-sg" inputmode="decimal" value="${V.sg || ''}" placeholder="Ej. 30"></label>
    <div class="seg" style="margin:10px 0 6px"><button data-per="100" class="${per === '100' ? 'on' : ''}">Por 100 g</button><button data-per="por" class="${per === 'por' ? 'on' : ''}">Por porción</button></div>
    <div class="bf-grid">${[['k', 'Energía (kcal)'], ['p', 'Proteínas (g)'], ['c', 'Carbohidratos (g)'], ['f', 'Grasas totales (g)'], ['fb', 'Fibra (g)'], ['na', 'Sodio (mg)']].map(([k, l]) => `<label>${l}<input id="bf-${k}" inputmode="decimal" value="${V[k] == null ? '' : V[k]}"></label>`).join('')}</div>
    <p class="small muted" style="margin:8px 0">La tabla mexicana trae "por 100 g" y "por porción": usa la que quieras, pero marca cuál. Si la energía viene en kJ, divídela entre 4.184.</p>
    <p id="bf-err" class="small bf-err"></p>
    <button class="block" id="bf-save">Guardar en Mis productos</button>
    <button class="ghost block" id="bf-x">Cancelar</button></div>`, m => {
    const read = () => { V.n = $('#bf-n', m).value; V.b = $('#bf-b', m).value; const sg = num($('#bf-sg', m).value); V.sg = sg > 0 ? sg : null; M.forEach(k => { const x = $('#bf-' + k, m).value.trim(); V[k] = x === '' ? null : num(x); }); };
    $$('[data-per]', m).forEach(b => b.onclick = () => {
      read(); const to = b.dataset.per; if (to === per) return;
      if (!V.sg) { $('#bf-err', m).textContent = 'Primero escribe los gramos de la porción.'; return; }
      M.forEach(k => { V[k] = conv(V[k], to === 'por' ? V.sg / 100 : 100 / V.sg); }); per = to; draw();
    });
    $('#bf-x', m).onclick = () => openModal('<div id="fl-root"></div>', flRender);
    $('#bf-save', m).onclick = () => {
      read(); const err = $('#bf-err', m), sg = V.sg || 0;
      if (!String(V.n).trim()) { err.textContent = 'Ponle nombre.'; return; }
      if (per === 'por' && !sg) { err.textContent = 'Para valores por porción necesito los gramos de la porción.'; return; }
      if (['k', 'p', 'c', 'f'].some(k => V[k] == null || V[k] < 0)) { err.textContent = 'Faltan energía, proteínas, carbohidratos o grasas.'; return; }
      const fac = per === 'por' ? 100 / sg : 1;
      const c2 = (x, fc) => Math.round(x * fc * 100) / 100;
      const p = { n: String(V.n).trim().slice(0, 60), b: String(V.b).trim().slice(0, 30), k: c2(V.k, fac), p: c2(V.p, fac), c: c2(V.c, fac), f: c2(V.f, fac), fb: V.fb == null || V.fb < 0 ? null : c2(V.fb, fac), na: V.na == null ? null : Math.round(V.na * fac), sg: Math.round(sg), pk: V.pk || 0, src: 'yo' };
      if (p.p + p.c + p.f > 101) { err.textContent = 'Proteínas + carbohidratos + grasas pasan de 100 g por cada 100 g: ¿eran valores por porción?'; return; }
      if (p.k > 950) { err.textContent = 'Más de 950 kcal por 100 g no es posible: revisa la energía.'; return; }
      bcSave(code, p); bcBackToLog(code, 'Guardado en Mis productos');
    };
  });
  draw();
}

window.addEventListener('load', () => { try { bcSync(); } catch (e) { /* sin datos aún */ } });
