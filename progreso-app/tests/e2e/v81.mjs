import { chromium } from 'playwright';
// 48.7 · Foto del plato: modelo en el teléfono (MediaPipe + AIY food), porciones, arma tu plato
const W = Number(process.argv[2]) || 393;
const b = await chromium.launch({ args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] });
const ctx = await b.newContext({ viewport: { width: W, height: 852 }, permissions: ['camera'] }); const page = await ctx.newPage();
const errs = []; page.on('pageerror', e => errs.push(e.message)); page.on('console', m => { if (m.type() === 'error' && !/personal\/ex|404|XNNPACK|TensorFlow Lite/.test(m.text())) errs.push(m.text()); });
const fail = m => errs.push(m);
const clean = () => page.evaluate(() => document.querySelectorAll('#md-pop,.md-pop,.zelda,.zl-scene,#snack').forEach(e => e.remove()));
await page.addInitScript(() => { window.MP_DEFAULT_PLAN = 'gym'; });
await page.goto('http://127.0.0.1:8765/index.html');
await page.fill('#ob-name', 'Dan'); for (let k = 0; k < 6; k++) await page.click('#ob-next');
await page.click('[data-ch="level|avanzado"]'); await page.click('#ob-next'); await page.waitForTimeout(900);
for (let i = 0; i < 4; i++) { const g = await page.$('#gd-next'); if (g && await g.isVisible()) await g.click(); }
await page.evaluate(() => { try { closeModal(true); } catch (e) {} }); await clean();
await page.evaluate(() => { const s = nState(); if (!nOn()) { s.mode = 'volumen'; s.on = true; } saveData(); });
const on = await page.evaluate(() => nOn()); if (!on) await page.evaluate(() => { try { nSetMode && nSetMode('volumen'); } catch (e) {} });

/* Platillos en la base de alimentos y en el buscador */
const nd = await page.evaluate(() => [PL_DISH.length, nfSearch('chilaquiles').map(f => f[0]).slice(0, 2), Object.keys(PL_LAB).length]);
console.log('platillos', JSON.stringify(nd));
if (nd[0] < 100 || !nd[1].includes('pl_chilaq')) fail('platillos no están en el buscador');

/* Comida: botón grande */
await page.evaluate(() => { showTab('food'); }); await page.waitForTimeout(400); await clean();
const cta = await page.$('#ph-cta'); if (!cta) fail('Comida sin botón Foto del plato');
await page.screenshot({ path: `out/v81-food-${W}.png` });

/* Cámara (falsa) → tomar foto → modelo real */
if (cta) await cta.click(); else await page.evaluate(() => openPlatePhoto());
await page.waitForSelector('#ph-shot:not([disabled])', { timeout: 8000 }).catch(() => fail('la cámara no se abrió'));
await page.screenshot({ path: `out/v81-cam-${W}.png` });
await page.click('#ph-shot');
await page.waitForFunction(() => PH && PH.step === 'res', null, { timeout: 30000 }).catch(() => fail('no terminó de analizar'));
const real = await page.evaluate(() => ({ err: PH.err, n: PH.res.length, live: !!(PH_CLS) }));
console.log('real', JSON.stringify(real)); if (real.err) fail('el modelo falló: ' + real.err);
const camOff = await page.evaluate(() => !PH.stream); if (!camOff) fail('la cámara siguió encendida');

/* Resultado controlado: chilaquiles → porción 1½ → agregar */
await page.evaluate(() => { PH.res = [{ id: 'pl_chilaq', label: 'Chilaquiles', score: 0.71 }, { id: 'pl_enchi', label: 'Enchilada', score: 0.12 }]; PH.sel = 'pl_chilaq'; PH.n = 1; phRender(); });
await page.click('[data-phn="1.5"]');
const mac = await page.$eval('.ph-mac b', x => x.textContent); if (mac !== '810 kcal') fail('1½ plato de chilaquiles debería ser 810 kcal, salió ' + mac);
await page.screenshot({ path: `out/v81-res-${W}.png` });
await page.click('#ph-add'); await page.waitForTimeout(200);
const bk = await page.evaluate(() => FL.basket.map(x => [x.id, x.g, x.m.kcal]));
if (!bk.length || bk[0][0] !== 'pl_chilaq' || bk[0][1] !== 450) fail('no llegó al plato: ' + JSON.stringify(bk));
if (!await page.$('#fl-root #fl-photo')) fail('registro sin botón de cámara');

/* Arma tu plato */
await page.click('#fl-photo'); await page.waitForSelector('#ph-hand'); await page.click('#ph-hand');
await page.click('[data-phh="pollo"]'); await page.click('[data-phh="pollo"]'); await page.click('[data-phh="arroz"]'); await page.click('[data-phh="brocoli"]');
const ht = await page.$eval('.ph-mac b', x => x.textContent); console.log('arma', ht);
await page.screenshot({ path: `out/v81-hand-${W}.png`, fullPage: false });
await page.click('#ph-addh'); await page.waitForTimeout(200);
const bk2 = await page.evaluate(() => FL.basket.map(x => [x.id, x.g]));
if (bk2.length !== 4 || !bk2.some(x => x[0] === 'pollo' && x[1] === 240)) fail('arma tu plato no sumó bien: ' + JSON.stringify(bk2));
await page.click('#fl-save'); await page.waitForTimeout(300);
const meals = await page.evaluate(() => (DB.days[todayStr()].meals || []).length); if (meals !== 4) fail('no se guardaron las comidas: ' + meals);

/* Galería con una imagen y botón atrás de Android */
await page.evaluate(() => openFoodLog(todayStr())); await page.click('#fl-photo');
const png = await page.evaluate(() => { const c = document.createElement('canvas'); c.width = c.height = 400; const x = c.getContext('2d'); x.fillStyle = '#e9c46a'; x.fillRect(0, 0, 400, 400); x.fillStyle = '#6a994e'; x.fillRect(80, 80, 240, 240); return c.toDataURL('image/png').split(',')[1]; });
await page.setInputFiles('#ph-file', { name: 'plato.png', mimeType: 'image/png', buffer: Buffer.from(png, 'base64') });
await page.waitForFunction(() => PH && PH.step === 'res', null, { timeout: 20000 }).catch(() => fail('galería no analizó'));
await page.evaluate(() => window.onAndroidBack()); await page.waitForTimeout(200);
if (!await page.$('#fl-root')) fail('atrás no regresó al registro');
const ovf = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1); if (ovf) fail('desborde horizontal');
console.log('ERRORS', JSON.stringify(errs));
await b.close();
