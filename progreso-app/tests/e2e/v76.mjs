import { chromium } from 'playwright';
// 48.2 · Cerebro de temporada + potencial natural + método CBum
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

// Rutina del coach (4 días) e historial: pecho sube, espalda baja
await page.evaluate(() => {
  const pl = planState(); pl.level = 'intermedio'; pl.goal = 'masa'; pl.days = 4; pl.min = 60;
  aiApply({ goal: 'masa', days: 4, min: 60, level: 'intermedio' });
  const t = todayStr(), add = (ex, w, r, d) => DB.lifts.push({ id: uid(), ex, w, r, rir: 2, sid: 'h' + d, date: addDays(t, -d), t: Date.now() - d * 864e5 });
  [40, 33, 26].forEach(d => { add('Press banca con barra', 80, 8, d); add('Remo con barra', 70, 8, d); });
  [12, 5].forEach(d => { add('Press banca con barra', 85, 8, d); add('Remo con barra', 62, 8, d); });
  saveData();
});

/* 1. Progreso → tarjeta apagada → configurar físico en volumen */
await page.evaluate(() => showTab('progress')); await page.waitForTimeout(400); await clean();
if (!await page.$('#view-progress .tp-card.off')) fail('sin tarjeta para activar la temporada');
await page.click('#view-progress .tp-card'); await page.waitForTimeout(250);
if (!await page.$('[data-tpgoal="fisico"]')) fail('no abrió la configuración');
await page.click('[data-tpstart="volumen"]'); await page.click('#tp-ok'); await page.waitForTimeout(300);
const s1 = await page.evaluate(() => ({ tp: DB.profile.tp, nut: DB.nutri && DB.nutri.mode, pecho: WEEKLY_TARGET.pecho, tgt: tpTarget('pecho'), ramp: tpRampNow(), h: document.querySelector('#modal .tp-hero b')?.textContent }));
console.log('activa', JSON.stringify({ ph: s1.tp.phase, nut: s1.nut, pecho: s1.pecho, ramp: s1.ramp, h: s1.h }));
if (!s1.tp || s1.tp.phase !== 'volumen' || s1.nut !== 'volumen') fail('no activó volumen');
if (s1.ramp !== 12 || s1.pecho !== 12) fail('meta semana 1 intermedio ≠ 12');
const dec = await page.$$eval('#modal .tp-dec b', x => x.map(e => e.textContent));
console.log('decisiones', dec);
if (!dec.some(d => /Fuerza subiendo/.test(d))) fail('no detectó fuerza subiendo');
if (!dec.some(d => /Fuerza bajando/.test(d))) fail('no detectó fuerza bajando');
await page.screenshot({ path: `out/v76-sheet-${W}.png` });
await page.evaluate(() => closeModal(true));

/* 2. Rampa: semana 4 → 18 series; la sesión suma series a lo que va bajo */
const sess = await page.evaluate(() => {
  DB.profile.tp.blockStart = addDays(weekKey(todayStr()), -21); saveData(); tpSync();
  const P = tpPlanned(), wid = DB.plan.find(Boolean);
  startSession('custom', null, wid); const s = activeSession();
  const base = s.base.map(e => e[1]), now = sessionExercises(s).map(e => e[1]);
  return { ramp: tpRampNow(), planned: P.by, tpx: s.tpx, why: s.tpWhy, base, now, wk: tpWeek().wk };
});
console.log('sesión', JSON.stringify(sess));
if (sess.ramp !== 18) fail('semana 4 no sube a 18');
if (!sess.tpx || !Object.keys(sess.tpx).length) fail('no sumó series');
if (!sess.now.some((n, i) => n > sess.base[i])) fail('sessionExercises sin series extra');
if (sess.now.some((n, i) => n - sess.base[i] > 2)) fail('más de 2 series extra en un ejercicio');
await page.evaluate(() => { showTab('train'); renderTrain(); }); await page.waitForTimeout(300); await clean();
const banner = await page.$eval('.tp-sess', x => x.textContent).catch(() => null);
console.log('aviso', banner); if (!banner || !/ajustó/.test(banner)) fail('sin aviso de ajuste en la sesión');
await page.screenshot({ path: `out/v76-session-${W}.png` });
await page.evaluate(() => { const s = activeSession(); DB.sessions = DB.sessions.filter(x => x.id !== s.id); DB.active = null; saveData(); });

/* 3. Semana 5: descarga solo si hay cansancio (52.0); luego bloque 2 */
const dl = await page.evaluate(() => { DB.profile.tp.blockStart = addDays(weekKey(todayStr()), -28); delete DB.profile.dlw; DB.profile.dlwHist = []; for (let i = 0; i < 4; i++) { const d = addDays(todayStr(), -i); DB.days[d] = Object.assign(DB.days[d] || {}, { rec: { sleepH: 5, energy: 2 }, pain: ['hombro'] }); } saveData(); tpTick(); const ask = !DB.profile.dlw && fiProposals().some(x => x.k === 'deload'); dlwStart('vol', []); for (let i = 0; i < 4; i++) { const e = DB.days[addDays(todayStr(), -i)]; delete e.rec; delete e.pain; } saveData(); return { dlw: ask, ramp: tpRampNow(), wk: tpWeek().wk }; });
console.log('descarga', JSON.stringify(dl)); if (!dl.dlw || dl.wk !== 5) fail('no programó la descarga en semana 5');
const sd = await page.evaluate(() => { const wid = DB.plan.find(Boolean); startSession('custom', null, wid); const s = activeSession(); const r = { tpx: s.tpx || null }; DB.sessions = DB.sessions.filter(x => x.id !== s.id); DB.active = null; saveData(); return r; });
if (sd.tpx) fail('sumó series en descarga');
const b2 = await page.evaluate(() => { delete DB.profile.dlw; DB.profile.tp.blockStart = addDays(weekKey(todayStr()), -35); tpTick(); return { block: DB.profile.tp.block, wk: tpWeek().wk, ramp: tpRampNow() }; });
console.log('bloque 2', JSON.stringify(b2)); if (b2.block !== 2 || b2.wk !== 1 || b2.ramp !== 14) fail('bloque 2 no arranca en 14');

/* 4. Propuesta: 13 semanas de volumen y cintura +5 cm → definición */
await page.evaluate(() => { const t = todayStr(); DB.profile.tp.start = addDays(t, -91); DB.measures = [{ id: uid(), date: addDays(t, -90), waist: 82 }, { id: uid(), date: addDays(t, -2), waist: 87.5, arm: 38 }]; saveData(); });
const rv = await page.evaluate(() => tpReview());
console.log('revisión', JSON.stringify(rv)); if (!rv || rv.to !== 'definicion') fail('no propone definición');
await page.evaluate(() => openTp()); await page.waitForTimeout(200);
await page.click('#tp-go'); await page.waitForTimeout(300); await clean();
const s4 = await page.evaluate(() => ({ ph: DB.profile.tp.phase, nut: DB.nutri.mode, phase: DB.profile.phase, last: DB.profile.tp.last, ramp: tpRampNow(), hist: DB.profile.tp.hist.length }));
console.log('definición', JSON.stringify(s4));
if (s4.ph !== 'definicion' || s4.nut !== 'definicion' || s4.phase !== 'definicion') fail('no cambió a definición');
if (!(s4.ramp >= 10 && s4.ramp <= 20)) fail('71.0: la definición empieza con tus series: ' + s4.ramp);
const rules = await page.$$eval('#modal .tp-rules b', x => x.map(e => e.textContent));
if (!rules.includes('Pesos pesados') || !rules.includes('Hambre')) fail('faltan reglas de definición');
await page.evaluate(() => closeModal(true));

/* 5. CBum: en definición no bajes a pesos ligeros */
const light = await page.evaluate(() => {
  const wid = DB.plan.find(Boolean); startSession('custom', null, wid); const s = activeSession();
  const set = { id: uid(), ex: 'Press banca con barra', w: 60, r: 8, sid: s.id, date: todayStr(), t: Date.now() }; DB.lifts.push(set);
  checkSetRecords(set); const r = { light: !!s.tpLight, toast: (document.querySelector('#toast') || {}).textContent || '' };
  DB.sessions = DB.sessions.filter(x => x.id !== s.id); DB.lifts = DB.lifts.filter(l => l.id !== set.id); DB.active = null; saveData(); return r;
});
console.log('pesos ligeros', JSON.stringify(light)); if (!light.light) fail('no avisó de pesos ligeros');

/* 6. Potencial natural (tabla del PDF) + brazo + tríceps sobre la cabeza */
const pot = await page.evaluate(() => ({ lbm: potLbm(178, 17.8, 22.4, 10), big: potLbm(185, 19, 24, 10), arm: potArm(178, 17.8), ff: potFfmi(potLbm(178, 17.8, 22.4, 10), 178) }));
console.log('potencial', JSON.stringify(pot));
if (Math.abs(pot.lbm - 81.0) > 0.4 || Math.abs(pot.big - 88.8) > 0.5) fail('masa magra no coincide con la tabla');
if (!(pot.arm.hi > 43 && pot.arm.hi < 46 && pot.arm.lo > 40)) fail('brazo estimado fuera de 41–45');
await page.evaluate(() => { const w = DB.workouts.find(w => DB.plan.includes(w.id) && w.ex.some(e => exInfo(e[0]).g === 'triceps')); if (w) w.ex = w.ex.map(e => exInfo(e[0]).g === 'triceps' ? ['Extensión de tríceps en polea'].concat(e.slice(1)) : e); saveData(); openPotential(); });
await page.waitForTimeout(150);
await page.fill('#pt-h', '178'); await page.fill('#pt-w', '17.8'); await page.fill('#pt-a', '22.4'); await page.click('#pt-calc'); await page.waitForTimeout(200);
const potTxt = await page.$eval('#modal', x => x.textContent);
if (!/81[,.]0 kg/.test(potTxt)) fail('la hoja no muestra 81.0 kg');
if (!/50 cm/.test(potTxt)) fail('sin explicación de 50 cm');
await page.screenshot({ path: `out/v76-pot-${W}.png`, fullPage: false });
const sw = await page.$('#pt-swap'); if (!sw) fail('no ofrece tríceps sobre la cabeza');
else { await sw.click(); await page.waitForTimeout(200); const ok = await page.evaluate(() => potTricepsCheck().ok); if (!ok) fail('no cambió a tríceps sobre la cabeza'); }
await page.evaluate(() => closeModal(true));

/* 7. Medallas de brazo en la vitrina de bíceps */
const arm = await page.evaluate(() => { medalScan({ silent: true }); return { got: !!mdState().got['arm-38'], no: !!mdState().got['arm-39'], inB: vtData().by.biceps.some(m => m.id === 'arm-38'), inT: vtData().by.triceps.some(m => m.id === 'arm-38') }; });
console.log('brazo', JSON.stringify(arm)); if (!arm.got || arm.no || !arm.inB || !arm.inT) fail('medallas de brazo mal');

/* 8. Método de CBum desde Rutinas de atletas */
await page.evaluate(() => openAthletes()); await page.waitForTimeout(150);
const cbm = await page.$('#cbm-open'); if (!cbm) fail('sin método CBum en atletas'); else { await cbm.click(); await page.waitForTimeout(150); }
const cbTxt = await page.$eval('#modal', x => x.textContent).catch(() => '');
if (!/3,559/.test(cbTxt) || !/Lo que no copias/.test(cbTxt)) fail('método CBum incompleto');
await page.screenshot({ path: `out/v76-cbum-${W}.png` });
await page.evaluate(() => window.onAndroidBack()); await page.waitForTimeout(150);
if (!await page.$('#cbm-open')) fail('atrás desde CBum no volvió a atletas');
await page.evaluate(() => closeModal(true));

/* 9. Tarjeta en Entrenar y Progreso; HYROX */
await page.evaluate(() => { showTab('train'); }); await page.waitForTimeout(300); await clean();
if (!await page.$('#view-train .tp-card')) fail('sin tarjeta en Entrenar');
await page.screenshot({ path: `out/v76-train-${W}.png` });
await page.evaluate(() => { tpEnable('hyrox'); hx().profile = Object.assign(hx().profile || {}, { date: addDays(todayStr(), 30) }); saveData(); showTab('progress'); }); await page.waitForTimeout(300);
const hxc = await page.$eval('#view-progress .tp-card', x => x.textContent).catch(() => '');
console.log('hyrox', hxc.replace(/\s+/g, ' ').slice(0, 120)); if (!/Específico|Construcción/.test(hxc)) fail('HYROX sin fase por semanas');
const hxT = await page.evaluate(() => ({ pecho: WEEKLY_TARGET.pecho })); if (hxT.pecho > 10) fail('HYROX no deja las pesas en mantenimiento');
const ovf = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1); if (ovf) fail('desborde horizontal');
console.log('ERRORS', JSON.stringify(errs));
await b.close();
