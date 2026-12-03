/* Photoshop simulado SÓLO para las pruebas del panel en un navegador (no se instala con el plugin).
   Registra cada llamada que hace el panel y mantiene una lista de luces como lo haría lumen.jsx. */
(function () {
  var S = { nextId: 100, lights: [], calls: [], files: {} };
  window.__LUMEN_TEST__ = S;
  function args(call) {
    var m = /^(\w+)\((.*)\)$/.exec(call);
    return { fn: m[1], a: m[2] ? JSON.parse('[' + m[2] + ']') : [] };
  }
  function ok(d) { return JSON.stringify({ ok: true, data: d }); }
  function find(id) { return S.lights.filter(function (l) { return l.id === Number(id); })[0]; }
  var H = {
    lumen_ping: function () { return ok({ version: '1.0.0', ps: '19.1.0' }); },
    lumen_list: function () { return ok({ open: true, name: 'retrato.psd', w: 6000, h: 4000, dodgeBurn: S.db || null,
      lights: S.lights.map(function (l) { return { id: l.id, name: l.name, visible: l.visible, opacity: l.opacity, params: l.params }; }) }); },
    lumen_preview: function () { return ok({ w: 720, h: 480 }); },
    lumen_create: function (cfg) { cfg = JSON.parse(cfg); var id = S.nextId++;
      S.lights.unshift({ id: id, name: cfg.name, visible: true, opacity: cfg.opacity, params: cfg.params, hex: cfg.hex, blend: cfg.blend, map: cfg.map, painted: cfg.painted });
      return ok({ id: id, fillId: id + 1000, method: 'aplicar imagen', warning: '' }); },
    lumen_update: function (id, cfg) { cfg = JSON.parse(cfg); var l = find(id); if (!l) return JSON.stringify({ ok: false, error: 'no existe' });
      ['name', 'hex', 'blend', 'opacity', 'params', 'map'].forEach(function (k) { if (cfg[k] !== undefined && cfg[k] !== '') l[k] = cfg[k]; });
      return ok({ id: l.id }); },
    lumen_select: function (id) { return ok({ id: Number(id) }); },
    lumen_visible: function (id, on) { find(id).visible = on === 'true'; return ok({}); },
    lumen_delete: function (id) { S.lights = S.lights.filter(function (l) { return l.id !== Number(id); }); return ok({}); },
    lumen_duplicate: function (id, name, params) { var l = find(id), nid = S.nextId++;
      S.lights.unshift({ id: nid, name: name, visible: true, opacity: l.opacity, params: params, hex: l.hex, blend: l.blend }); return ok({ id: nid }); },
    lumen_brush: function (id, tool) { if (tool === 'dodge' || tool === 'burn') S.db = 999; return ok({ target: tool + ' en ' + id, warnings: [] }); },
    lumen_mask: function (id, which, op) { return ok({ id: Number(id) }); },
    lumen_rim: function (id) { return ok({ id: Number(id) }); }
  };
  window.__adobe_cep__ = { evalScript: function (call, cb) {
    var c = args(call); S.calls.push(c);
    setTimeout(function () { cb(H[c.fn] ? H[c.fn].apply(null, c.a) : 'EvalScript error.'); }, 5);
  } };
  // Como en CEP con Node: existen «module» y «require» además de «window».
  window.module = { exports: {} };
  // Node simulado: el mapa de emisión se «escribe» guardando su promedio para comprobarlo.
  window.require = function (m) {
    if (m === 'fs') return { existsSync: function () { return false; }, mkdirSync: function () {}, readFileSync: function () { return '{}'; },
      writeFileSync: function (f, data) { S.files[f] = data; } };
    if (m === 'os') return { tmpdir: function () { return '/tmp'; }, homedir: function () { return '/home/test'; } };
    if (m === 'path') return { join: function () { return Array.prototype.join.call(arguments, '/'); } };
    if (m === 'zlib') return {};
  };
  document.addEventListener('DOMContentLoaded', function () {
    // el PNG real se prueba en Node; aquí se guarda el promedio del mapa
    window.LumenEngine.encodeGrayPNG = function (pix) { var s = 0; for (var i = 0; i < pix.length; i++) s += pix[i]; return { mean: s / pix.length }; };
  });
})();
