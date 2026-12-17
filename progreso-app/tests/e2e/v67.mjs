import { chromium } from 'playwright';
// 47.2 · Press de hombro Hammer Strength en Tu Planet Fitness
const b = await chromium.launch(); const page = await (await b.newContext({ viewport: { width: 393, height: 852 } })).newPage();
const errs = []; page.on('pageerror', e => errs.push(e.message)); page.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
const fail = m => errs.push(m);
await page.addInitScript(() => { window.MP_DEFAULT_PLAN = 'gym'; });
await page.goto('http://127.0.0.1:8765/index.html');
await page.fill('#ob-name', 'Daniel'); for (let k = 0; k < 6; k++) await page.click('#ob-next');
await page.click('[data-ch="level|avanzado"]'); await page.click('#ob-next'); await page.waitForTimeout(900);
for (let i = 0; i < 4; i++) { const g = await page.$('#gd-next'); if (g && await g.isVisible()) await g.click(); }
await page.evaluate(() => { try { closeModal(true); } catch (e) {} document.getElementById('md-pop')?.remove(); });
const N = 'Press de hombro Hammer Strength';
const a = await page.evaluate(N => ({ gym: DB.profile.gym, ex: !!EX[N], miss: pfMissing(N), swap: pfSwapFor('Press militar con barra') }), N);
console.log(JSON.stringify(a));
if (a.gym !== 'pf' || !a.ex) fail('sin ejercicio');
if (!a.miss || a.swap === N) fail('se usa sin marcarla');
// Marcar "Sí" en la hoja Tu Planet Fitness
await page.evaluate(() => { showTab('more'); }); await page.waitForTimeout(300);
await page.evaluate(() => openPfSheet(() => {})); await page.waitForTimeout(300);
const btn = await page.$('[data-pf="hammersp"][data-v="si"]'); if (!btn) fail('no aparece en la hoja'); else { await btn.scrollIntoViewIfNeeded(); await btn.click(); }
await page.waitForTimeout(200);
const c = await page.evaluate(N => ({ mk: DB.profile.pfMachines.hammersp, miss: pfMissing(N), swap: pfSwapFor('Press militar con barra'), vis: (() => { const v = xvFind(N); return v && v.k; })() }), N);
console.log(JSON.stringify(c));
if (c.mk !== 'si' || c.miss) fail('no quedó disponible');
if (c.swap !== N) fail('no es el primer sustituto del press militar: ' + c.swap);
if (c.vis !== 'real' && c.vis !== 'fedb') console.log('visual', c.vis);
const img = await page.evaluate(N => exVisual(N), N);
if (!/Leverage_Shoulder_Press/.test(img)) fail('sin foto real');
console.log('ERRORS', JSON.stringify(errs));
await b.close();
