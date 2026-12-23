/* =====================================================================
 *  FIERRO 51.0 · Motor de "¿Qué aparato es?" (todo dentro del teléfono)
 *  - ver():  TinyCLIP-auto-ViT-45M/32 (Microsoft, MIT) compara la foto con la descripción de cada aparato.
 *  - leer(): PP-OCRv3 (PaddleOCR, Apache 2.0) lee el nombre escrito en la placa.
 *  Corre con ONNX Runtime Web (MIT) en un worker; si el teléfono no deja, en la página. La foto nunca sale de aquí.
 * ===================================================================== */
import * as ort from './ort.wasm.bundle.min.mjs';
const url = f => new URL(f, import.meta.url).href;
ort.env.wasm.numThreads = 1;
ort.env.wasm.wasmPaths = { wasm: url('ort-wasm-simd-threaded.wasm') };
ort.env.logLevel = 'error';

const S = {};
const model = f => S[f] || (S[f] = ort.InferenceSession.create(url(f), { executionProviders: ['wasm'], graphOptimizationLevel: 'all' }).catch(e => { delete S[f]; throw e; }));
let TXT = null;
const textos = () => TXT || (TXT = fetch(url('textos.json')).then(r => r.json()).catch(e => { TXT = null; throw e; }));

function canvas(w, h) { const c = new OffscreenCanvas(w, h), x = c.getContext('2d', { willReadFrequently: true }); x.imageSmoothingQuality = 'high'; return [c, x]; }
function source(img) { const [c, x] = canvas(img.w, img.h); x.putImageData(new ImageData(new Uint8ClampedArray(img.data), img.w, img.h), 0, 0); return c; }
/** Reduce a la mitad varias veces antes del último paso: evita dientes de sierra. */
function shrink(c, sw, sh, k) { while (k < 0.5) { const [d, x] = canvas(Math.max(1, sw >> 1), Math.max(1, sh >> 1)); x.drawImage(c, 0, 0, sw, sh, 0, 0, d.width, d.height); c = d; sw = d.width; sh = d.height; k *= 2; } return [c, sw, sh]; }
function tensor(x, w, h, mean, std, bgr) {
  const d = x.getImageData(0, 0, w, h).data, n = w * h, t = new Float32Array(3 * n);
  for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) t[k * n + i] = (d[i * 4 + (bgr ? 2 - k : k)] / 255 - mean[k]) / std[k];
  return new ort.Tensor('float32', t, [1, 3, h, w]);
}
const CM = [0.48145466, 0.4578275, 0.40821073], CS = [0.26862954, 0.26130258, 0.27577711];

/** → { e: huella de la foto (normalizada), s: [[id, puntaje]] ordenado, no: puntaje de "no es un aparato" } */
export async function ver(img) {
  const [m, T] = await Promise.all([model('aparatos_q8.onnx'), textos()]);
  const src = source(img), { w, h } = img, out = [];
  for (const full of [false, true]) {
    const [, x] = canvas(224, 224), s = full ? Math.max(w, h) : Math.min(w, h), k = 224 / s;
    const [c, cw, ch] = shrink(src, w, h, k), kk = k * w / cw;
    x.fillStyle = 'rgb(127,127,127)'; x.fillRect(0, 0, 224, 224);
    x.drawImage(c, 0, 0, cw, ch, (224 - cw * kk) / 2, (224 - ch * kk) / 2, cw * kk, ch * kk);
    out.push((await m.run({ x: tensor(x, 224, 224, CM, CS) })).e.data);
  }
  const n = T.dim, e = new Float32Array(n); let q = 0;
  for (let i = 0; i < n; i++) { e[i] = out[0][i] + out[1][i]; q += e[i] * e[i]; }
  const dot = v => { let a = 0; for (let i = 0; i < n; i++) a += e[i] * v[i]; return a; };
  const s = T.ids.map((id, i) => [id, dot(T.tx[i]) - T.cal[i]]).sort((a, b) => b[1] - a[1]);
  const no = Math.max(...T.neg.map(dot)), si = Math.max(...T.tx.map(dot));
  q = Math.sqrt(q); for (let i = 0; i < n; i++) e[i] /= q;
  return { e, s, no: no - si };
}

/** → textos leídos, de arriba a abajo: [{ t, p, y, x, h }] */
export async function leer(img) {
  const [det, rec, T] = await Promise.all([model('ocr_det.onnx'), model('ocr_rec.onnx'), textos()]);
  const src = source(img), k = Math.min(1, 960 / Math.max(img.w, img.h)), W = Math.max(32, Math.round(img.w * k / 32) * 32), H = Math.max(32, Math.round(img.h * k / 32) * 32);
  const [, x] = canvas(W, H); x.drawImage(src, 0, 0, W, H);
  const p = Object.values(await det.run({ x: tensor(x, W, H, [0.485, 0.456, 0.406], [0.229, 0.224, 0.225], true) }))[0].data;
  const seen = new Uint8Array(W * H), box = [], fx = img.w / W, fy = img.h / H;
  for (let i0 = 0; i0 < p.length; i0++) {
    if (seen[i0] || p[i0] < 0.3) continue;
    const st = [i0], pts = []; seen[i0] = 1; let sum = 0;
    while (st.length) {
      const i = st.pop(), a = i % W, b = (i / W) | 0; pts.push(i); sum += p[i];
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const u = a + dx, v = b + dy, j = v * W + u; if (u >= 0 && v >= 0 && u < W && v < H && !seen[j] && p[j] >= 0.3) { seen[j] = 1; st.push(j); } }
    }
    if (pts.length < 24 || sum / pts.length < 0.5) continue;
    let mx = 0, my = 0; pts.forEach(i => { mx += (i % W) * fx; my += ((i / W) | 0) * fy; }); mx /= pts.length; my /= pts.length;
    let xx = 0, yy = 0, xy = 0; pts.forEach(i => { const a = (i % W) * fx - mx, b = ((i / W) | 0) * fy - my; xx += a * a; yy += b * b; xy += a * b; });
    let an = 0.5 * Math.atan2(2 * xy, xx - yy);
    const ext = g => { let a0 = 1e9, a1 = -1e9, b0 = 1e9, b1 = -1e9; const c = Math.cos(g), s = Math.sin(g); pts.forEach(i => { const a = (i % W) * fx - mx, b = ((i / W) | 0) * fy - my, u = a * c + b * s, v = b * c - a * s; if (u < a0) a0 = u; if (u > a1) a1 = u; if (v < b0) b0 = v; if (v > b1) b1 = v; }); return [a0, a1 + fx, b0, b1 + fy]; };
    let r = ext(an); if ((r[1] - r[0]) / (r[3] - r[2]) < 1.8 || Math.abs(an) > 1) { an = 0; r = ext(0); }
    let bw = r[1] - r[0], bh = r[3] - r[2]; const d = bw * bh * 1.6 / (2 * (bw + bh));
    box.push({ an, x: mx, y: my, a: r[0] - d, b: r[2] - d, w: bw + 2 * d, h: bh + 2 * d });
  }
  const out = [];
  for (const o of box.filter(o => o.h >= 9).sort((a, b) => b.h * Math.sqrt(b.w) - a.h * Math.sqrt(a.w)).slice(0, 14)) {
    const z = 48 / o.h, rw = Math.max(48, Math.min(720, Math.round(o.w * z))), [, y] = canvas(rw, 48);
    y.scale(rw / o.w, z); y.translate(-o.a, -o.b); y.rotate(-o.an); y.translate(-o.x, -o.y); y.drawImage(src, 0, 0);
    y.setTransform(1, 0, 0, 1, 0, 0);
    const R = Object.values(await rec.run({ x: tensor(y, rw, 48, [0.5, 0.5, 0.5], [0.5, 0.5, 0.5], true) }))[0], N = R.dims[2];
    let t = '', last = 0, pr = 0, n = 0;
    for (let s = 0; s < R.dims[1]; s++) {
      let b = 0, bv = R.data[s * N]; for (const [i] of T.abc) if (R.data[s * N + i] > bv) { bv = R.data[s * N + i]; b = i; }
      if (b && b !== last) { t += T.abcMap ? T.abcMap[b] : (T.abcMap = Object.fromEntries(T.abc))[b]; pr += bv; n++; }
      last = b;
    }
    if (n && pr / n > 0.5) out.push({ t: t.trim(), p: pr / n, x: Math.round(o.x), y: Math.round(o.y), h: Math.round(o.h) });
  }
  return out.sort((a, b) => a.y - b.y || a.x - b.x);
}

/* Como worker: { n, op: 'ver' | 'leer' | 'lista', img } → { n, r } o { n, err } */
if (typeof WorkerGlobalScope !== 'undefined' && self instanceof WorkerGlobalScope) {
  let cola = Promise.resolve();
  self.onmessage = ev => { const { n, op, img } = ev.data; cola = cola.then(async () => {
    try { self.postMessage({ n, r: op === 'ver' ? await ver(img) : op === 'leer' ? await leer(img) : (await Promise.all([model('aparatos_q8.onnx'), textos()]), true) }); }
    catch (e) { self.postMessage({ n, err: String(e && e.message || e) }); }
  }); };
}
