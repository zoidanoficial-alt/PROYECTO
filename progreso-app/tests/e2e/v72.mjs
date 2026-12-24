import { chromium } from 'playwright';
// 47.8 · Comida sin culpa y en pocos toques: repetir ayer, comidas de siempre, sin "por encima"
const W = Number(process.argv[2]) || 393;
const b = await chromium.launch(); const page = await (await b.newContext({ viewport: { width: W, height: 852 } })).newPage();
const errs = []; page.on('pageerror', e => errs.push(e.message)); page.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
const fail = m => errs.push(m);
await page.addInitScript(() => { window.MP_DEFAULT_PLAN = 'gym'; });
await page.goto('http://127.0.0.1:8765/index.html');
await page.fill('#ob-name', 'Dan'); for (let k = 0; k < 6; k++) await page.click('#ob-next');
await page.click('[data-ch="level|avanzado"]'); await page.click('#ob-next'); await page.waitForTimeout(900);
for (let i = 0; i < 4; i++) { const g = await page.$('#gd-next'); if (g && await g.isVisible()) await g.click(); }
await page.evaluate(() => { try { closeModal(true); } catch (e) {} document.getElementById('md-pop')?.remove(); });
// Estrategia activa + historial: el mismo desayuno 3 días, comida ayer
const ok = await page.evaluate(() => {
  if (!nOn()) { const s = nState(); s.mode = 'definicion'; s.on = true; if (typeof nSetMode === 'function') nSetMode('definicion'); }
  const t = todayStr(), mk = (id, g, slot) => { const f = NF_BY[id], m = nfMacros(f, g); return { name: nfName(f) + ' · ' + g + ' g', p: m.p, c: m.c, f: m.f, s: 0, kcal: m.kcal, slot, fid: id, g, t: Date.now() }; };
  const ids = NF.filter(f => f[6] === 'prot').slice(0, 1).map(f => f[0]).concat(NF.filter(f => f[6] === 'cer').slice(0, 1).map(f => f[0]));
  for (let k = 1; k <= 3; k++) { const e = day(addDays(t, -k)); e.meals = [mk(ids[0], 150, 'des'), mk(ids[1], 80, 'des')]; }
  day(addDays(t, -1)).meals.push(mk(ids[0], 200, 'com'));
  saveData(); return { on: nOn(), ids };
});
console.log('seed', JSON.stringify(ok));
await page.click('#tabs [data-tab=food]'); await page.waitForTimeout(500);
await page.evaluate(() => { nutTab = 'hoy'; renderFood(); }); await page.waitForTimeout(300);
if (await page.$('[data-cmrep]')) fail('50.1: lo de ayer ya no va en Hoy'); if (!await page.$('.nu-dash .cm-day')) fail('sin lista del día');
await page.evaluate(() => document.querySelectorAll('.md-pop,#md-pop,.zelda,.zl-scene').forEach(e => e.remove()));
const order = await page.evaluate(() => { const v = document.querySelector('#view-food'), d = v.querySelector('.nu-dash'), c = v.querySelector('#cd-open'); return !c || !!(d.compareDocumentPosition(c) & Node.DOCUMENT_POSITION_FOLLOWING); });
if (!order) fail('dietas arriba del día');
await page.screenshot({ path: `out/v72-hoy-${W}.png` });
// Repetir lo de ayer, desde su lista
const before = await page.evaluate(() => cmMeals(todayStr()).length);
await page.evaluate(() => openFoodLog(todayStr(), 'com')); await page.waitForTimeout(200); await page.click('[data-fll="rep"]'); await page.click('[data-cmf]'); await page.waitForTimeout(300);
if (await page.evaluate(() => cmMeals(todayStr()).length) - before < 1) fail('repetir no registró');
// Deshacer
await page.click('#snack-act'); await page.waitForTimeout(200);
if (await page.evaluate(() => cmMeals(todayStr()).length) !== before) fail('deshacer');
// Registro: comidas de siempre en desayuno
await page.evaluate(() => openFoodLog(todayStr(), 'des')); await page.waitForTimeout(300); await page.click('[data-fll="rep"]');
const fast = await page.$$eval('[data-cmf]', x => x.map(y => y.textContent.trim().slice(0, 50)));
console.log('rapidas', fast); if (fast.length < 1) fail('faltan opciones rápidas');
await page.screenshot({ path: `out/v72-log-${W}.png` });
await page.click('[data-cmf]'); await page.waitForTimeout(300);
if (await page.evaluate(() => cmMeals(todayStr(), 'des').length) !== 2) fail('de siempre no registró 2');
// Sin culpa: comer de más
await page.evaluate(() => { const e = day(todayStr()); e.meals.push({ name: 'Pizza', p: 40, c: 300, f: 120, s: 0, kcal: 4000, slot: 'cen', t: Date.now() }); saveData(); nutTab = 'hoy'; renderFood(); });
await page.waitForTimeout(300);
const txt = await page.textContent('#view-food');
if (/por encima/.test(txt)) fail('sigue "por encima"'); if (!/sobre tu meta/.test(txt) || !/no cambia tu progreso/.test(txt)) fail('falta mensaje neutral');
const col = await page.evaluate(() => { const b = document.querySelector('.nu-dash-top b'); return b && getComputedStyle(b).color === getComputedStyle(b.parentElement).color; });
if (!col) fail('color de alerta');
await page.screenshot({ path: `out/v72-over-${W}.png` });
console.log('ERRORS', JSON.stringify(errs)); await b.close();
