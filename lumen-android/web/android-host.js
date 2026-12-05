/* LUMEN para Android · hace de «Photoshop» para el editor de LUMEN STUDIO.
 *
 * El editor (editor.js, el mismo del plugin) habla con Photoshop mediante window.__adobe_cep__.evalScript
 * y lee/escribe archivos temporales con Node (fs). Aquí no hay ni Photoshop ni Node: este archivo responde
 * a esas mismas llamadas con la foto elegida de la galería, guarda los «archivos» en memoria y entrega la
 * foto final a la app (MainActivity.java) para guardarla en Imágenes/LUMEN.
 *
 * Lo que sólo existe en Photoshop (capas, Seleccionar sujeto, nitidez final) no se ofrece en la interfaz.
 */
(function () {
  'use strict';
  var MAX_PIXELS = 24e6;                      // fotos más grandes se reducen al abrirlas (memoria del teléfono)
  var P = null;                               // foto abierta: { name, bytes (Uint8Array), w, h }
  var waiting = [];                           // lumen_list espera a que se elija una foto
  var files = {};                             // «disco» en memoria para los temporales del editor

  // ---------------------------------------------------------------- archivos en memoria (lo que pide el editor a Node)
  function bytesOut(u8) {                     // como un Buffer de Node: admite .toString('base64')
    u8.toString = function (enc) { return enc === 'base64' ? toB64(u8) : '[archivo]'; };
    return u8;
  }
  function toB64(u8) {
    var s = '', i, step = 0x8000;
    for (i = 0; i < u8.length; i += step) s += String.fromCharCode.apply(null, u8.subarray(i, i + step));
    return btoa(s);
  }
  var fsShim = {
    readFileSync: function (f) { if (!files[f]) { var e = new Error('No existe: ' + f); e.code = 'ENOENT'; throw e; } return bytesOut(files[f]); },
    writeFileSync: function (f, data) { files[f] = data instanceof Uint8Array ? data : new TextEncoder().encode(String(data)); },
    existsSync: function (f) { return !!files[f]; },
    unlinkSync: function (f) { delete files[f]; },
    mkdirSync: function () {}
  };
  window.require = function (m) {
    if (m === 'fs') return fsShim;
    if (m === 'os') return { tmpdir: function () { return '/tmp'; }, homedir: function () { return '/home'; } };
    if (m === 'path') return { join: function () { return Array.prototype.join.call(arguments, '/').replace(/\/+/g, '/'); } };
    if (m === 'zlib') return {};
    throw new Error('Módulo no disponible en Android: ' + m);
  };

  // ---------------------------------------------------------------- imagen ↔ bytes
  function decode(bytes) {
    return new Promise(function (resolve, reject) {
      var url = URL.createObjectURL(new Blob([bytes])), img = new Image();
      img.onload = function () { URL.revokeObjectURL(url); resolve(img); };
      img.onerror = function () { URL.revokeObjectURL(url); reject(new Error('No se pudo leer la foto. Usa una foto JPEG o PNG (HEIC/RAW no se pueden abrir aquí).')); };
      img.src = url;
    });
  }
  function canvasOf(w, h) { var c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
  function toBytes(canvas, type, q) {
    return new Promise(function (resolve, reject) {
      canvas.toBlob(function (b) {
        if (!b) return reject(new Error('El teléfono no tiene memoria para una foto de ' + canvas.width + '×' + canvas.height + '.'));
        var r = new FileReader();
        r.onload = function () { resolve(new Uint8Array(r.result)); };
        r.onerror = function () { reject(new Error('No se pudo preparar la foto.')); };
        r.readAsArrayBuffer(b);
      }, type, q);
    });
  }
  function scaled(img, w, h) { var c = canvasOf(w, h), g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(img, 0, 0, w, h); return c; }

  // ---------------------------------------------------------------- abrir foto
  function openFile(file) {
    var name = (file.name || 'foto').replace(/\.[^.]+$/, '');
    status('Abriendo «' + name + '»…');
    return file.arrayBuffer().then(function (ab) {
      var bytes = new Uint8Array(ab);
      return decode(bytes).then(function (img) {
        var w = img.naturalWidth, h = img.naturalHeight, note = '';
        if (w * h <= MAX_PIXELS) return { bytes: bytes, w: w, h: h, note: note };
        var k = Math.sqrt(MAX_PIXELS / (w * h)), w2 = Math.round(w * k), h2 = Math.round(h * k);
        note = 'La foto tiene ' + Math.round(w * h / 1e6) + ' MP: se trabaja a ' + w2 + '×' + h2 + ' (24 MP) para no quedarse sin memoria.';
        return toBytes(scaled(img, w2, h2), 'image/jpeg', 0.95).then(function (b) { return { bytes: b, w: w2, h: h2, note: note }; });
      });
    }).then(function (r) {
      P = { name: name, bytes: r.bytes, w: r.w, h: r.h };
      hideStart();
      var q = waiting; waiting = [];
      q.forEach(function (fn) { fn(); });
      if (r.note) setTimeout(function () { window.LumenEditor.status(r.note, ''); }, 1500);
    }).catch(function (e) { status(e.message || String(e), 'err'); });
  }

  // ---------------------------------------------------------------- «Photoshop»
  function ok(d) { return JSON.stringify({ ok: true, data: d }); }
  function fail(m) { return JSON.stringify({ ok: false, error: m }); }
  var H = {
    lumen_list: function () {
      function info() { return ok({ open: true, name: P.name, w: P.w, h: P.h, lights: [], masks: [], develop: null, scene: {} }); }
      if (P) return info();
      return new Promise(function (resolve) { waiting.push(function () { resolve(info()); }); });
    },
    // vista previa (o foto para las máscaras) de lado mayor «side», en JPEG
    lumen_preview: function (f, side) {
      return decode(P.bytes).then(function (img) {
        var k = Math.min(1, Number(side) / Math.max(P.w, P.h)), w = Math.max(1, Math.round(P.w * k)), h = Math.max(1, Math.round(P.h * k));
        return toBytes(scaled(img, w, h), 'image/jpeg', 0.92).then(function (b) { files[f] = b; return ok({ w: w, h: h }); });
      });
    },
    // la foto a resolución completa, tal cual
    lumen_develop_source: function (f) { files[f] = P.bytes; return ok({ w: P.w, h: P.h, bits: '8' }); },
    // recortar (l, t, r, b en píxeles) o girar 90°
    lumen_geom: function (cfg) {
      cfg = JSON.parse(cfg);
      return decode(P.bytes).then(function (img) {
        var c, g;
        if (cfg.op === 'rotate') {
          c = canvasOf(P.h, P.w); g = c.getContext('2d');
          g.translate(c.width / 2, c.height / 2); g.rotate((cfg.dir === 'cw' ? 90 : -90) * Math.PI / 180); g.drawImage(img, -P.w / 2, -P.h / 2);
        } else {
          var l = Math.max(0, Math.round(cfg.l)), t = Math.max(0, Math.round(cfg.t)), r = Math.min(P.w, Math.round(cfg.r)), b = Math.min(P.h, Math.round(cfg.b));
          c = canvasOf(Math.max(1, r - l), Math.max(1, b - t)); g = c.getContext('2d'); g.drawImage(img, -l, -t);
        }
        return toBytes(c, 'image/jpeg', 0.96).then(function (bytes) { P.bytes = bytes; P.w = c.width; P.h = c.height; return ok({ w: P.w, h: P.h }); });
      });
    },
    lumen_subjectmap: function () { return fail('La detección automática del sujeto todavía no está en LUMEN para Android.'); }
  };
  window.__adobe_cep__ = {
    evalScript: function (call, cb) {
      var m = /^(\w+)\(([\s\S]*)\)$/.exec(call), fn = m && m[1], a;
      try { a = m && m[2] ? JSON.parse('[' + m[2] + ']') : []; } catch (e) { a = []; }
      var r;
      try { r = H[fn] ? H[fn].apply(null, a) : fail('«' + fn + '» sólo existe en Photoshop.'); }
      catch (e) { r = fail(e.message || String(e)); }
      Promise.resolve(r).then(function (v) { cb(v); }, function (e) { cb(fail(e.message || String(e))); });
    },
    resizeContent: function () {}, closeExtension: function () { P = null; files = {}; showStart(); window.LumenEditor.load(); },
    dispatchEvent: function () {}, addEventListener: function () {}, requestOpenExtension: function () {}
  };

  // ---------------------------------------------------------------- guardar en la galería
  function stamp() { var d = new Date(), z = function (n) { return (n < 10 ? '0' : '') + n; };
    return d.getFullYear() + z(d.getMonth() + 1) + z(d.getDate()) + '_' + z(d.getHours()) + z(d.getMinutes()) + z(d.getSeconds()); }
  function save(renderFinal) {
    return renderFinal().then(function (canvas) {
      window.LumenEditor.status('Guardando JPEG (' + canvas.width + '×' + canvas.height + ')…', 'busy');
      return toBytes(canvas, 'image/jpeg', 0.95).then(function (bytes) {
        canvas.width = canvas.height = 1;                        // liberar memoria
        var name = 'LUMEN_' + P.name.replace(/[^\w\-]+/g, '_').slice(0, 40) + '_' + stamp() + '.jpg';
        var A = window.Android;
        if (!A || !A.saveBegin) {                                // en un navegador (pruebas): se descarga
          window.__LUMEN_SAVED__ = { name: name, bytes: bytes, w: P.w, h: P.h };
          try { var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([bytes], { type: 'image/jpeg' })); a.download = name; a.click(); } catch (e) { /* sin descarga */ }
          return 'Foto guardada: ' + name + ' (' + P.w + '×' + P.h + ').';
        }
        var r = String(A.saveBegin(name));
        if (r.indexOf('OK') !== 0) throw new Error(r.replace(/^ERR\|/, ''));
        try {
          var step = 3 * 262144;                                 // múltiplo de 3: cada trozo en base64 se decodifica solo
          for (var i = 0; i < bytes.length; i += step) A.saveChunk(toB64(bytes.subarray(i, i + step)));
        } catch (e) { A.saveAbort(); throw e; }
        r = String(A.saveEnd());
        if (r.indexOf('OK') !== 0) { A.saveAbort(); throw new Error(r.replace(/^ERR\|/, '')); }
        return 'Guardada en la galería: Imágenes/LUMEN/' + name + ' (' + P.w + '×' + P.h + '). La original no se tocó.';
      });
    });
  }
  window.LumenHost = { caps: { subject: false }, save: save, open: openFile, photo: function () { return P; } };

  // botón «atrás» de Android (lo llama MainActivity): true = ya lo atendimos, false = salir de la app
  window.LumenAndroidBack = function () {
    var ED = window.LumenEditor && window.LumenEditor.ED;
    var a = document.activeElement;
    if (a && a.tagName === 'INPUT' && a.type !== 'file') { a.blur(); return true; }   // cerrar el teclado
    if (ED && ED.crop) {                                         // salir del recorte sin aplicarlo
      var c = Array.prototype.filter.call(document.querySelectorAll('#eside button'), function (b) { return /^Cancelar/.test(b.textContent); })[0];
      if (c) { c.click(); return true; }
    }
    if (P && ED && ED.dirty && !window.confirm('¿Salir de LUMEN? Lo que no guardaste se pierde.')) return true;
    return false;
  };

  // ---------------------------------------------------------------- pantalla de inicio y botones propios
  function status(msg, kind) { var s = document.getElementById('status'); if (s) { s.textContent = msg; s.className = 'status' + (kind ? ' ' + kind : ''); } }
  function showStart() { var st = document.getElementById('astart'); if (st) st.style.display = 'flex'; }
  function hideStart() { var st = document.getElementById('astart'); if (st) st.style.display = 'none'; }
  function pickAnother() {
    var ED = window.LumenEditor && window.LumenEditor.ED;
    if (ED && ED.dirty && !window.confirm('¿Abrir otra foto? Lo que no guardaste de esta se pierde.')) return;
    P = null; files = {};
    document.getElementById('afile').value = '';
    showStart();
    window.LumenEditor.load();                                   // espera a que se elija la foto
  }
  document.addEventListener('DOMContentLoaded', function () {
    document.body.classList.add('android');
    var hint = document.getElementById('ehint'); if (hint) hint.textContent = 'Elige una foto para empezar.';
    status('Elige una foto de tu galería.');
    var start = document.createElement('div');
    start.id = 'astart'; start.className = 'astart';
    start.innerHTML = '<div class="abox"><div class="brand"><i class="bulb"></i>LUMEN<b>STUDIO</b></div>' +
      '<p>Luz de estudio y revelado con máscaras, en tu teléfono.</p>' +
      '<label class="btn primary abig">Elegir foto<input type="file" id="afile" accept="image/jpeg,image/png,image/webp,image/*"></label>' +
      '<p class="note">La foto original no se toca: el resultado se guarda aparte en Imágenes/LUMEN.</p></div>';
    document.body.appendChild(start);
    document.getElementById('afile').addEventListener('change', function () { if (this.files && this.files[0]) openFile(this.files[0]); });
    var win = document.querySelector('.ewin');
    if (win) {
      var b = document.createElement('button'); b.className = 'btn'; b.id = 'btnOpen'; b.textContent = 'Abrir foto'; b.title = 'Elegir otra foto de la galería';
      b.addEventListener('click', pickAnother); win.insertBefore(b, win.firstChild);
      var cr = document.createElement('button'); cr.className = 'btn'; cr.id = 'btnCrop'; cr.textContent = 'Recortar'; cr.title = 'Recortar y girar la foto';
      cr.addEventListener('click', function () { window.LumenEditor.startCrop(); }); win.insertBefore(cr, b.nextSibling);
      // mantener pulsado: la foto original (como F4 en el escritorio)
      var ba = document.createElement('button'); ba.className = 'btn'; ba.id = 'btnBefore'; ba.textContent = 'Antes'; ba.title = 'Mantén pulsado para ver la foto original';
      function orig(on) { var ED = window.LumenEditor.ED; if (!ED.img) return; ED.showOrig = on; window.LumenEditor.draw(); }
      ba.addEventListener('pointerdown', function (e) { e.preventDefault(); orig(true); });
      ['pointerup', 'pointercancel', 'pointerleave'].forEach(function (t) { ba.addEventListener(t, function () { orig(false); }); });
      ba.addEventListener('contextmenu', function (e) { e.preventDefault(); });
      win.insertBefore(ba, cr.nextSibling);
    }
  });
})();
