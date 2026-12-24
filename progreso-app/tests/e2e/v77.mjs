import { chromium } from 'playwright';
// 48.3 · Bloque 3: proteína por comida, sueño, suplementos, fotos, mitos, cuerpo y riesgos
const W = Number(process.argv[2]) || 393;
const b = await chromium.launch(); const page = await (await b.newContext({ viewport: { width: W, height: 852 } })).newPage();
const errs = []; page.on('pageerror', e => errs.push(e.message)); page.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
const fail = m => errs.push(m);
const clean = () => page.evaluate(() => document.querySelectorAll('#md-pop,.md-pop,.zelda,.zl-scene').forEach(e => e.remove()));
await page.addInitScript(() => { window.MP_DEFAULT_PLAN = 'gym'; });
await page.goto('http://127.0.0.1:8765/index.html');
await page.fill('#ob-name', 'Dan'); for (let k = 0; k < 6; k++) await page.click('#ob-next');
await page.click('[data-ch="level|avanzado"]'); await page.click('#ob-next'); await page.waitForTimeout(900);
for (let i = 0; i < 4; i++) { const g = await page.$('#gd-next'); if (g && await g.isVisible()) await g.click(); }
await page.evaluate(() => { try { closeModal(true); } catch (e) {} }); await clean();

/* 1. Comida: proteína por comida + aviso de sueño en definición */
await page.evaluate(() => {
  const t = todayStr(); DB.days[t] = DB.days[t] || {}; DB.days[t].weight = 80;
  DB.days[t].meals = [{ id: uid(), slot: 'des', name: 'Huevos', p: 36, c: 10, f: 15, kcal: 320 }, { id: uid(), slot: 'com', name: 'Arroz', p: 12, c: 60, f: 5, kcal: 330 }];
  for (let i = 1; i <= 5; i++) { const d = addDays(t, -i); DB.days[d] = DB.days[d] || {}; DB.days[d].rec = { sleepH: 5.5 }; DB.days[d].meals = [{ id: uid(), slot: 'com', name: 'x', p: 110, c: 200, f: 60, kcal: 1800 }]; }
  nStartPhase('definicion', 'prueba'); saveData(); nutTab = 'hoy'; showTab('food');
});
await page.waitForTimeout(400); await clean();
const pm = await page.$eval('#view-food .b3-pm', x => x.textContent).catch(() => null);
console.log('proteína', pm && pm.replace(/\s+/g, ' '));
if (!pm || !/32–44 g/.test(pm) || !/1\/3 hoy/.test(pm)) fail('franja de proteína por comida incorrecta');
const ok = await page.$$eval('#view-food .b3-pm-row span.ok', x => x.length); if (ok !== 1) fail('no marca la comida que cumple');
const sl = await page.$('#b3-sleep'); if (!sl) fail('sin aviso de sueño en definición');
await page.screenshot({ path: `out/v77-food-${W}.png` });
if (sl) { await sl.click(); await page.waitForTimeout(150); const t = await page.$eval('#modal', x => x.textContent); if (!/Mesetas/.test(t)) fail('el aviso no abre Qué pasa en tu cuerpo (definición)'); await page.evaluate(() => closeModal(true)); }

/* 2. Aprende: los 5 nuevos y volver */
await page.evaluate(() => openAprende()); await page.waitForTimeout(150);
for (const [k, re] of [['b3sup', /240–480 mg/], ['b3body', /Qué pasa en tu cuerpo/], ['b3myth', /Schumann 2022/], ['b3risk', /Rossow 2013/], ['b3foto', /Cada 4 semanas/]]) {
  const x = await page.$(`[data-apr="${k}"]`); if (!x) { fail('Aprende sin ' + k); continue; }
  await x.click(); await page.waitForTimeout(150);
  const t = await page.$eval('#modal', m => m.textContent); if (!re.test(t)) fail(k + ' contenido');
  if (k === 'b3sup') { await page.screenshot({ path: `out/v77-supp-${W}.png` }); if (!/te faltan ~|no la necesitas/.test(t)) fail('proteína en polvo sin cálculo'); }
  if (k === 'b3myth') { await page.click('.b3-myths summary'); await page.screenshot({ path: `out/v77-myth-${W}.png` }); }
  if (k === 'b3risk') await page.screenshot({ path: `out/v77-risk-${W}.png` });
  await page.evaluate(() => window.onAndroidBack()); await page.waitForTimeout(150);
  if (!await page.$('[data-apr="b3sup"]')) { fail('atrás desde ' + k + ' no volvió a Aprende'); await page.evaluate(() => openAprende()); await page.waitForTimeout(150); }
}
await page.evaluate(() => closeModal(true));

/* 3. Temporada: herramientas del bloque 3 */
await page.evaluate(() => { tpEnable('fisico', 'definicion'); openTp(); }); await page.waitForTimeout(200);
for (const id of ['b3-body', 'b3-sup', 'b3-myth', 'b3-risk']) if (!await page.$('#' + id)) fail('temporada sin ' + id);
await page.click('#b3-sup'); await page.waitForTimeout(150); await page.click('#b3-x'); await page.waitForTimeout(150);
if (!await page.$('#modal .tp-hero')) fail('volver desde suplementos no regresó a Temporada');
await page.evaluate(() => closeModal(true));

/* 4. Fotos: botón de guía */
await page.evaluate(() => { progMode = 'photos'; showTab('progress'); }); await page.waitForTimeout(700); await clean();
const pg = await page.$('#b3-pg'); if (!pg) fail('sin guía en fotos'); else { await pg.click(); await page.waitForTimeout(150); if (!/Mismas poses/.test(await page.$eval('#modal', x => x.textContent))) fail('guía de fotos vacía'); await page.evaluate(() => closeModal(true)); }
const ovf = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1); if (ovf) fail('desborde horizontal');
console.log('ERRORS', JSON.stringify(errs));
await b.close();
