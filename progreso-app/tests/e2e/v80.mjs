import { chromium } from 'playwright';
// 48.6 · Tu semana real: lo que hiciste cada día con nombre (músculos, HYROX, carrera…) o Descanso
const W = Number(process.argv[2]) || 393;
const b = await chromium.launch(); const page = await (await b.newContext({ viewport: { width: W, height: 852 } })).newPage();
const errs = []; page.on('pageerror', e => errs.push(e.message)); page.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
const fail = m => errs.push(m);
const clean = () => page.evaluate(() => document.querySelectorAll('#md-pop,.md-pop,.zelda,.zl-scene,#snack').forEach(e => e.remove()));
await page.clock.install({ time: new Date('2026-12-26T12:00:00') });   // sábado
await page.addInitScript(() => { window.MP_DEFAULT_PLAN = 'gym'; });
await page.goto('http://127.0.0.1:8765/index.html');
await page.fill('#ob-name', 'Dan'); for (let k = 0; k < 6; k++) await page.click('#ob-next');
await page.click('[data-ch="level|avanzado"]'); await page.click('#ob-next'); await page.waitForTimeout(900);
for (let i = 0; i < 4; i++) { const g = await page.$('#gd-next'); if (g && await g.isVisible()) await g.click(); }
await page.evaluate(() => { try { closeModal(true); } catch (e) {} }); await clean();

/* 48.8 · Rutina predefinida: la tira dice lo mismo que Hoy, y sigue el ciclo */
const pre = await page.evaluate(() => {
  const o = {}, W0 = () => swWeek().slice(5).map(x => x.kind + ':' + x.label), run = id => { const n = Date.now(); DB.sessions.push({ id: 'tmp', routine: 'pro', dayId: id, dayName: 'x', date: todayStr(), start: n - 9e5, end: n, extra: [], swaps: {} }); };
  DB.profile.routine = 'pro'; const D = ROUTINES.pro.days, L = d => d.rest ? 'Descanso' : swWorkoutLabel(d).label;
  o.a = W0(); o.ea = [L(D[0]), L(D[1])]; o.nd = nextDay('pro').id === D[0].id;
  run(D[0].id); DB.lifts.push({ id: 'tl', ex: D[0].ex[0][0], w: 20, r: 10, sid: 'tmp', date: todayStr(), t: Date.now() }); o.b = W0(); o.eb = L(D[1]);
  DB.sessions = DB.sessions.filter(s => s.id !== 'tmp'); DB.lifts = DB.lifts.filter(l => l.id !== 'tl'); openSwDay(todayStr()); o.go = !!document.querySelector('#sw-go');
  if (o.go) { document.querySelector('#sw-go').click(); const s = activeSession(); o.st = s && [s.routine, s.dayId === D[0].id]; if (s) { DB.sessions = DB.sessions.filter(x => x !== s); DB.active = null; } }
  Object.keys(ROUTINES).forEach(k => { DB.profile.routine = k; if (swWeek().length !== 7) o.bad = k; }); saveData(); return o;
});
console.log('predefinida', JSON.stringify(pre));
if (!pre.a[0].endsWith(':' + pre.ea[0]) || !pre.a[1].endsWith(':' + pre.ea[1])) fail('predefinida: la tira no sigue la rutina');
if (!pre.b[0].startsWith('gym:') || !pre.b[1].endsWith(':' + pre.eb)) fail('predefinida: tras entrenar, mañana no es el siguiente');
if (!pre.go || !pre.st || pre.st[0] !== 'pro' || !pre.st[1] || pre.bad) fail('predefinida: Empezar no abre el día correcto');
await clean();

await page.evaluate(() => {
  aiApply({ goal: 'masa', days: 4, min: 60, level: 'intermedio' });
  const wk = weekKey(todayStr()), day = k => addDays(wk, k);
  const ses = (k, list) => { const id = uid(), d = day(k), st = new Date(d + 'T10:00:00').getTime(); DB.sessions.push({ id, routine: 'libre', dayId: null, dayName: 'Libre', date: d, start: st, end: st + 3600e3, extra: [], swaps: {} });
    list.forEach(([ex, n]) => { for (let i = 0; i < n; i++) DB.lifts.push({ id: uid(), ex, w: 20, r: 10, rir: 2, sid: id, date: d, t: st + i }); }); };
  ses(0, [['Press militar con mancuernas', 4], ['Elevaciones laterales', 4], ['Press inclinado con mancuernas', 4], ['Pec deck (aperturas en máquina)', 3]]);   // lunes hombro y pecho
  hx().sessions.push({ id: uid(), type: 'mix', n: 'Simulación parcial', date: day(1), start: Date.now(), dur: 3000, rpe: 7, done: true });                         // martes HYROX
  DB.activities = (DB.activities || []).concat({ id: uid(), date: day(3), type: 'yoga', min: 40, rpe: 4, t: Date.now() });                                         // jueves yoga
  ses(4, [['Sentadilla con barra', 4], ['Prensa de piernas (máquina)', 3], ['Curl femoral sentado', 3], ['Hip thrust', 3]]);                                        // viernes pierna
  saveData();
});
const wkd = await page.evaluate(() => swWeek().map(x => [x.ab, x.kind, x.code, x.label]));
console.log(JSON.stringify(wkd));
const L = wkd.map(x => x[3]);
if (L[0] !== 'Hombro y pecho') fail('lunes no dice Hombro y pecho: ' + L[0]);
if (wkd[1][2] !== 'H' || L[1] !== 'HYROX') fail('martes no es H de HYROX');
if (L[2] !== 'Descanso' || wkd[2][1] !== 'rest') fail('miércoles no es Descanso');
if (L[3] !== 'Yoga') fail('jueves no es Yoga');
if (L[4] !== 'Pierna') fail('viernes no es Pierna: ' + L[4]);
if (wkd[1][0] !== 'Ma') fail('abreviatura del martes');

/* Hoy y Entrenar muestran la tira */
await page.evaluate(() => showTab('home')); await page.waitForTimeout(400); await clean();
const home = await page.$$eval('#view-home #sw .sw-d em', x => x.map(e => e.textContent)); if (home.length !== 7 || home[0] !== 'Hombro y pecho') fail('Hoy sin tu semana');
await page.evaluate(() => document.querySelector('#sw').scrollIntoView()); await page.evaluate(() => scrollBy(0, -80));
await page.screenshot({ path: `out/v80-home-${W}.png` });
await page.click('#view-home [data-swd]'); await page.waitForTimeout(150);
const det = await page.$eval('#modal', x => x.textContent); if (!/Press militar con mancuernas · 4 series/.test(det)) fail('detalle del lunes sin ejercicios');
await page.screenshot({ path: `out/v80-day-${W}.png` });
await page.evaluate(() => window.onAndroidBack()); await page.waitForTimeout(150);
await page.evaluate(() => showTab('train')); await page.waitForTimeout(400); await clean();
if (!await page.$('#view-train #sw')) fail('Entrenar sin tu semana');
await page.screenshot({ path: `out/v80-train-${W}.png` });

/* Días que vienen: el plan con nombre por músculos */
const fut = await page.evaluate(() => { DB.plan[6] = DB.plan.find(Boolean); saveData(); const x = swWeek()[6]; return [x.kind, x.label]; });
if (fut[0] !== 'plan' || fut[1] === 'Descanso') fail('domingo planeado no muestra el plan');
/* La tarjeta de rutina reemplaza lo hecho */
const rc = await page.evaluate(() => routineCard());
if (DB_CHECK(rc)) {}
function DB_CHECK(h) { if (h.includes('data-rday="0"') && !/data-rday="0"><b>[^<]*<\/b><small>✓ Hombro y pecho/.test(h)) fail('tarjeta de rutina sin lo hecho el lunes'); return true; }
const ovf = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1); if (ovf) fail('desborde horizontal');
console.log('ERRORS', JSON.stringify(errs));
await b.close();
