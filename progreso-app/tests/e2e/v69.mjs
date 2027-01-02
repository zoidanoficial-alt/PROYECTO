import { chromium } from 'playwright';
// 47.4 · Dietas de película en Comida
const W = Number(process.argv[2]) || 393, FS = Number(process.argv[3]) || 1;
const b = await chromium.launch(); const page = await (await b.newContext({ viewport: { width: W, height: 852 } })).newPage();
const errs = []; page.on('pageerror', e => errs.push(e.message)); page.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
const fail = m => errs.push(m);
await page.addInitScript(() => { window.MP_DEFAULT_PLAN = 'gym'; });
await page.goto('http://127.0.0.1:8765/index.html');
await page.fill('#ob-name', 'Daniel'); for (let k = 0; k < 6; k++) await page.click('#ob-next');
await page.click('[data-ch="level|avanzado"]'); await page.click('#ob-next'); await page.waitForTimeout(900);
for (let i = 0; i < 4; i++) { const g = await page.$('#gd-next'); if (g && await g.isVisible()) await g.click(); }
await page.evaluate(() => { try { closeModal(true); } catch (e) {} document.getElementById('md-pop')?.remove(); });
await page.click('#tabs [data-tab=food]'); await page.waitForTimeout(400);
if (!await page.$('#view-food #cd-open')) fail('no aparece en Comida · Hoy');
await page.evaluate(() => { nutTab = 'plan'; renderFood(); }); await page.waitForTimeout(200);
if (!await page.$('#view-food #cd-open')) fail('no aparece en Plan');
await page.click('#view-food #cd-open'); await page.waitForTimeout(300);
const all = await page.evaluate(() => CD.map(a => ({ id: a.id, moms: Object.keys(a.menu).join(','), bad: CD_MOM.flatMap(([k]) => a.menu[k].i.filter(([id]) => !NF_BY[id]).map(x => x[0])), kcal: Math.round(cdDayMac(a).kcal) })));
console.log(JSON.stringify(all));
all.forEach(a => { if (a.moms !== 'des,ent,com,entr,cen') fail(a.id + ' momentos ' + a.moms); if (a.bad.length) fail(a.id + ' ingredientes ' + a.bad); if (a.kcal < 900) fail(a.id + ' kcal ' + a.kcal); });
const labels = await page.$$eval('#cd-root .cbk-mom', e => e.map(x => x.textContent));
if (labels.join('|') !== 'Desayuno|Entretiempo|Comida|Entrenamiento|Cena') fail('etiquetas ' + labels);
await page.screenshot({ path: `cd-${W}.png` });
// cada actor
for (const id of ['hemsworth', 'pitt', 'efron', 'holland']) { await page.click(`[data-cda="${id}"]`); await page.waitForTimeout(100); if (await page.$$eval('#cd-root [data-cdm]', e => e.length) !== 5) fail('5 comidas ' + id); }
if (!/no era sostenible|no era sostenible/.test(await page.evaluate(() => CD.find(a => a.id === 'efron').reglas.join(' ')))) fail('falta advertencia Efron');
// abrir el licuado de Hemsworth y registrarlo
await page.click('[data-cda="hemsworth"]'); await page.click('[data-cdm="ent"]'); await page.waitForTimeout(200);
const t = await page.evaluate(() => document.querySelector('#cd-root').innerText);
if (!/Tu porción/.test(t) || !/Reportado por la prensa/.test(t)) fail('detalle');
await page.click('#cd-log'); await page.waitForTimeout(300);
const fl = await page.evaluate(() => typeof FL !== 'undefined' ? JSON.stringify(FL).slice(0, 200) : document.querySelector('#modal')?.innerText.slice(0, 200));
console.log('registro:', fl);
const ovf = await page.evaluate(fs => { document.documentElement.style.fontSize = (16 * fs) + 'px'; return document.documentElement.scrollWidth > innerWidth + 1; }, FS);
if (ovf) fail('page-scroll');
// Aprende
await page.evaluate(() => { closeModal(true); nutTab = 'apr'; renderFood(); }); await page.waitForTimeout(300);
if (!await page.$('#np-t-cd')) fail('no está en Aprende');
console.log('ERRORS', JSON.stringify(errs));
await b.close();
