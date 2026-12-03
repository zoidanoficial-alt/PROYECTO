/* LUMEN STUDIO · Esquema de estudio (vista cenital).
 * A partir de la silueta del sujeto (Seleccionar sujeto de Photoshop) se estima un volumen «inflado»
 * (relieve 2.5D) y sus normales. Cada luz del esquema tiene ángulo alrededor del sujeto, altura, distancia
 * y modificador; se calcula cuánta luz recibe cada píxel (Lambert con «envoltura» según el modificador),
 * el contraluz en los bordes, el derrame sobre el fondo y la capa de sombras.
 * No es 3D real: Photoshop no conoce la profundidad de la cara (la nariz no proyecta su triángulo exacto).
 */
(function (factory) {
  var api = factory();
  if (typeof window !== 'undefined') window.LumenScheme = api;
  if (typeof module === 'object' && module && module.exports) module.exports = api;
})(function () {
  'use strict';
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }

  // Modificadores: envoltura (suavidad del paso luz→sombra), dureza, foco en la cabeza, derrame al fondo.
  var MODS = {
    softbox:   { name: 'Softbox',            wrap: 0.45, pow: 1.0, spot: 0,    spill: 0.30, blend: 'air' },
    octabox:   { name: 'Octabox',            wrap: 0.55, pow: 1.0, spot: 0,    spill: 0.32, blend: 'air' },
    brolly:    { name: 'Paraguas',           wrap: 0.60, pow: 1.0, spot: 0,    spill: 0.45, blend: 'air' },
    dish:      { name: 'Beauty dish',        wrap: 0.25, pow: 1.3, spot: 0,    spill: 0.20, blend: 'air' },
    strip:     { name: 'Strip / tubo',       wrap: 0.35, pow: 1.2, spot: 0,    spill: 0.15, blend: 'air' },
    grid:      { name: 'Panal (rejilla)',    wrap: 0.18, pow: 1.6, spot: 0.32, spill: 0.04, blend: 'air' },
    spot:      { name: 'Spot / snoot',       wrap: 0.05, pow: 2.2, spot: 0.22, spill: 0.02, blend: 'air' },
    reflector: { name: 'Reflector (relleno)', wrap: 0.75, pow: 1.0, spot: 0,   spill: 0.10, blend: 'air' },
    background:{ name: 'Gel al fondo',        wrap: 0,    pow: 1,   spot: 0,   spill: 1,    blend: 'air' },
    shadow:    { name: 'Sombras del esquema', wrap: 0,    pow: 1,   spot: 0,   spill: 0,    blend: 'shadow' }
  };
  // Las luces son EXPOSICIÓN: en Photoshop se suma la propia foto teñida por el color de la luz
// (Sobreexposición lineal), como al encender un flash. Sobreexponer color o Luz suave «mezclaban» color.
// Las sombras: Multiplicar con gris neutro = bajar exposición sin ensuciar ni teñir.
var SHADOW_COLOR = { mode: 'rgb', r: 0.24, g: 0.24, b: 0.25 };

  // ------------------------------------------------------------------ volumen a partir de la silueta
  // mask: valores 0–255 (w*h). Devuelve normales, máscara suave y caja del sujeto.
  function buildNormals(mask, w, h) {
    var n = w * h, m = new Float32Array(n), d = new Float32Array(n), i, x, y, BIG = 1e9;
    var minx = w, miny = h, maxx = -1, maxy = -1, sx = 0, sy = 0, cnt = 0;
    for (i = 0; i < n; i++) {
      m[i] = mask[i] / 255;
      if (mask[i] > 127) {
        d[i] = BIG; x = i % w; y = (i / w) | 0;
        if (x < minx) minx = x; if (x > maxx) maxx = x; if (y < miny) miny = y; if (y > maxy) maxy = y;
        sx += x; sy += y; cnt++;
      } else d[i] = 0;
    }
    if (!cnt) return null;
    // distancia al borde (chaflán 3-4, dos pasadas)
    for (y = 0; y < h; y++) for (x = 0; x < w; x++) {
      i = y * w + x; if (!d[i]) continue;
      var v = d[i];
      if (x > 0) v = Math.min(v, d[i - 1] + 3);
      if (y > 0) { v = Math.min(v, d[i - w] + 3); if (x > 0) v = Math.min(v, d[i - w - 1] + 4); if (x < w - 1) v = Math.min(v, d[i - w + 1] + 4); }
      d[i] = v;
    }
    for (y = h - 1; y >= 0; y--) for (x = w - 1; x >= 0; x--) {
      i = y * w + x; if (!d[i]) continue;
      var u = d[i];
      if (x < w - 1) u = Math.min(u, d[i + 1] + 3);
      if (y < h - 1) { u = Math.min(u, d[i + w] + 3); if (x < w - 1) u = Math.min(u, d[i + w + 1] + 4); if (x > 0) u = Math.min(u, d[i + w - 1] + 4); }
      d[i] = u;
    }
    for (i = 0; i < n; i++) d[i] /= 3;
    // 1) volumen: Poisson (∇²h = −1 dentro de la silueta) a baja resolución → cada parte se infla
    //    según su propio grosor (la cabeza como una esfera, el torso más ancho). √h da un perfil redondo.
    var f = Math.max(1, Math.ceil(Math.max(w, h) / 160)), cw = Math.ceil(w / f), ch = Math.ceil(h / f);
    var cm = new Uint8Array(cw * ch), ph = new Float32Array(cw * ch), cx2, cy2;
    for (cy2 = 0; cy2 < ch; cy2++) for (cx2 = 0; cx2 < cw; cx2++) {
      var sum = 0, c = 0;
      for (var yy = cy2 * f; yy < Math.min(h, cy2 * f + f); yy++) for (var xx = cx2 * f; xx < Math.min(w, cx2 * f + f); xx++) { sum += m[yy * w + xx]; c++; }
      cm[cy2 * cw + cx2] = sum / c > 0.5 ? 1 : 0;
    }
    for (var it = 0; it < 400; it++) {
      for (cy2 = 1; cy2 < ch - 1; cy2++) for (cx2 = 1; cx2 < cw - 1; cx2++) {
        var j = cy2 * cw + cx2; if (!cm[j]) continue;
        var g = (ph[j - 1] + ph[j + 1] + ph[j - cw] + ph[j + cw] + 1) / 4;
        ph[j] += 1.85 * (g - ph[j]);
      }
    }
    var hgt = new Float32Array(n), Rk = Math.max(2, 0.025 * Math.min(maxx - minx + 1, maxy - miny + 1));
    for (y = 0; y < h; y++) for (x = 0; x < w; x++) {
      i = y * w + x; if (!d[i]) continue;
      // interpolación bilineal del volumen grueso
      var fx = clamp((x + 0.5) / f - 0.5, 0, cw - 1), fy = clamp((y + 0.5) / f - 0.5, 0, ch - 1);
      var x0 = Math.floor(fx), y0 = Math.floor(fy), x1 = Math.min(cw - 1, x0 + 1), y1 = Math.min(ch - 1, y0 + 1), tx = fx - x0, ty = fy - y0;
      var hv = (ph[y0 * cw + x0] * (1 - tx) + ph[y0 * cw + x1] * tx) * (1 - ty) + (ph[y1 * cw + x0] * (1 - tx) + ph[y1 * cw + x1] * tx) * ty;
      var a = Math.min(d[i], Rk) / Rk;
      hgt[i] = 1.7 * f * Math.sqrt(Math.max(0, hv)) + 0.6 * Rk * Math.sqrt(1 - (1 - a) * (1 - a));   // + borde fino redondeado
    }
    hgt = boxBlur(boxBlur(hgt, w, h, Math.max(1, Math.round(Rk * 0.6))), w, h, Math.max(1, Math.round(Rk * 0.6)));
    var nx = new Float32Array(n), ny = new Float32Array(n), nz = new Float32Array(n);
    for (y = 0; y < h; y++) for (x = 0; x < w; x++) {
      i = y * w + x;
      var gx = (hgt[y * w + Math.min(w - 1, x + 1)] - hgt[y * w + Math.max(0, x - 1)]) / 2;
      var gy = (hgt[Math.min(h - 1, y + 1) * w + x] - hgt[Math.max(0, y - 1) * w + x]) / 2;
      var L = Math.sqrt(gx * gx + gy * gy + 1);
      nx[i] = -gx / L; ny[i] = -gy / L; nz[i] = 1 / L;
    }
    return { w: w, h: h, m: m, nx: nx, ny: ny, nz: nz,
      box: { x0: minx / w, y0: miny / h, x1: (maxx + 1) / w, y1: (maxy + 1) / h, cx: sx / cnt / w, cy: sy / cnt / h } };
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
  // Reduce las normales a la mitad (vista previa rápida).
  function halve(N) {
    var w = Math.max(1, N.w >> 1), h = Math.max(1, N.h >> 1), n = w * h, o = { w: w, h: h, box: N.box,
      m: new Float32Array(n), nx: new Float32Array(n), ny: new Float32Array(n), nz: new Float32Array(n) };
    for (var y = 0; y < h; y++) for (var x = 0; x < w; x++) {
      var j = (y * 2) * N.w + x * 2, i = y * w + x;
      o.m[i] = N.m[j]; o.nx[i] = N.nx[j]; o.ny[i] = N.ny[j]; o.nz[i] = N.nz[j];
    }
    return o;
  }

  // ------------------------------------------------------------------ luz de una fuente del esquema
  // s = p.sch: { mod, az (° alrededor del sujeto: 0 = desde la cámara, + = lado derecho de la foto, 180 = detrás),
  //              el (° de altura), dist (0.5 cerca – 2.5 lejos) }. Devuelve alfa 0–1 por píxel.
  function lightDir(s) {
    var a = s.az * Math.PI / 180, e = s.el * Math.PI / 180;
    return [Math.sin(a) * Math.cos(e), -Math.sin(e), Math.cos(a) * Math.cos(e)];
  }
  // Máscara muy difuminada del sujeto (se calcula una vez): la luz no se corta en el borde de la silueta.
  function softMask(N) {
    if (N.ms) return N.ms;
    var B = N.box, r = Math.max(2, Math.round(0.035 * Math.max((B.x1 - B.x0) * N.w, (B.y1 - B.y0) * N.h)));
    N.ms = boxBlur(boxBlur(boxBlur(N.m, N.w, N.h, r), N.w, N.h, r), N.w, N.h, r);
    // «cerca del sujeto» (pelo suelto, manos que Seleccionar sujeto no tomó): reciben casi la misma luz
    N.mn = boxBlur(boxBlur(boxBlur(N.m, N.w, N.h, r * 4), N.w, N.h, r * 4), N.w, N.h, r * 4);
    return N.ms;
  }
  // Campo de luz de la fuente sobre TODA la foto: cae con la distancia desde el lado de donde viene
  // (alcanza pelo, manos y fondo). Sobre el sujeto lo modula el volumen (Lambert con envoltura).
  function renderLight(s, N, wrapK) {
    var M = MODS[s.mod] || MODS.softbox, w = N.w, h = N.h, n = w * h, out = new Float32Array(n);
    var dist = clamp(s.dist || 1, 0.4, 3), ms = softMask(N);
    var B = N.box, ar = w / h, bw = (B.x1 - B.x0) * ar, bh = B.y1 - B.y0, R = Math.max(bw, bh) * 0.5, i, x, y;
    var L = lightDir(s), back = Math.abs(s.az) > 100;
    // dónde «cae» la luz en el plano de la foto y qué tan amplia es (más lejos = más pareja)
    var px = B.cx * ar + L[0] * R * 1.1, py = (B.y0 + 0.3 * bh) + L[1] * R * 0.9;
    if (s.mod === 'background') { px = B.cx * ar + Math.sin(s.az * Math.PI / 180) * R * 0.8; py = B.y0 + 0.1 * bh; }
    var sg = R * (0.75 + 0.55 * dist) * (M.spot ? 0.6 : 1), sg2 = 2 * sg * sg;
    var c0x = B.cx * ar - px, c0y = (B.y0 + 0.3 * bh) - py, d0 = c0x * c0x + c0y * c0y;
    var wrap = clamp(M.wrap + 0.25 * (1 - dist), 0, 0.9) * (wrapK == null ? 1 : wrapK);
    var gain = clamp(1.25 / (0.45 + 0.55 * dist * dist), 0.4, 1.6);
    for (y = 0; y < h; y++) for (x = 0; x < w; x++) {
      i = y * w + x;
      var dx = x / w * ar - px, dy = y / h - py;
      var F = Math.exp(-(dx * dx + dy * dy - d0) / sg2);                 // 1 en el sujeto, cae alrededor
      F = F > 1.25 ? 1.25 : F;
      var m = ms[i], v;
      if (s.mod === 'background') v = F * (1 - m);                       // sólo el fondo
      else {
        var d = N.nx[i] * L[0] + N.ny[i] * L[1] + N.nz[i] * L[2], sh;
        if (back) sh = Math.pow(1 - N.nz[i], 1.4) * 2.4 * N.m[i];          // contraluz: borde fino
        else { sh = Math.max(0, (d + wrap) / (1 + wrap)); if (M.pow !== 1) sh = Math.pow(sh, M.pow); }
        var near = clamp(N.mn[i] * 2, 0, 1);
        var outside = back ? 0 : 0.5 * M.spill + 0.75 * near * (0.5 + 0.5 * sh);   // fuera de la silueta: luz que cae con la distancia
        v = F * (m * sh + (1 - m) * outside);
      }
      out[i] = clamp(v * gain, 0, 1);
    }
    return out;
  }
  // Sombras: donde no llega luz del esquema (sujeto y, más suave, fondo).
  function renderShadow(lights, N) {
    var n = N.w * N.h, tot = new Float32Array(n), i, k;
    for (k = 0; k < lights.length; k++) {
      var s = lights[k].sch; if (!s || s.mod === 'shadow' || s.mod === 'background') continue;
      var a = renderLight(s, N, 0.45), g = (lights[k].intensity || 0) / 100;
      for (i = 0; i < n; i++) tot[i] += a[i] * g;
    }
    var out = new Float32Array(n), ms = softMask(N);
    for (i = 0; i < n; i++) {
      var dark = clamp(1 - tot[i] * 1.25, 0, 1);
      out[i] = dark * (ms[i] + (1 - ms[i]) * 0.7);
    }
    return out;
  }
  // Alfa 0–255 de una luz del esquema (p con p.sch); all = todas las luces del esquema (para las sombras).
  function renderAlpha(p, all, N) {
    var a = p.sch.mod === 'shadow' ? renderShadow(all, N) : renderLight(p.sch, N);
    // la luz real no tiene escalones: se suaviza ~1,2 % del lado mayor (3 pasadas ≈ gaussiana)
    var r = Math.max(1, Math.round(0.007 * Math.max(N.w, N.h)));
    a = boxBlur(boxBlur(boxBlur(a, N.w, N.h, r), N.w, N.h, r), N.w, N.h, r);
    var pix = new Uint8Array(a.length);
    for (var i = 0; i < a.length; i++) pix[i] = Math.round(a[i] * 255);
    return pix;
  }

  // ------------------------------------------------------------------ esquemas listos
  // Cada luz: [nombre, mod, az, el, dist, intensidad, color]
  var K = { mode: 'cct', kelvin: 5600, tint: 0 }, WARM = { mode: 'cct', kelvin: 3400, tint: 0 };
  var SETUPS = [
    { id: 'rembrandt', name: 'Rembrandt · softbox', hint: 'Luz alta a 45°: triángulo de luz en la mejilla de sombra.', shadow: 55,
      lights: [['KEY', 'softbox', -45, 40, 1, 85, K]] },
    { id: 'rembrandt_grid', name: 'Rembrandt · panal', hint: 'Más dramático: la rejilla concentra la luz en la cara.', shadow: 75,
      lights: [['KEY', 'grid', -45, 40, 1, 95, K]] },
    { id: 'rembrandt_brolly', name: 'Rembrandt · paraguas', hint: 'Igual de direccional pero más abierto y suave.', shadow: 45,
      lights: [['KEY', 'brolly', -45, 40, 1.1, 80, K]] },
    { id: 'short', name: 'Rembrandt short', hint: 'Se ilumina el lado de la cara más lejano a la cámara: adelgaza.', shadow: 65,
      lights: [['KEY', 'softbox', 55, 40, 1, 85, K]] },
    { id: 'broad', name: 'Rembrandt broad', hint: 'Se ilumina el lado más cercano a la cámara: ensancha.', shadow: 45,
      lights: [['KEY', 'softbox', -65, 35, 1, 85, K]] },
    { id: 'split', name: 'Split', hint: 'Luz a 90°: media cara en luz, media en sombra.', shadow: 85,
      lights: [['KEY', 'softbox', -90, 10, 1, 90, K]] },
    { id: 'split_fill', name: 'Split con relleno', hint: 'Split + reflector del otro lado para abrir sombras.', shadow: 60,
      lights: [['KEY', 'softbox', -90, 10, 1, 90, K], ['RELLENO', 'reflector', 90, 5, 1, 40, K]] },
    { id: 'loop_close', name: 'Loop · softbox cerca', hint: 'Arriba y a un lado, cerca: sombra de nariz suave.', shadow: 40,
      lights: [['KEY', 'softbox', -30, 35, 0.7, 80, K]] },
    { id: 'loop_far', name: 'Loop · softbox lejos', hint: 'Igual, a más distancia: sombras más duras.', shadow: 55,
      lights: [['KEY', 'softbox', -30, 35, 2, 95, K]] },
    { id: 'butterfly', name: 'Mariposa / Paramount', hint: 'Beauty dish frontal y alto: sombra bajo la nariz.', shadow: 35,
      lights: [['KEY', 'dish', 0, 55, 1, 85, K]] },
    { id: 'clamshell', name: 'Clamshell · 2 octabox', hint: 'Dos octabox a ±45°: luz pareja de belleza.', shadow: 15,
      lights: [['OCTABOX IZQ', 'octabox', -45, 20, 1, 70, K], ['OCTABOX DER', 'octabox', 45, 20, 1, 60, K]] },
    { id: 'three_point', name: '3 puntos', hint: 'Principal a 45°, relleno a 45° del otro lado y contraluz detrás.', shadow: 45,
      lights: [['KEY', 'softbox', -45, 35, 1, 85, K], ['RELLENO', 'softbox', 45, 25, 1.3, 35, K], ['CONTRALUZ', 'strip', 150, 45, 1, 85, K]] },
    { id: 'octa_gel', name: 'Octabox + gel al fondo', hint: 'Cara neutra y fondo de color (tubo detrás del sujeto).', shadow: 35,
      lights: [['OCTABOX', 'octabox', -45, 30, 1, 85, K], ['FONDO MAGENTA', 'background', 180, 30, 1, 85, { mode: 'hsi', hue: 322, sat: 85 }]] },
    { id: 'octa_hair', name: 'Octabox + luz de pelo', hint: 'Tubo detrás y al lado: separa el cabello del fondo.', shadow: 45,
      lights: [['OCTABOX', 'octabox', 45, 30, 1, 85, K], ['LUZ DE PELO', 'strip', -150, 45, 1, 85, K]] },
    { id: 'warm_bg', name: 'Estudio cálido (3 luces)', hint: 'Softbox alto, relleno suave y gel naranja al fondo.', shadow: 60,
      lights: [['KEY', 'softbox', 40, 50, 1, 75, K], ['RELLENO', 'strip', -60, 20, 1.4, 30, K], ['FONDO NARANJA', 'background', 160, 30, 1.1, 90, { mode: 'hsi', hue: 22, sat: 80 }]] }
  ];

  return { MODS: MODS, SETUPS: SETUPS, SHADOW_COLOR: SHADOW_COLOR, buildNormals: buildNormals, halve: halve,
    renderLight: renderLight, renderShadow: renderShadow, renderAlpha: renderAlpha, lightDir: lightDir };
});
