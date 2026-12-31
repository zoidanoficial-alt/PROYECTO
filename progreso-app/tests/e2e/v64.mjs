import { chromium } from 'playwright';
// 46.9 · Mis rutinas a tu antojo, histórico de tiempos HYROX, fotos reales y tu propia foto
const b = await chromium.launch(); const page = await (await b.newContext({ viewport: { width: 393, height: 852 } })).newPage();
const errs = []; page.on('pageerror', e => errs.push(e.message)); page.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
const fail = m => { errs.push(m); };
await page.addInitScript(() => { window.MP_DEFAULT_PLAN = 'gym'; });
await page.goto('http://127.0.0.1:8765/index.html');
await page.fill('#ob-name', 'Daniel'); for (let k = 0; k < 6; k++) await page.click('#ob-next');
await page.click('[data-ch="level|avanzado"]'); await page.click('#ob-next'); await page.waitForTimeout(900);
for (let i = 0; i < 4; i++) { const g = await page.$('#gd-next'); if (g && await g.isVisible()) await g.click(); }
await page.evaluate(() => { try { closeModal(true); } catch (e) {} document.getElementById('md-pop')?.remove(); });
const shot = async n => page.screenshot({ path: n + '.png' });

/* ---------- A · Mis rutinas ---------- */
await page.evaluate(() => { showTab('train'); personalizeRoutine(Object.keys(ROUTINES).find(k => !ROUTINES[k].comp && ROUTINES[k].days.length < 7)); });
await page.waitForTimeout(300);
if (await page.evaluate(() => DB.profile.routine) !== 'custom') fail('no quedó custom');
// el lápiz de la tarjeta abre el gestor
await page.click('#rc-edit'); await page.waitForTimeout(200);
if (await page.$$eval('.mr-day', x => x.length) !== 7) fail('gestor sin 7 días');
await shot('v64-mr');
// renombrar
await page.fill('#mr-name', 'Volumen Daniel'); await page.dispatchEvent('#mr-name', 'change'); await page.waitForTimeout(100);
if (await page.evaluate(() => DB.profile.customName) !== 'Volumen Daniel') fail('nombre no guardado');
// guardar la semana
await page.click('#mr-save'); await page.click('#mr-sok'); await page.waitForTimeout(100);
const saved = await page.evaluate(() => DB.profile.myRoutines.map(r => r.name)); if (saved[0] !== 'Volumen Daniel') fail('no guardó rutina ' + saved);
// duplicar y borrar con Deshacer
const n0 = await page.evaluate(() => DB.workouts.length);
await page.click('[data-mrd]'); await page.waitForTimeout(100);
if (await page.evaluate(() => DB.workouts.length) !== n0 + 1) fail('duplicar');
const copyId = await page.evaluate(() => DB.workouts[DB.workouts.length - 1].id);
await page.click(`[data-mrdel="${copyId}"]`); await page.waitForTimeout(100);
if (await page.evaluate(() => DB.workouts.length) !== n0) fail('borrar');
await page.click('#snack-act'); await page.waitForTimeout(150);
if (await page.evaluate(() => DB.workouts.length) !== n0 + 1) fail('deshacer borrar');
if (!await page.$('.mr')) fail('gestor no se reabrió tras deshacer');
// quitar un día y deshacer
const plan0 = await page.evaluate(() => JSON.stringify(DB.plan));
await page.click('[data-mrx]'); await page.waitForTimeout(100);
if (await page.evaluate(() => JSON.stringify(DB.plan)) === plan0) fail('quitar día');
await page.click('#snack-act'); await page.waitForTimeout(150);
if (await page.evaluate(() => JSON.stringify(DB.plan)) !== plan0) fail('deshacer día');
// cambiar un día con el selector
const firstW = await page.evaluate(() => DB.workouts[0].id);
await page.click('[data-mrp="6"]'); await page.waitForTimeout(200); await page.click(`[data-dpm="${firstW}"]`); await page.waitForTimeout(200);
if (await page.evaluate(() => DB.plan[6]) !== firstW) fail('selector día');
if (!(await page.evaluate(() => DB.profile.trainDays)).includes(6)) fail('trainDays no se actualizó');
// editar un entreno desde el gestor: cancelar regresa al gestor; existe ⇄ cambiar
await page.click('.mr-wmain'); await page.waitForTimeout(150);
if (!await page.$('#wo-name')) fail('no abrió editor');
if (!await page.$('[data-woswap]')) fail('sin cambiar ejercicio');
// cambiar ejercicio
const ex0 = await page.evaluate(() => document.querySelector('.wo-ex b').textContent);
await page.click('[data-woswap="0"]'); await page.waitForTimeout(200);
await page.click('#p2-mine'); await page.waitForTimeout(100);
const pick = await page.$$eval('[data-p2]', x => x.map(e => e.dataset.p2).filter(n => !document.querySelector('.wo-ex') || true));
await page.click(`[data-p2="${pick[3]}"]`); await page.waitForTimeout(200);
const ex1 = await page.evaluate(() => document.querySelector('.wo-ex b').textContent);
if (ex1 === ex0 || !ex1.includes(pick[3])) fail('swap ' + ex0 + ' → ' + ex1);
// quitar ejercicio y deshacer dentro del editor
const exN = await page.$$eval('.wo-ex', x => x.length);
await page.click('[data-wodel="1"]'); await page.waitForTimeout(100);
await page.click('#snack-act'); await page.waitForTimeout(100);
if (await page.$$eval('.wo-ex', x => x.length) !== exN) fail('deshacer quitar ejercicio');
await page.click('#wo-save'); await page.waitForTimeout(200);
if (!await page.$('.mr')) fail('guardar no regresó al gestor');
// usar una rutina de la app: la semana actual se guarda sola
await page.evaluate(() => { closeModal(true); useRoutine(Object.keys(ROUTINES)[0]); });
await page.waitForTimeout(200);
const mine = await page.evaluate(() => DB.profile.myRoutines.length);
await page.evaluate(() => openMyRoutines()); await page.waitForTimeout(150);
if (!await page.$('#mr-own')) fail('sin "hacerla mía" en rutina de la app');
await page.click('[data-mru]'); await page.waitForTimeout(150);
if (await page.evaluate(() => DB.profile.routine) !== 'custom') fail('usar guardada');
console.log('rutinas guardadas', mine, await page.evaluate(() => DB.profile.myRoutines.map(r => r.name)));
// renombrar guardada
await page.click('[data-mrr]'); await page.fill('#mr-rn', 'Mi semana fuerte'); await page.click('#mr-rok'); await page.waitForTimeout(100);
if (!(await page.evaluate(() => DB.profile.myRoutines.map(r => r.name))).includes('Mi semana fuerte')) fail('renombrar guardada');
// borrar guardada y deshacer
const nr = await page.evaluate(() => DB.profile.myRoutines.length);
await page.click('[data-mrrdel]'); await page.waitForTimeout(100);
if (await page.evaluate(() => DB.profile.myRoutines.length) !== nr - 1) fail('borrar guardada');
await page.click('#snack-act'); await page.waitForTimeout(100);
if (await page.evaluate(() => DB.profile.myRoutines.length) !== nr) fail('deshacer guardada');
await shot('v64-mr2');
// sobrevive a recargar
await page.evaluate(() => { closeModal(true); saveData(); });
await page.waitForTimeout(400);
await page.reload(); await page.waitForTimeout(900);
const after = await page.evaluate(() => ({ my: (DB.profile.myRoutines || []).length, cn: DB.profile.customName }));
if (after.my !== nr) fail('rutinas guardadas no persistieron ' + JSON.stringify(after));
// galería muestra "Mis rutinas"
await page.evaluate(() => { closeModal(true); openRoutineGallery(); }); await page.waitForTimeout(150);
if (!await page.$('#rg-mine')) fail('galería sin Mis rutinas');
await page.click('#rg-mine'); await page.waitForTimeout(150); if (!await page.$('.mr')) fail('galería → gestor');
await page.evaluate(() => closeModal(true));

/* ---------- B · Histórico HYROX ---------- */
await page.evaluate(() => {
  const R = hx().results, d = n => addDays(todayStr(), -n);
  [[70, 5520], [42, 5410], [21, 5460], [3, 5290]].forEach(([n, s], i) => R.push({ id: 's' + i, kind: 'sim', sec: s, date: d(n), t: i }));
  [[30, 262], [10, 255], [2, 259]].forEach(([n, s], i) => R.push({ id: 'k' + i, kind: 'run1k', sec: s, date: d(n), t: i }));
  [[20, 300], [5, 288]].forEach(([n, s], i) => R.push({ id: 'w' + i, kind: 'st', st: 'wb', sec: s, date: d(n), t: i, std: true }));
  saveData();
});
await page.evaluate(() => openHxHistory()); await page.waitForTimeout(200);
const hh = await page.evaluate(() => ({ chips: [...document.querySelectorAll('[data-hh]')].map(b => b.dataset.hh), rows: document.querySelectorAll('.hh-tbl tr').length, head: document.querySelector('.pv-card small').textContent, chart: !!document.querySelector('.hh-chart'), best: document.querySelectorAll('.hh-pt.best').length }));
console.log('hh', JSON.stringify(hh));
if (hh.chips.join() !== 'sim,run1k,st:wb') fail('chips ' + hh.chips);
if (hh.rows !== 4 || !hh.chart || hh.best !== 1) fail('vista sim');
if (!hh.head.includes('más rápido') || !hh.head.includes('2:50')) fail('delta último ' + hh.head);
await shot('v64-hh');
await page.click('[data-hh="run1k"]'); await page.waitForTimeout(100);
const k = await page.evaluate(() => document.querySelector('.pv-card small').textContent);
if (!k.includes('más lento') || !k.includes('0:04')) fail('delta 1k ' + k);
await page.evaluate(() => closeModal(true));
// Progreso → HYROX → Histórico primero
const pv = await page.evaluate(() => PROG_SECS.find(s => s.k === 'hyrox').views.map(v => v[0]));
if (pv[0] !== 'hxhist') fail('progreso vista ' + pv);
// Centro HYROX tiene el botón
await page.evaluate(() => renderHyroxTab(null, 'res')); await page.waitForTimeout(150);
const btn = await page.evaluate(() => { const b = document.querySelector('#view-hyrox #hh-open'); return b && b.textContent; });
if (!btn || !btn.includes('Histórico')) fail('sin botón en Centro HYROX ' + btn);
console.log('btn', btn);

/* ---------- C · Fotos ---------- */
const ph = await page.evaluate(() => ['Sled push', 'Sled pull', 'Carrera', 'Torsión supina', 'Teaser', 'Estiramiento de dos piernas', '3 km suave'].map(n => [n, (xvFind(n) || {}).k]));
console.log('fotos', JSON.stringify(ph)); ph.forEach(([n, k]) => { if (k !== 'ph') fail('sin foto ' + n); });
const imgs = await page.evaluate(async () => { const ids = ['Sled_Push', 'Sled_Row', 'Trail_Running_Walking', 'Knee_Across_The_Body', 'One_Knee_To_Chest', 'Hug_Knees_To_Chest', 'Jackknife_Sit-Up'];
  const r = []; for (const id of ids) for (const j of [0, 1]) { const ok = await fetch(`img/ex/${id}-${j}.webp`).then(x => x.ok); if (!ok) r.push(id + j); } return r; });
if (imgs.length) fail('faltan fotos ' + imgs);
if (await page.evaluate(() => hxStVisual('push', false, 150).includes('Sled_Push')) !== true) fail('cronómetro sin foto de trineo');
// tu propia foto en un ejercicio con dibujo
await page.evaluate(() => techniqueSheet('Perro boca abajo')); await page.waitForTimeout(200);
if (!await page.$('#xv-own-in')) fail('sin botón de foto propia');
const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAIAAAD91JpzAAAAFklEQVQI12P8z8DAwMDAxMDAwMDAAAANHQEDK+mmyAAAAABJRU5ErkJggg==', 'base64');
await page.setInputFiles('#xv-own-in', { name: 'p.png', mimeType: 'image/png', buffer: png }); await page.waitForTimeout(500);
const own = await page.evaluate(() => ({ k: (xvFind('Perro boca abajo') || {}).k, del: !!document.querySelector('#xv-own-del'), store: !!localStorage.getItem('fierro.exfotos') }));
if (own.k !== 'own' || !own.del || !own.store) fail('foto propia ' + JSON.stringify(own));
await page.click('#xv-own-del'); await page.waitForTimeout(150);
if (await page.evaluate(() => (xvFind('Perro boca abajo') || {}).k) !== 'pose') fail('quitar foto propia');
// un ejercicio con foto de la app no ofrece el botón
await page.evaluate(() => { closeModal(true); techniqueSheet('Sentadilla con barra'); }); await page.waitForTimeout(150);
if (await page.$('#xv-own-in')) fail('botón en ejercicio con foto');
await page.evaluate(() => closeModal(true));

console.log('ERRORS', JSON.stringify(errs));
await b.close();
