import { chromium } from 'playwright';
// 48.0 · Carga y descarga: semana de descarga por señales, días altos en definición, salida por pasos, guía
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

/* ---- 1. Sin señales: no hay tarjeta. Con 1 señal: aviso suave. Con 2+: propuesta. ---- */
await page.click('#tabs [data-tab=train]'); await page.waitForTimeout(400);
if (await page.$('.dlw-card')) fail('tarjeta sin señales');
// 1 señal: energía baja 3 días
await page.evaluate(() => { const t = todayStr(); for (let i = 0; i < 3; i++) day(addDays(t, -i)).rec = { energy: 2, sleepH: 5.5 }; saveData(); renderTrain(); });
await page.waitForTimeout(200); await clean();
if (!await page.$('.dlw-soft')) fail('sin aviso de 1 señal');
if (await page.$('.dlw-card')) fail('propone descarga con 1 sola señal');
// 2.ª señal: molestias en 2 días + 3.ª: mismos pesos con menos RIR
await page.evaluate(() => {
  const t = todayStr();
  day(addDays(t, -1)).pain = [{ ex: 'Press banca', t: Date.now() }]; day(addDays(t, -4)).pain = [{ ex: 'Press banca', t: Date.now() }];
  ['Press banca', 'Sentadilla con barra'].forEach(ex => {
    for (let i = 0; i < 3; i++) DB.lifts.push({ id: uid(), ex, w: 80, r: 8, rir: 3, sid: 'old' + ex, date: addDays(t, -20), t: Date.now() - 2e9 + i });
    for (let i = 0; i < 3; i++) DB.lifts.push({ id: uid(), ex, w: 80, r: 8, rir: 1, sid: 'new' + ex, date: addDays(t, -2), t: Date.now() - 1e6 + i });
  });
  saveData(); renderTrain();
});
await page.waitForTimeout(300); await clean();
const sig = await page.evaluate(() => dlwSignals().map(s => s.k));
console.log('señales', sig);
if (!await page.$('.dlw-card [data-dlw]')) fail('no propone descarga con 2+ señales');
const pick = await page.$eval('.dlw-o.on', x => x.dataset.dlw);
if (pick !== 'act' && pick !== 'int') fail('opción sugerida rara ' + pick);
await page.screenshot({ path: `out/v74-signals-${W}.png`, fullPage: false });
// Elegir "Menos series"
await page.click('[data-dlw=vol]'); await page.waitForTimeout(300); await clean();
const act = await page.evaluate(() => ({ w: DB.profile.dlw, dl: isDeload() }));
if (!act.w || act.w.opt !== 'vol' || !act.dl) fail('no inició la descarga');
if (!await page.$('.dlw-card.on')) fail('sin tarjeta activa');
await page.screenshot({ path: `out/v74-active-${W}.png` });
// Series a la mitad y sin récords
const half = await page.evaluate(() => {
  const w = { id: uid(), name: 'Prueba', ex: [['Press banca', 4, '6–8', 120], ['Sentadilla con barra', 3, '6–8', 120]] }; DB.workouts.push(w);
  startSession('custom', null, w.id); const s = activeSession(); const ex = sessionExercises(s).map(e => e[1]);
  const set = { id: uid(), ex: 'Press banca', w: 200, r: 10, sid: s.id, date: todayStr(), t: Date.now() };
  const pr = checkSetRecords(set); const dbg = { base: s.base && s.base.map(e => e[1]), adj: s.adjust, short: s.short, sets: s.sets };
  DB.sessions = DB.sessions.filter(x => x.id !== s.id); DB.active = null; saveData();
  return { ex, pr, dbg };
});
console.log('series', JSON.stringify(half));
if (half.ex[0] !== 2 || half.ex[1] !== 2) fail('no bajó series a la mitad');
if (half.pr.length) fail('marca récords en descarga');
// Menos peso: sugerencia −15 %
const sug = await page.evaluate(() => { DB.profile.dlw.opt = 'vol'; const v = suggestion('Press banca', '6–8'); DB.profile.dlw.opt = 'int'; const i = suggestion('Press banca', '6–8'); return { v: v && v.a.w, i: i && i.a.w, why: i && i.why }; });
console.log('sugerencia', JSON.stringify(sug)); if (!(sug.i && sug.v && sug.i < sug.v && /15 %/.test(sug.why))) fail('menos peso no baja ~15 %');
// Termina sola al pasar la fecha
await page.evaluate(() => { DB.profile.dlw.end = addDays(todayStr(), -1); saveData(); renderTrain(); });
await page.waitForTimeout(300);
const fin = await page.evaluate(() => ({ w: !!DB.profile.dlw, h: (DB.profile.dlwHist || []).length }));
if (fin.w || fin.h !== 1) fail('no terminó sola ' + JSON.stringify(fin));
await page.waitForTimeout(600); await clean();
if (await page.$('.dlw-card')) fail('vuelve a proponer justo después de descargar');

/* ---- 2. Dieta: definición con días altos (mismo total semanal) ---- */
const cyc = await page.evaluate(() => {
  const p = DB.profile; p.weight = p.weight || 80; p.height = p.height || 178; p.age = p.age || 30;
  nStartPhase('definicion', 'prueba'); const s = nState(); s.rate = 0.7; s.af = 'alt';
  const base = nTargets().kcal;
  s.cycle = { on: true, days: [0, 1] };
  const real = Date.prototype.getDay; const out = [];
  for (let k = 0; k < 7; k++) { Date.prototype.getDay = function () { return (k + 1) % 7; }; out.push(nTargets()); }
  Date.prototype.getDay = real;
  const sum = out.reduce((a, n) => a + n.kcal, 0);
  return { base, week: sum, hi: out.filter(n => n.cyc && n.cyc.hi).length, k: out.map(n => n.kcal) };
});
console.log('ciclado', JSON.stringify(cyc));
if (cyc.hi !== 2) fail('no hay 2 días altos');
if (Math.abs(cyc.week - cyc.base * 7) > 80) fail('el total semanal cambia ' + (cyc.week - cyc.base * 7));
await page.click('#tabs [data-tab=food]'); await page.waitForTimeout(400);
await page.evaluate(() => { nutTab = 'estr'; renderFood(); }); await page.waitForTimeout(300); await clean();
if (!await page.$('.cy-card #cy-cyc')) fail('sin tarjeta de marcar en Estrategia');
if (await page.$$eval('[data-cyd].on', x => x.length) !== 2) fail('no marca 2 días');
await page.screenshot({ path: `out/v74-marcar-${W}.png`, fullPage: true });
await page.evaluate(() => { nutTab = 'hoy'; renderFood(); }); await page.waitForTimeout(300);
const chip = await page.$('.cy-chip'); if (!chip) fail('sin aviso de día alto/bajo en Hoy');

/* ---- 3. Salida de definición por pasos ---- */
const rev = await page.evaluate(() => {
  const t0 = nTargets(), before = (t0.cyc && t0.cyc.base) || t0.kcal; nStartPhase('volumen', 'prueba'); const s = nState();
  const now = nTargets(); const goal = (() => { const r = s.reverse; delete s.reverse; const g = nTargets().kcal; s.reverse = r; return g; })();
  return { before, now: now.kcal, goal, rev: now.rev, has: !!s.reverse };
});
console.log('salida', JSON.stringify(rev));
if (!rev.has || !rev.rev) fail('no sube por pasos');
if (!(rev.now > rev.before && rev.now < rev.goal)) fail('paso fuera de rango');
await page.evaluate(() => { nutTab = 'estr'; renderFood(); }); await page.waitForTimeout(300); await clean();
if (!await page.$('#cy-rev-skip')) fail('sin opción de ir directo');
await page.screenshot({ path: `out/v74-volumen-${W}.png`, fullPage: true });
await page.$eval('#cy-rev-skip', x => x.click()); await page.waitForTimeout(200);
if (await page.evaluate(() => !!nState().reverse)) fail('no saltó al objetivo');

/* ---- 4. Guía en Aprende ---- */
await page.evaluate(() => openAprende()); await page.waitForTimeout(200);
await page.click('[data-apr=cyd]'); await page.waitForTimeout(200);
if (!await page.$('.cyd')) fail('sin guía');
const txt = await page.$eval('.cyd', x => x.textContent);
if (!/no calcula cortes de agua/.test(txt)) fail('falta advertencia');
await page.$$eval('.cyd details', d => d.forEach(x => x.open = true));
await page.screenshot({ path: `out/v74-guia-${W}.png`, fullPage: true });
await page.click('#cyd-dlw'); await page.waitForTimeout(200);
if (!await page.$('#modal [data-dlw]')) fail('guía no abre las señales');
console.log('ERRORS', JSON.stringify(errs));
await b.close();
