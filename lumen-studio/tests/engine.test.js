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
// 7) máscaras estilo Lightroom: identidad, curvas monótonas, formas y aplicación local
{
  const M = require('../com.fotoneando.lumen/client/js/masks.js');
  const id = M.channelLUTs(M.neutralAdj());
  check(['r', 'g', 'b'].every(k => id[k].length === 256 && id[k].every((v, i) => Math.abs(v - i) <= 1)), 'máscaras: ajustes neutros = identidad');
  for (const a of M.ADJ) for (const v of [a[2], a[3]]) {
    const adj = M.neutralAdj(); adj[a[0]] = v;
    if (['vibrance', 'saturation', 'texture', 'clarity'].includes(a[0])) continue;
    const L = M.channelLUTs(adj);
    check(['r', 'g', 'b'].every(k => L[k].every((x, i) => i === 0 || x >= L[k][i - 1])), 'máscaras: curva monótona ' + a[0] + '=' + v);
  }
  const up = M.neutralAdj(); up.exposure = 1; check(M.channelLUTs(up).r[100] > 130, 'máscaras: +1 EV aclara');
  const warm = M.neutralAdj(); warm.temp = 50; const W = M.channelLUTs(warm); check(W.r[128] > W.b[128], 'máscaras: temperatura cálida');
  const rad = M.renderMask(M.newMask('radial'), 100, 100, {});
  check(rad[45 * 100 + 50] > 0.95 && rad[2 * 100 + 2] < 0.05, 'máscaras: radial dentro/fuera');
  const lin = M.renderMask(M.newMask('linear'), 50, 100, {});
  check(lin[2 * 50 + 25] > 0.9 && lin[80 * 50 + 25] < 0.1, 'máscaras: degradado lineal');
  const inv = M.newMask('radial'); inv.invert = true; check(M.renderMask(inv, 100, 100, {})[45 * 100 + 50] < 0.05, 'máscaras: invertir');
  const br = M.newMask('brush'); br.strokes = [{ mode: 'add', size: 0.1, feather: 50, flow: 100, pts: [0.5, 0.5] }];
  const bm = M.renderMask(br, 100, 100, {}); check(bm[50 * 100 + 50] > 0.9 && bm[0] === 0, 'máscaras: pincel');
  br.strokes.push({ mode: 'erase', size: 0.1, feather: 0, flow: 100, pts: [0.5, 0.5] });
  check(M.renderMask(br, 100, 100, {})[50 * 100 + 50] < 0.1, 'máscaras: borrar con pincel');
  const sub = { a: new Uint8Array(4).fill(0), w: 2, h: 2 }; sub.a[0] = 255; // sujeto arriba a la izquierda
  const sj = M.renderMask(M.newMask('subject'), 2, 2, { subject: sub }), fd = M.renderMask(M.newMask('background'), 2, 2, { subject: sub });
  check(sj[0] > fd[0] && fd[3] > sj[3], 'máscaras: sujeto y fondo complementarios');
  // foto: mitad roja, mitad gris
  const P = new Uint8ClampedArray(20 * 10 * 4); for (let i = 0; i < 200; i++) { const red = (i % 20) < 10; P.set(red ? [200, 20, 30, 255] : [120, 120, 120, 255], i * 4); }
  const cm = M.newMask('color'); Object.assign(cm.geo, { r: 200, g: 20, b: 30 });
  const cmask = M.renderMask(cm, 20, 10, { photo: P }); check(cmask[5 * 20 + 2] > 0.9 && cmask[5 * 20 + 17] < 0.1, 'máscaras: rango de color');
  const lm = M.newMask('luminance'); Object.assign(lm.geo, { lo: 40, hi: 55, smooth: 5 });
  const lmask = M.renderMask(lm, 20, 10, { photo: P }); check(lmask[5 * 20 + 17] > 0.9 && lmask[5 * 20 + 2] < 0.1, 'máscaras: rango de luminancia');
  // aplicar: sólo cambia donde hay máscara
  const adj = M.neutralAdj(); adj.exposure = -1;
  const out = M.apply(P, 20, 10, [{ adj, a: cmask }], 2000, 1, {});
  check(out[(5 * 20 + 2) * 4] < 150 && out[(5 * 20 + 17) * 4] === 120, 'máscaras: el ajuste es local');
  check(M.PRESETS.every(p => Object.keys(p.adj).every(k => M.ADJ.some(a => a[0] === k))), 'máscaras: ajustes rápidos válidos');
}
// 8) máscaras compuestas, curva de puntos, cantidad, pincel automático y densidad, recetas
{
  const M = require('../com.fotoneando.lumen/client/js/masks.js');
  const g = M.newMask('global'); check(M.renderMask(g, 10, 10, {}).every(v => v === 1), 'máscaras: foto completa = 1');
  g.parts.push(M.newPart('radial', 'sub'));
  let a = M.renderMask(g, 100, 100, {}); check(a[45 * 100 + 50] < 0.05 && a[0] > 0.95, 'máscaras: restar componente');
  g.parts[0].op = 'inter'; a = M.renderMask(g, 100, 100, {}); check(a[45 * 100 + 50] > 0.95 && a[0] < 0.05, 'máscaras: intersecar componente');
  const r = M.newMask('radial'); r.geo.cx = 0.2; r.parts.push(Object.assign(M.newPart('radial', 'add'), { geo: { cx: 0.8, cy: 0.45, rx: 0.1, ry: 0.1, feather: 50 } }));
  a = M.renderMask(r, 100, 100, {}); check(a[45 * 100 + 20] > 0.9 && a[45 * 100 + 80] > 0.9 && a[45 * 100 + 50] < 0.2, 'máscaras: añadir componente');
  const id = M.curveLUT([[0, 0], [255, 255]]); check(id.every((v, i) => Math.abs(v - i) < 0.01), 'curva: identidad');
  const sc = M.curveLUT([[0, 0], [64, 40], [192, 220], [255, 255]]); check(sc.every((v, i) => !i || v >= sc[i - 1]) && sc[64] === 40 && sc[192] === 220, 'curva: pasa por los puntos y es monótona');
  const cm = M.newMask('global'); cm.curve.rgb = [[0, 0], [128, 170], [255, 255]];
  check(!M.maskNeutral(cm) && M.channelLUTs(M.effAdj(cm), cm.curve, 100).r[128] === 170, 'curva: entra en la capa de Curvas');
  check(M.channelLUTs(M.effAdj(cm), cm.curve, 50).r[128] === 149, 'curva: Cantidad la mezcla');
  const am = M.newMask('global'); am.adj.exposure = 1; am.amount = 50; check(M.effAdj(am).exposure === 0.5, 'cantidad: escala los ajustes');
  am.amount = 0; check(M.maskNeutral(am), 'cantidad 0 = sin efecto');
  const P = new Uint8ClampedArray(40 * 20 * 4); for (let i = 0; i < 800; i++) P.set((i % 40) < 20 ? [220, 180, 150, 255] : [30, 40, 60, 255], i * 4);
  const b = M.newMask('brush'); b.strokes = [{ mode: 'add', size: 0.4, feather: 0, flow: 100, density: 100, auto: true, pts: [0.4, 0.5] }];
  a = M.renderMask(b, 40, 20, { photo: P }); check(a[10 * 40 + 12] > 0.9 && a[10 * 40 + 25] < 0.05, 'pincel: máscara automática respeta el borde');
  b.strokes[0].auto = false; b.strokes[0].density = 50; a = M.renderMask(b, 40, 20, { photo: P }); check(Math.abs(a[10 * 40 + 16] - 0.5) < 0.01, 'pincel: densidad');
  const old = { type: 'radial', name: 'X', visible: true, invert: false, strokes: [], adj: { exposure: 1 }, geo: { cx: .5, cy: .5, rx: .2, ry: .2, feather: 50 } };
  M.normalize(old); check(old.parts.length === 0 && old.amount === 100 && old.curve.rgb.length === 2 && old.adj.contrast === 0, 'máscaras antiguas se completan');
  for (const R of M.RECIPES) { const ms = M.fromRecipe(R); check(ms.length === R.masks.length && ms.every(m => !M.maskNeutral(m)), 'receta ' + R.name); }
}
// 9) revelado a resolución completa: por franjas = foto entera; PNG RGB válido
{
  const M = require('../com.fotoneando.lumen/client/js/masks.js');
  const W = 240, H = 160, src = new Uint8ClampedArray(W * H * 4);
  for (let i = 0; i < W * H; i++) { const x = i % W, y = (i / W) | 0; src.set([(x * 7 + y * 3) & 255, (x * x + y) & 255, (y * 5) & 255, 255], i * 4); }
  const m = M.newMask('radial'); m.adj.exposure = 0.6; m.adj.clarity = 50; m.adj.texture = -30; m.curve.rgb = [[0, 12], [128, 150], [255, 255]];
  const a = M.renderMask(m, W, H, {}), L = { adj: M.effAdj(m), curve: m.curve, amount: 100, a: a, mw: W, mh: H };
  const whole = M.apply(src, W, H, [L], W, 1, {}), out = new Uint8ClampedArray(W * H * 4);
  for (let y = 0; y < H; y += 29) M.applyRegion(src, W, H, y, Math.min(H, y + 29), [L], W, out);
  check(out.every((v, i) => v === whole[i]), 'revelado: por franjas igual que la foto entera');
  const png = E.encodeRGBPNG(out, W, H, zlib);
  check(png.slice(1, 4).toString() === 'PNG' && png.readUInt32BE(16) === W && png.readUInt32BE(20) === H && png[25] === 2, 'revelado: PNG RGB');
  const raw = zlib.inflateSync(png.slice(41, 41 + png.readUInt32BE(33)));
  check(raw.length === (W * 3 + 1) * H && raw[1 + 3 * 10] === out[40] && raw[(W * 3 + 1) * 5 + 1 + 3 * 7 + 2] === out[(5 * W + 7) * 4 + 2], 'revelado: píxeles del PNG');
}
// 10) atajos de revelado: tono automático, balance de blancos, girar/recortar máscaras, nitidez y ruido
{
  const M = require('../com.fotoneando.lumen/client/js/masks.js');
  const n = 64 * 64, dark = new Uint8ClampedArray(n * 4), bright = new Uint8ClampedArray(n * 4);
  for (let i = 0; i < n; i++) { const v = (i % 64) * 1.2; dark.set([v, v, v, 255], i * 4); bright.set([180 + v, 180 + v, 180 + v, 255], i * 4); }
  check(M.autoTone(dark, n).exposure > 0.3 && M.autoTone(bright, n).exposure < 0, 'tono automático: sube lo oscuro y baja lo claro');
  const adj = M.neutralAdj(), wb = M.whiteBalance(adj, 150, 128, 100);
  const L = M.channelLUTs(Object.assign(M.neutralAdj(), { temp: wb.temp, tint: wb.tint }));
  check(wb.temp < 0 && Math.max(L.r[150], L.g[128], L.b[100]) - Math.min(L.r[150], L.g[128], L.b[100]) < 10, 'balance de blancos: neutraliza un gris cálido');
  const r = M.newMask('radial'); r.geo.cx = 0.2; r.geo.cy = 0.3;
  const cw = M.remapMask(M.clone(r), { rot: 'cw' }, 300, 200);
  check(Math.abs(cw.geo.cx - 0.7) < 1e-9 && Math.abs(cw.geo.cy - 0.2) < 1e-9, 'girar: el centro de la máscara se reubica');
  const back = M.remapMask(M.remapMask(M.clone(r), { rot: 'cw' }, 300, 200), { rot: 'ccw' }, 200, 300);
  check(Math.abs(back.geo.cx - 0.2) < 1e-9 && Math.abs(back.geo.cy - 0.3) < 1e-9, 'girar a la derecha y a la izquierda = igual');
  const cr = M.remapMask(M.clone(r), { crop: { x: 0.1, y: 0.1, w: 0.5, h: 0.5 } }, 300, 200);
  check(Math.abs(cr.geo.cx - 0.2) < 1e-9 && Math.abs(cr.geo.cy - 0.4) < 1e-9, 'recortar: la máscara sigue sobre lo mismo');
  const W = 80, H = 60, src = new Uint8ClampedArray(W * H * 4);
  for (let i = 0; i < W * H; i++) { const v = ((i % W) < 40 ? 60 : 190) + ((i * 7919) % 23) - 11; src.set([v, v, v, 255], i * 4); }
  const g = M.newMask('global'), a1 = new Float32Array(W * H).fill(1);
  const run = (k, v) => { g.adj = M.neutralAdj(); g.adj[k] = v; return M.apply(src, W, H, [{ adj: M.effAdj(g), curve: g.curve, amount: 100, a: a1, mw: W, mh: H }], 2000, 1, {}); };
  const sd = (o) => { let s = 0, s2 = 0, c = 0; for (let y = 20; y < 40; y++) for (let x = 5; x < 30; x++) { const v = o[(y * W + x) * 4]; s += v; s2 += v * v; c++; } return Math.sqrt(s2 / c - (s / c) * (s / c)); };
  check(sd(run('noise', 100)) < sd(src) * 0.6, 'reducción de ruido: suaviza el grano');
  const sh = run('sharpness', 100); check(sh[(30 * W + 39) * 4] < src[(30 * W + 39) * 4] - 3 || sh[(30 * W + 40) * 4] > src[(30 * W + 40) * 4] + 3, 'nitidez: realza el borde');
}
// 11) segmentación de LUMEN: cielo, piel, ropa, profundidad; refinar bordes; fusión de la máscara; proteger sombras
{
  const M = require('../com.fotoneando.lumen/client/js/masks.js');
  const W = 160, H = 120, n = W * H, photo = new Uint8ClampedArray(n * 4), subj = new Float32Array(n);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x; let c;
    if (y < 50) c = [90 + y, 140 + y, 230, 255];                                   // cielo azul con degradado
    else c = [60 + ((x * 13 + y * 7) % 40), 90 + ((x * 29 + y * 3) % 50), 40, 255];  // hierba con textura
    const inS = Math.abs(x - 80) < 18 && y > 30;
    if (inS) { subj[i] = 1; c = y < 60 && Math.abs(x - 80) < 10 ? [200, 150, 120, 255] : [30, 40, 160, 255]; }   // cara + ropa azul
    photo.set(c, i * 4);
  }
  const ctx = { photo, subject: { a: subj, w: W, h: H }, seg: {} };
  const at = (a, x, y) => a[y * W + x];
  const sky = M.renderMask(M.newMask('sky'), W, H, ctx);
  check(at(sky, 20, 10) > 0.9 && at(sky, 20, 100) < 0.1, 'cielo: arriba sí, hierba no');
  const skin = M.renderMask(M.newMask('skin'), W, H, ctx), clo = M.renderMask(M.newMask('clothes'), W, H, ctx);
  check(at(skin, 80, 45) > 0.6 && at(skin, 80, 100) < 0.1 && at(skin, 20, 100) < 0.05, 'piel: la cara sí, la ropa y el fondo no');
  check(at(clo, 80, 100) > 0.6 && at(clo, 80, 45) < 0.4, 'ropa: el sujeto menos la piel');
  const dm = M.newMask('depth'); dm.geo.near = 0; dm.geo.far = 30;
  const dep = M.renderMask(dm, W, H, ctx); check(at(dep, 80, 100) > 0.6 && at(dep, 20, 10) < 0.1, 'profundidad: el sujeto cerca, el cielo lejos');
  const ctx2 = { photo: new Uint8ClampedArray(n * 4).fill(120), seg: {} };
  M.renderMask(M.newMask('sky'), W, H, ctx2); check(ctx2.seg.info.sky === 'none', 'cielo: avisa si no hay');
  const step = new Float32Array(n), gray = new Float32Array(n), soft = new Float32Array(n);
  for (let i = 0; i < n; i++) { const x = i % W; gray[i] = x < 83 ? 0.2 : 0.8; soft[i] = x < 80 ? 0 : 1; }
  const g = M.guided(gray, soft, W, H, 4, 0.0016); check(at(g, 83, 60) - at(g, 82, 60) > 0.25 && at(g, 84, 60) > 0.95, 'refinar bordes: el salto de la máscara se pega al borde de la foto');
  // fusión: final = original + M·(editado − original)
  const src = new Uint8ClampedArray([100, 100, 100, 255, 100, 100, 100, 255]), gm = M.newMask('global'); gm.adj.exposure = 1;
  const full = M.apply(src, 2, 1, [{ adj: M.effAdj(gm), curve: gm.curve, amount: 100, a: new Float32Array([1, 1]) }], 100, 1, {});
  const half = M.apply(src, 2, 1, [{ adj: M.effAdj(gm), curve: gm.curve, amount: 100, a: new Float32Array([0.5, 0]) }], 100, 1, {});
  check(Math.abs(half[0] - (100 + 0.5 * (full[0] - 100))) <= 1 && half[4] === 100, 'máscara al 50 % = medio ajuste; 0 % = nada');
  const base = M.apply(src, 2, 1, [{ adj: M.effAdj(gm), curve: gm.curve, amount: 100, a: new Float32Array([1, 1]) }], 100, 1, {});
  const two = M.apply(src, 2, 1, [{ adj: M.effAdj(gm), curve: gm.curve, amount: 100, a: new Float32Array([1, 1]) }, { adj: M.effAdj(gm), curve: gm.curve, amount: 100, a: new Float32Array([1, 1]) }], 100, 1, {});
  const stacked = M.apply(src, 2, 1, [{ adj: M.effAdj(gm), curve: gm.curve, amount: 100, a: new Float32Array([1, 1]) }], 100, 1, {}, base);
  check(two.every((v, i) => v === stacked[i]), 'caché de capas: aplicar sobre la anterior = pila entera');
  const pl = E.protectRangeLo(50); check(pl.lo === 30 && pl.hi === 80 && E.protectRangeLo(0) === null, 'proteger sombras: rango de Fusionar si');
}
{
  // 12. Pincel fluido: pintar a tramos = pintar de una vez; recalcular un rectángulo = recalcular la foto entera
  const M = require('../com.fotoneando.lumen/client/js/masks.js');
  const W = 120, H = 90, n = W * H, photo = new Uint8ClampedArray(n * 4);
  for (let i = 0; i < n; i++) photo.set([(i * 7) % 256, (i * 13) % 256, (i % W) * 2, 255], i * 4);
  const bm = M.newMask('brush'), pts = [];
  for (let k = 0; k < 30; k++) pts.push(0.1 + k * 0.025, 0.4 + Math.sin(k / 3) * 0.2);
  bm.strokes = [{ mode: 'add', size: 0.05, feather: 60, flow: 80, density: 100, auto: false, pts: pts.slice() }];
  const once = M.renderMask(bm, W, H, { photo });
  const inc = new Float32Array(n), st = { k: 0, px: null, py: null }, s1 = { mode: 'add', size: 0.05, feather: 60, flow: 80, density: 100, auto: false, pts: [] };
  let ok = true;
  for (let k = 0; k < pts.length; k += 2) { s1.pts.push(pts[k], pts[k + 1]); const r = M.strokeRun(inc, s1, W, H, photo, st); if (r && (r[0] < 0 || r[2] > W)) ok = false; }
  check(ok && once.every((v, i) => Math.abs(v - inc[i]) < 1e-6), 'pincel a tramos = pincel de una vez');
  const gm = M.newMask('global'); gm.adj.exposure = 0.7; gm.adj.texture = 30; gm.adj.saturation = 20;
  const L = [{ adj: M.effAdj(gm), curve: gm.curve, amount: 100, a: once }], cache = {};
  const fullA = M.apply(photo, W, H, L, 1000, 0.12, cache);
  const before = M.apply(photo, W, H, [{ adj: L[0].adj, curve: gm.curve, amount: 100, a: new Float32Array(n) }], 1000, 0.12, cache);
  M.apply(photo, W, H, L, 1000, 0.12, cache, null, [10, 5, 110, 85], before);
  let same = true; for (let i = 0; i < n * 4; i++) { const x = (i >> 2) % W, y = Math.floor((i >> 2) / W); if (x >= 10 && x < 110 && y >= 5 && y < 85 && before[i] !== fullA[i]) { same = false; break; } }
  check(same, 'recalcular sólo un rectángulo = recalcular la foto entera (dentro del rectángulo)');
}
{
  // 13. Todas las llamadas de LUMEN a Photoshop trabajan en píxeles (reglas en cm en Photoshop en español)
  const jsx = require('fs').readFileSync(__dirname + '/../com.fotoneando.lumen/host/lumen.jsx', 'utf8');
  const fns = [...new Set([...jsx.matchAll(/^function (lumen_\w+)/gm)].map(m => m[1]))].sort();
  const list = JSON.parse(jsx.match(/var LUMEN_ENTRY = (\[[^\]]*\]);/)[1]).sort();
  check(JSON.stringify(fns) === JSON.stringify(list), 'cada función lumen_ trabaja en píxeles (lista LUMEN_ENTRY completa: ' + fns.filter(f => !list.includes(f)).join(',') + ')');
}
console.log(fails ? fails + ' prueba(s) fallaron' : 'todas las pruebas del motor pasan');
process.exit(fails ? 1 : 0);
