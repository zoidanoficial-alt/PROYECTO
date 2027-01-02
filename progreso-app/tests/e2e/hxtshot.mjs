import { chromium } from 'playwright';
const b = await chromium.launch(); const page = await (await b.newContext({ viewport: { width: 393, height: 852 } })).newPage();
const errs = []; page.on('pageerror', e => errs.push(e.message));
await page.addInitScript(() => { window.MP_DEFAULT_PLAN = 'gym'; });
await page.goto('http://127.0.0.1:8765/index.html');
await page.fill('#ob-name', 'Daniel'); for (let k = 0; k < 6; k++) await page.click('#ob-next');
await page.click('[data-ch="level|avanzado"]'); await page.click('#ob-next'); await page.waitForTimeout(900);
for (let i = 0; i < 4; i++) { const g = await page.$('#gd-next'); if (g && await g.isVisible()) await g.click(); }
await page.evaluate(() => { try { closeModal(true); } catch (e) {} });
await page.evaluate(() => hxtCreate('race')); await page.waitForTimeout(400);
const shots = [];
for (const i of [0, 3, 5]) { await page.evaluate(i => { hxt().i = i; hxtPaint(); }, i); await page.waitForTimeout(300); const r = await page.$('#hxt-art'); if (r) await r.screenshot({ path: `out/hxt-${i}.png` }); shots.push(await page.evaluate(() => document.getElementById('hxt-art').className + ' ' + document.querySelectorAll('#hxt-art img').length)); }
console.log(shots, 'ERRORS', JSON.stringify(errs)); await b.close();
