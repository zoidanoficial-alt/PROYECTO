/* LUMEN STUDIO · Editor de luz (ventana flotante, estilo filtro radial de Camera Raw).
 * Se ve la foto en grande: clic y arrastrar crea una luz del tamaño dibujado; los tiradores la
 * estiran por cada eje, la giran o la mueven. «Aplicar» crea/actualiza las capas en Photoshop.
 * La vista previa es la misma composición que el escenario del panel; el resultado final es el de Photoshop.
 */
(function () {
  'use strict';
  var E = window.LumenEngine;
  var CEP = !!window.__adobe_cep__;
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
      var call = fn + '(' + (args || []).map(function (a) { return JSON.stringify(String(a)); }).join(',') + ')';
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
    overlay: true, preview: true, orig: {}, deleted: [], undo: [], redo: [], dirty: false, output: 'bake'
  };
  try { ED.output = localStorage.getItem('lumen-editor-output') || 'bake'; } catch (e) { /* sin almacenamiento */ }
  var TOOLS = E.LIGHTS.filter(function (t) { return ['painted', 'rim', 'ambient'].indexOf(t.shape) < 0 && !t.shadow; });
  function typeOf(p) { return E.LIGHTS_BY_ID[p.type] || E.LIGHTS[0]; }
  function editable(p) { var s = typeOf(p).shape; return s !== 'painted' && s !== 'rim' && s !== 'ambient'; }
  function hexOf(p) { return E.rgbToHex(E.lightColor(p.color)); }
  function cur() { for (var i = 0; i < ED.lights.length; i++) if (ED.lights[i].uid === ED.sel) return ED.lights[i]; return null; }
  function snapshot() { return JSON.stringify({ lights: ED.lights, sel: ED.sel, deleted: ED.deleted }); }
  function pushUndo() { ED.undo.push(snapshot()); if (ED.undo.length > 80) ED.undo.shift(); ED.redo = []; ED.dirty = true; }
  function restore(s) { var o = JSON.parse(s); ED.lights = o.lights; ED.sel = o.sel; ED.deleted = o.deleted; }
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
    var pad = 24, s = Math.min((w - 2 * pad) / ED.doc.w, (h - 2 * pad) / ED.doc.h);
    var vw = ED.doc.w * s, vh = ED.doc.h * s;
    return { w: w, h: h, s: s, ox: Math.round((w - vw) / 2), oy: Math.round((h - vh) / 2), vw: vw, vh: vh };
  }
  function toView(x, y) { return { x: VIEW.ox + x * VIEW.s, y: VIEW.oy + y * VIEW.s }; }
  function toDoc(e) {
    var r = cv.getBoundingClientRect();
    return { x: (e.clientX - r.left - VIEW.ox) / VIEW.s, y: (e.clientY - r.top - VIEW.oy) / VIEW.s, vx: e.clientX - r.left, vy: e.clientY - r.top };
  }
  var COMP = { surface: 'color-dodge', air: 'lighter', screen: 'screen', soft: 'soft-light', tint: 'color', shadow: 'multiply' };
  var cache = {};
  function lightLayer(L, q) {
    var p = L.p, pw = Math.max(16, Math.round(VIEW.vw / q)), ph = Math.max(16, Math.round(VIEW.vh / q));
    var key = JSON.stringify(p) + '|' + pw + 'x' + ph;
    if (cache[L.uid] && cache[L.uid].key === key) return cache[L.uid].c;
    var m = E.renderEmission(p, pw, ph, ED.doc.w, ED.doc.h);
    var c = document.createElement('canvas'); c.width = pw; c.height = ph;
    var cg = c.getContext('2d'), id = cg.createImageData(pw, ph), rgb = E.fillColor(p), op = Math.min(100, p.intensity) / 100;
    var pr = p.blend !== 'shadow' ? E.protectRange(p.protectHi) : null, lum = pr ? lumaAt(pw, ph) : null;
    for (var i = 0; i < m.length; i++) {
      var f = 1;
      if (lum) { var y = lum[i]; f = y <= pr.lo ? 1 : y >= pr.hi ? 0 : (pr.hi - y) / (pr.hi - pr.lo); }   // «Fusionar si» como en Photoshop
      id.data[i * 4] = rgb[0] * 255; id.data[i * 4 + 1] = rgb[1] * 255; id.data[i * 4 + 2] = rgb[2] * 255; id.data[i * 4 + 3] = m[i] * op * f;
    }
    cg.putImageData(id, 0, 0);
    cache[L.uid] = { key: key, c: c };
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
    if (ED.img) g.drawImage(ED.img, VIEW.ox, VIEW.oy, VIEW.vw, VIEW.vh);
    else { g.fillStyle = '#3a3d44'; g.fillRect(VIEW.ox, VIEW.oy, VIEW.vw, VIEW.vh); }
    if (ED.preview) {
      if (ED.dim > 0) { g.fillStyle = 'rgba(0,0,0,' + ED.dim / 100 + ')'; g.fillRect(VIEW.ox, VIEW.oy, VIEW.vw, VIEW.vh); }
      var q = drag ? 3 : 1.5;
      for (var i = ED.lights.length - 1; i >= 0; i--) {
        var L = ED.lights[i];
        if (!L.p.visible || !editable(L.p)) continue;
        g.globalCompositeOperation = COMP[L.p.blend] || 'screen';
        g.drawImage(lightLayer(L, q), VIEW.ox, VIEW.oy, VIEW.vw, VIEW.vh);
        g.globalCompositeOperation = 'source-over';
      }
    }
    if (ED.overlay) drawOverlay();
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
  cv.addEventListener('pointerdown', function (e) {
    if (!ED.doc || busy || e.button !== 0) return;
    var m = toDoc(e), H = hit(m), pre = snapshot();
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
  cv.addEventListener('wheel', function (e) {
    var S = cur(); if (!S || !editable(S.p) || busy) return;
    e.preventDefault();
    if (Date.now() - wheelT > 600) pushUndo();
    wheelT = Date.now();
    var k = geom(S.p), f = Math.pow(1.1, -e.deltaY / 100);
    setGeom(S.p, k.cx, k.cy, k.ru * f, k.rv * f, k.a);
    draw(); syncSide();
  }, { passive: false });
  window.addEventListener('resize', draw);
  window.addEventListener('keydown', function (e) {
    if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT')) return;
    var k = e.key.toLowerCase();
    if ((e.ctrlKey || e.metaKey) && k === 'z') { e.preventDefault(); if (e.shiftKey) redo(); else undo(); }
    else if (k === 'delete' || k === 'backspace') { e.preventDefault(); removeSel(); }
    else if (k === 'h') { ED.overlay = !ED.overlay; $('optOverlay').checked = ED.overlay; draw(); }
    else if (k === 'p') { ED.preview = !ED.preview; $('optPreview').checked = ED.preview; draw(); }
    else if (k === 'escape') cancel();
    else if (k === 'enter') apply();
  });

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
      if (!started) { pushUndo(); started = true; }
      var x = Number(inp.value); o.set(x); out.textContent = (o.fmt || String)(x); draw();
    });
    inp.addEventListener('change', function () { started = false; });
    var box = el('div', { cls: 'ctl' }, [el('div', { cls: 'lbl' }, [el('span', { text: label }), out]), inp]);
    box._sync = function () { inp.value = o.get(); out.textContent = (o.fmt || String)(o.get()); };
    sideSliders.push(box);
    return box;
  }
  function syncSide() { sideSliders.forEach(function (s) { s._sync(); }); }
  var pct = function (v) { return Math.round(v) + '%'; };
  function renderSide() {
    var side = $('eside'); side.innerHTML = ''; sideSliders = [];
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
    var L = cur();
    if (L) renderSelected(side, L);
    side.appendChild(el('h3', { text: 'Acabado: nitidez / detalle' }));
    side.appendChild(el('p', { cls: 'note', text: 'Devuelve la textura que la luz aplana. Se aplica en Photoshop al pulsar Aplicar (no se ve en esta vista previa).' }));
    side.appendChild(slider('Nitidez', { min: 0, max: 100, get: function () { return ED.detail; }, set: function (v) { ED.detail = v; }, fmt: pct }));
    side.appendChild(slider('Radio', { min: 0.5, max: 20, step: 0.5, get: function () { return ED.detailRadius; }, set: function (v) { ED.detailRadius = v; }, fmt: function (v) { return v + ' px'; } }));
    side.appendChild(el('h3', { text: 'Luces (' + ED.lights.length + ')' }));
    var list = el('div', { cls: 'elist' });
    ED.lights.forEach(function (x) {
      list.appendChild(el('div', { cls: 'layer' + (x.uid === ED.sel ? ' sel' : '') }, [
        el('button', { cls: 'eye', text: x.p.visible ? '●' : '○', title: 'Encender / apagar', onclick: function () { pushUndo(); x.p.visible = !x.p.visible; renderSide(); draw(); } }),
        el('i', { cls: 'sw', style: 'background:' + hexOf(x.p) }),
        el('div', { cls: 'nm', onclick: function () { ED.sel = x.uid; renderSide(); draw(); } }, [x.p.name,
          el('small', { text: typeOf(x.p).name + (x.id == null ? ' · nueva' : '') + (editable(x.p) ? '' : ' · se edita en el panel') })])]));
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
  }
  function removeSel() {
    var L = cur(); if (!L) return;
    pushUndo();
    if (L.id != null) ED.deleted.push(L.id);
    ED.lights = ED.lights.filter(function (x) { return x !== L; });
    ED.sel = ED.lights.length ? ED.lights[0].uid : null;
    renderSide(); draw();
  }

  // ------------------------------------------------------------------ Photoshop: cargar y aplicar
  function load() {
    return run('Leyendo Photoshop', function () {
      return jsx('lumen_list').then(function (r) {
        if (!r.open) throw new Error('Abre una foto en Photoshop y pulsa ↻.');
        ED.doc = { name: r.name, w: r.w, h: r.h };
        ED.dim = r.scene && r.scene.relight && r.scene.visible ? (r.scene.dim || 0) : 0;
        ED.detail = ED.detail0 = (r.scene && r.scene.detail) || 0;
        ED.detailRadius = ED.radius0 = (r.scene && r.scene.detailRadius) || 3;
        $('docName').textContent = r.name + ' · ' + r.w + '×' + r.h;
        ED.lights = []; ED.orig = {}; ED.deleted = []; ED.undo = []; ED.redo = []; ED.dirty = false; cache = {};
        r.lights.forEach(function (l) {
          var p = null;
          try { p = l.params ? JSON.parse(l.params) : null; } catch (e) { p = null; }
          if (!p) p = E.newLight('painted', { name: l.name });
          p.name = l.name; p.visible = l.visible;
          if (l.corners && editable(p)) E.fromCorners(p, l.corners, r.w, r.h);   // pudo moverse en Photoshop
          ED.lights.push({ uid: ED.nextUid++, id: l.id, p: p });
          ED.orig[l.id] = JSON.stringify(p);
        });
        ED.sel = ED.lights.length ? ED.lights[0].uid : null;
        renderSide(); draw();
        return loadPhoto();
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
        lumaCache = null;
        try { img.src = 'data:image/jpeg;base64,' + fs.readFileSync(f).toString('base64'); }
        catch (e) { img.src = 'file:///' + f.replace(/^\//, '') + '?t=' + Date.now(); }
      });
    });
  }
  function writeTile(p) {
    if (!fs) throw new Error('El editor necesita Node (CEP) para crear las formas de luz.');
    var t = E.renderTile(p, 1024, ED.doc.w, ED.doc.h);
    var f = path.join(os.tmpdir(), 'lumen_' + Date.now() + '_' + Math.floor(Math.random() * 1e6) + '.png');
    fs.writeFileSync(f, E.encodeAlphaPNG(t.pix, t.w, t.h, zlib));
    return { path: f.replace(/\\/g, '/'), tw: t.tw, th: t.th };
  }
  function cfgFor(p, withShape) {
    var c = { name: p.name, hex: E.rgbToHex(E.fillColor(p)), blend: E.BLENDS[p.blend].ps, opacity: Math.round(Math.min(100, p.intensity)),
      visible: p.visible !== false, painted: false, params: JSON.stringify(p) };
    if (withShape) {
      var t = writeTile(p);
      c.tile = t.path; c.tw = t.tw; c.th = t.th; c.cx = p.x * ED.doc.w; c.cy = p.y * ED.doc.h; c.angle = p.angle;
    }
    return c;
  }
  // ¿Cambió algo que exige rehacer la forma (y no sólo color, intensidad, modo o nombre)?
  function shapeChanged(a, b) {
    var keys = ['x', 'y', 'size', 'aspect', 'angle', 'softness', 'falloff', 'distance', 'focus', 'modifier', 'barn', 'type'];
    for (var i = 0; i < keys.length; i++) if (JSON.stringify(a[keys[i]]) !== JSON.stringify(b[keys[i]])) return true;
    return (a.intensity > 100 || b.intensity > 100) && a.intensity !== b.intensity;
  }
  function apply() {
    if (!ED.doc || busy) return;
    var todo = [];
    ED.deleted.forEach(function (id) { todo.push({ kind: 'delete', id: id }); });
    // de abajo hacia arriba, para que las nuevas queden en el mismo orden que en la lista
    ED.lights.slice().reverse().forEach(function (L) {
      if (L.id == null) { todo.push({ kind: 'create', L: L }); return; }
      var now = JSON.stringify(L.p);
      if (now === ED.orig[L.id]) return;
      todo.push({ kind: editable(L.p) && shapeChanged(JSON.parse(ED.orig[L.id]), L.p) ? 'reshape' : 'update', L: L });
    });
    var bake = ED.output === 'bake' && ED.lights.some(function (L) { return L.p.visible !== false; });
    var detailChanged = ED.detail !== ED.detail0 || (ED.detail > 0 && ED.detailRadius !== ED.radius0);
    if (!todo.length && !bake && !detailChanged) { close(); return; }
    run('Aplicando ' + todo.length + ' cambio(s) en Photoshop', function () {
      var chain = Promise.resolve(), done = 0;
      todo.forEach(function (t) {
        chain = chain.then(function () {
          status('Aplicando en Photoshop… ' + (++done) + ' de ' + todo.length, 'busy');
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
      if (bake) chain = chain.then(function () {
        status('Combinando la luz con un clon de la foto…', 'busy');
        return jsx('lumen_bake').then(function (r) { ED.baked = r.name; });
      });
      return chain.then(function () {
        ED.deleted = []; ED.dirty = false;
        notifyPanel();
        setTimeout(close, 400);
        return ED.baked ? 'Listo: capa «' + ED.baked + '» creada encima de tu foto.' : 'Aplicado en Photoshop.';
      });
    });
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
  $('btnRedo').addEventListener('click', redo);
  $('btnReload').addEventListener('click', function () {
    if (ED.dirty && !window.confirm('Volver a leer Photoshop descarta los cambios sin aplicar. ¿Seguir?')) return;
    load();
  });
  $('optOutput').value = ED.output;
  $('optOutput').addEventListener('change', function () {
    ED.output = this.value;
    try { localStorage.setItem('lumen-editor-output', ED.output); } catch (e) { /* sin almacenamiento */ }
    status(ED.output === 'bake' ? 'Al aplicar se creará UNA capa: un clon de tu foto con la luz ya puesta.'
      : 'Al aplicar se crearán las capas de luz editables dentro de RELIGHT.', 'ok');
  });
  $('btnCancel').addEventListener('click', cancel);
  $('btnApply').addEventListener('click', apply);

  renderSide(); draw();
  if (CEP) load(); else status('Abre el editor desde Photoshop: panel LUMEN STUDIO › «Abrir editor».', 'err');
  window.LumenEditor = { ED: ED, setGeom: setGeom, geom: geom, view: function () { return VIEW; }, handles: function () { var L = cur(); return L ? handles(L) : null; } };   // para las pruebas
})();
