/* LUMEN STUDIO · panel (CEP 8, Chromium 57 + Node).
 * El panel calcula la forma de cada luz (engine.js) y le pide a Photoshop (host/lumen.jsx)
 * que cree y edite las capas. Nada se simula: cada control llama a Photoshop.
 */
(function () {
  'use strict';
  var E = window.LumenEngine;
  var CEP = !!window.__adobe_cep__;
  var req = typeof require === 'function' ? require : null;
  var fs = req ? req('fs') : null, os = req ? req('os') : null, path = req ? req('path') : null, zlib = req ? req('zlib') : null;
  var $ = function (id) { return document.getElementById(id); };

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

  // ------------------------------------------------------------------ puente con Photoshop
  function jsx(fn, args) {
    return new Promise(function (resolve, reject) {
      if (!CEP) return reject(new Error('Abre este panel dentro de Photoshop: Ventana › Extensiones › LUMEN STUDIO.'));
      var call = fn + '(' + (args || []).map(function (a) { return JSON.stringify(String(a)).replace(/[\u007f-\uffff]/g, function (ch) { return '\\u' + ('000' + ch.charCodeAt(0).toString(16)).slice(-4); }); }).join(',') + ')';   // acentos como \uXXXX
      window.__adobe_cep__.evalScript(call, function (res) {
        if (!res || res === 'EvalScript error.') return reject(new Error('Photoshop no respondió a ' + fn + '. Reinicia el panel.'));
        var r;
        try { r = JSON.parse(res); } catch (e) { return reject(new Error(fn + ': respuesta inesperada: ' + String(res).slice(0, 200))); }
        if (r.ok) resolve(r.data); else reject(new Error(r.error));
      });
    });
  }
  var queue = Promise.resolve();
  function run(label, fn) {
    status(label + '…', 'busy');
    queue = queue.then(fn).then(function (msg) {
      status(typeof msg === 'string' ? msg : label + ': listo.', 'ok');
    }).catch(function (e) { status(e.message || String(e), 'err'); });
    return queue;
  }
  function status(msg, kind) {
    var s = $('status');
    s.textContent = msg;
    s.className = 'status' + (kind ? ' ' + kind : '');
  }

  // ------------------------------------------------------------------ estado
  var st = {
    doc: null, lights: [], sel: null, tab: 'lights', thumb: null, preview: true,
    brush: { tool: null, size: 300, hardness: 0, opacity: 25, flow: 40 }, spread: 40, protectBlur: 12,
    lastPoint: null
  };
  var PARAMS = {};        // id de la luz → parámetros
  var DRAW = { type: 'radial', feather: 50, invert: false, active: null };   // dibujar la luz en la foto
  var CLICK = { active: null };          // «clic para colocar»: luces o efectos con clics en la foto
  var QUICK = { active: false };         // «elegir zonas con el mouse» (Selección rápida)
  var FX = { type: 'fx_star', size: 100, intensity: 90, color: { mode: 'cct', kelvin: 4200, tint: 0 }, diffusion: 50 };
  var TONE = { range: 'lights', level: 2, recover: 30, open: 30 };
  var USER = { setups: [], colors: [] };
  var DATA_DIR = (os && path) ? path.join(os.homedir(), 'Documents', 'LUMEN STUDIO') : null;

  function loadUser() {
    try {
      if (fs && DATA_DIR && fs.existsSync(path.join(DATA_DIR, 'lumen.json'))) {
        USER = JSON.parse(fs.readFileSync(path.join(DATA_DIR, 'lumen.json'), 'utf8'));
      } else {
        var ls = localStorage.getItem('lumen-user');
        if (ls) USER = JSON.parse(ls);
      }
    } catch (e) { /* datos dañados: se empieza de cero */ }
    USER.setups = USER.setups || []; USER.colors = USER.colors || [];
  }
  function saveUser() {
    var txt = JSON.stringify(USER, null, 1);
    try { localStorage.setItem('lumen-user', txt); } catch (e) { /* sin almacenamiento */ }
    try {
      if (fs && DATA_DIR) {
        if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR);
        fs.writeFileSync(path.join(DATA_DIR, 'lumen.json'), txt);
      }
    } catch (e) { status('No se pudo guardar en Documentos › LUMEN STUDIO: ' + e.message, 'err'); }
  }

  function cur() { return st.sel != null ? PARAMS[st.sel] : null; }
  function typeOf(p) { return E.LIGHTS_BY_ID[p.type] || E.LIGHTS[0]; }
  function hexOf(p) { return E.rgbToHex(E.lightColor(p.color)); }
  function hasMap(p) { var s = typeOf(p).shape; return s !== 'painted' && s !== 'rim' && s !== 'scheme'; }   // las del esquema se rehacen en el editor
  function uniqueName(base) {
    var names = st.lights.map(function (l) { return l.name; }), n = base, k = 2;
    while (names.indexOf(n) >= 0) n = base + ' ' + (k++);
    return n;
  }

  // Escribe la forma de la luz (blanco + transparencia) en un PNG temporal para colocarla como objeto inteligente.
  function writeTile(p) {
    if (!fs) throw new Error('Este panel necesita Node (CEP) para crear las formas de luz.');
    var t = E.renderTile(p, 1024, st.doc.w, st.doc.h);
    var f = path.join(os.tmpdir(), 'lumen_' + Date.now() + '_' + Math.floor(Math.random() * 1e6) + '.png');
    fs.writeFileSync(f, E.encodeAlphaPNG(t.pix, t.w, t.h, zlib));
    return { path: f.replace(/\\/g, '/'), tw: t.tw, th: t.th };
  }
  var lastGeom = {};     // dónde está cada luz en Photoshop (para mover con deltas)
  function geomOf(p) { return { cx: p.x * st.doc.w, cy: p.y * st.doc.h, size: p.size, angle: p.angle }; }
  function fillHex(p) { return E.rgbToHex(E.fillColor(p)); }
  function cfgFor(p, withShape) {
    var c = {
      name: p.name, hex: fillHex(p), blend: E.BLENDS[p.blend].ps, opacity: Math.round(Math.min(100, p.intensity)),
      painted: typeOf(p).shape === 'painted', params: JSON.stringify(p)
    };
    if (withShape && hasMap(p)) {
      var t = writeTile(p);
      c.tile = t.path; c.tw = t.tw; c.th = t.th;
      c.cx = typeOf(p).shape === 'ambient' ? st.doc.w / 2 : p.x * st.doc.w;
      c.cy = typeOf(p).shape === 'ambient' ? st.doc.h / 2 : p.y * st.doc.h;
      c.angle = typeOf(p).shape === 'ambient' ? 0 : p.angle;
    }
    return c;
  }
  function rimArgs(id, p) {
    var w = Math.max(2, p.rimWidth / 100 * Math.min(st.doc.w, st.doc.h));
    return [id, p.rimAngle, w.toFixed(1), (w * (0.3 + 1.5 * p.softness)).toFixed(1)];
  }

  // ------------------------------------------------------------------ sincronizar con Photoshop
  function sync(withThumb) {
    return jsx('lumen_list').then(function (r) {
      if (!r.open) {
        st.doc = null; st.lights = []; st.sel = null; st.thumb = null;
        $('docName').textContent = 'Sin foto';
        renderAll();
        return 'Abre una foto en Photoshop.';
      }
      var changed = !st.doc || st.doc.name !== r.name || st.doc.w !== r.w || st.doc.h !== r.h;
      st.doc = { name: r.name, w: r.w, h: r.h, dodgeBurn: r.dodgeBurn };
      st.scene = r.scene || { relight: false, tones: {} };
      $('docName').textContent = r.name + ' · ' + r.w + '×' + r.h;
      st.lights = r.lights.map(function (l) {
        var p = null;
        try { p = l.params ? JSON.parse(l.params) : null; } catch (e) { p = null; }
        if (!p) p = PARAMS[l.id] || E.newLight('painted', { name: l.name });
        p.name = l.name; p.visible = l.visible;
        if (l.corners && hasMap(p)) E.fromCorners(p, l.corners, r.w, r.h);   // el usuario pudo moverla en la foto
        PARAMS[l.id] = p;
        lastGeom[l.id] = { cx: p.x * r.w, cy: p.y * r.h, size: p.size, angle: p.angle };
        return { id: l.id, name: l.name, visible: l.visible, opacity: l.opacity };
      });
      if (st.sel != null && !PARAMS[st.sel]) st.sel = null;
      if (st.sel != null && !st.lights.some(function (l) { return l.id === st.sel; })) st.sel = null;
      if (st.sel == null && st.lights.length) st.sel = st.lights[0].id;
      renderAll();
      if (changed || withThumb) return loadThumb();
      return 'Sincronizado: ' + st.lights.length + ' luz(es).';
    });
  }
  function loadThumb() {
    if (!fs) return Promise.resolve();
    var f = path.join(os.tmpdir(), 'lumen_preview.jpg').replace(/\\/g, '/');
    return jsx('lumen_preview', [f, 720, 'true']).then(function () {
      return new Promise(function (resolve) {
        var img = new Image();
        img.onload = function () { st.thumb = img; drawStage(); resolve('Foto cargada en el escenario.'); };
        img.onerror = function () { resolve('No se pudo cargar la miniatura.'); };
        img.src = 'file:///' + f.replace(/^\//, '') + '?t=' + Date.now();
      });
    });
  }

  // ------------------------------------------------------------------ acciones sobre luces
  function createLight(typeId, over, opt) {
    if (!st.doc) return Promise.reject(new Error('Abre una foto en Photoshop y pulsa ↻.'));
    var p = E.newLight(typeId, over);
    if (!over || over.x === undefined) {
      if (st.lastPoint) { p.x = st.lastPoint.x; p.y = st.lastPoint.y; } else { p.x = 0.5; p.y = 0.45; }
    }
    p.name = uniqueName((over && over.name) || p.name);
    return jsx('lumen_create', [JSON.stringify(cfgFor(p, true))]).then(function (res) {
      PARAMS[res.id] = p;
      lastGeom[res.id] = geomOf(p);
      st.sel = res.id;
      st.lights.unshift({ id: res.id, name: p.name, visible: true, opacity: Math.min(100, p.intensity) });
      var chain = Promise.resolve();
      if (typeOf(p).shape === 'rim') chain = jsx('lumen_rim', rimArgs(res.id, p));
      else if (hasMap(p) && !(opt && opt.keepTool)) chain = jsx('lumen_select', [res.id]);
      if (st.scene) st.scene.relight = true;
      return chain.then(function () {
        renderAll();
        var how = typeOf(p).shape === 'painted' ? '. Elige «Paint Light» en BRUSH y pinta sobre la foto.'
          : typeOf(p).shape === 'rim' ? '.' : '. Muévela directamente en la foto (herramienta Mover); Ctrl+T para escalar y girar.';
        return 'Luz «' + p.name + '» creada' + (res.warning ? ' (' + res.warning + ')' : '') + how;
      });
    });
  }
  // Envía cambios rápidos (color, intensidad, modo, nombre) o también la forma.
  var fastTimer = null;
  function pushFast() {
    clearTimeout(fastTimer);
    var id = st.sel, p = cur();
    if (id == null || !p) return;
    fastTimer = setTimeout(function () {
      run('Actualizando luz', function () {
        var c = cfgFor(p, false); delete c.map;
        return jsx('lumen_update', [id, JSON.stringify(c)]).then(function () { return 'Luz actualizada.'; });
      });
    }, 160);
  }
  function pushShape() {
    var id = st.sel, p = cur();
    if (id == null || !p) return;
    clearTimeout(fastTimer);
    run('Aplicando forma', function () {
      if (typeOf(p).shape === 'rim') {
        var c0 = cfgFor(p, false);
        return jsx('lumen_update', [id, JSON.stringify(c0)]).then(function () { return jsx('lumen_rim', rimArgs(id, p)); })
          .then(function () { return 'Contorno recalculado.'; });
      }
      if (!hasMap(p)) {
        return jsx('lumen_update', [id, JSON.stringify(cfgFor(p, false))]).then(function () { return 'Luz actualizada.'; });
      }
      return jsx('lumen_reshape', [id, JSON.stringify(cfgFor(p, true))]).then(function () {
        lastGeom[id] = geomOf(p); return 'Forma aplicada (lo pintado y la protección se conservan).';
      });
    });
  }
  // Mueve, escala o gira la luz en Photoshop sin recalcular su forma (rápido).
  function pushMove() {
    var id = st.sel, p = cur();
    if (id == null || !p || !hasMap(p) || typeOf(p).shape === 'ambient') return;
    var g0 = lastGeom[id] || geomOf(p), g1 = geomOf(p);
    var dx = g1.cx - g0.cx, dy = g1.cy - g0.cy, sc = g0.size ? g1.size / g0.size * 100 : 100, da = g1.angle - g0.angle;
    if (Math.abs(dx) < 0.5 && Math.abs(dy) < 0.5 && Math.abs(sc - 100) < 0.05 && Math.abs(da) < 0.05) return;
    lastGeom[id] = g1;
    run('Moviendo la luz', function () {
      return jsx('lumen_move', [id, dx.toFixed(2), dy.toFixed(2), sc.toFixed(3), da.toFixed(2)]).then(function (r) {
        if (r && r.corners) E.fromCorners(p, r.corners, st.doc.w, st.doc.h);
        lastGeom[id] = geomOf(p);
        return 'Luz movida.';
      });
    });
  }
  function selectLight(id) {
    st.sel = id;
    renderAll();
    run('Seleccionando', function () {
      return jsx('lumen_select', [id]).then(function (r) {
        return 'Luz «' + PARAMS[id].name + '» seleccionada' + (r && r.movable ? ': arrástrala en la foto (Mover) o Ctrl+T para escalar y girar.' : '.');
      });
    });
  }

  // ------------------------------------------------------------------ escenario (posición de las luces)
  var stage = $('stage'), sctx = stage.getContext('2d');
  function stageLayout() {
    var w = stage.clientWidth || 300;
    var ar = st.doc ? st.doc.w / st.doc.h : 1.5;
    var h = Math.round(Math.min(w / ar, 420));
    var cw = Math.round(h * ar);
    return { w: w, h: h, x0: Math.round((w - cw) / 2), cw: cw };
  }
  var COMP = { surface: 'color-dodge', air: 'lighter', screen: 'screen', soft: 'soft-light', tint: 'color', shadow: 'multiply' };
  function lightPreview(p, w, h) {
    var pw = Math.max(16, Math.round(w / 2)), ph = Math.max(16, Math.round(h / 2));
    var m = E.renderEmission(p, pw, ph, st.doc.w, st.doc.h);
    var c = document.createElement('canvas'); c.width = pw; c.height = ph;
    var g = c.getContext('2d'), id = g.createImageData(pw, ph), rgb = E.fillColor(p);
    var op = Math.min(100, p.intensity) / 100;
    for (var i = 0; i < m.length; i++) {
      id.data[i * 4] = rgb[0] * 255; id.data[i * 4 + 1] = rgb[1] * 255; id.data[i * 4 + 2] = rgb[2] * 255;
      id.data[i * 4 + 3] = m[i] * op;
    }
    g.putImageData(id, 0, 0);
    return c;
  }
  var previewStore = {};
  function drawStage() {
    var L = stageLayout(), dpr = window.devicePixelRatio || 1;
    stage.width = L.w * dpr; stage.height = L.h * dpr; stage.style.height = L.h + 'px';
    sctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    sctx.fillStyle = '#000'; sctx.fillRect(0, 0, L.w, L.h);
    $('stageHint').style.display = st.thumb ? 'none' : 'block';
    $('stageHint').textContent = st.doc ? 'Pulsa ↻ para cargar la foto en el escenario' : 'Abre una foto en Photoshop y pulsa ↻';
    if (!st.doc) return;
    if (st.thumb) sctx.drawImage(st.thumb, L.x0, 0, L.cw, L.h);
    if (st.preview) {
      // de abajo hacia arriba, como en Photoshop
      st.lights.slice().reverse().forEach(function (l) {
        var p = PARAMS[l.id];
        if (!p || !l.visible || !hasMap(p)) return;
        var key = JSON.stringify(p) + L.cw + 'x' + L.h;     // se recalcula sólo si cambió la luz
        var c = previewStore[l.id] && previewStore[l.id].key === key ? previewStore[l.id].c : null;
        if (!c) { c = lightPreview(p, L.cw, L.h); previewStore[l.id] = { key: key, c: c }; }
        sctx.globalCompositeOperation = COMP[p.blend] || 'screen';
        sctx.drawImage(c, L.x0, 0, L.cw, L.h);
        sctx.globalCompositeOperation = 'source-over';
      });
    }
    var p = cur();
    $('stageInfo').textContent = p ? p.name + ' · ' + typeOf(p).name : '';
    if (p && hasMap(p) && typeOf(p).shape !== 'ambient') drawHandles(p, L);
    if (p && typeOf(p).shape === 'rim') drawRimArrow(p, L);
  }
  function handleGeom(p, L) {
    var s = E.effectiveShape(p), ar = st.doc.w / st.doc.h;
    var R = Math.max(0.01, s.size) * 0.5 * Math.sqrt(1 + 1 / (ar * ar)) * L.cw;
    var tube = typeOf(p).shape === 'tube';
    var ru = tube ? R : R * Math.max(0.1, s.aspect), rv = tube ? R * Math.max(0.02, s.aspect) : R;
    var a = p.angle * Math.PI / 180;
    var cx = L.x0 + p.x * L.cw, cy = p.y * L.h;
    return { cx: cx, cy: cy, ru: ru, rv: rv, a: a, hx: cx + Math.cos(a) * (ru + 16), hy: cy + Math.sin(a) * (ru + 16) };
  }
  function drawHandles(p, L) {
    var g = handleGeom(p, L);
    sctx.save();
    sctx.translate(g.cx, g.cy); sctx.rotate(g.a);
    sctx.strokeStyle = 'rgba(255,255,255,.85)'; sctx.lineWidth = 1.2; sctx.setLineDash([4, 3]);
    sctx.beginPath(); sctx.ellipse(0, 0, Math.max(2, g.ru), Math.max(2, g.rv), 0, 0, Math.PI * 2); sctx.stroke();
    sctx.setLineDash([]);
    sctx.beginPath(); sctx.moveTo(0, 0); sctx.lineTo(g.ru + 16, 0); sctx.stroke();
    sctx.restore();
    sctx.fillStyle = hexOf(p); sctx.strokeStyle = '#fff'; sctx.lineWidth = 2;
    sctx.beginPath(); sctx.arc(g.cx, g.cy, 7, 0, Math.PI * 2); sctx.fill(); sctx.stroke();
    sctx.fillStyle = '#fff';
    sctx.beginPath(); sctx.arc(g.hx, g.hy, 5, 0, Math.PI * 2); sctx.fill();
  }
  function drawRimArrow(p, L) {
    var cx = L.x0 + L.cw / 2, cy = L.h / 2, a = p.rimAngle * Math.PI / 180, r = Math.min(L.cw, L.h) * 0.42;
    var x = cx + Math.cos(a) * r, y = cy - Math.sin(a) * r;
    sctx.strokeStyle = hexOf(p); sctx.lineWidth = 3;
    sctx.beginPath(); sctx.moveTo(x, y); sctx.lineTo(cx + Math.cos(a) * r * 0.55, cy - Math.sin(a) * r * 0.55); sctx.stroke();
    sctx.fillStyle = hexOf(p); sctx.beginPath(); sctx.arc(x, y, 8, 0, Math.PI * 2); sctx.fill();
    sctx.fillStyle = '#fff'; sctx.font = '11px sans-serif'; sctx.fillText('luz de contorno', x + 10, y - 8);
  }
  var drag = null;
  function stagePos(e) {
    var r = stage.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  }
  stage.addEventListener('pointerdown', function (e) {
    if (!st.doc) return;
    var L = stageLayout(), q = stagePos(e), p = cur();
    var nx = (q.x - L.x0) / L.cw, ny = q.y / L.h;
    st.lastPoint = { x: Math.min(1, Math.max(0, nx)), y: Math.min(1, Math.max(0, ny)) };
    if (p && typeOf(p).shape === 'rim') {
      drag = { mode: 'rim', moved: false };
    } else if (p && hasMap(p) && typeOf(p).shape !== 'ambient') {
      var g = handleGeom(p, L);
      var dc = Math.hypot(q.x - g.cx, q.y - g.cy), dh = Math.hypot(q.x - g.hx, q.y - g.hy);
      var lx = (q.x - g.cx) * Math.cos(-g.a) - (q.y - g.cy) * Math.sin(-g.a);
      var ly = (q.x - g.cx) * Math.sin(-g.a) + (q.y - g.cy) * Math.cos(-g.a);
      var er = Math.sqrt(Math.pow(lx / Math.max(1, g.ru), 2) + Math.pow(ly / Math.max(1, g.rv), 2));
      if (dh < 12) drag = { mode: 'angle' };
      else if (dc < 14) drag = { mode: 'move', ox: p.x - nx, oy: p.y - ny };
      else if (Math.abs(er - 1) < 0.18) drag = { mode: 'size', size0: p.size, er0: er };
      else drag = { mode: 'move', ox: 0, oy: 0 };      // clic en otro sitio: la luz salta ahí
    } else drag = null;
    if (drag) { drag.moved = false; stage.setPointerCapture(e.pointerId); onDrag(e); }
  });
  function onDrag(e) {
    if (!drag) return;
    var L = stageLayout(), q = stagePos(e), p = cur();
    var nx = (q.x - L.x0) / L.cw, ny = q.y / L.h;
    if (drag.mode === 'move') { p.x = E.clamp(nx + drag.ox, -0.2, 1.2); p.y = E.clamp(ny + drag.oy, -0.2, 1.2); }
    else if (drag.mode === 'angle') {
      var g = handleGeom(p, L);
      p.angle = Math.round(Math.atan2(q.y - g.cy, q.x - g.cx) * 180 / Math.PI);
    } else if (drag.mode === 'size') {
      var g2 = handleGeom(p, L);
      var lx = (q.x - g2.cx) * Math.cos(-g2.a) - (q.y - g2.cy) * Math.sin(-g2.a);
      var ly = (q.x - g2.cx) * Math.sin(-g2.a) + (q.y - g2.cy) * Math.cos(-g2.a);
      var er = Math.sqrt(Math.pow(lx / Math.max(1, g2.ru), 2) + Math.pow(ly / Math.max(1, g2.rv), 2));
      p.size = E.clamp(p.size * er, 0.03, 2.5);
    } else if (drag.mode === 'rim') {
      var cx = L.x0 + L.cw / 2, cy = L.h / 2;
      p.rimAngle = Math.round((Math.atan2(-(q.y - cy), q.x - cx) * 180 / Math.PI + 360) % 360);
    }
    drag.moved = true;
    drawStage();
    if (st.tab === 'shape') syncShapeInputs();
  }
  stage.addEventListener('pointermove', onDrag);
  stage.addEventListener('pointerup', function () {
    if (drag && drag.moved) { if (drag.mode === 'rim') pushShape(); else pushMove(); }
    drag = null;
  });
  window.addEventListener('resize', drawStage);
  $('optPreview').addEventListener('change', function () { st.preview = $('optPreview').checked; drawStage(); });

  // ------------------------------------------------------------------ controles
  function slider(label, o) {
    // o: { min, max, step, get, set, fmt, cls, live (fn), commit (fn) }
    var v = o.get();
    var out = el('b', { text: (o.fmt || String)(v) });
    var inp = el('input', { type: 'range', min: o.min, max: o.max, step: o.step || 1, value: v, cls: o.cls || null });
    inp.addEventListener('input', function () {
      var x = Number(inp.value); o.set(x); out.textContent = (o.fmt || String)(x);
      if (o.live) o.live(x);
    });
    inp.addEventListener('change', function () { if (o.commit) o.commit(Number(inp.value)); });
    out.title = 'Doble clic para escribir el valor';
    out.addEventListener('dblclick', function (e) {           // escribir el valor exacto (Enter / Esc / flechas)
      e.preventDefault();
      var nb = el('input', { type: 'text', cls: 'ctlnum', value: String(Math.round(o.get() * 1000) / 1000) }), done = false;
      out.style.display = 'none'; out.parentNode.appendChild(nb); nb.focus(); nb.select();
      function finish(save) {
        if (done) return; done = true;
        var x = parseFloat(nb.value.replace(',', '.').replace(/[^0-9.+\-]/g, ''));
        if (save && isFinite(x)) {
          var stp = Number(o.step || 1); x = Math.round(x / stp) * stp;
          x = Number(Math.min(Number(o.max), Math.max(Number(o.min), x)).toFixed(4));
          if (x !== o.get()) { o.set(x); inp.value = x; if (o.live) o.live(x); if (o.commit) o.commit(x); }
        }
        out.textContent = (o.fmt || String)(o.get()); out.style.display = ''; if (nb.parentNode) nb.parentNode.removeChild(nb);
      }
      nb.addEventListener('keydown', function (ev) {
        ev.stopPropagation();
        if (ev.key === 'Enter') finish(true); else if (ev.key === 'Escape') finish(false);
        else if (ev.key === 'ArrowUp' || ev.key === 'ArrowDown') {
          ev.preventDefault(); var v2 = parseFloat(nb.value.replace(',', '.')) || 0, s2 = Number(o.step || 1) * (ev.shiftKey ? 10 : 1);
          nb.value = String(Number((v2 + (ev.key === 'ArrowUp' ? s2 : -s2)).toFixed(4)));
        }
      });
      nb.addEventListener('blur', function () { finish(true); });
    });
    var box = el('div', { cls: 'ctl' }, [el('div', { cls: 'lbl' }, [el('span', { text: label }), out]), inp]);
    box._input = inp; box._out = out; box._fmt = o.fmt || String; box._get = o.get;
    return box;
  }
  var pct = function (v) { return Math.round(v) + '%'; };
  function needLight(panel) {
    if (!st.doc) { panel.appendChild(el('p', { cls: 'empty', text: 'Abre una foto en Photoshop y pulsa ↻.' })); return null; }
    var p = cur();
    if (!p) { panel.appendChild(el('p', { cls: 'empty', text: 'Crea o selecciona una luz en LIGHTS o LAYERS.' })); return null; }
    return p;
  }

  // ------------------------------------------------------------------ pestañas
  function renderAll() {
    Array.prototype.forEach.call(document.querySelectorAll('#tabs button'), function (b) {
      b.classList.toggle('on', b.getAttribute('data-tab') === st.tab);
    });
    var panel = $('panel'); panel.innerHTML = '';
    ({ lights: renderLights, color: renderColor, brush: renderBrush, shape: renderShape, mask: renderMask,
      fx: renderFx, tones: renderTones, layers: renderLayers, presets: renderPresets })[st.tab](panel);
    drawStage();
  }

  var iconCache = {};
  function lightIcon(t) {
    if (iconCache[t.id]) return iconCache[t.id];
    var w = 120, h = 34, p = E.newLight(t.id, { x: 0.5, y: 0.5, angle: t.id === 'led_tube' ? 0 : 0 });
    if (t.fx) p.size = t.shape === 'streak' ? 0.9 : t.shape === 'sparkle' || t.shape === 'star' ? 0.32 : 0.2;   // que el efecto se vea en el icono
    var c = document.createElement('canvas'); c.width = w; c.height = h;
    var g = c.getContext('2d'), img = g.createImageData(w, h);
    var m = t.shape === 'painted' || t.shape === 'rim' ? null : E.renderEmission(p, w, h, w * 6, h * 6);
    for (var i = 0; i < w * h; i++) {
      var x = i % w, y = (i / w) | 0, v;
      if (m) v = m[i];
      else if (t.shape === 'rim') { var d = Math.hypot((x - w / 2) / 14, (y - h / 2 - 4) / 14); v = Math.max(0, 1 - Math.abs(d - 1) * 4) * (x > w / 2 ? 255 : 60); }
      else { v = Math.max(0, 1 - Math.hypot((x - w / 2) / 30, (y - h / 2) / 9)) * 200 * (0.6 + 0.4 * Math.sin(x / 4)); }
      img.data[i * 4] = img.data[i * 4 + 1] = img.data[i * 4 + 2] = t.shadow ? 255 - v : v;
      img.data[i * 4 + 3] = 255;
    }
    g.putImageData(img, 0, 0);
    iconCache[t.id] = c.toDataURL();
    return iconCache[t.id];
  }
  function renderLights(panel) {
    if (st.doc) renderDraw(panel);
    panel.appendChild(el('h3', { text: 'Catálogo de luminarias' }));
    panel.appendChild(el('p', { cls: 'note', text: 'Haz clic en el escenario para elegir dónde va la luz y luego en una luminaria. Cada luz se crea como un grupo independiente en Photoshop.' }));
    var grid = el('div', { cls: 'grid2' });
    E.LIGHTS.forEach(function (t) {
      if (t.fx || t.hidden) return;
      grid.appendChild(el('button', { cls: 'lightcard', title: t.hint, onclick: function () {
        run('Creando ' + t.name, function () { return createLight(t.id); });
      } }, [el('i', { cls: 'ico', style: 'background-image:url(' + lightIcon(t) + ')' }), el('b', { text: t.name }), el('span', { text: t.hint })]));
    });
    panel.appendChild(grid);
    var p = st.doc ? cur() : null;
    if (!p) return;
    panel.appendChild(el('h3', { text: 'Luz seleccionada' }));
    var name = el('input', { type: 'text', value: p.name });
    name.addEventListener('change', function () {
      var n = name.value.trim().toUpperCase();
      if (!n) { name.value = p.name; return; }
      p.name = n; pushFast(); var l = st.lights.filter(function (x) { return x.id === st.sel; })[0]; if (l) l.name = n;
    });
    panel.appendChild(el('div', { cls: 'row' }, [el('span', { text: 'Nombre' }), el('div', { cls: 'grow' }, [name])]));
    var blend = el('select');
    Object.keys(E.BLENDS).forEach(function (k) { blend.appendChild(el('option', { value: k, text: E.BLENDS[k].name })); });
    blend.value = p.blend;
    var bh = el('p', { cls: 'note', text: E.BLENDS[p.blend].hint });
    blend.addEventListener('change', function () { p.blend = blend.value; bh.textContent = E.BLENDS[p.blend].hint; pushFast(); drawStage(); });
    panel.appendChild(el('div', { cls: 'row' }, [el('span', { text: 'Cómo actúa' }), el('div', { cls: 'grow' }, [blend])]));
    panel.appendChild(bh);
    panel.appendChild(el('p', { cls: 'note', text: 'Tipo: ' + typeOf(p).name + '. ' + typeOf(p).hint }));
    panel.appendChild(el('div', { cls: 'row' }, [
      el('button', { cls: 'btn', text: 'Duplicar', onclick: duplicateSel }),
      el('button', { cls: 'btn danger', text: 'Borrar', onclick: deleteSel })]));
  }
  // ---- dibujar la luz en la foto (como el filtro radial de Camera Raw)
  function colorForNew() { var p = cur(); return p ? E.clone(p.color) : null; }
  function startDraw() {
    if (!st.doc) return status('Abre una foto en Photoshop y pulsa ↻.', 'err');
    var tool = DRAW.type === 'exact' ? 'lasso' : 'ellipse';
    run('Preparando el dibujo', function () {
      return jsx('lumen_tool', [tool]).then(function () {
        DRAW.active = { t0: Date.now(), last: null, stable: 0 };
        renderAll();
        setTimeout(pollDraw, 400);
        return tool === 'lasso' ? 'Dibuja con el Lazo la zona que quieres iluminar…' : 'Arrastra un óvalo sobre la foto donde quieres la luz…';
      });
    });
  }
  function cancelDraw(msg) { DRAW.active = null; renderAll(); status(msg || 'Dibujo cancelado.', ''); }
  function pollDraw() {
    var d = DRAW.active;
    if (!d) return;
    if (Date.now() - d.t0 > 120000) return cancelDraw('Se canceló el dibujo: pasaron 2 minutos sin óvalo.');
    jsx('lumen_selinfo').then(function (r) {
      if (DRAW.active !== d) return;
      if (r.sel) {
        var key = r.b.map(Math.round).join(',');
        if (key === d.last) d.stable++; else { d.last = key; d.stable = 0; }
        if (d.stable >= 2) { DRAW.active = null; finishDraw(r.b); return; }   // el óvalo dejó de cambiar
      }
      setTimeout(pollDraw, 350);
    }).catch(function (e) { cancelDraw(e.message); });
  }
  function finishDraw(b) {
    var W = st.doc.w, H = st.doc.h, col = colorForNew();
    var minSide = Math.min(b[2] - b[0], b[3] - b[1]);
    if (DRAW.type === 'exact' || DRAW.invert) {
      // forma exacta de la selección (o invertida): luz con la selección suavizada como pintura
      var feather = Math.round(DRAW.feather / 100 * 0.35 * minSide);
      run('Creando la luz desde tu dibujo', function () {
        var over = { name: DRAW.invert ? 'FUERA DEL ÓVALO' : 'SELECCIÓN' };
        if (col) over.color = col;
        return createLight('painted', over).then(function () {
          return jsx('lumen_mask', [st.sel, 'paint', 'selection:' + feather]);
        }).then(function () {
          return DRAW.invert ? jsx('lumen_mask', [st.sel, 'paint', 'invert']) : null;
        }).then(function () { return jsx('lumen_deselect'); })
          .then(function () { renderAll(); return 'Luz creada desde tu dibujo. Ajusta color e intensidad en COLOR.'; });
      });
      return;
    }
    run('Creando la luz en el óvalo', function () {
      return jsx('lumen_deselect').then(function () {
        var p = E.newLight(DRAW.type);
        if (DRAW.type === 'radial') p.softness = DRAW.feather / 100;
        E.fitToBounds(p, b, W, H);
        var over = { x: p.x, y: p.y, size: p.size, aspect: p.aspect, angle: p.angle, softness: p.softness };
        if (col) over.color = col;
        return createLight(DRAW.type, over);
      });
    });
  }
  function openEditor() {
    if (!CEP) return status('Abre este panel dentro de Photoshop.', 'err');
    try { window.__adobe_cep__.requestOpenExtension('com.fotoneando.lumen.editor', ''); status('Abriendo el editor de luz…', 'ok'); }
    catch (e) { status('No se pudo abrir el editor: ' + e.message + '. Prueba Ventana › Extensiones › LUMEN STUDIO · Editor de luz.', 'err'); }
  }
  // Revelado estilo Lightroom: el mismo editor, abierto directamente en la pestaña Máscaras.
  function openDevelop() {
    if (!CEP) return status('Abre este panel dentro de Photoshop.', 'err');
    try { if (fs) fs.writeFileSync(path.join(os.tmpdir(), 'lumen_editor_mode.json'), JSON.stringify({ mode: 'masks', t: Date.now() })); } catch (e) { /* el editor abre en su última pestaña */ }
    try { window.__adobe_cep__.dispatchEvent({ type: 'com.fotoneando.lumen.editormode', scope: 'APPLICATION', appId: '', extensionId: '', data: 'masks' }); } catch (e) { /* ventana aún cerrada */ }
    openEditor();
  }
  function renderDraw(panel) {
    panel.appendChild(el('button', { cls: 'btn primary', style: 'width:100%;padding:10px', text: '⛶  Abrir editor de luz (estilo Camera Raw)', onclick: openEditor }));
    panel.appendChild(el('button', { cls: 'btn', style: 'width:100%;padding:10px;margin-top:6px', text: '◐  Revelado estilo Lightroom (máscaras → foto)', onclick: openDevelop }));
    panel.appendChild(el('p', { cls: 'note', text: 'Ventana grande con tu foto: clic para colocar la luz, arrastra para hacerla larga o pequeña, y «Aplicar».' }));
    panel.appendChild(el('h3', { text: 'Dibujar la luz en la foto' }));
    if (CLICK.active) return renderClickActive(panel);
    if (QUICK.active) return renderQuickActive(panel);
    if (DRAW.active) {
      panel.appendChild(el('p', { cls: 'note warn', text: DRAW.type === 'exact'
        ? 'Dibuja con el Lazo sobre la foto la zona que quieres iluminar. Al soltar, LUMEN crea la luz.'
        : 'Arrastra un óvalo sobre la foto (Mayús = círculo, Alt = desde el centro). Al soltar, LUMEN crea la luz.' }));
      panel.appendChild(el('button', { cls: 'btn', text: 'Cancelar', onclick: function () { cancelDraw(); } }));
      return;
    }
    panel.appendChild(el('p', { cls: 'note', text: 'Como el filtro radial de Camera Raw: dibuja sobre la foto la zona que quieres iluminar. Después la ajustas ahí mismo con Ctrl+T.' }));
    var type = el('select');
    type.appendChild(el('option', { value: 'radial', text: 'Radial (como Camera Raw)' }));
    E.LIGHTS.forEach(function (t) {
      if (!t.fx && !t.hidden && ['radial', 'rim', 'painted', 'shadow', 'ambient'].indexOf(t.id) < 0) type.appendChild(el('option', { value: t.id, text: t.name }));
    });
    type.appendChild(el('option', { value: 'exact', text: 'Forma libre (Lazo)' }));
    type.value = DRAW.type;
    type.addEventListener('change', function () { DRAW.type = type.value; renderAll(); });
    panel.appendChild(el('div', { cls: 'row' }, [el('span', { text: 'Luz' }), el('div', { cls: 'grow' }, [type])]));
    if (DRAW.type === 'radial' || DRAW.type === 'exact' || DRAW.invert) {
      panel.appendChild(slider('Suavizar (borde)', { min: 0, max: 100, get: function () { return DRAW.feather; }, set: function (v) { DRAW.feather = v; }, fmt: String }));
    }
    var inv = el('input', { type: 'checkbox' }); inv.checked = DRAW.invert;
    inv.addEventListener('change', function () { DRAW.invert = inv.checked; renderAll(); });
    panel.appendChild(el('label', { cls: 'chk' }, [inv, 'Invertir: iluminar todo menos lo dibujado']));
    panel.appendChild(el('button', { cls: 'btn primary', style: 'width:100%;margin-top:8px', text: '◯  Dibujar luz en la foto', onclick: startDraw }));
    panel.appendChild(el('div', { cls: 'grid2', style: 'margin-top:6px' }, [
      el('button', { cls: 'btn', text: '✋ Elegir zonas con el mouse', title: 'Pinta con Selección rápida lo que quieres bañar de luz', onclick: startQuick }),
      el('button', { cls: 'btn', text: '📍 Clic para colocar luces', title: 'Cada clic en la foto pone una luz ahí', onclick: function () { startClick('light'); } })]));
    var c = cur();
    if (c) panel.appendChild(el('p', { cls: 'note', text: 'La nueva luz usará el color de «' + c.name + '». Elige otro en COLOR antes de dibujar si quieres.' }));
  }

  // ---- «Clic para colocar»: el Muestreador de color de Photoshop marca dónde hiciste clic
  function clickType(c) {
    if (c.kind === 'fx') return FX.type;
    return DRAW.type === 'exact' ? 'radial' : DRAW.type;
  }
  function startClick(kind) {
    if (!st.doc) return status('Abre una foto en Photoshop y pulsa ↻.', 'err');
    run('Preparando los clics', function () {
      return jsx('lumen_clicktool').then(function () {
        CLICK.active = { kind: kind, t0: Date.now(), n: 0 };
        renderAll();
        setTimeout(pollClick, 300);
        return 'Haz clic en la foto donde quieres ' + (kind === 'fx' ? 'el efecto' : 'la luz') + '. Cada clic crea uno. «Terminar» para salir.';
      });
    });
  }
  function stopClick(msg, kind) {
    CLICK.active = null; renderAll();
    if (msg) status(msg, kind || '');
  }
  function pollClick() {
    var c = CLICK.active;
    if (!c) return;
    if (Date.now() - c.t0 > 300000) return stopClick('Se terminó el modo clic: 5 minutos sin clics.');
    jsx('lumen_clickinfo').then(function (r) {
      if (CLICK.active !== c) return;
      if (!r.click) return setTimeout(pollClick, 300);
      c.t0 = Date.now();
      placeAt(c, r.x / r.w, r.y / r.h).then(function () { if (CLICK.active === c) setTimeout(pollClick, 300); });
    }).catch(function (e) { stopClick(e.message, 'err'); });
  }
  function fxOver() {
    var t = E.LIGHTS_BY_ID[FX.type];
    return { color: E.clone(FX.color), intensity: FX.intensity, size: t.size * FX.size / 100, softness: FX.diffusion / 100 };
  }
  function placeAt(c, x, y) {
    st.lastPoint = { x: x, y: y };
    return run('Colocando', function () {
      var type = clickType(c), over;
      if (c.kind === 'fx') over = fxOver();
      else { over = {}; var col = colorForNew(); if (col) over.color = col; if (type === 'radial') over.softness = DRAW.feather / 100; }
      over.x = x; over.y = y;
      return createLight(type, over, { keepTool: true }).then(function () {
        c.n++;
        return jsx('lumen_clicktool');      // vuelve al Muestreador para el siguiente clic
      }).then(function () {
        renderAll();
        return (c.kind === 'fx' ? 'Efecto colocado' : 'Luz colocada') + ' (' + c.n + ' en total). Sigue haciendo clic o pulsa «Terminar».';
      });
    });
  }
  function renderClickActive(panel) {
    var c = CLICK.active, t = E.LIGHTS_BY_ID[clickType(c)];
    panel.appendChild(el('p', { cls: 'note warn', text: 'Modo clic: cada clic en la foto de Photoshop crea «' + t.name + '» en ese punto (' + c.n + ' hasta ahora). Ajusta cada una después en COLOR y SHAPE, o muévela con Mover (V).' }));
    panel.appendChild(el('button', { cls: 'btn primary', style: 'width:100%', text: '✔ Terminar', onclick: function () {
      stopClick('Listo: ' + c.n + ' creada(s).', 'ok');
      run('Volviendo a Mover', function () { return st.sel != null ? jsx('lumen_select', [st.sel]).then(function () { return 'Puedes mover la última con Mover (V).'; }) : null; });
    } }));
  }

  // ---- «Elegir zonas con el mouse»: Selección rápida y «Bañar con luz»
  function startQuick() {
    if (!st.doc) return status('Abre una foto en Photoshop y pulsa ↻.', 'err');
    run('Preparando Selección rápida', function () {
      return jsx('lumen_quicktool').then(function () {
        QUICK.active = true; renderAll();
        return 'Pinta en la foto sobre lo que quieres bañar de luz (Alt resta). Luego pulsa «Bañar con luz».';
      });
    });
  }
  function batheSelection() {
    run('Bañando con luz', function () {
      return jsx('lumen_selinfo').then(function (r) {
        if (!r.sel) throw new Error('No hay zona elegida: pinta sobre la foto con la Selección rápida primero.');
        var b = r.b, minSide = Math.min(b[2] - b[0], b[3] - b[1]);
        var feather = Math.round(DRAW.feather / 100 * 0.25 * minSide);
        var over = { name: DRAW.invert ? 'FUERA DE LA ZONA' : 'ZONA' }, col = colorForNew();
        if (col) over.color = col;
        return createLight('painted', over).then(function () {
          return jsx('lumen_mask', [st.sel, 'paint', 'selection:' + feather]);
        }).then(function () {
          return DRAW.invert ? jsx('lumen_mask', [st.sel, 'paint', 'invert']) : null;
        }).then(function () { return jsx('lumen_quicktool'); })     // listo para elegir otra zona
          .then(function () { renderAll(); return 'Zona bañada con luz. Elige otra zona o pulsa «Terminar». Color e intensidad en COLOR.'; });
      });
    });
  }
  function renderQuickActive(panel) {
    panel.appendChild(el('p', { cls: 'note warn', text: 'Pinta con la Selección rápida (W) sobre la foto lo que quieres iluminar: arrastra para sumar, Alt para restar, [ y ] cambian el tamaño. Puedes elegir varias zonas a la vez.' }));
    panel.appendChild(slider('Suavizar (borde)', { min: 0, max: 100, get: function () { return DRAW.feather; }, set: function (v) { DRAW.feather = v; }, fmt: String }));
    var inv = el('input', { type: 'checkbox' }); inv.checked = DRAW.invert;
    inv.addEventListener('change', function () { DRAW.invert = inv.checked; });
    panel.appendChild(el('label', { cls: 'chk' }, [inv, 'Invertir: iluminar todo menos la zona']));
    panel.appendChild(el('div', { cls: 'row' }, [
      el('button', { cls: 'btn primary grow', text: '✔ Bañar con luz', onclick: batheSelection }),
      el('button', { cls: 'btn', text: 'Terminar', onclick: function () {
        QUICK.active = false; renderAll();
        run('Terminando', function () { return jsx('lumen_deselect').then(function () { return 'Modo zonas terminado.'; }); });
      } })]));
  }

  function duplicateSel() {
    var id = st.sel, p = cur(); if (id == null) return;
    var q = E.clone(p); q.name = uniqueName(p.name + ' COPIA');
    run('Duplicando', function () {
      return jsx('lumen_duplicate', [id, q.name, JSON.stringify(q)]).then(function (r) {
        PARAMS[r.id] = q; st.sel = r.id; return sync().then(function () { return 'Luz duplicada.'; });
      });
    });
  }
  function deleteSel(idArg) {
    var id = typeof idArg === 'number' ? idArg : st.sel; if (id == null) return;
    run('Borrando', function () {
      return jsx('lumen_delete', [id]).then(function () {
        delete PARAMS[id]; st.sel = null; return sync().then(function () { return 'Luz borrada (Ctrl+Z la recupera).'; });
      });
    });
  }

  // ---- COLOR
  var wheelCanvas = null;
  function drawWheel(p) {
    var c = wheelCanvas; if (!c) return;
    var dpr = window.devicePixelRatio || 1, S = Math.round(150 * dpr); c.width = S; c.height = S;
    var g = c.getContext('2d'), img = g.createImageData(S, S), r0 = S / 2;
    for (var y = 0; y < S; y++) for (var x = 0; x < S; x++) {
      var dx = x - r0, dy = y - r0, d = Math.sqrt(dx * dx + dy * dy) / (r0 - 2), i = (y * S + x) * 4;
      if (d > 1) { img.data[i + 3] = 0; continue; }
      var h = (Math.atan2(-dy, dx) * 180 / Math.PI + 360) % 360, rgb = E.hsvToRgb(h, d, 1);
      img.data[i] = rgb[0] * 255; img.data[i + 1] = rgb[1] * 255; img.data[i + 2] = rgb[2] * 255; img.data[i + 3] = 255;
    }
    g.putImageData(img, 0, 0);
    var hsv = p.color.mode !== 'hsi' ? E.rgbToHsv.apply(null, E.lightColor(p.color)) : [p.color.hue, p.color.sat / 100, 1];
    var a = hsv[0] * Math.PI / 180, rr = hsv[1] * (r0 - 2);
    g.strokeStyle = '#000'; g.lineWidth = 3 * dpr;
    g.beginPath(); g.arc(r0 + Math.cos(a) * rr, r0 - Math.sin(a) * rr, 6 * dpr, 0, Math.PI * 2); g.stroke();
    g.strokeStyle = '#fff'; g.lineWidth = 1.5 * dpr; g.stroke();
  }
  function renderColor(panel) {
    var p = needLight(panel); if (!p) return;
    var swatch = el('div', { cls: 'swatchbig', style: 'background:' + hexOf(p) });
    function changed(commitShape) {
      swatch.style.background = hexOf(p); hex.value = hexOf(p).toUpperCase(); drawWheel(p); pushFast(); drawStage();
      if (commitShape) pushShape();
    }
    panel.appendChild(el('h3', { text: 'Modo de color' }));
    panel.appendChild(el('div', { cls: 'row' }, [
      el('button', { cls: 'btn' + (p.color.mode === 'hsi' ? ' on' : ''), text: 'RGB · HSI', onclick: function () {
        if (p.color.mode === 'hsi') return;
        var hsv = E.rgbToHsv.apply(null, E.lightColor(p.color));
        p.color = { mode: 'hsi', hue: Math.round(hsv[0]), sat: Math.round(hsv[1] * 100) }; renderAll(); pushFast();
      } }),
      el('button', { cls: 'btn' + (p.color.mode === 'cct' ? ' on' : ''), text: 'Temperatura · CCT', onclick: function () {
        if (p.color.mode === 'cct') return;
        p.color = { mode: 'cct', kelvin: 5600, tint: 0 }; renderAll(); pushFast();
      } })]));
    wheelCanvas = el('canvas', { id: 'wheel' });
    var wdrag = false, renderedMode = p.color.mode;
    function wheelPick(e) {
      var r = wheelCanvas.getBoundingClientRect(), dx = e.clientX - r.left - r.width / 2, dy = e.clientY - r.top - r.height / 2;
      var d = Math.min(1, Math.sqrt(dx * dx + dy * dy) / (r.width / 2 - 1));
      p.color = { mode: 'hsi', hue: Math.round((Math.atan2(-dy, dx) * 180 / Math.PI + 360) % 360), sat: Math.round(d * 100) };
      changed(); syncColorSliders();
    }
    wheelCanvas.addEventListener('pointerdown', function (e) { wdrag = true; wheelCanvas.setPointerCapture(e.pointerId); wheelPick(e); });
    wheelCanvas.addEventListener('pointermove', function (e) { if (wdrag) wheelPick(e); });
    wheelCanvas.addEventListener('pointerup', function () {
      wdrag = false;
      if (p.color.mode !== renderedMode) renderAll();     // al elegir en la rueda se pasa a modo RGB · HSI
    });
    var hex = el('input', { type: 'text', value: hexOf(p).toUpperCase(), style: 'width:90px' });
    hex.addEventListener('change', function () {
      var rgb = E.hexToRgb(hex.value);
      if (!rgb) { status('Código hexadecimal no válido. Ejemplo: #FF8800', 'err'); hex.value = hexOf(p).toUpperCase(); return; }
      var hsv = E.rgbToHsv(rgb[0], rgb[1], rgb[2]);
      p.color = { mode: 'hsi', hue: Math.round(hsv[0]), sat: Math.round(hsv[1] * 100) };
      renderAll(); pushFast();
    });
    panel.appendChild(el('div', { cls: 'wheelbox' }, [wheelCanvas, el('div', {}, [swatch, el('div', { style: 'margin:10px 0 0 12px' }, [el('div', { cls: 'note', text: 'HEX' }), hex])])]));
    setTimeout(function () { drawWheel(p); }, 0);
    var sliders = [];
    if (p.color.mode === 'hsi') {
      sliders.push(slider('Hue (tono)', { min: 0, max: 360, get: function () { return p.color.hue; }, set: function (v) { p.color.hue = v; }, fmt: function (v) { return Math.round(v) + '°'; }, cls: 'hue', live: function () { changed(); } }));
      sliders.push(slider('Saturation', { min: 0, max: 100, get: function () { return p.color.sat; }, set: function (v) { p.color.sat = v; }, fmt: pct, live: function () { changed(); } }));
    } else if (p.color.mode === 'cct') {
      sliders.push(slider('Temperature', { min: 2000, max: 10000, step: 50, get: function () { return p.color.kelvin; }, set: function (v) { p.color.kelvin = v; }, fmt: function (v) { return Math.round(v) + ' K'; }, cls: 'kelvin', live: function () { changed(); } }));
      sliders.push(slider('Tint (verde ↔ magenta)', { min: -100, max: 100, get: function () { return p.color.tint; }, set: function (v) { p.color.tint = v; }, fmt: function (v) { return (v > 0 ? '+' : '') + v; }, cls: 'tint', live: function () { changed(); } }));
    }
    var wasOver = p.intensity > 100;
    sliders.push(slider('Intensity', { min: 0, max: 200, get: function () { return p.intensity; }, set: function (v) { p.intensity = v; }, fmt: pct,
      live: function () { pushFast(); drawStage(); },
      commit: function (v) { if (hasMap(p) && (v > 100 || wasOver)) pushShape(); wasOver = v > 100; } }));
    if (p.blend !== 'shadow') sliders.push(slider('Proteger altas luces (no quemar)', { min: 0, max: 100, get: function () { return p.protectHi || 0; }, set: function (v) { p.protectHi = v; }, fmt: pct,
      commit: function () { pushFast(); } }));
    if (p.blend !== 'shadow') sliders.push(slider('Proteger sombras (conservarlas)', { min: 0, max: 100, get: function () { return p.protectLo || 0; }, set: function (v) { p.protectLo = v; }, fmt: pct,
      commit: function () { pushFast(); } }));
    sliders.forEach(function (s) { panel.appendChild(s); });
    panel.appendChild(el('p', { cls: 'note', text: '«Proteger altas luces» hace que la luz se desvanezca donde la foto ya es clara (Fusionar si): no quema la piel ni pierde textura. «Proteger sombras» hace lo contrario: no levanta lo oscuro, así conservas el volumen y las sombras originales. 0 = sin protección.' }));
    panel.appendChild(el('p', { cls: 'note', text: 'Por encima de 100 % la luz no se vuelve más opaca: su núcleo a plena potencia se agranda, como al subir la potencia de una lámpara.' }));
    function syncColorSliders() { sliders.forEach(function (s) { s._input.value = s._get(); s._out.textContent = s._fmt(s._get()); }); }
    panel.appendChild(el('h3', { text: 'Presets de color' }));
    var chips = el('div', { cls: 'chips' });
    E.COLOR_PRESETS.forEach(function (c) {
      var col = E.lightColor(c);
      chips.appendChild(el('button', { onclick: function () { p.color = E.clone(c); delete p.color.name; renderAll(); pushFast(); } },
        [el('i', { style: 'background:' + E.rgbToHex(col) }), c.name]));
    });
    panel.appendChild(chips);
    panel.appendChild(el('h3', { text: 'Mis colores' }));
    var mine = el('div', { cls: 'chips' });
    USER.colors.forEach(function (c, i) {
      var b = el('button', { title: 'Clic: usar · Clic derecho: borrar', onclick: function () { p.color = E.clone(c.color); renderAll(); pushFast(); } },
        [el('i', { style: 'background:' + E.rgbToHex(E.lightColor(c.color)) }), c.name]);
      b.addEventListener('contextmenu', function (e) { e.preventDefault(); USER.colors.splice(i, 1); saveUser(); renderAll(); });
      mine.appendChild(b);
    });
    mine.appendChild(el('button', { onclick: function () {
      USER.colors.push({ name: hexOf(p).toUpperCase(), color: E.clone(p.color) }); saveUser(); renderAll(); status('Color guardado.', 'ok');
    } }, ['＋ Guardar color actual']));
    panel.appendChild(mine);
  }

  // ---- BRUSH
  var TOOLS = [
    { id: 'paint', name: 'Paint Light', hint: 'Pinta luz (blanco en «Pintura»)' },
    { id: 'erase', name: 'Erase Light', hint: 'Quita luz pintada o de la forma' },
    { id: 'shadow', name: 'Paint Shadow', hint: 'Pinta sombra en una capa de sombra' },
    { id: 'protect', name: 'Light Mask', hint: 'Protege zonas: la luz no llega' },
    { id: 'unprotect', name: 'Unprotect', hint: 'Quita la protección pintada' },
    { id: 'dodge', name: 'Dodge', hint: 'Aclara (capa Dodge & Burn)' },
    { id: 'burn', name: 'Burn', hint: 'Oscurece (capa Dodge & Burn)' }
  ];
  function activateTool(tool) {
    var b = st.brush;
    return run('Preparando pincel', function () {
      var chain = Promise.resolve(), id = st.sel, p = cur();
      if (tool === 'shadow') {
        if (p && p.type === 'shadow') { /* pintar sobre esta sombra */ }
        else chain = createLight('shadow').then(function () { id = st.sel; });
      } else if (tool !== 'dodge' && tool !== 'burn' && id == null) {
        return Promise.reject(new Error('Crea o selecciona una luz primero.'));
      }
      return chain.then(function () {
        var t = tool === 'shadow' ? 'paint' : tool;
        return jsx('lumen_brush', [id == null ? -1 : st.sel, t, b.size, b.hardness, b.opacity, b.flow]);
      }).then(function (r) {
        b.tool = tool; renderAll();
        var w = r.warnings && r.warnings.length ? ' (ajusta a mano: ' + r.warnings.join(', ') + ')' : '';
        return 'Pincel listo sobre ' + r.target + '. Pinta en la foto en Photoshop' + w + '.';
      });
    });
  }
  function renderBrush(panel) {
    if (!st.doc) { panel.appendChild(el('p', { cls: 'empty', text: 'Abre una foto en Photoshop y pulsa ↻.' })); return; }
    panel.appendChild(el('h3', { text: 'Herramientas' }));
    var tools = el('div', { cls: 'tools' });
    TOOLS.forEach(function (t) {
      tools.appendChild(el('button', { cls: 'btn' + (st.brush.tool === t.id ? ' on' : ''), onclick: function () { activateTool(t.id); } },
        [t.name, el('small', { text: t.hint })]));
    });
    panel.appendChild(tools);
    panel.appendChild(el('p', { cls: 'note', text: 'Al elegir una herramienta, LUMEN prepara el pincel de Photoshop sobre la máscara correcta. Pintas directamente sobre la foto y ves la luz al instante; cada trazo se deshace con Ctrl+Z.' }));
    panel.appendChild(el('h3', { text: 'Pincel' }));
    var b = st.brush;
    function reapply() { if (b.tool) activateTool(b.tool); }
    var maxSize = Math.max(50, Math.round(Math.min(st.doc.w, st.doc.h) * 0.8));
    panel.appendChild(slider('Brush Size', { min: 1, max: maxSize, get: function () { return b.size; }, set: function (v) { b.size = v; }, fmt: function (v) { return v + ' px'; }, commit: reapply }));
    panel.appendChild(slider('Hardness (borde)', { min: 0, max: 100, get: function () { return b.hardness; }, set: function (v) { b.hardness = v; }, fmt: pct, commit: reapply }));
    panel.appendChild(slider('Opacity', { min: 1, max: 100, get: function () { return b.opacity; }, set: function (v) { b.opacity = v; }, fmt: pct, commit: reapply }));
    panel.appendChild(slider('Flow', { min: 1, max: 100, get: function () { return b.flow; }, set: function (v) { b.flow = v; }, fmt: pct, commit: reapply }));
    panel.appendChild(el('h3', { text: 'Light Spread' }));
    panel.appendChild(el('p', { cls: 'note', text: 'Expande y suaviza lo que pintaste para que la luz se derrame de forma natural.' }));
    panel.appendChild(slider('Radio de suavizado', { min: 1, max: 400, get: function () { return st.spread; }, set: function (v) { st.spread = v; }, fmt: function (v) { return v + ' px'; } }));
    panel.appendChild(el('button', { cls: 'btn', text: 'Suavizar lo pintado de la luz seleccionada', onclick: function () {
      if (st.sel == null) return status('Selecciona una luz.', 'err');
      run('Suavizando', function () { return jsx('lumen_mask', [st.sel, 'paint', 'blur:' + st.spread]); });
    } }));
  }

  // ---- SHAPE
  var shapeSliders = [];
  function syncShapeInputs() {
    shapeSliders.forEach(function (s) { s._input.value = s._get(); s._out.textContent = s._fmt(s._get()); });
  }
  function renderShape(panel) {
    shapeSliders = [];
    var p = needLight(panel); if (!p) return;
    var t = typeOf(p);
    function add(s) { shapeSliders.push(s); panel.appendChild(s); }
    var live = function () { drawStage(); }, commit = function () { pushShape(); }, move = function () { pushMove(); };
    if (t.shape === 'painted') {
      panel.appendChild(el('p', { cls: 'note', text: 'Esta luz no tiene forma calculada: se pinta con «Paint Light» en BRUSH. Usa «Light Spread» para suavizarla.' }));
      return;
    }
    if (t.shape === 'rim') {
      panel.appendChild(el('h3', { text: 'Luz de contorno' }));
      panel.appendChild(el('p', { cls: 'note', text: 'LUMEN detecta el sujeto (Seleccionar sujeto) y dibuja el borde que da hacia la luz. También puedes girar la flecha en el escenario.' }));
      add(slider('Dirección de la luz', { min: 0, max: 359, get: function () { return p.rimAngle; }, set: function (v) { p.rimAngle = v; }, fmt: function (v) { return v + '°'; }, live: live, commit: commit }));
      add(slider('Ancho del contorno', { min: 0.2, max: 6, step: 0.1, get: function () { return p.rimWidth; }, set: function (v) { p.rimWidth = v; }, fmt: function (v) { return Number(v).toFixed(1) + ' %'; }, commit: commit }));
      add(slider('Suavidad', { min: 0, max: 1, step: 0.01, get: function () { return p.softness; }, set: function (v) { p.softness = v; }, fmt: function (v) { return Math.round(v * 100) + '%'; }, commit: commit }));
      panel.appendChild(el('button', { cls: 'btn', text: 'Recalcular contorno', onclick: pushShape }));
      return;
    }
    panel.appendChild(el('h3', { text: 'Light Positioning' }));
    panel.appendChild(el('p', { cls: 'note', text: 'Lo más fluido: mueve la luz directamente en la foto con la herramienta Mover (V) y usa Ctrl+T para escalar y girar; al volver al panel se actualiza solo. También puedes arrastrarla aquí en el escenario.' }));
    panel.appendChild(el('button', { cls: 'btn', text: '✥ Mover esta luz en la foto', onclick: function () { selectLight(st.sel); } }));
    if (t.shape !== 'ambient') {
      add(slider('Posición X', { min: -20, max: 120, get: function () { return Math.round(p.x * 100); }, set: function (v) { p.x = v / 100; }, fmt: pct, live: live, commit: move }));
      add(slider('Posición Y', { min: -20, max: 120, get: function () { return Math.round(p.y * 100); }, set: function (v) { p.y = v / 100; }, fmt: pct, live: live, commit: move }));
      add(slider('Tamaño', { min: 3, max: 250, get: function () { return Math.round(p.size * 100); }, set: function (v) { p.size = v / 100; }, fmt: pct, live: live, commit: move }));
      add(slider(t.shape === 'tube' ? 'Grosor del tubo' : 'Proporción (ancho/alto)', t.shape === 'tube'
        ? { min: 2, max: 60, get: function () { return Math.round(p.aspect * 100); }, set: function (v) { p.aspect = v / 100; }, fmt: pct, live: live, commit: commit }
        : { min: 20, max: 300, get: function () { return Math.round(p.aspect * 100); }, set: function (v) { p.aspect = v / 100; }, fmt: function (v) { return (v / 100).toFixed(2); }, live: live, commit: commit }));
      add(slider('Dirección (ángulo)', { min: -180, max: 180, get: function () { return Math.round(p.angle); }, set: function (v) { p.angle = v; }, fmt: function (v) { return Math.round(v) + '°'; }, live: live, commit: move }));
    }
    panel.appendChild(el('h3', { text: 'Light Falloff' }));
    add(slider('Difusión (suavidad del borde)', { min: 0, max: 100, get: function () { return Math.round(p.softness * 100); }, set: function (v) { p.softness = v / 100; }, fmt: pct, live: live, commit: commit }));
    add(slider('Caída (falloff)', { min: 20, max: 300, get: function () { return Math.round(p.falloff * 100); }, set: function (v) { p.falloff = v / 100; }, fmt: function (v) { return (v / 100).toFixed(2); }, live: live, commit: commit }));
    if (t.shape !== 'ambient') {
      add(slider('Distancia aparente', { min: 25, max: 400, get: function () { return Math.round(p.distance * 100); }, set: function (v) { p.distance = v / 100; }, fmt: function (v) { return (v / 100).toFixed(2) + '×'; }, live: live, commit: commit }));
      panel.appendChild(el('p', { cls: 'note', text: 'Más lejos = luz más grande, más suave y menos intensa (cuadrado inverso suavizado).' }));
    }
    if (t.shape === 'ambient') return;
    panel.appendChild(el('h3', { text: 'Modifiers' }));
    var mod = el('select');
    E.MODIFIERS.forEach(function (m) { mod.appendChild(el('option', { value: m.id, text: m.name })); });
    mod.value = p.modifier;
    var mh = el('p', { cls: 'note', text: (E.MODIFIERS.filter(function (m) { return m.id === p.modifier; })[0] || {}).hint || '' });
    mod.addEventListener('change', function () { p.modifier = mod.value; renderAll(); pushShape(); });
    panel.appendChild(mod); panel.appendChild(mh);
    if (p.modifier === 'barn_doors') add(slider('Apertura de viseras', { min: 5, max: 100, get: function () { return Math.round(p.barn * 100); }, set: function (v) { p.barn = v / 100; }, fmt: pct, live: live, commit: commit }));
    if (p.modifier === 'fresnel' || t.shape === 'fresnel') add(slider('Enfoque (spot ↔ flood)', { min: 0, max: 100, get: function () { return Math.round(p.focus * 100); }, set: function (v) { p.focus = v / 100; }, fmt: pct, live: live, commit: commit }));
  }

  // ---- MASKS
  function maskBtn(text, which, op, hint) {
    return el('button', { cls: 'btn', title: hint || '', text: text, onclick: function () {
      if (st.sel == null) return status('Selecciona una luz.', 'err');
      run(text, function () { return jsx('lumen_mask', [st.sel, which, typeof op === 'function' ? op() : op]).then(function () { return text + ': listo.'; }); });
    } });
  }
  function renderMask(panel) {
    var p = needLight(panel); if (!p) return;
    panel.appendChild(el('h3', { text: 'Light Occlusion · protección' }));
    panel.appendChild(el('p', { cls: 'note', text: 'Define a qué partes de la foto NO llega esta luz. Usa la detección de sujeto de Photoshop o tu propia selección.' }));
    panel.appendChild(el('div', { cls: 'grid2' }, [
      maskBtn('Proteger el sujeto', 'protect', 'notsubject', 'La luz sólo afecta al fondo'),
      maskBtn('Sólo el sujeto', 'protect', 'subject', 'La luz sólo afecta al sujeto'),
      maskBtn('Limitar a la selección', 'protect', 'selection', 'La luz sólo dentro de tu selección activa'),
      maskBtn('Invertir protección', 'protect', 'invert'),
      maskBtn('Quitar protección', 'protect', 'show')]));
    panel.appendChild(slider('Suavizar el borde', { min: 1, max: 200, get: function () { return st.protectBlur; }, set: function (v) { st.protectBlur = v; }, fmt: function (v) { return v + ' px'; } }));
    panel.appendChild(maskBtn('Suavizar protección', 'protect', function () { return 'blur:' + st.protectBlur; }));
    panel.appendChild(el('div', { cls: 'row' }, [
      el('button', { cls: 'btn', text: '🖌 Pintar protección', onclick: function () { st.tab = 'brush'; activateTool('protect'); } }),
      el('button', { cls: 'btn', text: '🖌 Quitar con pincel', onclick: function () { st.tab = 'brush'; activateTool('unprotect'); } })]));
    panel.appendChild(el('h3', { text: 'Pintura de la luz' }));
    panel.appendChild(el('p', { cls: 'note', text: typeOf(p).shape === 'painted'
      ? 'En esta luz, la pintura es la luz: blanco = luz.'
      : 'Recorta o añade sobre la forma: negro = sin luz, blanco = luz. Mover la luz no borra lo pintado.' }));
    panel.appendChild(el('div', { cls: 'grid2' }, [
      maskBtn('Llenar (todo con luz)', 'paint', 'show'),
      maskBtn('Vaciar (sin luz)', 'paint', 'hide'),
      maskBtn('Invertir', 'paint', 'invert'),
      maskBtn('Desde la selección', 'paint', 'selection')]));
  }

  // ---- FX: pincel de efectos luminosos
  function renderFx(panel) {
    if (!st.doc) { panel.appendChild(el('p', { cls: 'empty', text: 'Abre una foto en Photoshop y pulsa ↻.' })); return; }
    if (CLICK.active) { panel.appendChild(el('h3', { text: 'Colocando efectos' })); return renderClickActive(panel); }
    panel.appendChild(el('h3', { text: 'Efecto' }));
    var grid = el('div', { cls: 'grid3' });
    E.LIGHTS.forEach(function (t) {
      if (!t.fx || t.shape === 'painted') return;
      grid.appendChild(el('button', { cls: 'lightcard' + (FX.type === t.id ? ' on' : ''), title: t.hint, style: FX.type === t.id ? 'border-color:var(--lamp)' : '',
        onclick: function () { FX.type = t.id; renderAll(); } },
        [el('i', { cls: 'ico', style: 'background-image:url(' + lightIcon(t) + ')' }), el('b', { text: t.name })]));
    });
    panel.appendChild(grid);
    panel.appendChild(el('p', { cls: 'note', text: E.LIGHTS_BY_ID[FX.type].hint }));
    panel.appendChild(el('h3', { text: 'Color' }));
    var chips = el('div', { cls: 'chips' });
    E.COLOR_PRESETS.forEach(function (c) {
      var hex = E.rgbToHex(E.lightColor(c)), on = JSON.stringify(c) === JSON.stringify(FX.colorSrc);
      chips.appendChild(el('button', { style: on ? 'border-color:var(--lamp)' : '', onclick: function () {
        FX.color = E.clone(c); delete FX.color.name; FX.colorSrc = c; renderAll();
      } }, [el('i', { style: 'background:' + hex }), c.name]));
    });
    var p = cur();
    if (p) chips.appendChild(el('button', { onclick: function () { FX.color = E.clone(p.color); FX.colorSrc = null; renderAll(); } },
      [el('i', { style: 'background:' + hexOf(p) }), 'Como «' + p.name + '»']));
    panel.appendChild(chips);
    panel.appendChild(el('div', { cls: 'row' }, [el('i', { cls: 'sw', style: 'width:16px;height:16px;border-radius:50%;background:' + E.rgbToHex(E.lightColor(FX.color)) + ';box-shadow:0 0 10px ' + E.rgbToHex(E.lightColor(FX.color)) }),
      el('span', { cls: 'note', text: 'Color de los próximos efectos' })]));
    panel.appendChild(slider('Opacidad (intensidad)', { min: 5, max: 100, get: function () { return FX.intensity; }, set: function (v) { FX.intensity = v; }, fmt: pct }));
    panel.appendChild(slider('Tamaño', { min: 20, max: 400, get: function () { return FX.size; }, set: function (v) { FX.size = v; }, fmt: pct }));
    panel.appendChild(slider('Difusión', { min: 0, max: 100, get: function () { return FX.diffusion; }, set: function (v) { FX.diffusion = v; }, fmt: pct }));
    panel.appendChild(el('button', { cls: 'btn primary', style: 'width:100%;margin-top:6px', text: '📍 Colocar con clics en la foto', onclick: function () { startClick('fx'); } }));
    panel.appendChild(el('button', { cls: 'btn', style: 'width:100%;margin-top:6px', text: 'Añadir en el punto marcado del escenario', onclick: function () {
      var over = fxOver();
      if (st.lastPoint) { over.x = st.lastPoint.x; over.y = st.lastPoint.y; }
      run('Creando efecto', function () { return createLight(FX.type, over); });
    } }));
    panel.appendChild(el('p', { cls: 'note', text: 'Cada efecto es una capa propia dentro de RELIGHT (modo «Aire y brillo»): se mueve con Mover (V), se escala y gira con Ctrl+T, y su color e intensidad se cambian en COLOR.' }));
    panel.appendChild(el('h3', { text: 'Pincel de brillo' }));
    panel.appendChild(el('p', { cls: 'note', text: 'Pinta brillo y halos a mano (contornos de luz, reflejos, ventanas). Usa el color, la opacidad y el tamaño de pincel de BRUSH.' }));
    panel.appendChild(el('button', { cls: 'btn', style: 'width:100%', text: '🖌 Pintar brillo con el pincel', onclick: function () {
      run('Creando pincel de brillo', function () {
        return createLight('glow_paint', { color: E.clone(FX.color), intensity: FX.intensity }).then(function () {
          st.tab = 'brush'; activateTool('paint'); return 'Capa de brillo lista.';
        });
      });
    } }));
  }

  // ---- TONES: máscaras de luminosidad, Dodge & Burn y control selectivo
  function needScene() { return st.scene || { relight: false, tones: {} }; }
  function renderTones(panel) {
    if (!st.doc) { panel.appendChild(el('p', { cls: 'empty', text: 'Abre una foto en Photoshop y pulsa ↻.' })); return; }
    var sc = needScene();
    panel.appendChild(el('h3', { text: 'Control selectivo de luces y sombras' }));
    function tone(kind, label, hint) {
      panel.appendChild(slider(label, { min: 0, max: 100, get: function () { return sc.tones[kind] || 0; }, set: function (v) { sc.tones[kind] = v; }, fmt: pct,
        commit: function (v) {
          run(label, function () { return jsx('lumen_tone', [kind, v, 'false']).then(function (r) { st.scene = r; return v ? label + ': ' + v + '%.' : label + ': apagado.'; }); });
        } }));
      panel.appendChild(el('p', { cls: 'note', text: hint }));
    }
    tone('recover', 'Recuperar luces', 'Oscurece sólo las zonas claras (máscara de luces 2): cielos, piel quemada, ventanas.');
    tone('open', 'Abrir sombras', 'Aclara sólo las zonas oscuras (máscara de sombras 2) sin tocar las luces.');
    panel.appendChild(el('button', { cls: 'btn', text: 'Recalcular máscaras con la foto actual', onclick: function () {
      run('Recalculando', function () {
        var chain = Promise.resolve();
        ['recover', 'open'].forEach(function (k) {
          if (sc.tones[k]) chain = chain.then(function () { return jsx('lumen_tone', [k, sc.tones[k], 'true']).then(function (r) { st.scene = r; }); });
        });
        return chain.then(function () { return 'Máscaras recalculadas.'; });
      });
    } }));

    panel.appendChild(el('h3', { text: 'Nitidez / detalle' }));
    panel.appendChild(el('p', { cls: 'note', text: 'Devuelve la textura que la luz aplana (piel, tela, pelo): una copia de la foto con Paso alto en Superponer, encima de las luces.' }));
    if (sc.detailRadius === undefined) sc.detailRadius = 3;
    function det(msg) { run('Nitidez', function () { return jsx('lumen_detail', [sc.detail || 0, sc.detailRadius]).then(function (r) { sc.detail = r.amount; return msg; }); }); }
    panel.appendChild(slider('Cantidad', { min: 0, max: 100, get: function () { return sc.detail || 0; }, set: function (v) { sc.detail = v; }, fmt: pct,
      commit: function (v) { det(v ? 'Nitidez: ' + v + '%.' : 'Nitidez apagada.'); } }));
    panel.appendChild(slider('Radio (fino ↔ grueso)', { min: 0.5, max: 20, step: 0.5, get: function () { return sc.detailRadius; }, set: function (v) { sc.detailRadius = v; }, fmt: function (v) { return v + ' px'; },
      commit: function (v) { if (sc.detail) det('Radio de nitidez: ' + v + ' px.'); } }));

    panel.appendChild(el('h3', { text: 'Máscaras de luminosidad' }));
    panel.appendChild(el('p', { cls: 'note', text: 'Se calculan con la foto sin luces de LUMEN. Nivel 1 = amplio, 3 = sólo lo más extremo.' }));
    var range = el('select');
    [['lights', 'Luces'], ['mids', 'Medios tonos'], ['darks', 'Sombras']].forEach(function (o) { range.appendChild(el('option', { value: o[0], text: o[1] })); });
    range.value = TONE.range;
    range.addEventListener('change', function () { TONE.range = range.value; renderAll(); });
    var lvl = el('select');
    [1, 2, 3].forEach(function (n) { lvl.appendChild(el('option', { value: n, text: 'Nivel ' + n })); });
    lvl.value = TONE.level; lvl.disabled = TONE.range === 'mids';
    lvl.addEventListener('change', function () { TONE.level = Number(lvl.value); });
    panel.appendChild(el('div', { cls: 'row' }, [el('div', { cls: 'grow' }, [range]), el('div', { cls: 'grow' }, [lvl])]));
    function lum(target, text) {
      return el('button', { cls: 'btn', text: text, onclick: function () {
        if (target !== 'selection' && st.sel == null) return status('Selecciona una luz.', 'err');
        run(text, function () {
          return jsx('lumen_lumsel', [TONE.range, TONE.level, target, st.sel == null ? -1 : st.sel]).then(function () {
            return target === 'selection' ? 'Selección cargada en Photoshop: úsala con cualquier ajuste o pinta dentro.' : text + ': listo.';
          });
        });
      } });
    }
    panel.appendChild(el('div', { cls: 'grid2' }, [
      lum('selection', 'Cargar como selección'),
      lum('protect', 'Luz sólo en ese rango'),
      lum('paint', 'Pintura de la luz = rango')]));
    var p = cur();
    panel.appendChild(el('p', { cls: 'note', text: p ? '«Luz sólo en ese rango» limita «' + p.name + '» a esos tonos (p. ej. luz sólo en las sombras).' : 'Selecciona una luz para limitarla a un rango de tonos.' }));

    panel.appendChild(el('h3', { text: 'Dodge & Burn' }));
    panel.appendChild(el('div', { cls: 'grid2' }, [
      el('button', { cls: 'btn' + (st.brush.tool === 'dodge' ? ' on' : ''), text: '☀ Dodge (aclarar)', onclick: function () { activateTool('dodge'); } }),
      el('button', { cls: 'btn' + (st.brush.tool === 'burn' ? ' on' : ''), text: '☾ Burn (oscurecer)', onclick: function () { activateTool('burn'); } })]));
    panel.appendChild(el('p', { cls: 'note', text: 'Pinta en la capa «LUMEN · Dodge & Burn» (gris 50 % en Luz suave). Tamaño y opacidad del pincel en BRUSH; para D&B fino usa opacidad 5–15 %.' }));
  }

  // ---- LAYERS
  function renderRelight(panel) {
    var sc = needScene();
    panel.appendChild(el('h3', { text: 'Capa RELIGHT' }));
    if (!sc.relight) {
      panel.appendChild(el('p', { cls: 'note', text: 'Todas las luces y efectos van dentro de un grupo editable «LUMEN · RELIGHT». Se crea solo con la primera luz.' }));
      panel.appendChild(el('button', { cls: 'btn', text: 'Crear capa Relight (y meter las luces actuales)', onclick: function () {
        run('Creando Relight', function () { return jsx('lumen_relight', ['create', 0]).then(function (r) { st.scene = r; return sync(false); }); });
      } }));
      return;
    }
    function rl(op, v, msg) { run('Relight', function () { return jsx('lumen_relight', [op, v]).then(function (r) { st.scene = r; renderAll(); return msg; }); }); }
    panel.appendChild(el('div', { cls: 'row' }, [
      el('button', { cls: 'btn' + (sc.visible ? ' on' : ''), text: sc.visible ? '● Relight encendido' : '○ Relight apagado', title: 'Antes / después',
        onclick: function () { rl('visible', String(!sc.visible), sc.visible ? 'Relight apagado (foto original).' : 'Relight encendido.'); } })]));
    panel.appendChild(slider('Intensidad general', { min: 0, max: 100, get: function () { return sc.opacity; }, set: function (v) { sc.opacity = v; }, fmt: pct,
      commit: function (v) { rl('opacity', v, 'Intensidad general: ' + v + '%.'); } }));
    panel.appendChild(slider('Atenuar escena', { min: 0, max: 90, get: function () { return sc.dim || 0; }, set: function (v) { sc.dim = v; }, fmt: pct,
      commit: function (v) { rl('dim', v, v ? 'Escena atenuada ' + v + '%: tus luces resaltan más.' : 'Escena sin atenuar.'); } }));
    panel.appendChild(el('button', { cls: 'btn primary', style: 'width:100%;margin-top:6px', text: '⤓ Hornear: una sola capa con la foto iluminada', onclick: function () {
      if (!window.confirm('Se creará un clon de tu foto con toda la luz aplicada y se borrarán las capas de luz (Ctrl+Z lo deshace). ¿Seguir?')) return;
      run('Horneando la luz', function () { return jsx('lumen_bake').then(function (r) { return sync(true).then(function () { return 'Capa «' + r.name + '» creada encima de tu foto.'; }); }); });
    } }));
    panel.appendChild(el('p', { cls: 'note', text: 'Atenuar oscurece la foto bajo las luces (como bajar la luz ambiente del set) para que la iluminación nueva mande.' }));
  }
  function renderLayers(panel) {
    if (!st.doc) { panel.appendChild(el('p', { cls: 'empty', text: 'Abre una foto en Photoshop y pulsa ↻.' })); return; }
    renderRelight(panel);
    panel.appendChild(el('h3', { text: 'Light Stacking · ' + st.lights.length + ' luz(es)' }));
    if (!st.lights.length) panel.appendChild(el('p', { cls: 'empty', text: 'Todavía no hay luces. Crea una en LIGHTS o aplica un preset.' }));
    st.lights.forEach(function (l) {
      var p = PARAMS[l.id];
      panel.appendChild(el('div', { cls: 'layer' + (l.id === st.sel ? ' sel' : '') }, [
        el('button', { cls: 'eye', title: 'Encender / apagar', text: l.visible ? '●' : '○', onclick: function () {
          run('Cambiando visibilidad', function () {
            return jsx('lumen_visible', [l.id, String(!l.visible)]).then(function () { l.visible = !l.visible; p.visible = l.visible; renderAll(); return l.visible ? 'Luz encendida.' : 'Luz apagada.'; });
          });
        } }),
        el('i', { cls: 'sw', style: 'background:' + hexOf(p) + ';box-shadow:0 0 8px ' + hexOf(p) }),
        el('div', { cls: 'nm', onclick: function () { selectLight(l.id); } }, [l.name, el('small', { text: typeOf(p).name + ' · ' + Math.round(p.intensity) + '% · ' + E.BLENDS[p.blend].name.split(' (')[0] })]),
        el('button', { cls: 'x', title: 'Solo: apaga las demás', text: '◎', onclick: function () { solo(l.id); } }),
        el('button', { cls: 'x', title: 'Duplicar', text: '⧉', onclick: function () { st.sel = l.id; duplicateSel(); } }),
        el('button', { cls: 'x', title: 'Borrar', text: '✕', onclick: function () { deleteSel(l.id); } })]));
    });
    panel.appendChild(el('p', { cls: 'note', text: 'Cada luz es un grupo «LUMEN · …» dentro de «LUMEN · RELIGHT» en el panel Capas de Photoshop: puedes moverlo, agruparlo o cambiar su opacidad también desde allí. La foto original nunca se modifica.' }));
    panel.appendChild(el('p', { cls: 'note', text: 'Dodge & Burn: ' + (st.doc.dodgeBurn ? 'capa creada.' : 'se crea al usar Dodge o Burn.') }));
  }
  function solo(id) {
    run('Solo', function () {
      var chain = Promise.resolve();
      st.lights.forEach(function (l) {
        var want = l.id === id;
        if (l.visible !== want) chain = chain.then(function () { return jsx('lumen_visible', [l.id, String(want)]); }).then(function () { l.visible = want; PARAMS[l.id].visible = want; });
      });
      return chain.then(function () { renderAll(); return 'Sólo «' + PARAMS[id].name + '» encendida.'; });
    });
  }

  // ---- PRESETS
  function applySetup(name, list) {
    return run('Aplicando ' + name, function () {
      var chain = Promise.resolve();
      list.forEach(function (lp) {
        chain = chain.then(function () {
          var over = E.clone(lp); var type = over.type; delete over.type;
          return createLight(type, over).catch(function (e) { status(lp.name + ': ' + e.message, 'err'); });
        });
      });
      return chain.then(function () { return 'Preset «' + name + '» aplicado: cada luz es editable.'; });
    });
  }
  function renderPresets(panel) {
    if (!st.doc) { panel.appendChild(el('p', { cls: 'empty', text: 'Abre una foto en Photoshop y pulsa ↻.' })); return; }
    panel.appendChild(el('h3', { text: 'Presets cinematográficos' }));
    panel.appendChild(el('p', { cls: 'note', text: 'Crean varias luces editables (no son filtros). Los que llevan contorno usan la detección de sujeto.' }));
    E.SETUPS.forEach(function (s) {
      panel.appendChild(el('button', { cls: 'btn', style: 'width:100%;text-align:left;margin-bottom:6px', onclick: function () { applySetup(s.name, s.lights()); } },
        [el('b', { text: s.name }), el('div', { cls: 'note', style: 'margin:2px 0 0', text: s.desc })]));
    });
    panel.appendChild(el('h3', { text: 'Mis presets' }));
    var nm = el('input', { type: 'text', placeholder: 'Nombre del preset' });
    panel.appendChild(el('div', { cls: 'row' }, [el('div', { cls: 'grow' }, [nm]), el('button', { cls: 'btn primary', text: 'Guardar luces actuales', onclick: function () {
      if (!st.lights.length) return status('No hay luces que guardar.', 'err');
      var name = nm.value.trim() || ('Preset ' + (USER.setups.length + 1));
      var lights = st.lights.slice().reverse().map(function (l) { return E.clone(PARAMS[l.id]); });
      USER.setups.push({ name: name, lights: lights }); saveUser(); renderAll();
      status('Preset «' + name + '» guardado en Documentos › LUMEN STUDIO.', 'ok');
    } })]));
    if (!USER.setups.length) panel.appendChild(el('p', { cls: 'note', text: 'Guarda aquí tus esquemas de luces para reutilizarlos en otras fotos.' }));
    USER.setups.forEach(function (s, i) {
      panel.appendChild(el('div', { cls: 'row' }, [
        el('button', { cls: 'btn grow', style: 'text-align:left', text: s.name + ' · ' + s.lights.length + ' luz(es)', onclick: function () { applySetup(s.name, s.lights); } }),
        el('button', { cls: 'btn danger', text: '✕', title: 'Borrar preset', onclick: function () { USER.setups.splice(i, 1); saveUser(); renderAll(); } })]));
    });
  }

  // ------------------------------------------------------------------ arranque
  Array.prototype.forEach.call(document.querySelectorAll('#tabs button'), function (b) {
    b.addEventListener('click', function () { st.tab = b.getAttribute('data-tab'); renderAll(); });
  });
  $('btnSync').addEventListener('click', function () { run('Leyendo Photoshop', function () { return sync(true); }); });
  // Al volver al panel sólo se leen las luces (rápido). La miniatura duplica el documento, así que
  // se rehace únicamente con ↻ o al cambiar de foto: hacerlo seguido interfiere con Generator de Photoshop.
  window.addEventListener('focus', function () {
    if (!CEP || drag || DRAW.active || CLICK.active || QUICK.active) return;
    run('Sincronizando', function () { return sync(false); });
  });
  // el editor avisa cuando aplica cambios
  try {
    if (CEP && window.__adobe_cep__.addEventListener) window.__adobe_cep__.addEventListener('com.fotoneando.lumen.applied', function () {
      run('Leyendo los cambios del editor', function () { return sync(true); });
    });
  } catch (e) { /* sin eventos: se sincroniza al recibir el foco */ }
  loadUser();
  renderAll();
  if (CEP) run('Conectando con Photoshop', function () { return jsx('lumen_ping').then(function () { return sync(true); }); });
  else status('Abre este panel dentro de Photoshop: Ventana › Extensiones › LUMEN STUDIO.', 'err');
})();
