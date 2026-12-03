// Pruebas del motor de LUMEN STUDIO (sin Photoshop): node tests/engine.test.js
const E = require('../com.fotoneando.lumen/client/js/engine.js');
const zlib = require('zlib');
let fails = 0;
function check(cond, msg) { if (!cond) { fails++; console.log('✗ ' + msg); } }
// 1) cada luminaria con forma produce un mapa con luz donde está y oscuridad lejos
for (const t of E.LIGHTS) {
  const L = E.newLight(t.id, { x: 0.5, y: 0.5 });
  const m = E.renderEmission(L, 300, 200, 3000, 2000);
  if (t.shape === 'painted' || t.shape === 'rim' || t.shape === 'scheme') { check(m === null, t.id + ': no debe tener mapa calculado'); continue; }
  check(m && m.length === 300 * 200, t.id + ': tamaño del mapa');
  const center = m[100 * 300 + 150], corner = m[0];
  check(center > 60, t.id + ': luz en el centro (' + center + ')');
  if (t.shape !== 'ambient') check(corner < center, t.id + ': cae hacia el borde');
}
// 2) los modificadores cambian de verdad la forma
const base = Array.from(E.renderEmission(E.newLight('monolight', { x: .5, y: .5 }), 120, 80, 1200, 800));
for (const mod of E.MODIFIERS.filter(m => m.id !== 'none')) {
  const m = Array.from(E.renderEmission(E.newLight('monolight', { x: .5, y: .5, modifier: mod.id }), 120, 80, 1200, 800));
  check(m.some((v, i) => v !== base[i]), 'modificador ' + mod.id + ' no cambia nada');
}
// 3) mover la luz mueve el mapa; la distancia la agranda y la atenúa
const near = E.renderEmission(E.newLight('spot', { x: .2, y: .5 }), 100, 100, 1000, 1000);
check(near[50 * 100 + 20] > near[50 * 100 + 80], 'la luz está donde se colocó');
const far = E.renderEmission(E.newLight('spot', { x: .5, y: .5, distance: 3 }), 100, 100, 1000, 1000);
const close = E.renderEmission(E.newLight('spot', { x: .5, y: .5, distance: 1 }), 100, 100, 1000, 1000);
check(far[50 * 100 + 50] < close[50 * 100 + 50], 'más lejos = menos intensa');
// 4) color: Kelvin cálido/frío, HSI, hex
const warm = E.lightColor({ mode: 'cct', kelvin: 2700, tint: 0 }), cold = E.lightColor({ mode: 'cct', kelvin: 9000, tint: 0 });
check(warm[0] > warm[2] && cold[2] > cold[0], 'temperatura de color');
check(E.rgbToHex(E.lightColor({ mode: 'hsi', hue: 0, sat: 100 })) === '#ff0000', 'HSI rojo');
check(JSON.stringify(E.hexToRgb('#ff8000').map(v => Math.round(v * 255))) === '[255,128,0]', 'hex');
const s = E.fillColor(E.newLight('softbox', { color: { mode: 'hsi', hue: 300, sat: 100 } }));
check(Math.max.apply(null, s) < 0.8, 'el color en modo Superficie no llega al 100 % (no quema)');
// 5) PNG válido
const png = E.encodeGrayPNG(new Uint8Array([0, 128, 255, 64]), 2, 2, zlib);
check(png.slice(1, 4).toString() === 'PNG', 'firma PNG');
const idat = png.indexOf('IDAT'), len = png.readUInt32BE(idat - 4);
const raw = zlib.inflateSync(png.slice(idat + 4, idat + 4 + len));
check(raw.length === 6 && raw[1] === 0 && raw[2] === 128 && raw[4] === 255, 'datos del PNG');
// 6) presets: todas las luces existen en el catálogo
for (const st of E.SETUPS) for (const L of st.lights()) check(E.LIGHTS_BY_ID[L.type], st.id + ': tipo ' + L.type);
// 7) teselas (objeto inteligente): borde transparente, centro con luz, y lectura de esquinas
for (const id of ['monolight', 'softbox', 'led_tube', 'spot', 'fresnel', 'beauty_dish', 'ring']) {
  const t = E.renderTile(E.newLight(id, { x: .5, y: .5 }), 256, 3000, 2000);
  check(t.pix[0] === 0 && t.pix[t.pix.length - 1] === 0, id + ': la tesela termina transparente');
  check(t.pix[(t.h >> 1) * t.w + (t.w >> 1)] > 120, id + ': centro iluminado');
}
const Lc = E.newLight('softbox', { x: .3, y: .6, angle: 0 }), sz = E.tileSize(Lc, 3000, 2000), a = 40 * Math.PI / 180, co = [];
for (const [px, py] of [[-sz.tw, -sz.th], [sz.tw, -sz.th], [sz.tw, sz.th], [-sz.tw, sz.th]]) co.push(1500 + px * Math.cos(a) - py * Math.sin(a), 800 + px * Math.sin(a) + py * Math.cos(a));
const s0 = Lc.size; E.fromCorners(Lc, co, 3000, 2000);
check(Math.abs(Lc.x - .5) < 1e-6 && Math.abs(Lc.y - .4) < 1e-6 && Math.abs(Lc.angle - 40) < .1 && Math.abs(Lc.size / s0 - 2) < 1e-6, 'esquinas → posición, ángulo y tamaño');
// 8) efectos luminosos: tesela con borde transparente, núcleo con luz, modo «aire» y color cálido
for (const t of E.LIGHTS.filter(l => l.fx && l.shape !== 'painted')) {
  const L = E.newLight(t.id, { x: .5, y: .5 }), tl = E.renderTile(L, 256, 3000, 2000);
  check(tl.pix[0] === 0 && tl.pix[tl.pix.length - 1] === 0, t.id + ': el efecto termina transparente');
  check(Math.max.apply(null, Array.from(tl.pix)) > 200, t.id + ': el efecto tiene brillo');
  check(L.blend === 'air' && L.color.kelvin === 4200, t.id + ': aire y brillo, 4200 K');
}
// 9) proteger altas luces: 0 = sin rango; más protección = la luz se retira antes
check(E.protectRange(0) === null, 'protección 0 = desactivada');
const r45 = E.protectRange(45), r90 = E.protectRange(90);
check(r45.lo < r45.hi && r90.hi < r45.hi && r90.lo < r45.lo && r90.lo >= 0, 'rango de Fusionar si coherente');
check(E.newLight('radial').protectHi === 45 && E.newLight('shadow').protectHi === 0, 'protección por defecto (no en sombras)');
const ap = E.encodeAlphaPNG(new Uint8Array([0, 255]), 2, 1, zlib);
check(ap[25] === 6, 'PNG con transparencia (RGBA)');
// ---- Esquema de estudio: volumen a partir de la silueta y luz según el ángulo
{
  const SC = require('../com.fotoneando.lumen/client/js/scheme.js');
  const w = 120, h = 160, mask = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (((x - 60) / 40) ** 2 + ((y - 70) / 55) ** 2 < 1) mask[y * w + x] = 255;
  const N = SC.buildNormals(mask, w, h);
  check(N && N.box.cx > 0.45 && N.box.cx < 0.55, 'esquema: caja del sujeto centrada');
  check(N.nx[70 * w + 25] < -0.3 && N.nx[70 * w + 95] > 0.3, 'esquema: normales hacia afuera en los costados');
  const left = SC.renderLight({ mod: 'softbox', az: -90, el: 0, dist: 1 }, N), right = SC.renderLight({ mod: 'softbox', az: 90, el: 0, dist: 1 }, N);
  check(left[70 * w + 30] > left[70 * w + 90] * 2, 'esquema: luz a −90° ilumina el lado izquierdo');
  check(right[70 * w + 90] > right[70 * w + 30] * 2, 'esquema: luz a +90° ilumina el lado derecho');
  const back = SC.renderLight({ mod: 'strip', az: 180, el: 20, dist: 1 }, N);
  check(back[70 * w + 22] > back[70 * w + 60] * 3, 'esquema: contraluz sólo en el borde');
  const sh = SC.renderShadow([{ sch: { mod: 'softbox', az: -90, el: 0, dist: 1 }, intensity: 90 }], N);
  check(sh[70 * w + 90] > sh[70 * w + 30], 'esquema: sombra del lado contrario a la luz');
  check(SC.SETUPS.every(s => s.lights.every(l => SC.MODS[l[1]])), 'esquema: modificadores válidos en todos los esquemas');
  check(E.renderEmission(E.newLight('scheme', {}), 50, 50, 500, 500) === null, 'esquema: sin mapa geométrico propio');
}
console.log(fails ? fails + ' prueba(s) fallaron' : 'todas las pruebas del motor pasan');
process.exit(fails ? 1 : 0);
