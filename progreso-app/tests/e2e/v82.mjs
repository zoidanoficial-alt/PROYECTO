import { chromium } from 'playwright';
// 48.9 · Tu Top 10: la lista de CBum contra tu semana, tu equipo y tus molestias
const W = Number(process.argv[2]) || 393;
const b = await chromium.launch(); const page = await (await b.newContext({ viewport: { width: W, height: 852 } })).newPage();
const errs = []; page.on('pageerror', e => errs.push(e.message)); page.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
const fail = m => errs.push(m), wait = t => page.waitForTimeout(t);
const clean = () => page.evaluate(() => document.querySelectorAll('#md-pop,.md-pop,.zelda,.zl-scene,#snack').forEach(e => e.remove()));
const st = () => page.evaluate(() => t10State().map(r => ({ n: r.x.n, st: r.st, cur: r.cur, mine: r.mine, hit: r.hit, near: r.near, why: r.why })));
await page.addInitScript(() => { window.MP_DEFAULT_PLAN = 'gym'; });
await page.goto('http://127.0.0.1:8765/index.html');
await page.fill('#ob-name', 'Dan'); for (let k = 0; k < 6; k++) await page.click('#ob-next');
await page.click('[data-ch="level|avanzado"]'); await page.click('#ob-next'); await wait(900);
for (let i = 0; i < 4; i++) { const g = await page.$('#gd-next'); if (g && await g.isVisible()) await g.click(); }
await page.evaluate(() => { try { closeModal(true); } catch (e) {} }); await clean();

/* Datos: todos los nombres existen y el video está ligado, con sus minutos en orden */
const dat = await page.evaluate(() => ({ bad: T10.flatMap(x => x.eq.concat(x.alt)).filter(n => !EX[n]), ord: T10.map(x => x.n).join(), sec: T10.every((x, i) => !i || x.s > T10[i - 1].s), yt: CB_VIDEOS.find(v => v.id === 'cb-top10').yt,
  mom: CB_VIDEOS.find(v => v.id === 'cb-top10').momentos.every((m, i, a) => m[0] < 1182 && (!i || m[0] > a[i - 1][0])) }));
if (dat.bad.length || dat.ord !== '10,9,8,7,6,5,4,3,2,1' || !dat.sec || !dat.mom || dat.yt !== 'mtX-B5gbgmM') fail('datos ' + JSON.stringify(dat));

/* CBum natural en gym completo: 7 de 10, como dice la tabla que vio Dan */
await page.evaluate(() => { DB.profile.equip = GYM_PRESETS.completo.equip.slice(); DB.profile.gym = 'completo'; DB.profile.limits = []; cnInstall('vol'); }); await clean();
let s = await st(); console.log('natural', JSON.stringify(s.map(r => [r.n, r.st, r.hit || r.near || r.mine])));
const no = s.filter(r => r.st !== 'ok').map(r => r.n);
if (JSON.stringify(no) !== '[6,3,1]') fail('CBum natural debería dejar fuera 6, 3 y 1: ' + no);

/* Entrada en Entrenar y pantalla */
await page.evaluate(() => showTab('train')); await wait(400); await clean();
if (!await page.$('#t10-g')) fail('sin entrada en Entrenar'); else { await page.$eval('#t10-g', e => e.click()); await wait(250); }
const ui = await page.evaluate(() => ({ sum: document.querySelector('.t10-sum b').textContent, n: document.querySelectorAll('.t10-i').length, seg: document.querySelectorAll('.t10-seg i.ok').length }));
if (ui.sum !== '7 de 10' || ui.n !== 10 || ui.seg !== 7) fail('pantalla ' + JSON.stringify(ui));
await wait(300); await page.screenshot({ path: `out/v82-top-${W}.png` });
await page.click('[data-t10n="1"] summary'); await wait(200);
const c1 = await page.$eval('[data-t10n="1"]', e => ({ t: e.textContent, yt: e.querySelector('.t10-yt').href, add: !!e.querySelector('[data-t10add]'), mx: !!e.querySelector('.mx-line') }));
if (!/mtX-B5gbgmM/.test(c1.yt) || !/1081/.test(c1.yt) || !c1.add || !c1.mx || !/Aún sin registro/.test(c1.t)) fail('tarjeta #1 ' + JSON.stringify(c1));
await page.evaluate(() => document.querySelector('[data-t10n="1"]').scrollIntoView({ block: 'end' })); await page.screenshot({ path: `out/v82-uno-${W}.png` });
await page.click('[data-t10n="6"] summary'); await wait(150);
if (await page.$$eval('.t10-i[open]', x => x.length) !== 1) fail('deben abrirse de una en una');

/* Agregar el #1: abre el día, con deshacer */
const plan0 = await page.evaluate(() => JSON.stringify(DB.workouts));
await page.click('[data-t10n="1"] summary'); await page.click('[data-t10add="1"]'); await wait(200);
await page.screenshot({ path: `out/v82-donde-${W}.png` });
const pick = await page.evaluate(() => ({ s: document.querySelectorAll('[data-t10s]').length, a: document.querySelectorAll('[data-t10a]').length }));
if (!pick.a) fail('sin días para agregar');
if (await page.$$eval('[data-t10a]', x => x.some(e => /Empuje/.test(e.textContent)))) fail('ofrece peso muerto en día de empuje');
await page.click('[data-t10a="0"]'); await wait(200);
const ad = await page.evaluate(() => ({ w: DB.workouts.find(w => w.ex.some(e => e[0] === 'Peso muerto')), sum: document.querySelector('.t10-sum b').textContent, open: document.querySelector('.t10-i[open]')?.dataset.t10n }));
if (!ad.w || ad.w.ex[0][0] !== 'Peso muerto' || ad.w.ex[0][1] !== 3 || ad.sum !== '8 de 10' || ad.open !== '1') fail('agregar #1 ' + JSON.stringify(ad));
await page.evaluate(() => { const x = [...document.querySelectorAll('#snack button, .snack button')].pop(); x && x.click(); }); await wait(200);
if (await page.evaluate(() => JSON.stringify(DB.workouts)) !== plan0) fail('Deshacer no regresó la rutina');
if (await page.$eval('.t10-sum b', e => e.textContent) !== '7 de 10') fail('Deshacer no actualizó la pantalla');

/* Cambiar: mismas series, no alarga el día, no toca el FST-7 ni otro del Top 10 */
const sw = await page.evaluate(() => {
  const out = {};
  [6, 3].forEach(n => { const r = t10State().find(q => q.x.n === n), o = t10Options(r); out[n] = o.swaps.map(q => q.e[0] + '|' + q.e[2]);
    if (o.swaps[0]) { const q = o.swaps[0], len = q.w.ex.length, ser = q.e[1]; t10Swap(r, q.w, q.j); out['r' + n] = [q.w.ex.length === len, q.w.ex[q.j][0] === r.mine, q.w.ex[q.j][1] === ser]; } });
  saveData(); out.c = t10Count(); return out;
});
console.log('cambios', JSON.stringify(sw));
if ([...sw[6], ...sw[3]].some(x => /FST-7/.test(x)) || !sw.r6?.every(Boolean) || !sw.r3?.every(Boolean) || sw.c !== 9) fail('cambiar ' + JSON.stringify(sw));
/* Las etapas respetan lo agregado */
const et = await page.evaluate(() => { aiApply({ goal: 'masa', days: 4, min: 60, level: 'intermedio' }); stApply('def', true); const r = t10State().find(q => q.st !== 'ok' && q.mine); if (!r) return 'nada'; const w = t10Options(r).adds[0].w; t10Add(r, w); const g = k => { stApply(k, true); return w.ex.find(e => e[0] === r.mine)[1]; }; const o = [r.mine, r.x.w[0], g('vol'), g('mant'), g('vol')]; return o; });
console.log('etapas', JSON.stringify(et)); if (et !== 'nada' && (et[2] !== et[1] || et[4] !== et[1])) fail('la etapa perdió las series');

/* Planet Fitness y molestias */
await page.evaluate(() => { closeModal(true); DB.profile.equip = GYM_PRESETS.pf.equip.slice(); DB.profile.gym = 'pf'; DB.plan = DB.plan.map(() => null); });
s = await st(); console.log('PF', JSON.stringify(s.map(r => [r.n, r.mine, r.why])));
const by = (L, n) => L.find(r => r.n === n);
if (by(s, 5).mine !== 'Sentadilla en Smith' || by(s, 1).mine !== 'Peso muerto rumano en Smith') fail('PF: #5 o #1 mal adaptados');
if (s.some(r => r.st !== 'no') || new Set(s.map(r => r.mine)).size !== 10) fail('PF: semana vacía mal contada o repetidos');
await page.evaluate(() => { DB.profile.limits = ['espalda', 'hombro', 'rodilla', 'codo']; });
s = await st(); console.log('molestias', JSON.stringify(s.map(r => [r.n, r.mine])));
const mal = await page.evaluate(() => t10State().filter(r => r.mine && !okForMe(r.mine)).map(r => r.mine)); if (mal.length) fail('propone algo que lastima: ' + mal);
if (by(s, 5).mine && /Aductor|Abductor/.test(by(s, 5).mine)) fail('un aductor no reemplaza a la sentadilla');
if (!/Hip thrust/.test(by(s, 1).mine)) fail('espalda: el #1 debería ser hip thrust: ' + by(s, 1).mine);
await page.evaluate(() => openTop10()); await wait(150);
await page.evaluate(() => openT10Pick(10, () => openTop10())); await wait(150);
if (!/vacía/.test(await page.$eval('#modal', e => e.textContent))) fail('semana vacía sin aviso');
await page.evaluate(() => window.onAndroidBack()); await wait(150); if (!await page.$('.t10-sum')) fail('Atrás no regresa al Top 10');

/* Rutina de la app: se copia antes de editar, y se deshace */
await page.evaluate(() => { DB.profile.limits = []; DB.profile.equip = GYM_PRESETS.completo.equip.slice(); DB.profile.gym = 'completo'; DB.profile.routine = 'pro'; saveData(); openTop10(); });
const n0 = await page.evaluate(() => t10Count()), falta = (await st()).find(r => r.st !== 'ok' && r.mine);
if (falta) {
  await page.evaluate(n => openT10Pick(n, () => openTop10()), falta.n); await wait(120); await page.click('#t10-own'); await wait(250);
  const cp = await page.evaluate(() => ({ r: DB.profile.routine, a: document.querySelectorAll('[data-t10a]').length, c: t10Count() }));
  if (cp.r !== 'custom' || !cp.a || cp.c < n0) fail('copiar rutina ' + JSON.stringify([cp, n0]));
}
/* Todas las rutinas de la app y las otras dos entradas */
const all = await page.evaluate(() => { const o = {}; Object.keys(ROUTINES).forEach(k => { DB.profile.routine = k; o[k] = t10Count(); }); DB.profile.routine = 'custom'; return o; }); console.log(JSON.stringify(all));
await page.evaluate(() => openCbVideo('cb-top10')); await wait(120); if (!await page.$('#t10-v') || !await page.$('.cb-yt')) fail('video sin liga o sin Top 10');
await page.click('#t10-v'); await wait(120); await page.click('#t10-x'); await wait(120); if (!await page.$('#t10-v')) fail('Volver no regresa al video');
await page.evaluate(() => openAthletes()); await wait(120); await page.click('#t10-a'); await wait(120); await page.click('#t10-x'); await wait(120); if (await page.$$eval('#t10-a', x => x.length) !== 1) fail('atletas sin Top 10 o repetido');
await page.evaluate(() => openCbMethod()); await wait(120); if (!await page.$('#t10-m')) fail('método CBum sin Top 10');
const ovf = await page.evaluate(() => { openTop10(); document.querySelectorAll('.t10-i').forEach(d => d.open = true); return document.documentElement.scrollWidth > innerWidth + 1 || [...document.querySelectorAll('.t10 *')].some(e => e.getBoundingClientRect().right > innerWidth + 1); }); if (ovf) fail('desborde horizontal');
console.log('ERRORS', JSON.stringify(errs));
await b.close();
