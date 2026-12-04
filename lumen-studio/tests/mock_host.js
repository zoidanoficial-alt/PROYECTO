/* Photoshop simulado SÓLO para las pruebas del panel en un navegador (no se instala con el plugin).
   Registra cada llamada que hace el panel y mantiene una lista de luces como lo haría lumen.jsx. */
(function () {
  var S = { nextId: 100, lights: [], calls: [], files: {}, clicks: [], scene: { relight: false, tones: { recover: 0, open: 0 } } };
  window.__LUMEN_TEST__ = S;
  function args(call) {
    var m = /^(\w+)\((.*)\)$/.exec(call);
    return { fn: m[1], a: m[2] ? JSON.parse('[' + m[2] + ']') : [] };
  }
  function corners(cx, cy, w, h, ang) {
    var a = ang * Math.PI / 180, out = [];
    [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]].forEach(function (q) {
      out.push(cx + q[0] * Math.cos(a) - q[1] * Math.sin(a), cy + q[0] * Math.sin(a) + q[1] * Math.cos(a)); });
    return out;
  }
  S.corners = corners;
  function ok(d) { return JSON.stringify({ ok: true, data: d }); }
  function find(id) { return S.lights.filter(function (l) { return l.id === Number(id); })[0]; }
  var H = {
    lumen_ping: function () { return ok({ version: '1.0.0', ps: '19.1.0' }); },
    lumen_list: function () { return ok({ open: true, name: 'retrato.psd', w: 6000, h: 4000, dodgeBurn: S.db || null,
      masks: (S.masks || []).map(function (m) { return { id: m.id, name: m.name, visible: m.visible, params: m.params }; }),
      develop: S.develop ? { id: S.develop.id, visible: true, params: S.develop.params } : null,
      scene: S.scene, lights: S.lights.map(function (l) { return { id: l.id, name: l.name, visible: l.visible, opacity: l.opacity, params: l.params, corners: l.corners || null }; }) }); },
    lumen_preview: function () { return ok({ w: 720, h: 480 }); },
    lumen_mask_apply: function (cfg, replaceId) { cfg = JSON.parse(cfg); S.masks = S.masks || []; var id = S.nextId++;
      var rec = { id: id, name: cfg.name, visible: cfg.visible, params: cfg.params, cfg: cfg };
      if (replaceId) { var k = S.masks.findIndex(function (m) { return m.id === Number(replaceId); }); if (k < 0) return JSON.stringify({ ok: false, error: 'no existe' }); S.masks[k] = rec; }
      else S.masks.push(rec);
      return ok({ id: id, method: 'aplicar imagen', warning: '' }); },
    lumen_mask_delete: function (id) { S.masks = (S.masks || []).filter(function (m) { return m.id !== Number(id); }); return ok({}); },
    lumen_mask_visible: function (id, on) { (S.masks || []).forEach(function (m) { if (m.id === Number(id)) m.visible = on === 'true'; }); return ok({}); },
    lumen_develop_source: function (f) { S.devSource = f; return ok({ w: 0, h: 0, bits: '8' }); },   // la prueba deja el PNG en /tmp/lumen_develop_src.png
    lumen_develop_place: function (png, cfg) { cfg = JSON.parse(cfg); S.devPlaced = (S.devPlaced || []).concat([{ png: png, mode: cfg.mode, replaceId: cfg.replaceId }]);
      if (cfg.mode === 'devdoc') { S.docs = (S.docs || 0) + 1; return ok({ id: 700 + S.docs, name: 'LUMEN · REVELADO', doc: 'retrato revelado' }); }
      if (cfg.replaceId && (!S.develop || S.develop.id !== Number(cfg.replaceId))) return JSON.stringify({ ok: false, error: 'no existe' });
      S.develop = { id: S.nextId++, params: cfg.params }; return ok({ id: S.develop.id, name: 'LUMEN · REVELADO' }); },
    lumen_develop_delete: function (id) { S.develop = null; return ok({}); },
    lumen_subjectmap: function (f, side) { S.subjectCalls = (S.subjectCalls || 0) + 1; return ok({ w: 1024, h: 683 }); },
    lumen_create: function (cfg) { cfg = JSON.parse(cfg); var id = S.nextId++; if (cfg.exposure) S.exposure = (S.exposure || 0) + 1;
      S.lights.unshift({ id: id, name: cfg.name, visible: true, opacity: cfg.opacity, params: cfg.params, hex: cfg.hex, blend: cfg.blend, tile: cfg.tile, painted: cfg.painted,
        corners: cfg.tile ? corners(cfg.cx, cfg.cy, cfg.tw, cfg.th, cfg.angle) : null });
      if (!S.scene.relight) { S.scene.relight = true; S.scene.opacity = 100; S.scene.visible = true; S.scene.dim = 0; }
      return ok({ id: id, fillId: id + 1000, method: 'aplicar imagen', warning: '' }); },
    lumen_update: function (id, cfg) { cfg = JSON.parse(cfg); var l = find(id); if (!l) return JSON.stringify({ ok: false, error: 'no existe' });
      ['name', 'hex', 'blend', 'opacity', 'params', 'map'].forEach(function (k) { if (cfg[k] !== undefined && cfg[k] !== '') l[k] = cfg[k]; });
      return ok({ id: l.id }); },
    lumen_select: function (id) { S.tool = 'move'; return ok({ id: Number(id) }); },
    lumen_clicktool: function () { S.tool = 'colorSampler'; return ok({ tool: 'colorSampler' }); },
    lumen_clickinfo: function () { var c = S.tool === 'colorSampler' ? S.clicks.shift() : null;
      return ok(c ? { click: true, x: c[0], y: c[1], w: 6000, h: 4000 } : { click: false }); },
    lumen_bake: function () { if (!S.lights.length && !(S.masks || []).length) return JSON.stringify({ ok: false, error: 'No hay luces ni máscaras que aplicar.' });
      S.baked = (S.baked || 0) + 1; S.lights = []; S.masks = []; S.scene.relight = false; return ok({ id: 900, name: '_MG_3570 · iluminada' }); },
    lumen_detail: function (a, r) { S.scene.detail = Number(a); S.scene.detailRadius = Number(r); S.detailCalls = (S.detailCalls || 0) + 1; return ok({ amount: Number(a), radius: Number(r) }); },
    lumen_quicktool: function () { S.tool = 'quickSelect'; S.selection = null; return ok({ tool: 'quickSelect' }); },
    lumen_relight: function (op, v) { var sc = S.scene; sc.relight = true; if (sc.opacity === undefined) { sc.opacity = 100; sc.visible = true; sc.dim = 0; }
      if (op === 'opacity') sc.opacity = Number(v); else if (op === 'visible') sc.visible = v === 'true'; else if (op === 'dim') sc.dim = Number(v);
      return ok(sc); },
    lumen_lumsel: function (range, level, target, id) { S.lumsel = [range, Number(level), target, Number(id)]; return ok({ sel: true }); },
    lumen_tone: function (kind, op, refresh) { S.scene.tones[kind] = Number(op); S.toneCalls = (S.toneCalls || 0) + 1; return ok(S.scene); },
    lumen_visible: function (id, on) { find(id).visible = on === 'true'; return ok({}); },
    lumen_delete: function (id) { S.lights = S.lights.filter(function (l) { return l.id !== Number(id); }); return ok({}); },
    lumen_duplicate: function (id, name, params) { var l = find(id), nid = S.nextId++;
      S.lights.unshift({ id: nid, name: name, visible: true, opacity: l.opacity, params: params, hex: l.hex, blend: l.blend }); return ok({ id: nid }); },
    lumen_brush: function (id, tool) { if (tool === 'dodge' || tool === 'burn') S.db = 999; return ok({ target: tool + ' en ' + id, warnings: [] }); },
    lumen_mask: function (id, which, op) { return ok({ id: Number(id) }); },
    lumen_rim: function (id) { return ok({ id: Number(id) }); },
    lumen_tool: function (tool) { S.tool = tool; S.selection = null; return ok({ tool: tool }); },
    lumen_selinfo: function () { return ok(S.selection ? { sel: true, b: S.selection } : { sel: false }); },
    lumen_deselect: function () { S.selection = null; return ok({}); },
    lumen_reshape: function (id, cfg) { cfg = JSON.parse(cfg); var l = find(id); l.tile = cfg.tile; l.params = cfg.params;
      l.corners = corners(cfg.cx, cfg.cy, cfg.tw, cfg.th, cfg.angle); return ok({ id: l.id }); },
    lumen_move: function (id, dx, dy, sc, da) { var l = find(id), c = l.corners, cx = (c[0] + c[4]) / 2, cy = (c[1] + c[5]) / 2;
      var w = Math.hypot(c[2] - c[0], c[3] - c[1]) * sc / 100, h = Math.hypot(c[4] - c[2], c[5] - c[3]) * sc / 100;
      var a = Math.atan2(c[3] - c[1], c[2] - c[0]) * 180 / Math.PI + Number(da);
      l.corners = corners(cx + Number(dx), cy + Number(dy), w, h, a); S.moves = (S.moves || 0) + 1; return ok({ corners: l.corners }); }
  };
  H.lumen_geom = function (cfg) { cfg = JSON.parse(cfg); S.geom = (S.geom || []).concat([cfg]);
    var d = JSON.parse(H.lumen_list()).data, w = S.docW || d.w, h = S.docH || d.h;
    if (cfg.op === 'rotate') { S.docW = h; S.docH = w; } else { S.docW = cfg.r - cfg.l; S.docH = cfg.b - cfg.t; }
    (cfg.metas || []).forEach(function (m) { if (S.develop && S.develop.id === Number(m.id)) S.develop.params = m.params;
      (S.masks || []).forEach(function (x) { if (x.id === Number(m.id)) x.params = m.params; }); });
    return ok({ w: S.docW, h: S.docH }); };
  var list0 = H.lumen_list;
  H.lumen_list = function () { var r = JSON.parse(list0()); if (S.docW) { r.data.w = S.docW; r.data.h = S.docH; } return JSON.stringify(r); };
  window.__adobe_cep__ = {
    requestOpenExtension: function (id) { S.opened = id; },
    resizeContent: function (w, h) { S.resized = (S.resized || []).concat([[w, h]]); },
    closeExtension: function () { S.closed = true; },
    dispatchEvent: function (ev) { S.events = (S.events || []).concat([ev.type]); },
    addEventListener: function (type, fn) { S.listeners = S.listeners || {}; S.listeners[type] = fn; },
    evalScript: function (call, cb) {
    var c = args(call); S.calls.push(c);
    setTimeout(function () { cb(H[c.fn] ? H[c.fn].apply(null, c.a) : 'EvalScript error.'); }, 5);
  } };
  // Como en CEP con Node: existen «module» y «require» además de «window».
  window.module = { exports: {} };
  // Node simulado: el mapa de emisión se «escribe» guardando su promedio para comprobarlo.
  window.require = function (m) {
    if (m === 'fs') return { existsSync: function () { return false; }, mkdirSync: function () {}, readFileSync: function (f) { if (/\.(jpg|png)$/.test(f)) throw new Error('simulado'); return '{}'; },
      writeFileSync: function (f, data) { S.files[f] = data; } };
    if (m === 'os') return { tmpdir: function () { return '/tmp'; }, homedir: function () { return '/home/test'; } };
    if (m === 'path') return { join: function () { return Array.prototype.join.call(arguments, '/'); } };
    if (m === 'zlib') return {};
  };
  document.addEventListener('DOMContentLoaded', function () {
    // el PNG real se prueba en Node; aquí se guarda el promedio del mapa
    window.LumenEngine.encodeGrayPNG = function (pix) { var s = 0; for (var i = 0; i < pix.length; i++) s += pix[i]; return { mean: s / pix.length }; };
    window.LumenEngine.encodeRGBPNG = function (rgba, w, h) { S.devOut = { pix: rgba, w: w, h: h }; return { rgb: true, w: w, h: h }; };
    window.LumenEngine.encodeAlphaPNG = function (pix, w, h) { var s = 0; for (var i = 0; i < pix.length; i++) s += pix[i]; return { mean: s / pix.length, w: w, h: h }; };
  });
})();
