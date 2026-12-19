import { chromium } from 'playwright';
const b = await chromium.launch(); const page = await (await b.newContext({ viewport: { width: 393, height: 852 } })).newPage();
const errs = []; page.on('pageerror', e => errs.push(e.message));
await page.addInitScript(() => { window.MP_DEFAULT_PLAN = 'gym'; });
await page.goto('http://127.0.0.1:8765/index.html');
await page.fill('#ob-name', 'Daniel'); for (let k = 0; k < 6; k++) await page.click('#ob-next');
await page.click('[data-ch="level|avanzado"]'); await page.click('#ob-next'); await page.waitForTimeout(900);
for (let i = 0; i < 4; i++) { const g = await page.$('#gd-next'); if (g && await g.isVisible()) await g.click(); }
await page.evaluate(() => { try { closeModal(true); } catch (e) {} document.getElementById('md-pop')?.remove(); });
await page.click('#tabs [data-tab=train]'); await page.waitForTimeout(600);
await page.screenshot({ path: 'out/train-full.png', fullPage: true });
const outline = await page.evaluate(() => [...document.querySelectorAll('#view-train > *, #view-train .card, #view-train .ds-h, #view-train h2, #view-train h3')].filter(e => e.offsetHeight).map(e => (e.className || e.tagName) + ' :: ' + e.textContent.trim().replace(/\s+/g, ' ').slice(0, 90)).slice(0, 40));
console.log(outline.join('\n'));
console.log('routine', await page.evaluate(() => DB.profile.routine), 'ERR', errs);
await b.close();
