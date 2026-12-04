/* LUMEN STUDIO · Máscaras y ajustes locales (estilo Lightroom).
 * Una máscara = un tipo (sujeto, fondo, pincel, degradado lineal/radial, rango de luminancia/color),
 * refinada con trazos de pincel (añadir / borrar) e invertible, con sus ajustes:
 *   Luz: exposición, contraste, altas luces, sombras, blancos, negros
 *   Color: temperatura, matiz, intensidad, saturación
 *   Efectos: textura, claridad
 * La MISMA matemática sirve para la vista previa del editor y para lo que se crea en Photoshop:
 *   - exposición + tono + temperatura/matiz → una tabla de 256 valores por canal = capa de Curvas
 *   - intensidad / saturación → capa de ajuste Intensidad
 *   - textura / claridad → copia de la foto en Paso alto, Superponer (invertida si es negativa)
 */
(function (factory) {
  var api = factory();
  if (typeof window !== 'undefined') window.LumenMasks = api;
  if (typeof module === 'object' && module && module.exports) module.exports = api;
})(function () {
  'use strict';
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function smooth(e0, e1, x) { var t = clamp((x - e0) / (e1 - e0), 0, 1); return t * t * (3 - 2 * t); }
  function bell(x, c, w) { var t = (x - c) / w; return Math.exp(-t * t); }
  function clone(o) { return JSON.parse(JSON.stringify(o)); }

  var TYPES = {
    subject:    { name: 'Sujeto',              hint: 'La persona u objeto principal (Seleccionar sujeto de Photoshop).' },
    background: { name: 'Fondo',               hint: 'Todo menos el sujeto.' },
    brush:      { name: 'Pincel',              hint: 'Pinta sobre la foto la zona a ajustar (Alt = borrar).' },
    linear:     { name: 'Degradado lineal',    hint: 'Arrastra sobre la foto: efecto completo donde empiezas, nada donde sueltas.' },
    radial:     { name: 'Degradado radial',    hint: 'Arrastra sobre la foto para dibujar la elipse.' },
    luminance:  { name: 'Rango de luminancia', hint: 'Sólo las zonas con cierto brillo (luces, medios o sombras).' },
    color:      { name: 'Rango de color',      hint: 'Haz clic en la foto sobre el color que quieres ajustar.' }
  };
  var ADJ = [
    // clave, nombre, mín, máx, paso, sección
    ['exposure', 'Exposición', -4, 4, 0.05, 'Luz'],
    ['contrast', 'Contraste', -100, 100, 1, 'Luz'],
    ['highlights', 'Altas luces', -100, 100, 1, 'Luz'],
    ['shadows', 'Sombras', -100, 100, 1, 'Luz'],
    ['whites', 'Blancos', -100, 100, 1, 'Luz'],
    ['blacks', 'Negros', -100, 100, 1, 'Luz'],
    ['temp', 'Temperatura', -100, 100, 1, 'Color'],
    ['tint', 'Matiz', -100, 100, 1, 'Color'],
    ['vibrance', 'Intensidad', -100, 100, 1, 'Color'],
    ['saturation', 'Saturación', -100, 100, 1, 'Color'],
    ['texture', 'Textura', -100, 100, 1, 'Efectos'],
    ['clarity', 'Claridad', -100, 100, 1, 'Efectos']
  ];
  var PRESETS = [
    { name: 'Iluminar sujeto', adj: { exposure: 0.45, shadows: 20, texture: 10 } },
    { name: 'Oscurecer fondo', adj: { exposure: -0.8, highlights: -20, saturation: -15 } },
    { name: 'Piel suave', adj: { texture: -45, clarity: -20 } },
    { name: 'Detalle y punch', adj: { texture: 30, clarity: 30, contrast: 15 } },
    { name: 'Cálido dorado', adj: { temp: 35, tint: 8, vibrance: 15 } },
    { name: 'Frío cinematográfico', adj: { temp: -30, tint: -5, saturation: -10, contrast: 10 } },
    { name: 'Recuperar cielo', adj: { highlights: -60, whites: -25, saturation: 15, clarity: 15 } },
    { name: 'Abrir sombras', adj: { shadows: 55, blacks: 15 } }
  ];
  function neutralAdj() { var o = {}; ADJ.forEach(function (a) { o[a[0]] = 0; }); return o; }
  function isNeutral(a) { return ADJ.every(function (k) { return !a[k[0]]; }); }

  function newMask(type, over) {
    var m = { type: type, name: TYPES[type].name.toUpperCase(), visible: true, invert: false, strokes: [], adj: neutralAdj(), geo: {} };
    if (type === 'linear') m.geo = { x0: 0.5, y0: 0.08, x1: 0.5, y1: 0.5 };
    if (type === 'radial') m.geo = { cx: 0.5, cy: 0.45, rx: 0.22, ry: 0.3, feather: 50 };
    if (type === 'luminance') m.geo = { lo: 60, hi: 100, smooth: 35 };
    if (type === 'color') m.geo = { r: -1, g: -1, b: -1, tol: 22 };
    if (over) Object.keys(over).forEach(function (k) { m[k] = over[k]; });
    return m;
  }

  // ------------------------------------------------------------------ curvas (exposición + tono + color)
  var DEC = new Float32Array(256);
  for (var i0 = 0; i0 < 256; i0++) { var v0 = i0 / 255; DEC[i0] = v0 <= 0.04045 ? v0 / 12.92 : Math.pow((v0 + 0.055) / 1.055, 2.4); }
  function enc(l) { l = clamp(l, 0, 1); return l <= 0.0031308 ? l * 12.92 : 1.055 * Math.pow(l, 1 / 2.4) - 0.055; }
  // Curva de tono compuesta: x (0–1) → y (0–1).
  function toneCurve(a) {
    var out = new Float32Array(256), ev = Math.pow(2, a.exposure || 0);
    var c = a.contrast || 0, g = c > 0 ? 1 + c / 100 * 0.9 : 1 / (1 - c / 100 * 0.6);
    for (var i = 0; i < 256; i++) {
      // exposición en luz lineal (como un cambio de diafragma), con hombro suave para no recortar de golpe
      var l = DEC[i] * ev;
      if (ev > 1 && l > 0.75) l = 0.75 + 0.25 * (1 - Math.exp(-(l - 0.75) / 0.25));
      var y = enc(l);
      if (c) y = y < 0.5 ? 0.5 * Math.pow(2 * y, g) : 1 - 0.5 * Math.pow(2 - 2 * y, g);
      y += (a.highlights || 0) / 100 * 0.16 * bell(y, 0.72, 0.2);
      y += (a.shadows || 0) / 100 * 0.16 * bell(y, 0.25, 0.18);
      y += (a.whites || 0) / 100 * 0.1 * smooth(0.55, 1, y);
      y += (a.blacks || 0) / 100 * 0.1 * (1 - smooth(0, 0.45, y));
      out[i] = clamp(y, 0, 1);
      if (i && out[i] < out[i - 1]) out[i] = out[i - 1];   // siempre creciente: sin solarizar
    }
    return out;
  }
  // Tablas por canal (enteros 0–255) = lo que recibe la capa de Curvas en Photoshop.
  function channelLUTs(a) {
    var T = toneCurve(a), t = (a.temp || 0) / 100, m = (a.tint || 0) / 100;
    var gam = { r: 1 - 0.22 * t + 0.06 * m, g: 1 + 0.18 * m, b: 1 + 0.22 * t + 0.06 * m };
    var o = { r: [], g: [], b: [] };
    ['r', 'g', 'b'].forEach(function (k) {
      for (var i = 0; i < 256; i++) o[k][i] = Math.round(255 * Math.pow(T[i], Math.max(0.2, gam[k])));
    });
    return o;
  }
  function curvesNeutral(a) { return !(a.exposure || a.contrast || a.highlights || a.shadows || a.whites || a.blacks || a.temp || a.tint); }

  // ------------------------------------------------------------------ textura / claridad (paso alto)
  // Radios en píxeles del DOCUMENTO (Photoshop) a partir de su lado mayor.
  function radii(longSide) { return { texture: Math.max(1.5, +(0.0013 * longSide).toFixed(1)), clarity: Math.max(4, Math.round(0.009 * longSide)) }; }
  function boxBlur(src, w, h, r) {
    var tmp = new Float32Array(w * h), out = new Float32Array(w * h), x, y, s, k = 1 / (2 * r + 1);
    for (y = 0; y < h; y++) {
      var row = y * w; s = 0;
      for (x = -r; x <= r; x++) s += src[row + clamp(x, 0, w - 1)];
      for (x = 0; x < w; x++) { tmp[row + x] = s * k; s += src[row + clamp(x + r + 1, 0, w - 1)] - src[row + clamp(x - r, 0, w - 1)]; }
    }
    for (x = 0; x < w; x++) {
      s = 0;
      for (y = -r; y <= r; y++) s += tmp[clamp(y, 0, h - 1) * w + x];
      for (y = 0; y < h; y++) { out[y * w + x] = s * k; s += tmp[clamp(y + r + 1, 0, h - 1) * w + x] - tmp[clamp(y - r, 0, h - 1) * w + x]; }
    }
    return out;
  }
  function gaussian(src, w, h, r) {
    var b = Math.max(1, Math.round(r));
    return boxBlur(boxBlur(boxBlur(src, w, h, b), w, h, b), w, h, b);
  }
  function lumaOf(rgba, n) {
    var g = new Float32Array(n);
    for (var i = 0; i < n; i++) g[i] = (0.299 * rgba[i * 4] + 0.587 * rgba[i * 4 + 1] + 0.114 * rgba[i * 4 + 2]) / 255;
    return g;
  }
  // Paso alto de la foto (desaturada) con radio r en píxeles de ESTA resolución: gris − desenfoque.
  function highPass(gray, w, h, r) {
    if (r < 0.6) return new Float32Array(w * h);
    var b = gaussian(gray, w, h, r), o = new Float32Array(w * h);
    for (var i = 0; i < o.length; i++) o[i] = gray[i] - b[i];
    return o;
  }
  function overlay(b, h) { return b < 0.5 ? 2 * b * h : 1 - 2 * (1 - b) * (1 - h); }

  // ------------------------------------------------------------------ máscaras
  function resample(src, sw, sh, w, h) {
    if (sw === w && sh === h) return Float32Array.from(src);
    var o = new Float32Array(w * h);
    for (var y = 0; y < h; y++) {
      var fy = clamp((y + 0.5) * sh / h - 0.5, 0, sh - 1), y0 = Math.floor(fy), y1 = Math.min(sh - 1, y0 + 1), ty = fy - y0;
      for (var x = 0; x < w; x++) {
        var fx = clamp((x + 0.5) * sw / w - 0.5, 0, sw - 1), x0 = Math.floor(fx), x1 = Math.min(sw - 1, x0 + 1), tx = fx - x0;
        o[y * w + x] = (src[y0 * sw + x0] * (1 - tx) + src[y0 * sw + x1] * tx) * (1 - ty) + (src[y1 * sw + x0] * (1 - tx) + src[y1 * sw + x1] * tx) * ty;
      }
    }
    return o;
  }
  function radialAt(gm, x, y, W, H) {
    var dx = (x - gm.cx * W) / Math.max(1, gm.rx * W), dy = (y - gm.cy * H) / Math.max(1, gm.ry * H);
    var d = Math.sqrt(dx * dx + dy * dy), f = clamp((gm.feather == null ? 50 : gm.feather) / 100, 0.01, 1);
    return 1 - smooth(1 - f, 1, d);
  }
  function stamp(m, W, H, cx, cy, r, feather, flow, erase) {
    var x0 = Math.max(0, Math.floor(cx - r)), x1 = Math.min(W - 1, Math.ceil(cx + r)), y0 = Math.max(0, Math.floor(cy - r)), y1 = Math.min(H - 1, Math.ceil(cy + r));
    var f = clamp(feather / 100, 0.01, 1), fl = clamp(flow / 100, 0.02, 1), r2 = r * r;
    for (var y = y0; y <= y1; y++) for (var x = x0; x <= x1; x++) {
      var dx = x - cx, dy = y - cy, dd = dx * dx + dy * dy;
      if (dd > r2) continue;
      var p = (1 - smooth(1 - f, 1, Math.sqrt(dd) / r)) * fl, i = y * W + x;
      if (erase) m[i] *= 1 - p; else m[i] += (1 - m[i]) * p;
    }
  }
  function strokesInto(m, strokes, W, H) {
    var L = Math.max(W, H);
    (strokes || []).forEach(function (s) {
      var r = Math.max(1, s.size * L), pts = s.pts, step = Math.max(1, r / 4), px = null, py = null;
      for (var k = 0; k < pts.length; k += 2) {
        var x = pts[k] * W, y = pts[k + 1] * H;
        if (px === null) stamp(m, W, H, x, y, r, s.feather, s.flow, s.mode === 'erase');
        else {
          var d = Math.hypot(x - px, y - py), n = Math.floor(d / step);
          for (var j = 1; j <= n; j++) stamp(m, W, H, px + (x - px) * j / n, py + (y - py) * j / n, r, s.feather, s.flow, s.mode === 'erase');
          if (!n) continue;
        }
        px = x; py = y;
      }
    });
  }
  // ctx: { photo: RGBA W×H (rangos), subject: { a: Float32, w, h } (sujeto/fondo) }. Devuelve Float32 0–1.
  function renderMask(mk, W, H, ctx) {
    var n = W * H, m = new Float32Array(n), g = mk.geo || {}, x, y, i;
    ctx = ctx || {};
    if (mk.type === 'subject' || mk.type === 'background') {
      if (ctx.subject) {
        var s = resample(ctx.subject.a, ctx.subject.w, ctx.subject.h, W, H);
        for (i = 0; i < n; i++) m[i] = mk.type === 'subject' ? s[i] : 1 - s[i];
      }
    } else if (mk.type === 'linear') {
      var ax = g.x0 * W, ay = g.y0 * H, vx = g.x1 * W - ax, vy = g.y1 * H - ay, L2 = Math.max(1, vx * vx + vy * vy);
      for (y = 0; y < H; y++) for (x = 0; x < W; x++) m[y * W + x] = 1 - smooth(0, 1, ((x - ax) * vx + (y - ay) * vy) / L2);
    } else if (mk.type === 'radial') {
      for (y = 0; y < H; y++) for (x = 0; x < W; x++) m[y * W + x] = radialAt(g, x + 0.5, y + 0.5, W, H);
    } else if (mk.type === 'luminance' && ctx.photo) {
      var lo = g.lo / 100, hi = g.hi / 100, e = Math.max(0.01, g.smooth / 100 * 0.35), P = ctx.photo;
      for (i = 0; i < n; i++) {
        var Y = (0.299 * P[i * 4] + 0.587 * P[i * 4 + 1] + 0.114 * P[i * 4 + 2]) / 255;
        m[i] = (lo <= 0 ? 1 : smooth(lo - e, lo, Y)) * (hi >= 1 ? 1 : 1 - smooth(hi, hi + e, Y));
      }
    } else if (mk.type === 'color' && ctx.photo && g.r >= 0) {
      var t = g.tol / 100 * 0.45, Q = ctx.photo;
      // distancia en un espacio parecido a Lab: el tono pesa más que el brillo
      var tY = 0.299 * g.r + 0.587 * g.g + 0.114 * g.b, tCb = g.b - tY, tCr = g.r - tY;
      for (i = 0; i < n; i++) {
        var r = Q[i * 4], gg = Q[i * 4 + 1], b = Q[i * 4 + 2], Yc = 0.299 * r + 0.587 * gg + 0.114 * b;
        var d = Math.sqrt(Math.pow((b - Yc) - tCb, 2) + Math.pow((r - Yc) - tCr, 2) + 0.35 * Math.pow(Yc - tY, 2)) / 255;
        m[i] = 1 - smooth(t, t + 0.1, d);
      }
      m = gaussian(m, W, H, Math.max(1, Math.round(Math.max(W, H) / 900)));
    }
    if (mk.invert) for (i = 0; i < n; i++) m[i] = 1 - m[i];
    strokesInto(m, mk.strokes, W, H);
    for (i = 0; i < n; i++) m[i] = clamp(m[i], 0, 1);
    return m;
  }
  function toBytes(m) { var o = new Uint8Array(m.length); for (var i = 0; i < m.length; i++) o[i] = Math.round(m[i] * 255); return o; }

  // ------------------------------------------------------------------ aplicar (vista previa)
  // src: RGBA original (W×H). layers: [{ adj, a: Float32 máscara }] de ABAJO hacia ARRIBA. scale = W / ancho del documento.
  // cache: objeto para guardar el gris y los pasos altos entre llamadas.
  function apply(src, W, H, layers, docLong, scale, cache) {
    var n = W * H, out = new Uint8ClampedArray(src), R = radii(docLong);
    cache = cache || {};
    if (!cache.gray || cache.w !== W || cache.h !== H) { cache.gray = lumaOf(src, n); cache.w = W; cache.h = H; cache.hp = {}; }
    function hp(kind) {
      var r = R[kind] * scale, key = kind + r.toFixed(2);
      if (!cache.hp[key]) cache.hp[key] = highPass(cache.gray, W, H, r);
      return cache.hp[key];
    }
    layers.forEach(function (Ly) {
      var a = Ly.adj, M = Ly.a;
      if (isNeutral(a)) return;
      var lut = curvesNeutral(a) ? null : channelLUTs(a);
      var vib = (a.vibrance || 0) / 100, sat = (a.saturation || 0) / 100;
      var tex = a.texture ? hp('texture') : null, cla = a.clarity ? hp('clarity') : null;
      var to = Math.abs(a.texture || 0) / 100, co = Math.abs(a.clarity || 0) / 100, ts = a.texture < 0 ? -1 : 1, cs = a.clarity < 0 ? -1 : 1;
      for (var i = 0; i < n; i++) {
        var k = M[i];
        if (k < 0.004) continue;
        var j = i * 4, r = out[j], g = out[j + 1], b = out[j + 2], r0 = r, g0 = g, b0 = b;
        if (lut) { r = lut.r[r]; g = lut.g[g]; b = lut.b[b]; }
        if (vib || sat) {
          var mx = Math.max(r, g, b), mn = Math.min(r, g, b), Y = 0.299 * r + 0.587 * g + 0.114 * b, s = mx ? (mx - mn) / mx : 0;
          var f = (1 + sat) * (1 + vib * (vib > 0 ? (1 - s) * (1 - s) : 1));
          r = Y + (r - Y) * f; g = Y + (g - Y) * f; b = Y + (b - Y) * f;
        }
        if (tex || cla) {
          var rr = r / 255, gg = g / 255, bb = b / 255, h, o;
          if (tex) { h = clamp(0.5 + ts * tex[i], 0, 1); rr += (overlay(rr, h) - rr) * to; gg += (overlay(gg, h) - gg) * to; bb += (overlay(bb, h) - bb) * to; }
          if (cla) { h = clamp(0.5 + cs * cla[i], 0, 1); o = co; rr += (overlay(rr, h) - rr) * o; gg += (overlay(gg, h) - gg) * o; bb += (overlay(bb, h) - bb) * o; }
          r = rr * 255; g = gg * 255; b = bb * 255;
        }
        out[j] = r0 + (r - r0) * k; out[j + 1] = g0 + (g - g0) * k; out[j + 2] = b0 + (b - b0) * k;
      }
    });
    return out;
  }
  function histogram(rgba, n) {
    var h = { r: new Uint32Array(256), g: new Uint32Array(256), b: new Uint32Array(256) };
    for (var i = 0; i < n; i++) { h.r[rgba[i * 4]]++; h.g[rgba[i * 4 + 1]]++; h.b[rgba[i * 4 + 2]]++; }
    return h;
  }

  return { TYPES: TYPES, ADJ: ADJ, PRESETS: PRESETS, newMask: newMask, neutralAdj: neutralAdj, isNeutral: isNeutral, clone: clone,
    toneCurve: toneCurve, channelLUTs: channelLUTs, curvesNeutral: curvesNeutral, radii: radii, renderMask: renderMask, toBytes: toBytes,
    resample: resample, apply: apply, histogram: histogram, highPass: highPass, radialAt: radialAt };
});
