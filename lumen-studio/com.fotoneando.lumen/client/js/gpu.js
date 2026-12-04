/* LUMEN STUDIO · Vista previa de las máscaras en la tarjeta gráfica (WebGL).
 * Hace EXACTAMENTE la misma cuenta que LumenMasks.apply (tablas de 256 valores por canal, intensidad/saturación,
 * textura/claridad/nitidez en Superponer, reducción de ruido en Luminosidad y la mezcla con la máscara:
 * final = original + máscara × (editado − original)), pero en la GPU y a resolución completa: <1 ms por cuadro.
 * Si el equipo no tiene WebGL, el editor sigue con la CPU (LumenMasks.apply). La foto exportada siempre la calcula la CPU.
 */
(function () {
  'use strict';
  var VS = 'attribute vec2 p; void main() { gl_Position = vec4(p, 0.0, 1.0); }';
  var FS = [
    'precision highp float;',
    'uniform sampler2D uImg, uMask, uLut, uTex, uCla, uShp, uNz;',
    'uniform vec2 uSize;',
    'uniform float uLutOn, uVib, uSat, uTexOn, uClaOn, uShpOn, uNzOn, uNk, uSo, uTo, uCo, uTs, uCs, uFinal;',
    'float lum(vec3 c) { return 0.3 * c.r + 0.59 * c.g + 0.11 * c.b; }',
    'vec3 setLum(vec3 c, float L) {',
    '  c += L - lum(c); float l = lum(c), n = min(min(c.r, c.g), c.b), x = max(max(c.r, c.g), c.b);',
    '  if (n < 0.0) c = l + (c - l) * l / (l - n);',
    '  if (x > 1.0) c = l + (c - l) * (1.0 - l) / (x - l);',
    '  return c; }',
    'vec3 ovl(vec3 b, float h) { return vec3(b.r < 0.5 ? 2.0 * b.r * h : 1.0 - 2.0 * (1.0 - b.r) * (1.0 - h),',
    '  b.g < 0.5 ? 2.0 * b.g * h : 1.0 - 2.0 * (1.0 - b.g) * (1.0 - h), b.b < 0.5 ? 2.0 * b.b * h : 1.0 - 2.0 * (1.0 - b.b) * (1.0 - h)); }',
    'float lut(float v, int ch) { vec4 t = texture2D(uLut, vec2((floor(v + 0.5) + 0.5) / 256.0, 0.5)); return (ch == 0 ? t.r : ch == 1 ? t.g : t.b) * 255.0; }',
    'float hp(sampler2D s, vec2 uv) { return texture2D(s, uv).r - 0.5; }',      // paso alto guardado como 0.5 + hp (más allá de ±0.5 el resultado ya es el mismo)
    'void main() {',
    '  vec2 uv = gl_FragCoord.xy / uSize;',
    '  if (uFinal > 0.5) { gl_FragColor = vec4(texture2D(uImg, vec2(uv.x, 1.0 - uv.y)).rgb, 1.0); return; }',
    '  vec3 c0 = floor(texture2D(uImg, uv).rgb * 255.0 + 0.5), c = c0;',
    '  float k = texture2D(uMask, uv).r;',
    '  if (k < 0.004) { gl_FragColor = vec4(c0 / 255.0, 1.0); return; }',
    '  if (uNzOn > 0.5) { vec3 t = setLum(c / 255.0, texture2D(uNz, uv).r); c = clamp(floor(c + (t * 255.0 - c) * uNk + 0.5), 0.0, 255.0); }',
    '  if (uLutOn > 0.5) c = vec3(lut(c.r, 0), lut(c.g, 1), lut(c.b, 2));',
    '  if (uVib != 0.0 || uSat != 0.0) {',
    '    float mx = max(max(c.r, c.g), c.b), mn = min(min(c.r, c.g), c.b), Y = 0.299 * c.r + 0.587 * c.g + 0.114 * c.b, s = mx > 0.0 ? (mx - mn) / mx : 0.0;',
    '    float f = (1.0 + uSat) * (1.0 + uVib * (uVib > 0.0 ? (1.0 - s) * (1.0 - s) : 1.0));',
    '    c = Y + (c - Y) * f; }',
    '  if (uTexOn > 0.5 || uClaOn > 0.5 || uShpOn > 0.5) {',
    '    vec3 r = c / 255.0;',
    '    if (uTexOn > 0.5) r += (ovl(r, clamp(0.5 + uTs * hp(uTex, uv), 0.0, 1.0)) - r) * uTo;',
    '    if (uClaOn > 0.5) r += (ovl(r, clamp(0.5 + uCs * hp(uCla, uv), 0.0, 1.0)) - r) * uCo;',
    '    if (uShpOn > 0.5) r += (ovl(r, clamp(0.5 + hp(uShp, uv), 0.0, 1.0)) - r) * uSo;',
    '    c = r * 255.0; }',
    '  c = c0 + (c - c0) * k;',
    '  gl_FragColor = vec4(clamp(floor(c + 0.5), 0.0, 255.0) / 255.0, 1.0);',
    '}'].join('\n');

  function create() {
    var cv = document.createElement('canvas'), gl = null;
    try { gl = cv.getContext('webgl', { preserveDrawingBuffer: true, antialias: false, premultipliedAlpha: false }) || cv.getContext('experimental-webgl', { preserveDrawingBuffer: true }); } catch (e) { gl = null; }
    if (!gl) return null;
    function sh(type, src) { var s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; }
    var pr;
    try {
      pr = gl.createProgram(); gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(pr);
      if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(pr));
    } catch (e) { return null; }
    gl.useProgram(pr);
    var buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    var loc = gl.getAttribLocation(pr, 'p'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    var U = {};
    ['uImg', 'uMask', 'uLut', 'uTex', 'uCla', 'uShp', 'uNz', 'uSize', 'uLutOn', 'uVib', 'uSat', 'uTexOn', 'uClaOn', 'uShpOn', 'uNzOn', 'uNk', 'uSo', 'uTo', 'uCo', 'uTs', 'uCs', 'uFinal']
      .forEach(function (n) { U[n] = gl.getUniformLocation(pr, n); });
    ['uImg', 'uMask', 'uLut', 'uTex', 'uCla', 'uShp', 'uNz'].forEach(function (n, i) { gl.uniform1i(U[n], i); });
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    function tex(w, h, fmt, data) {
      var t = gl.createTexture(); gl.activeTexture(gl.TEXTURE7); gl.bindTexture(gl.TEXTURE_2D, t);   // unidad 7: sólo para crear/subir, no pisa las que usa el shader
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texImage2D(gl.TEXTURE_2D, 0, fmt, w, h, 0, fmt, gl.UNSIGNED_BYTE, data);
      return t;
    }
    function bytes(f, enc) {                               // Float32 → Uint8 (máscara 0–1, o paso alto 0.5 + hp)
      var o = new Uint8Array(f.length), i;
      if (enc) for (i = 0; i < f.length; i++) { var v = 127.5 + f[i] * 255; o[i] = v < 0 ? 0 : v > 255 ? 255 : v + 0.5; }
      else for (i = 0; i < f.length; i++) { var m = f[i] * 255; o[i] = m < 0 ? 0 : m > 255 ? 255 : m + 0.5; }
      return o;
    }
    var S = { w: 0, h: 0, src: null, srcTex: null, fb: [], ft: [], masks: {}, aux: {}, black: tex(1, 1, gl.LUMINANCE, new Uint8Array([128])), lut: tex(256, 1, gl.RGBA, new Uint8Array(1024)) };
    function size(w, h, src) {
      if (S.w === w && S.h === h && S.src === src) return;
      if (S.w !== w || S.h !== h) {
        S.ft.forEach(function (t) { gl.deleteTexture(t); }); S.fb.forEach(function (f) { gl.deleteFramebuffer(f); });
        S.ft = []; S.fb = [];
        for (var i = 0; i < 2; i++) {
          var t = tex(w, h, gl.RGBA, null), f = gl.createFramebuffer();
          gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
          S.ft.push(t); S.fb.push(f);
        }
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        cv.width = w; cv.height = h;
      }
      if (S.srcTex) gl.deleteTexture(S.srcTex);
      Object.keys(S.masks).forEach(function (k) { gl.deleteTexture(S.masks[k].t); });
      Object.keys(S.aux).forEach(function (k) { gl.deleteTexture(S.aux[k]); });
      S.masks = {}; S.aux = {};
      S.srcTex = tex(w, h, gl.RGBA, new Uint8Array(src.buffer, src.byteOffset, w * h * 4));
      S.w = w; S.h = h; S.src = src;
    }
    function bind(unit, t) { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t); }
    // layers: [{ id, key, a (Float32 máscara), P (LumenMasks.layerParams) }] de abajo arriba. X = LumenMasks.aux(...)
    function render(src, w, h, layers, X) {
      size(w, h, src);
      gl.viewport(0, 0, w, h);
      gl.uniform2f(U.uSize, w, h);
      var cur = S.srcTex, k = 0, seen = {};
      layers.forEach(function (L) {
        var P = L.P; if (!P) return;
        seen[L.id] = 1;
        var mk = S.masks[L.id];
        if (!mk || mk.key !== L.key) { if (mk) gl.deleteTexture(mk.t); mk = S.masks[L.id] = { key: L.key, t: tex(w, h, gl.LUMINANCE, bytes(L.a)) }; }
        function auxTex(kind, on) {
          if (!on) return S.black;
          var key = X.key(kind);
          if (!S.aux[key]) S.aux[key] = tex(w, h, gl.LUMINANCE, kind === 'noise' ? bytes(X.blurLum()) : bytes(X.hp(kind), true));
          return S.aux[key];
        }
        if (P.lut) {
          var d = new Uint8Array(1024);
          for (var i = 0; i < 256; i++) { d[i * 4] = P.lut.r[i]; d[i * 4 + 1] = P.lut.g[i]; d[i * 4 + 2] = P.lut.b[i]; d[i * 4 + 3] = 255; }
          gl.activeTexture(gl.TEXTURE7); gl.bindTexture(gl.TEXTURE_2D, S.lut); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 256, 1, gl.RGBA, gl.UNSIGNED_BYTE, d);
        }
        var tT = auxTex('texture', P.tex), tC = auxTex('clarity', P.cla), tS = auxTex('sharpness', P.shp), tN = auxTex('noise', P.nz);
        bind(0, cur); bind(1, mk.t); bind(2, S.lut); bind(3, tT); bind(4, tC); bind(5, tS); bind(6, tN);
        gl.uniform1f(U.uLutOn, P.lut ? 1 : 0); gl.uniform1f(U.uVib, P.vib); gl.uniform1f(U.uSat, P.sat);
        gl.uniform1f(U.uTexOn, P.tex ? 1 : 0); gl.uniform1f(U.uClaOn, P.cla ? 1 : 0); gl.uniform1f(U.uShpOn, P.shp ? 1 : 0); gl.uniform1f(U.uNzOn, P.nz ? 1 : 0);
        gl.uniform1f(U.uNk, P.nk); gl.uniform1f(U.uSo, P.so); gl.uniform1f(U.uTo, P.to); gl.uniform1f(U.uCo, P.co); gl.uniform1f(U.uTs, P.ts); gl.uniform1f(U.uCs, P.cs);
        gl.uniform1f(U.uFinal, 0);
        gl.bindFramebuffer(gl.FRAMEBUFFER, S.fb[k]); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
        cur = S.ft[k]; k = 1 - k;
      });
      Object.keys(S.masks).forEach(function (id) { if (!seen[id]) { gl.deleteTexture(S.masks[id].t); delete S.masks[id]; } });
      S.last = cur;
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);                       // a la pantalla (con la fila 0 arriba)
      bind(0, cur); gl.uniform1f(U.uFinal, 1); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      return cv;
    }
    // Píxeles del último resultado (RGBA, fila 0 arriba): para el histograma y las pruebas.
    function read() {
      if (!S.last) return null;
      var f = gl.createFramebuffer(), o = new Uint8Array(S.w * S.h * 4);
      gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, S.last, 0);
      gl.readPixels(0, 0, S.w, S.h, gl.RGBA, gl.UNSIGNED_BYTE, o);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.deleteFramebuffer(f);
      return new Uint8ClampedArray(o.buffer);
    }
    function lost() { return gl.isContextLost(); }
    // Pincel: sube sólo el rectángulo recién pintado de una máscara ya cargada (no la máscara entera).
    function updateMask(id, oldKey, newKey, a, rect) {
      var mk = S.masks[id];
      if (!mk || mk.key !== oldKey) return false;
      var rw = rect[2] - rect[0], rh = rect[3] - rect[1];
      if (rw > 0 && rh > 0) {
        var o = new Uint8Array(rw * rh), q = 0;
        for (var y = rect[1]; y < rect[3]; y++) for (var i = y * S.w + rect[0], e = y * S.w + rect[2]; i < e; i++) { var m = a[i] * 255; o[q++] = m < 0 ? 0 : m > 255 ? 255 : m + 0.5; }
        gl.activeTexture(gl.TEXTURE7); gl.bindTexture(gl.TEXTURE_2D, mk.t);
        gl.texSubImage2D(gl.TEXTURE_2D, 0, rect[0], rect[1], rw, rh, gl.LUMINANCE, gl.UNSIGNED_BYTE, o);
      }
      mk.key = newKey;
      return true;
    }
    // ¿Es una tarjeta gráfica de verdad o WebGL emulado por el procesador (SwiftShader, llvmpipe…)? Emulado es más lento que la CPU.
    var rn = '';
    try { var dbg = gl.getExtension('WEBGL_debug_renderer_info'); rn = String(dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER)); } catch (e) { rn = ''; }
    var soft = /swiftshader|llvmpipe|softpipe|software|basic render|microsoft basic/i.test(rn);
    return { render: render, read: read, lost: lost, updateMask: updateMask, canvas: cv, renderer: rn, soft: soft };
  }
  window.LumenGPU = { create: create };
})();
