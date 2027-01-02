import { chromium } from 'playwright';
// 47.0 · Tu rutina viene armada y es tuya: editar es lo principal; IA y rutinas listas, opciones
const b = await chromium.launch(); const page = await (await b.newContext({ viewport: { width: 393, height: 852 } })).newPage();
const errs = []; page.on('pageerror', e => errs.push(e.message)); page.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
const fail = m => errs.push(m);
await page.addInitScript(() => { window.MP_DEFAULT_PLAN = 'gym'; });
await page.goto('http://127.0.0.1:8765/index.html');
await page.fill('#ob-name', 'Daniel'); for (let k = 0; k < 6; k++) await page.click('#ob-next');
await page.click('[data-ch="level|avanzado"]'); await page.click('#ob-next'); await page.waitForTimeout(900);
for (let i = 0; i < 4; i++) { const g = await page.$('#gd-next'); if (g && await g.isVisible()) await g.click(); }
await page.evaluate(() => { try { closeModal(true); } catch (e) {} document.getElementById('md-pop')?.remove(); });
await page.click('#tabs [data-tab=train]'); await page.waitForTimeout(400);
const st = await page.evaluate(() => ({ r: DB.profile.routine, n: DB.workouts.length, name: DB.profile.customName, from: DB.profile.mrFrom, card: !!document.querySelector('#view-train .mr-card'),
  order: [...document.querySelectorAll('#view-train .card')].slice(0, 2).map(c => c.className), aiHidden: (() => { const a = document.querySelector('#pn-ai-go'); return !a || a.closest('.pn-ai-card').hidden; })(), chips: document.querySelectorAll('.mr-card [data-rday]').length }));
console.log(JSON.stringify(st));
if (st.r !== 'custom' || !st.n || !st.card) fail('no quedó como tu rutina');
if (!st.order[1] || !st.order[1].includes('mr-card')) fail('tarjeta no va después del plan de hoy');
if (!st.aiHidden) fail('Coach IA "Crear" sigue suelto');
if (st.chips !== 7) fail('chips ' + st.chips);
// Editar mi semana abre el gestor
await page.click('#rc-edit'); await page.waitForTimeout(200); if (!await page.$('.mr')) fail('editar no abrió'); await page.evaluate(() => closeModal(true));
// Rutinas listas abre la galería
await page.click('#rc-change'); await page.waitForTimeout(200); if (!await page.$('#rg-wizard')) fail('rutinas listas'); await page.evaluate(() => closeModal(true));
// Que la IA la arme abre el asistente de IA
await page.click('#rc-ai'); await page.waitForTimeout(300);
if (!await page.evaluate(() => typeof planWz !== 'undefined' && !!planWz)) fail('IA no abrió');
await page.evaluate(() => { planWz = null; renderTrain(); });
// día de descanso: poner un entreno abre el editor con ese día marcado
const rest = await page.evaluate(() => DB.plan.findIndex(x => !x));
await page.click(`.mr-card [data-rday="${rest}"]`); await page.waitForTimeout(200);
await page.click('#dp-free'); await page.click('[data-dpg="completo"]'); await page.waitForTimeout(200); await page.click('[data-p2]'); await page.click('#p2-done'); await page.waitForTimeout(200);
const ed = await page.evaluate(() => !!document.querySelector('#wo-name') && !document.querySelector('.wo-days') && /Solo este día/.test(document.querySelector('.fd-rep').textContent));   // 75.0: el entreno es solo de esa fecha
if (!ed) fail('descanso → editor del día');
await page.evaluate(() => closeModal(true));
// no se vuelve a convertir: elegir una de la app "tal cual" se respeta
await page.evaluate(() => { useRoutine(Object.keys(ROUTINES)[0]); renderTrain(); });
if (await page.evaluate(() => DB.profile.routine) === 'custom') fail('forzó conversión otra vez');
if (!await page.$('#view-train .routine-card #rc-edit')) fail('tarjeta de rutina de la app');
console.log('ERRORS', JSON.stringify(errs));
await b.close();
