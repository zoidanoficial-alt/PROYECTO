import { chromium } from 'playwright';
// 48.4 · CBum natural 5 días con 4 etapas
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

// Todos los candidatos existen en el catálogo
const missing = await page.evaluate(() => CN_DAYS.flatMap(d => d.ex.flatMap(s => s.c)).filter(n => !EX[n]));
console.log('faltan', JSON.stringify(missing)); if (missing.length) fail('ejercicios que no existen: ' + missing.join(', '));
const before = await page.evaluate(() => { aiApply({ goal: 'masa', days: 4, min: 60, level: 'intermedio' }); return DB.plan.slice(); });

/* 1. Desde Rutinas de atletas → instalar en volumen */
await page.evaluate(() => openAthletes()); await page.waitForTimeout(150);
const a = await page.$('#cn-a'); if (!a) fail('sin CBum natural en atletas'); else { await a.click(); await page.waitForTimeout(150); }
await page.click('[data-cnst="vol"]'); await page.waitForTimeout(100);
await page.screenshot({ path: `out/v78-sheet-${W}.png` });
await page.click('#cn-go'); await page.waitForTimeout(250);
const s1 = await page.evaluate(() => { const ws = DB.workouts.filter(w => w.cbn); return { n: ws.length, plan: DB.plan.map(id => (workoutById(id) || {}).cbn || null), st: DB.profile.cbn.stage, name: DB.profile.customName, saved: (DB.profile.myRoutines || []).length, fst: ws.map(w => w.ex.filter(e => /FST/.test(e[2])).map(e => e[1])[0]), act: cnActive(), ws: cnWeekSets('vol') }; });
console.log('instalada', JSON.stringify(s1));
if (s1.n !== 5 || s1.plan.filter(Boolean).length !== 5 || s1.st !== 'vol' || !s1.act) fail('no instaló 5 días');
if (s1.fst.filter(Boolean).join() !== '7') fail('70.0: un solo FST-7 de 7 series por semana: ' + s1.fst);
if (!s1.saved) fail('no guardó la rutina anterior');
if (!(s1.ws.pecho >= 14 && s1.ws.espalda >= 14 && s1.ws.pierna >= 12)) fail('series semanales bajas');
if (!await page.$('.cn-on')) fail('la hoja no dice que la usas');

/* 2. Etapas: definición (básicos igual, accesorios −1, FST 5), pico, mantenimiento */
const st = await page.evaluate(() => {
  const d1 = () => DB.workouts.find(w => w.cbn === 1).ex.map(e => e[1]);
  const vol = d1(); cnApplyStage('def', true); const def = d1(); cnApplyStage('pico', true); const pico = d1(); const picoR = DB.workouts.find(w => w.cbn === 1).ex[0][2]; cnApplyStage('mant', true); const mant = d1(); cnApplyStage('vol', true);
  return { vol, def, pico, picoR, mant, back: d1() };
});
console.log('etapas', JSON.stringify(st));
if (st.def.join() !== '4,3,3,3,3,5') fail('71.0: en déficit solo baja el FST-7: ' + st.def);
if (st.pico.join() !== '2,2,2,2,2,4' || !/sin fallo/.test(st.picoR)) fail('semana pico mal');
if (st.mant.join() !== '3,3,2,2,2,4') fail('mantenimiento mal');
if (st.back.join() !== st.vol.join()) fail('volver a volumen no regresa');

/* 3. Cambio de ejercicio del usuario se respeta al cambiar etapa */
const sw = await page.evaluate(() => { const w = DB.workouts.find(w => w.cbn === 1); w.ex[0] = ['Press inclinado con barra'].concat(w.ex[0].slice(1)); cnApplyStage('def', true); const r = DB.workouts.find(w => w.cbn === 1).ex[0]; cnApplyStage('vol', true); return r; });
if (sw[0] !== 'Press inclinado con barra' || sw[1] !== 4) fail('no respetó el ejercicio cambiado');

/* 4. La temporada mueve la etapa */
await page.evaluate(() => closeModal(true));
const tp = await page.evaluate(() => { tpEnable('fisico', 'volumen'); tpSetPhase('definicion', 'prueba'); return DB.profile.cbn.stage; });
if (tp !== 'def') fail('la temporada no cambió la etapa a definición');
const rf = await page.evaluate(() => { const pl = planState(); pl.ai = { at: addDays(todayStr(), -40), block: 1, sess: -10 }; pl.goal = 'masa'; return { r: aiMaybeRefresh(pl), still: cnActive() }; });
if (rf.r || !rf.still) fail('el coach reemplazó el CBum natural');

/* 5. Sesión con aviso FST-7 */
await page.evaluate(() => { DB.profile.cbn.fst = [2]; cnApplyStage('vol', true); const id = DB.workouts.find(w => w.cbn === 3).id; startSession('custom', null, id); showTab('train'); renderTrain(); }); await page.waitForTimeout(300); await clean();
const f = await page.$eval('.cn-fst summary', x => x.textContent).catch(() => null);
console.log('fst', f); if (!f || !/Extensión de cuádriceps/.test(f)) fail('sin aviso FST-7 en la sesión');
await page.screenshot({ path: `out/v78-session-${W}.png` });
await page.evaluate(() => { const s = activeSession(); DB.sessions = DB.sessions.filter(x => x.id !== s.id); DB.active = null; saveData(); });

/* 6. Entradas: método CBum y temporada; atrás */
await page.evaluate(() => openCbMethod()); await page.waitForTimeout(150);
if (!await page.$('#cn-m')) fail('sin CBum natural en el método'); else { await page.click('#cn-m'); await page.waitForTimeout(150); await page.evaluate(() => window.onAndroidBack()); await page.waitForTimeout(150); if (!await page.$('#cn-m')) fail('atrás no volvió al método'); }
await page.evaluate(() => { closeModal(true); openTp(); }); await page.waitForTimeout(150);
if (!await page.$('#cn-t')) fail('sin CBum natural en temporada');
await page.evaluate(() => closeModal(true));

/* 7. Deshacer la instalación regresa la rutina anterior */
const un = await page.evaluate(() => { DB.workouts = DB.workouts.filter(w => !w.cbn); DB.plan = Array(7).fill(null); cnInstall('vol'); const b = document.querySelector('#snack button, .snack button'); if (b) b.click(); return { act: cnActive(), btn: !!b }; });
console.log('deshacer', JSON.stringify(un)); if (!un.btn || un.act) fail('deshacer no funcionó');
const ovf = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1); if (ovf) fail('desborde horizontal');
console.log('ERRORS', JSON.stringify(errs));
await b.close();
