import { chromium } from 'playwright';
import { readdirSync, copyFileSync, mkdtempSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os'; import { join } from 'node:path';
// Versión HTML (tools/html.py): un solo archivo, abierto con file://, sin red y lejos de los assets
const W = Number(process.argv[2]) || 1280, dist = new URL('../../dist/', import.meta.url).pathname;
const f = readdirSync(dist).filter(x => /^FIERRO-.*\.html$/.test(x)).sort().pop();
const dir = mkdtempSync(join(tmpdir(), 'fierro-')); copyFileSync(dist + f, join(dir, 'FIERRO.html')); const URL_ = 'file://' + join(dir, 'FIERRO.html');
const b = await chromium.launch({ args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] });
const ctx = await b.newContext({ viewport: { width: W, height: 852 }, offline: true, acceptDownloads: true }); const page = await ctx.newPage();
const errs = [], fail = m => errs.push(m);
page.on('pageerror', e => errs.push(e.message)); page.on('console', m => { if (m.type() === 'error' && !/XNNPACK|TensorFlow Lite|ERR_INTERNET_DISCONNECTED/.test(m.text())) errs.push(m.text().slice(0, 200)); });
page.on('requestfailed', r => { if (r.url().startsWith('file')) errs.push('archivo suelto: ' + r.url()); });
page.on('dialog', d => d.accept());
const clean = () => page.evaluate(() => document.querySelectorAll('#md-pop,.md-pop,.zelda,.zl-scene,#snack').forEach(e => e.remove()));
const broken = async t => { await page.waitForTimeout(500); const x = await page.evaluate(() => [...document.images].filter(i => i.complete && !i.naturalWidth && i.getAttribute('src')).map(i => i.getAttribute('src').slice(0, 60))); if (x.length) fail(t + ' imágenes rotas: ' + x.slice(0, 3)); };
const t0 = Date.now(); await page.goto(URL_); console.log(f, (statSync(dist + f).size / 1e6).toFixed(1) + ' MB', 'abre en', Date.now() - t0, 'ms');
await page.fill('#ob-name', 'Dan'); await page.waitForTimeout(2500); await page.screenshot({ path: `out/html-ob-${W}.png` });
for (let k = 0; k < 6; k++) await page.click('#ob-next');
await page.click('[data-ch="level|avanzado"]'); await page.click('#ob-next'); await page.waitForTimeout(900);
for (let i = 0; i < 4; i++) { const g = await page.$('#gd-next'); if (g && await g.isVisible()) await g.click(); }
await page.evaluate(() => { try { closeModal(true); } catch (e) {} }); await clean();
await page.waitForTimeout(3000);
for (const t of ['home', 'train', 'hyrox', 'food', 'progress', 'logros', 'more']) {
  await page.evaluate(x => showTab(x), t); await clean(); await broken(t); await page.screenshot({ path: `out/html-${t}-${W}.png` });
  if (await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1)) fail(t + ' desborda');
}
// Foto real de ejercicio, eventos incluidos, librerías y modelo de comida
const r = await page.evaluate(async () => {
  const o = {}; const d = document.createElement('div'); d.innerHTML = exVisual('Press banca con barra') + exThumb('Press banca con barra'); document.body.append(d);
  await new Promise(x => setTimeout(x, 400)); o.fotos = [...d.querySelectorAll('img')].map(i => i.src.startsWith('blob:') && (i.loading = 'eager') && i.src.length > 0); d.remove();
  const im = new Image(); im.src = __A('img/ex/Barbell_Curl-0.webp'); await im.decode(); o.w = im.naturalWidth;
  await evLoadBundled(); o.ev = evAll().length;
  await loadScript(await __Z('vendor/jspdf.umd.min.js')); o.pdf = !!window.jspdf;
  o.bc = typeof await bcDecoder();
  const c = document.createElement('canvas'); c.width = c.height = 384; c.getContext('2d').fillRect(0, 0, 384, 384);
  const t = performance.now(); await phClassify(c); o.modelo = Math.round(performance.now() - t) + ' ms'; return o;
}).catch(e => { fail('partes: ' + e.message); return {}; });
console.log(JSON.stringify(r)); if (!(r.w > 100) || !(r.ev > 0) || !r.pdf || r.bc !== 'function' || !r.fotos.length) fail('falta algo empaquetado');
// Guarda, sobrevive a cerrar, y el respaldo entra y sale
await page.evaluate(() => { day(todayStr()).weight = 77.7; saveData(); showTab('more'); }); await page.waitForTimeout(700);
const exp = await page.$('#bk-export'); if (!exp) fail('sin botón Exportar');
const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 15000 }).catch(() => null), page.evaluate(() => document.querySelector('#bk-export').click())]);
const bk = join(dir, 'respaldo.json'); if (dl) await dl.saveAs(bk); else fail('Exportar no descargó el respaldo');
await page.reload(); await page.waitForTimeout(1500);
const w = await page.evaluate(() => [DB.profile.name, DB.days[todayStr()] && DB.days[todayStr()].weight]); if (w[0] !== 'Dan' || w[1] !== 77.7) fail('no guardó: ' + w);
if (dl) {
  const c2 = await b.newContext({ viewport: { width: W, height: 852 }, offline: true }), p2 = await c2.newPage(); p2.on('dialog', d => d.accept()); p2.on('pageerror', e => errs.push('importar: ' + e.message));
  await p2.goto(URL_); await p2.waitForTimeout(800); await p2.evaluate(() => { try { closeModal(true); } catch (e) {} showTab('more'); }); await p2.waitForTimeout(400);
  const [ch] = await Promise.all([p2.waitForEvent('filechooser', { timeout: 8000 }).catch(() => null), p2.evaluate(() => document.querySelector('#bk-import').click())]);
  if (ch) { await ch.setFiles(bk); await p2.waitForTimeout(1500); const n = await p2.evaluate(() => [DB.profile.name, (DB.days[todayStr()] || {}).weight]); console.log('importado', n); if (n[0] !== 'Dan' || n[1] !== 77.7) fail('Importar no trajo los datos: ' + n); } else fail('Importar no abrió el selector');
  await c2.close();
}
// Navegador que no deja guardar: funciona y avisa
const c3 = await b.newContext({ viewport: { width: W, height: 852 } }), p3 = await c3.newPage(); p3.on('pageerror', e => errs.push('sin guardar: ' + e.message));
await p3.addInitScript(() => Object.defineProperty(window, 'localStorage', { configurable: true, get() { throw new DOMException('no', 'SecurityError'); } }));
await p3.goto(URL_); await p3.waitForTimeout(800); if (!await p3.$('#web-nosave') || !await p3.$('#ob-name')) fail('sin guardado: no avisa o no abre');
console.log('ERRORS', JSON.stringify(errs)); await b.close(); rmSync(dir, { recursive: true });
