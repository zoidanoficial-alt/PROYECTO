/* LUMEN STUDIO · Editor de luz (ventana flotante, estilo filtro radial de Camera Raw).
 * Se ve la foto en grande: clic y arrastrar crea una luz del tamaño dibujado; los tiradores la
 * estiran por cada eje, la giran o la mueven. «Aplicar» crea/actualiza las capas en Photoshop.
 * La vista previa es la misma composición que el escenario del panel; el resultado final es el de Photoshop.
 */
(function () {
  'use strict';
  var E = window.LumenEngine, SC = window.LumenScheme;
  var CEP = !!window.__adobe_cep__;
  // Fuera de Photoshop (app de Android): «LumenHost» hace de Photoshop (abrir, recortar, guardar en la galería).
  var HOST = window.LumenHost || null, CAPS = (HOST && HOST.caps) || {};
  // Tipos de máscara que se pueden usar aquí (sin detección de sujeto no se ofrecen los que la necesitan).
  function typeOK(t) { return CAPS.subject !== false || !(t === 'subject' || t === 'background' || (LM && LM.SEG_NEEDS_SUBJECT[t])); }
  var req = typeof require === 'function' ? require : null;
  var fs = req ? req('fs') : null, os = req ? req('os') : null, path = req ? req('path') : null, zlib = req ? req('zlib') : null;
  var $ = function (id) { return document.getElementById(id); };
  var APPLIED_EVENT = 'com.fotoneando.lumen.applied';

  function el(tag, attrs, kids) {
    var e = document.createElement(tag);
    Object.keys(attrs || {}).forEach(function (k) {
      var v = attrs[k];
      if (k === 'text') e.textContent = v;
      else if (k === 'cls') e.className = v;
      else if (k === 'style') e.setAttribute('style', v);
      else if (k.slice(0, 2) === 'on') e.addEventListener(k.slice(2), v);
      else if (v !== undefined && v !== null && v !== false) e.setAttribute(k, v === true ? '' : v);
    });
    (kids || []).forEach(function (c) { if (c) e.appendChild(typeof c === 'string' ? document.createTextNode(c) : c); });
    return e;
  }
  function jsx(fn, args) {
    return new Promise(function (resolve, reject) {
      if (!CEP) return reject(new Error('Abre el editor desde Photoshop: panel LUMEN STUDIO › «Abrir editor».'));
      // acentos y ñ (rutas como C:/Users/José/…) como \uXXXX: así llegan intactos a Photoshop
      var call = fn + '(' + (args || []).map(function (a) { return JSON.stringify(String(a)).replace(/[\u007f-\uffff]/g, function (ch) { return '\\u' + ('000' + ch.charCodeAt(0).toString(16)).slice(-4); }); }).join(',') + ')';
      window.__adobe_cep__.evalScript(call, function (res) {
        if (!res || res === 'EvalScript error.') return reject(new Error('Photoshop no respondió a ' + fn + '.'));
        var r;
        try { r = JSON.parse(res); } catch (e) { return reject(new Error(fn + ': respuesta inesperada: ' + String(res).slice(0, 200))); }
        if (r.ok) resolve(r.data); else reject(new Error(r.error));
      });
    });
  }
  var busy = false;
  function status(msg, kind) { var s = $('status'); s.textContent = msg; s.className = 'status' + (kind ? ' ' + kind : ''); }
  function run(label, fn) {
    if (busy) return Promise.resolve();
    busy = true; status(label + '…', 'busy');
    return Promise.resolve().then(fn).then(function (msg) { busy = false; status(typeof msg === 'string' ? msg : label + ': listo.', 'ok'); },
      function (e) { busy = false; status(e.message || String(e), 'err'); });
  }

  // ------------------------------------------------------------------ estado
  // lights: arriba primero (como el panel Capas). Cada una: { uid, id (capa en Photoshop o null), p, fixed }
  var ED = {
    doc: null, img: null, dim: 0, lights: [], sel: null, tool: 'radial', nextUid: 1,
    detail: 0, detailRadius: 3, detail0: 0, radius0: 3,
    overlay: true, preview: true, orig: {}, deleted: [], undo: [], redo: [], dirty: false, output: 'bake',
    mode: 'free', N: null, Np: null, subj: 'none', subjErr: '', schSig0: '[]',
    masks: [], msel: null, morig: {}, mdeleted: [], mtool: null, moverlay: true, mouse: null,
    brush: { size: 0.04, feather: 60, flow: 70, density: 100, auto: false }, mpart: -1, mcurve: 'rgb',
    moutput: 'devlayer', devId: null, devSig0: '[]'
  };
  try { ED.output = localStorage.getItem('lumen-editor-output') || 'bake'; } catch (e) { /* sin almacenamiento */ }
  try { ED.moutput = localStorage.getItem('lumen-editor-moutput') || 'devlayer'; } catch (e) { /* sin almacenamiento */ }
  var TOOLS = E.LIGHTS.filter(function (t) { return ['painted', 'rim', 'ambient', 'scheme'].indexOf(t.shape) < 0 && !t.shadow && !t.hidden; });
  function typeOf(p) { return E.LIGHTS_BY_ID[p.type] || E.LIGHTS[0]; }
  function editable(p) { var s = typeOf(p).shape; return s !== 'painted' && s !== 'rim' && s !== 'ambient' && s !== 'scheme'; }
  function isSch(p) { return p.type === 'scheme' && !!p.sch; }
  function isShadowSch(p) { return isSch(p) && p.sch.mod === 'shadow'; }
  function hexOf(p) { return E.rgbToHex(E.lightColor(p.color)); }
  function cur() { for (var i = 0; i < ED.lights.length; i++) if (ED.lights[i].uid === ED.sel) return ED.lights[i]; return null; }
  function snapshot() { return JSON.stringify({ lights: ED.lights, sel: ED.sel, deleted: ED.deleted, masks: ED.masks, msel: ED.msel, mdeleted: ED.mdeleted }); }
  function pushUndo() { ED.undo.push(snapshot()); if (ED.undo.length > 80) ED.undo.shift(); ED.redo = []; ED.dirty = true; }
  function restore(s) { var o = JSON.parse(s); ED.lights = o.lights; ED.sel = o.sel; ED.deleted = o.deleted; ED.masks = o.masks || []; ED.msel = o.msel; ED.mdeleted = o.mdeleted || []; }
  function undo() { if (!ED.undo.length) return; ED.redo.push(snapshot()); restore(ED.undo.pop()); renderSide(); draw(); }
  function redo() { if (!ED.redo.length) return; ED.undo.push(snapshot()); restore(ED.redo.pop()); renderSide(); draw(); }
  function uniqueName(base) {
    var names = ED.lights.map(function (l) { return l.p.name; }), n = base, k = 2;
    while (names.indexOf(n) >= 0) n = base + ' ' + (k++);
    return n;
  }

  // ------------------------------------------------------------------ geometría: elipse de la luz en píxeles del documento
  // ru = semieje a lo largo de la dirección de la luz, rv = semieje perpendicular, a = ángulo en grados.
  function geom(p) {
    var W = ED.doc.w, H = ED.doc.h, R = E.radiusPx(p, W, H), s = E.effectiveShape(p);
    var tube = typeOf(p).shape === 'tube';
    return { cx: p.x * W, cy: p.y * H, ru: tube ? R : R * Math.max(0.1, s.aspect), rv: tube ? R * Math.max(0.02, s.aspect) : R, a: p.angle };
  }
  function setGeom(p, cx, cy, ru, rv, a) {
    var W = ED.doc.w, H = ED.doc.h, ar = W / H, tube = typeOf(p).shape === 'tube', R;
    ru = Math.max(2, ru); rv = Math.max(2, rv);
    if (tube) {
      if (rv > ru) { var t = ru; ru = rv; rv = t; a += 90; }
      R = ru; p.aspect = E.clamp(rv / ru, 0.02, 0.6);
    } else {
      R = rv; p.aspect = E.clamp(ru / rv, 0.1, 4);
      if (ru / rv > 4) R = ru / 4;           // más estirada que el límite: se conserva el largo
    }
    p.x = cx / W; p.y = cy / H;
    p.angle = Math.round(((a + 180) % 360 + 360) % 360 - 180);
    var k = 0.5 * Math.sqrt(1 + 1 / (ar * ar)) * W;
    var eff = E.effectiveShape(p).size / Math.max(1e-6, p.size);
    p.size = E.clamp(R / k / eff, 0.004, 4);
  }

  // ------------------------------------------------------------------ vista
  var cv = $('ecanvas'), g = cv.getContext('2d'), VIEW = null;
  function layout() {
    var box = $('eview'), w = box.clientWidth || 800, h = box.clientHeight || 600;
    if (!ED.doc) return { w: w, h: h, s: 1, ox: 0, oy: 0, vw: 0, vh: 0 };
    var pad = w < 520 ? 6 : 24, fit = Math.max(0.0001, Math.min((w - 2 * pad) / ED.doc.w, (h - 2 * pad) / ED.doc.h));
    var z = ED.zoom || 1, s = fit * z, vw = ED.doc.w * s, vh = ED.doc.h * s, ox, oy;
    if (z <= 1.0001) { ox = Math.round((w - vw) / 2); oy = Math.round((h - vh) / 2); }
    else {
      var c = ED.center || { x: ED.doc.w / 2, y: ED.doc.h / 2 };
      c.x = E.clamp(c.x, 0, ED.doc.w); c.y = E.clamp(c.y, 0, ED.doc.h); ED.center = c;
      ox = Math.round(w / 2 - c.x * s); oy = Math.round(h / 2 - c.y * s);
    }
    // resolución de trabajo de la vista previa: la de la pantalla, con tope (al acercar se usa hasta 2400 px)
    var kb = Math.min(1, (z > 1.0001 ? 2400 : 1300) / Math.max(vw, vh)) ;
    return { w: w, h: h, s: s, fit: fit, ox: ox, oy: oy, vw: vw, vh: vh, bw: vw * kb, bh: vh * kb };
  }
  // ---- zoom (Ctrl+rueda, Ctrl +/−/0, Espacio) y desplazamiento (Espacio + arrastrar)
  function zoomTo(z, vx, vy) {
    if (!ED.doc || !VIEW) return;
    z = E.clamp(z, 1, 16);
    if (vx == null) { vx = VIEW.w / 2; vy = VIEW.h / 2; }
    var dx = (vx - VIEW.ox) / VIEW.s, dy = (vy - VIEW.oy) / VIEW.s, s2 = VIEW.fit * z;
    ED.zoom = z;
    ED.center = z > 1.0001 ? { x: (VIEW.w / 2 - (vx - dx * s2)) / s2, y: (VIEW.h / 2 - (vy - dy * s2)) / s2 } : null;
    draw(); showZoom();
  }
  function zoomLabel() { return VIEW ? Math.round(VIEW.fit * (ED.zoom || 1) * 100) + ' %' : ''; }
  var zoomT = null;
  function showZoom() { ED.zoomBadge = Date.now(); clearTimeout(zoomT); zoomT = setTimeout(draw, 1300); }
  function toView(x, y) { return { x: VIEW.ox + x * VIEW.s, y: VIEW.oy + y * VIEW.s }; }
  function toDoc(e) {
    var r = cv.getBoundingClientRect();
    return { x: (e.clientX - r.left - VIEW.ox) / VIEW.s, y: (e.clientY - r.top - VIEW.oy) / VIEW.s, vx: e.clientX - r.left, vy: e.clientY - r.top };
  }
  var COMP = { surface: 'color-dodge', air: 'lighter', screen: 'screen', soft: 'soft-light', tint: 'color', shadow: 'multiply' };
  var cache = {};
  function lightLayer(L, q) {
    var p = L.p, pw = Math.max(16, Math.round(VIEW.bw / q)), ph = Math.max(16, Math.round(VIEW.bh / q));
    var key = JSON.stringify(p) + '|' + pw + 'x' + ph;
    if (cache[L.uid] && cache[L.uid].key === key) return cache[L.uid].c;
    var c = lightCanvas(p, pw, ph);
    cache[L.uid] = { key: key, c: c };
    return c;
  }
  // La luz como imagen de pw×ph (color + transparencia = emisión × intensidad × «Fusionar si»).
  function lightCanvas(p, pw, ph) {
    var m = E.renderEmission(p, pw, ph, ED.doc.w, ED.doc.h);
    var c = document.createElement('canvas'); c.width = pw; c.height = ph;
    var cg = c.getContext('2d'), id = cg.createImageData(pw, ph), rgb = E.fillColor(p), op = Math.min(100, p.intensity) / 100;
    var pr = p.blend !== 'shadow' ? E.protectRange(p.protectHi) : null, pl = p.blend !== 'shadow' ? E.protectRangeLo(p.protectLo) : null;
    var lum = pr || pl ? lumaAt(pw, ph) : null;
    for (var i = 0; i < m.length; i++) {
      var f = 1;
      if (lum) {                                         // «Fusionar si» como en Photoshop (altas luces y sombras)
        var y = lum[i];
        if (pr) f = y <= pr.lo ? 1 : y >= pr.hi ? 0 : (pr.hi - y) / (pr.hi - pr.lo);
        if (pl) f *= y <= pl.lo ? 0 : y >= pl.hi ? 1 : (y - pl.lo) / (pl.hi - pl.lo);
      }
      id.data[i * 4] = rgb[0] * 255; id.data[i * 4 + 1] = rgb[1] * 255; id.data[i * 4 + 2] = rgb[2] * 255; id.data[i * 4 + 3] = m[i] * op * f;
    }
    cg.putImageData(id, 0, 0);
    return c;
  }
  // Luminosidad de la foto a la resolución de la vista previa (para simular «Proteger altas luces»).
  var lumaCache = null;
  function lumaAt(pw, ph) {
    if (!ED.img) return null;
    if (lumaCache && lumaCache.w === pw && lumaCache.h === ph) return lumaCache.y;
    try {
      var c = document.createElement('canvas'); c.width = pw; c.height = ph;
      var cg = c.getContext('2d'); cg.drawImage(ED.img, 0, 0, pw, ph);
      var d = cg.getImageData(0, 0, pw, ph).data, y = new Uint8Array(pw * ph);
      for (var i = 0; i < y.length; i++) y[i] = 0.299 * d[i * 4] + 0.587 * d[i * 4 + 1] + 0.114 * d[i * 4 + 2];
      lumaCache = { w: pw, h: ph, y: y };
      return y;
    } catch (e) { return null; }
  }
  // Luz del esquema: se calcula sobre el volumen del sujeto (a la resolución de la vista previa).
  var schCache = {};
  function schInputs() {
    return ED.lights.filter(function (L) { return isSch(L.p) && L.p.visible !== false && !isShadowSch(L.p); })
      .map(function (L) { return { sch: L.p.sch, intensity: Math.min(100, L.p.intensity) }; });
  }
  function schemeLayer(L) {
    var p = L.p, N = ED.Np, deps = isShadowSch(p) ? JSON.stringify(schInputs()) : '';
    var key = JSON.stringify(p) + '|' + deps + '|' + N.w + 'x' + N.h;
    if (schCache[L.uid] && schCache[L.uid].key === key) return schCache[L.uid].c;
    var a = SC.renderAlpha(p, schInputs(), N);
    var c = document.createElement('canvas'); c.width = N.w; c.height = N.h;
    var cg = c.getContext('2d'), id = cg.createImageData(N.w, N.h), rgb = E.fillColor(p), op = Math.min(100, p.intensity) / 100;
    var ph = isShadowSch(p) ? null : rgbAt(N.w, N.h);
    for (var i = 0; i < a.length; i++) {
      if (ph) {   // exposición: se suma la foto teñida por el color de la luz (como en Photoshop)
        var k = a[i] / 255 * op;
        id.data[i * 4] = ph[i * 4] * rgb[0] * k; id.data[i * 4 + 1] = ph[i * 4 + 1] * rgb[1] * k; id.data[i * 4 + 2] = ph[i * 4 + 2] * rgb[2] * k; id.data[i * 4 + 3] = 255;
      } else {
        id.data[i * 4] = rgb[0] * 255; id.data[i * 4 + 1] = rgb[1] * 255; id.data[i * 4 + 2] = rgb[2] * 255; id.data[i * 4 + 3] = a[i] * op;
      }
    }
    cg.putImageData(id, 0, 0);
    schCache[L.uid] = { key: key, c: c };
    return c;
  }
  var rgbCache = null;
  function rgbAt(pw, ph) {
    if (!ED.img) return null;
    if (rgbCache && rgbCache.w === pw && rgbCache.h === ph) return rgbCache.d;
    try {
      var c = document.createElement('canvas'); c.width = pw; c.height = ph;
      var cg = c.getContext('2d'); cg.drawImage(ED.img, 0, 0, pw, ph);
      rgbCache = { w: pw, h: ph, d: cg.getImageData(0, 0, pw, ph).data };
      return rgbCache.d;
    } catch (e) { return null; }
  }
  var rafPending = false;
  function draw() {
    if (rafPending) return;
    rafPending = true;
    window.requestAnimationFrame(function () { rafPending = false; paint(); });
  }
  function paint() {
    VIEW = layout();
    var dpr = window.devicePixelRatio || 1;
    var bw = Math.round(VIEW.w * dpr), bh = Math.round(VIEW.h * dpr);
    if (cv.width !== bw || cv.height !== bh) { cv.width = bw; cv.height = bh; }
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.fillStyle = '#1b1d22'; g.fillRect(0, 0, VIEW.w, VIEW.h);
    if (!ED.doc) return;
    $('ehint').style.display = ED.img ? 'none' : 'block';
    if (ED.showOrig && ED.img) {                                   // F4: la foto original, sin nada
      g.drawImage(ED.img, VIEW.ox, VIEW.oy, VIEW.vw, VIEW.vh);
      if (ED.clip) drawClipping();
      if (ED.crop) drawCrop();
      badge('ORIGINAL (F4)');
      return;
    }
    var masked = ED.img && ED.preview ? maskedCanvas() : null;
    if (ED.img) g.drawImage(masked || ED.img, VIEW.ox, VIEW.oy, VIEW.vw, VIEW.vh);
    else { g.fillStyle = '#3a3d44'; g.fillRect(VIEW.ox, VIEW.oy, VIEW.vw, VIEW.vh); }
    if (ED.preview) {
      if (ED.dim > 0) { g.fillStyle = 'rgba(0,0,0,' + ED.dim / 100 + ')'; g.fillRect(VIEW.ox, VIEW.oy, VIEW.vw, VIEW.vh); }
      var q = drag ? 3 : 1.5;
      for (var i = ED.lights.length - 1; i >= 0; i--) {
        var L = ED.lights[i];
        if (!L.p.visible) continue;
        var layer = editable(L.p) ? lightLayer(L, q) : isSch(L.p) && ED.Np ? schemeLayer(L) : null;
        if (!layer) continue;
        g.globalCompositeOperation = COMP[L.p.blend] || 'screen';
        g.drawImage(layer, VIEW.ox, VIEW.oy, VIEW.vw, VIEW.vh);
        g.globalCompositeOperation = 'source-over';
      }
    }
    if (ED.split && ED.img) drawSplit();
    if (ED.clip) drawClipping();
    if (ED.crop) { drawCrop(); drawHisto(); }
    else if (ED.mode === 'masks') {
      var X = curMask();
      if (X && ED.moverlay && ED.img && !ED.split) g.drawImage(maskOverlayCanvas(X), VIEW.ox, VIEW.oy, VIEW.vw, VIEW.vh);
      if (ED.overlay) drawMaskGuides();
      drawHisto();
    } else if (ED.overlay) drawOverlay();
    if (ED.mode === 'scheme' && !ED.crop) drawPlan();
    var tags = [];
    if (ED.clip) tags.push('RECORTE: luces rojo · sombras azul (J)');
    if (ED.mtool === 'wb') tags.push('BALANCE DE BLANCOS: clic en algo gris o blanco (Esc = salir)');
    if (ED.zoomBadge && Date.now() - ED.zoomBadge < 1200) tags.push('ZOOM ' + zoomLabel());
    if (tags.length) badge(tags.join('   ·   '));
  }
  function badge(t) {
    g.save(); g.font = '600 11px sans-serif';
    var w = g.measureText(t).width + 18;
    g.fillStyle = 'rgba(10,11,13,.78)'; g.fillRect(VIEW.w / 2 - w / 2, 8, w, 22);
    g.fillStyle = '#f5a524'; g.textAlign = 'center'; g.fillText(t, VIEW.w / 2, 23); g.restore();
  }
  // «\»: antes | después con divisor (izquierda = original)
  function drawSplit() {
    var x = VIEW.ox + VIEW.vw * (ED.splitX == null ? 0.5 : ED.splitX);
    g.save(); g.beginPath(); g.rect(VIEW.ox, VIEW.oy, x - VIEW.ox, VIEW.vh); g.clip();
    g.drawImage(ED.img, VIEW.ox, VIEW.oy, VIEW.vw, VIEW.vh); g.restore();
    g.save(); g.strokeStyle = '#fff'; g.lineWidth = 1.5; g.shadowColor = 'rgba(0,0,0,.7)'; g.shadowBlur = 3;
    g.beginPath(); g.moveTo(x, Math.max(0, VIEW.oy)); g.lineTo(x, Math.min(VIEW.h, VIEW.oy + VIEW.vh)); g.stroke();
    g.font = '600 11px sans-serif'; g.fillStyle = '#fff'; g.textAlign = 'right'; g.fillText('ANTES', x - 8, Math.max(VIEW.oy, 0) + 46);
    g.textAlign = 'left'; g.fillText('DESPUÉS', x + 8, Math.max(VIEW.oy, 0) + 46); g.restore();
  }
  // «J»: píxeles quemados (algún canal en 255) en rojo y negros empastados (todos ≤ 2) en azul, sobre lo que se ve
  function drawClipping() {
    var dpr = window.devicePixelRatio || 1;
    var x0 = Math.max(0, Math.floor(VIEW.ox * dpr)), y0 = Math.max(0, Math.floor(VIEW.oy * dpr));
    var x1 = Math.min(cv.width, Math.ceil((VIEW.ox + VIEW.vw) * dpr)), y1 = Math.min(cv.height, Math.ceil((VIEW.oy + VIEW.vh) * dpr));
    if (x1 - x0 < 2 || y1 - y0 < 2) return;
    var id = g.getImageData(x0, y0, x1 - x0, y1 - y0), d = id.data, hi = 0, lo = 0;
    for (var i = 0; i < d.length; i += 4) {
      if (d[i] >= 254 || d[i + 1] >= 254 || d[i + 2] >= 254) { d[i] = 255; d[i + 1] = 30; d[i + 2] = 30; hi++; }
      else if (d[i] <= 2 && d[i + 1] <= 2 && d[i + 2] <= 2) { d[i] = 40; d[i + 1] = 90; d[i + 2] = 255; lo++; }
    }
    g.putImageData(id, x0, y0);
    ED.clipStat = { hi: hi / (d.length / 4), lo: lo / (d.length / 4) };
  }
  function handles(L) {
    var k = geom(L.p), c = toView(k.cx, k.cy), a = k.a * Math.PI / 180, ru = k.ru * VIEW.s, rv = k.rv * VIEW.s;
    function at(u, v) { return { x: c.x + u * Math.cos(a) - v * Math.sin(a), y: c.y + u * Math.sin(a) + v * Math.cos(a) }; }
    return { c: c, a: a, ru: ru, rv: rv, u1: at(ru, 0), u2: at(-ru, 0), v1: at(0, rv), v2: at(0, -rv), rot: at(0, -rv - 26), rotBase: at(0, -rv) };
  }
  function drawOverlay() {
    ED.lights.forEach(function (L) {
      if (!editable(L.p)) return;
      var h = handles(L), on = L.uid === ED.sel;
      if (on) {
        g.save(); g.translate(h.c.x, h.c.y); g.rotate(h.a);
        g.lineWidth = 3; g.strokeStyle = 'rgba(0,0,0,.55)';
        g.beginPath(); g.ellipse(0, 0, Math.max(2, h.ru), Math.max(2, h.rv), 0, 0, Math.PI * 2); g.stroke();
        g.lineWidth = 1.4; g.strokeStyle = '#fff';
        g.beginPath(); g.ellipse(0, 0, Math.max(2, h.ru), Math.max(2, h.rv), 0, 0, Math.PI * 2); g.stroke();
        g.restore();
        g.strokeStyle = '#fff'; g.lineWidth = 1.2;
        g.beginPath(); g.moveTo(h.rotBase.x, h.rotBase.y); g.lineTo(h.rot.x, h.rot.y); g.stroke();
        [h.u1, h.u2, h.v1, h.v2].forEach(function (pt) {
          g.fillStyle = '#fff'; g.strokeStyle = '#000'; g.lineWidth = 1;
          g.fillRect(pt.x - 4.5, pt.y - 4.5, 9, 9); g.strokeRect(pt.x - 4.5, pt.y - 4.5, 9, 9);
        });
        g.fillStyle = '#fff'; g.strokeStyle = '#000';
        g.beginPath(); g.arc(h.rot.x, h.rot.y, 5.5, 0, Math.PI * 2); g.fill(); g.stroke();
      }
      g.lineWidth = 2; g.strokeStyle = on ? '#fff' : 'rgba(255,255,255,.85)';
      g.fillStyle = on ? hexOf(L.p) : 'rgba(0,0,0,.45)';
      g.beginPath(); g.arc(h.c.x, h.c.y, on ? 8 : 6, 0, Math.PI * 2); g.fill(); g.stroke();
      if (on) {
        g.font = '11px sans-serif'; g.fillStyle = '#fff'; g.shadowColor = '#000'; g.shadowBlur = 3;
        g.fillText(L.p.name, h.c.x + 12, h.c.y - 10); g.shadowBlur = 0;
      }
    });
  }

  // ------------------------------------------------------------------ ratón
  var drag = null;
  function near(a, b, r) { return Math.hypot(a.x - b.vx, a.y - b.vy) <= r; }
  function hit(m) {
    var S = cur();
    if (S && editable(S.p)) {
      var h = handles(S);
      if (near(h.rot, m, 9)) return { mode: 'rotate', L: S };
      if (near(h.u1, m, 8) || near(h.u2, m, 8)) return { mode: 'axisU', L: S };
      if (near(h.v1, m, 8) || near(h.v2, m, 8)) return { mode: 'axisV', L: S };
      if (near(h.c, m, 11)) return { mode: 'move', L: S };
    }
    for (var i = 0; i < ED.lights.length; i++) {
      var L = ED.lights[i];
      if (!editable(L.p)) continue;
      if (near(handles(L).c, m, 10)) return { mode: 'move', L: L };
    }
    if (S && editable(S.p)) {                       // dentro de la elipse seleccionada: mover
      var k = handles(S), dx = m.vx - k.c.x, dy = m.vy - k.c.y;
      var lu = dx * Math.cos(-k.a) - dy * Math.sin(-k.a), lv = dx * Math.sin(-k.a) + dy * Math.cos(-k.a);
      if (Math.pow(lu / Math.max(4, k.ru), 2) + Math.pow(lv / Math.max(4, k.rv), 2) < 0.8) return { mode: 'move', L: S };
    }
    return { mode: 'create' };
  }
  function lastColor() { var S = cur(); return S ? E.clone(S.p.color) : null; }
  // Estos van primero: Espacio/botón central = mover la vista; recorte; antes|después (arrastrar el divisor).
  var pan = null, cdrag = null, sdrag = false;
  cv.addEventListener('pointerdown', function (e) {
    if (!ED.doc || !VIEW) return;
    var r = cv.getBoundingClientRect(), vx = e.clientX - r.left, vy = e.clientY - r.top;
    if (ED.space || e.button === 1) {
      if (ED.space) ED.space.moved = true;
      pan = { vx: vx, vy: vy, c: { x: (VIEW.w / 2 - VIEW.ox) / VIEW.s, y: (VIEW.h / 2 - VIEW.oy) / VIEW.s } };
      cv.setPointerCapture(e.pointerId); cv.style.cursor = 'grabbing'; e.preventDefault(); e.stopImmediatePropagation(); return;
    }
    if (e.button !== 0) return;
    if (ED.crop) { cropDown(e, vx, vy); cv.setPointerCapture(e.pointerId); e.stopImmediatePropagation(); return; }
    if (ED.split && Math.abs(vx - (VIEW.ox + VIEW.vw * (ED.splitX == null ? 0.5 : ED.splitX))) < 8) { sdrag = true; cv.setPointerCapture(e.pointerId); e.stopImmediatePropagation(); return; }
    if (ED.mtool === 'wb') { pickWB(e); e.stopImmediatePropagation(); return; }
  });
  cv.addEventListener('pointermove', function (e) {
    if (!VIEW) return;
    var r = cv.getBoundingClientRect(), vx = e.clientX - r.left, vy = e.clientY - r.top;
    ED.vmouse = { x: vx, y: vy };
    if (pan) {
      if (ED.zoom > 1.0001) { ED.center = { x: pan.c.x - (vx - pan.vx) / VIEW.s, y: pan.c.y - (vy - pan.vy) / VIEW.s }; draw(); }
      e.stopImmediatePropagation(); return;
    }
    if (sdrag) { ED.splitX = E.clamp((vx - VIEW.ox) / VIEW.vw, 0.02, 0.98); draw(); e.stopImmediatePropagation(); return; }
    if (ED.crop) { cropMove(e, vx, vy); e.stopImmediatePropagation(); return; }
    if (ED.space) { cv.style.cursor = 'grab'; e.stopImmediatePropagation(); return; }
    if (ED.mtool === 'wb') { cv.style.cursor = 'crosshair'; e.stopImmediatePropagation(); return; }
  });
  function interceptUp(e) {
    if (pan) { pan = null; cv.style.cursor = ED.space ? 'grab' : 'crosshair'; e.stopImmediatePropagation(); return; }
    if (sdrag) { sdrag = false; e.stopImmediatePropagation(); return; }
    if (cdrag) { cdrag = null; renderSide(); draw(); e.stopImmediatePropagation(); return; }
    if (ED.crop) e.stopImmediatePropagation();
  }
  cv.addEventListener('pointerup', interceptUp);
  cv.addEventListener('pointercancel', interceptUp);
  cv.addEventListener('pointerdown', function (e) {
    if (!ED.doc || busy || e.button !== 0) return;
    if (ED.mode === 'masks') { maskDown(e); return; }
    var m = toDoc(e), H = hit(m), pre = snapshot();
    if (H.mode === 'create' && ED.mode === 'scheme') { status('En «Esquema de estudio» las luces se colocan en la vista cenital (a la derecha). Para dibujar luces sobre la foto, cambia a «Luces libres».', ''); return; }
    if (H.mode === 'create') {
      pushUndo();
      var over = { x: m.x / ED.doc.w, y: m.y / ED.doc.h };
      var col = lastColor(); if (col) over.color = col;
      var p = E.newLight(ED.tool, over);
      p.name = uniqueName(p.name);
      var L = { uid: ED.nextUid++, id: null, p: p };
      ED.lights.unshift(L); ED.sel = L.uid;
      drag = { mode: 'create', L: L, x0: m.x, y0: m.y, vx0: m.vx, vy0: m.vy, moved: false };
    } else {
      ED.sel = H.L.uid;
      var k = geom(H.L.p);
      drag = { mode: H.mode, L: H.L, g0: k, ox: k.cx - m.x, oy: k.cy - m.y, moved: false, pre: pre };
    }
    cv.setPointerCapture(e.pointerId);
    renderSide(); draw();
  });
  cv.addEventListener('pointermove', function (e) {
    if (!ED.doc) return;
    if (ED.mode === 'masks') { maskMove(e); return; }
    var m = toDoc(e);
    if (!drag) { cv.style.cursor = hoverCursor(hit(m).mode); return; }
    var p = drag.L.p, k = drag.g0;
    if (drag.pre) { ED.undo.push(drag.pre); ED.redo = []; ED.dirty = true; drag.pre = null; }   // primer cambio real
    if (drag.mode === 'create') {
      if (!drag.moved && Math.hypot(m.vx - drag.vx0, m.vy - drag.vy0) < 4) return;
      drag.moved = true;
      var ru = Math.abs(m.x - drag.x0), rv = Math.abs(m.y - drag.y0);
      if (e.shiftKey) ru = rv = Math.max(ru, rv);
      setGeom(p, drag.x0, drag.y0, ru, rv, 0);
    } else if (drag.mode === 'move') {
      drag.moved = true;
      p.x = (m.x + drag.ox) / ED.doc.w; p.y = (m.y + drag.oy) / ED.doc.h;
    } else {
      drag.moved = true;
      var a = k.a * Math.PI / 180, dx = m.x - k.cx, dy = m.y - k.cy;
      var lu = Math.abs(dx * Math.cos(-a) - dy * Math.sin(-a)), lv = Math.abs(dx * Math.sin(-a) + dy * Math.cos(-a));
      if (drag.mode === 'axisU') setGeom(p, k.cx, k.cy, lu, e.shiftKey ? lu : k.rv, k.a);
      else if (drag.mode === 'axisV') setGeom(p, k.cx, k.cy, e.shiftKey ? lv : k.ru, lv, k.a);
      else if (drag.mode === 'rotate') {
        var ang = Math.atan2(dy, dx) * 180 / Math.PI + 90;
        if (e.shiftKey) ang = Math.round(ang / 15) * 15;
        setGeom(p, k.cx, k.cy, k.ru, k.rv, ang);
      }
    }
    draw(); syncSide();
  });
  function endDrag() {
    if (ED.mode === 'masks') { maskUp(); return; }
    if (!drag) return;
    var d = drag; drag = null;
    renderSide(); draw();
    if (d.mode === 'create' && !d.moved) {
      // clic sin arrastrar: tamaño moderado (como un pincel), que luego se estira con los cuadritos
      var k = geom(d.L.p), want = 0.13 * Math.min(ED.doc.w, ED.doc.h), f = want / Math.max(k.ru, k.rv);
      if (f < 1) setGeom(d.L.p, k.cx, k.cy, k.ru * f, k.rv * f, k.a);
      draw(); syncSide();
    }
    if (d.mode === 'create') status((d.moved ? 'Luz dibujada: ' : 'Luz colocada: ') + d.L.p.name + '. Estira los cuadritos para hacerla más larga o más corta; el punto de arriba la gira.', 'ok');
  }
  cv.addEventListener('pointerup', endDrag);
  cv.addEventListener('pointercancel', endDrag);
  function hoverCursor(mode) {
    return { rotate: 'grab', axisU: 'ew-resize', axisV: 'ns-resize', move: 'move', create: 'crosshair' }[mode] || 'crosshair';
  }
  var wheelT = 0;
  cv.addEventListener('pointerleave', function () { if (ED.mode === 'masks' && !mdrag) { ED.mouse = null; draw(); } });
  cv.addEventListener('wheel', function (e) {
    if (e.ctrlKey || e.metaKey || ED.space) {                       // Ctrl + rueda: acercar / alejar donde está el ratón
      e.preventDefault();
      var r = cv.getBoundingClientRect();
      zoomTo((ED.zoom || 1) * Math.pow(1.0018, -e.deltaY), e.clientX - r.left, e.clientY - r.top);
      return;
    }
    if (e.shiftKey) {                                                // Shift + rueda: subir / bajar la foto con zoom
      e.preventDefault();
      if (!ED.doc || (ED.zoom || 1) <= 1.0001) return;               // sin zoom la foto ya se ve entera
      var dy = e.deltaY || e.deltaX;                                  // Windows manda Shift+rueda como horizontal
      if (e.deltaMode === 1) dy *= 40; else if (e.deltaMode === 2) dy *= VIEW.h;
      var c0 = ED.center || { x: ED.doc.w / 2, y: ED.doc.h / 2 };
      ED.center = { x: c0.x, y: c0.y + dy / VIEW.s };
      draw(); return;
    }
    if (ED.crop) return;
    if (ED.mode === 'masks') {
      if (!brushOn()) return;
      e.preventDefault();
      ED.brush.size = E.clamp(ED.brush.size * Math.pow(1.1, -e.deltaY / 100), 0.005, 0.25);
      syncSide(); draw(); return;
    }
    var S = cur(); if (!S || !editable(S.p) || busy) return;
    e.preventDefault();
    if (Date.now() - wheelT > 600) pushUndo();
    wheelT = Date.now();
    var k = geom(S.p), f = Math.pow(1.1, -e.deltaY / 100);
    setGeom(S.p, k.cx, k.cy, k.ru * f, k.rv * f, k.a);
    draw(); syncSide();
  }, { passive: false });
  window.addEventListener('resize', draw);
  // ------------------------------------------------------------------ atajos de teclado (como Lightroom)
  function isKey(e, chars, codes) { return chars.indexOf(e.key) >= 0 || (codes || []).indexOf(e.code) >= 0; }
  window.addEventListener('keydown', function (e) {
    if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT' || e.target.tagName === 'TEXTAREA')) return;
    var k = (e.key || '').toLowerCase(), ctrl = e.ctrlKey || e.metaKey;
    if (KEYS.open) { if (k === 'escape' || k === '?') { e.preventDefault(); toggleKeys(); } return; }
    if (k === ' ' || e.code === 'Space') { e.preventDefault(); if (!ED.space) { ED.space = { moved: false }; cv.style.cursor = 'grab'; } return; }
    // --- ventana y paneles
    if (k === 'tab') { e.preventDefault(); togglePanels(e.shiftKey ? 'all' : 'side'); return; }
    if (k === 'f' && !ctrl && !e.altKey) { e.preventDefault(); winSize(WIN.state === 'full' ? WIN.prev || 'normal' : 'full'); return; }
    if (k === '?' || (k === '/' && e.shiftKey)) { e.preventDefault(); toggleKeys(); return; }
    // --- deshacer / zoom / girar
    if (ctrl && k === 'z') { e.preventDefault(); if (e.shiftKey) redo(); else undo(); return; }
    if (ctrl && (k === '+' || k === '=' || e.code === 'NumpadAdd')) { e.preventDefault(); zoomTo((ED.zoom || 1) * 1.5); return; }
    if (ctrl && (k === '-' || e.code === 'NumpadSubtract')) { e.preventDefault(); zoomTo((ED.zoom || 1) / 1.5); return; }
    if (ctrl && k === '0') { e.preventDefault(); zoomTo(1); return; }
    if (ctrl && isKey(e, ['['], ['BracketLeft'])) { e.preventDefault(); geomOp({ op: 'rotate', dir: 'ccw' }); return; }
    if (ctrl && isKey(e, [']'], ['BracketRight'])) { e.preventDefault(); geomOp({ op: 'rotate', dir: 'cw' }); return; }
    if (ctrl) return;
    // --- recorte activo
    if (ED.crop) {
      if (k === 'enter') { e.preventDefault(); applyCrop(); }
      else if (k === 'escape' || k === 'c') { e.preventDefault(); endCrop(); }
      else if (k === 'x') { e.preventDefault(); flipCrop(); }
      return;
    }
    // --- vistas
    if (isKey(e, ['\\', 'º'], ['Backslash', 'IntlBackslash'])) { e.preventDefault(); ED.split = !ED.split; ED.showOrig = false; status(ED.split ? 'Antes | después: arrastra la línea para comparar. «\\» lo quita.' : 'Vista normal.', 'ok'); draw(); return; }
    if (k === 'f4') { e.preventDefault(); ED.showOrig = !ED.showOrig; ED.split = false; draw(); return; }
    if (k === 'j') { ED.clip = !ED.clip; draw(); if (ED.clip) setTimeout(function () { if (ED.clipStat) status('Recorte: ' + (ED.clipStat.hi * 100).toFixed(1) + ' % quemado (rojo) · ' + (ED.clipStat.lo * 100).toFixed(1) + ' % negro puro (azul).', 'ok'); }, 60); return; }
    // --- revelado
    if (k === 'e' && e.shiftKey) { e.preventDefault(); apply(); return; }
    if (k === 'a' && e.shiftKey) { e.preventDefault(); autoToneKey(); return; }
    if (k === 'e') { devPanel('Luz'); return; }
    if (k === 'd') { devPanel('Detalle'); return; }
    if (k === 'w') { startWB(); return; }
    if (k === 'v') { toggleBW(); return; }
    if (k === 'c') { startCrop(); return; }
    // --- los de siempre
    if (k === 'delete' || k === 'backspace') { e.preventDefault(); if (ED.mode === 'masks') removeMask(); else removeSel(); }
    else if (k === 'o' && ED.mode === 'masks') { ED.moverlay = !ED.moverlay; renderSide(); draw(); }
    else if (k === 'b' && ED.mode === 'masks' && curMask()) { ED.mtool = ED.mtool === 'add' ? null : 'add'; renderSide(); draw(); }
    else if (k === 'h') { ED.overlay = !ED.overlay; $('optOverlay').checked = ED.overlay; draw(); }
    else if (k === 'p') { ED.preview = !ED.preview; $('optPreview').checked = ED.preview; draw(); }
    else if (k === 'escape') { if (ED.mtool === 'wb') { ED.mtool = null; draw(); status('Balance de blancos cancelado.', ''); } else if (ED.split || ED.showOrig) { ED.split = ED.showOrig = false; draw(); } else cancel(); }
    else if (k === 'enter') apply();
  });
  window.addEventListener('keyup', function (e) {
    if (!(e.key === ' ' || e.code === 'Space') || !ED.space) return;
    var sp = ED.space; ED.space = null; cv.style.cursor = 'crosshair';
    if (!sp.moved && VIEW) {                                // tocar Espacio: alternar encajar ↔ 100 % donde está el ratón
      var m = ED.vmouse || { x: VIEW.w / 2, y: VIEW.h / 2 };
      zoomTo((ED.zoom || 1) > 1.0001 ? 1 : 1 / VIEW.fit, m.x, m.y);
    }
  });

  // ---- paneles y ventana (Tab, Mayús+Tab, F, tamaños)
  function togglePanels(which) {
    var b = document.body;
    if (which === 'all') { var on = !b.classList.contains('nopanels'); b.classList.toggle('nopanels', on); b.classList.toggle('noside', on); }
    else { b.classList.remove('nopanels'); b.classList.toggle('noside'); }
    draw();
  }
  var WIN = { state: 'normal', prev: null, sizes: { mini: [560, 46], small: [760, 500], normal: [1280, 820] } };
  function winSize(st) {
    var sz = st === 'full' ? [screen.availWidth || 1920, screen.availHeight || 1080] : WIN.sizes[st];
    if (st !== WIN.state) WIN.prev = WIN.state;
    WIN.state = st;
    var b = document.body;
    b.classList.toggle('winmini', st === 'mini'); b.classList.toggle('winsmall', st === 'small');
    try { window.__adobe_cep__.resizeContent(sz[0], sz[1]); } catch (e) { status('Esta versión de Photoshop no deja cambiar el tamaño desde el plugin: arrastra el borde de la ventana.', ''); }
    ['winMini', 'winSmall', 'winNormal', 'winFull'].forEach(function (id) { var x = $(id); if (x) x.classList.toggle('on', id === { mini: 'winMini', small: 'winSmall', normal: 'winNormal', full: 'winFull' }[st]); });
    setTimeout(draw, 50);
  }
  // ---- ayuda de atajos (?)
  var KEYS = { open: false };
  function toggleKeys() { KEYS.open = !KEYS.open; $('ekeys').style.display = KEYS.open ? 'flex' : 'none'; }

  // ---- revelado: E, D, W, Mayús+A, V
  // La máscara «Foto completa» de abajo del todo hace de panel Editar de Lightroom (ajuste general).
  function globalMask() {
    var X = null;
    for (var i = ED.masks.length - 1; i >= 0; i--) { var m = ED.masks[i].m; if (m.type === 'global' && !m.parts.length && !m.invert) { X = ED.masks[i]; break; } }
    if (!X) {
      pushUndo();
      var nm = LM.newMask('global'); nm.name = maskName('AJUSTE GENERAL');
      X = { uid: ED.nextUid++, id: null, m: nm };
      ED.masks.push(X);                                   // abajo del todo: se aplica primero
    }
    ED.msel = X.uid; ED.mpart = -1; ED.mtool = null;
    if (ED.mode !== 'masks') setMode('masks');
    return X;
  }
  function devPanel(section) {
    globalMask(); renderSide(); draw();
    var hs = $('eside').querySelectorAll('h3');
    for (var i = 0; i < hs.length; i++) if (hs[i].textContent.toLowerCase() === section.toLowerCase()) { hs[i].scrollIntoView({ block: 'start' }); break; }
    status(section === 'Detalle' ? 'Detalle: Nitidez y Reducción de ruido de toda la foto. Se ven mejor con zoom (Espacio).' : 'Editar: ajustes de toda la foto (máscara «Foto completa»).', 'ok');
  }
  function startWB() {
    if (!ED.img) return;
    globalMask(); ED.mtool = 'wb'; renderSide(); draw();
    status('Balance de blancos: haz clic en algo que deba ser gris o blanco (Esc = salir).', 'ok');
  }
  function pickWB(e) {
    var X = curMask(); if (!X) return;
    var m = toDoc(e), sz = mpSize(), src = mpSrc(sz.w, sz.h);
    if (!src || m.x < 0 || m.y < 0 || m.x >= ED.doc.w || m.y >= ED.doc.h) return;
    var cx = Math.floor(m.x / ED.doc.w * MP.sw), cy = Math.floor(m.y / ED.doc.h * MP.sh), r = 0, gg = 0, b = 0, n = 0;
    for (var y = cy - 2; y <= cy + 2; y++) for (var x = cx - 2; x <= cx + 2; x++) {
      if (x < 0 || y < 0 || x >= MP.sw || y >= MP.sh) continue;
      var j = (y * MP.sw + x) * 4; r += src[j]; gg += src[j + 1]; b += src[j + 2]; n++;
    }
    r = Math.round(r / n); gg = Math.round(gg / n); b = Math.round(b / n);
    if (Math.max(r, gg, b) > 250 || Math.max(r, gg, b) < 8) { status('Ese punto está quemado o negro: elige un gris con detalle.', 'err'); return; }
    pushUndo();
    var wb = LM.whiteBalance(LM.effAdj(X.m), r, gg, b), k = (X.m.amount || 100) / 100;
    X.m.adj.temp = Math.round(wb.temp / Math.max(0.01, k)); X.m.adj.tint = Math.round(wb.tint / Math.max(0.01, k));
    X.m.adj.temp = E.clamp(X.m.adj.temp, -100, 100); X.m.adj.tint = E.clamp(X.m.adj.tint, -100, 100);
    ED.mtool = null; renderSide(); draw();
    status('Balance de blancos: temperatura ' + X.m.adj.temp + ', matiz ' + X.m.adj.tint + (wb.err > 6 ? ' (la dominante era muy fuerte: quedó lo más neutro posible).' : '.'), 'ok');
  }
  function autoToneKey() {
    if (!ED.img) return;
    var X = globalMask(), sz = mpSize(), src = mpSrc(sz.w, sz.h);
    if (!src) return;
    var a = LM.autoTone(src, sz.w * sz.h);
    ['exposure', 'contrast', 'highlights', 'shadows', 'whites', 'blacks'].forEach(function (k) { X.m.adj[k] = a[k]; });
    X.m.amount = 100;
    renderSide(); draw();
    status('Tono automático: exposición ' + (a.exposure > 0 ? '+' : '') + a.exposure.toFixed(2) + ', contraste ' + a.contrast + ', blancos ' + a.whites + ', negros ' + a.blacks + '.', 'ok');
  }
  function toggleBW() {
    var X = globalMask(), a = X.m.adj;
    pushUndo();
    if (X.m.bw) { a.saturation = X.m.bw.saturation; a.vibrance = X.m.bw.vibrance; delete X.m.bw; status('Color.', 'ok'); }
    else { X.m.bw = { saturation: a.saturation, vibrance: a.vibrance }; a.saturation = -100; a.vibrance = 0; status('Blanco y negro (V otra vez = color). Ajusta el tono con la Curva de puntos o con R/G/B.', 'ok'); }
    renderSide(); draw();
  }

  // ---- recortar (C) y girar (Ctrl+[ / Ctrl+]): se aplican al documento de Photoshop (un paso de historial)
  var ASPECTS = [['orig', 'Original'], ['free', 'Libre'], [1, '1:1'], [4 / 5, '4:5'], [2 / 3, '2:3'], [16 / 9, '16:9'], [9 / 16, '9:16']];
  function cropRatio() {
    var a = ED.crop.aspect;
    if (a === 'free') return null;
    if (a === 'orig') return ED.doc.w / ED.doc.h;
    return a;
  }
  function startCrop() {
    if (!ED.doc || !ED.img) return;
    ED.crop = { x: 0, y: 0, w: 1, h: 1, aspect: 'orig' }; ED.mtool = null; ED.split = ED.showOrig = false;
    renderSide(); draw();
    status('Recortar: arrastra los bordes o las esquinas, o dibuja un rectángulo. X = vertical/horizontal · Enter = aplicar · Esc = salir.', 'ok');
  }
  function endCrop() { ED.crop = null; cdrag = null; renderSide(); draw(); }
  function setAspect(a) {
    var C = ED.crop; C.aspect = a;
    var R = cropRatio(); if (!R) { draw(); renderSide(); return; }
    var W = ED.doc.w, H = ED.doc.h, cx = (C.x + C.w / 2) * W, cy = (C.y + C.h / 2) * H, w = C.w * W, h = C.h * H;
    if (w / h > R) w = h * R; else h = w / R;
    fitCrop(cx - w / 2, cy - h / 2, w, h); renderSide(); draw();
  }
  function flipCrop() {
    var C = ED.crop, W = ED.doc.w, H = ED.doc.h, cx = (C.x + C.w / 2) * W, cy = (C.y + C.h / 2) * H, w = C.h * H, h = C.w * W;
    if (C.aspect === 'orig') C.aspect = H / W;
    else if (typeof C.aspect === 'number') C.aspect = 1 / C.aspect;
    var k = Math.min(1, W / w, H / h); fitCrop(cx - w * k / 2, cy - h * k / 2, w * k, h * k); renderSide(); draw();
  }
  function fitCrop(x, y, w, h) {                           // en píxeles del documento; lo mantiene dentro de la foto
    var W = ED.doc.w, H = ED.doc.h;
    var k = Math.min(1, W / w, H / h); w *= k; h *= k;
    x = E.clamp(x, 0, W - w); y = E.clamp(y, 0, H - h);
    ED.crop.x = x / W; ED.crop.y = y / H; ED.crop.w = w / W; ED.crop.h = h / H;
  }
  function cropRectV() { var C = ED.crop, a = toView(C.x * ED.doc.w, C.y * ED.doc.h), b = toView((C.x + C.w) * ED.doc.w, (C.y + C.h) * ED.doc.h); return { x0: a.x, y0: a.y, x1: b.x, y1: b.y }; }
  function drawCrop() {
    var R = cropRectV();
    g.save(); g.fillStyle = 'rgba(0,0,0,.6)';
    g.beginPath(); g.rect(0, 0, VIEW.w, VIEW.h); g.rect(R.x0, R.y0, R.x1 - R.x0, R.y1 - R.y0); g.fill('evenodd');
    g.strokeStyle = '#fff'; g.lineWidth = 1.5; g.strokeRect(R.x0, R.y0, R.x1 - R.x0, R.y1 - R.y0);
    g.strokeStyle = 'rgba(255,255,255,.45)'; g.lineWidth = 1;
    for (var i = 1; i < 3; i++) {
      var x = R.x0 + (R.x1 - R.x0) * i / 3, y = R.y0 + (R.y1 - R.y0) * i / 3;
      g.beginPath(); g.moveTo(x, R.y0); g.lineTo(x, R.y1); g.moveTo(R.x0, y); g.lineTo(R.x1, y); g.stroke();
    }
    g.fillStyle = '#fff';
    cropHandles(R).forEach(function (h) { g.fillRect(h.x - 5, h.y - 5, 10, 10); });
    var px = Math.round(ED.crop.w * ED.doc.w) + ' × ' + Math.round(ED.crop.h * ED.doc.h) + ' px';
    g.font = '600 11px sans-serif'; g.fillStyle = '#fff'; g.fillText(px, R.x0 + 6, R.y1 - 8);
    g.restore();
  }
  function cropHandles(R) {
    var mx = (R.x0 + R.x1) / 2, my = (R.y0 + R.y1) / 2;
    return [{ k: 'nw', x: R.x0, y: R.y0 }, { k: 'ne', x: R.x1, y: R.y0 }, { k: 'sw', x: R.x0, y: R.y1 }, { k: 'se', x: R.x1, y: R.y1 },
      { k: 'n', x: mx, y: R.y0 }, { k: 's', x: mx, y: R.y1 }, { k: 'w', x: R.x0, y: my }, { k: 'e', x: R.x1, y: my }];
  }
  function cropDown(e, vx, vy) {
    var R = cropRectV(), hit = null;
    cropHandles(R).forEach(function (h) { if (!hit && Math.abs(h.x - vx) < 10 && Math.abs(h.y - vy) < 10) hit = h.k; });
    var C = ED.crop, W = ED.doc.w, H = ED.doc.h, m = toDoc(e);
    cdrag = { k: hit || (vx > R.x0 && vx < R.x1 && vy > R.y0 && vy < R.y1 ? 'move' : 'new'), x: C.x * W, y: C.y * H, w: C.w * W, h: C.h * H, mx: m.x, my: m.y };
  }
  function cropMove(e, vx, vy) {
    var R0 = cropRectV(), over = null;
    if (!cdrag) {
      cropHandles(R0).forEach(function (h) { if (!over && Math.abs(h.x - vx) < 10 && Math.abs(h.y - vy) < 10) over = h.k; });
      cv.style.cursor = over ? ({ n: 'ns-resize', s: 'ns-resize', e: 'ew-resize', w: 'ew-resize', nw: 'nwse-resize', se: 'nwse-resize', ne: 'nesw-resize', sw: 'nesw-resize' })[over]
        : (vx > R0.x0 && vx < R0.x1 && vy > R0.y0 && vy < R0.y1 ? 'move' : 'crosshair');
      return;
    }
    var d = cdrag, m = toDoc(e), W = ED.doc.w, H = ED.doc.h, R = cropRatio();
    var X = E.clamp(m.x, 0, W), Y = E.clamp(m.y, 0, H);
    if (d.k === 'move') { fitCrop(d.x + m.x - d.mx, d.y + m.y - d.my, d.w, d.h); draw(); return; }
    var x0 = d.x, y0 = d.y, x1 = d.x + d.w, y1 = d.y + d.h;
    if (d.k === 'new') { x0 = Math.min(d.mx, X); x1 = Math.max(d.mx, X); y0 = Math.min(d.my, Y); y1 = Math.max(d.my, Y); }
    if (/w/.test(d.k)) x0 = Math.min(X, x1 - 8); if (/e/.test(d.k)) x1 = Math.max(X, x0 + 8);
    if (/n/.test(d.k)) y0 = Math.min(Y, y1 - 8); if (/s/.test(d.k)) y1 = Math.max(Y, y0 + 8);
    var w = Math.max(8, x1 - x0), h = Math.max(8, y1 - y0);
    if (R) {
      if (d.k === 'n' || d.k === 's') { w = h * R; x0 = (d.x + d.w / 2) - w / 2; }
      else if (d.k === 'e' || d.k === 'w') { h = w / R; y0 = (d.y + d.h / 2) - h / 2; }
      else {
        if (w / h > R) h = w / R; else w = h * R;
        if (/w/.test(d.k) || (d.k === 'new' && X < d.mx)) x0 = x1 - w;
        if (/n/.test(d.k) || (d.k === 'new' && Y < d.my)) y0 = y1 - h;
      }
    }
    fitCrop(x0, y0, w, h); draw();
  }
  function applyCrop() {
    var C = ED.crop, W = ED.doc.w, H = ED.doc.h;
    var l = Math.round(C.x * W), t = Math.round(C.y * H), r = Math.round((C.x + C.w) * W), b = Math.round((C.y + C.h) * H);
    if (l <= 0 && t <= 0 && r >= W && b >= H) { endCrop(); status('El recorte es la foto entera: no hay nada que recortar.', ''); return; }
    geomOp({ op: 'crop', l: l, t: t, r: r, b: b, frac: { x: l / W, y: t / H, w: (r - l) / W, h: (b - t) / H } });
  }
  function geomOp(o) {
    if (!ED.doc || busy) return;
    if (HOST && ED.lights.length) { status('Recorta o gira antes de poner luces: las luces no se reubican solas. Las máscaras sí.', 'err'); return; }
    if (ED.dirty && !HOST) { status('Antes de recortar o girar, aplica o exporta tus cambios (Mayús+E): el recorte se hace en el documento de Photoshop.', 'err'); return; }
    if (ED.lights.some(function (L) { return L.id != null; })) { status('Esta foto tiene capas de luz de LUMEN: recórtala o gírala en Photoshop (sus luces no se reubican solas). Las máscaras y el revelado sí.', 'err'); return; }
    var W = ED.doc.w, H = ED.doc.h, mop = o.op === 'rotate' ? { rot: o.dir } : { crop: o.frac };
    var metas = [];
    var dev = ED.masks.filter(function (X) { return X.id == null; }).map(function (X) { return LM.remapMask(LM.clone(X.m), mop, W, H); });
    if (ED.devId != null) metas.push({ id: ED.devId, params: JSON.stringify({ v: 1, masks: dev }) });
    ED.masks.forEach(function (X) { if (X.id != null) metas.push({ id: X.id, params: JSON.stringify(LM.remapMask(LM.clone(X.m), mop, W, H)) }); });
    var done = null;
    run(o.op === 'crop' ? (HOST ? 'Recortando' : 'Recortando en Photoshop') : (HOST ? 'Girando la foto' : 'Girando la foto en Photoshop'), function () {
      return jsx('lumen_geom', [JSON.stringify({ op: o.op, dir: o.dir, l: o.l, t: o.t, r: o.r, b: o.b, metas: metas })]).then(function (res) { done = res; return 'Listo.'; });
    }).then(function () {
      if (!done) return;                                    // Photoshop dio error: el mensaje ya está en la barra
      ED.crop = null; ED.zoom = 1; ED.center = null; ED.N = null; ED.Np = null; ED.subj = 'none'; mpReset(); schCache = {}; cache = {};
      var keep = null;
      if (ED.devId == null) {                               // sin exportar aún: las máscaras se reubican aquí
        keep = ED.masks.filter(function (X) { return X.id == null; });
        keep.forEach(function (X) { LM.remapMask(X.m, mop, W, H); });
      }
      return load().then(function () {
        if (keep && keep.length) { ED.masks = keep.concat(ED.masks); ED.msel = ED.masks[0].uid; ED.dirty = true; renderSide(); draw(); }
        notifyPanel();
        status((o.op === 'crop' ? 'Recortado' : o.dir === 'cw' ? 'Girado a la derecha' : 'Girado a la izquierda') + (HOST ? ': ' + done.w + ' × ' + done.h + ' px.' : ' en Photoshop: ' + done.w + ' × ' + done.h + ' px. Ctrl+Z en Photoshop lo deshace.'), 'ok');
      });
    });
  }

  // ------------------------------------------------------------------ barra lateral
  var iconCache = {};
  function toolIcon(t) {
    if (iconCache[t.id]) return iconCache[t.id];
    var w = 80, h = 26, p = E.newLight(t.id, { x: 0.5, y: 0.5 });
    if (t.fx) p.size = t.shape === 'streak' ? 0.9 : t.shape === 'sparkle' || t.shape === 'star' ? 0.32 : 0.2;
    var m = E.renderEmission(p, w, h, w * 6, h * 6);
    var c = document.createElement('canvas'); c.width = w; c.height = h;
    var cg = c.getContext('2d'), img = cg.createImageData(w, h);
    for (var i = 0; i < w * h; i++) { img.data[i * 4] = img.data[i * 4 + 1] = img.data[i * 4 + 2] = m[i]; img.data[i * 4 + 3] = 255; }
    cg.putImageData(img, 0, 0);
    return (iconCache[t.id] = c.toDataURL());
  }
  var sideSliders = [];
  function slider(label, o) {
    var v = o.get(), out = el('b', { text: (o.fmt || String)(v) });
    var inp = el('input', { type: 'range', min: o.min, max: o.max, step: o.step || 1, value: v, cls: o.cls || null });
    var started = false;
    inp.addEventListener('input', function () {
      if (!started) { if (!o.noUndo) pushUndo(); started = true; }
      var x = Number(inp.value); o.set(x); out.textContent = (o.fmt || String)(x); ED.live = !o.noLive; draw();
    });
    inp.addEventListener('change', function () { started = false; if (ED.live) { ED.live = false; draw(); } });
    var lab = el('span', { text: label });
    // Doble clic en el número: escribir el valor exacto (Enter = aceptar, Esc = cancelar, flechas = ±paso)
    out.title = 'Doble clic para escribir el valor';
    out.addEventListener('dblclick', function (e) {
      e.preventDefault();
      var cur = o.get(), box = el('input', { type: 'text', cls: 'ctlnum', value: String(Math.round(cur * 1000) / 1000) });
      out.style.display = 'none'; out.parentNode.appendChild(box); box.focus(); box.select();
      var done = false;
      function finish(save) {
        if (done) return; done = true;
        var t = box.value.replace(',', '.').replace(/[^0-9.+\-]/g, ''), x = parseFloat(t);
        if (save && isFinite(x)) {
          var st = Number(o.step || 1); x = Math.round(x / st) * st;
          x = Math.min(Number(o.max), Math.max(Number(o.min), x)); x = Number(x.toFixed(4));
          if (x !== o.get()) { if (!o.noUndo) pushUndo(); o.set(x); inp.value = x; draw(); }
        }
        out.textContent = (o.fmt || String)(o.get()); out.style.display = ''; if (box.parentNode) box.parentNode.removeChild(box);
      }
      box.addEventListener('keydown', function (ev) {
        ev.stopPropagation();
        if (ev.key === 'Enter') finish(true); else if (ev.key === 'Escape') finish(false);
        else if (ev.key === 'ArrowUp' || ev.key === 'ArrowDown') {
          ev.preventDefault(); var v = parseFloat(box.value.replace(',', '.')) || 0, st = Number(o.step || 1) * (ev.shiftKey ? 10 : 1);
          box.value = String(Number((v + (ev.key === 'ArrowUp' ? st : -st)).toFixed(4)));
        }
      });
      box.addEventListener('blur', function () { finish(true); });
    });
    if (o.def !== undefined) lab.addEventListener('dblclick', function () { pushUndo(); o.set(o.def); inp.value = o.def; out.textContent = (o.fmt || String)(o.def); draw(); });
    var box = el('div', { cls: 'ctl' }, [el('div', { cls: 'lbl' }, [lab, out]), inp]);
    box._sync = function () { inp.value = o.get(); out.textContent = (o.fmt || String)(o.get()); };
    sideSliders.push(box);
    return box;
  }
  function syncSide() { sideSliders.forEach(function (s) { s._sync(); }); }
  var pct = function (v) { return Math.round(v) + '%'; };
  function renderSide() {
    var side = $('eside'); side.innerHTML = ''; sideSliders = [];
    if (ED.crop) { renderCrop(side); return; }
    side.appendChild(el('div', { cls: 'row etabs' }, [
      el('button', { cls: 'btn grow' + (ED.mode === 'free' ? ' on' : ''), text: 'Luces libres', onclick: function () { setMode('free'); } }),
      CAPS.subject === false ? null : el('button', { cls: 'btn grow' + (ED.mode === 'scheme' ? ' on' : ''), text: 'Esquema de estudio', onclick: function () { setMode('scheme'); } }),
      el('button', { cls: 'btn grow' + (ED.mode === 'masks' ? ' on' : ''), text: 'Máscaras', onclick: function () { setMode('masks'); } })]));
    if (ED.mode === 'masks') { renderMasks(side); renderMaskCommon(side); return; }
    if (ED.mode === 'scheme') renderScheme(side); else renderFree(side);
    var L = cur();
    if (L) { if (isSch(L.p)) renderSchSelected(side, L); else renderSelected(side, L); }
    renderCommon(side);
  }
  function renderCrop(side) {
    var C = ED.crop;
    side.appendChild(el('h3', { text: 'Recortar y girar' }));
    var grid = el('div', { cls: 'grid3' });
    ASPECTS.forEach(function (a) {
      var on = C.aspect === a[0] || (typeof a[0] === 'number' && typeof C.aspect === 'number' && (Math.abs(C.aspect - a[0]) < 1e-6 || Math.abs(C.aspect - 1 / a[0]) < 1e-6));
      grid.appendChild(el('button', { cls: 'btn' + (on ? ' on' : ''), text: a[1], onclick: function () { setAspect(a[0]); } }));
    });
    side.appendChild(grid);
    side.appendChild(el('div', { cls: 'row' }, [
      el('button', { cls: 'btn grow', text: '⇄ Vertical / horizontal (X)', disabled: C.aspect === 'free' || C.aspect === 1, onclick: flipCrop })]));
    side.appendChild(el('div', { cls: 'row' }, [
      el('button', { cls: 'btn grow', text: '⟲ Girar izq. (Ctrl+[)', onclick: function () { endCrop(); geomOp({ op: 'rotate', dir: 'ccw' }); } }),
      el('button', { cls: 'btn grow', text: '⟳ Girar der. (Ctrl+])', onclick: function () { endCrop(); geomOp({ op: 'rotate', dir: 'cw' }); } })]));
    side.appendChild(el('p', { cls: 'kbd', text: HOST ? 'Arrastra las esquinas o los bordes, mueve el recuadro desde dentro, o dibuja uno nuevo fuera. Tus máscaras se reubican solas; la foto original de la galería no se toca.'
      : 'Arrastra las esquinas o los bordes, mueve el recuadro desde dentro, o dibuja uno nuevo fuera. El recorte y el giro se hacen en el documento de Photoshop (un paso de historial: Ctrl+Z en Photoshop lo deshace) y tus máscaras se reubican solas.' }));
    side.appendChild(el('div', { cls: 'row' }, [
      el('button', { cls: 'btn grow primary', text: 'Aplicar recorte (Enter)', onclick: applyCrop }),
      el('button', { cls: 'btn grow', text: 'Cancelar (Esc)', onclick: endCrop })]));
  }
  function renderFree(side) {
    side.appendChild(el('h3', { text: 'Luz para dibujar' }));
    var grid = el('div', { cls: 'grid3' });
    TOOLS.forEach(function (t) {
      grid.appendChild(el('button', { cls: 'btn tooltile' + (ED.tool === t.id ? ' on' : ''), title: t.hint, onclick: function () { ED.tool = t.id; renderSide(); } },
        [el('i', { style: 'background-image:url(' + toolIcon(t) + ')' }), t.name]));
    });
    side.appendChild(grid);
    side.appendChild(el('p', { cls: 'kbd', html: null }, [
      el('b', { text: 'Clic' }), ' coloca una luz · ', el('b', { text: 'clic y arrastrar' }), ' la dibuja del tamaño que quieras (', el('b', { text: 'Mayús' }), ' = círculo). ',
      'Los ', el('b', { text: 'cuadritos' }), ' la alargan o acortan por cada lado, el ', el('b', { text: 'punto de arriba' }), ' la gira, el ',
      el('b', { text: 'centro' }), ' la mueve y la ', el('b', { text: 'rueda del mouse' }), ' la agranda o achica.']));
  }
  function renderMaskCommon(side) { /* las máscaras van solas en su pestaña (la nitidez y las luces, en sus pestañas) */ }
  function renderCommon(side) {
    if (!HOST) {                                            // la nitidez final la hace Photoshop (no existe fuera de él)
      side.appendChild(el('h3', { text: 'Acabado: nitidez / detalle' }));
      side.appendChild(el('p', { cls: 'note', text: 'Devuelve la textura que la luz aplana. Se aplica en Photoshop al pulsar Aplicar (no se ve en esta vista previa).' }));
      side.appendChild(slider('Nitidez', { min: 0, max: 100, get: function () { return ED.detail; }, set: function (v) { ED.detail = v; }, fmt: pct }));
      side.appendChild(slider('Radio', { min: 0.5, max: 20, step: 0.5, get: function () { return ED.detailRadius; }, set: function (v) { ED.detailRadius = v; }, fmt: function (v) { return v + ' px'; } }));
    }
    side.appendChild(el('h3', { text: 'Luces (' + ED.lights.length + ')' }));
    var list = el('div', { cls: 'elist' });
    ED.lights.forEach(function (x) {
      list.appendChild(el('div', { cls: 'layer' + (x.uid === ED.sel ? ' sel' : '') }, [
        el('button', { cls: 'eye', text: x.p.visible ? '●' : '○', title: 'Encender / apagar', onclick: function () { pushUndo(); x.p.visible = !x.p.visible; renderSide(); draw(); } }),
        el('i', { cls: 'sw', style: 'background:' + hexOf(x.p) }),
        el('div', { cls: 'nm', onclick: function () { ED.sel = x.uid; renderSide(); draw(); } }, [x.p.name,
          el('small', { text: (isSch(x.p) ? 'Esquema · ' + (SC.MODS[x.p.sch.mod] || {}).name : typeOf(x.p).name) + (x.id == null ? ' · nueva' : '') +
            (editable(x.p) || isSch(x.p) ? '' : ' · se edita en el panel') })])]));
    });
    side.appendChild(list);
  }
  function renderSelected(side, L) {
    var p = L.p;
    side.appendChild(el('h3', { text: 'Luz seleccionada' }));
    var name = el('input', { type: 'text', value: p.name });
    name.addEventListener('change', function () { var n = name.value.trim().toUpperCase(); if (!n) { name.value = p.name; return; } pushUndo(); p.name = n; renderSide(); draw(); });
    side.appendChild(name);
    if (!editable(p)) { side.appendChild(el('p', { cls: 'note', text: 'Esta luz es pintada o de contorno: se ajusta desde el panel (BRUSH, SHAPE).' })); return; }
    side.appendChild(el('div', { cls: 'row' }, [
      el('button', { cls: 'btn' + (p.color.mode === 'cct' ? ' on' : ''), text: 'Temperatura', onclick: function () {
        if (p.color.mode === 'cct') return; pushUndo(); p.color = { mode: 'cct', kelvin: 5600, tint: 0 }; renderSide(); draw(); } }),
      el('button', { cls: 'btn' + (p.color.mode === 'hsi' ? ' on' : ''), text: 'Color RGB', onclick: function () {
        if (p.color.mode === 'hsi') return; pushUndo();
        var hsv = E.rgbToHsv.apply(null, E.lightColor(p.color));
        p.color = { mode: 'hsi', hue: Math.round(hsv[0]), sat: Math.max(40, Math.round(hsv[1] * 100)) }; renderSide(); draw(); } }),
      el('i', { cls: 'swatchbig', style: 'width:26px;height:26px;background:' + hexOf(p) })]));
    if (p.color.mode === 'cct') {
      side.appendChild(slider('Temperatura', { min: 2000, max: 10000, step: 50, cls: 'kelvin', get: function () { return p.color.kelvin; }, set: function (v) { p.color.kelvin = v; }, fmt: function (v) { return Math.round(v) + ' K'; } }));
      side.appendChild(slider('Tinte', { min: -100, max: 100, cls: 'tint', get: function () { return p.color.tint; }, set: function (v) { p.color.tint = v; }, fmt: function (v) { return (v > 0 ? '+' : '') + v; } }));
    } else {
      side.appendChild(slider('Tono', { min: 0, max: 360, cls: 'hue', get: function () { return p.color.hue; }, set: function (v) { p.color.hue = v; }, fmt: function (v) { return Math.round(v) + '°'; } }));
      side.appendChild(slider('Saturación', { min: 0, max: 100, get: function () { return p.color.sat; }, set: function (v) { p.color.sat = v; }, fmt: pct }));
    }
    var chips = el('div', { cls: 'chips' });
    E.COLOR_PRESETS.forEach(function (c) {
      chips.appendChild(el('button', { onclick: function () { pushUndo(); p.color = E.clone(c); delete p.color.name; renderSide(); draw(); } },
        [el('i', { style: 'background:' + E.rgbToHex(E.lightColor(c)) }), c.name]));
    });
    side.appendChild(chips);
    side.appendChild(slider('Intensidad', { min: 0, max: 200, get: function () { return p.intensity; }, set: function (v) { p.intensity = v; }, fmt: pct }));
    if (p.blend !== 'shadow') side.appendChild(slider('Proteger altas luces (no quemar)', { min: 0, max: 100, get: function () { return p.protectHi || 0; }, set: function (v) { p.protectHi = v; }, fmt: pct }));
    if (p.blend !== 'shadow') side.appendChild(slider('Proteger sombras (conservarlas)', { min: 0, max: 100, get: function () { return p.protectLo || 0; }, set: function (v) { p.protectLo = v; }, fmt: pct }));
    side.appendChild(slider('Difusión (borde)', { min: 0, max: 100, get: function () { return Math.round(p.softness * 100); }, set: function (v) { p.softness = v / 100; }, fmt: pct }));
    side.appendChild(slider('Caída', { min: 20, max: 300, get: function () { return Math.round(p.falloff * 100); }, set: function (v) { p.falloff = v / 100; }, fmt: function (v) { return (v / 100).toFixed(2); } }));
    side.appendChild(slider('Ángulo', { min: -180, max: 180, get: function () { return Math.round(p.angle); }, set: function (v) { p.angle = v; }, fmt: function (v) { return Math.round(v) + '°'; } }));
    var blend = el('select');
    Object.keys(E.BLENDS).forEach(function (k) { blend.appendChild(el('option', { value: k, text: E.BLENDS[k].name })); });
    blend.value = p.blend;
    blend.addEventListener('change', function () { pushUndo(); p.blend = blend.value; draw(); });
    side.appendChild(el('div', { cls: 'row' }, [el('span', { text: 'Cómo actúa' }), el('div', { cls: 'grow' }, [blend])]));
    side.appendChild(el('div', { cls: 'row' }, [
      el('button', { cls: 'btn grow', text: 'Duplicar', onclick: function () {
        pushUndo(); var q = E.clone(p); q.name = uniqueName(p.name + ' COPIA'); q.x += 0.04; q.y += 0.04;
        var N = { uid: ED.nextUid++, id: null, p: q }; ED.lights.unshift(N); ED.sel = N.uid; renderSide(); draw(); } }),
      el('button', { cls: 'btn danger grow', text: 'Borrar (Supr)', onclick: removeSel })]));
    // Rebote (spill): la luz que rebota en paredes y objetos cercanos tiñe el entorno con su color.
    // Se crea una luz real compañera: mismo color y centro, mucho más grande, muy suave y débil, debajo de la principal.
    side.appendChild(el('button', { cls: 'btn', text: '＋ Rebote de esta luz (tiñe el entorno)', title: 'Crea una luz compañera ancha y suave del mismo color: simula la luz que rebota en lo que hay alrededor.', onclick: function () {
      pushUndo(); var q = E.clone(p);
      q.name = uniqueName('REBOTE · ' + p.name); q.size = Math.min(2.5, p.size * 2.6); q.aspect = 1; q.softness = 1; q.falloff = Math.max(0.3, p.falloff * 0.6);
      q.intensity = Math.round(Math.min(100, p.intensity) * 0.35); q.modifier = 'none'; q.protectLo = Math.max(p.protectLo || 0, 25);
      var i = ED.lights.indexOf(L), N = { uid: ED.nextUid++, id: null, p: q };
      ED.lights.splice(i + 1, 0, N); ED.sel = N.uid; renderSide(); draw();
      status('Rebote creado debajo de «' + p.name + '»: ajusta su Intensidad (35 %) y su tamaño (rueda del ratón o cuadritos). Se aplica como una luz más.', 'ok'); } }));
  }
  function removeSel() {
    var L = cur(); if (!L) return;
    pushUndo();
    if (L.id != null) ED.deleted.push(L.id);
    ED.lights = ED.lights.filter(function (x) { return x !== L; });
    ED.sel = ED.lights.length ? ED.lights[0].uid : null;
    renderSide(); draw();
  }

  // ------------------------------------------------------------------ Esquema de estudio (vista cenital)
  function setMode(m) {
    if (ED.mode === m) return;
    ED.mode = m;
    var S = cur();
    if (m !== 'masks' && S && (m === 'scheme') !== isSch(S.p)) {
      var first = ED.lights.filter(function (L) { return m === 'scheme' ? isSch(L.p) && !isShadowSch(L.p) : !isSch(L.p); })[0];
      ED.sel = first ? first.uid : null;
    }
    $('ehelp').textContent = m === 'scheme' ? 'Arrastra las luces alrededor del sujeto en la vista cenital · abajo está la cámara'
      : m === 'masks' ? 'Máscaras: crea una a la derecha y ajústala · O = superposición · B = pincel · Alt = borrar'
      : 'Clic y arrastra sobre la foto para crear una luz · Mayús = círculo';
    cv.style.cursor = 'crosshair';
    syncFoot();
    renderSide(); draw();
    if (m === 'scheme' && !ED.N && ED.subj !== 'loading') detectSubject();
  }
  function loadImage(f, mime) {
    return new Promise(function (resolve, reject) {
      var img = new Image();
      img.onload = function () { resolve(img); };
      img.onerror = function () { reject(new Error('No se pudo leer ' + f)); };
      try { img.src = 'data:' + mime + ';base64,' + fs.readFileSync(f).toString('base64'); }
      catch (e) { img.src = 'file:///' + f.replace(/^\//, '') + '?t=' + Date.now(); }
    });
  }
  function detectSubject() {
    if (!fs) { ED.subj = 'err'; ED.subjErr = 'El editor necesita Node (CEP).'; renderSide(); return Promise.resolve(); }
    ED.subj = 'loading'; renderSide();
    var f = path.join(os.tmpdir(), 'lumen_subject.png').replace(/\\/g, '/');
    return run('Detectando al sujeto (Seleccionar sujeto de Photoshop)', function () {
      return jsx('lumen_subjectmap', [f, 1024]).then(function () { return loadImage(f, 'image/png'); }).then(function (img) {
        var w = img.naturalWidth, h = img.naturalHeight, c = document.createElement('canvas'); c.width = w; c.height = h;
        var cg = c.getContext('2d'); cg.drawImage(img, 0, 0);
        var d = cg.getImageData(0, 0, w, h).data, mask = new Uint8Array(w * h);
        for (var i = 0; i < mask.length; i++) mask[i] = d[i * 4];
        var N = SC.buildNormals(mask, w, h);
        if (!N) throw new Error('Photoshop no encontró un sujeto en la foto.');
        ED.N = N; ED.Np = Math.max(w, h) > 640 ? SC.halve(N) : N; ED.subj = 'ok'; schCache = {};
        renderSide(); draw();
        return ED.lights.some(function (L) { return isSch(L.p); }) ? 'Sujeto detectado. Arrastra las luces en la vista cenital.'
          : 'Sujeto detectado. Elige un esquema para empezar.';
      }).catch(function (e) { ED.subj = 'err'; ED.subjErr = e.message || String(e); renderSide(); throw e; });
    });
  }
  function schLight(name, mod, az, elev, dist, intensity, color) {
    var p = E.newLight('scheme', { x: 0.5, y: 0.5, name: name, intensity: intensity });
    p.color = E.clone(color || { mode: 'cct', kelvin: 5600, tint: 0 });
    p.angle = 0; p.sch = { mod: mod, az: az, el: elev, dist: dist, v: 3 };
    p.blend = SC.MODS[mod].blend;
    p.protectHi = 0;                 // «Luz suave» no quema; «Fusionar si» cortaba la luz con bordes duros
    return p;
  }
  // Esquemas aplicados con la versión anterior (Sobreexponer color, sombra azulada): se pasan al modo natural.
  function upgradeSch(p) {
    p.blend = (SC.MODS[p.sch.mod] || SC.MODS.softbox).blend;
    if (p.sch.mod === 'shadow') p.color = E.clone(SC.SHADOW_COLOR);
    if (p.sch.v !== 3) { p.protectHi = 0; p.sch.v = 3; return true; }   // versión anterior: se vuelve a crear (lleva capa «Foto»)
    return false;
  }
  function shadowLight(depth) { return schLight('SOMBRAS DEL ESQUEMA', 'shadow', 0, 0, 1, depth, SC.SHADOW_COLOR); }
  function dropScheme() {
    ED.lights.forEach(function (L) { if (isSch(L.p) && L.id != null) ED.deleted.push(L.id); });
    ED.lights = ED.lights.filter(function (L) { return !isSch(L.p); });
  }
  function useSetup(st) {
    pushUndo(); dropScheme();
    var add = st.lights.map(function (a) { return { uid: ED.nextUid++, id: null, p: schLight(uniqueName(a[0]), a[1], a[2], a[3], a[4], a[5], a[6]) }; });
    add.push({ uid: ED.nextUid++, id: null, p: shadowLight(st.shadow) });
    ED.lights = add.concat(ED.lights);
    ED.sel = add[0].uid;
    renderSide(); draw();
    status('Esquema «' + st.name + '»: ' + st.hint, 'ok');
  }
  function addSchLight(kind) {
    pushUndo();
    var p = kind === 'background' ? schLight(uniqueName('FONDO'), 'background', 180, 30, 1, 80, { mode: 'hsi', hue: 210, sat: 80 })
      : schLight(uniqueName('LUZ'), 'softbox', 45, 35, 1, 70);
    var L = { uid: ED.nextUid++, id: null, p: p };
    ED.lights.unshift(L); ED.sel = L.uid;
    if (!ED.lights.some(function (x) { return isShadowSch(x.p); })) {
      var last = 0; ED.lights.forEach(function (x, i) { if (isSch(x.p)) last = i; });
      ED.lights.splice(last + 1, 0, { uid: ED.nextUid++, id: null, p: shadowLight(45) });
    }
    renderSide(); draw();
  }
  function mirrorScheme() {
    var any = ED.lights.filter(function (L) { return isSch(L.p) && !isShadowSch(L.p); });
    if (!any.length) return;
    pushUndo();
    any.forEach(function (L) { L.p.sch.az = -L.p.sch.az; });
    renderSide(); draw();
  }

  // Vista cenital: el sujeto al centro, la cámara abajo. Ángulo = alrededor del sujeto; radio = distancia.
  var plan = null, PL = { s: 270, cx: 135, cy: 122 };
  function rOf(dist) { return 30 + (E.clamp(dist, 0.4, 2.6) - 0.4) / 2.2 * 94; }
  function distOf(r) { return E.clamp(0.4 + (r - 30) / 94 * 2.2, 0.4, 2.6); }
  function planPos(s) { var a = s.az * Math.PI / 180, r = rOf(s.dist); return { x: PL.cx + Math.sin(a) * r, y: PL.cy + Math.cos(a) * r }; }
  var MODW = { softbox: 24, octabox: 26, brolly: 28, dish: 16, strip: 30, grid: 14, spot: 8, reflector: 26, background: 14 };
  function drawPlan() {
    if (!plan || !plan.parentNode) return;
    plan.style.height = plan.clientWidth + 'px';
    var dpr = window.devicePixelRatio || 1, c = plan, S = PL.s;
    if (c.width !== Math.round(S * dpr)) { c.width = Math.round(S * dpr); c.height = Math.round(S * dpr); }
    var q = c.getContext('2d');
    q.setTransform(dpr, 0, 0, dpr, 0, 0);
    q.fillStyle = '#15171b'; q.fillRect(0, 0, S, S);
    q.fillStyle = '#2a2d33'; q.fillRect(10, 4, S - 20, 6);                                  // fondo del estudio
    q.fillStyle = '#6b6f78'; q.font = '9px sans-serif'; q.textAlign = 'center'; q.fillText('FONDO', PL.cx, 20);
    q.strokeStyle = '#2b2e35'; q.lineWidth = 1; q.setLineDash([3, 4]);
    [1, 2].forEach(function (d) { q.beginPath(); q.arc(PL.cx, PL.cy, rOf(d), 0, Math.PI * 2); q.stroke(); });
    for (var a = -135; a <= 180; a += 45) {
      var t = a * Math.PI / 180, R = rOf(2.6);
      q.beginPath(); q.moveTo(PL.cx, PL.cy); q.lineTo(PL.cx + Math.sin(t) * R, PL.cy + Math.cos(t) * R); q.stroke();
    }
    q.setLineDash([]);
    q.fillStyle = '#555a63';
    [[45, '45°'], [-45, '45°'], [90, '90°'], [-90, '90°'], [135, '135°'], [-135, '135°']].forEach(function (k) {
      var t = k[0] * Math.PI / 180, R = rOf(2.6) + 2; q.fillText(k[1], PL.cx + Math.sin(t) * R, PL.cy + Math.cos(t) * R + 3);
    });
    // cámara
    q.fillStyle = '#8a8f99'; q.fillRect(PL.cx - 9, S - 16, 18, 11); q.fillRect(PL.cx - 4, S - 21, 8, 5);
    q.fillText('CÁMARA', PL.cx + 34, S - 7);
    // luces (haces primero, debajo del sujeto)
    var Ls = ED.lights.filter(function (L) { return isSch(L.p) && !isShadowSch(L.p); });
    Ls.forEach(function (L) {
      var p = L.p, P = planPos(p.sch), to = p.sch.mod === 'background' ? { x: PL.cx + (P.x - PL.cx) * 0.2, y: 8 } : { x: PL.cx, y: PL.cy };
      var ang = Math.atan2(to.y - P.y, to.x - P.x), spread = (MODW[p.sch.mod] || 20) / 2 + 4, col = hexOf(p);
      q.globalAlpha = p.visible === false ? 0.08 : 0.12 + 0.3 * Math.min(100, p.intensity) / 100;
      q.fillStyle = col; q.beginPath();
      q.moveTo(P.x - Math.sin(ang) * spread, P.y + Math.cos(ang) * spread);
      q.lineTo(to.x - Math.sin(ang) * 14, to.y + Math.cos(ang) * 14);
      q.lineTo(to.x + Math.sin(ang) * 14, to.y - Math.cos(ang) * 14);
      q.lineTo(P.x + Math.sin(ang) * spread, P.y - Math.cos(ang) * spread);
      q.closePath(); q.fill(); q.globalAlpha = 1;
    });
    // sujeto: hombros, cabeza y nariz hacia la cámara
    q.fillStyle = '#3d4149'; q.beginPath(); q.ellipse(PL.cx, PL.cy + 2, 22, 9, 0, 0, Math.PI * 2); q.fill();
    q.fillStyle = '#c9b29b'; q.beginPath(); q.arc(PL.cx, PL.cy, 9, 0, Math.PI * 2); q.fill();
    q.beginPath(); q.moveTo(PL.cx - 3, PL.cy + 8); q.lineTo(PL.cx, PL.cy + 13); q.lineTo(PL.cx + 3, PL.cy + 8); q.fill();
    Ls.forEach(function (L) {
      var p = L.p, P = planPos(p.sch), on = L.uid === ED.sel, wdt = MODW[p.sch.mod] || 20;
      var to = p.sch.mod === 'background' ? { x: PL.cx + (P.x - PL.cx) * 0.2, y: 8 } : { x: PL.cx, y: PL.cy };
      var ang = Math.atan2(to.y - P.y, to.x - P.x);
      q.save(); q.translate(P.x, P.y); q.rotate(ang + Math.PI / 2);
      q.fillStyle = p.visible === false ? '#444' : hexOf(p); q.strokeStyle = on ? '#fff' : '#000'; q.lineWidth = on ? 2 : 1;
      if (p.sch.mod === 'octabox' || p.sch.mod === 'brolly' || p.sch.mod === 'reflector' || p.sch.mod === 'dish') {
        q.beginPath(); q.arc(0, 10, wdt / 2 + 6, -Math.PI * 0.8, -Math.PI * 0.2); q.lineTo(0, 0); q.closePath(); q.fill(); q.stroke();
      } else {
        q.fillRect(-wdt / 2, -3, wdt, 6); q.strokeRect(-wdt / 2, -3, wdt, 6);
        if (p.sch.mod === 'grid') { q.strokeStyle = '#000'; for (var k = -wdt / 2 + 3; k < wdt / 2; k += 3) { q.beginPath(); q.moveTo(k, -3); q.lineTo(k, 3); q.stroke(); } }
      }
      q.restore();
      q.fillStyle = on ? '#fff' : '#c8ccd4'; q.font = (on ? 'bold ' : '') + '9.5px sans-serif';
      var lx = P.x + (P.x >= PL.cx ? 1 : -1) * 4, ly = P.y + (P.y > PL.cy ? 16 : -10);
      q.textAlign = P.x >= PL.cx ? 'left' : 'right';
      q.fillText(p.name + ' · ' + Math.round(Math.min(100, p.intensity)) + '%', lx, ly);
      q.fillStyle = '#8a8f99'; q.fillText('↑' + Math.round(p.sch.el) + '°', lx, ly + 10);
    });
    q.textAlign = 'left';
    if (!Ls.length) { q.fillStyle = '#8a8f99'; q.textAlign = 'center'; q.fillText('Elige un esquema o pulsa «+ Luz»', PL.cx, PL.cy - 40); q.textAlign = 'left'; }
  }
  function planHit(x, y) {
    var best = null, bd = 16;
    ED.lights.forEach(function (L) {
      if (!isSch(L.p) || isShadowSch(L.p)) return;
      var P = planPos(L.p.sch), d = Math.hypot(P.x - x, P.y - y);
      if (d < bd) { bd = d; best = L; }
    });
    return best;
  }
  function bindPlan(c) {
    var pd = null;
    function pt(e) { var r = c.getBoundingClientRect(); return { x: (e.clientX - r.left) * PL.s / r.width, y: (e.clientY - r.top) * PL.s / r.height }; }
    c.addEventListener('pointerdown', function (e) {
      if (busy || e.button !== 0) return;
      var m = pt(e), L = planHit(m.x, m.y);
      if (!L) return;
      ED.sel = L.uid; pd = { L: L, pre: snapshot() };
      renderSide(); draw();                       // el lienzo es el mismo elemento: no pierde el arrastre
      c.setPointerCapture(e.pointerId);
    });
    c.addEventListener('pointermove', function (e) {
      var m = pt(e);
      if (!pd) { c.style.cursor = planHit(m.x, m.y) ? 'grab' : 'default'; return; }
      if (pd.pre) { ED.undo.push(pd.pre); ED.redo = []; ED.dirty = true; pd.pre = null; }
      var s = pd.L.p.sch, dx = m.x - PL.cx, dy = m.y - PL.cy;
      var az = Math.atan2(dx, dy) * 180 / Math.PI;
      if (e.shiftKey) az = Math.round(az / 15) * 15;
      s.az = Math.round(az); s.dist = Math.round(distOf(Math.hypot(dx, dy)) * 100) / 100;
      syncSide(); draw();
    });
    function up() { if (pd) { pd = null; renderSide(); draw(); } }
    c.addEventListener('pointerup', up);
    c.addEventListener('pointercancel', up);
  }
  function renderScheme(side) {
    if (ED.subj === 'loading') side.appendChild(el('p', { cls: 'note', text: 'Detectando al sujeto con «Seleccionar sujeto» de Photoshop…' }));
    else if (ED.subj === 'err') side.appendChild(el('div', {}, [el('p', { cls: 'note', style: 'color:#ff8a80', text: ED.subjErr }),
      el('button', { cls: 'btn', text: 'Reintentar detección', onclick: detectSubject })]));
    else if (ED.subj !== 'ok') side.appendChild(el('button', { cls: 'btn', text: 'Detectar al sujeto', onclick: detectSubject }));
    side.appendChild(el('h3', { text: 'Vista cenital' }));
    if (!plan) {
      plan = el('canvas', { cls: 'plan', style: 'width:100%;max-width:' + PL.s + 'px;touch-action:none;display:block;border:1px solid var(--line);border-radius:4px' });
      bindPlan(plan);
    }
    side.appendChild(plan);
    side.appendChild(el('p', { cls: 'kbd' }, ['Arrastra cada luz: el ', el('b', { text: 'ángulo' }), ' alrededor del sujeto y la ', el('b', { text: 'distancia' }),
      ' (más cerca = más suave). ', el('b', { text: 'Mayús' }), ' = saltos de 15°. La altura y la intensidad se ajustan abajo.']));
    side.appendChild(el('div', { cls: 'row' }, [
      el('button', { cls: 'btn grow', text: '+ Luz', title: 'Añade una luz al esquema', onclick: function () { addSchLight('light'); } }),
      el('button', { cls: 'btn grow', text: '+ Gel al fondo', title: 'Una luz con color apuntando al fondo', onclick: function () { addSchLight('background'); } }),
      el('button', { cls: 'btn grow', text: '↔ Invertir', title: 'Pasa todo el esquema al otro lado del sujeto', onclick: mirrorScheme })]));
    side.appendChild(el('h3', { text: 'Esquemas listos' }));
    var grid = el('div', { cls: 'grid2' });
    SC.SETUPS.forEach(function (st) { grid.appendChild(el('button', { cls: 'btn setup', title: st.hint, text: st.name, onclick: function () { useSetup(st); } })); });
    side.appendChild(grid);
    var sh = ED.lights.filter(function (L) { return isShadowSch(L.p); })[0];
    if (sh) side.appendChild(slider('Profundidad de sombras', { min: 0, max: 100, get: function () { return sh.p.intensity; }, set: function (v) { sh.p.intensity = v; }, fmt: pct }));
    setTimeout(drawPlan, 0);
  }
  function renderSchSelected(side, L) {
    var p = L.p;
    side.appendChild(el('h3', { text: 'Luz del esquema' }));
    if (!ED.N) side.appendChild(el('p', { cls: 'note', text: 'Para ver y recalcular esta luz hace falta detectar al sujeto (pestaña «Esquema de estudio»).' }));
    if (isShadowSch(p)) {
      side.appendChild(el('p', { cls: 'note', text: 'Oscurece donde no llega la luz del esquema (se recalcula con cada luz).' }));
      side.appendChild(slider('Profundidad', { min: 0, max: 100, get: function () { return p.intensity; }, set: function (v) { p.intensity = v; }, fmt: pct }));
      side.appendChild(el('button', { cls: 'btn danger', text: 'Quitar sombras', onclick: removeSel }));
      return;
    }
    var name = el('input', { type: 'text', value: p.name });
    name.addEventListener('change', function () { var n = name.value.trim().toUpperCase(); if (!n) { name.value = p.name; return; } pushUndo(); p.name = n; renderSide(); draw(); });
    side.appendChild(name);
    var mod = el('select');
    Object.keys(SC.MODS).forEach(function (k) { if (k !== 'shadow') mod.appendChild(el('option', { value: k, text: SC.MODS[k].name })); });
    mod.value = p.sch.mod;
    mod.addEventListener('change', function () {
      pushUndo(); p.sch.mod = mod.value; p.blend = SC.MODS[mod.value].blend;
      renderSide(); draw();
    });
    side.appendChild(el('div', { cls: 'row' }, [el('span', { text: 'Modificador' }), el('div', { cls: 'grow' }, [mod])]));
    side.appendChild(slider('Intensidad', { min: 0, max: 100, get: function () { return Math.min(100, p.intensity); }, set: function (v) { p.intensity = v; }, fmt: pct }));
    side.appendChild(slider('Ángulo (0° = cámara)', { min: -180, max: 180, get: function () { return p.sch.az; }, set: function (v) { p.sch.az = v; }, fmt: function (v) { return Math.round(v) + '°'; } }));
    side.appendChild(slider('Altura', { min: 0, max: 80, get: function () { return p.sch.el; }, set: function (v) { p.sch.el = v; }, fmt: function (v) { return Math.round(v) + '°'; } }));
    side.appendChild(slider('Distancia', { min: 0.4, max: 2.6, step: 0.05, get: function () { return p.sch.dist; }, set: function (v) { p.sch.dist = v; }, fmt: function (v) { return v < 0.8 ? 'cerca' : v > 1.6 ? 'lejos' : 'media'; } }));
    if (p.blend !== 'shadow') side.appendChild(slider('Proteger altas luces (no quemar)', { min: 0, max: 100, get: function () { return p.protectHi || 0; }, set: function (v) { p.protectHi = v; }, fmt: pct }));
    if (p.blend !== 'shadow') side.appendChild(slider('Proteger sombras (conservarlas)', { min: 0, max: 100, get: function () { return p.protectLo || 0; }, set: function (v) { p.protectLo = v; }, fmt: pct }));
    side.appendChild(el('div', { cls: 'row' }, [
      el('button', { cls: 'btn' + (p.color.mode === 'cct' ? ' on' : ''), text: 'Temperatura', onclick: function () {
        if (p.color.mode === 'cct') return; pushUndo(); p.color = { mode: 'cct', kelvin: 5600, tint: 0 }; renderSide(); draw(); } }),
      el('button', { cls: 'btn' + (p.color.mode === 'hsi' ? ' on' : ''), text: 'Color (gel)', onclick: function () {
        if (p.color.mode === 'hsi') return; pushUndo();
        var hsv = E.rgbToHsv.apply(null, E.lightColor(p.color));
        p.color = { mode: 'hsi', hue: Math.round(hsv[0]), sat: Math.max(40, Math.round(hsv[1] * 100)) }; renderSide(); draw(); } }),
      el('i', { cls: 'swatchbig', style: 'width:26px;height:26px;background:' + hexOf(p) })]));
    if (p.color.mode === 'cct') side.appendChild(slider('Temperatura', { min: 2000, max: 10000, step: 50, cls: 'kelvin', get: function () { return p.color.kelvin; }, set: function (v) { p.color.kelvin = v; }, fmt: function (v) { return Math.round(v) + ' K'; } }));
    else if (p.color.mode === 'hsi') {
      side.appendChild(slider('Tono', { min: 0, max: 360, cls: 'hue', get: function () { return p.color.hue; }, set: function (v) { p.color.hue = v; }, fmt: function (v) { return Math.round(v) + '°'; } }));
      side.appendChild(slider('Saturación', { min: 0, max: 100, get: function () { return p.color.sat; }, set: function (v) { p.color.sat = v; }, fmt: pct }));
    }
    side.appendChild(el('button', { cls: 'btn danger', text: 'Borrar luz (Supr)', onclick: removeSel }));
  }

  // ================================================================== MÁSCARAS (estilo Lightroom)
  // ED.masks: arriba primero (como el panel Capas). Cada una: { uid, id (grupo en Photoshop o null), m }
  var LM = window.LumenMasks;
  function curMask() { for (var i = 0; i < ED.masks.length; i++) if (ED.masks[i].uid === ED.msel) return ED.masks[i]; return null; }
  function maskName(base) {
    var names = ED.masks.map(function (x) { return x.m.name; }), n = base, k = 2;
    while (names.indexOf(n) >= 0) n = base + ' ' + (k++);
    return n;
  }
  function shapesOf(m) { return [m].concat(m.parts || []); }
  function needsSubject(m) { return shapesOf(m).some(function (q) { return q.type === 'subject' || q.type === 'background' || LM.SEG_NEEDS_SUBJECT[q.type]; }); }
  function needsPhoto(m) { return shapesOf(m).some(function (q) { return q.type === 'luminance' || q.type === 'color' || LM.SEG_TYPES[q.type] || ((q.type === 'subject' || q.type === 'background') && q.geo && q.geo.refine > 0); }) || (m.strokes || []).some(function (st) { return st.auto; }); }
  // Componente activo de la máscara seleccionada: la forma principal (mpart −1) o uno de Añadir / Restar / Intersecar.
  function comp(X) { return X && ED.mpart >= 0 && X.m.parts[ED.mpart] ? X.m.parts[ED.mpart] : X && X.m; }
  function addMask(type) {
    pushUndo();
    var m = LM.newMask(type);
    m.name = maskName(m.name);
    if (type === 'brush') ED.mtool = 'add'; else ED.mtool = null;
    ED.mpart = -1;
    var X = { uid: ED.nextUid++, id: null, m: m };
    ED.masks.unshift(X); ED.msel = X.uid;
    renderSide(); draw();
    if (needsSubject(m) && !ED.N) detectSubject();
    status({ subject: 'Máscara de sujeto: ajusta los controles de la derecha. Refínala con el pincel (añadir / borrar).',
      background: 'Máscara de fondo: todo menos el sujeto.', brush: 'Pinta sobre la foto la zona a ajustar. Alt = borrar · rueda = tamaño.',
      linear: 'Arrastra sobre la foto: efecto completo donde empiezas y nada donde sueltas. Mueve los puntos para ajustarlo.',
      radial: 'Arrastra sobre la foto para dibujar la elipse; los cuadritos la estiran, el centro la mueve.',
      luminance: 'Elige el rango de brillo (Desde / Hasta). La superposición roja muestra qué se afecta.',
      color: 'Haz clic en la foto sobre el color que quieres ajustar.',
      global: 'Ajuste de toda la foto. Úsalo primero (como el panel Editar) y luego afina con otras máscaras.',
      sky: 'Cielo detectado por LUMEN. Mira la superposición roja (O) y réstale lo que sobre con Restar.',
      depth: 'Profundidad estimada: mueve Desde / Hasta para elegir lo cercano o lo lejano.',
      skin: 'Piel del sujeto (por su color, aprendido de esta foto).', face: 'Rostro: la zona de piel más grande arriba del sujeto.',
      clothes: 'Ropa: el sujeto menos la piel.' }[type] || '', 'ok');
  }
  // Componente nuevo dentro de la máscara seleccionada (Añadir / Restar / Intersecar).
  function addPart(type, op) {
    var X = curMask(); if (!X) return;
    pushUndo();
    X.m.parts.push(LM.newPart(type, op));
    ED.mpart = X.m.parts.length - 1; ED.mtool = null;
    renderSide(); draw();
    if ((type === 'subject' || type === 'background') && !ED.N) detectSubject();
    status({ add: 'Añadido', sub: 'Restado', inter: 'Intersecado' }[op] + ': ' + LM.TYPES[type].name + '. ' + LM.TYPES[type].hint, 'ok');
  }
  function addRecipe(r) {
    pushUndo();
    LM.fromRecipe(r).forEach(function (m) { m.name = maskName(m.name); var X = { uid: ED.nextUid++, id: null, m: m }; ED.masks.unshift(X); ED.msel = X.uid; });
    ED.mpart = -1; ED.mtool = null;
    renderSide(); draw();
    if (ED.masks.some(function (X) { return needsSubject(X.m); }) && !ED.N) detectSubject();
    status('Receta «' + r.name + '» creada: ' + r.masks.length + ' máscaras. Ajusta cada una a tu foto.', 'ok');
  }
  function removeMask() {
    var X = curMask(); if (!X) return;
    pushUndo();
    if (X.id != null) ED.mdeleted.push(X.id);
    ED.masks = ED.masks.filter(function (x) { return x !== X; });
    ED.msel = ED.masks.length ? ED.masks[0].uid : null;
    renderSide(); draw();
  }

  // ---- vista previa: la foto con las máscaras aplicadas (misma matemática que en Photoshop)
  var MP = { sizes: {}, src: null, sw: 0, sh: 0, cache: {}, masks: {}, key: '', canvas: null, out: null, over: null, overKey: '' };
  function mpSize() {
    // Siempre a resolución completa (nada de grano ni pixelado al arrastrar). Con tarjeta gráfica, además a la
    // densidad real de la pantalla (escala de Windows 125–200 %), con tope de 3000 px y sin pasar de la foto.
    var k = 1, dpr = window.devicePixelRatio || 1;
    if (dpr > 1 && gpu()) k = Math.max(1, Math.min(dpr, 3000 / Math.max(VIEW.bw, VIEW.bh), Math.max(ED.doc.w, ED.doc.h) / Math.max(VIEW.bw, VIEW.bh)));
    return { w: Math.max(16, Math.round(VIEW.bw * k)), h: Math.max(16, Math.round(VIEW.bh * k)) };
  }
  // Un almacén por tamaño de vista previa (al cambiar el zoom o el tamaño de la ventana),
  // así volver a un tamaño anterior no tira las máscaras ya calculadas.
  function mpStore(w, h) {
    var k = w + 'x' + h, S = MP.sizes[k];
    if (S) { S.t = Date.now(); return S; }
    if (!ED.img) return null;
    try {
      var c = document.createElement('canvas'); c.width = w; c.height = h;
      var cg = c.getContext('2d'); cg.drawImage(ED.img, 0, 0, w, h);
      S = MP.sizes[k] = { src: cg.getImageData(0, 0, w, h).data, w: w, h: h, cache: {}, masks: {}, stack: [], seg: {}, segInfo0: '{}', t: Date.now() };
    } catch (e) { return null; }
    var ks = Object.keys(MP.sizes);
    while (ks.length > 2) { ks.sort(function (a, b) { return MP.sizes[a].t - MP.sizes[b].t; }); delete MP.sizes[ks.shift()]; }   // 2 tamaños como mucho: poca memoria (equipos de 8 GB)
    return S;
  }
  function mpSrc(w, h) {
    var S = mpStore(w, h);
    if (!S) return null;
    MP.src = S.src; MP.sw = w; MP.sh = h; MP.cache = S.cache; MP.masks = S.masks;
    return S.src;
  }
  // WebGL: se crea la primera vez; si no hay (o se pierde el contexto), se usa la CPU.
  var GPUS = { g: null, tried: false, off: false, err: '' };
  function gpu() {
    if (GPUS.off || !window.LumenGPU) return null;
    if (!GPUS.tried) {
      GPUS.tried = true;
      try { GPUS.g = window.LumenGPU.create(); } catch (e) { GPUS.g = null; GPUS.err = e.message; }
      if (!GPUS.g) GPUS.off = true;
      else if (GPUS.g.soft && !window.LUMEN_GPU_FORCE) { GPUS.off = true; GPUS.err = 'WebGL por software (' + GPUS.g.renderer + '): la CPU es más rápida'; }
      else if (!window.LUMEN_GPU_FORCE) {
        // Prueba de 1 segundo como mucho: una tarjeta gráfica muy floja (o emulada sin decirlo) puede ir más lenta que la CPU.
        try {
          var bw = 960, bh = 640, bs = new Uint8ClampedArray(bw * bh * 4), ba = new Float32Array(bw * bh), bc = {};
          for (var bi = 0; bi < bw * bh; bi++) { bs[bi * 4] = bi * 7 & 255; bs[bi * 4 + 1] = bi * 3 & 255; bs[bi * 4 + 2] = bi & 255; bs[bi * 4 + 3] = 255; ba[bi] = (bi % bw) / bw; }
          var bgm = LM.newMask('global'); bgm.adj.exposure = 0.5; bgm.adj.texture = 20; bgm.adj.saturation = 10;
          var bL = [1, 2, 3].map(function (q) { return { id: 'bench' + q, key: 'b', a: ba, P: LM.layerParams({ adj: LM.effAdj(bgm), curve: bgm.curve, amount: 100 }) }; });
          var bX = LM.aux(bs, bw, bh, 3000, bw / 3000, bc);
          GPUS.g.render(bs, bw, bh, bL, bX); GPUS.g.read();                 // la primera vez compila y sube texturas
          var bt = performance.now(); GPUS.g.render(bs, bw, bh, bL, bX); GPUS.g.read(); bt = performance.now() - bt;
          GPUS.bench = bt;
          if (bt > 25) { GPUS.off = true; GPUS.err = 'La tarjeta gráfica tardó ' + Math.round(bt) + ' ms: la CPU es más rápida'; }
        } catch (e) { GPUS.off = true; GPUS.err = 'Prueba de GPU: ' + (e.message || e); }
      }
    }
    if (GPUS.g && GPUS.g.lost()) { GPUS.off = true; return null; }
    return GPUS.g;
  }
  // Los píxeles del resultado (histograma, pruebas): de la GPU se leen sólo cuando hacen falta.
  Object.defineProperty(MP, 'out', {
    get: function () { if (MP.outFrom) { MP._out = MP.outFrom.read(); MP.outFrom = null; } return MP._out; },
    set: function (v) { MP._out = v; MP.outFrom = null; }, enumerable: true, configurable: true });
  function mpReset() { MP.sizes = {}; MP.src = null; MP.masks = {}; MP.key = ''; MP.over = null; MP.canvas = null; }
  // Huella de los trazos: barata aunque haya miles de puntos (los trazos sólo se añaden, se alargan o se quitan).
  function strokeSig(sts) {
    return (sts || []).map(function (s) { var p = s.pts, n = p.length;
      return [s.mode, s.size, s.feather, s.flow, s.density, s.auto ? 1 : 0, n, p[0], p[1], p[n - 2], p[n - 1]].join(','); }).join('|');
  }
  function maskKey(m) { return JSON.stringify([m.type, m.geo, m.invert, strokeSig(m.strokes), m.parts]); }
  function alphaKey(X, w, h) { return maskKey(X.m) + '|' + w + 'x' + h + (needsSubject(X.m) ? (ED.N ? '|N' : '|-') : ''); }
  function layerKey(X) { return JSON.stringify([maskKey(X.m), X.m.adj, X.m.amount, X.m.curve, ED.N ? 1 : 0]) + '|'; }
  function stackKey(act, sz) { return JSON.stringify(act.map(function (X) { return [maskKey(X.m), X.m.adj, X.m.amount, X.m.curve]; })) + sz.w + 'x' + sz.h + (ED.N ? 'N' : ''); }
  function activeMasks() { return ED.masks.filter(function (X) { return X.m.visible !== false && !LM.maskNeutral(X.m); }); }
  function maskAlpha(X, w, h) {
    var m = X.m, key = alphaKey(X, w, h);
    var S = mpStore(w, h), c = S.masks[X.uid];
    if (c && c.key === key) return c.a;
    if (S.segN !== ED.N) { S.seg = {}; S.segN = ED.N; S.segInfo0 = '{}'; }        // segmentación de LUMEN: una vez por foto y tamaño
    var a = LM.renderMask(m, w, h, { photo: needsPhoto(m) ? S.src : null, subject: ED.N ? { a: ED.N.m, w: ED.N.w, h: ED.N.h } : null, seg: S.seg });
    S.masks[X.uid] = { key: key, a: a };
    var inf = JSON.stringify(S.seg.info || {});
    if (inf !== S.segInfo0 && !ED.live) setTimeout(renderSide, 0);   // avisar «no encontré cielo…»
    S.segInfo0 = inf;
    return a;
  }
  function maskedCanvas() {
    if (!ED.doc || !ED.img) return null;
    var act = activeMasks();
    var sz = mpSize(), src = mpSrc(sz.w, sz.h);
    if (!src) return null;
    if (!act.length) { MP.out = src; MP.key = ''; return null; }
    var key = stackKey(act, sz);
    if (MP.key === key && MP.canvas) return MP.canvas;
    var S = mpStore(sz.w, sz.h), ord = act.slice().reverse(), T0 = performance.now();
    // GPU (WebGL): la pila entera a resolución completa en menos de 1 ms, sin bajar la calidad mientras arrastras.
    var G = gpu();
    if (G) {
      try {
        var XA = LM.aux(src, sz.w, sz.h, Math.max(ED.doc.w, ED.doc.h), sz.w / ED.doc.w, S.cache);
        var cg0 = G.render(src, sz.w, sz.h, ord.map(function (X) {
          return { id: X.uid, key: alphaKey(X, sz.w, sz.h), a: maskAlpha(X, sz.w, sz.h),
            P: LM.layerParams({ adj: LM.effAdj(X.m), curve: X.m.curve, amount: X.m.amount }) };
        }), XA);
        MP.lastMs = performance.now() - T0; MP.canvas = cg0; MP.key = key; MP.outFrom = G; MP.engine = 'gpu';
        return cg0;
      } catch (e) { GPUS.off = true; GPUS.err = e.message || String(e); }   // algo falló: seguimos con la CPU
    }
    MP.engine = 'cpu';
    // Pila de capas en caché (de abajo hacia arriba): al mover un control sólo se recalcula esa máscara
    // y las de encima; las de debajo ya están hechas.
    var st = S.stack, base = src, out = src, k0 = '', nre = 0;
    for (var i = 0; i < ord.length; i++) {
      var X = ord[i];
      k0 += layerKey(X);
      if (st[i] && st[i].key === k0) { out = base = st[i].out; continue; }
      st.length = i;
      out = LM.apply(src, sz.w, sz.h, [{ adj: LM.effAdj(X.m), curve: X.m.curve, amount: X.m.amount, a: maskAlpha(X, sz.w, sz.h) }],
        Math.max(ED.doc.w, ED.doc.h), sz.w / ED.doc.w, S.cache, base);
      st.push({ key: k0, out: out }); base = out; nre++;
    }
    st.length = ord.length;
    var dt = performance.now() - T0;
    MP.lastMs = dt;
    var c = MP.canvas && MP.canvas !== (GPUS.g && GPUS.g.canvas) && MP.canvas.width === sz.w && MP.canvas.height === sz.h ? MP.canvas : document.createElement('canvas');
    c.width = sz.w; c.height = sz.h;
    var cg = c.getContext('2d'), id = cg.createImageData(sz.w, sz.h);
    id.data.set(out); cg.putImageData(id, 0, 0);
    MP.canvas = c; MP.key = key; MP.out = out;
    return c;
  }
  // Superposición roja de la máscara seleccionada (como en Lightroom).
  function maskOverlayCanvas(X) {
    var sz = mpSize(), a = maskAlpha(X, sz.w, sz.h), key = maskKey(X.m) + sz.w + 'x' + sz.h + (ED.N ? 'N' : '');
    if (MP.over && MP.overKey === key) return MP.over;
    var c = document.createElement('canvas'); c.width = sz.w; c.height = sz.h;
    var cg = c.getContext('2d'), id = cg.createImageData(sz.w, sz.h);
    for (var i = 0; i < a.length; i++) { id.data[i * 4] = 255; id.data[i * 4 + 1] = 32; id.data[i * 4 + 2] = 32; id.data[i * 4 + 3] = a[i] * 140; }
    cg.putImageData(id, 0, 0);
    MP.over = c; MP.overKey = key;
    return c;
  }
  var histo = null, histoKey = '';
  function drawHisto() {
    if (!histo || !histo.parentNode || ED.live) return;                 // mientras arrastras no: se actualiza al soltar
    if (!MP.out) return;
    var k = MP.key + '|' + MP.sw;
    if (k === histoKey && histo.width) return;
    histoKey = k;
    var dpr = window.devicePixelRatio || 1, W = histo.clientWidth || 266, H = 78;
    histo.width = Math.round(W * dpr); histo.height = Math.round(H * dpr); histo.style.height = H + 'px';
    var q = histo.getContext('2d'); q.setTransform(dpr, 0, 0, dpr, 0, 0);
    q.fillStyle = '#15171b'; q.fillRect(0, 0, W, H);
    var h = LM.histogram(MP.out, MP.out.length / 4), mx = 1;
    ['r', 'g', 'b'].forEach(function (c) { for (var i = 2; i < 254; i++) mx = Math.max(mx, h[c][i]); });
    q.globalCompositeOperation = 'lighter';
    [['r', 'rgba(230,60,60,.75)'], ['g', 'rgba(60,200,80,.75)'], ['b', 'rgba(70,110,240,.75)']].forEach(function (c) {
      q.fillStyle = c[1]; q.beginPath(); q.moveTo(0, H);
      for (var i = 0; i < 256; i++) q.lineTo(i / 255 * W, H - Math.min(1, h[c[0]][i] / mx) * (H - 4));
      q.lineTo(W, H); q.closePath(); q.fill();
    });
    q.globalCompositeOperation = 'source-over';
  }

  // ---- guías sobre la foto
  function drawMaskGuides() {
    var X = curMask(); if (!X) return;
    var m = comp(X), g2 = m.geo, W = ED.doc.w, H = ED.doc.h;
    g.save(); g.lineWidth = 1.5; g.strokeStyle = '#fff'; g.shadowColor = 'rgba(0,0,0,.8)'; g.shadowBlur = 2;
    function dot(p, r, fill) { g.beginPath(); g.arc(p.x, p.y, r, 0, Math.PI * 2); g.fillStyle = fill || '#fff'; g.fill(); g.strokeStyle = '#000'; g.lineWidth = 1; g.stroke(); g.strokeStyle = '#fff'; g.lineWidth = 1.5; }
    if (m.type === 'linear') {
      var a = toView(g2.x0 * W, g2.y0 * H), b = toView(g2.x1 * W, g2.y1 * H), dx = b.x - a.x, dy = b.y - a.y, L = Math.hypot(dx, dy) || 1;
      var nx = -dy / L * 2000, ny = dx / L * 2000;
      [[a, 1], [{ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, 0.5], [b, 1]].forEach(function (k, i) {
        g.setLineDash(i === 1 ? [6, 5] : []);
        g.beginPath(); g.moveTo(k[0].x - nx, k[0].y - ny); g.lineTo(k[0].x + nx, k[0].y + ny); g.stroke();
      });
      g.setLineDash([]);
      g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.stroke();
      dot(a, 6); dot(b, 6, '#888');
    } else if (m.type === 'radial') {
      var c = toView(g2.cx * W, g2.cy * H), rx = g2.rx * W * VIEW.s, ry = g2.ry * H * VIEW.s, f = (g2.feather == null ? 50 : g2.feather) / 100;
      g.beginPath(); g.ellipse(c.x, c.y, Math.max(2, rx), Math.max(2, ry), 0, 0, Math.PI * 2); g.stroke();
      g.setLineDash([5, 5]); g.beginPath(); g.ellipse(c.x, c.y, Math.max(1, rx * (1 - f)), Math.max(1, ry * (1 - f)), 0, 0, Math.PI * 2); g.stroke(); g.setLineDash([]);
      dot(c, 6);
      [[rx, 0], [-rx, 0], [0, ry], [0, -ry]].forEach(function (o) { g.fillStyle = '#fff'; g.fillRect(c.x + o[0] - 4.5, c.y + o[1] - 4.5, 9, 9); g.strokeStyle = '#000'; g.lineWidth = 1; g.strokeRect(c.x + o[0] - 4.5, c.y + o[1] - 4.5, 9, 9); g.strokeStyle = '#fff'; g.lineWidth = 1.5; });
    } else if (m.type === 'color' && g2.r >= 0 && g2.px != null) {
      dot(toView(g2.px * W, g2.py * H), 6, 'rgb(' + g2.r + ',' + g2.g + ',' + g2.b + ')');
    }
    if (brushOn() && ED.mouse) {
      var r = ED.brush.size * Math.max(W, H) * VIEW.s;
      g.beginPath(); g.arc(ED.mouse.vx, ED.mouse.vy, r, 0, Math.PI * 2); g.stroke();
      g.setLineDash([3, 3]); g.beginPath(); g.arc(ED.mouse.vx, ED.mouse.vy, r * (1 - ED.brush.feather / 100 * 0.9), 0, Math.PI * 2); g.stroke(); g.setLineDash([]);
      g.font = 'bold 13px sans-serif'; g.fillStyle = '#fff';
      g.fillText(ED.mtool === 'erase' || ED.mouse.alt ? '−' : '+', ED.mouse.vx - 4, ED.mouse.vy + 4);
    }
    g.restore();
  }
  // ---- pincel fluido: cada movimiento pinta sólo el tramo nuevo sobre la máscara ya calculada y recalcula
  // sólo ese rectángulo de la foto (CPU) o de la textura (GPU). Lo mismo que recalcularlo todo, pero en ~1–3 ms.
  function paintPre(X) {
    var sz = mpSize(), act = activeMasks();
    return { sz: sz, act: act, ak: alphaKey(X, sz.w, sz.h), lk: layerKey(X), sk: stackKey(act, sz), ok: maskKey(X.m) + sz.w + 'x' + sz.h + (ED.N ? 'N' : '') };
  }
  function paintTail(X, stroke, state, pre) {
    var sz = pre.sz, w = sz.w, h = sz.h, S = MP.sizes[w + 'x' + h], c = S && S.masks[X.uid];
    var cur = mpSize();
    if (!c || c.key !== pre.ak || cur.w !== w || cur.h !== h) { LM.strokeRun(null, stroke, w, h, null, state); return; }   // sin caché: se recalcula entero al dibujar
    var rect = LM.strokeRun(c.a, stroke, w, h, S.src, state) || [0, 0, 0, 0];
    var ak = alphaKey(X, w, h); c.key = ak;
    var rw = rect[2] - rect[0], rh = rect[3] - rect[1], i, y, q;
    // superposición roja
    if (MP.over && MP.overKey === pre.ok) {
      if (rw > 0 && rh > 0) {
        var og = MP.over.getContext('2d'), od = og.createImageData(rw, rh), D = od.data;
        for (y = rect[1], q = 0; y < rect[3]; y++) for (i = y * w + rect[0]; i < y * w + rect[2]; i++, q += 4) { D[q] = 255; D[q + 1] = 32; D[q + 2] = 32; D[q + 3] = c.a[i] * 140; }
        og.putImageData(od, rect[0], rect[1]);
      }
      MP.overKey = maskKey(X.m) + w + 'x' + h + (ED.N ? 'N' : '');
    }
    // GPU: sólo el rectángulo de la textura; el cuadro se vuelve a dibujar entero (es instantáneo)
    if (MP.engine === 'gpu') { if (GPUS.g && !GPUS.off) GPUS.g.updateMask(X.uid, pre.ak, ak, c.a, rect); return; }
    // CPU: la pila de capas guardada, recalculada sólo en el rectángulo
    var ord = pre.act.slice().reverse(), st = S.stack, k0 = '', at = -1, j;
    if (st.length !== ord.length || MP.key !== pre.sk || !MP.canvas || MP.canvas === (GPUS.g && GPUS.g.canvas)) return;
    for (j = 0; j < ord.length; j++) { if (ord[j] === X) at = j; k0 += ord[j] === X ? pre.lk : layerKey(ord[j]); if (!st[j] || st[j].key !== k0) return; }
    if (at < 0) return;
    var src = S.src, dl = Math.max(ED.doc.w, ED.doc.h);
    k0 = '';
    for (j = 0; j < ord.length; j++) {
      k0 += layerKey(ord[j]);
      if (j >= at && rw > 0 && rh > 0)
        LM.apply(src, w, h, [{ adj: LM.effAdj(ord[j].m), curve: ord[j].m.curve, amount: ord[j].m.amount, a: maskAlpha(ord[j], w, h) }], dl, w / ED.doc.w, S.cache, j ? st[j - 1].out : src, rect, st[j].out);
      st[j].key = k0;
    }
    var out = st[ord.length - 1].out;
    if (rw > 0 && rh > 0) {
      var cg = MP.canvas.getContext('2d'), id = cg.createImageData(rw, rh);
      for (y = rect[1]; y < rect[3]; y++) id.data.set(out.subarray((y * w + rect[0]) * 4, (y * w + rect[2]) * 4), (y - rect[1]) * rw * 4);
      cg.putImageData(id, rect[0], rect[1]);
    }
    MP.key = stackKey(pre.act, sz); MP.out = out;
  }
  function brushOn() { var X = curMask(); return !!X && (ED.mtool === 'add' || ED.mtool === 'erase'); }

  // ---- ratón en modo máscaras
  var mdrag = null;
  function maskDown(e) {
    var X = curMask(), m = toDoc(e);
    if (!X) { status('Primero crea una máscara a la derecha (Sujeto, Fondo, Pincel, Degradado…).', ''); return; }
    var C = comp(X), W = ED.doc.w, H = ED.doc.h, gm = C.geo, pre = snapshot();
    if (brushOn()) {
      pushUndo();
      var st = { mode: (e.altKey || ED.mtool === 'erase') ? 'erase' : 'add', size: ED.brush.size, feather: ED.brush.feather, flow: ED.brush.flow,
        density: ED.brush.density, auto: !!ED.brush.auto, pts: [m.x / W, m.y / H] };
      var pp = paintPre(X);
      X.m.strokes.push(st);
      mdrag = { kind: 'paint', X: X, st: st, run: { k: 0, px: null, py: null } };
      ED.live = true;                                  // mientras pintas: sin histograma ni avisos (se actualizan al soltar)
      paintTail(X, st, mdrag.run, pp);
    } else if (C.type === 'color') {
      var src = mpSrc(MP.sw || 400, MP.sh || 300);
      if (!src) return;
      var px = Math.round(E.clamp(m.x / W, 0, 0.999) * MP.sw), py = Math.round(E.clamp(m.y / H, 0, 0.999) * MP.sh), j = (py * MP.sw + px) * 4;
      pushUndo();
      gm.r = src[j]; gm.g = src[j + 1]; gm.b = src[j + 2]; gm.px = m.x / W; gm.py = m.y / H;
      renderSide(); draw(); return;
    } else if (C.type === 'linear') {
      var a = toView(gm.x0 * W, gm.y0 * H), b = toView(gm.x1 * W, gm.y1 * H);
      if (Math.hypot(a.x - m.vx, a.y - m.vy) < 11) mdrag = { kind: 'p0', X: X, C: C, pre: pre };
      else if (Math.hypot(b.x - m.vx, b.y - m.vy) < 11) mdrag = { kind: 'p1', X: X, C: C, pre: pre };
      else { pushUndo(); gm.x0 = gm.x1 = m.x / W; gm.y0 = gm.y1 = m.y / H; mdrag = { kind: 'p1', X: X, C: C, fresh: true }; }
    } else if (C.type === 'radial') {
      var c = toView(gm.cx * W, gm.cy * H), rx = gm.rx * W * VIEW.s, ry = gm.ry * H * VIEW.s;
      if (Math.hypot(c.x - m.vx, c.y - m.vy) < 12) mdrag = { kind: 'center', X: X, C: C, pre: pre, ox: gm.cx * W - m.x, oy: gm.cy * H - m.y };
      else if (Math.abs(Math.abs(m.vx - c.x) - rx) < 9 && Math.abs(m.vy - c.y) < 9) mdrag = { kind: 'rx', X: X, C: C, pre: pre };
      else if (Math.abs(Math.abs(m.vy - c.y) - ry) < 9 && Math.abs(m.vx - c.x) < 9) mdrag = { kind: 'ry', X: X, C: C, pre: pre };
      else { pushUndo(); gm.cx = m.x / W; gm.cy = m.y / H; gm.rx = 0.01; gm.ry = 0.01; mdrag = { kind: 'new', X: X, C: C, x0: m.x, y0: m.y, fresh: true }; }
    } else {
      status('Esta máscara se calcula sola. Para añadir o quitar zonas usa «+ Añadir» / «− Borrar» con el pincel.', ''); return;
    }
    cv.setPointerCapture(e.pointerId);
    draw();
  }
  function maskMove(e) {
    var m = toDoc(e);
    ED.mouse = { vx: m.vx, vy: m.vy, alt: e.altKey };
    if (!mdrag) { if (brushOn()) draw(); cv.style.cursor = brushOn() ? 'none' : 'crosshair'; return; }
    var gm = mdrag.C ? mdrag.C.geo : null, W = ED.doc.w, H = ED.doc.h;
    if (mdrag.pre) { ED.undo.push(mdrag.pre); ED.redo = []; ED.dirty = true; mdrag.pre = null; }
    if (mdrag.kind === 'paint') {
      var pts = mdrag.st.pts, lx = pts[pts.length - 2] * W, ly = pts[pts.length - 1] * H;
      if (Math.hypot(m.x - lx, m.y - ly) < ED.brush.size * Math.max(W, H) * 0.15) { draw(); return; }
      var pp2 = paintPre(mdrag.X);
      pts.push(m.x / W, m.y / H);
      paintTail(mdrag.X, mdrag.st, mdrag.run, pp2);
    } else if (mdrag.kind === 'p0') { gm.x0 = m.x / W; gm.y0 = m.y / H; }
    else if (mdrag.kind === 'p1') { gm.x1 = m.x / W; gm.y1 = m.y / H; }
    else if (mdrag.kind === 'center') { gm.cx = (m.x + mdrag.ox) / W; gm.cy = (m.y + mdrag.oy) / H; }
    else if (mdrag.kind === 'rx') gm.rx = Math.max(0.005, Math.abs(m.x - gm.cx * W) / W);
    else if (mdrag.kind === 'ry') gm.ry = Math.max(0.005, Math.abs(m.y - gm.cy * H) / H);
    else if (mdrag.kind === 'new') {
      var ex = Math.abs(m.x - mdrag.x0), ey = Math.abs(m.y - mdrag.y0);
      if (e.shiftKey) ex = ey = Math.max(ex, ey);
      gm.rx = Math.max(0.005, ex / W); gm.ry = Math.max(0.005, ey / H);
    }
    draw();
  }
  function maskUp() {
    if (!mdrag) return;
    var d = mdrag; mdrag = null;
    if (d.kind === 'paint') ED.live = false;
    var gm = d.C ? d.C.geo : {}, tp = d.C ? d.C.type : '';
    if (d.fresh && tp === 'linear' && Math.hypot((gm.x1 - gm.x0) * ED.doc.w, (gm.y1 - gm.y0) * ED.doc.h) < 6) { gm.y1 = Math.min(1, gm.y0 + 0.3); }
    if (d.fresh && tp === 'radial' && gm.rx < 0.02 && gm.ry < 0.02) { gm.rx = 0.18; gm.ry = 0.18 * ED.doc.w / ED.doc.h; }
    renderSide(); draw();
  }

  // ---- barra lateral
  var ICONS = {
    global: '<svg viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="16" rx="2" fill="none" stroke="currentColor" stroke-width="2"/><path d="M5 18l5-6 4 4 2-2 3 4z"/></svg>',
    subject: '<svg viewBox="0 0 24 24"><circle cx="12" cy="8" r="4"/><path d="M4 21c0-4.4 3.6-7 8-7s8 2.6 8 7z"/></svg>',
    background: '<svg viewBox="0 0 24 24"><rect x="2" y="3" width="20" height="18" rx="2" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="12" cy="10" r="3"/><path d="M6 21c0-3 2.7-5 6-5s6 2 6 5z"/></svg>',
    brush: '<svg viewBox="0 0 24 24"><path d="M20 3l1 1-9 10-2-2z"/><path d="M9 13c-3 0-4 2-4 4s-2 3-3 3c2 1 8 1 9-3z"/></svg>',
    linear: '<svg viewBox="0 0 24 24"><defs><linearGradient id="lg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient></defs><rect x="3" y="3" width="18" height="18" rx="2" fill="url(#lg)" stroke="currentColor"/></svg>',
    radial: '<svg viewBox="0 0 24 24"><defs><radialGradient id="rg"><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient></defs><circle cx="12" cy="12" r="9" fill="url(#rg)" stroke="currentColor"/></svg>',
    luminance: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="2"/><path d="M12 3a9 9 0 0 1 0 18z"/></svg>',
    color: '<svg viewBox="0 0 24 24"><circle cx="8" cy="9" r="5" fill="#e5484d" opacity=".9"/><circle cx="16" cy="9" r="5" fill="#46a758" opacity=".9"/><circle cx="12" cy="16" r="5" fill="#3e63dd" opacity=".9"/></svg>',
    sky: '<svg viewBox="0 0 24 24"><path d="M7 18a5 5 0 0 1-.6-10A6 6 0 0 1 18 9a4.5 4.5 0 0 1-.5 9z"/></svg>',
    depth: '<svg viewBox="0 0 24 24"><path d="M2 20h20L15 9l-4 6-3-3z" opacity=".55"/><path d="M2 20h9l-3-5z"/><circle cx="18" cy="5" r="2"/></svg>',
    skin: '<svg viewBox="0 0 24 24"><path d="M8 21v-6a2 2 0 0 1 0-4V6a1.5 1.5 0 0 1 3 0v5V4a1.5 1.5 0 0 1 3 0v7V5a1.5 1.5 0 0 1 3 0v8c0 5-2 8-5 8z"/></svg>',
    face: '<svg viewBox="0 0 24 24"><ellipse cx="12" cy="11" rx="7" ry="9" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="9.3" cy="10" r="1.2"/><circle cx="14.7" cy="10" r="1.2"/><path d="M9 15c2 1.6 4 1.6 6 0" fill="none" stroke="currentColor" stroke-width="1.6"/></svg>',
    clothes: '<svg viewBox="0 0 24 24"><path d="M8 3l4 3 4-3 5 4-3 4-2-1v11H8V10l-2 1-3-4z"/></svg>'
  };
  function icon(t) { var i = el('i', { cls: 'micon' }); i.innerHTML = ICONS[t]; return i; }
  function segInfo() { var S = MP.sizes[MP.sw + 'x' + MP.sh]; return (S && S.seg && S.seg.info) || {}; }
  function maskThumb(X) {
    var c = document.createElement('canvas'), w = 40, h = Math.max(16, Math.round(40 * ED.doc.h / ED.doc.w));
    if (h > 40) { w = Math.round(40 * ED.doc.w / ED.doc.h); h = 40; }
    c.width = w; c.height = h; c.className = 'mthumb';
    try {
      var S0 = MP.sizes[MP.sw + 'x' + MP.sh], done0 = S0 && S0.masks[X.uid] && S0.masks[X.uid].key.indexOf(maskKey(X.m)) === 0 ? S0.masks[X.uid].a : null;
      var a = done0 ? LM.resample(done0, MP.sw, MP.sh, w, h) : LM.renderMask(X.m, w, h, { photo: needsPhoto(X.m) ? (function () { var s = document.createElement('canvas'); s.width = w; s.height = h; var q = s.getContext('2d'); if (ED.img) q.drawImage(ED.img, 0, 0, w, h); return q.getImageData(0, 0, w, h).data; })() : null,
        subject: ED.N ? { a: ED.N.m, w: ED.N.w, h: ED.N.h } : null });
      var q2 = c.getContext('2d'), id = q2.createImageData(w, h);
      for (var i = 0; i < a.length; i++) { var v = a[i] * 255; id.data[i * 4] = id.data[i * 4 + 1] = id.data[i * 4 + 2] = v; id.data[i * 4 + 3] = 255; }
      q2.putImageData(id, 0, 0);
    } catch (e) { /* miniatura opcional */ }
    return c;
  }
  function renderMasks(side) {
    if (!histo) { histo = el('canvas', { cls: 'histo' }); }
    side.appendChild(histo); histoKey = '';
    side.appendChild(el('h3', { text: 'Crear nueva máscara' }));
    var tiles = ['subject', 'sky', 'background'].filter(typeOK);
    side.appendChild(el('div', { cls: 'grid3 mtiles' + (tiles.length === 1 ? ' one' : '') }, tiles.map(function (t) {
      return el('button', { cls: 'btn mtile', title: LM.TYPES[t].hint, onclick: function () { addMask(t); } }, [icon(t), LM.TYPES[t].name]);
    })));
    var people = ['face', 'skin', 'clothes'].filter(typeOK);
    if (people.length) side.appendChild(el('div', { cls: 'mpeople' }, [el('span', { text: 'Persona:' })].concat(people.map(function (t) {
      return el('button', { cls: 'btn', title: LM.TYPES[t].hint, onclick: function () { addMask(t); } }, [icon(t), LM.TYPES[t].name]);
    }))));
    var rows = el('div', { cls: 'mrows' });
    ['global', 'brush', 'linear', 'radial', 'luminance', 'color', 'depth'].filter(typeOK).forEach(function (t) {
      rows.appendChild(el('button', { cls: 'mrow', title: LM.TYPES[t].hint, onclick: function () { addMask(t); } }, [icon(t), LM.TYPES[t].name]));
    });
    side.appendChild(rows);
    var recs = LM.RECIPES.filter(function (r) { return r.masks.every(function (q) { return typeOK(q.type); }); });
    if (recs.length) {
      side.appendChild(el('h3', { text: 'Recetas (varias máscaras de un clic)' }));
      side.appendChild(el('div', { cls: 'chips' }, recs.map(function (r) { return el('button', { text: r.name, title: r.hint, onclick: function () { addRecipe(r); } }); })));
    }
    if (!ED.masks.length) { side.appendChild(el('p', { cls: 'note', text: 'Cada máscara lleva sus propios ajustes de luz, color y textura, como en Lightroom.' })); return; }
    side.appendChild(el('h3', { text: 'Máscaras (' + ED.masks.length + ')' }));
    var list = el('div', { cls: 'elist' });
    ED.masks.forEach(function (X) {
      list.appendChild(el('div', { cls: 'layer mlayer' + (X.uid === ED.msel ? ' sel' : '') }, [
        el('button', { cls: 'eye', text: X.m.visible !== false ? '●' : '○', title: 'Mostrar / ocultar el efecto', onclick: function () { pushUndo(); X.m.visible = X.m.visible === false; renderSide(); draw(); } }),
        maskThumb(X),
        el('div', { cls: 'nm', onclick: function () { ED.msel = X.uid; ED.mpart = -1; ED.mtool = X.m.type === 'brush' ? 'add' : null; renderSide(); draw(); } }, [X.m.name,
          el('small', { text: LM.TYPES[X.m.type].name + (X.m.parts.length ? ' + ' + X.m.parts.length + ' componente(s)' : '') + (X.m.invert ? ' · invertida' : '') +
            (X.m.strokes.length ? ' · ' + X.m.strokes.length + ' trazo(s)' : '') + (X.m.amount !== 100 ? ' · ' + X.m.amount + '%' : '') + (X.id == null ? ' · nueva' : '') })])]));
    });
    side.appendChild(list);
    var X = curMask();
    if (X) renderMaskSel(side, X);
  }
  function renderMaskSel(side, X) {
    var m = X.m, C = comp(X), gm = C.geo;
    var name = el('input', { type: 'text', value: m.name });
    name.addEventListener('change', function () { var n = name.value.trim().toUpperCase(); if (!n) { name.value = m.name; return; } pushUndo(); m.name = n; renderSide(); });
    side.appendChild(name);
    var ov = el('input', { type: 'checkbox' }); ov.checked = ED.moverlay;
    ov.addEventListener('change', function () { ED.moverlay = ov.checked; draw(); });
    var inv = el('input', { type: 'checkbox' }); inv.checked = !!C.invert;
    inv.addEventListener('change', function () { pushUndo(); C.invert = inv.checked; renderSide(); draw(); });
    side.appendChild(el('div', { cls: 'row' }, [el('label', { cls: 'chk' }, [ov, 'Superposición (O)']), el('label', { cls: 'chk' }, [inv, 'Invertir' + (ED.mpart >= 0 ? ' componente' : '')])]));
    renderParts(side, X);
    if (needsSubject(m) && ED.subj !== 'ok') side.appendChild(el('p', { cls: 'note', text: ED.subj === 'loading' ? 'Detectando al sujeto…' : ED.subj === 'err' ? ED.subjErr : 'Falta detectar al sujeto.' }));
    if (brushOn()) {
      side.appendChild(el('div', { cls: 'row' }, [
        el('button', { cls: 'btn grow' + (ED.mtool === 'add' ? ' on' : ''), text: 'Pintar', onclick: function () { ED.mtool = 'add'; renderSide(); } }),
        el('button', { cls: 'btn grow' + (ED.mtool === 'erase' ? ' on' : ''), text: 'Borrar (Alt)', onclick: function () { ED.mtool = 'erase'; renderSide(); } }),
        el('button', { cls: 'btn', text: '✓', title: 'Terminar con el pincel (B)', onclick: function () { ED.mtool = null; renderSide(); draw(); } })]));
      side.appendChild(slider('Tamaño del pincel', { min: 0.005, max: 0.25, step: 0.005, get: function () { return ED.brush.size; }, set: function (v) { ED.brush.size = v; }, fmt: function (v) { return Math.round(v * Math.max(ED.doc.w, ED.doc.h)) + ' px'; }, noUndo: true }));
      side.appendChild(slider('Difuminar', { min: 0, max: 100, get: function () { return ED.brush.feather; }, set: function (v) { ED.brush.feather = v; }, fmt: pct, noUndo: true }));
      side.appendChild(slider('Flujo', { min: 5, max: 100, get: function () { return ED.brush.flow; }, set: function (v) { ED.brush.flow = v; }, fmt: pct, noUndo: true }));
      side.appendChild(slider('Densidad', { min: 5, max: 100, get: function () { return ED.brush.density; }, set: function (v) { ED.brush.density = v; }, fmt: pct, noUndo: true }));
      var au = el('input', { type: 'checkbox' }); au.checked = !!ED.brush.auto;
      au.addEventListener('change', function () { ED.brush.auto = au.checked; });
      side.appendChild(el('label', { cls: 'chk', title: 'El pincel sólo pinta donde el color se parece al del centro: no se sale de la piel, la ropa o el cielo.' }, [au, 'Máscara automática (respeta los bordes)']));
      if (m.strokes.length) side.appendChild(el('button', { cls: 'btn', text: 'Quitar trazos (' + m.strokes.length + ')', onclick: function () { pushUndo(); m.strokes = []; renderSide(); draw(); } }));
    }
    if (C.type === 'radial') side.appendChild(slider('Difuminar degradado', { min: 1, max: 100, get: function () { return gm.feather; }, set: function (v) { gm.feather = v; }, fmt: pct }));
    if (C.type === 'luminance') {
      side.appendChild(slider('Desde (brillo)', { min: 0, max: 100, get: function () { return gm.lo; }, set: function (v) { gm.lo = Math.min(v, gm.hi); }, fmt: pct }));
      side.appendChild(slider('Hasta (brillo)', { min: 0, max: 100, get: function () { return gm.hi; }, set: function (v) { gm.hi = Math.max(v, gm.lo); }, fmt: pct }));
      side.appendChild(slider('Suavidad', { min: 0, max: 100, get: function () { return gm.smooth; }, set: function (v) { gm.smooth = v; }, fmt: pct }));
    }
    if (C.type === 'subject' || C.type === 'background') side.appendChild(slider('Refinar bordes', { min: 0, max: 100, get: function () { return gm.refine || 0; }, set: function (v) { gm.refine = v; }, fmt: pct }));
    if (C.type === 'depth') {
      side.appendChild(slider('Desde (cerca)', { min: 0, max: 100, get: function () { return gm.near; }, set: function (v) { gm.near = Math.min(v, gm.far); }, fmt: pct }));
      side.appendChild(slider('Hasta (lejos)', { min: 0, max: 100, get: function () { return gm.far; }, set: function (v) { gm.far = Math.max(v, gm.near); }, fmt: pct }));
      side.appendChild(slider('Suavidad', { min: 0, max: 100, get: function () { return gm.smooth; }, set: function (v) { gm.smooth = v; }, fmt: pct }));
      side.appendChild(el('p', { cls: 'note', text: 'Profundidad estimada: tu foto no trae datos de distancia, así que LUMEN la calcula (sujeto = cerca, cielo = lejos, lo desenfocado y lo alto = más lejos). Activa la superposición (O) para ver qué toma.' }));
    }
    var sinfo = segInfo();
    if (LM.SEG_TYPES[C.type] && sinfo[C.type] === 'none') side.appendChild(el('p', { cls: 'note', text:
      { sky: 'No encontré cielo en esta foto (zona lisa y clara o azul unida al borde de arriba).', skin: 'No encontré piel en el sujeto.', face: 'No encontré un rostro (zona de piel arriba del sujeto).', clothes: 'No encontré piel en el sujeto para separarla de la ropa.' }[C.type] || '' }));
    if (C.type === 'color') {
      side.appendChild(el('div', { cls: 'row' }, [el('i', { cls: 'swatchbig', style: 'width:26px;height:26px;background:' + (gm.r >= 0 ? 'rgb(' + gm.r + ',' + gm.g + ',' + gm.b + ')' : 'repeating-linear-gradient(45deg,#333 0 4px,#555 4px 8px)') }),
        el('span', { cls: 'note', text: gm.r >= 0 ? ' Color elegido. Clic en la foto para cambiarlo.' : ' Haz clic en la foto sobre el color.' })]));
      side.appendChild(slider('Tolerancia', { min: 1, max: 100, get: function () { return gm.tol; }, set: function (v) { gm.tol = v; }, fmt: pct }));
    }
    side.appendChild(slider('Cantidad', { min: 0, max: 200, cls: 'lr', def: 100, get: function () { return m.amount; }, set: function (v) { m.amount = v; }, fmt: pct }));
    // ajustes: Luz / Color / Efectos
    var TRACK = { temp: 'lr-temp', tint: 'lr-tint', exposure: 'lr-exp', saturation: 'lr-sat', vibrance: 'lr-sat' };
    var sec = '';
    LM.ADJ.forEach(function (a) {
      if (a[5] !== sec) { sec = a[5]; side.appendChild(el('h3', { text: sec })); }
      var k = a[0];
      side.appendChild(slider(a[1], { min: a[2], max: a[3], step: a[4], cls: TRACK[k] || 'lr', def: 0,
        get: function () { return m.adj[k] || 0; }, set: function (v) { m.adj[k] = v; },
        fmt: function (v) { return k === 'exposure' ? (v > 0 ? '+' : '') + Number(v).toFixed(2) : (v > 0 ? '+' : '') + Math.round(v); } }));
    });
    side.appendChild(el('h3', { text: 'Curva de puntos' }));
    side.appendChild(curveEditor(m));
    side.appendChild(el('div', { cls: 'row' }, [
      el('button', { cls: 'btn grow', text: 'Restablecer', onclick: function () { pushUndo(); m.adj = LM.neutralAdj(); m.amount = 100; m.curve = LM.newCurve(); renderSide(); draw(); } }),
      el('button', { cls: 'btn grow', text: 'Duplicar', onclick: function () {
        pushUndo(); var c = LM.clone(m); c.name = maskName(m.name + ' COPIA'); var N = { uid: ED.nextUid++, id: null, m: c }; ED.masks.unshift(N); ED.msel = N.uid; renderSide(); draw(); } }),
      el('button', { cls: 'btn danger grow', text: 'Borrar', onclick: removeMask })]));
  }

  // Componentes de la máscara (como «Añadir / Restar» de Lightroom): la forma principal + los que sumes, restes o cruces.
  var OPS = { add: ['+', 'Añadir'], sub: ['−', 'Restar'], inter: ['∩', 'Intersecar'] };
  function renderParts(side, X) {
    var m = X.m, box = el('div', { cls: 'mparts' });
    function row(label, idx, op) {
      var on = ED.mpart === idx;
      var kids = [el('span', { cls: 'mop', text: op ? OPS[op][0] : '●' }), icon(idx < 0 ? m.type : m.parts[idx].type), el('span', { cls: 'grow', text: label })];
      if (idx >= 0) kids.push(el('button', { cls: 'mx', text: '×', title: 'Quitar componente', onclick: function (ev) {
        ev.stopPropagation(); pushUndo(); m.parts.splice(idx, 1); ED.mpart = -1; renderSide(); draw(); } }));
      box.appendChild(el('div', { cls: 'mpart' + (on ? ' sel' : ''), title: 'Clic para editar esta forma', onclick: function () { ED.mpart = idx; ED.mtool = null; renderSide(); draw(); } }, kids));
    }
    row(LM.TYPES[m.type].name + (m.invert ? ' (invertida)' : ''), -1, null);
    m.parts.forEach(function (pt, i) { row(OPS[pt.op][1] + ': ' + LM.TYPES[pt.type].name + (pt.invert ? ' (invertida)' : ''), i, pt.op); });
    var sel = el('select', { title: 'Añade, resta o cruza otra forma con esta máscara' });
    sel.appendChild(el('option', { value: '', text: 'Añadir / Restar / Intersecar…' }));
    ['add', 'sub', 'inter'].forEach(function (op) {
      var g2 = document.createElement('optgroup'); g2.label = OPS[op][1];
      if (op !== 'inter') g2.appendChild(el('option', { value: op + ':brush', text: OPS[op][0] + ' Pincel' + (op === 'sub' ? ' (borrar pintando)' : ' (pintar)') }));
      ['subject', 'sky', 'background', 'face', 'skin', 'clothes', 'linear', 'radial', 'luminance', 'color', 'depth', 'global'].forEach(function (t) {
        if ((op === 'add' && t === 'global') || !typeOK(t)) return;
        g2.appendChild(el('option', { value: op + ':' + t, text: OPS[op][0] + ' ' + LM.TYPES[t].name }));
      });
      sel.appendChild(g2);
    });
    sel.addEventListener('change', function () {
      var v = sel.value.split(':'); if (v.length !== 2) return;
      if (v[1] === 'brush') { ED.mpart = -1; ED.mtool = v[0] === 'sub' ? 'erase' : 'add'; renderSide(); draw(); status(ED.mtool === 'erase' ? 'Pincel: borra pintando sobre la foto (B = salir).' : 'Pincel: pinta sobre la foto para añadir (Alt = borrar, B = salir).', 'ok'); return; }
      addPart(v[1], v[0]);
    });
    box.appendChild(sel);
    side.appendChild(box);
  }
  // Curva de puntos por máscara: RGB y cada canal. Clic = punto nuevo, arrastrar = mover, doble clic o sacarlo = borrar.
  function curveEditor(m) {
    var wrap = el('div', { cls: 'mcurve' }), tabs = el('div', { cls: 'row' });
    var C = el('canvas', { cls: 'curvecv' }), W = 248, H = 180, dpr = window.devicePixelRatio || 1;
    C.width = W * dpr; C.height = H * dpr; C.style.width = W + 'px'; C.style.height = H + 'px';
    var COL = { rgb: '#ddd', r: '#e5484d', g: '#46a758', b: '#3e63dd' };
    ['rgb', 'r', 'g', 'b'].forEach(function (k) {
      tabs.appendChild(el('button', { cls: 'btn grow' + (ED.mcurve === k ? ' on' : ''), text: k.toUpperCase(), onclick: function () { ED.mcurve = k; renderSide(); } }));
    });
    function pts() { return m.curve[ED.mcurve]; }
    function toC(p) { return { x: 6 + p[0] / 255 * (W - 12), y: H - 6 - p[1] / 255 * (H - 12) }; }
    function fromC(x, y) { return [Math.round(E.clamp((x - 6) / (W - 12), 0, 1) * 255), Math.round(E.clamp((H - 6 - y) / (H - 12), 0, 1) * 255)]; }
    function paintC() {
      var q = C.getContext('2d'); q.setTransform(dpr, 0, 0, dpr, 0, 0);
      q.fillStyle = '#15171b'; q.fillRect(0, 0, W, H);
      if (MP.out) {
        var h = LM.histogram(MP.out, MP.out.length / 4).g, mx = 1, i;
        for (i = 2; i < 254; i++) mx = Math.max(mx, h[i]);
        q.fillStyle = 'rgba(255,255,255,.08)'; q.beginPath(); q.moveTo(6, H - 6);
        for (i = 0; i < 256; i++) q.lineTo(6 + i / 255 * (W - 12), H - 6 - Math.min(1, h[i] / mx) * (H - 12));
        q.lineTo(W - 6, H - 6); q.fill();
      }
      q.strokeStyle = 'rgba(255,255,255,.1)'; q.lineWidth = 1;
      for (var k = 1; k < 4; k++) { var gx = 6 + k / 4 * (W - 12), gy = 6 + k / 4 * (H - 12); q.beginPath(); q.moveTo(gx, 6); q.lineTo(gx, H - 6); q.moveTo(6, gy); q.lineTo(W - 6, gy); q.stroke(); }
      q.beginPath(); q.moveTo(6, H - 6); q.lineTo(W - 6, 6); q.stroke();
      var L = LM.curveLUT(pts());
      q.strokeStyle = COL[ED.mcurve]; q.lineWidth = 2; q.beginPath();
      for (var x = 0; x < 256; x++) { var c = toC([x, L[x]]); if (x) q.lineTo(c.x, c.y); else q.moveTo(c.x, c.y); }
      q.stroke();
      pts().forEach(function (p) { var c = toC(p); q.beginPath(); q.arc(c.x, c.y, 4.5, 0, Math.PI * 2); q.fillStyle = '#fff'; q.fill(); q.strokeStyle = '#000'; q.lineWidth = 1; q.stroke(); });
    }
    var dragI = -1;
    function at(e) { var r = C.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; }
    C.addEventListener('pointerdown', function (e) {
      var p = at(e), P = pts(), best = -1, bd = 10;
      P.forEach(function (q, i) { var c = toC(q), d = Math.hypot(c.x - p.x, c.y - p.y); if (d < bd) { bd = d; best = i; } });
      pushUndo();
      if (best < 0) {
        var np = fromC(p.x, p.y);
        if (P.some(function (q) { return Math.abs(q[0] - np[0]) < 4; })) return;
        P.push(np); P.sort(function (a, b) { return a[0] - b[0]; }); best = P.indexOf(np);
      }
      dragI = best; C.setPointerCapture(e.pointerId); paintC(); draw();
    });
    C.addEventListener('pointermove', function (e) {
      if (dragI < 0) return;
      var p = at(e), P = pts(), np = fromC(p.x, p.y), last = P.length - 1;
      if (dragI > 0 && dragI < last && (p.y < -24 || p.y > H + 24)) { P.splice(dragI, 1); dragI = -1; paintC(); draw(); return; }   // sacarlo = borrar
      if (dragI === 0) np[0] = Math.min(np[0], P[1][0] - 4);
      else if (dragI === last) np[0] = Math.max(np[0], P[last - 1][0] + 4);
      else np[0] = E.clamp(np[0], P[dragI - 1][0] + 4, P[dragI + 1][0] - 4);
      P[dragI] = np; paintC(); draw();
    });
    C.addEventListener('pointerup', function () { if (dragI >= 0) { dragI = -1; renderSide(); } });
    C.addEventListener('dblclick', function (e) {
      var p = at(e), P = pts();
      for (var i = 1; i < P.length - 1; i++) { var c = toC(P[i]); if (Math.hypot(c.x - p.x, c.y - p.y) < 10) { pushUndo(); P.splice(i, 1); paintC(); draw(); return; } }
    });
    wrap.appendChild(tabs); wrap.appendChild(C);
    wrap.appendChild(el('div', { cls: 'row' }, [
      el('span', { cls: 'note grow', text: 'Clic: punto · arrastra · doble clic: quitar' }),
      el('button', { cls: 'btn', text: 'Recta', title: 'Deja este canal sin curva', onclick: function () { pushUndo(); m.curve[ED.mcurve] = [[0, 0], [255, 255]]; renderSide(); draw(); } })]));
    setTimeout(paintC, 0);
    return wrap;
  }

  // ---- Photoshop: máscaras al aplicar
  function maskCfg(X, png, longSide) {
    var a = LM.effAdj(X.m), R = LM.radii(longSide);
    return { name: X.m.name, mask: png, visible: X.m.visible !== false, curves: LM.curvesNeutral(a, X.m.curve) ? null : LM.channelLUTs(a, X.m.curve, X.m.amount),
      vibrance: a.vibrance || 0, saturation: a.saturation || 0, texture: a.texture || 0, clarity: a.clarity || 0,
      sharpness: a.sharpness || 0, noise: a.noise || 0, rSharp: R.sharpness, rNoise: R.noise,
      rTexture: R.texture, rClarity: R.clarity, params: JSON.stringify(X.m) };
  }
  // Prepara a resolución de salida (hasta 3000 px) la foto y el sujeto si alguna máscara los necesita.
  function maskOutputCtx(list) {
    var long = Math.max(ED.doc.w, ED.doc.h), k = Math.min(1, 3000 / long);
    var W = Math.max(8, Math.round(ED.doc.w * k)), H = Math.max(8, Math.round(ED.doc.h * k)), ctx = { W: W, H: H, photo: null, subject: null };
    var chain = Promise.resolve();
    if (list.some(function (X) { return needsPhoto(X.m); })) chain = chain.then(function () {
      var f = path.join(os.tmpdir(), 'lumen_mask_photo.jpg').replace(/\\/g, '/');
      return jsx('lumen_preview', [f, Math.max(W, H), 'true']).then(function () { return loadImage(f, 'image/jpeg'); }).then(function (img) {
        var c = document.createElement('canvas'); c.width = W; c.height = H; var q = c.getContext('2d'); q.drawImage(img, 0, 0, W, H);
        ctx.photo = q.getImageData(0, 0, W, H).data;
      });
    });
    if (list.some(function (X) { return needsSubject(X.m); })) chain = chain.then(function () {
      var f = path.join(os.tmpdir(), 'lumen_mask_subject.png').replace(/\\/g, '/');
      return jsx('lumen_subjectmap', [f, Math.max(W, H)]).then(function () { return loadImage(f, 'image/png'); }).then(function (img) {
        var w = img.naturalWidth, h = img.naturalHeight, c = document.createElement('canvas'); c.width = w; c.height = h;
        var q = c.getContext('2d'); q.drawImage(img, 0, 0); var d = q.getImageData(0, 0, w, h).data, a = new Float32Array(w * h);
        for (var i = 0; i < a.length; i++) a[i] = d[i * 4] / 255;
        ctx.subject = { a: a, w: w, h: h };
      });
    });
    return chain.then(function () { return ctx; });
  }
  function writeMaskPNG(X, ctx) {
    var a = LM.renderMask(X.m, ctx.W, ctx.H, ctx);
    var f = path.join(os.tmpdir(), 'lumen_mask_' + Date.now() + '_' + Math.floor(Math.random() * 1e6) + '.png');
    fs.writeFileSync(f, E.encodeGrayPNG(LM.toBytes(a), ctx.W, ctx.H, zlib));
    return f.replace(/\\/g, '/');
  }

  // ------------------------------------------------------------------ Photoshop: cargar y aplicar
  function load() {
    return run(HOST ? 'Abriendo la foto' : 'Leyendo Photoshop', function () {
      return jsx('lumen_list').then(function (r) {
        if (!r.open) throw new Error('Abre una foto en Photoshop y pulsa ↻.');
        ED.doc = { name: r.name, w: r.w, h: r.h };
        ED.dim = r.scene && r.scene.relight && r.scene.visible ? (r.scene.dim || 0) : 0;
        ED.detail = ED.detail0 = (r.scene && r.scene.detail) || 0;
        ED.detailRadius = ED.radius0 = (r.scene && r.scene.detailRadius) || 3;
        $('docName').textContent = r.name + ' · ' + r.w + '×' + r.h;
        ED.lights = []; ED.orig = {}; ED.deleted = []; ED.undo = []; ED.redo = []; ED.dirty = false; cache = {}; schCache = {};
        if (!ED.doc0 || ED.doc0 !== r.name + r.w + 'x' + r.h) { ED.N = ED.Np = null; ED.subj = 'none'; }
        ED.doc0 = r.name + r.w + 'x' + r.h;
        r.lights.forEach(function (l) {
          var p = null;
          try { p = l.params ? JSON.parse(l.params) : null; } catch (e) { p = null; }
          if (!p) p = E.newLight('painted', { name: l.name });
          p.name = l.name; p.visible = l.visible;
          if (l.corners && editable(p)) E.fromCorners(p, l.corners, r.w, r.h);   // pudo moverse en Photoshop
          var before = JSON.stringify(p);
          var recreate = isSch(p) && upgradeSch(p);          // si cambia, al aplicar se rehace con el modo nuevo
          ED.lights.push({ uid: ED.nextUid++, id: l.id, p: p, recreate: recreate && !isShadowSch(p) });
          ED.orig[l.id] = before;
          if (before !== JSON.stringify(p)) ED.dirty = true;
        });
        ED.sel = ED.lights.length ? ED.lights[0].uid : null;
        ED.masks = []; ED.morig = {}; ED.mdeleted = []; mpReset();
        (r.masks || []).forEach(function (x) {
          var m = null;
          try { m = x.params ? JSON.parse(x.params) : null; } catch (e) { m = null; }
          if (!m || !LM.TYPES[m.type]) return;                       // grupo sin datos del editor: se deja como está
          LM.normalize(m); m.name = x.name; m.visible = x.visible;
          ED.masks.push({ uid: ED.nextUid++, id: x.id, m: m });
          ED.morig[x.id] = JSON.stringify(m);
        });
        // revelado (estilo Lightroom): las máscaras viven en el XMP de la capa «LUMEN · REVELADO»
        ED.devId = null;
        if (r.develop) {
          try {
            var dp = JSON.parse(r.develop.params || '{}');
            (dp.masks || []).forEach(function (m) { if (!m || !LM.TYPES[m.type]) return; LM.normalize(m); ED.masks.push({ uid: ED.nextUid++, id: null, m: m }); });
            ED.devId = r.develop.id;
          } catch (e) { /* capa sin datos del editor */ }
        }
        ED.devSig0 = devSig();
        if (r.develop && !ED.lights.length && ED.mode !== 'masks') setMode('masks');
        ED.msel = ED.masks.length ? ED.masks[0].uid : null;
        ED.schSig0 = JSON.stringify(schInputs());
        if (ED.lights.some(function (L) { return isSch(L.p); }) && ED.mode === 'free') ED.mode = 'scheme';
        renderSide(); draw();
        return loadPhoto().then(function (msg) {
          if ((ED.mode === 'scheme' || ED.masks.some(function (X) { return needsSubject(X.m); })) && !ED.N) setTimeout(function () { detectSubject(); }, 0);
          return msg;
        });
      });
    });
  }
  function loadPhoto() {
    if (!fs) return 'Sin Node: no se pudo leer la foto.';
    var f = path.join(os.tmpdir(), 'lumen_editor.jpg').replace(/\\/g, '/');
    var side = Math.min(2400, Math.max(1200, Math.round(Math.max(screen.width, screen.height) * (window.devicePixelRatio || 1))));
    return jsx('lumen_preview', [f, side, 'true']).then(function () {
      return new Promise(function (resolve) {
        var img = new Image();
        img.onload = function () { ED.img = img; draw(); resolve('Listo. Haz clic (o clic y arrastra) sobre la foto para poner una luz.'); };
        img.onerror = function () { resolve('No se pudo cargar la foto; puedes trabajar igual sobre el fondo gris.'); };
        lumaCache = null; rgbCache = null; schCache = {}; mpReset();
        try { img.src = 'data:image/jpeg;base64,' + fs.readFileSync(f).toString('base64'); }
        catch (e) { img.src = 'file:///' + f.replace(/^\//, '') + '?t=' + Date.now(); }
      });
    });
  }
  function writeTile(p) {
    if (!fs) throw new Error('El editor necesita Node (CEP) para crear las formas de luz.');
    var t;
    if (isSch(p)) {
      if (!ED.N) throw new Error('Para aplicar el esquema hace falta detectar al sujeto: abre «Esquema de estudio».');
      var pix = SC.renderAlpha(p, schInputs(), ED.N), N = ED.N;
      // esquinas casi invisibles: la tesela ocupa siempre la foto completa al colocarla
      [0, N.w - 1, (N.h - 1) * N.w, N.h * N.w - 1].forEach(function (i) { if (!pix[i]) pix[i] = 1; });
      t = { pix: pix, w: N.w, h: N.h, tw: ED.doc.w, th: ED.doc.h };
    } else t = E.renderTile(p, 1024, ED.doc.w, ED.doc.h);
    var f = path.join(os.tmpdir(), 'lumen_' + Date.now() + '_' + Math.floor(Math.random() * 1e6) + '.png');
    fs.writeFileSync(f, E.encodeAlphaPNG(t.pix, t.w, t.h, zlib));
    return { path: f.replace(/\\/g, '/'), tw: t.tw, th: t.th };
  }
  function cfgFor(p, withShape) {
    var c = { name: p.name, hex: E.rgbToHex(E.fillColor(p)), blend: E.BLENDS[p.blend].ps, opacity: Math.round(Math.min(100, p.intensity)),
      visible: p.visible !== false, painted: false, params: JSON.stringify(p), exposure: isSch(p) && !isShadowSch(p) };
    if (withShape) {
      var t = writeTile(p);
      c.tile = t.path; c.tw = t.tw; c.th = t.th; c.cx = p.x * ED.doc.w; c.cy = p.y * ED.doc.h; c.angle = p.angle;
    }
    return c;
  }
  // ¿Cambió algo que exige rehacer la forma (y no sólo color, intensidad, modo o nombre)?
  function shapeChanged(a, b) {
    var keys = ['x', 'y', 'size', 'aspect', 'angle', 'softness', 'falloff', 'distance', 'focus', 'modifier', 'barn', 'type', 'sch'];
    for (var i = 0; i < keys.length; i++) if (JSON.stringify(a[keys[i]]) !== JSON.stringify(b[keys[i]])) return true;
    return (a.intensity > 100 || b.intensity > 100) && a.intensity !== b.intensity;
  }
  function devSig() { return JSON.stringify(ED.masks.filter(function (X) { return X.id == null; }).map(function (X) { return X.m; })); }
  function apply() {
    if (!ED.doc || busy) return;
    if (HOST) { run('Guardando la foto', function () { return HOST.save(renderFinal).then(function (msg) { ED.dirty = false; return msg; }); }); return; }
    // Revelado: las máscaras se calculan aquí y salen como una foto (capa o documento nuevo), no como grupos.
    var dev = ED.moutput !== 'groups';
    var runDev = dev && (ED.mode === 'masks' || devSig() !== ED.devSig0 || ED.masks.some(function (X) { return X.id != null; }) || ED.mdeleted.length > 0);
    var todo = [], schMoved = JSON.stringify(schInputs()) !== ED.schSig0;
    ED.deleted.forEach(function (id) { todo.push({ kind: 'delete', id: id }); });
    // de abajo hacia arriba, para que las nuevas queden en el mismo orden que en la lista
    ED.lights.slice().reverse().forEach(function (L) {
      if (L.id != null && L.recreate) { todo.push({ kind: 'delete', id: L.id }); L.id = null; L.recreate = false; }
      if (L.id == null) { todo.push({ kind: 'create', L: L }); return; }
      var now = JSON.stringify(L.p);
      if (isShadowSch(L.p) && schMoved) { todo.push({ kind: 'reshape', L: L }); return; }   // las sombras siguen a las luces
      if (now === ED.orig[L.id]) return;
      todo.push({ kind: (editable(L.p) || isSch(L.p)) && shapeChanged(JSON.parse(ED.orig[L.id]), L.p) ? 'reshape' : 'update', L: L });
    });
    // máscaras: borrar, crear, rehacer (si cambió la forma o los ajustes) o sólo mostrar/ocultar
    var mtodo = [];
    ED.mdeleted.forEach(function (id) { mtodo.push({ kind: 'mdelete', id: id }); });
    if (dev) ED.masks.forEach(function (X) { if (X.id != null) { mtodo.push({ kind: 'mdelete', id: X.id, X: X }); } });   // los grupos de antes pasan al revelado
    else ED.masks.forEach(function (X) {
      if (X.id == null) { mtodo.push({ kind: 'mcreate', X: X }); return; }
      var now = JSON.stringify(X.m);
      if (now === ED.morig[X.id]) return;
      var o = JSON.parse(ED.morig[X.id]); o.visible = X.m.visible;
      mtodo.push({ kind: JSON.stringify(o) === now ? 'mvis' : 'mreplace', X: X });
    });
    var bake = ED.output === 'bake' && (ED.lights.some(function (L) { return L.p.visible !== false; }) || (!dev && ED.masks.some(function (X) { return X.m.visible !== false; })));
    if (ED.mode === 'masks') bake = bake && todo.length > 0;     // en Máscaras sólo se hornea si cambiaron las luces (el selector de luces no se ve aquí)
    var detailChanged = ED.detail !== ED.detail0 || (ED.detail > 0 && ED.detailRadius !== ED.radius0);
    if (!todo.length && !mtodo.length && !bake && !detailChanged && !runDev) { close(); return; }
    run('Aplicando ' + (todo.length + mtodo.length) + ' cambio(s) en Photoshop', function () {
      var chain = Promise.resolve(), done = 0, total = todo.length + mtodo.length;
      var render = mtodo.filter(function (t) { return t.kind === 'mcreate' || t.kind === 'mreplace'; }).map(function (t) { return t.X; });
      var mctx = null;
      if (render.length) chain = chain.then(function () {
        status('Preparando las máscaras a resolución final…', 'busy');
        return maskOutputCtx(render).then(function (c) { mctx = c; });
      });
      mtodo.forEach(function (t) {
        chain = chain.then(function () {
          status('Aplicando en Photoshop… ' + (++done) + ' de ' + total, 'busy');
          if (t.kind === 'mdelete') return jsx('lumen_mask_delete', [t.id]).then(function () { if (t.X) { delete ED.morig[t.X.id]; t.X.id = null; } });
          if (t.kind === 'mvis') return jsx('lumen_mask_visible', [t.X.id, t.X.m.visible !== false ? 'true' : 'false']).then(function () { ED.morig[t.X.id] = JSON.stringify(t.X.m); });
          var cfg = maskCfg(t.X, writeMaskPNG(t.X, mctx), Math.max(ED.doc.w, ED.doc.h));
          return jsx('lumen_mask_apply', [JSON.stringify(cfg), t.kind === 'mreplace' ? t.X.id : '']).then(function (r) {
            t.X.id = r.id; ED.morig[r.id] = JSON.stringify(t.X.m);
            if (r.warning) ED.warn = r.warning;
          });
        });
      });
      todo.forEach(function (t) {
        chain = chain.then(function () {
          status('Aplicando en Photoshop… ' + (++done) + ' de ' + total, 'busy');
          if (t.kind === 'delete') return jsx('lumen_delete', [t.id]);
          if (t.kind === 'create') {
            return jsx('lumen_create', [JSON.stringify(cfgFor(t.L.p, true))]).then(function (r) {
              t.L.id = r.id; ED.orig[r.id] = JSON.stringify(t.L.p);
              return t.L.p.visible === false ? jsx('lumen_visible', [r.id, 'false']) : null;
            });
          }
          var call = t.kind === 'reshape' ? jsx('lumen_reshape', [t.L.id, JSON.stringify(cfgFor(t.L.p, true))])
            : jsx('lumen_update', [t.L.id, JSON.stringify(cfgFor(t.L.p, false))]);
          return call.then(function () { ED.orig[t.L.id] = JSON.stringify(t.L.p); });
        });
      });
      if (detailChanged) chain = chain.then(function () {
        status('Aplicando nitidez…', 'busy');
        return jsx('lumen_detail', [ED.detail, ED.detailRadius]).then(function () { ED.detail0 = ED.detail; ED.radius0 = ED.detailRadius; });
      });
      var devMsg = null;
      function devStep() { return exportDevelop().then(function (m) { devMsg = m; }); }
      if (runDev && ED.moutput === 'devlayer') chain = chain.then(devStep);      // antes de hornear: queda debajo de la luz
      if (bake) chain = chain.then(function () {
        status('Combinando la luz con un clon de la foto…', 'busy');
        return jsx('lumen_bake').then(function (r) { ED.baked = r.name; });
      });
      if (runDev && ED.moutput === 'devdoc') chain = chain.then(devStep);        // al final: copia el documento ya terminado
      return chain.then(function () {
        ED.deleted = []; ED.mdeleted = []; ED.dirty = false; ED.schSig0 = JSON.stringify(schInputs());
        notifyPanel();
        setTimeout(close, devMsg ? 1500 : 400);
        if (devMsg) return devMsg + (ED.baked ? ' Luz horneada en «' + ED.baked + '».' : '');
        return ED.baked ? 'Listo: capa «' + ED.baked + '» creada encima de tu foto.' : 'Aplicado en Photoshop.';
      });
    });
  }
  // ---- Revelado a resolución completa (como «Exportar» de Lightroom)
  function loadImageBig(f, mime) {
    return new Promise(function (resolve, reject) {
      var img = new Image(), url = null;
      img.onload = function () { resolve(img); if (url) setTimeout(function () { URL.revokeObjectURL(url); }, 0); };
      img.onerror = function () { reject(new Error('No se pudo leer la foto a resolución completa.')); };
      try { url = URL.createObjectURL(new Blob([fs.readFileSync(f)], { type: mime })); img.src = url; }
      catch (e) { url = null; img.src = 'file:///' + f.replace(/^\//, '') + '?t=' + Date.now(); }
    });
  }
  // Foto final a resolución completa, fuera de Photoshop (app de Android): revelado de las máscaras +
  // oscurecer + luces, con la misma composición que la vista previa. Devuelve un canvas del tamaño de la foto.
  function renderFinal() {
    var act = activeMasks(), f = path.join(os.tmpdir(), 'lumen_final_src'), W, H, c, q;
    status('Leyendo la foto a resolución completa…', 'busy');
    return jsx('lumen_develop_source', [f]).then(function () { return loadImageBig(f, 'image/jpeg'); }).then(function (img) {
      W = img.naturalWidth; H = img.naturalHeight;
      if (W !== ED.doc.w || H !== ED.doc.h) throw new Error('La foto cambió de tamaño (' + W + '×' + H + '): vuelve a abrirla.');
      c = document.createElement('canvas'); c.width = W; c.height = H; q = c.getContext('2d'); q.drawImage(img, 0, 0);
      try { fs.unlinkSync(f); } catch (e) { /* temporal */ }
      if (!act.length) return null;
      var src = q.getImageData(0, 0, W, H).data;
      status('Preparando las máscaras…', 'busy');
      return maskOutputCtx(act).then(function (ctx) {
        var layers = act.slice().reverse().map(function (X) {
          return { adj: LM.effAdj(X.m), curve: X.m.curve, amount: X.m.amount, a: LM.renderMask(X.m, ctx.W, ctx.H, ctx), mw: ctx.W, mh: ctx.H };
        });
        return developFull(src, W, H, layers);
      }).then(function (out) { var id = q.createImageData(W, H); id.data.set(out); q.putImageData(id, 0, 0); });
    }).then(function () {
      if (ED.dim > 0) { q.fillStyle = 'rgba(0,0,0,' + ED.dim / 100 + ')'; q.fillRect(0, 0, W, H); }
      // las luces son suaves: se calculan hasta 2048 px y se amplían con suavizado (como hace Photoshop con el mapa)
      var k = Math.min(1, 2048 / Math.max(W, H)), lw = Math.max(16, Math.round(W * k)), lh = Math.max(16, Math.round(H * k)), n = 0;
      q.imageSmoothingEnabled = true;
      for (var i = ED.lights.length - 1; i >= 0; i--) {
        var L = ED.lights[i];
        if (!L.p.visible || !editable(L.p)) continue;
        status('Pintando las luces… ' + (++n), 'busy');
        q.globalCompositeOperation = COMP[L.p.blend] || 'screen';
        q.drawImage(lightCanvas(L.p, lw, lh), 0, 0, W, H);
        q.globalCompositeOperation = 'source-over';
      }
      return c;
    });
  }
  function developFull(src, W, H, layers) {
    var out = new Uint8ClampedArray(src.length), long = Math.max(W, H), y = 0;
    return new Promise(function (resolve, reject) {
      (function next() {
        try {
          var t0 = Date.now();
          while (y < H && Date.now() - t0 < 200) { var y1 = Math.min(H, y + 512); LM.applyRegion(src, W, H, y, y1, layers, long, out); y = y1; }
          status('Revelando a resolución completa (' + W + '×' + H + ')… ' + Math.round(y / H * 100) + ' %', 'busy');
          if (y < H) setTimeout(next, 0); else resolve(out);
        } catch (e) { reject(e); }
      })();
    });
  }
  function exportDevelop() {
    var act = ED.masks.filter(function (X) { return X.m.visible !== false && !LM.maskNeutral(X.m); });
    // decimales recortados (los trazos del pincel pueden tener miles de puntos): menos datos dentro de la capa
    var params = JSON.stringify({ v: 1, masks: ED.masks.map(function (X) { return X.m; }) }, function (k, v) { return typeof v === 'number' && v % 1 ? Math.round(v * 1e5) / 1e5 : v; });
    var mode = ED.moutput;
    if (!act.length) {
      if (mode === 'devlayer' && ED.devId != null) return jsx('lumen_develop_delete', [ED.devId]).then(function () { ED.devId = null; ED.devSig0 = devSig(); return 'Sin ajustes: se quitó la capa revelada.'; });
      return Promise.reject(new Error('No hay ajustes que exportar: crea una máscara y mueve algún control.'));
    }
    if (!fs) return Promise.reject(new Error('El editor necesita Node (CEP) para revelar la foto.'));
    var f = path.join(os.tmpdir(), 'lumen_develop_src.png').replace(/\\/g, '/'), W, H, src, layers;
    status('Leyendo la foto a resolución completa…', 'busy');
    return jsx('lumen_develop_source', [f]).then(function () { return loadImageBig(f, 'image/png'); }).then(function (img) {
      W = img.naturalWidth; H = img.naturalHeight;
      var c = document.createElement('canvas'); c.width = W; c.height = H;
      var q = c.getContext('2d'); q.drawImage(img, 0, 0);
      src = q.getImageData(0, 0, W, H).data; c.width = c.height = 1;
      try { fs.unlinkSync(f); } catch (e) { /* temporal */ }
      status('Preparando las máscaras…', 'busy');
      return maskOutputCtx(act);
    }).then(function (ctx) {
      layers = act.slice().reverse().map(function (X) {                        // de abajo hacia arriba
        return { adj: LM.effAdj(X.m), curve: X.m.curve, amount: X.m.amount, a: LM.renderMask(X.m, ctx.W, ctx.H, ctx), mw: ctx.W, mh: ctx.H };
      });
      return developFull(src, W, H, layers);
    }).then(function (out) {
      status('Guardando la foto revelada…', 'busy');
      var png = path.join(os.tmpdir(), 'lumen_revelado_' + Date.now() + '.png').replace(/\\/g, '/');
      fs.writeFileSync(png, E.encodeRGBPNG(out, W, H, zlib));
      src = null; layers = null;
      status(mode === 'devdoc' ? 'Creando el documento nuevo en Photoshop…' : 'Colocando la capa revelada en Photoshop…', 'busy');
      return jsx('lumen_develop_place', [png, JSON.stringify({ mode: mode, params: params, replaceId: mode === 'devlayer' && ED.devId != null ? ED.devId : '' })]);
    }).then(function (r) {
      ED.devSig0 = devSig();
      if (mode === 'devlayer') { ED.devId = r.id; return 'Exportado: capa «' + r.name + '» encima de tu foto (' + act.length + ' máscara(s)). Reabre el editor para seguir ajustando.'; }
      return 'Exportado: documento nuevo «' + r.doc + '». Tu foto original no se tocó.';
    });
  }
  function syncFoot() {
    var sel = $('optOutput'), m = ED.mode === 'masks';
    if (HOST) { sel.style.display = 'none'; $('btnApply').textContent = 'Guardar foto'; $('btnApply').title = 'Guarda la foto con máscaras y luces en la galería'; return; }
    var opts = m ? [['devlayer', 'Exportar: capa revelada sobre la foto'], ['devdoc', 'Exportar: foto nueva (documento aparte)'], ['groups', 'Grupos de capas de ajuste (como antes)']]
      : [['bake', 'Resultado: una capa (foto iluminada)'], ['layers', 'Resultado: capas de luz editables']];
    sel.innerHTML = '';
    opts.forEach(function (o) { var op = document.createElement('option'); op.value = o[0]; op.textContent = o[1]; sel.appendChild(op); });
    sel.value = m ? ED.moutput : ED.output;
    sel.title = m ? 'Qué deja «Exportar» en Photoshop' : 'Qué deja «Aplicar» en Photoshop';
    $('btnApply').textContent = m && ED.moutput !== 'groups' ? 'Exportar a Photoshop' : 'Aplicar';
  }
  function notifyPanel() {
    try { window.__adobe_cep__.dispatchEvent({ type: APPLIED_EVENT, scope: 'APPLICATION', appId: '', extensionId: '', data: '' }); } catch (e) { /* el panel se sincroniza al recibir el foco */ }
  }
  function close() {
    try { window.__adobe_cep__.closeExtension(); } catch (e) { status('Cierra esta ventana.', ''); }
  }
  function cancel() {
    if (busy) return;
    if (ED.dirty && !window.confirm('¿Descartar los cambios del editor?')) return;
    close();
  }

  $('optOverlay').addEventListener('change', function () { ED.overlay = this.checked; draw(); });
  $('optPreview').addEventListener('change', function () { ED.preview = this.checked; draw(); });
  $('btnUndo').addEventListener('click', undo);
  $('btnKeys').addEventListener('click', toggleKeys);
  $('btnKeysClose').addEventListener('click', toggleKeys);
  $('ekeys').addEventListener('click', function (e) { if (e.target === $('ekeys')) toggleKeys(); });
  $('btnPanels').addEventListener('click', function () { togglePanels('side'); });
  $('winMini').addEventListener('click', function () { winSize('mini'); });
  $('winSmall').addEventListener('click', function () { winSize('small'); });
  $('winNormal').addEventListener('click', function () { winSize('normal'); });
  $('winFull').addEventListener('click', function () { winSize('full'); });
  $('btnRedo').addEventListener('click', redo);
  $('btnReload').addEventListener('click', function () {
    if (ED.dirty && !window.confirm('Volver a leer Photoshop descarta los cambios sin aplicar. ¿Seguir?')) return;
    load();
  });
  $('optOutput').addEventListener('change', function () {
    if (ED.mode === 'masks') {
      ED.moutput = this.value;
      try { localStorage.setItem('lumen-editor-moutput', ED.moutput); } catch (e) { /* sin almacenamiento */ }
      syncFoot();
      status({ devlayer: 'Exportar deja UNA capa «LUMEN · REVELADO» con la foto revelada encima de tu foto. Tus ajustes van guardados dentro: reabre el editor para cambiarlos.',
        devdoc: 'Exportar abre un documento nuevo con la foto revelada. El original no se toca.',
        groups: 'Aplicar crea un grupo de capas de ajuste por máscara (Curvas, Intensidad, Paso alto).' }[ED.moutput], 'ok');
      return;
    }
    ED.output = this.value;
    try { localStorage.setItem('lumen-editor-output', ED.output); } catch (e) { /* sin almacenamiento */ }
    status(ED.output === 'bake' ? 'Al aplicar se creará UNA capa: un clon de tu foto con la luz ya puesta.'
      : 'Al aplicar se crearán las capas de luz editables dentro de RELIGHT.', 'ok');
  });
  $('btnCancel').addEventListener('click', cancel);
  $('btnApply').addEventListener('click', apply);

  // El panel puede pedir abrir directamente en una pestaña («Revelado» = Máscaras).
  function wantedMode() {
    try {
      var f = path.join(os.tmpdir(), 'lumen_editor_mode.json'), o = JSON.parse(fs.readFileSync(f, 'utf8'));
      fs.unlinkSync(f);
      if (o && o.mode && Date.now() - o.t < 120000) return o.mode;
    } catch (e) { /* sin petición */ }
    return null;
  }
  var wm = fs ? wantedMode() : null;
  if (wm) setMode(wm);
  try { window.__adobe_cep__.addEventListener('com.fotoneando.lumen.editormode', function (ev) { if (ev && ev.data) { wantedMode(); setMode(String(ev.data)); } }); } catch (e) { /* fuera de CEP */ }
  syncFoot();
  renderSide(); draw();
  if (CEP) load(); else status('Abre el editor desde Photoshop: panel LUMEN STUDIO › «Abrir editor».', 'err');
  window.LumenEditor = { ED: ED, exportDevelop: exportDevelop, addMask: addMask, curMask: curMask, MP: MP, useSetup: useSetup, setMode: setMode, planPos: planPos, PL: PL, setGeom: setGeom, geom: geom, view: function () { return VIEW; }, gpuState: function () { return GPUS; }, renderFinal: renderFinal, startCrop: function () { startCrop(); }, zoomTo: function (z, x, y) { zoomTo(z, x, y); }, undo: function () { undo(); }, draw: function () { draw(); }, load: function () { return load(); }, status: function (m, k) { status(m, k); }, handles: function () { var L = cur(); return L ? handles(L) : null; } };   // para las pruebas
})();
