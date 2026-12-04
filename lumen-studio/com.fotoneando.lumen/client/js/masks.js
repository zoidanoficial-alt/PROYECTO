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
    global:     { name: 'Foto completa',       hint: 'Toda la foto: el ajuste general (como el panel Editar).' },
    subject:    { name: 'Sujeto',              hint: 'La persona u objeto principal (Seleccionar sujeto de Photoshop).' },
    background: { name: 'Fondo',               hint: 'Todo menos el sujeto.' },
    brush:      { name: 'Pincel',              hint: 'Pinta sobre la foto la zona a ajustar (Alt = borrar).' },
    linear:     { name: 'Degradado lineal',    hint: 'Arrastra sobre la foto: efecto completo donde empiezas, nada donde sueltas.' },
    radial:     { name: 'Degradado radial',    hint: 'Arrastra sobre la foto para dibujar la elipse.' },
    luminance:  { name: 'Rango de luminancia', hint: 'Sólo las zonas con cierto brillo (luces, medios o sombras).' },
    color:      { name: 'Rango de color',      hint: 'Haz clic en la foto sobre el color que quieres ajustar.' },
    // segmentación propia de LUMEN (no usa Photoshop): se calcula sobre la foto
    sky:        { name: 'Cielo',               hint: 'LUMEN busca el cielo: zonas lisas, claras o azules unidas al borde de arriba (también entre ramas).' },
    depth:      { name: 'Rango de profundidad', hint: 'Profundidad ESTIMADA (la foto no trae datos de distancia): sujeto cerca, cielo lejos; el resto por desenfoque y altura.' },
    skin:       { name: 'Piel',                hint: 'La piel del sujeto (cara, cuello, brazos), por su color, aprendido de la propia foto.' },
    face:       { name: 'Rostro',              hint: 'La zona de piel más grande arriba del sujeto (puede incluir el cuello).' },
    clothes:    { name: 'Ropa',                hint: 'El sujeto menos la piel (ropa, accesorios y también el pelo).' }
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
    ['clarity', 'Claridad', -100, 100, 1, 'Efectos'],
    ['sharpness', 'Nitidez', 0, 100, 1, 'Detalle'],
    ['noise', 'Reducción de ruido', 0, 100, 1, 'Detalle']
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
  // Recetas: varias máscaras de una vez (de abajo hacia arriba), editables después una a una.
  var RECIPES = [
    { name: 'Atardecer dramático', hint: 'Oscurece toda la foto, baja el fondo, levanta al sujeto y mete un rayo de sol cálido en diagonal.',
      masks: [
        { type: 'global', name: 'AJUSTE GENERAL', adj: { exposure: -0.35, contrast: 15, highlights: -30, blacks: -10 }, curve: { rgb: [[0, 14], [70, 60], [190, 196], [255, 250]] } },
        { type: 'background', name: 'FONDO', adj: { exposure: -0.35, saturation: -10 } },
        { type: 'subject', name: 'SUJETO', adj: { exposure: 0.35, shadows: 15, texture: 8 } },
        { type: 'linear', name: 'LUZ DE SOL', geo: { x0: 0.02, y0: 0.1, x1: 0.42, y1: 0.45 }, adj: { exposure: 0.45, temp: 25, tint: 6, highlights: -15 } } ] },
    { name: 'Retrato que resalta', hint: 'Fondo más oscuro y apagado, sujeto más luminoso, piel suave y luz en la cara.',
      masks: [
        { type: 'background', name: 'FONDO', adj: { exposure: -0.6, saturation: -20, clarity: -10 } },
        { type: 'subject', name: 'SUJETO', adj: { exposure: 0.25, shadows: 20, texture: -15 } },
        { type: 'radial', name: 'LUZ EN LA CARA', geo: { cx: 0.5, cy: 0.3, rx: 0.12, ry: 0.16, feather: 70 }, adj: { exposure: 0.3, temp: 8 } } ] }
  ];
  function neutralAdj() { var o = {}; ADJ.forEach(function (a) { o[a[0]] = 0; }); return o; }
  function isNeutral(a) { return ADJ.every(function (k) { return !a[k[0]]; }); }

  function defGeo(type) {
    if (type === 'linear') return { x0: 0.5, y0: 0.08, x1: 0.5, y1: 0.5 };
    if (type === 'radial') return { cx: 0.5, cy: 0.45, rx: 0.22, ry: 0.3, feather: 50 };
    if (type === 'luminance') return { lo: 60, hi: 100, smooth: 35 };
    if (type === 'color') return { r: -1, g: -1, b: -1, tol: 22 };
    if (type === 'depth') return { near: 0, far: 35, smooth: 30 };
    if (type === 'subject' || type === 'background') return { refine: 50 };
    return {};
  }
  function newCurve() { return { rgb: [[0, 0], [255, 255]], r: [[0, 0], [255, 255]], g: [[0, 0], [255, 255]], b: [[0, 0], [255, 255]] }; }
  // Una máscara = forma principal (type/geo/invert) + componentes (parts: añadir / restar / intersecar)
  // + trazos de pincel + Cantidad + ajustes + curva de puntos.
  function newMask(type, over) {
    var m = { type: type, name: TYPES[type].name.toUpperCase(), visible: true, invert: false, strokes: [], adj: neutralAdj(), geo: defGeo(type),
      parts: [], amount: 100, curve: newCurve() };
    if (over) Object.keys(over).forEach(function (k) { m[k] = over[k]; });
    return m;
  }
  function newPart(type, op) { return { type: type, op: op, invert: false, geo: defGeo(type) }; }
  // Completa máscaras guardadas por versiones anteriores.
  function normalize(m) {
    if (!m.parts) m.parts = [];
    if (m.amount == null) m.amount = 100;
    if (!m.curve) m.curve = newCurve();
    if (!m.adj) m.adj = neutralAdj();
    ADJ.forEach(function (a) { if (m.adj[a[0]] == null) m.adj[a[0]] = 0; });
    if (!m.strokes) m.strokes = [];
    if (!m.geo) m.geo = defGeo(m.type);
    [m].concat(m.parts).forEach(function (q) { if ((q.type === 'subject' || q.type === 'background') && q.geo && q.geo.refine == null) q.geo.refine = 0; });   // las antiguas, como estaban
    return m;
  }
  // Ajustes efectivos = ajustes × Cantidad.
  function effAdj(m) {
    var k = (m.amount == null ? 100 : m.amount) / 100, o = {};
    ADJ.forEach(function (a) { o[a[0]] = (m.adj[a[0]] || 0) * k; });
    return o;
  }
  // ---- curva de puntos: interpolación cúbica monótona (Fritsch–Carlson), como la de Lightroom/Photoshop
  function curveIdentity(pts) { return !pts || pts.every(function (p) { return p[0] === p[1]; }); }
  function curveNeutral(c) { return !c || ['rgb', 'r', 'g', 'b'].every(function (k) { return curveIdentity(c[k]); }); }
  function curveLUT(pts) {
    var P = (pts && pts.length >= 2 ? pts : [[0, 0], [255, 255]]).slice().sort(function (a, b) { return a[0] - b[0]; });
    var n = P.length, d = [], mm = [], o = new Float32Array(256), i;
    for (i = 0; i < n - 1; i++) d[i] = (P[i + 1][1] - P[i][1]) / Math.max(1e-6, P[i + 1][0] - P[i][0]);
    mm[0] = d[0]; mm[n - 1] = d[n - 2];
    for (i = 1; i < n - 1; i++) mm[i] = d[i - 1] * d[i] <= 0 ? 0 : (d[i - 1] + d[i]) / 2;
    for (i = 0; i < n - 1; i++) {
      if (d[i] === 0) { mm[i] = mm[i + 1] = 0; continue; }
      var a = mm[i] / d[i], b = mm[i + 1] / d[i], h = a * a + b * b;
      if (h > 9) { var t = 3 / Math.sqrt(h); mm[i] = t * a * d[i]; mm[i + 1] = t * b * d[i]; }
    }
    for (var x = 0; x < 256; x++) {
      var y;
      if (x <= P[0][0]) y = P[0][1];
      else if (x >= P[n - 1][0]) y = P[n - 1][1];
      else {
        for (i = 0; i < n - 2 && x > P[i + 1][0]; i++);
        var hh = P[i + 1][0] - P[i][0], s = (x - P[i][0]) / hh, s2 = s * s, s3 = s2 * s;
        y = (2 * s3 - 3 * s2 + 1) * P[i][1] + (s3 - 2 * s2 + s) * hh * mm[i] + (-2 * s3 + 3 * s2) * P[i + 1][1] + (s3 - s2) * hh * mm[i + 1];
      }
      o[x] = clamp(y, 0, 255);
    }
    return o;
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
  // curve (opcional): curva de puntos que se aplica después (RGB y luego cada canal); amount la mezcla con la identidad.
  function channelLUTs(a, curve, amount) {
    var T = toneCurve(a), t = (a.temp || 0) / 100, m = (a.tint || 0) / 100;
    // lineal en el centro (igual que antes) y más fuerte en los extremos, para poder neutralizar dominantes reales
    var kt = 0.22 * t + 0.4 * t * t * t, km = m + 1.5 * m * m * m;
    var gam = { r: 1 - kt + 0.06 * km, g: 1 + 0.18 * km, b: 1 + kt + 0.06 * km };
    var o = { r: new Uint8Array(256), g: new Uint8Array(256), b: new Uint8Array(256) }, k1 = amount == null ? 1 : amount / 100;
    var C = curve && !curveNeutral(curve) ? { rgb: curveLUT(curve.rgb), r: curveLUT(curve.r), g: curveLUT(curve.g), b: curveLUT(curve.b) } : null;
    ['r', 'g', 'b'].forEach(function (k) {
      for (var i = 0; i < 256; i++) {
        var v = 255 * Math.pow(T[i], Math.max(0.2, gam[k]));
        if (C) { var w = C[k][Math.round(C.rgb[Math.round(clamp(v, 0, 255))])]; v += (w - v) * k1; }
        o[k][i] = Math.round(clamp(v, 0, 255));
      }
    });
    return o;
  }
  function curvesNeutral(a, curve) { return !(a.exposure || a.contrast || a.highlights || a.shadows || a.whites || a.blacks || a.temp || a.tint) && curveNeutral(curve); }
  // ¿La máscara no cambia nada?
  function maskNeutral(m) { return m.amount === 0 || (isNeutral(m.adj) && curveNeutral(m.curve)); }

  // ------------------------------------------------------------------ textura / claridad (paso alto)
  // Radios en píxeles del DOCUMENTO (Photoshop) a partir de su lado mayor.
  function radii(longSide) {
    return { texture: Math.max(1.5, +(0.0013 * longSide).toFixed(1)), clarity: Math.max(4, Math.round(0.009 * longSide)),
      sharpness: Math.max(0.8, +(0.00025 * longSide).toFixed(1)), noise: Math.max(1, +(0.0006 * longSide).toFixed(1)) };
  }
  // Luminosidad como el modo «Luminosidad» de Photoshop (SetLum/ClipColor).
  function lumOf(r, g, b) { return 0.3 * r + 0.59 * g + 0.11 * b; }
  function setLum(r, g, b, L, o) {
    var d = L - lumOf(r, g, b); r += d; g += d; b += d;
    var l = lumOf(r, g, b), n = Math.min(r, g, b), x = Math.max(r, g, b);
    if (n < 0) { r = l + (r - l) * l / (l - n); g = l + (g - l) * l / (l - n); b = l + (b - l) * l / (l - n); }
    if (x > 1) { r = l + (r - l) * (1 - l) / (x - l); g = l + (g - l) * (1 - l) / (x - l); b = l + (b - l) * (1 - l) / (x - l); }
    o[0] = r; o[1] = g; o[2] = b;
  }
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
  // Máscara automática (photo != null): sólo pinta donde el color se parece al que hay bajo el centro del pincel,
  // así el trazo no se sale del borde (piel, ropa, cielo…). Densidad: tope de la máscara al añadir.
  function stamp(m, W, H, cx, cy, r, feather, flow, erase, density, photo) {
    var x0 = Math.max(0, Math.floor(cx - r)), x1 = Math.min(W - 1, Math.ceil(cx + r)), y0 = Math.max(0, Math.floor(cy - r)), y1 = Math.min(H - 1, Math.ceil(cy + r));
    var f = clamp(feather / 100, 0.01, 1), fl = clamp(flow / 100, 0.02, 1), r2 = r * r, top = density == null ? 1 : clamp(density / 100, 0, 1);
    var cr, cg, cb;
    if (photo) { var c0 = (clamp(Math.round(cy), 0, H - 1) * W + clamp(Math.round(cx), 0, W - 1)) * 4; cr = photo[c0]; cg = photo[c0 + 1]; cb = photo[c0 + 2]; }
    for (var y = y0; y <= y1; y++) for (var x = x0; x <= x1; x++) {
      var dx = x - cx, dy = y - cy, dd = dx * dx + dy * dy;
      if (dd > r2) continue;
      var p = (1 - smooth(1 - f, 1, Math.sqrt(dd) / r)) * fl, i = y * W + x;
      if (photo) {
        var j = i * 4, dr = photo[j] - cr, dg = photo[j + 1] - cg, db = photo[j + 2] - cb;
        p *= 1 - smooth(0.06, 0.16, Math.sqrt(dr * dr * 0.3 + dg * dg * 0.59 + db * db * 0.11) / 255);
        if (p <= 0) continue;
      }
      if (erase) m[i] *= 1 - p; else if (m[i] < top) m[i] += (top - m[i]) * p;
    }
  }
  // Un trazo, desde el punto st.k (estado para pintar poco a poco mientras arrastras: sólo lo nuevo).
  // Devuelve el rectángulo tocado [x0, y0, x1, y1) o null. Pintar todo de una vez o a trozos da lo mismo.
  function strokeRun(m, s, W, H, photo, st) {
    var L = Math.max(W, H), r = Math.max(1, s.size * L), pts = s.pts, step = Math.max(1, r / 4), ph = s.auto ? photo : null;
    var bx0 = 1e9, by0 = 1e9, bx1 = -1e9, by1 = -1e9;
    function at(x, y) {
      if (m) stamp(m, W, H, x, y, r, s.feather, s.flow, s.mode === 'erase', s.density, ph);   // m null: sólo avanzar el estado
      if (x - r < bx0) bx0 = x - r; if (y - r < by0) by0 = y - r; if (x + r > bx1) bx1 = x + r; if (y + r > by1) by1 = y + r;
    }
    for (var k = st.k; k < pts.length; k += 2) {
      var x = pts[k] * W, y = pts[k + 1] * H;
      if (st.px === null) at(x, y);
      else {
        var d = Math.hypot(x - st.px, y - st.py), n = Math.floor(d / step);
        for (var j = 1; j <= n; j++) at(st.px + (x - st.px) * j / n, st.py + (y - st.py) * j / n);
        if (!n) continue;
      }
      st.px = x; st.py = y;
    }
    st.k = pts.length;
    if (bx1 < bx0) return null;
    return [Math.max(0, Math.floor(bx0) - 1), Math.max(0, Math.floor(by0) - 1), Math.min(W, Math.ceil(bx1) + 2), Math.min(H, Math.ceil(by1) + 2)];
  }
  function strokesInto(m, strokes, W, H, photo) {
    (strokes || []).forEach(function (s) { strokeRun(m, s, W, H, photo, { k: 0, px: null, py: null }); });
  }
  // ctx: { photo: RGBA W×H (rangos), subject: { a: Float32, w, h } (sujeto/fondo) }. Devuelve Float32 0–1.
  function renderMask(mk, W, H, ctx) {
    ctx = ctx || {};
    var n = W * H, m = renderShape(mk, W, H, ctx), i;
    (mk.parts || []).forEach(function (pt) {
      var c = renderShape(pt, W, H, ctx);
      if (pt.op === 'sub') for (i = 0; i < n; i++) m[i] *= 1 - c[i];
      else if (pt.op === 'inter') for (i = 0; i < n; i++) m[i] *= c[i];
      else for (i = 0; i < n; i++) m[i] = Math.max(m[i], c[i]);
    });
    strokesInto(m, mk.strokes, W, H, ctx.photo);
    for (i = 0; i < n; i++) m[i] = clamp(m[i], 0, 1);
    return m;
  }
  // Una forma sola (la principal o un componente), ya invertida si toca.
  function renderShape(mk, W, H, ctx) {
    var n = W * H, m = new Float32Array(n), g = mk.geo || {}, x, y, i;
    if (mk.type === 'global') m.fill(1);
    else if (mk.type === 'brush') { /* sólo trazos */ }
    else if (mk.type === 'subject' || mk.type === 'background') {
      if (ctx.subject) {
        var s = resample(ctx.subject.a, ctx.subject.w, ctx.subject.h, W, H);
        if (g.refine > 0 && ctx.photo) {                 // refinar bordes: el contorno sigue a la foto (filtro guiado)
          var sg0 = ctx.seg || (ctx.seg = {}), rk = 'subjR' + g.refine + '_' + W + 'x' + H;
          if (!sg0[rk]) { var gk = 'gray' + W + 'x' + H; if (!sg0[gk]) sg0[gk] = lumaOf(ctx.photo, W * H);
            sg0[rk] = guided(sg0[gk], s, W, H, Math.max(1, Math.round(Math.max(W, H) / 260 * g.refine / 50)), 0.0016); }
          s = sg0[rk];
        }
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
    else if (SEG_TYPES[mk.type] && ctx.photo) {
      var sg = segment(mk.type, ctx, W, H);
      if (sg) {
        if (mk.type === 'depth') {
          var nr = g.near / 100, fr = g.far / 100, ed = Math.max(0.01, g.smooth / 100 * 0.3);
          for (i = 0; i < n; i++) { var dd = sg[i]; m[i] = (nr <= 0 ? 1 : smooth(nr - ed, nr, dd)) * (fr >= 1 ? 1 : 1 - smooth(fr, fr + ed, dd)); }
        } else m.set(sg);
      }
    }
    if (mk.invert) for (i = 0; i < n; i++) m[i] = 1 - m[i];
    return m;
  }

  // ------------------------------------------------------------------ segmentación propia de LUMEN
  // 1) analiza la foto a ~512 px (color, brillo, saturación, textura); 2) reconoce la zona; 3) hace un mapa suave 0–1;
  // 4) refina los bordes a la resolución pedida con un filtro guiado por la propia foto (sigue pelo, ramas, contornos).
  var SEG_TYPES = { sky: 1, depth: 1, skin: 1, face: 1, clothes: 1 };
  var SEG_NEEDS_SUBJECT = { depth: 1, skin: 1, face: 1, clothes: 1 };
  function segBase(ctx, W, H) {
    var seg = ctx.seg || (ctx.seg = {}), key = 'base' + W + 'x' + H;
    if (seg[key]) return seg[key];
    var P = ctx.photo, k = Math.min(1, 512 / Math.max(W, H)), w = Math.max(8, Math.round(W * k)), h = Math.max(8, Math.round(H * k)), n = w * h;
    var R = new Float32Array(n), G = new Float32Array(n), B = new Float32Array(n), C = new Float32Array(n), x, y, i;
    for (y = 0; y < H; y++) {
      var row = Math.min(h - 1, Math.floor(y * h / H)) * w;
      for (x = 0; x < W; x++) { var q = row + Math.min(w - 1, Math.floor(x * w / W)), j = (y * W + x) * 4; R[q] += P[j]; G[q] += P[j + 1]; B[q] += P[j + 2]; C[q]++; }
    }
    var Y = new Float32Array(n), Cb = new Float32Array(n), Cr = new Float32Array(n), S = new Float32Array(n), gr = new Float32Array(n);
    for (i = 0; i < n; i++) {
      var c = Math.max(1, C[i]) * 255, r = R[i] / c, gg = G[i] / c, b = B[i] / c; R[i] = r; G[i] = gg; B[i] = b;
      Y[i] = 0.299 * r + 0.587 * gg + 0.114 * b; Cb[i] = 0.5 + (b - Y[i]) * 0.564; Cr[i] = 0.5 + (r - Y[i]) * 0.713;
      var mx = Math.max(r, gg, b), mn = Math.min(r, gg, b); S[i] = mx > 0 ? (mx - mn) / mx : 0;
    }
    for (y = 0; y < h; y++) for (x = 0; x < w; x++) {
      var a = y * w + x, dx = Y[y * w + Math.min(w - 1, x + 1)] - Y[y * w + Math.max(0, x - 1)], dy = Y[Math.min(h - 1, y + 1) * w + x] - Y[Math.max(0, y - 1) * w + x];
      gr[a] = Math.sqrt(dx * dx + dy * dy) * 0.5;
    }
    var T = boxBlur(gr, w, h, 2), subj = ctx.subject ? resample(ctx.subject.a, ctx.subject.w, ctx.subject.h, w, h) : null;
    return (seg[key] = { w: w, h: h, n: n, R: R, G: G, B: B, Y: Y, Cb: Cb, Cr: Cr, S: S, T: T, subj: subj });
  }
  // Filtro guiado (He et al.): el mapa toma los bordes de la foto. I = gris de la foto a W×H.
  function guided(I, p, W, H, r, eps) {
    var n = W * H, Ip = new Float32Array(n), II = new Float32Array(n), i;
    for (i = 0; i < n; i++) { Ip[i] = I[i] * p[i]; II[i] = I[i] * I[i]; }
    var mI = boxBlur(I, W, H, r), mP = boxBlur(p, W, H, r), mIp = boxBlur(Ip, W, H, r), mII = boxBlur(II, W, H, r);
    for (i = 0; i < n; i++) { var a = (mIp[i] - mI[i] * mP[i]) / (mII[i] - mI[i] * mI[i] + eps); Ip[i] = a; II[i] = mP[i] - a * mI[i]; }
    var mA = boxBlur(Ip, W, H, r), mB = boxBlur(II, W, H, r), o = new Float32Array(n);
    for (i = 0; i < n; i++) o[i] = clamp(mA[i] * I[i] + mB[i], 0, 1);
    return o;
  }
  function refine(small, sw, sh, ctx, W, H, strength) {
    var up = resample(small, sw, sh, W, H);
    var seg = ctx.seg, gk = 'gray' + W + 'x' + H;
    if (!seg[gk]) seg[gk] = lumaOf(ctx.photo, W * H);
    var r = Math.max(2, Math.round(Math.max(W, H) / 260 * (strength || 1)));
    return guided(seg[gk], up, W, H, r, 0.0016);
  }
  // Recorre en anchura desde las semillas por los píxeles que acepta ok(i).
  function grow(seed, w, h, ok) {
    var n = w * h, out = new Uint8Array(n), qu = new Int32Array(n), qh = 0, qt = 0, i;
    for (i = 0; i < n; i++) if (seed[i]) { out[i] = 1; qu[qt++] = i; }
    while (qh < qt) {
      var a = qu[qh++], x = a % w, nb = [x > 0 ? a - 1 : -1, x < w - 1 ? a + 1 : -1, a - w, a + w];
      for (var k = 0; k < 4; k++) { var b = nb[k]; if (b < 0 || b >= n || out[b] || !ok(b, a)) continue; out[b] = 1; qu[qt++] = b; }
    }
    return out;
  }
  function info(ctx, k, v) { (ctx.seg.info || (ctx.seg.info = {}))[k] = v; }
  function skySmall(B, ctx) {
    var w = B.w, h = B.h, n = B.n, i, cand = new Uint8Array(n), seed = new Uint8Array(n);
    for (i = 0; i < n; i++) {
      var r = B.R[i], g = B.G[i], b = B.B[i], Y = B.Y[i];
      var blue = b > r * 1.06 && b >= g * 0.92 && (Y > 0.22 || (b > r * 1.35 && Y > 0.06)), over = Y > 0.72 && B.S[i] < 0.13;
      cand[i] = (blue || over) && B.T[i] < 0.045 ? 1 : 0;
    }
    for (i = 0; i < w; i++) if (cand[i]) seed[i] = 1;
    var reg = grow(seed, w, h, function (b2, a2) {
      if (cand[b2]) return true;
      var d = Math.abs(B.Y[b2] - B.Y[a2]) + 2 * (Math.abs(B.Cb[b2] - B.Cb[a2]) + Math.abs(B.Cr[b2] - B.Cr[a2]));
      return B.T[b2] < 0.03 && d < 0.035;
    });
    // modelo del cielo POR FILA (el cielo cambia de color con la altura: azul arriba, claro o naranja en el horizonte)
    var cnt = 0, nBlue = 0, sumY = 0, rows = [], rc = new Float32Array(h), rY = new Float32Array(h), rB = new Float32Array(h), rR = new Float32Array(h), y, x;
    for (i = 0; i < n; i++) if (reg[i]) {
      y = (i / w) | 0; cnt++; sumY += B.Y[i]; rows.push(y); rc[y]++; rY[y] += B.Y[i]; rB[y] += B.Cb[i]; rR[y] += B.Cr[i];
      if (B.B[i] > B.R[i] * 1.06) nBlue++;
    }
    if (cnt < n * 0.015) { info(ctx, 'sky', 'none'); return null; }
    // gris neutro y no muy claro (un fondo de estudio, una pared) no es cielo: un cielo nublado es casi blanco
    if (nBlue < cnt * 0.3 && sumY / cnt < 0.8) { info(ctx, 'sky', 'none'); return null; }
    var last = -1;
    for (y = 0; y < h; y++) if (rc[y] >= 3) { rY[y] /= rc[y]; rB[y] /= rc[y]; rR[y] /= rc[y]; last = y; } else if (last >= 0) { rY[y] = rY[last]; rB[y] = rB[last]; rR[y] = rR[last]; rc[y] = 0; } else rc[y] = -1;
    var first = -1; for (y = 0; y < h; y++) if (rc[y] !== -1) { first = y; break; }
    for (y = 0; y < first; y++) { rY[y] = rY[first]; rB[y] = rB[first]; rR[y] = rR[first]; }
    var vY = 0, vB = 0, vR = 0;
    for (i = 0; i < n; i++) if (reg[i]) { y = (i / w) | 0; vY += Math.pow(B.Y[i] - rY[y], 2); vB += Math.pow(B.Cb[i] - rB[y], 2); vR += Math.pow(B.Cr[i] - rR[y], 2); }
    var sY = Math.max(0.05, Math.sqrt(vY / cnt) * 1.5), sB = Math.max(0.015, Math.sqrt(vB / cnt) * 1.5), sR = Math.max(0.015, Math.sqrt(vR / cnt) * 1.5);
    rows.sort(function (a, b) { return a - b; });
    var hor = rows[Math.floor(rows.length * 0.97)] + h * 0.03, out = new Float32Array(n);
    var near = new Float32Array(n); for (i = 0; i < n; i++) near[i] = reg[i];
    near = boxBlur(near, w, h, Math.max(3, Math.round(Math.max(w, h) / 50)));          // sólo cerca del cielo encontrado (huecos entre ramas)
    for (i = 0; i < n; i++) {
      if (reg[i]) { out[i] = 1; continue; }
      y = (i / w) | 0;
      var d = Math.sqrt(Math.pow((B.Y[i] - rY[y]) / sY, 2) + Math.pow((B.Cb[i] - rB[y]) / sB, 2) + Math.pow((B.Cr[i] - rR[y]) / sR, 2));
      out[i] = (1 - smooth(1.6, 3, d)) * (1 - smooth(0.02, 0.06, B.T[i])) * (1 - smooth(hor, hor + h * 0.06, y)) * smooth(0.02, 0.12, near[i]);
    }
    info(ctx, 'sky', Math.round(cnt / n * 100));
    return out;
  }
  function skinSmall(B, ctx) {
    if (!B.subj) return null;
    var n = B.n, i, c = 0, mB = 0, mR = 0, mY = 0, ns = 0;
    var ok = function (i2) { var Y8 = B.Y[i2] * 255, cb = B.Cb[i2] * 255, cr = B.Cr[i2] * 255; return B.subj[i2] > 0.4 && Y8 > 30 && cb >= 77 && cb <= 127 && cr >= 133 && cr <= 173 && B.T[i2] < 0.03; };   // el modelo se aprende de piel lisa (no del pelo)
    for (i = 0; i < n; i++) { if (B.subj[i] > 0.4) ns++; if (ok(i)) { c++; mB += B.Cb[i]; mR += B.Cr[i]; mY += B.Y[i]; } }
    if (c < Math.max(20, ns * 0.01)) { info(ctx, 'skin', 'none'); return null; }
    mB /= c; mR /= c; mY /= c;
    var vB = 0, vR = 0, vY = 0;
    for (i = 0; i < n; i++) if (ok(i)) { vB += Math.pow(B.Cb[i] - mB, 2); vR += Math.pow(B.Cr[i] - mR, 2); vY += Math.pow(B.Y[i] - mY, 2); }
    var sB = Math.max(0.012, Math.sqrt(vB / c)), sR = Math.max(0.012, Math.sqrt(vR / c)), sY = Math.max(0.09, Math.sqrt(vY / c) * 1.6), out = new Float32Array(n);
    for (i = 0; i < n; i++) {
      // color de piel aprendido de la foto (Cb, Cr y brillo) y piel = lisa (el pelo y las telas tienen más textura)
      var d = Math.sqrt(Math.pow((B.Cb[i] - mB) / sB, 2) + Math.pow((B.Cr[i] - mR) / sR, 2) + Math.pow((B.Y[i] - mY) / sY, 2));
      out[i] = (1 - smooth(1.8, 3.2, d)) * smooth(0.25, 0.55, B.subj[i]) * smooth(0.04, 0.1, B.Y[i]) * (1 - smooth(0.035, 0.08, B.T[i]));
    }
    return boxBlur(out, B.w, B.h, 1);
  }
  function bbox(subj, w, h) {
    var y0 = h, y1 = -1;
    for (var i = 0; i < subj.length; i++) if (subj[i] > 0.5) { var y = (i / w) | 0; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    return y1 < 0 ? null : { y0: y0, y1: y1 };
  }
  function faceSmall(B, ctx, skin) {
    if (!skin) return null;
    var w = B.w, h = B.h, n = B.n, bb = bbox(B.subj, w, h), lab = new Int32Array(n), best = 0, bestS = 0, id = 0, i;
    if (!bb) return null;
    var top = bb.y0 + (bb.y1 - bb.y0) * 0.55;
    for (i = 0; i < n; i++) {
      if (lab[i] || skin[i] < 0.5) continue;
      id++; var st = [i], sz = 0, sy = 0; lab[i] = id;
      while (st.length) {
        var a = st.pop(), x = a % w; sz++; sy += (a / w) | 0;
        [x > 0 ? a - 1 : -1, x < w - 1 ? a + 1 : -1, a - w, a + w].forEach(function (b2) { if (b2 >= 0 && b2 < n && !lab[b2] && skin[b2] >= 0.5) { lab[b2] = id; st.push(b2); } });
      }
      var sc = sz * (sy / sz <= top ? 1 : 0.15);
      if (sc > bestS) { bestS = sc; best = id; }
    }
    if (!best) { info(ctx, 'face', 'none'); return null; }
    var ind = new Float32Array(n);
    for (i = 0; i < n; i++) if (lab[i] === best) ind[i] = 1;
    ind = boxBlur(ind, w, h, 3);
    for (i = 0; i < n; i++) ind[i] = skin[i] * Math.min(1, ind[i] * 2.5);
    return ind;
  }
  function depthSmall(B, ctx, sky) {
    var w = B.w, h = B.h, n = B.n, i, E = boxBlur(boxBlur(B.T, w, h, 6), w, h, 6), srt = Array.prototype.slice.call(E).sort(function (a, b) { return a - b; });
    var p95 = Math.max(1e-4, srt[Math.floor(n * 0.95)]), d = new Float32Array(n);
    for (i = 0; i < n; i++) {
      var y = ((i / w) | 0) / h, sharp = clamp(E[i] / p95, 0, 1);
      var v = 0.55 * (1 - y) + 0.45 * (1 - sharp);
      if (B.subj) v = v * (1 - B.subj[i]) + 0.12 * B.subj[i];
      if (sky) v = Math.max(v, sky[i]);
      d[i] = v;
    }
    return boxBlur(boxBlur(d, w, h, 3), w, h, 3);
  }
  function segment(type, ctx, W, H) {
    if (SEG_NEEDS_SUBJECT[type] && type !== 'depth' && !ctx.subject) return null;
    var seg = ctx.seg || (ctx.seg = {}), key = type + W + 'x' + H;
    if (seg[key] !== undefined) return seg[key];
    var B = segBase(ctx, W, H), sm = seg.small || (seg.small = {});
    function get(t) {
      if (sm[t] !== undefined) return sm[t];
      var r = null;
      if (t === 'sky') r = skySmall(B, ctx);
      else if (t === 'skin') r = skinSmall(B, ctx);
      else if (t === 'face') r = faceSmall(B, ctx, get('skin'));
      else if (t === 'clothes') {
        var sk = get('skin');
        r = new Float32Array(B.n);
        for (var i = 0; i < B.n; i++) r[i] = smooth(0.3, 0.6, B.subj[i]) * (1 - (sk ? sk[i] : 0));
      } else if (t === 'depth') r = depthSmall(B, ctx, get('sky'));
      return (sm[t] = r);
    }
    var small = get(type);
    if (!small) return (seg[key] = null);
    return (seg[key] = refine(small, B.w, B.h, ctx, W, H, type === 'depth' ? 3 : 1));
  }
  function toBytes(m) { var o = new Uint8Array(m.length); for (var i = 0; i < m.length; i++) o[i] = Math.round(m[i] * 255); return o; }

  // ------------------------------------------------------------------ aplicar (vista previa)
  // src: RGBA original (W×H). layers: [{ adj, a: Float32 máscara }] de ABAJO hacia ARRIBA. scale = W / ancho del documento.
  // cache: objeto para guardar el gris y los pasos altos entre llamadas.
  // Datos auxiliares de la foto (pasos altos y luminosidad desenfocada), guardados en cache. Los usa la CPU y la GPU.
  function aux(src, W, H, docLong, scale, cache) {
    var n = W * H, R = radii(docLong);
    if (!cache.gray || cache.w !== W || cache.h !== H) { cache.gray = lumaOf(src, n); cache.w = W; cache.h = H; cache.hp = {}; }
    function hp(kind) {
      var r = R[kind] * scale, key = kind + r.toFixed(2);
      if (!cache.hp[key]) cache.hp[key] = highPass(cache.gray, W, H, r);
      return cache.hp[key];
    }
    function blurLum() {                       // copia de la foto desenfocada (luminosidad 0.3/0.59/0.11)
      var r = R.noise * scale, key = 'nz' + r.toFixed(2);
      if (!cache.hp[key]) {
        var L = new Float32Array(W * H);
        for (var q = 0; q < W * H; q++) L[q] = lumOf(src[q * 4], src[q * 4 + 1], src[q * 4 + 2]) / 255;
        cache.hp[key] = r < 0.6 ? L : gaussian(L, W, H, r);
      }
      return cache.hp[key];
    }
    return { hp: hp, blurLum: blurLum, key: function (kind) { return kind === 'noise' ? 'nz' + (R.noise * scale).toFixed(2) : kind + (R[kind] * scale).toFixed(2); } };
  }
  // Parámetros de una capa, iguales para CPU y GPU.
  function layerParams(Ly) {
    var a = Ly.adj;
    if (isNeutral(a) && curveNeutral(Ly.curve)) return null;
    return { lut: curvesNeutral(a, Ly.curve) ? null : channelLUTs(a, Ly.curve, Ly.amount), vib: (a.vibrance || 0) / 100, sat: (a.saturation || 0) / 100,
      tex: !!a.texture, cla: !!a.clarity, shp: !!a.sharpness, nz: !!a.noise, nk: Math.min(1, (a.noise || 0) / 100 * 0.85), so: Math.min(1, (a.sharpness || 0) / 100),
      to: Math.abs(a.texture || 0) / 100, co: Math.abs(a.clarity || 0) / 100, ts: a.texture < 0 ? -1 : 1, cs: a.clarity < 0 ? -1 : 1 };
  }
  // rect [x0, y0, x1, y1) + into: recalcula sólo ese rectángulo dentro de «into» (el pincel: sólo lo recién pintado).
  function apply(src, W, H, layers, docLong, scale, cache, base, rect, into) {
    var n = W * H, out;
    if (into && rect) {
      out = into; var b0 = base || src;
      for (var yy = rect[1]; yy < rect[3]; yy++) { var s0 = (yy * W + rect[0]) * 4, s1 = (yy * W + rect[2]) * 4; out.set(b0.subarray(s0, s1), s0); }
    } else { out = new Uint8ClampedArray(base || src); rect = null; }
    var RX0 = rect ? rect[0] : 0, RX1 = rect ? rect[2] : W, RY0 = rect ? rect[1] : 0, RY1 = rect ? rect[3] : H;
    cache = cache || {};
    var X = aux(src, W, H, docLong, scale, cache), hp = X.hp, blurLum = X.blurLum;
    var tmp3 = [0, 0, 0];
    layers.forEach(function (Ly) {
      var a = Ly.adj, M = Ly.a;
      if (isNeutral(a) && curveNeutral(Ly.curve)) return;
      var lut = curvesNeutral(a, Ly.curve) ? null : channelLUTs(a, Ly.curve, Ly.amount);
      var vib = (a.vibrance || 0) / 100, sat = (a.saturation || 0) / 100;
      var tex = a.texture ? hp('texture') : null, cla = a.clarity ? hp('clarity') : null, shp = a.sharpness ? hp('sharpness') : null;
      var nz = a.noise ? blurLum() : null, nk = Math.min(1, (a.noise || 0) / 100 * 0.85), so = Math.min(1, (a.sharpness || 0) / 100);
      var to = Math.abs(a.texture || 0) / 100, co = Math.abs(a.clarity || 0) / 100, ts = a.texture < 0 ? -1 : 1, cs = a.clarity < 0 ? -1 : 1;
      if (lut && !vib && !sat && !tex && !cla && !shp && !nz) {        // camino rápido: sólo luz/color/curva (lo más común al arrastrar)
        var LR = lut.r, LG = lut.g, LB = lut.b;
        for (var qy = RY0; qy < RY1; qy++) for (var q = qy * W + RX0, qe = qy * W + RX1, jq = q * 4; q < qe; q++, jq += 4) {
          var kq = M[q];
          if (kq < 0.004) continue;
          var rq = out[jq], gq = out[jq + 1], bq = out[jq + 2];
          if (kq === 1) { out[jq] = LR[rq]; out[jq + 1] = LG[gq]; out[jq + 2] = LB[bq]; }
          else { out[jq] = rq + (LR[rq] - rq) * kq; out[jq + 1] = gq + (LG[gq] - gq) * kq; out[jq + 2] = bq + (LB[bq] - bq) * kq; }
        }
        return;
      }
      for (var iy = RY0; iy < RY1; iy++) for (var i = iy * W + RX0, ie = iy * W + RX1; i < ie; i++) {
        var k = M[i];
        if (k < 0.004) continue;
        var j = i * 4, r = out[j], g = out[j + 1], b = out[j + 2], r0 = r, g0 = g, b0 = b;
        if (nz) {                                // reducción de ruido: debajo de todo, como la capa en Photoshop
          setLum(r / 255, g / 255, b / 255, nz[i], tmp3);
          r += (tmp3[0] * 255 - r) * nk; g += (tmp3[1] * 255 - g) * nk; b += (tmp3[2] * 255 - b) * nk;
          r = r < 0 ? 0 : r > 255 ? 255 : Math.round(r); g = g < 0 ? 0 : g > 255 ? 255 : Math.round(g); b = b < 0 ? 0 : b > 255 ? 255 : Math.round(b);
        }
        if (lut) { r = lut.r[r]; g = lut.g[g]; b = lut.b[b]; }
        if (vib || sat) {
          var mx = Math.max(r, g, b), mn = Math.min(r, g, b), Y = 0.299 * r + 0.587 * g + 0.114 * b, s = mx ? (mx - mn) / mx : 0;
          var f = (1 + sat) * (1 + vib * (vib > 0 ? (1 - s) * (1 - s) : 1));
          r = Y + (r - Y) * f; g = Y + (g - Y) * f; b = Y + (b - Y) * f;
        }
        if (tex || cla || shp) {
          var rr = r / 255, gg = g / 255, bb = b / 255, h, o;
          if (tex) { h = clamp(0.5 + ts * tex[i], 0, 1); rr += (overlay(rr, h) - rr) * to; gg += (overlay(gg, h) - gg) * to; bb += (overlay(bb, h) - bb) * to; }
          if (cla) { h = clamp(0.5 + cs * cla[i], 0, 1); o = co; rr += (overlay(rr, h) - rr) * o; gg += (overlay(gg, h) - gg) * o; bb += (overlay(bb, h) - bb) * o; }
          if (shp) { h = clamp(0.5 + shp[i], 0, 1); rr += (overlay(rr, h) - rr) * so; gg += (overlay(gg, h) - gg) * so; bb += (overlay(bb, h) - bb) * so; }
          r = rr * 255; g = gg * 255; b = bb * 255;
        }
        out[j] = r0 + (r - r0) * k; out[j + 1] = g0 + (g - g0) * k; out[j + 2] = b0 + (b - b0) * k;
      }
    });
    return out;
  }
  // ---- revelado a resolución completa, por franjas (para no llenar la memoria con fotos de 24 MP)
  // layers: [{ adj, curve, amount, a: máscara Float32 de mw×mh }] de abajo arriba. Escribe en out las filas y0..y1.
  // Cada franja lleva un margen para que el paso alto (textura/claridad) sea idéntico al de la foto entera.
  function stripPad(layers, docLong) {
    var R = radii(docLong), r = 0;
    layers.forEach(function (l) { if (l.adj.texture) r = Math.max(r, R.texture); if (l.adj.clarity) r = Math.max(r, R.clarity);
      if (l.adj.sharpness) r = Math.max(r, R.sharpness); if (l.adj.noise) r = Math.max(r, R.noise); });
    return r ? 3 * Math.max(1, Math.round(r)) + 2 : 0;
  }
  function sampleRows(a, mw, mh, W, H, y0, rows) {
    var o = new Float32Array(W * rows), xi = new Int32Array(W), xf = new Float32Array(W), x, y;
    for (x = 0; x < W; x++) { var fx = clamp((x + 0.5) * mw / W - 0.5, 0, mw - 1); xi[x] = Math.min(mw - 2, Math.floor(fx)); xf[x] = fx - xi[x]; if (mw < 2) { xi[x] = 0; xf[x] = 0; } }
    for (y = 0; y < rows; y++) {
      var fy = clamp((y0 + y + 0.5) * mh / H - 0.5, 0, mh - 1), yi = mh < 2 ? 0 : Math.min(mh - 2, Math.floor(fy)), wy = mh < 2 ? 0 : fy - yi;
      var r0 = yi * mw, r1 = (mh < 2 ? yi : yi + 1) * mw, row = y * W;
      for (x = 0; x < W; x++) {
        var i = xi[x], t = xf[x], j = mw < 2 ? i : i + 1;
        var top = a[r0 + i] + (a[r0 + j] - a[r0 + i]) * t, bot = a[r1 + i] + (a[r1 + j] - a[r1 + i]) * t;
        o[row + x] = top + (bot - top) * wy;
      }
    }
    return o;
  }
  function applyRegion(src, W, H, y0, y1, layers, docLong, out) {
    var pad = stripPad(layers, docLong), sy0 = Math.max(0, y0 - pad), sy1 = Math.min(H, y1 + pad), sh = sy1 - sy0;
    var Ls = layers.map(function (l) { return { adj: l.adj, curve: l.curve, amount: l.amount, a: sampleRows(l.a, l.mw, l.mh, W, H, sy0, sh) }; });
    var o = apply(src.subarray(sy0 * W * 4, sy1 * W * 4), W, sh, Ls, docLong, 1, {});
    out.set(o.subarray((y0 - sy0) * W * 4, (y1 - sy0) * W * 4), y0 * W * 4);
  }
  function histogram(rgba, n) {
    var h = { r: new Uint32Array(256), g: new Uint32Array(256), b: new Uint32Array(256) };
    for (var i = 0; i < n; i++) { h.r[rgba[i * 4]]++; h.g[rgba[i * 4 + 1]]++; h.b[rgba[i * 4 + 2]]++; }
    return h;
  }

  // ---- Tono automático (Mayús+A): exposición, contraste y extremos a partir del histograma de la foto.
  function autoTone(rgba, n) {
    var hist = new Float64Array(256), i, tot = 0;
    for (i = 0; i < n; i += 2) { hist[Math.round(0.299 * rgba[i * 4] + 0.587 * rgba[i * 4 + 1] + 0.114 * rgba[i * 4 + 2])]++; tot++; }
    function pct(p) { var acc = 0; for (var k = 0; k < 256; k++) { acc += hist[k]; if (acc >= p * tot) return k; } return 255; }
    var med = pct(0.5), lo = pct(0.005), hi = pct(0.995), p05 = pct(0.05), p95 = pct(0.95);
    var a = neutralAdj();
    a.exposure = +clamp(0.75 * Math.log(0.18 / Math.max(0.002, DEC[med])) / Math.LN2, -1.5, 1.5).toFixed(2);
    var T = toneCurve(a), spread = T[p95] - T[p05];
    a.contrast = Math.round(clamp((0.72 - spread) * 90, -25, 25));
    T = toneCurve(a);
    if (T[hi] > 0.97) a.highlights = Math.round(clamp(-(T[hi] - 0.95) * 600, -60, 0));
    if (T[p05] < 0.12) a.shadows = Math.round(clamp((0.14 - T[p05]) * 300, 0, 50));
    T = toneCurve(a);
    a.whites = Math.round(clamp((0.97 - T[hi]) / 0.1 * 100, -60, 60));
    a.blacks = Math.round(clamp((0.025 - T[lo]) / 0.1 * 100, -60, 60));
    return a;
  }
  // ---- Balance de blancos (W): temperatura y matiz que dejan neutro (gris) el color muestreado, con el resto de ajustes.
  function whiteBalance(adj, r, g, b) {
    function err(t, m) {
      var a = clone(adj); a.temp = t; a.tint = m;
      var L = channelLUTs(a), R = L.r[r], G = L.g[g], B = L.b[b], y = (R + G + B) / 3;
      return (R - y) * (R - y) + (G - y) * (G - y) + (B - y) * (B - y);
    }
    var best = [0, 0], be = Infinity, step = 20, t, m;
    for (t = -100; t <= 100; t += step) for (m = -100; m <= 100; m += step) { var e = err(t, m); if (e < be) { be = e; best = [t, m]; } }
    for (step = 10; step >= 1; step = Math.floor(step / 2)) {
      var c = best.slice();
      for (t = c[0] - 2 * step; t <= c[0] + 2 * step; t += step) for (m = c[1] - 2 * step; m <= c[1] + 2 * step; m += step) {
        if (t < -100 || t > 100 || m < -100 || m > 100) continue;
        var e2 = err(t, m); if (e2 < be) { be = e2; best = [t, m]; }
      }
      if (step === 1) break;
    }
    return { temp: best[0], tint: best[1], err: Math.sqrt(be / 3) };
  }
  // ---- Recorte y giro: reubica la geometría de una máscara (fracciones de la foto).
  // op: { rot: 'cw'|'ccw' } o { crop: {x, y, w, h} en fracciones }, W/H = tamaño ANTES.
  function remapMask(m, op, W, H) {
    function P(x, y) {
      if (op.rot === 'cw') return [1 - y, x];
      if (op.rot === 'ccw') return [y, 1 - x];
      var c = op.crop; return [(x - c.x) / c.w, (y - c.y) / c.h];
    }
    var newLong = op.rot ? Math.max(W, H) : Math.max(op.crop.w * W, op.crop.h * H), kS = Math.max(W, H) / newLong;
    function geo(q) {
      var g = q.geo || {}, p;
      if (q.type === 'linear') { p = P(g.x0, g.y0); g.x0 = p[0]; g.y0 = p[1]; p = P(g.x1, g.y1); g.x1 = p[0]; g.y1 = p[1]; }
      if (q.type === 'radial') {
        p = P(g.cx, g.cy); g.cx = p[0]; g.cy = p[1];
        if (op.rot) { var t = g.rx; g.rx = g.ry; g.ry = t; } else { g.rx /= op.crop.w; g.ry /= op.crop.h; }
      }
      if (q.type === 'color' && g.px != null) { p = P(g.px, g.py); g.px = p[0]; g.py = p[1]; }
    }
    geo(m); (m.parts || []).forEach(geo);
    (m.strokes || []).forEach(function (st) {
      for (var k = 0; k < st.pts.length; k += 2) { var p = P(st.pts[k], st.pts[k + 1]); st.pts[k] = p[0]; st.pts[k + 1] = p[1]; }
      st.size *= kS;
    });
    return m;
  }
  function fromRecipe(r) {
    return r.masks.map(function (d) {
      var m = newMask(d.type, { name: d.name });
      if (d.geo) m.geo = clone(d.geo);
      Object.keys(d.adj || {}).forEach(function (k) { m.adj[k] = d.adj[k]; });
      if (d.curve) Object.keys(d.curve).forEach(function (k) { m.curve[k] = clone(d.curve[k]); });
      return m;
    });
  }
  return { TYPES: TYPES, ADJ: ADJ, PRESETS: PRESETS, RECIPES: RECIPES, fromRecipe: fromRecipe, newMask: newMask, newPart: newPart, normalize: normalize,
    effAdj: effAdj, maskNeutral: maskNeutral, autoTone: autoTone, whiteBalance: whiteBalance, remapMask: remapMask, applyRegion: applyRegion, stripPad: stripPad, curveLUT: curveLUT, curveNeutral: curveNeutral, newCurve: newCurve, neutralAdj: neutralAdj, isNeutral: isNeutral, clone: clone,
    toneCurve: toneCurve, channelLUTs: channelLUTs, curvesNeutral: curvesNeutral, radii: radii, renderMask: renderMask, toBytes: toBytes,
    resample: resample, apply: apply, aux: aux, strokeRun: strokeRun, layerParams: layerParams, SEG_TYPES: SEG_TYPES, SEG_NEEDS_SUBJECT: SEG_NEEDS_SUBJECT, guided: guided, histogram: histogram, highPass: highPass, radialAt: radialAt };
});
