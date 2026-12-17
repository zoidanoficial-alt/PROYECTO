import { chromium } from 'playwright';
import fs from 'node:fs';
// 47.3 · Catálogo completo de polea + remo Hammer Strength
const b = await chromium.launch(); const page = await (await b.newContext({ viewport: { width: 393, height: 852 } })).newPage();
const errs = []; page.on('pageerror', e => errs.push(e.message)); page.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
const fail = m => errs.push(m);
await page.addInitScript(() => { window.MP_DEFAULT_PLAN = 'gym'; });
await page.goto('http://127.0.0.1:8765/index.html');
await page.fill('#ob-name', 'Daniel'); for (let k = 0; k < 6; k++) await page.click('#ob-next');
await page.click('[data-ch="level|avanzado"]'); await page.click('#ob-next'); await page.waitForTimeout(900);
for (let i = 0; i < 4; i++) { const g = await page.$('#gd-next'); if (g && await g.isVisible()) await g.click(); }
await page.evaluate(() => { try { closeModal(true); } catch (e) {} document.getElementById('md-pop')?.remove(); });
const r = await page.evaluate(() => {
  const cab = Object.keys(EX).filter(n => EX[n].e === 'polea');
  const byG = {}; cab.forEach(n => byG[EX[n].g] = (byG[EX[n].g] || 0) + 1);
  const noHow = POLEA_EX.map(x => x[0]).filter(n => !(HOWTO_EX[n] || HOWTO[EX[n].p]));
  const noMus = POLEA_EX.map(x => x[0]).filter(n => !MUSCLES[EX[n].p]);
  const photos = POLEA_EX.filter(x => x[5]).map(x => x[5]);
  return { n: cab.length, byG, noHow, noMus, photos, own: POLEA_EX.length, ok: POLEA_EX.every(x => okForMe(x[0]) || x[0] === 'Remo Hammer Strength'), row: pfSwapFor('Remo con barra') };
});
console.log(JSON.stringify({ ...r, photos: r.photos.length }));
if (r.n < 70) fail('pocos de polea ' + r.n);
if (r.noHow.length) fail('sin pasos ' + r.noHow);
if (r.noMus.length) fail('sin músculos ' + r.noMus);
const miss = r.photos.filter(id => !fs.existsSync(`../../../assets/www/img/ex/${id}-0.jpg`) || !fs.existsSync(`../../../assets/www/img/ex/${id}-1.jpg`));
if (miss.length) fail('faltan fotos ' + miss);
if (!r.ok) fail('alguno no disponible en PF');
if (r.row === 'Remo Hammer Strength') fail('remo Hammer sin marcar');
// marcar el remo Hammer Strength
await page.evaluate(() => openPfSheet(() => {})); await page.waitForTimeout(300);
const btn = await page.$('[data-pf="hammerrow"][data-v="si"]'); if (!btn) fail('remo no aparece en la hoja'); else { await btn.scrollIntoViewIfNeeded(); await btn.click(); }
if (await page.evaluate(() => pfSwapFor('Remo con barra')) !== 'Remo Hammer Strength') fail('remo Hammer no es el sustituto');
await page.evaluate(() => closeModal(true));
// la ficha del ejercicio del video abre con su foto y los pasos
await page.evaluate(() => techniqueSheet('Cruce inverso en polea (deltoide posterior)')); await page.waitForTimeout(300);
const tq = await page.evaluate(() => ({ img: !!document.querySelector('.tq-media img[src*="Cable_Rear_Delt_Fly"]'), txt: document.querySelector('#modal')?.innerText || document.body.innerText }));
if (!tq.img) fail('ficha sin foto');
if (!/mano derecha agarra la polea izquierda/.test(tq.txt)) fail('ficha sin pasos propios');
await page.evaluate(() => closeModal(true));
// el buscador filtra por equipo: Polea
await page.evaluate(() => openExercisePicker()); await page.waitForTimeout(300);
await page.selectOption('#pk-e', 'polea'); await page.waitForTimeout(200);
const lib = await page.evaluate(() => ({ n: document.querySelectorAll('#pk-list [data-pick]').length, all: [...document.querySelectorAll('#pk-list [data-pick]')].every(b => EX[b.dataset.pick].e === 'polea') }));
console.log('filtro polea:', JSON.stringify(lib));
if (lib.n < 70 || !lib.all) fail('filtro polea ' + JSON.stringify(lib));
await page.selectOption('#pk-e', 'all'); await page.fill('#pk-q', 'cable'); await page.waitForTimeout(200);
if (await page.evaluate(() => document.querySelectorAll('#pk-list [data-pick]').length) < 70) fail('buscar "cable"');
await page.fill('#pk-q', ''); await page.selectOption('#pk-e', 'polea'); await page.waitForTimeout(200);
await page.screenshot({ path: 'lib-polea.png' });
console.log('ERRORS', JSON.stringify(errs));
await b.close();
