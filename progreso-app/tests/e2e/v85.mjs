import { chromium } from 'playwright';
// 50.1 · Registrar comida: primero lo que comiste hoy; "Repetir" es una lista más
const W = Number(process.argv[2]) || 393;
const b = await chromium.launch(); const page = await (await b.newContext({ viewport: { width: W, height: 852 } })).newPage();
const errs = []; page.on('pageerror', e => errs.push(e.message)); page.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
const fail = m => errs.push(m), wait = t => page.waitForTimeout(t), ev = (f, a) => page.evaluate(f, a), click = s => page.$eval(s, e => e.click());
const eq = (a, x, n) => { if (JSON.stringify(a) !== JSON.stringify(x)) fail(`${n}: ${JSON.stringify(a)} ≠ ${JSON.stringify(x)}`); };
const clean = () => ev(() => { document.querySelectorAll('#md-pop,.zl,.hype').forEach(e => e.remove()); document.querySelectorAll('#toast').forEach(e => e.style.visibility = 'hidden'); });
const shot = n => page.screenshot({ path: `out/v85-${n}-${W}.png` });
const over = async n => { const o = await ev(() => [...document.querySelectorAll('.modal *, section.view.active *')].filter(e => e.offsetParent && e.getBoundingClientRect().right > innerWidth + 1 && !e.closest('[data-hscroll],.chips,.seg.scroll')).slice(0, 3).map(e => e.className + '|' + e.textContent.slice(0, 30))); if (o.length) fail('desborde ' + n + ' ' + JSON.stringify(o)); };
await page.addInitScript(() => { window.MP_DEFAULT_PLAN = 'gym'; }); await page.goto('http://127.0.0.1:8765/index.html');
await page.fill('#ob-name', 'Dan'); for (let k = 0; k < 6; k++) await page.click('#ob-next'); await page.click('[data-ch="level|avanzado"]'); await page.click('#ob-next'); await wait(900);
for (let i = 0; i < 4; i++) { const g = await page.$('#gd-next'); if (g && await g.isVisible()) await g.click(); }
await ev(() => { closeModal(true); nState(); nStartPhase('volumen', 'x'); window.mk = (id, u, n, slot) => { const f = NF_BY[id], g = Math.round(flUnits(f)[u] * n), m = nfMacros(f, g); return { name: `${nfName(f)} · ${nuQty(u, n, g)}`, p: m.p, c: m.c, f: m.f, s: 0, kcal: m.kcal, slot, fid: id, g, t: Date.now() }; };
  day(addDays(todayStr(), -1)).meals = [mk('huevo', 'g', 150, 'des'), mk('tortilla', 'g', 60, 'des')]; nState().recents = [{ id: 'arroz', u: 'g', n: 150, g: 150 }, { id: 'pollo', u: 'g', n: 150, g: 150 }]; saveData(); });
/* Vacío: sin bloque de ayer, los recientes a la vista */
await ev(() => { showTab('food'); openFoodLog(todayStr(), 'des'); }); await wait(400); await clean(); await shot('vacio'); await over('vacío');
const T = await ev(() => $('#modal').textContent); if (/ayer|1 toque/i.test(T)) fail('sigue lo de ayer a la vista'); if (!/Hoy llevas0 de/.test(T)) fail('sin encabezado');
eq(await ev(() => { const x = document.querySelector('[data-fls="des"]'); return x.scrollWidth <= x.clientWidth + 1; }), true, 'Desayuno cortado');
/* Con comida */
await ev(() => { day(todayStr()).meals = [mk('huevo', 'g', 150, 'des'), mk('tortilla', 'g', 60, 'des'), mk('pollo', 'g', 180, 'com'), mk('arroz', 'g', 200, 'com'), { name: 'Pastel de la abuela', p: 4, c: 40, f: 12, kcal: 284, s: 0, slot: 'x' }]; saveData(); flRender(); }); await wait(200); await shot('lista'); await over('lista');
eq(await ev(() => [...document.querySelectorAll('#fl-root .cm-day summary span')].map(e => e.textContent)), ['Desayuno', 'Comida', 'Sin horario'], 'horarios'); eq(await ev(() => document.querySelectorAll('#fl-root .cm-it').length), 5, 'alimentos');
eq(await ev(() => [...document.querySelectorAll('#fl-root .cm-day, #fl-root .fl-lists')].map(e => e.className.split(' ')[0])), ['cm-day', 'chips'], 'lista antes que recientes');
const y0 = await ev(() => Math.round(document.querySelector('.fl-list').getBoundingClientRect().top)); console.log('recientes empiezan en', y0);
/* Quitar y deshacer vuelve al mismo lugar */
const n0 = await ev(() => DB.days[todayStr()].meals.map(m => m.name)); await click('#fl-root [data-cmx="1"]'); await wait(250); eq(await ev(() => DB.days[todayStr()].meals.length), 4, 'quitar'); await shot('quitar');
await page.click('#snack-act'); await wait(250); eq(await ev(() => DB.days[todayStr()].meals.map(m => m.name)), n0, 'deshacer');
/* Buscar y elegir: la lista se aparta */
await page.fill('#fl-q', 'pollo'); await wait(300); if (await page.$('#fl-root .cm-day')) fail('la lista estorba al buscar'); await page.fill('#fl-q', ''); await wait(200);
/* Repetir, escondido hasta pedirlo */
await click('[data-fll="rep"]'); await wait(150); await shot('repetir'); await over('repetir'); await click('[data-cmf="0"]'); await wait(300); eq(await ev(() => DB.days[todayStr()].meals.length), 7, 'repetir'); if (await page.$('#fl-root')) fail('no cerró');
/* Muchos alimentos: solo el horario actual abierto; tocar abre y se recuerda */
await ev(() => { const M = day(todayStr()).meals; M.push(mk('atun', 'g', 100, 'cen'), mk('platano', 'g', 120, 'sna')); saveData(); openFoodLog(todayStr(), 'com'); }); await wait(200);
eq(await ev(() => [...document.querySelectorAll('#fl-root .cm-day details')].map(d => d.open)), [false, true, false, false, false], 'plegado'); await page.click('#fl-root .cm-day summary'); await ev(() => flRender()); eq(await ev(() => document.querySelector('#fl-root .cm-day details').open), true, 'recuerda'); await shot('muchos');
/* Otro día y horario sin nada que repetir */
await ev(() => openFoodLog(addDays(todayStr(), -1), 'cen')); await wait(150); if (!/^El .* comiste/.test(await page.$eval('#fl-root .cm-dh', e => e.textContent))) fail('otro día'); if (await page.$('[data-fll="rep"]')) fail('Repetir sin opciones');
/* Pantalla Comida */
await ev(() => { closeModal(true); nutTab = 'hoy'; render('food'); scrollTo(0, 0); }); await wait(300); await clean(); await shot('hoy'); await over('hoy');
eq(await ev(() => [document.querySelectorAll('#view-food .cm-it').length, document.querySelectorAll('#view-food .card.keep table').length, /de ayer/.test($('#view-food').textContent)]), [9, 0, false], 'pantalla Comida');
await ev(() => { scrollTo(0, 300); }); await click('#view-food [data-cmx="0"]'); await wait(250); eq(await ev(() => document.querySelectorAll('#view-food .cm-it').length), 8, 'quitar en Comida');
console.log('ERRORS', JSON.stringify(errs)); await b.close();
