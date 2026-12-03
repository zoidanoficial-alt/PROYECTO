// Pruebas del motor de LUMEN STUDIO (sin Photoshop): node tests/engine.test.js
const E = require('../com.fotoneando.lumen/client/js/engine.js');
const zlib = require('zlib');
let fails = 0;
function check(cond, msg) { if (!cond) { fails++; console.log('✗ ' + msg); } }
// 1) cada luminaria con forma produce un mapa con luz donde está y oscuridad lejos
for (const t of E.LIGHTS) {
  const L = E.newLight(t.id, { x: 0.5, y: 0.5 });
  const m = E.renderEmission(L, 300, 200, 3000, 2000);
  if (t.shape === 'painted' || t.shape === 'rim') { check(m === null, t.id + ': no debe tener mapa calculado'); continue; }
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
console.log(fails ? fails + ' prueba(s) fallaron' : 'todas las pruebas del motor pasan');
process.exit(fails ? 1 : 0);
