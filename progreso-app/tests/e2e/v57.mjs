import { chromium } from 'playwright';
// 46.0 · Nutrición: Aprende (tu semana, herramientas, conocimiento), volumen casi gratis, comida libre y gluten/lactosa en Plan.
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
const clean = () => page.evaluate(() => { const p = document.getElementById('md-pop'); if (p) p.remove(); document.querySelectorAll('.hy-toast,.hype').forEach(x => x.remove()); });
// Estrategia de definición y una semana de comidas registradas
await page.evaluate(() => {
  const s = nState(); s.mode = 'definicion'; if (typeof nStartPhase === 'function') try { nStartPhase('definicion', 'prueba'); } catch (e) {}
  const add = (d, slot, id, g) => { const e = day(d); e.meals = e.meals || []; const m = nfMacros(id, g); e.meals.push({ name: id, p: m.p, c: m.c, f: m.f, s: 0, kcal: m.kcal, slot, fid: id, g, t: Date.now() }); };
  for (let i = 0; i < 5; i++) { const d = addDays(todayStr(), -i);
    add(d, 'des', i % 2 ? 'avena' : 'huevo', 80); add(d, 'des', 'platano', 118); add(d, 'des', 'griego', 150);
    add(d, 'com', ['pollo', 'res_m', 'tilapia', 'bistec', 'cerdo'][i], 150); add(d, 'com', ['arroz', 'papa', 'tortilla', 'pasta', 'camote'][i], 150); add(d, 'com', ['brocoli', 'nopal', 'calabacita', 'ejote', 'lechuga'][i], 120);
    add(d, 'sna', 'refresco', 355); }
  // Comida libre los sábados: 3 semanas, 2 con más antojos
  const F = (s.free = { wd: 6, log: [{ date: '2026-11-28', more: true }, { date: '2026-12-05', more: false }, { date: '2026-12-12', more: true }] });
  saveData(); nutTab = 'hoy'; showTab('food');
});
await page.clock.runFor(800); await clean();
R.hoy = await page.evaluate(() => ({ vol: !!document.querySelector('.np-vol'), btns: [...document.querySelectorAll('[data-vol] b')].map(b => b.textContent), ask: !!document.querySelector('.np-ask'), tabs: [...document.querySelectorAll('[data-nut]')].map(b => b.textContent) }));
await page.evaluate(() => document.querySelector('.np-vol').scrollIntoView({ block: 'center' })); await shot('v57-1-hoy.png');
const before = await page.evaluate(() => dayTotals(todayStr()).kcal);
await page.evaluate(() => document.querySelector('[data-vol="0"]').click()); await page.clock.runFor(400);
R.volAdded = await page.evaluate(b => dayTotals(todayStr()).kcal - b, before);
// Aprende
await page.evaluate(() => { nutTab = 'apr'; renderFood(); window.scrollTo(0, 0); }); await page.clock.runFor(400); await clean();
R.week = await page.evaluate(() => ({ card: document.querySelector('.np-card').innerText.replace(/\s+/g, ' '), w: npWeek() }));
R.kb = await page.evaluate(() => [...document.querySelectorAll('.nu-kb summary')].map(s => s.innerText.replace(/\s+/g, ' ')));
R.toolF = await page.evaluate(() => document.querySelector('#np-t-f small').textContent);
await shot('v57-2-aprende.png');
// ¿Hambre o antojo?: respuestas de antojo
await page.evaluate(() => document.getElementById('np-t-h').click()); await page.clock.runFor(300);
for (const [i, v] of [[0, 0], [1, 0], [2, 0], [3, 1], [4, 1]]) { await page.evaluate(([i, v]) => document.querySelector(`[data-hq="${i}|${v}"]`).click(), [i, v]); await page.clock.runFor(60); }
R.hunger = await page.evaluate(() => document.querySelector('.np-res b').textContent);
await shot('v57-3-antojo.png');
await page.evaluate(() => closeModal(true)); await page.clock.runFor(300);
// Tasa de sudor
await page.evaluate(() => document.getElementById('np-t-s').click()); await page.clock.runFor(300);
await page.fill('#sw-a', '80'); await page.fill('#sw-b', '78.6'); await page.fill('#sw-l', '500'); await page.fill('#sw-m', '75');
await page.click('#sw-go'); await page.clock.runFor(200);
R.sweat = await page.evaluate(() => document.querySelector('.np-res').innerText.replace(/\s+/g, ' '));
await shot('v57-4-sudor.png');
await page.evaluate(() => closeModal(true)); await page.clock.runFor(300);
// Comida libre: veredicto
await page.evaluate(() => document.getElementById('np-t-f').click()); await page.clock.runFor(300);
R.free = await page.evaluate(() => document.querySelector('.np-res b').textContent);
await shot('v57-5-libre.png');
await page.evaluate(() => closeModal(true)); await page.clock.runFor(300);
// Plan con gluten y lactosa
await page.evaluate(() => { nutTab = 'plan'; renderFood(); }); await page.clock.runFor(400); await clean();
await page.evaluate(() => { document.querySelector('[data-pp2="gluten"]').click(); }); await page.clock.runFor(200);
await page.evaluate(() => { document.querySelector('[data-pp2="lactosa"]').click(); }); await page.clock.runFor(200);
R.plan = await page.evaluate(() => ({ chips: [...document.querySelectorAll('.chips .chip-btn')].map(b => b.textContent + (b.classList.contains('on') ? '*' : '')), note: (document.querySelector('.np-pnote') || {}).textContent, foods: [...document.querySelectorAll('.nu-pi b')].map(b => b.textContent), bad: [...document.querySelectorAll('.nu-pi b')].map(b => b.textContent).filter(t => /pan|pasta|avena|harina|leche|whey|cottage|granola/i.test(t)) }));
await shot('v57-6-plan.png');
// Ajustes ya no repite el conocimiento
await page.evaluate(() => { nutTab = 'aj'; renderFood(); }); await page.clock.runFor(300);
R.aj = await page.evaluate(() => ({ kb: !!document.querySelector('.nu-kb'), btn: !!document.getElementById('na-apr') }));
console.log(JSON.stringify(R, null, 1));
console.log('ERRORS', JSON.stringify(errors));
await b.close();
