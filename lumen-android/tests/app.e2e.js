// Prueba de LUMEN para Android en Chromium emulando un teléfono (Pixel 7, táctil).
// Uso: node lumen-android/tools/build_web.js && node lumen-android/tests/app.e2e.js [foto.jpg] [carpeta para capturas]
// Sin foto, se genera una de 3000×2000 (cielo, pared y una figura) para la prueba.
'use strict';
const { chromium, devices } = require('playwright');
const path = require('path'), fs = require('fs');
const WWW = path.join(__dirname, '..', 'build', 'www'), SHOTS = process.argv[3];
let PHOTO = process.argv[2] ? path.resolve(process.argv[2]) : null;
let fails = 0;
function check(ok, msg) { console.log((ok ? 'ok   ' : 'FALLA') + ' ' + msg); if (!ok) fails++; }

(async () => {
  const b = await chromium.launch({ args: ['--allow-file-access-from-files'] });
  if (!PHOTO) {
    const g = await b.newPage();
    const b64 = await g.evaluate(() => {
      const c = document.createElement('canvas'); c.width = 3000; c.height = 2000; const x = c.getContext('2d');
      let gr = x.createLinearGradient(0, 0, 0, 900); gr.addColorStop(0, '#3d6fb0'); gr.addColorStop(1, '#a9c7e8'); x.fillStyle = gr; x.fillRect(0, 0, 3000, 900);
      x.fillStyle = '#7a3b2e'; x.fillRect(0, 900, 3000, 1100);
      for (let i = 0; i < 4000; i++) { x.fillStyle = 'rgba(' + (90 + Math.random() * 80 | 0) + ',50,40,0.5)'; x.fillRect(Math.random() * 3000, 900 + Math.random() * 1100, 30, 12); }
      x.fillStyle = '#c0392b'; x.beginPath(); x.ellipse(1900, 1450, 260, 520, 0, 0, 7); x.fill();
      x.fillStyle = '#6b4226'; x.beginPath(); x.arc(1900, 820, 170, 0, 7); x.fill();
      return c.toDataURL('image/jpeg', 0.9).split(',')[1];
    });
    await g.close();
    PHOTO = path.join(require('os').tmpdir(), 'lumen_prueba.jpg'); fs.writeFileSync(PHOTO, Buffer.from(b64, 'base64'));
  }
  const ctx = await b.newContext({ ...devices['Pixel 7'] }), p = await ctx.newPage();
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('file://' + WWW + '/index.html');
  const shot = async n => { if (SHOTS) await p.screenshot({ path: path.join(SHOTS, 'android_' + n + '.png') }); };
  check(await p.isVisible('#astart'), 'pantalla de inicio con «Elegir foto»');
  await shot('1_inicio');
  await p.setInputFiles('#afile', PHOTO);
  await p.waitForFunction(() => window.LumenEditor.ED.img && !document.getElementById('status').classList.contains('busy'), null, { timeout: 60000 });
  const doc = await p.evaluate(() => window.LumenEditor.ED.doc);
  check(doc.w > 0 && !(await p.isVisible('#astart')), 'foto abierta: ' + doc.w + '×' + doc.h);
  await p.waitForTimeout(500); await shot('2_luces');

  // sin detección de sujeto no se ofrece nada que la necesite (ni el esquema de estudio)
  const tabs = await p.$$eval('.etabs button', bs => bs.map(x => x.textContent));
  check(!tabs.includes('Esquema de estudio'), 'pestañas: ' + tabs.join(', '));
  check(!(await p.isVisible('text=Nitidez')), 'sin «Nitidez» (sólo existe en Photoshop)');
  await p.click('.etabs button:has-text("Máscaras")'); await p.waitForTimeout(300);
  const offer = await p.$$eval('#eside .mtile, #eside .mrow, #eside .mpeople button, #eside .chips button', bs => bs.map(x => x.textContent.trim()));
  check(!offer.some(t => /Sujeto|Fondo|Rostro|Piel|Ropa|profundidad|Retrato|Atardecer/.test(t)), 'máscaras ofrecidas: ' + offer.join(', '));
  await shot('3_mascaras');

  // máscara de foto completa con exposición +1
  await p.click('#eside .mrow:has-text("Foto completa")'); await p.waitForTimeout(300);
  await p.evaluate(() => { const ED = window.LumenEditor.ED; ED.masks[0].m.adj.exposure = 1; window.LumenEditor.draw(); });
  // máscara de pincel: un trazo con el dedo
  await p.click('#eside .mrow:has-text("Pincel")'); await p.waitForTimeout(300);
  const V = await p.evaluate(() => { const v = window.LumenEditor.view(), r = document.getElementById('ecanvas').getBoundingClientRect(); return { ox: v.ox + r.left, oy: v.oy + r.top, vw: v.vw, vh: v.vh }; });
  const cdp = await ctx.newCDPSession(p);
  const touch = (type, list) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: list.map((q, i) => ({ x: q[0], y: q[1], id: i })) });
  await touch('touchStart', [[V.ox + V.vw * 0.3, V.oy + V.vh * 0.5]]);
  for (let i = 1; i <= 10; i++) await touch('touchMove', [[V.ox + V.vw * (0.3 + i * 0.03), V.oy + V.vh * 0.5]]);
  await touch('touchEnd', []);
  await p.waitForTimeout(300);
  const strokes = await p.evaluate(() => window.LumenEditor.ED.masks[0].m.strokes.map(s => s.pts.length / 2));
  check(strokes.length === 1 && strokes[0] >= 5, 'trazo de pincel con el dedo: ' + JSON.stringify(strokes) + ' puntos');
  await p.evaluate(() => { const ED = window.LumenEditor.ED; ED.masks[0].m.adj.temp = 40; window.LumenEditor.draw(); });

  // pellizcar: zoom; el trazo empezado por el primer dedo se deshace
  const nM = await p.evaluate(() => window.LumenEditor.ED.masks[0].m.strokes.length);
  const cx = V.ox + V.vw / 2, cy = V.oy + V.vh / 2;
  await touch('touchStart', [[cx - 40, cy]]);
  await touch('touchStart', [[cx - 40, cy], [cx + 40, cy]]);
  for (let i = 1; i <= 8; i++) await touch('touchMove', [[cx - 40 - i * 15, cy], [cx + 40 + i * 15, cy]]);
  await touch('touchEnd', []);
  await p.waitForTimeout(300);
  const z = await p.evaluate(() => [window.LumenEditor.ED.zoom, window.LumenEditor.ED.masks[0].m.strokes.length]);
  check(z[0] > 2, 'pellizcar hace zoom: ' + z[0].toFixed(2) + '×');
  check(z[1] === nM, 'el pellizco no deja un trazo a medias (' + z[1] + ' trazos)');
  // dos dedos en paralelo: mover la foto
  const c0 = await p.evaluate(() => window.LumenEditor.ED.center);
  await touch('touchStart', [[cx - 40, cy]]);
  await touch('touchStart', [[cx - 40, cy], [cx + 40, cy]]);
  for (let i = 1; i <= 6; i++) await touch('touchMove', [[cx - 40, cy + i * 20], [cx + 40, cy + i * 20]]);
  await touch('touchEnd', []);
  const c1 = await p.evaluate(() => window.LumenEditor.ED.center);
  check(c1 && c0 && c1.y < c0.y - 5, 'dos dedos mueven la foto: centro y ' + c0.y.toFixed(0) + ' → ' + c1.y.toFixed(0));
  await p.evaluate(() => { window.LumenEditor.ED.zoom = 1; window.LumenEditor.ED.center = null; window.LumenEditor.draw(); });

  // luz con un toque
  await p.click('.etabs button:has-text("Luces libres")'); await p.waitForTimeout(300);
  await p.tap('#ecanvas', { position: { x: V.ox + V.vw * 0.6 - (await p.evaluate(() => document.getElementById('ecanvas').getBoundingClientRect().left)), y: V.vh * 0.4 + (V.oy - (await p.evaluate(() => document.getElementById('ecanvas').getBoundingClientRect().top))) } });
  await p.waitForTimeout(400);
  const nl = await p.evaluate(() => window.LumenEditor.ED.lights.length);
  check(nl === 1, 'un toque crea una luz (' + nl + ')');
  await shot('4_luz');

  // recortar y girar
  await p.click('#btnCrop'); await p.waitForTimeout(300);
  check(await p.isVisible('text=Recortar y girar'), 'botón «Recortar» abre el recorte');
  const back = await p.evaluate(() => [window.LumenAndroidBack(), !!window.LumenEditor.ED.crop]);
  check(back[0] === true && !back[1], 'botón «atrás» de Android cierra el recorte sin salir');
  await p.evaluate(() => { window.LumenEditor.ED.lights = []; });   // con luces no se gira (avisa); probamos sin
  await p.click('#btnCrop'); await p.click('button:has-text("Girar der.")');
  await p.waitForFunction(w => window.LumenEditor.ED.doc.w !== w && !document.getElementById('status').classList.contains('busy'), doc.w, { timeout: 60000 });
  const doc2 = await p.evaluate(() => [window.LumenEditor.ED.doc, window.LumenEditor.ED.masks.length]);
  check(doc2[0].w === doc.h && doc2[0].h === doc.w && doc2[1] === 2, 'girar: ' + doc2[0].w + '×' + doc2[0].h + ', máscaras conservadas: ' + doc2[1]);
  await p.waitForTimeout(500);
  // otra luz y guardar
  await p.click('.etabs button:has-text("Luces libres")');
  await p.evaluate(() => { const LE = window.LumenEditor, E = window.LumenEngine; LE.ED.lights.push({ uid: 999, id: null, p: E.newLight('softbox', { x: 0.7, y: 0.3 }) }); LE.draw(); });
  await p.click('#btnApply');
  await p.waitForFunction(() => window.__LUMEN_SAVED__ || /rror|No se/.test(document.getElementById('status').textContent), null, { timeout: 120000 });
  const st = await p.textContent('#status');
  const saved = await p.evaluate(async () => {
    const s = window.__LUMEN_SAVED__; if (!s) return null;
    const img = new Image(); img.src = URL.createObjectURL(new Blob([s.bytes], { type: 'image/jpeg' })); await img.decode();
    const c = document.createElement('canvas'); c.width = img.naturalWidth; c.height = img.naturalHeight; const g = c.getContext('2d'); g.drawImage(img, 0, 0);
    const d = g.getImageData(0, 0, c.width, c.height).data;
    const o = new Image(); o.src = URL.createObjectURL(new Blob([window.LumenHost.photo().bytes])); await o.decode();
    const c2 = document.createElement('canvas'); c2.width = c.width; c2.height = c.height; const g2 = c2.getContext('2d'); g2.drawImage(o, 0, 0);
    const d2 = g2.getImageData(0, 0, c.width, c.height).data; let m = 0, m2 = 0;
    for (let i = 0; i < d.length; i += 4 * 97) { m += d[i] + d[i + 1] + d[i + 2]; m2 += d2[i] + d2[i + 1] + d2[i + 2]; }
    return { name: s.name, kb: Math.round(s.bytes.length / 1024), w: c.width, h: c.height, brighter: m / m2 };
  });
  check(saved && saved.w === doc2[0].w && saved.h === doc2[0].h, 'guardada a resolución completa: ' + (saved ? saved.w + '×' + saved.h + ', ' + saved.kb + ' KB, ' + saved.name : st));
  check(saved && saved.brighter > 1.3, 'la foto guardada lleva las máscaras y la luz (brillo ×' + (saved ? saved.brighter.toFixed(2) : '?') + ')');
  check(/Foto guardada|Guardada/.test(st), 'mensaje: ' + st);
  await shot('5_guardada');
  check(!errs.length, 'sin errores de página' + (errs.length ? ': ' + errs.join(' | ') : ''));
  await b.close();
  console.log(fails ? fails + ' prueba(s) fallaron' : 'todas las pruebas de la app pasan');
  process.exit(fails ? 1 : 0);
})();
