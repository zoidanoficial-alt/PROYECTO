import { chromium } from 'playwright';
// 47.9 · Calistenia en Planet Fitness: elegir disciplina, prueba de nivel, rutina, escalera, subir, volver a gym
const W = Number(process.argv[2]) || 393;
const b = await chromium.launch(); const page = await (await b.newContext({ viewport: { width: W, height: 852 } })).newPage();
const errs = []; page.on('pageerror', e => errs.push(e.message)); page.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
const fail = m => errs.push(m);
await page.addInitScript(() => { window.MP_DEFAULT_PLAN = 'gym'; });
await page.goto('http://127.0.0.1:8765/index.html');
await page.fill('#ob-name', 'Dan'); for (let k = 0; k < 6; k++) await page.click('#ob-next');
await page.click('[data-ch="level|avanzado"]'); await page.click('#ob-next'); await page.waitForTimeout(900);
for (let i = 0; i < 4; i++) { const g = await page.$('#gd-next'); if (g && await g.isVisible()) await g.click(); }
await page.evaluate(() => { try { closeModal(true); } catch (e) {} document.querySelectorAll('#md-pop,.md-pop,.zelda,.zl-scene').forEach(e => e.remove()); });
// Rutina de gym previa para comprobar que vuelve
const prev = await page.evaluate(() => { DB.profile.gym = 'pf'; DB.profile.equip = GYM_PRESETS.pf.equip.slice(); const w = { id: uid(), name: 'Mi pecho', ex: [['Lagartijas', 3, '8–12', 90]] }; DB.workouts.push(w); DB.plan = [w.id, null, null, null, null, null, null]; DB.profile.routine = 'custom'; saveData(); return w.id; });
await page.click('#tabs [data-tab=train]'); await page.waitForTimeout(400);
await page.click('#pn-change'); await page.waitForTimeout(300);
if (!await page.$('[data-dq=cali]')) fail('sin opción Calistenia');
await page.click('[data-dq=cali]'); await page.waitForTimeout(400);
if (!await page.$('.cl-setup')) fail('sin prueba de nivel');
await page.screenshot({ path: `out/v73-setup-${W}.png` });
if (!await page.$eval('#cl-go', x => x.disabled)) fail('botón activo sin respuestas');
await page.click('[data-cq=days] [data-cv="3"]');
await page.click('[data-cq=push] [data-cv="1"]');
await page.click('[data-cq=pull] [data-cv="0"]');
await page.click('[data-cq=legs] [data-cv="1"]');
await page.click('#cl-go'); await page.waitForTimeout(500);
const st = await page.evaluate(() => ({ disc: planState().disc, cali: DB.profile.cali && DB.profile.cali.step, n: DB.workouts.filter(w => w.cali).length, plan: DB.plan.filter(Boolean).length, names: DB.workouts.filter(w => w.cali).map(w => w.ex.map(e => e[0])) }));
console.log('state', JSON.stringify(st));
if (st.disc !== 'cali' || st.n !== 3 || st.plan !== 3) fail('rutina no instalada');
if (!st.names.flat().includes('Lagartijas')) fail('nivel de lagartijas no aplicado');
await page.evaluate(() => document.querySelectorAll('#md-pop,.md-pop,.zelda,.zl-scene').forEach(e => e.remove()));
if (!await page.$('.cl-card .cl-row')) fail('sin escalera');
if (await page.$('.pn-ai-card')) fail('aparece Coach IA en calistenia');
const head = await page.$eval('.pn-head b', x => x.textContent); if (head !== 'Calistenia') fail('cabecera ' + head);
await page.screenshot({ path: `out/v73-train-${W}.png`, fullPage: true });
// Domina las lagartijas: 2 sesiones con todas las series en 15
await page.evaluate(() => { const t = todayStr(); ['s1', 's2'].forEach((sid, k) => { for (let i = 0; i < 3; i++) DB.lifts.push({ id: uid(), ex: 'Lagartijas', w: 0, r: 15, sid, date: t, t: Date.now() + k * 10 + i }); }); saveData(); renderTrain(); });
await page.waitForTimeout(300);
if (!await page.$('.cl-row.ready [data-cup=eh]')) fail('no detecta que ya domina');
await page.click('[data-cup=eh]'); await page.waitForTimeout(300);
const up = await page.evaluate(() => ({ s: DB.profile.cali.step.eh, has: DB.workouts.filter(w => w.cali).some(w => w.ex.some(e => e[0] === 'Lagartijas declinadas (pies en banco)')) }));
if (up.s !== 2 || !up.has) fail('no subió de escalón ' + JSON.stringify(up));
// Empezar el entreno de hoy funciona con ejercicios de calistenia
const ok = await page.evaluate(() => { const w = DB.workouts.find(x => x.cali); startSession('custom', null, w.id); const s = activeSession(); const r = s && sessionExercises(s).length; return r; });
if (!ok) fail('no arranca sesión');
await page.waitForTimeout(300); await page.evaluate(() => document.querySelectorAll('#md-pop,.md-pop,.zelda,.zl-scene').forEach(e => e.remove()));
await page.screenshot({ path: `out/v73-sess-${W}.png` });
await page.evaluate(() => { const s = activeSession(); DB.sessions = DB.sessions.filter(x => x !== s && x.id !== s.id); DB.active = null; saveData(); renderTrain(); });
// 5 días
await page.evaluate(() => { caliInstall(5, DB.profile.cali.step); renderTrain(); });
const five = await page.evaluate(() => ({ n: DB.workouts.filter(w => w.cali).length, tec: DB.workouts.some(w => w.cali === 'tec' && w.ex.every(e => e[2] === 'mitad de tu máx')) }));
if (five.n !== 5 || !five.tec) fail('plan 5 días ' + JSON.stringify(five));
// Volver a gimnasio regresa la rutina anterior
await page.click('#pn-change'); await page.waitForTimeout(300);
await page.click('[data-dq=gym]'); await page.waitForTimeout(400);
const back = await page.evaluate(prev => ({ disc: planState().disc, plan0: DB.plan[0] === prev, cali: DB.workouts.filter(w => w.cali).length, st: !!DB.profile.cali }), prev);
console.log('back', JSON.stringify(back));
if (back.disc !== 'gym' || !back.plan0 || back.cali || back.st) fail('no restauró gym');
console.log('ERRORS', JSON.stringify(errs));
await b.close();
