import { chromium } from 'playwright';
import fs from 'fs';
const b = await chromium.launch();
const ctx = await b.newContext({ viewport: { width: 393, height: 851 }, deviceScaleFactor: 2, acceptDownloads: true });
const page = await ctx.newPage(); await page.addInitScript(() => { window.MP_DEFAULT_PLAN = 'gym'; }); const errors = [];
page.on('pageerror', e => errors.push(e.message)); page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
page.on('dialog', d => d.accept());
await page.goto('http://127.0.0.1:8765/index.html');
await page.fill('#ob-name', 'Dan'); for (let k = 0; k < 7; k++) await page.click('#ob-next'); await page.waitForTimeout(900); await page.evaluate(() => { /*__guideFix*/ /*__lvlFix*/ DB.profile.guideSeen = true; DB.profile.level = 'avanzado'; if (DB.profile.routine === 'custom') DB.profile.routine = 'pro'; saveData(); showTab(currentTab); if (document.querySelector('.guide')) closeModal(); }); await page.waitForTimeout(300); await page.evaluate(() => document.querySelectorAll('details.fold').forEach(d => d.open = true));
await page.waitForTimeout(300);
await page.click('[data-tab=more]'); await page.click('[data-pfg=perfil]'); await page.click('#pf-food');
await page.evaluate(() => document.querySelectorAll('details.fold').forEach(d => d.open = true)); // OPENFOLDS
await page.click('#fd-hunger');
for (const [id, v] of [['any', 0], ['sudden', 1], ['hours', 0], ['trigger', 1], ['sleep', 0]]) await page.click(`[data-hq="${id}|${v}"]`);
await page.click('[data-swap-food="1"]'); await page.click('[data-trig="estres"]');
await page.screenshot({ path: 'v9-antojo.png', fullPage: true });
await page.click('#hc-save'); await page.waitForTimeout(200);
await page.click('#fd-hunger');
for (const [id, v] of [['any', 1], ['sudden', 0], ['hours', 1], ['trigger', 0], ['sleep', 0]]) await page.click(`[data-hq="${id}|${v}"]`);
console.log('real:', (await page.textContent('.status')).slice(0, 60));
await page.click('#hc-close');
await page.click('[data-q="verde"]'); await page.click('[data-q="fruta"]');
await page.evaluate(() => { nutTab = 'apr'; renderFood(); document.querySelectorAll('details.fold').forEach(d => d.open = true); });   // 46.8: las guías de salud viven en Comida › Aprende
for (let k = 0; k < 3; k++) { await page.click('#fd-gut'); await page.click('[data-gs="hinchazon"]'); if (!await page.locator('[data-gx="lacteos"]').isVisible()) await page.click('#modal details summary'); await page.click('[data-gx="lacteos"]'); await page.click('#gf-save'); await page.waitForTimeout(100); }
await page.screenshot({ path: 'v9-food.png', fullPage: true });
const pat = await page.evaluate(() => document.querySelector('#view-food').textContent.match(/Posible patrón: lácteos.{0,60}/)); console.log('pattern:', pat && pat[0]); if (!pat) errors.push('sin patrón de sospecha');   // 54.0: va junto con la comparación automática
await page.click('[data-tab=more]'); await page.click('[data-pfg=datos]'); await page.evaluate(() => document.querySelectorAll('details.fold').forEach(d => d.open = true)); await page.evaluate(() => openExport());   // 46.8: Exportar vive en Tus datos await page.click('[data-per="all"]');
const [dl] = await Promise.all([page.waitForEvent('download'), page.click('#ex-xlsx')]);
console.log('xlsx size', fs.statSync(await dl.path()).size);
console.log('ERRORS', JSON.stringify(errors)); await b.close();
