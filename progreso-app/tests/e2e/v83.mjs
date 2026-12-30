import { chromium } from 'playwright';
// 49.0 · Comida más fácil: buscador, crear alimento, mi cocina, plan palomeable, lista, calendario y aviso
const W = Number(process.argv[2]) || 393;
const b = await chromium.launch(); const page = await (await b.newContext({ viewport: { width: W, height: 852 } })).newPage();
const errs = []; page.on('pageerror', e => errs.push(e.message)); page.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
const fail = m => errs.push(m), wait = t => page.waitForTimeout(t);
const clean = () => page.evaluate(() => document.querySelectorAll('#md-pop,.md-pop,.zelda,.zl-scene,#snack').forEach(e => e.remove()));
const click = s => page.$eval(s, e => e.click());
const over = async n => { const o = await page.evaluate(() => { const w = innerWidth; return [...document.querySelectorAll('.modal *, section.view.active *')].filter(e => e.offsetParent && e.getBoundingClientRect().right > w + 1 && !e.closest('.chips,.fl-tabs,.seg-scroll,[style*="overflow"]')).slice(0, 3).map(e => e.className || e.tagName); }); if (o.length && await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1)) fail(n + ' desborda ' + o); };
await page.addInitScript(() => { window.MP_DEFAULT_PLAN = 'gym'; });
await page.goto('http://127.0.0.1:8765/index.html');
await page.fill('#ob-name', 'Dan'); for (let k = 0; k < 6; k++) await page.click('#ob-next');
await page.click('[data-ch="level|avanzado"]'); await page.click('#ob-next'); await wait(900);
for (let i = 0; i < 4; i++) { const g = await page.$('#gd-next'); if (g && await g.isVisible()) await g.click(); }
await page.evaluate(() => { try { closeModal(true); } catch (e) {} }); await clean();
await page.evaluate(() => { nState(); nStartPhase('volumen', 'prueba'); saveData(); });

/* 1. Buscador */
const S = await page.evaluate(() => {
  const top = q => (nfSearch(q)[0] || [])[0], has = (q, id) => nfSearch(q).slice(0, 5).some(f => f[0] === id);
  return { dup: NF.length - new Set(NF.map(f => f[0])).size, n: NF.length, t: Object.fromEntries(['tenders', '9 tenders', 'salsa bbq', 'barbecue', 'papas a la francesa', '50 g de papas a la francesa', 'huevo', 'huevos', 'pollo', 'arroz', 'platano', 'plátano', 'pistaches', 'tendrs', 'bacon', 'queso crema', 'agua mineral', 'leche', 'tortilla', 'nueces', 'cerveza', 'xqzw', 'media naranja', 'cafe', 'tacos al pastor', 'atun', 'coca', 'pan'].map(q => [q, top(q) || null])),
    q: ['9 tenders', '50g papas', '1/2', '4 cucharadas de bbq', 'media taza de arroz', '2 huevos', '300 ml leche', '3 granola', '2 gorditas'].map(q => nfQty(q)),
    alb: NF.every(f => (f[9] && f[9].w === 0) || f[2] >= 0 && f[2] <= 905 && f[3] + f[4] + f[5] <= 101 || console.log(f[0])) };
});
console.log(JSON.stringify(S.t)); console.log(JSON.stringify(S.q));
const exp = { tenders: 'tenders', '9 tenders': 'tenders', 'salsa bbq': 'bbq', barbecue: 'bbq', 'papas a la francesa': 'pl_papas', '50 g de papas a la francesa': 'pl_papas', huevo: 'huevo', huevos: 'huevo', tendrs: 'tenders', bacon: 'tocino', 'queso crema': 'queso_cr', pistaches: 'pistache', xqzw: null, pollo: 'pollo', atun: 'atun', arroz: 'arroz', leche: 'leche', pan: 'pan', cafe: 'cafe' };
for (const k in exp) if (S.t[k] !== exp[k]) fail(`buscar "${k}" → ${S.t[k]}, esperaba ${exp[k]}`);
if (S.dup || !S.alb) fail('catálogo ' + S.dup + S.alb);

/* 2. El plato de Dan en una línea, y macros a mano sin perder el plato */
await page.evaluate(() => openFoodLog(todayStr(), 'com')); await wait(200);
await page.fill('#fl-q', '9 tenders, 50 g de papas a la francesa, 4 cucharadas de bbq'); await wait(500);
await page.screenshot({ path: `out/v83-linea-${W}.png` }); await over('línea');
if (!await page.$('#kc-line')) fail('sin plato en una línea'); else await click('#kc-line');
await wait(150);
const bk = await page.evaluate(() => FL.basket.map(x => [x.id, x.g, x.m.kcal])); console.log('plato', JSON.stringify(bk));
if (bk.length !== 3 || bk[0][0] !== 'tenders' || bk[0][1] !== 270 || bk[1][1] !== 50 || bk[2][1] !== 68) fail('plato ' + JSON.stringify(bk));
await click('#fl-manual'); await wait(150); await page.fill('#hm-n', 'Aderezo de la casa'); await page.fill('#hm-f', '10'); await page.screenshot({ path: `out/v83-mano-${W}.png` }); await click('#hm-ok'); await wait(150);
await click('#fl-save'); await wait(300);
const ml = await page.evaluate(() => DB.days[todayStr()].meals.map(m => [m.slot, m.kcal, m.fid])); if (ml.length !== 4 || ml.some(m => m[0] !== 'com') || ml[3][1] !== 90) fail('guardado ' + JSON.stringify(ml));
if (await page.evaluate(() => DB.nutri.recents.some(r => !r.id))) fail('recientes con comida a mano');
await page.evaluate(() => { closeModal(true); }); await clean();

/* 3. Crear alimento sin código */
await page.evaluate(() => openFoodLog(todayStr(), 'cen')); await wait(150); await page.fill('#fl-q', 'mole de mi abuela'); await wait(400);
await page.screenshot({ path: `out/v83-nada-${W}.png` }); await click('#fl-new'); await wait(200); await click('[data-nw="lab"]'); await wait(200); await page.screenshot({ path: `out/v83-crear-${W}.png`, fullPage: false });
const frm = await page.evaluate(() => ({ t: document.querySelector('.modal').textContent, ids: [...document.querySelectorAll('.modal input')].map(i => i.id + '=' + i.value) })); console.log(frm.ids.join(' '));
if (/mio_/.test(frm.t) || !/Crear alimento/.test(frm.t)) fail('formulario enseña el id interno');
await page.fill('#bf-k', '180'); await page.fill('#bf-p', '4'); await page.fill('#bf-c', '18'); await page.fill('#bf-f', '10'); await page.fill('#bf-sg', '60'); await click('#bf-save'); await wait(300);
const mio = await page.evaluate(() => ({ top: nfSearch('mole abuela')[0][1], sel: FL.sel, slot: FL.slot })); console.log(JSON.stringify(mio)); if (!/Mole de mi abuela/.test(mio.top) || mio.slot !== 'cen' || !/^bc_mio_/.test(mio.sel.id)) fail('alimento creado no sale');
await page.evaluate(() => closeModal(true));

/* 4. Mi cocina manda en el plan */
await page.evaluate(() => { DB.days[todayStr()].meals = []; nutTab = 'plan'; showTab('food'); }); await wait(300); await clean();
if (!await page.$('#kc-open')) fail('sin Mi cocina'); else { await click('#kc-open'); await wait(200); }
for (const id of ['huevo', 'pollo', 'atun', 'arroz', 'tortilla', 'platano', 'nopal', 'aguacate']) await click(`[data-kc="${id}"]`);
await wait(400); await page.screenshot({ path: `out/v83-cocina-${W}.png` }); await over('cocina'); await click('#kc-ok'); await wait(250);
const pl = await page.evaluate(() => { const ids = new Set(); for (let i = 0; i < 14; i++) kcPlan(addDays(todayStr(), i)).forEach(m => m.items.forEach(x => ids.add(x.id))); return [...ids]; }); console.log('plan', pl.join());
if (pl.some(x => !['huevo', 'pollo', 'atun', 'arroz', 'tortilla', 'platano', 'nopal', 'aguacate'].includes(x))) fail('el plan usa algo fuera de tu cocina: ' + pl);
const veg = await page.evaluate(() => { const s = nState(), o = s.plan.prefs; s.plan.prefs = ['veg']; const r = kcPlan(todayStr()).flatMap(m => m.items.map(x => x.id)); s.plan.prefs = o; return r; }); if (veg.some(x => ['pollo', 'atun'].includes(x))) fail('vegetariano con carne ' + veg);

/* 5. Palomear: registra, quita, no duplica */
const tot = () => page.evaluate(() => ({ n: DB.days[todayStr()].meals.length, k: dayTotals(todayStr()).kcal }));
await click('.nu-pmeal [data-kck]'); await wait(200); if ((await tot()).n !== 1) fail('palomear no registró');
await click('.nu-pmeal [data-kck]'); await wait(200); if ((await tot()).n !== 0) fail('despalomear no quitó');
await click('.nu-pmeal [data-kck]'); await wait(150); const its = await page.$$eval('.nu-pmeal:first-of-type .nu-pi', x => x.length); await click('.nu-pmeal [data-plog]'); await wait(200);
const c5 = await tot(); if (c5.n !== its) fail(`duplicó: ${c5.n} de ${its}`); if (!await page.$eval('.nu-pmeal [data-plog]', x => x.disabled)) fail('sigue activo tras registrar todo');
await page.evaluate(() => scrollTo(0, 0)); await wait(150); await page.screenshot({ path: `out/v83-plan-${W}.png`, fullPage: true }); await over('plan');
await click('[data-kcu="mano"]'); await wait(200); const hand = await page.$$eval('.nu-pmeal .nu-pi', x => x.map(e => e.lastElementChild.textContent.replace(/\s+/g, ' '))); console.log('mano', hand.join(' | ')); if (!hand.some(h => /palma|puño|pulgar/.test(h))) fail('sin medidas de mano');
if (/⅓ pieza/.test(hand.join()) && /\d ⅓ pieza/.test(hand.join())) fail('fracción ambigua ' + hand);
const fr = await page.evaluate(() => ['2 ⅓ piezas', '1 ⅓ pieza', '3 ⅓ piezas', '4 ⅓ piezas', '5 piezas'].map(kcFrac).join()); if (fr !== '⅔ pieza,⅓ pieza,1 pieza,1⅓ piezas,5 piezas') fail('fracciones ' + fr);
const base = await page.evaluate(() => JSON.stringify(kcPlan(addDays(todayStr(), 3)).map(m => m.items.map(i => i.id)))); await click('[data-kcf="1"]'); await wait(200);
const fx = await page.evaluate(() => [0, 1, 5].map(i => JSON.stringify(kcPlan(addDays(todayStr(), i)).map(m => m.items.map(x => x.id + x.g))))); if (new Set(fx).size !== 1) fail('"Igual cada día" cambia');
await click('[data-kcf="0"]'); await wait(150);

/* 5b. Cambiar, + y −, 5 comidas, deshacer y prefs siguen funcionando con la palomita puesta */
await page.evaluate(() => { DB.days[todayStr()].meals = DB.days[todayStr()].meals.filter(m => m.slot === 'des'); const s = nState(); s.plan.units = 'g'; s.cocina = []; saveData(); renderFood(); }); await clean();
const row = () => page.evaluate(() => { const e = document.querySelector('section:nth-of-type(2).nu-pmeal [data-swap]').closest('.nu-pi'); return [e.querySelector('span b').textContent, e.querySelector('.nu-g b').textContent]; });
const r0 = await row(); await click('section:nth-of-type(2).nu-pmeal [data-swap]'); const r1 = await row(); if (r0[0] === r1[0]) fail('cambiar ingrediente ' + r0);
await click('section:nth-of-type(2).nu-pmeal .nu-g [data-gd]:last-child'); const r2 = await row(); if (r1[1] === r2[1] || r1[0] !== r2[0]) fail('+ no suma ' + r1 + r2);
await click('section:nth-of-type(2).nu-pmeal [data-swap] ~ .nu-g [data-gd]'); if ((await row())[1] !== r1[1]) fail('− no resta');
await click('[data-pn="5"]'); await wait(150); const five = await page.evaluate(() => ({ n: document.querySelectorAll('.nu-pmeal').length, done: document.querySelectorAll('.nu-pmeal .kc-ck.on').length, keys: new Set([...document.querySelectorAll('.nu-pmeal [data-kck]')].map(x => x.dataset.kck)).size, all: document.querySelectorAll('.nu-pmeal [data-kck]').length }));
if (five.n !== 5 || five.done !== its || five.keys !== five.all) fail('5 comidas ' + JSON.stringify(five));
const n0 = (await tot()).n; await page.$$eval('[data-plog]:not(:disabled)', x => x[0].click()); await wait(150); const n1 = (await tot()).n; await page.evaluate(() => [...document.querySelectorAll('button')].find(x => x.textContent === 'Deshacer').click()); await wait(200);
if (n1 <= n0 || (await tot()).n !== n0) fail('deshacer ' + [n0, n1, (await tot()).n]);
await click('[data-pp="veg"]'); await wait(150); if (await page.evaluate(() => kcPlan(todayStr()).some(m => m.items.some(x => PLAN_MEAT.has(x.id))))) fail('veg con carne'); await click('[data-pp="veg"]'); await click('[data-pn="4"]'); await wait(100); await clean();

/* 6. Hoy */
await page.evaluate(() => { nutTab = 'hoy'; window.slotNow = () => 'com'; renderFood(); }); await wait(250); await clean();
const now = await page.evaluate(() => ({ c: (document.querySelector('.kc-now') || {}).textContent, r: document.querySelector('#view-food').textContent.match(/tu rango [\d,]+–[\d,]+/) })); console.log(JSON.stringify(now));
if (!now.c || !/Comida/.test(now.c) || !now.r) fail('Hoy sin plan o sin rango');
await page.evaluate(() => scrollTo(0, 0)); await page.screenshot({ path: `out/v83-hoy-${W}.png`, fullPage: true }); await over('hoy');
if (now.c) { await click('#kc-all'); await wait(250); if ((await page.evaluate(() => DB.days[todayStr()].meals.filter(m => m.slot === 'com').length)) < 3) fail('Comí todo no registró'); }

/* 7. Lista del súper */
await page.evaluate(() => openShop()); await wait(200); const sh = await page.$$eval('.kc [data-sh]', x => x.map(e => e.dataset.sh + ':' + e.closest('.nu-pi').querySelector('.kc-q').textContent)); console.log('súper', sh.join(' | '));
if (sh.length < 5) fail('lista corta'); await click('.kc [data-sh]'); await page.screenshot({ path: `out/v83-super-${W}.png` }); await over('súper');
if (!await page.evaluate(() => Object.keys(DB.nutri.lista.ok).length)) fail('no se palomea la lista'); await page.evaluate(() => closeModal(true));

/* 8. Calendario y aviso de estancamiento */
await page.evaluate(() => {
  const t = todayStr(), k = targets().kcal; [1, 1.05, 0.85, 0.5, 1, 1, 1, 0.98, 1.02, 1, 1, 1, 1, 1].forEach((r, i) => { const d = addDays(t, -i - 1); if (i === 6) return; day(d).meals = [{ name: 'x', p: targets().protein * r, c: 0, f: 0, kcal: k * r, slot: 'com' }]; });
  nState().phases[0].start = addDays(t, -40); for (let i = 0; i < 21; i++) day(addDays(t, -i)).weight = 80 + (i % 2) * 0.1; saveData(); nutTab = 'hist'; renderFood(); });
await wait(250); if (await page.$$eval('.kc-grid button', x => x.length) < 1) fail('sin calendario'); await page.evaluate(() => { document.querySelector('.kc-cal').scrollIntoView(); }); await page.screenshot({ path: `out/v83-cal-${W}.png` }); await over('calendario');
const kd = await page.evaluate(() => [1, 3, 4, 7].map(i => kcDay(addDays(todayStr(), -i)).k).join()); if (kd !== 'in,near,far,no') fail('colores ' + kd);
await page.$$eval('[data-kcd]', x => x[0].click()); await wait(150); if (!await page.$('#kd-add')) fail('el día no abre'); await page.evaluate(() => closeModal(true));
await click('[data-kcmo="-1"]'); await wait(100);
const nt = await page.evaluate(() => {
  const N = notifCfg(); N.on = true; const a = nAdvice(), now = Date.now(), f = t => kcAdviceNotif(t), r1 = f(now), out = { st: a.st, title: a.title, d: a.delta, r1, inAll: buildReminders(now).some(x => x.type === 'plan') };
  N.advFor = r1 && r1.key; N.advAt = r1 && r1.at; out.same = !!r1 && f(now + 1000).at === r1.at; out.later = r1 && f(r1.at + 864e5); nState().log.push({ date: todayStr(), delta: 0, applied: false, why: 'x: ' + a.title }); N.advFor = null; N.advAt = null; out.skip = f(now); return out; });
console.log(JSON.stringify(nt)); if (nt.st !== 'adjust' || !nt.r1 || !nt.inAll || !nt.same || nt.later || nt.skip) fail('aviso ' + JSON.stringify(nt));
/* 9. Sin estrategia elegida no truena nada */
await page.evaluate(() => { closeModal(true); DB.nutri = null; ['hoy', 'plan', 'hist'].forEach(t => { nutTab = t; renderFood(); }); openFoodLog(todayStr(), 'com'); }); await wait(200);
console.log('ERRORS', JSON.stringify(errs)); await b.close();
