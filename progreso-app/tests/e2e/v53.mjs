import { chromium } from 'playwright';
// 44.0 · Aprende de los mejores (CBum): entrenos listos, 10×10 con peso sugerido, termómetro de
// fuerza, agarre neutro alterno, indicaciones dentro de la sesión y nuevas técnicas.
const D = './';
const b = await chromium.launch(); const page = await (await b.newContext({ viewport: { width: 393, height: 851 }, deviceScaleFactor: 2 })).newPage(); await page.addInitScript(() => { window.MP_DEFAULT_PLAN = 'gym'; });
const errors = []; page.on('pageerror', e => errors.push(e.message)); page.on('console', m => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errors.push(m.text()); });
page.on('dialog', d => d.accept());
const pause = ms => new Promise(r => setTimeout(r, ms));
const shot = async (n, sel) => { if (sel) await page.evaluate(s => { const x = document.querySelector(s); if (x) x.scrollIntoView({ block: 'start' }); }, sel); await pause(450); await page.screenshot({ path: D + n }); };
await page.clock.install({ time: new Date('2026-12-14T10:00:00') });
await page.goto('http://127.0.0.1:8765/index.html');
const R = {};
await page.fill('#ob-name', 'Daniel'); for (let k = 0; k < 6; k++) await page.click('#ob-next');
await page.click('[data-ch="level|avanzado"]'); await page.click('#ob-next');
await page.clock.runFor(900); for (let i = 0; i < 4; i++) await page.click('#gd-next'); await page.clock.runFor(8600);
// Historial: en definición, el peso se estancó y la fuerza cayó en los últimos días
await page.evaluate(() => {
  DB.profile.phase = 'definicion';
  const lift = (ex, w, r, d, k) => DB.lifts.push({ id: uid(), ex, w, r, rir: 1, date: addDays(todayStr(), d), t: Date.now() + d * 864e5 + k, sid: 's' + d });
  [-30, -24, -18].forEach((d, i) => { lift('Press banca con barra', 100, 6, d, 1); lift('Sentadilla con barra', 140, 5, d, 2); lift('Press inclinado con mancuernas', 36, 8, d, 3); });
  [-6, -2].forEach(d => { lift('Press banca con barra', 90, 5, d, 1); lift('Sentadilla con barra', 125, 5, d, 2); lift('Press inclinado con mancuernas', 32, 8, d, 3); });
  for (let i = 0; i < 20; i++) { const d = addDays(todayStr(), -20 + i); DB.days[d] = Object.assign(DB.days[d] || {}, { weight: 82 - (i < 8 ? i * 0.1 : 0.8) }); }
  saveData(); showTab('train');
});
await page.clock.runFor(6000);
await page.evaluate(() => { const p = document.getElementById('md-pop'); if (p) p.remove(); });
R.thermo = await page.evaluate(() => (document.querySelector('.cb-thermo') || {}).innerText);
R.list = await page.$$eval('[data-cbv] b', x => x.map(y => y.textContent));
R.x10 = await page.evaluate(() => cbX10Txt('Chest press (máquina)'));
R.tech = await page.evaluate(() => Object.keys(TECHNIQUES));
await shot('v53-1-plan.png');
await page.click('[data-cbv=cb-push]'); await page.clock.runFor(300);
R.ficha = await page.evaluate(() => ({ title: document.querySelector('.cb h3').textContent, yt: (document.querySelector('.cb-yt') || {}).href, steps: [...document.querySelectorAll('.cb .pn-steps li')].map(x => x.innerText.replace(/\s+/g, ' ')), tips: document.querySelectorAll('.cb .pg-rec').length, moms: [...document.querySelectorAll('.cb-moms a')].slice(0, 3).map(a => a.getAttribute('href')) }));
await shot('v53-2-ficha.png');
await shot('v53-3-ficha-entreno.png', '.cb .pn-hero');
await page.click('[data-cbgo]'); await page.clock.runFor(500);
R.session = await page.evaluate(() => ({ name: activeSession().dayName, ex: sessionExercises(activeSession()).map(e => e[0] + ' ' + e[1] + '×' + e[2]), cues: [...document.querySelectorAll('.cb-cues li')].length, cut: !!document.querySelector('.cb-sess .pv-foot'), saved: DB.workouts.filter(w => w.cb).map(w => w.name) }));
await shot('v53-4-sesion.png');
// El brazo: entreno de bombeo sin link
await page.evaluate(() => { finishSession && 0; openCbVideo('cb-arms'); }); await page.clock.runFor(200);
R.arms = await page.evaluate(() => ({ yt: !!document.querySelector('.cb-yt'), steps: document.querySelectorAll('.cb .pn-steps li').length, moms: document.querySelectorAll('.cb-moms div').length }));
console.log(JSON.stringify(R, null, 1));
console.log('ERRORS', JSON.stringify(errors));
await b.close();
