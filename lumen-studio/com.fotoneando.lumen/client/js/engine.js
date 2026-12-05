/* LUMEN STUDIO · motor de iluminación
 *
 * Todo lo que no depende de Photoshop vive aquí, para poder probarlo fuera de él:
 *   - catálogo de luminarias y modificadores
 *   - color de la luz (HSI y temperatura Kelvin + matiz)
 *   - mapa de emisión: la forma, la caída y la suavidad de cada luz, calculadas píxel a píxel
 *   - codificador PNG en escala de grises (para pasar el mapa a Photoshop)
 *   - presets cinematográficos (configuraciones de varias luces editables)
 *
 * Funciona en el panel (CEP, con Node) y en Node para las pruebas.
 */
(function (factory) {
  // En el panel de Photoshop (CEP con Node) existen a la vez «window» y «module»: hay que publicar en los dos.
  var api = factory();
  if (typeof window !== 'undefined') window.LumenEngine = api;
  if (typeof module === 'object' && module && module.exports) module.exports = api;
})(function () {
  'use strict';

  // ------------------------------------------------------------------ utilidades
  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
  function smoothstep(e0, e1, x) {
    var t = clamp((x - e0) / ((e1 - e0) || 1e-6), 0, 1);
    return t * t * (3 - 2 * t);
  }
  function clone(o) { return JSON.parse(JSON.stringify(o)); }

  // ------------------------------------------------------------------ catálogo de luminarias
  // shape: forma de la emisión. Los valores por defecto son el punto de partida editable de cada lámpara.
  var LIGHTS = [
    { id: 'radial', name: 'Radial', hint: 'Como el filtro radial de Camera Raw: ilumina un óvalo con el borde suavizado («Suavidad»).',
      shape: 'radial', size: 0.4, aspect: 1, softness: 0.5, falloff: 1.0, blend: 'surface' },
    { id: 'monolight', name: 'RGB Monolight', hint: 'Cabeza RGB con reflector estándar: centro intenso y halo amplio (tipo Godox RS60R).',
      shape: 'monolight', size: 0.42, aspect: 1, softness: 0.55, falloff: 1.0, blend: 'surface' },
    { id: 'softbox', name: 'Softbox', hint: 'Luz grande y envolvente, transiciones muy suaves.',
      shape: 'softbox', size: 0.6, aspect: 1.25, softness: 0.8, falloff: 0.7, blend: 'surface' },
    { id: 'softbox_grid', name: 'Softbox + Grid', hint: 'Softbox con rejilla: menos dispersión y borde más definido.',
      shape: 'softbox', size: 0.45, aspect: 1.25, softness: 0.4, falloff: 1.1, blend: 'surface', grid: true },
    { id: 'led_tube', name: 'LED Tube', hint: 'Tubo LED: luz lineal, barridos de color y reflejos laterales.',
      shape: 'tube', size: 0.55, aspect: 0.12, softness: 0.6, falloff: 1.2, blend: 'surface' },
    { id: 'spot', name: 'Spotlight', hint: 'Haz concentrado con borde nítido, iluminación puntual.',
      shape: 'spot', size: 0.28, aspect: 1, softness: 0.15, falloff: 0.6, blend: 'surface' },
    { id: 'fresnel', name: 'Fresnel', hint: 'Haz ajustable: de concentrado (spot) a abierto (flood) con «Enfoque».',
      shape: 'fresnel', size: 0.38, aspect: 1, softness: 0.35, falloff: 0.9, blend: 'surface', focus: 0.5 },
    { id: 'rim', name: 'Rim Light', hint: 'Luz de contorno: detecta el sujeto y dibuja el borde iluminado desde la dirección que elijas.',
      shape: 'rim', size: 0.5, aspect: 1, softness: 0.5, falloff: 1.0, blend: 'surface', rimWidth: 0.8 },
    { id: 'beauty_dish', name: 'Beauty Dish', hint: 'Plato de belleza: luz frontal con borde definido y centro limpio.',
      shape: 'dish', size: 0.36, aspect: 1, softness: 0.35, falloff: 0.8, blend: 'surface' },
    { id: 'ring', name: 'Ring Light', hint: 'Aro de luz: iluminación pareja y frontal, aro sutil.',
      shape: 'ring', size: 0.5, aspect: 1, softness: 0.6, falloff: 0.5, blend: 'surface' },
    { id: 'ambient', name: 'Ambient Light', hint: 'Luz ambiente en toda la escena, con un degradado suave.',
      shape: 'ambient', size: 1, aspect: 1, softness: 1, falloff: 0.4, blend: 'surface' },
    { id: 'painted', name: 'Luz pintada', hint: 'Sin forma: la luz aparece sólo donde pintas con «Pintar luz».',
      shape: 'painted', size: 1, aspect: 1, softness: 0.5, falloff: 1, blend: 'surface' },
    { id: 'shadow', name: 'Sombra pintada', hint: 'Reduce la luz: pinta sombras orgánicas sobre la foto.',
      shape: 'painted', size: 1, aspect: 1, softness: 0.5, falloff: 1, blend: 'shadow', shadow: true },
    // Luz calculada por el «Esquema de estudio» (editor): su forma depende del sujeto, no se dibuja a mano.
    { id: 'scheme', name: 'Luz de esquema', hint: 'Calculada sobre el volumen del sujeto (Esquema de estudio).', hidden: true,
      shape: 'scheme', size: 1, aspect: 1, softness: 0.5, falloff: 1, blend: 'surface' },
    { id: 'glow_paint', name: 'Pincel de brillo', hint: 'Brillo que se suma donde pintas (halo luminoso a mano).', fx: true,
      shape: 'painted', size: 1, aspect: 1, softness: 0.5, falloff: 1, blend: 'air' },
    // Efectos luminosos (pestaña FX): se colocan con clics y se suman a la luz («Aire y brillo»).
    { id: 'fx_star', name: 'Destello estrella', hint: 'Núcleo brillante con rayos en cruz y en diagonal.', fx: true,
      shape: 'star', size: 0.22, aspect: 1, softness: 0.5, falloff: 1, blend: 'air' },
    { id: 'fx_halo', name: 'Halo', hint: 'Anillo de luz alrededor de un núcleo suave.', fx: true,
      shape: 'halo', size: 0.18, aspect: 1, softness: 0.5, falloff: 1, blend: 'air' },
    { id: 'fx_bokeh', name: 'Bokeh', hint: 'Disco desenfocado con el borde más brillante.', fx: true,
      shape: 'bokeh', size: 0.08, aspect: 1, softness: 0.3, falloff: 1, blend: 'air' },
    { id: 'fx_orb', name: 'Orbe de brillo', hint: 'Bola de luz difusa: lámparas, velas, faros.', fx: true,
      shape: 'orb', size: 0.12, aspect: 1, softness: 0.6, falloff: 1, blend: 'air' },
    { id: 'fx_streak', name: 'Destello anamórfico', hint: 'Línea horizontal de luz de lente anamórfica.', fx: true,
      shape: 'streak', size: 0.5, aspect: 1, softness: 0.5, falloff: 1, blend: 'air' },
    { id: 'fx_sparkle', name: 'Chispa', hint: 'Brillo de cuatro puntas, fino (joyas, ojos, metal).', fx: true,
      shape: 'sparkle', size: 0.06, aspect: 1, softness: 0.4, falloff: 1, blend: 'air' }
  ];
  var LIGHTS_BY_ID = {};
  LIGHTS.forEach(function (l) { LIGHTS_BY_ID[l.id] = l; });

  // Modos de fusión de la luz en Photoshop.
  var BLENDS = {
    surface: { ps: 'colorDodge', name: 'Superficie (Sobreexponer color)', hint: 'La luz cae sobre las superficies: aclara según el brillo de cada zona y deja el negro negro.' },
    air: { ps: 'linearDodge', name: 'Aire y brillo (Sobreexposición lineal)', hint: 'Luz que se suma: resplandor, bruma iluminada, destellos.' },
    screen: { ps: 'screen', name: 'Suave (Trama)', hint: 'Aclarado suave sin quemar.' },
    soft: { ps: 'softLight', name: 'Contraste (Luz suave)', hint: 'Aclara y da volumen, sin cambiar los negros.' },
    tint: { ps: 'color', name: 'Sólo color (Color)', hint: 'Tiñe la zona con el color de la luz sin cambiar el brillo.' },
    shadow: { ps: 'multiply', name: 'Sombra (Multiplicar)', hint: 'Oscurece: sombras y reducción de luz.' }
  };

  // Modificadores: cambian la forma de la luz de verdad (no son decorativos).
  var MODIFIERS = [
    { id: 'none', name: 'Sin modificador' },
    { id: 'softbox', name: 'Softbox', hint: 'Difusión amplia y suave.' },
    { id: 'grid', name: 'Grid', hint: 'Menos dispersión: haz más estrecho y borde más definido.' },
    { id: 'snoot', name: 'Snoot', hint: 'Luz muy concentrada en un punto pequeño.' },
    { id: 'barn_doors', name: 'Barn Doors', hint: 'Viseras: recortan los bordes del haz (ajusta «Apertura de viseras»).' },
    { id: 'diffuser', name: 'Diffuser', hint: 'Suaviza: más grande, más suave y algo menos intensa.' },
    { id: 'reflector', name: 'Reflector', hint: 'Luz de relleno rebotada: suave y de baja intensidad.' },
    { id: 'fresnel', name: 'Fresnel', hint: 'Lente Fresnel: el «Enfoque» pasa de haz concentrado a abierto.' }
  ];

  // ------------------------------------------------------------------ color
  function hsvToRgb(h, s, v) {
    h = ((h % 360) + 360) % 360 / 60;
    var c = v * s, x = c * (1 - Math.abs(h % 2 - 1)), m = v - c, r, g, b;
    if (h < 1) { r = c; g = x; b = 0; } else if (h < 2) { r = x; g = c; b = 0; } else if (h < 3) { r = 0; g = c; b = x; }
    else if (h < 4) { r = 0; g = x; b = c; } else if (h < 5) { r = x; g = 0; b = c; } else { r = c; g = 0; b = x; }
    return [r + m, g + m, b + m];
  }
  function rgbToHsv(r, g, b) {
    var mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn, h = 0;
    if (d) {
      if (mx === r) h = ((g - b) / d) % 6; else if (mx === g) h = (b - r) / d + 2; else h = (r - g) / d + 4;
      h *= 60; if (h < 0) h += 360;
    }
    return [h, mx ? d / mx : 0, mx];
  }
  // Temperatura de color → RGB (aproximación de Tanner Helland, 1000–40000 K).
  function kelvinToRgb(k) {
    var t = clamp(k, 1000, 40000) / 100, r, g, b;
    if (t <= 66) { r = 255; g = 99.4708025861 * Math.log(t) - 161.1195681661; }
    else { r = 329.698727446 * Math.pow(t - 60, -0.1332047592); g = 288.1221695283 * Math.pow(t - 60, -0.0755148492); }
    if (t >= 66) b = 255; else if (t <= 19) b = 0; else b = 138.5177312231 * Math.log(t - 10) - 305.0447927307;
    return [clamp(r, 0, 255) / 255, clamp(g, 0, 255) / 255, clamp(b, 0, 255) / 255];
  }
  // Color final de una luz. mode 'hsi': tono + saturación. mode 'cct': temperatura + matiz verde/magenta.
  function lightColor(c) {
    var rgb;
    if (c.mode === 'rgb') return [clamp(c.r, 0, 1), clamp(c.g, 0, 1), clamp(c.b, 0, 1)];   // color exacto (sombras del esquema)
    if (c.mode === 'cct') {
      rgb = kelvinToRgb(c.kelvin);
      var t = clamp(c.tint || 0, -100, 100) / 100;      // + magenta / − verde
      rgb = [rgb[0] * (1 + 0.12 * t), rgb[1] * (1 - 0.25 * t), rgb[2] * (1 + 0.12 * t)];
      var m = Math.max(rgb[0], rgb[1], rgb[2]);
      rgb = rgb.map(function (v) { return v / m; });
    } else {
      rgb = hsvToRgb(c.hue, clamp(c.sat, 0, 100) / 100, 1);
    }
    return rgb.map(function (v) { return clamp(v, 0, 1); });
  }
  // Color que se envía a Photoshop. En modo «Superficie» (Sobreexponer color) un canal al 100 % divide entre
  // cero y quema la zona entera; se limita la potencia del color (y la intensidad > 100 % la sube).
  function fillColor(L) {
    var rgb = lightColor(L.color);
    if (L.blend !== 'surface') return rgb;
    var k = 0.5 + 0.22 * clamp((L.intensity - 100) / 100, 0, 1);
    return rgb.map(function (v) { return v * k; });
  }
  function rgbToHex(rgb) {
    return '#' + rgb.map(function (v) { var s = Math.round(clamp(v, 0, 1) * 255).toString(16); return s.length < 2 ? '0' + s : s; }).join('');
  }
  function hexToRgb(hex) {
    var m = /^#?([0-9a-f]{6})$/i.exec(String(hex).trim());
    if (!m) return null;
    var n = parseInt(m[1], 16);
    return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255];
  }

  var COLOR_PRESETS = [
    { name: 'Cyberpunk', mode: 'hsi', hue: 312, sat: 90 },
    { name: 'Hollywood', mode: 'cct', kelvin: 3200, tint: 0 },
    { name: 'Teal', mode: 'hsi', hue: 186, sat: 75 },
    { name: 'Orange', mode: 'hsi', hue: 28, sat: 85 },
    { name: 'Red Drama', mode: 'hsi', hue: 356, sat: 92 },
    { name: 'Cold Moon', mode: 'cct', kelvin: 9000, tint: -5 },
    { name: 'Golden Hour', mode: 'cct', kelvin: 2600, tint: 8 },
    { name: 'Neon Purple', mode: 'hsi', hue: 272, sat: 85 },
    { name: 'Neon Blue', mode: 'hsi', hue: 214, sat: 95 },
    { name: 'Daylight', mode: 'cct', kelvin: 5600, tint: 0 }
  ];

  // ------------------------------------------------------------------ parámetros de una luz
  function newLight(typeId, over) {
    var t = LIGHTS_BY_ID[typeId] || LIGHTS[0];
    var L = {
      type: t.id, name: t.name.toUpperCase(),
      // color
      color: t.shadow ? { mode: 'hsi', hue: 230, sat: 45 } : (t.fx ? { mode: 'cct', kelvin: 4200, tint: 0 } : { mode: 'cct', kelvin: 5600, tint: 0 }),
      intensity: t.shadow ? 60 : (t.fx ? 90 : 75),          // 0–200 %
      blend: t.blend,
      // forma y posición (fracciones del documento)
      x: 0.35, y: 0.35, size: t.size, aspect: t.aspect, angle: 0,
      softness: t.softness, falloff: t.falloff, distance: 1,
      focus: t.focus == null ? 0.5 : t.focus,
      modifier: t.grid ? 'grid' : 'none', barn: 0.6,
      rimWidth: t.rimWidth || 0.8, rimAngle: 160,
      protectHi: t.shadow ? 0 : 45,          // 0–100: la luz se desvanece donde la foto ya es clara (no quema)
      protectLo: 0,                          // 0–100: la luz se desvanece donde la foto es oscura (conserva las sombras)
      visible: true
    };
    if (over) Object.keys(over).forEach(function (k) { L[k] = over[k]; });
    return L;
  }

  // Aplica el modificador y la distancia a los parámetros efectivos de la forma.
  function effectiveShape(L) {
    var s = { size: L.size, aspect: L.aspect, softness: L.softness, falloff: L.falloff, gain: 1, focus: L.focus, barn: null };
    switch (L.modifier) {
      case 'softbox': s.softness = Math.min(1, s.softness + 0.25); s.size *= 1.25; s.falloff *= 0.8; break;
      case 'grid': s.size *= 0.78; s.softness *= 0.55; s.falloff *= 1.3; break;
      case 'snoot': s.size *= 0.4; s.softness *= 0.6; s.gain *= 1.15; break;
      case 'barn_doors': s.barn = clamp(L.barn, 0.05, 1); break;
      case 'diffuser': s.softness = Math.min(1, s.softness + 0.35); s.size *= 1.3; s.gain *= 0.85; break;
      case 'reflector': s.softness = Math.min(1, s.softness + 0.3); s.size *= 1.4; s.gain *= 0.5; break;
      case 'fresnel': s.size *= 0.6 + 0.8 * L.focus; s.softness = clamp(0.1 + 0.6 * L.focus, 0, 1); break;
    }
    // Distancia aparente: más lejos → más grande, más suave y menos intensa (ley del cuadrado inverso, suavizada).
    var d = clamp(L.distance, 0.25, 4);
    s.size *= Math.sqrt(d);
    s.softness = clamp(s.softness * (0.8 + 0.2 * d), 0, 1);
    s.gain *= clamp(1 / (d * d), 0.08, 4);
    // Intensidad por encima del 100 %: el núcleo a plena potencia se ensancha.
    s.gain *= Math.max(1, L.intensity / 100);
    return s;
  }

  // Intensidad 0..1 en un punto (u, v) del sistema de la luz: u a lo largo del eje, v perpendicular;
  // ambos normalizados al radio de la luz.
  function profile(shape, u, v, s) {
    var r, soft = clamp(s.softness, 0.02, 1), fo = Math.max(0.1, s.falloff);
    switch (shape) {
      case 'radial':
        r = Math.sqrt(u * u + v * v);
        return 1 - smoothstep(1 - soft * 0.95 - 0.02, 1, r);
      case 'monolight':
        r = Math.sqrt(u * u + v * v);
        return Math.min(1, 0.75 * Math.exp(-Math.pow(r / 0.45, 2) * fo) + 0.4 * Math.exp(-r * r * fo * 1.1)) *
          (1 - smoothstep(1.4 - soft * 0.2, 2.2, r));
      case 'softbox':
        r = Math.sqrt(u * u + v * v);
        return (1 - smoothstep(1 - soft * 0.85, 1 + soft * 0.35, r)) * (1 - 0.25 * Math.pow(Math.min(r, 1), 2 * fo));
      case 'tube': {
        // cápsula: distancia a un segmento de longitud 1 a lo largo de u; el grosor relativo es «aspect»
        var du = Math.max(0, Math.abs(u) - 1), w = Math.max(0.02, s.aspect);
        var d = Math.sqrt(du * du / (w * w) + v * v / (w * w)) * w;
        var core = 1 - smoothstep(w * 0.6, w * (1 + soft * 2.5), d);
        var glow = 0.45 * Math.exp(-Math.pow(d / (w * (2 + 4 * soft)), 2) * fo);
        return Math.min(1, core + glow);
      }
      case 'spot':
        r = Math.sqrt(u * u + v * v);
        return (1 - smoothstep(1 - soft * 0.5 - 0.02, 1 + 0.02, r)) * (1 - 0.35 * Math.pow(Math.min(r, 1), 2 / fo)) +
          0.08 * Math.exp(-r * r * 2);
      case 'fresnel': {
        r = Math.sqrt(u * u + v * v);
        var spot = Math.exp(-Math.pow(r / (0.35 + 0.5 * s.focus), 2) * fo);
        return spot * (1 - smoothstep(1 - soft * 0.6, 1.25, r));
      }
      case 'dish':
        r = Math.sqrt(u * u + v * v);
        return (0.82 + 0.18 * smoothstep(0.0, 0.18, r)) * (1 - smoothstep(1 - soft * 0.6, 1.05, r)) +
          0.15 * Math.exp(-r * r * 1.5) * (1 - smoothstep(1, 1.6, r));
      case 'ring':
        r = Math.sqrt(u * u + v * v);
        return (0.8 + 0.2 * Math.exp(-Math.pow((r - 0.75) / 0.12, 2))) * (1 - smoothstep(1 - soft * 0.7, 1.15, r)) *
          (1 - 0.2 * Math.pow(Math.min(r, 1), 2 * fo));
      // ---- efectos luminosos
      case 'star': {
        r = Math.sqrt(u * u + v * v);
        var w0 = 0.012 + 0.03 * soft, core = Math.exp(-Math.pow(r / 0.07, 2)) + 0.5 * Math.exp(-Math.pow(r / 0.25, 2));
        var main = Math.exp(-Math.pow(v / w0, 2)) * Math.exp(-Math.abs(u) * 3.2 / fo) + Math.exp(-Math.pow(u / w0, 2)) * Math.exp(-Math.abs(v) * 3.2 / fo);
        var d1 = (u + v) * 0.7071, d2 = (u - v) * 0.7071;
        var diag = 0.55 * (Math.exp(-Math.pow(d2 / w0, 2)) * Math.exp(-Math.abs(d1) * 6 / fo) + Math.exp(-Math.pow(d1 / w0, 2)) * Math.exp(-Math.abs(d2) * 6 / fo));
        return Math.min(1, core + main + diag);
      }
      case 'halo':
        r = Math.sqrt(u * u + v * v);
        return Math.min(1, 0.85 * Math.exp(-Math.pow((r - 0.72) / (0.035 + 0.06 * soft), 2)) + 0.6 * Math.exp(-Math.pow(r / 0.22, 2)) +
          0.12 * Math.exp(-Math.pow(r / 0.7, 2)));
      case 'bokeh':
        r = Math.sqrt(u * u + v * v);
        return (0.55 + 0.45 * Math.exp(-Math.pow((r - 0.93) / 0.05, 2))) * (1 - smoothstep(1 - 0.04 - soft * 0.1, 1, r));
      case 'orb':
        r = Math.sqrt(u * u + v * v);
        return Math.min(1, Math.exp(-Math.pow(r / (0.25 + 0.2 * soft), 2)) + 0.35 * Math.exp(-Math.pow(r / 0.8, 2) * fo));
      case 'streak':
        return Math.min(1, Math.exp(-Math.pow(v / (0.015 + 0.02 * soft), 2)) * Math.exp(-Math.pow(Math.abs(u) / 0.75, 1.3) * fo) +
          0.8 * Math.exp(-Math.pow(u / 0.05, 2) - Math.pow(v / 0.05, 2)) + 0.25 * Math.exp(-Math.pow(v / 0.08, 2)) * Math.exp(-Math.pow(u / 0.35, 2)));
      case 'sparkle': {
        r = Math.sqrt(u * u + v * v);
        var w1 = 0.02 + 0.02 * soft;
        return Math.min(1, Math.exp(-Math.pow(r / 0.06, 2)) + Math.exp(-Math.pow(v / w1, 2)) * Math.pow(Math.max(0, 1 - Math.abs(u)), 3) +
          Math.exp(-Math.pow(u / w1, 2)) * Math.pow(Math.max(0, 1 - Math.abs(v)), 3));
      }
      default:
        return 0;
    }
  }

  // Mapa de emisión (Uint8Array, 0–255) de tamaño w×h para una luz en un documento de docW×docH.
  // Las coordenadas de la luz son relativas al documento, así que el mapa se puede calcular a
  // menos resolución y Photoshop lo amplía con suavidad.
  function renderEmission(L, w, h, docW, docH) {
    var out = new Uint8Array(w * h), t = LIGHTS_BY_ID[L.type] || LIGHTS[0];
    var s = effectiveShape(L);
    docW = docW || w; docH = docH || h;
    if (t.shape === 'painted' || t.shape === 'rim' || t.shape === 'scheme') return null;     // se pintan o se calculan en Photoshop
    var ar = docW / docH;                       // las distancias se miden sin deformarse por la proporción
    var cx = L.x, cy = L.y, ang = L.angle * Math.PI / 180, ca = Math.cos(ang), sa = Math.sin(ang);
    var R = Math.max(0.01, s.size) * 0.5 * Math.sqrt(1 + 1 / (ar * ar));   // radio relativo al ancho
    var asp = t.shape === 'tube' ? 1 : Math.max(0.1, s.aspect);
    for (var j = 0; j < h; j++) {
      var py = (j + 0.5) / h, dy = (py - cy) / ar;
      for (var i = 0; i < w; i++) {
        var px = (i + 0.5) / w, dx = px - cx, val;
        if (t.shape === 'ambient') {
          val = 0.65 + 0.35 * (1 - py) * (0.6 + 0.4 * s.falloff);
        } else {
          var u = (dx * ca + dy * sa) / R, v = (-dx * sa + dy * ca) / R;
          if (t.shape !== 'tube') { u = u / asp; }
          val = profile(t.shape, u, v, s);
          if (s.barn) {     // viseras: recortan a lo largo del eje v (y un poco en u)
            var lim = s.barn * 1.05;
            val *= (1 - smoothstep(lim - 0.08, lim + 0.08, Math.abs(v))) * (1 - smoothstep(lim * 1.4 - 0.1, lim * 1.4 + 0.1, Math.abs(u)));
          }
        }
        val *= s.gain;
        out[j * w + i] = val >= 1 ? 255 : (val <= 0 ? 0 : (val * 255 + 0.5) | 0);
      }
    }
    return out;
  }

  // ------------------------------------------------------------------ «tesela» de la luz (objeto inteligente)
  // La luz se coloca en Photoshop como un objeto inteligente: una imagen blanca cuya transparencia es la
  // emisión, sin rotar ni posicionar. Photoshop la mueve, escala y gira con su transformación nativa.
  // Extensión de cada forma en unidades del radio (hasta dónde llega la luz).
  function extent(shape, s) {
    var w = Math.max(0.02, s.aspect), soft = clamp(s.softness, 0.02, 1);
    switch (shape) {
      case 'radial': return { eu: 1.03, ev: 1.03 };
      case 'star': case 'halo': case 'orb': case 'sparkle': return { eu: 1.05, ev: 1.05 };
      case 'bokeh': return { eu: 1.04, ev: 1.04 };
      case 'streak': return { eu: 1.05, ev: 0.22 };
      case 'monolight': return { eu: 2.25, ev: 2.25 };
      case 'softbox': return { eu: 1 + soft * 0.35 + 0.08, ev: 1 + soft * 0.35 + 0.08 };
      case 'spot': return { eu: 1.6, ev: 1.6 };
      case 'fresnel': return { eu: 1.35, ev: 1.35 };
      case 'dish': return { eu: 1.65, ev: 1.65 };
      case 'ring': return { eu: 1.2, ev: 1.2 };
      case 'tube': { var g = w * (2 + 4 * soft) * 2.2; return { eu: 1 + g, ev: g }; }
      default: return { eu: 1, ev: 1 };
    }
  }
  // Radio de la luz en píxeles del documento.
  function radiusPx(L, docW, docH) {
    var s = effectiveShape(L), ar = docW / docH;
    return Math.max(0.01, s.size) * 0.5 * Math.sqrt(1 + 1 / (ar * ar)) * docW;
  }
  // Tamaño (en píxeles del documento) que debe tener la tesela sin rotar.
  function tileSize(L, docW, docH) {
    var t = LIGHTS_BY_ID[L.type] || LIGHTS[0], s = effectiveShape(L);
    if (t.shape === 'ambient') return { tw: docW, th: docH };
    var e = extent(t.shape, s), R = radiusPx(L, docW, docH);
    var asp = t.shape === 'tube' ? 1 : Math.max(0.1, s.aspect);
    return { tw: Math.max(4, 2 * e.eu * R * asp), th: Math.max(4, 2 * e.ev * R) };
  }
  // Píxeles de la tesela (alfa 0–255). maxPx: lado mayor en píxeles de la imagen generada.
  function renderTile(L, maxPx, docW, docH) {
    var t = LIGHTS_BY_ID[L.type] || LIGHTS[0];
    if (t.shape === 'painted' || t.shape === 'rim' || t.shape === 'scheme') return null;
    var sz = tileSize(L, docW, docH);
    var k = (maxPx || 1024) / Math.max(sz.tw, sz.th);
    var w = Math.max(8, Math.round(sz.tw * k)), h = Math.max(8, Math.round(sz.th * k));
    if (t.shape === 'ambient') {
      var amb = E_ambient(L, w, h);
      return { pix: amb, w: w, h: h, tw: sz.tw, th: sz.th };
    }
    var s = effectiveShape(L), out = new Uint8Array(w * h);
    var tube = t.shape === 'tube', asp = tube ? 1 : Math.max(0.1, s.aspect);
    var e = extent(t.shape, s);
    for (var j = 0; j < h; j++) {
      var v = ((j + 0.5) / h * 2 - 1) * e.ev;                 // en unidades de radio
      for (var i = 0; i < w; i++) {
        var u = ((i + 0.5) / w * 2 - 1) * e.eu;               // ya dividido por la proporción
        var val = profile(t.shape, u, v, s);
        if (s.barn) {
          var lim = s.barn * 1.05;
          val *= (1 - smoothstep(lim - 0.08, lim + 0.08, Math.abs(v))) * (1 - smoothstep(lim * 1.4 - 0.1, lim * 1.4 + 0.1, Math.abs(u)));
        }
        // la orilla de la tesela siempre llega a 0: sin bordes cortados
        var edge = Math.min(1, (1 - Math.abs(u) / e.eu) * 12, (1 - Math.abs(v) / e.ev) * 12);
        val *= s.gain * Math.max(0, edge);
        out[j * w + i] = val >= 1 ? 255 : (val <= 0 ? 0 : (val * 255 + 0.5) | 0);
      }
    }
    return { pix: out, w: w, h: h, tw: sz.tw, th: sz.th };
  }
  function E_ambient(L, w, h) {
    var s = effectiveShape(L), out = new Uint8Array(w * h);
    for (var j = 0; j < h; j++) {
      var py = (j + 0.5) / h;
      var val = Math.min(1, (0.65 + 0.35 * (1 - py) * (0.6 + 0.4 * s.falloff)) * s.gain);
      for (var i = 0; i < w; i++) out[j * w + i] = (val * 255 + 0.5) | 0;
    }
    return out;
  }
  // Ajusta posición/tamaño/ángulo/proporción a partir de las 4 esquinas del objeto inteligente
  // (cuando el usuario lo movió o transformó directamente en Photoshop).
  function fromCorners(L, c, docW, docH) {
    var t = LIGHTS_BY_ID[L.type] || LIGHTS[0];
    if (!c || c.length < 8 || t.shape === 'ambient') return L;
    var cx = (c[0] + c[2] + c[4] + c[6]) / 4, cy = (c[1] + c[3] + c[5] + c[7]) / 4;
    var w = Math.hypot(c[2] - c[0], c[3] - c[1]), h = Math.hypot(c[4] - c[2], c[5] - c[3]);
    var ang = Math.atan2(c[3] - c[1], c[2] - c[0]) * 180 / Math.PI;
    var sz = tileSize(L, docW, docH), kw = w / sz.tw, kh = h / sz.th;
    L.x = cx / docW; L.y = cy / docH; L.angle = Math.round(ang * 10) / 10;
    if (Math.abs(kw - 1) > 0.002 || Math.abs(kh - 1) > 0.002) {
      if (t.shape === 'tube') { L.size *= kw; L.aspect *= kh / kw; }
      else { L.size *= kh; L.aspect *= kw / kh; }
    }
    return L;
  }

  // Coloca una luz para que su núcleo llene el rectángulo b = [izq, arriba, der, abajo] (en px del documento).
  function fitToBounds(L, b, docW, docH) {
    var t = LIGHTS_BY_ID[L.type] || LIGHTS[0];
    var w = Math.max(4, b[2] - b[0]), h = Math.max(4, b[3] - b[1]), ar = docW / docH;
    L.x = (b[0] + b[2]) / 2 / docW; L.y = (b[1] + b[3]) / 2 / docH; L.angle = 0;
    var Rwant, k = 0.5 * Math.sqrt(1 + 1 / (ar * ar)) * docW;
    if (t.shape === 'tube') {
      if (h > w) { L.angle = 90; var tmp = w; w = h; h = tmp; }
      Rwant = w / 2; L.aspect = clamp(h / w, 0.02, 0.6);
    } else { Rwant = h / 2; L.aspect = clamp(w / h, 0.1, 4); }
    var eff = effectiveShape(L).size / Math.max(1e-6, L.size);       // modificadores y distancia
    L.size = clamp(Rwant / k / eff, 0.01, 4);
    return L;
  }

  // «Proteger altas luces» → rango de «Fusionar si / capa subyacente» (blanco): la luz es plena por debajo
  // de lo y desaparece por encima de hi (0–255). a = 0 desactiva.
  function protectRange(a) {
    a = clamp(Number(a) || 0, 0, 100);
    if (a <= 0) return null;
    return { lo: Math.round(255 - a * 1.6), hi: Math.round(255 - a * 0.6) };
  }

  function protectRangeLo(b) {
    b = clamp(Number(b) || 0, 0, 100);
    if (b <= 0) return null;
    return { lo: Math.round(b * 0.6), hi: Math.round(b * 1.6) };
  }
  // Tamaño del mapa: Photoshop lo amplía al tamaño del documento.
  function mapSize(docW, docH, maxSide) {
    maxSide = maxSide || 1600;
    var k = Math.min(1, maxSide / Math.max(docW, docH));
    return { w: Math.max(8, Math.round(docW * k)), h: Math.max(8, Math.round(docH * k)) };
  }

  // ------------------------------------------------------------------ PNG en escala de grises (Node: zlib)
  var CRC_TABLE = null;
  function crc32(buf) {
    if (!CRC_TABLE) {
      CRC_TABLE = new Int32Array(256);
      for (var n = 0; n < 256; n++) {
        var c = n;
        for (var k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
        CRC_TABLE[n] = c;
      }
    }
    var crc = -1;
    for (var i = 0; i < buf.length; i++) crc = CRC_TABLE[(crc ^ buf[i]) & 255] ^ (crc >>> 8);
    return (crc ^ -1) >>> 0;
  }
  // asRGB: guarda el mapa como RGB con el bloque sRGB, para que Photoshop no pregunte por el perfil al abrirlo.
  // Foto RGB (RGBA de un canvas) → PNG de 8 bits sin perfil: Photoshop le asigna el del documento al colocarla.
  function encodeRGBPNG(rgba, w, h, zlib) {
    var stride = w * 3 + 1, raw = Buffer.alloc(stride * h);
    for (var j = 0; j < h; j++) {
      var o = j * stride, s = j * w * 4;
      raw[o++] = 0;
      for (var i = 0; i < w; i++, s += 4) { raw[o++] = rgba[s]; raw[o++] = rgba[s + 1]; raw[o++] = rgba[s + 2]; }
    }
    var idat = zlib.deflateSync(raw, { level: 3 });
    function chunk(type, data) {
      var len = Buffer.alloc(4); len.writeUInt32BE(data.length, 0);
      var td = Buffer.concat([Buffer.from(type, 'ascii'), data]);
      var crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(td), 0);
      return Buffer.concat([len, td, crc]);
    }
    var ihdr = Buffer.alloc(13);
    ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4);
    ihdr[8] = 8; ihdr[9] = 2; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
    return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', idat), chunk('IEND', Buffer.alloc(0))]);
  }
  function encodeGrayPNG(pix, w, h, zlib, asRGB) {
    var ch = asRGB ? 3 : 1, stride = w * ch + 1;
    var raw = Buffer.alloc(stride * h);
    for (var j = 0; j < h; j++) {
      raw[j * stride] = 0;
      for (var i = 0; i < w; i++) {
        var v = pix[j * w + i], o = j * stride + 1 + i * ch;
        raw[o] = v;
        if (asRGB) { raw[o + 1] = v; raw[o + 2] = v; }
      }
    }
    var idat = zlib.deflateSync(raw, { level: 6 });
    function chunk(type, data) {
      var len = Buffer.alloc(4); len.writeUInt32BE(data.length, 0);
      var td = Buffer.concat([Buffer.from(type, 'ascii'), data]);
      var crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(td), 0);
      return Buffer.concat([len, td, crc]);
    }
    var ihdr = Buffer.alloc(13);
    ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4);
    ihdr[8] = 8; ihdr[9] = asRGB ? 2 : 0; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
    var parts = [Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr)];
    if (asRGB) parts.push(chunk('sRGB', Buffer.from([0])));
    parts.push(chunk('IDAT', idat), chunk('IEND', Buffer.alloc(0)));
    return Buffer.concat(parts);
  }

  // Tesela: blanco con la emisión en el canal alfa (RGBA, con sRGB).
  function encodeAlphaPNG(pix, w, h, zlib) {
    var stride = w * 4 + 1, raw = Buffer.alloc(stride * h);
    for (var j = 0; j < h; j++) {
      raw[j * stride] = 0;
      for (var i = 0; i < w; i++) {
        var o = j * stride + 1 + i * 4;
        raw[o] = raw[o + 1] = raw[o + 2] = 255; raw[o + 3] = pix[j * w + i];
      }
    }
    var idat = zlib.deflateSync(raw, { level: 6 });
    function chunk(type, data) {
      var len = Buffer.alloc(4); len.writeUInt32BE(data.length, 0);
      var td = Buffer.concat([Buffer.from(type, 'ascii'), data]);
      var crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(td), 0);
      return Buffer.concat([len, td, crc]);
    }
    var ihdr = Buffer.alloc(13);
    ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4);
    ihdr[8] = 8; ihdr[9] = 6; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
    return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('sRGB', Buffer.from([0])),
      chunk('IDAT', idat), chunk('IEND', Buffer.alloc(0))]);
  }

  // ------------------------------------------------------------------ presets cinematográficos
  // Cada preset crea varias luces editables. «subject» indica que usa la detección de sujeto (rim).
  function P(type, over) { return newLight(type, over); }
  var SETUPS = [
    { id: 'hollywood', name: 'Hollywood Lighting', desc: 'Clave cálida a 45°, relleno suave y contorno frío.',
      lights: function () { return [
        P('softbox', { name: 'KEY LIGHT', x: 0.3, y: 0.3, angle: 35, color: { mode: 'cct', kelvin: 3400, tint: 0 }, intensity: 80 }),
        P('softbox', { name: 'FILL', x: 0.78, y: 0.45, modifier: 'reflector', color: { mode: 'cct', kelvin: 4800, tint: 0 }, intensity: 35 }),
        P('rim', { name: 'RIM', rimAngle: 30, color: { mode: 'cct', kelvin: 7500, tint: 0 }, intensity: 70 })]; } },
    { id: 'teal_orange', name: 'Teal & Orange', desc: 'Clave naranja desde un lado, contorno y ambiente verde azulado.',
      lights: function () { return [
        P('softbox', { name: 'KEY ORANGE', x: 0.28, y: 0.35, color: { mode: 'hsi', hue: 28, sat: 80 }, intensity: 80 }),
        P('rim', { name: 'RIM TEAL', rimAngle: 20, color: { mode: 'hsi', hue: 186, sat: 75 }, intensity: 75 }),
        P('ambient', { name: 'AMBIENT TEAL', color: { mode: 'hsi', hue: 190, sat: 60 }, intensity: 18, blend: 'soft' })]; } },
    { id: 'cyberpunk', name: 'Cyberpunk', desc: 'Magenta por un lado, azul por el otro y un tubo cian en el fondo.',
      lights: function () { return [
        P('monolight', { name: 'MAGENTA', x: 0.18, y: 0.4, color: { mode: 'hsi', hue: 312, sat: 90 }, intensity: 85 }),
        P('monolight', { name: 'BLUE', x: 0.85, y: 0.38, color: { mode: 'hsi', hue: 222, sat: 92 }, intensity: 85 }),
        P('led_tube', { name: 'TUBE CYAN', x: 0.5, y: 0.12, angle: 0, color: { mode: 'hsi', hue: 188, sat: 90 }, intensity: 70, blend: 'air' })]; } },
    { id: 'neon_blue', name: 'Neon Blue', desc: 'Tubo LED azul lateral y ambiente azul.',
      lights: function () { return [
        P('led_tube', { name: 'NEON BLUE', x: 0.82, y: 0.45, angle: 90, color: { mode: 'hsi', hue: 214, sat: 95 }, intensity: 90 }),
        P('ambient', { name: 'AMBIENT BLUE', color: { mode: 'hsi', hue: 220, sat: 70 }, intensity: 20, blend: 'soft' })]; } },
    { id: 'neon_red', name: 'Neon Red', desc: 'Tubo LED rojo y contorno rojo.',
      lights: function () { return [
        P('led_tube', { name: 'NEON RED', x: 0.18, y: 0.45, angle: 90, color: { mode: 'hsi', hue: 356, sat: 95 }, intensity: 90 }),
        P('rim', { name: 'RIM RED', rimAngle: 200, color: { mode: 'hsi', hue: 356, sat: 90 }, intensity: 80 })]; } },
    { id: 'golden_hour', name: 'Golden Hour', desc: 'Sol bajo y dorado desde un lado, ambiente cálido.',
      lights: function () { return [
        P('softbox', { name: 'SUN', x: 0.08, y: 0.3, size: 0.9, softness: 0.95, color: { mode: 'cct', kelvin: 2600, tint: 8 }, intensity: 85 }),
        P('ambient', { name: 'WARM AMBIENT', color: { mode: 'cct', kelvin: 3000, tint: 5 }, intensity: 15, blend: 'soft' })]; } },
    { id: 'cold_moon', name: 'Cold Moon', desc: 'Luz fría desde arriba, ambiente azul y sombra pintable.',
      lights: function () { return [
        P('spot', { name: 'MOON', x: 0.5, y: 0.12, size: 0.6, softness: 0.6, color: { mode: 'cct', kelvin: 9500, tint: -5 }, intensity: 70 }),
        P('ambient', { name: 'NIGHT AMBIENT', color: { mode: 'hsi', hue: 222, sat: 55 }, intensity: 20, blend: 'soft' }),
        P('shadow', { name: 'SHADOW', intensity: 55 })]; } },
    { id: 'dramatic', name: 'Dramatic Portrait', desc: 'Fresnel lateral con viseras y una capa de sombra para modelar.',
      lights: function () { return [
        P('fresnel', { name: 'KEY FRESNEL', x: 0.25, y: 0.3, modifier: 'barn_doors', barn: 0.55, color: { mode: 'cct', kelvin: 3800, tint: 0 }, intensity: 90 }),
        P('shadow', { name: 'SHADOW', intensity: 65 })]; } },
    { id: 'beauty', name: 'Beauty Lighting', desc: 'Beauty dish frontal alto, aro de relleno y reflector abajo.',
      lights: function () { return [
        P('beauty_dish', { name: 'BEAUTY DISH', x: 0.5, y: 0.22, color: { mode: 'cct', kelvin: 5200, tint: 0 }, intensity: 70 }),
        P('ring', { name: 'RING FILL', x: 0.5, y: 0.4, size: 0.7, color: { mode: 'cct', kelvin: 5600, tint: 0 }, intensity: 25 }),
        P('softbox', { name: 'REFLECTOR', x: 0.5, y: 0.85, modifier: 'reflector', color: { mode: 'cct', kelvin: 4500, tint: 0 }, intensity: 30 })]; } },
    { id: 'editorial', name: 'Editorial Fashion', desc: 'Dos tiras laterales (strip) y una clave frontal.',
      lights: function () { return [
        P('led_tube', { name: 'STRIP LEFT', x: 0.12, y: 0.5, angle: 90, size: 0.8, aspect: 0.2, softness: 0.8, color: { mode: 'cct', kelvin: 5600, tint: 0 }, intensity: 70 }),
        P('led_tube', { name: 'STRIP RIGHT', x: 0.88, y: 0.5, angle: 90, size: 0.8, aspect: 0.2, softness: 0.8, color: { mode: 'cct', kelvin: 5600, tint: 0 }, intensity: 70 }),
        P('beauty_dish', { name: 'KEY', x: 0.5, y: 0.25, color: { mode: 'cct', kelvin: 5000, tint: 0 }, intensity: 55 })]; } }
  ];

  return {
    LIGHTS: LIGHTS, LIGHTS_BY_ID: LIGHTS_BY_ID, BLENDS: BLENDS, MODIFIERS: MODIFIERS, COLOR_PRESETS: COLOR_PRESETS,
    SETUPS: SETUPS, newLight: newLight, effectiveShape: effectiveShape, renderEmission: renderEmission, mapSize: mapSize,
    lightColor: lightColor, fillColor: fillColor, kelvinToRgb: kelvinToRgb, hsvToRgb: hsvToRgb, rgbToHsv: rgbToHsv, rgbToHex: rgbToHex,
    hexToRgb: hexToRgb, encodeGrayPNG: encodeGrayPNG, encodeRGBPNG: encodeRGBPNG, encodeAlphaPNG: encodeAlphaPNG,
    renderTile: renderTile, protectRange: protectRange, protectRangeLo: protectRangeLo, tileSize: tileSize, fitToBounds: fitToBounds, fromCorners: fromCorners, radiusPx: radiusPx, crc32: crc32, clamp: clamp, clone: clone
  };
});
