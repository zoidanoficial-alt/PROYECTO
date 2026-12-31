import { chromium } from 'playwright';
// 48.5 · Tu semana por etapas (cualquier rutina) + medalla siguiente en cada ejercicio
const W = Number(process.argv[2]) || 393;
const b = await chromium.launch(); const page = await (await b.newContext({ viewport: { width: W, height: 852 } })).newPage();
const errs = []; page.on('pageerror', e => errs.push(e.message)); page.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
const fail = m => errs.push(m);
const clean = () => page.evaluate(() => document.querySelectorAll('#md-pop,.md-pop,.zelda,.zl-scene').forEach(e => e.remove()));
await page.addInitScript(() => { window.MP_DEFAULT_PLAN = 'gym'; });
await page.goto('http://127.0.0.1:8765/index.html');
await page.fill('#ob-name', 'Dan'); for (let k = 0; k < 6; k++) await page.click('#ob-next');
await page.click('[data-ch="level|avanzado"]'); await page.click('#ob-next'); await page.waitForTimeout(900);
for (let i = 0; i < 4; i++) { const g = await page.$('#gd-next'); if (g && await g.isVisible()) await g.click(); }
await page.evaluate(() => { try { closeModal(true); } catch (e) {} }); await clean();

// Rutina del coach con press banca y un historial de 92.5 kg
await page.evaluate(() => {
  aiApply({ goal: 'masa', days: 4, min: 60, level: 'intermedio' });
  const w = DB.workouts.find(w => DB.plan.includes(w.id)); if (!w.ex.some(e => e[0] === 'Press banca con barra')) w.ex.unshift(['Press banca con barra', 4, '6–8', 150]);
  const t = todayStr(); [10, 5].forEach(d => DB.lifts.push({ id: uid(), ex: 'Press banca con barra', w: 92.5, r: 6, rir: 2, sid: 'h' + d, date: addDays(t, -d), t: Date.now() - d * 864e5 }));
  DB.lifts.push({ id: uid(), ex: 'Pec deck (aperturas en máquina)', w: 40, r: 14, rir: 1, sid: 'h5', date: addDays(t, -5), t: Date.now() });
  medalScan({ silent: true }); saveData();
});

/* 1. Medalla siguiente por ejercicio */
const mx = await page.evaluate(() => { mxReset(); return { bp: mxNext('Press banca con barra').map(r => [r.m.id, mxMiss(r)]), pec: mxNext('Pec deck (aperturas en máquina)').map(r => [r.m.id, mxMiss(r)]) }; });
console.log('medallas', JSON.stringify(mx));
if (!mx.bp.length || mx.bp[0][0] !== 'max-bp-100' || mx.bp[0][1] !== 'faltan 7.5 kg') fail('press banca: siguiente medalla no es 100 kg / faltan 7.5');
if (!mx.pec.length || !/^x[stu]-pec-deck/.test(mx.pec[0][0])) fail('pec deck sin medalla propia de reps');

/* 2. Entrenar → Tu semana por etapas */
await page.evaluate(() => showTab('train')); await page.waitForTimeout(300); await clean();
await page.click('[data-hdo]'); await page.waitForTimeout(250); const en = await page.$('#hd-st'); if (!en) fail('sin entrada en Entrenar'); else { await en.click(); await page.waitForTimeout(200); }
const lines = await page.$$eval('#modal .mx-line', x => x.length); if (lines < 3) fail('pocas líneas de medalla en la semana');
await page.screenshot({ path: `out/v79-stages-${W}.png` });
const ex0 = await page.evaluate(() => stPlanWorkouts().map(w => w.ex.map(e => e[1] + '|' + exInfo(e[0]).t)));
await page.click('[data-stk="def"]'); await page.waitForTimeout(100); await page.click('#st-go'); await page.waitForTimeout(250);
const def = await page.evaluate(() => ({ cur: stCur(), ex: stPlanWorkouts().map(w => w.ex.map(e => e[1] + '|' + exInfo(e[0]).t)) }));
let bad = 0; ex0.forEach((w, i) => w.forEach((x, j) => { const [s, t] = x.split('|'), n = Number(def.ex[i][j].split('|')[0]); if (n !== Number(s)) bad++;   // 71.0: al inicio, las mismas series
 }));
console.log('def', def.cur, bad); if (def.cur !== 'def' || bad) fail('definición no aplicó bien');
const pico = await page.evaluate(() => { stApply('pico', true); const r = stPlanWorkouts()[0].ex.map(e => [e[1], e[2]]); stApply('vol', true); return { r, back: stPlanWorkouts().map(w => w.ex.map(e => e[1] + '|' + exInfo(e[0]).t)) }; });
if (pico.r.some(([s, r]) => s > 2 || !/sin fallo/.test(r))) fail('semana pico mal');
if (JSON.stringify(pico.back) !== JSON.stringify(ex0)) fail('volver a volumen no regresa las series originales');

/* 3. Medalla desde la semana y regreso */
await page.evaluate(() => openStages()); await page.waitForTimeout(150);
await page.click('#modal .mx-line'); await page.waitForTimeout(150);
if (!await page.$('.md-detail')) fail('no abrió la medalla');
await page.evaluate(() => window.onAndroidBack()); await page.waitForTimeout(150);
if (!await page.$('[data-stk]')) fail('atrás desde la medalla no volvió a la semana');
await page.evaluate(() => closeModal(true));

/* 4. Temporada mueve la etapa; el coach conserva la etapa */
const tp = await page.evaluate(() => { stApply('vol', true); tpEnable('fisico', 'volumen'); tpSetPhase('definicion', 'prueba'); const a = stCur(); aiApply({ goal: 'masa', days: 4, min: 60, level: 'intermedio' }); return { a, b: stCur() }; });
console.log('temporada', JSON.stringify(tp)); if (tp.a !== 'def' || tp.b !== 'def') fail('la temporada o el coach no conservaron la etapa');

/* 5. Sesión: línea de medalla en cada ejercicio */
await page.evaluate(() => { const w = stPlanWorkouts()[0]; if (!w.ex.some(e => e[0] === 'Press banca con barra')) w.ex.unshift(['Press banca con barra', 4, '6–8', 150]); saveData(); startSession('custom', null, w.id); showTab('train'); renderTrain(); });
await page.waitForTimeout(300); await clean();
const sc = await page.evaluate(() => ({ cards: document.querySelectorAll('#view-train .ex-card').length, mx: [...document.querySelectorAll('#view-train .ex-card')].filter(c => c.querySelector('.mx')).length }));
console.log('sesión', JSON.stringify(sc)); if (!sc.cards || sc.mx !== sc.cards) fail('no todos los ejercicios de la sesión traen medalla');
await page.screenshot({ path: `out/v79-session-${W}.png` });
await page.click('#view-train .ex-card .mx-line'); await page.waitForTimeout(150);
if (!await page.$('.md-detail')) fail('tocar la línea no abrió la medalla'); await page.evaluate(() => closeModal(true));

/* 6. CBum natural también muestra medallas; Mis rutinas tiene la entrada */
await page.evaluate(() => { const s = activeSession(); DB.sessions = DB.sessions.filter(x => x.id !== s.id); DB.active = null; saveData(); openCbNat(); }); await page.waitForTimeout(150);
if (!await page.$('#modal .mx-line')) fail('CBum natural sin medallas');
await page.evaluate(() => { closeModal(true); openMyRoutines(); }); await page.waitForTimeout(150);
if (!await page.$('#st-mr')) fail('Mis rutinas sin entrada a etapas');
await page.evaluate(() => closeModal(true));
const ovf = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1); if (ovf) fail('desborde horizontal');
console.log('ERRORS', JSON.stringify(errs));
await b.close();
