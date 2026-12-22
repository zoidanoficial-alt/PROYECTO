import { chromium } from 'playwright';
// 48.1 · Vitrina de gimnasio por músculo: lista de músculos → estante → medalla, y "Volver" regresa un nivel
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

// Historial: banca, curl, tríceps, laterales y dominadas
await page.evaluate(() => {
  const t = todayStr(), add = (ex, w, r, d) => DB.lifts.push({ id: uid(), ex, w, r, sid: 's' + d, date: addDays(t, -d), t: Date.now() - d * 864e5 });
  add('Press banca con barra', 80, 5, 10); add('Press banca con barra', 90, 3, 3);
  add('Curl con barra de pie', 35, 8, 3); add('Curl martillo', 16, 10, 3);
  add('Extensión de tríceps en polea', 30, 12, 3); add('Elevaciones laterales', 10, 12, 3);
  add('Dominadas / chin-ups', 0, 12, 3);
  saveData();
});
const pre = await page.evaluate(() => ({ n: mdCatalog().length, lat: mdCatalog().filter(m => m.fam === 'max-latr').length }));
console.log('catálogo', JSON.stringify(pre));
if (!pre.lat) fail('no se agregaron familias nuevas');
await page.evaluate(() => showTab('logros')); await page.waitForTimeout(700); await clean();
const pop = await page.$('#md-pop'); if (pop) fail('lluvia de avisos con el historial');
const chips = await page.$$eval('.vt-chips [data-vtc]', x => x.map(b => b.textContent.trim()));
console.log('chips', chips);
if (chips.length < 9) fail('faltan chips por músculo');

// Nivel 1: lista de músculos
await page.click('[data-shall="gym"]'); await page.waitForTimeout(300);
const groups = await page.$$eval('#modal [data-vtg]', x => x.map(b => b.dataset.vtg));
console.log('grupos', groups.join(','));
for (const g of ['pecho', 'espalda', 'hombro', 'biceps', 'triceps', 'pierna', 'femoral', 'gluteo', 'pantorrilla', 'gen']) if (!groups.includes(g)) fail('falta grupo ' + g);
await page.screenshot({ path: `out/v75-groups-${W}.png` });

// Nivel 2: bíceps
await page.click('#modal [data-vtg="biceps"]'); await page.waitForTimeout(300);
const h = await page.$eval('#modal h3', x => x.textContent);
if (h !== 'Bíceps') fail('no abrió bíceps: ' + h);
const fams = await page.$$eval('#modal .vt-fam span', x => x.map(s => s.textContent));
console.log('familias bíceps', fams);
if (!fams.some(f => /Curl con barra/.test(f)) || !fams.some(f => /Curl con mancuernas/.test(f))) fail('faltan familias de bíceps');
const wrong = await page.evaluate(() => [...document.querySelectorAll('#modal [data-md]')].map(b => [].concat(vtGroupOf(mdCatalog().find(m => m.id === b.dataset.md)))).filter(g => !g.includes('biceps')).map(g => g.join('+')));
if (wrong.length) fail('medallas de otro músculo en bíceps: ' + wrong.join(','));
const gotB = await page.$$eval('#modal .sh-m.on', x => x.length);
if (!gotB) fail('no muestra medallas ganadas de bíceps');
await page.screenshot({ path: `out/v75-biceps-${W}.png` });

// Medalla → Volver regresa a bíceps (no al inicio), con el scroll
await page.evaluate(() => { document.getElementById('modal').scrollTop = 400; });
const y0 = await page.evaluate(() => document.getElementById('modal').scrollTop);
await page.evaluate(() => document.querySelectorAll('#modal .vt-fam + .sh-grid [data-md]')[3].click()); await page.waitForTimeout(250);
if (!await page.$('#modal .md-detail')) fail('no abrió la medalla');
const bt = await page.$eval('#md-x', x => x.textContent);
if (!/bíceps/.test(bt)) fail('el botón no dice a dónde vuelve: ' + bt);
// otra medalla de la misma familia y luego atrás de Android
await page.click('#modal .md-fam button:nth-child(2)'); await page.waitForTimeout(200);
await page.evaluate(() => window.onAndroidBack()); await page.waitForTimeout(250);
const h2 = await page.$eval('#modal h3', x => x.textContent).catch(() => null);
if (h2 !== 'Bíceps') fail('atrás desde medalla no volvió a bíceps: ' + h2);
const y1 = await page.evaluate(() => document.getElementById('modal').scrollTop);
console.log('scroll', y0, y1); if (Math.abs(y1 - y0) > 4) fail('no conservó el scroll');

// Atrás desde bíceps → lista de músculos (no cierra)
await page.evaluate(() => window.onAndroidBack()); await page.waitForTimeout(250);
if (!await page.$('#modal [data-vtg]')) fail('atrás desde bíceps no volvió a la lista de músculos');
// Tríceps tiene fondos (peso corporal) y extensión
await page.click('#modal [data-vtg="triceps"]'); await page.waitForTimeout(250);
const tf = await page.$$eval('#modal .vt-fam span', x => x.map(s => s.textContent));
console.log('familias tríceps', tf);
if (!tf.some(f => /Fondos/.test(f)) || !tf.some(f => /Extensión de tríceps/.test(f))) fail('faltan familias de tríceps');
// Cuerpo completo con "Mostrar todas"
await page.click('#vt-back'); await page.waitForTimeout(200);
await page.click('#modal [data-vtg="gen"]'); await page.waitForTimeout(250);
const n1 = await page.$$eval('#modal [data-md]', x => x.length);
const mo = await page.$('#vt-more'); if (mo) { await mo.click(); await page.waitForTimeout(250); }
const n2 = await page.$$eval('#modal [data-md]', x => x.length);
console.log('general', n1, n2); if (mo && n2 <= n1) fail('mostrar todas no amplió');
await page.screenshot({ path: `out/v75-gen-${W}.png` });
// Atrás dos veces: lista → cierra
await page.evaluate(() => window.onAndroidBack()); await page.waitForTimeout(200);
await page.evaluate(() => window.onAndroidBack()); await page.waitForTimeout(200);
if (await page.evaluate(() => document.getElementById('modal-bg').classList.contains('open'))) fail('no cerró la vitrina');
// Chip directo
await page.click('.vt-chips [data-vtc="hombro"]'); await page.waitForTimeout(250);
if (await page.$eval('#modal h3', x => x.textContent) !== 'Hombro') fail('chip no abrió hombro');
// Otras vitrinas siguen igual
await page.evaluate(() => closeModal(true));
await page.click('[data-shall="run"]'); await page.waitForTimeout(200);
if (await page.$('#modal [data-vtg]')) fail('running usa la vitrina por músculo');
const ovf = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1);
if (ovf) fail('desborde horizontal');
console.log('ERRORS', JSON.stringify(errs));
await b.close();
