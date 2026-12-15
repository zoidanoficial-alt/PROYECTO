import { chromium } from 'playwright';
// 45.2 · Versión navideña: nieve, gorro, reto 12 días de FIERRO, WOD navideño y modo en Perfil.
const D = './';
const b = await chromium.launch(); const page = await (await b.newContext({ viewport: { width: 393, height: 851 }, deviceScaleFactor: 2 })).newPage(); await page.addInitScript(() => { window.MP_DEFAULT_PLAN = 'gym'; });
const errors = []; page.on('pageerror', e => errors.push(e.message)); page.on('console', m => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errors.push(m.text()); });
page.on('dialog', d => d.accept());
const pause = ms => new Promise(r => setTimeout(r, ms));
const shot = async (n, sel) => { if (sel) await page.evaluate(s => { const x = document.querySelector(s); if (x) x.scrollIntoView({ block: 'start' }); }, sel); await pause(450); await page.screenshot({ path: D + n }); };
await page.clock.install({ time: new Date('2026-12-14T10:00:00') });
await page.goto('http://127.0.0.1:8765/index.html');
const R = {};
await page.fill('#ob-name', 'Daniel'); for (let k = 0; k < 6; k++) await page.click('#ob-next');
await page.click('[data-ch="level|avanzado"]'); await page.click('#ob-next');
await page.clock.runFor(900); for (let i = 0; i < 4; i++) await page.click('#gd-next'); await page.clock.runFor(8600);
R.boot = await page.evaluate(() => (document.querySelector('#fx-boot .fxb-tag') || {}).textContent || 'ya se quitó');
await page.evaluate(() => { showTab('home'); }); await page.clock.runFor(6000);
await page.evaluate(() => { const p = document.getElementById('md-pop'); if (p) p.remove(); });
R.on = await page.evaluate(() => ({ cls: document.documentElement.classList.contains('xmas'), snow: document.querySelectorAll('#xm-snow i').length, hat: !!document.querySelector('header .xm-hat'), card: (document.querySelector('.xm-card') || {}).innerText }));
await shot('v56-1-inicio.png');
// 11 días activos → 12 con una actividad hoy → logro
await page.evaluate(() => { for (let i = 1; i <= 11; i++) DB.activities.push({ id: uid(), date: addDays(todayStr(), -i), type: 'correr', min: 40 }); DB.activities.push({ id: uid(), date: todayStr(), type: 'correr', min: 40 }); saveData(); renderHome(); });
await page.clock.runFor(800);
R.done = await page.evaluate(() => ({ balls: document.querySelectorAll('.xm-balls i.on').length, flag: DB.profile.xmasDone, txt: document.querySelector('.xm-card p').innerText }));
await page.evaluate(() => { const p = document.getElementById('md-pop'); if (p) p.remove(); }); await shot('v56-2-completo.png');
await page.evaluate(() => { const p = document.getElementById('md-pop'); if (p) p.remove(); closeModal && closeModal(true); document.querySelector('#xm-wod').click(); }); await page.clock.runFor(500);
R.wod = await page.evaluate(() => WP && WP.w.n + ' · ' + WP.steps.length + ' pasos');
await shot('v56-3-wod.png');
await page.evaluate(() => { clearInterval(wpTick); WP = null; const w = document.querySelector('.wp'); if (w) w.remove(); showTab('more'); }); await page.clock.runFor(500);
R.pf = await page.evaluate(() => document.querySelector('#pf-xmas').innerText.replace(/\s+/g, ' '));
await page.evaluate(() => { document.querySelector('#pf-xmas').click(); document.querySelector('#pf-xmas').click(); }); await page.clock.runFor(300);
R.off = await page.evaluate(() => ({ mode: DB.profile.xmas, cls: document.documentElement.classList.contains('xmas'), snow: !!document.getElementById('xm-snow'), hat: !!document.querySelector('header .xm-hat') }));
await page.evaluate(() => showTab('home')); await page.clock.runFor(300);
R.offCard = await page.evaluate(() => !!document.querySelector('.xm-card'));
// Fuera de temporada (marzo) y en automático: nada navideño
await page.evaluate(() => { DB.profile.xmas = 'auto'; saveData(); });
R.season = await page.evaluate(() => [xmasSeason('2026-03-10'), xmasSeason('2027-01-06'), xmasSeason('2027-01-07'), xmasSeason('2026-12-01')]);
console.log(JSON.stringify(R, null, 1));
console.log('ERRORS', JSON.stringify(errors));
await b.close();
