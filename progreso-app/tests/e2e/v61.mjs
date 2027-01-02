import { chromium } from 'playwright';
// 46.5 · Código de barras por capas: cámara (ZXing) → Mis productos → Open Food Facts (simulado) → captura de etiqueta.
// Requiere out/bc.y4m: python3 ../ean13.py 7501000111206 bc.png && ffmpeg -loop 1 -i bc.png -t 3 -r 15 -pix_fmt yuv420p bc.y4m
const b = await chromium.launch({ args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--use-file-for-fake-video-capture=bc.y4m'] });
const ctx = await b.newContext({ viewport: { width: 393, height: 851 }, deviceScaleFactor: 2, permissions: ['camera'] });
const page = await ctx.newPage(); await page.addInitScript(() => { window.MP_DEFAULT_PLAN = 'gym'; });
const errors = []; page.on('pageerror', e => errors.push(e.message)); page.on('console', m => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errors.push(m.text()); });
let offCalls = [], offMode = 'ok';
await page.route('https://world.openfoodfacts.org/**', async r => {
  const u = r.request().url(); offCalls.push(u);
  if (offMode === 'down') return r.abort('internetdisconnected');
  if (/7501000111206/.test(u)) return r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ status: 1, product: { product_name: 'Pan Blanco Grande', brands: 'Bimbo,Grupo Bimbo', serving_quantity: 56.4, product_quantity: 680, nutriments: { 'energy-kcal_100g': 237.6, proteins_100g: 8.5, carbohydrates_100g: 45.9, fat_100g: 2.5, sodium_100g: 0.44 } } }) });
  return r.fulfill({ status: 404, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: '{"status":0,"status_verbose":"product not found"}' });
});
const pause = ms => new Promise(r => setTimeout(r, ms));
await page.goto('http://127.0.0.1:8765/index.html');
await page.fill('#ob-name', 'Daniel'); for (let k = 0; k < 6; k++) await page.click('#ob-next');
await page.click('[data-ch="level|avanzado"]'); await page.click('#ob-next');
await pause(900); for (let i = 0; i < 3; i++) await page.click('#gd-next'); await pause(1500);
const ev = (f, a) => page.evaluate(f, a);
const clean = () => ev(() => { const p = document.getElementById('md-pop'); if (p) p.remove(); document.querySelectorAll('.hy-toast,.hype').forEach(x => x.remove()); });
const R = {};
const typed = c => ev(c => { const i = document.getElementById('bc-code'); i.value = c; document.getElementById('bc-go').click(); return document.getElementById('bc-st')?.textContent; }, c);
R.detector = await ev(() => 'BarcodeDetector' in window);
R.valid = await ev(() => [bcValid('7501000111206'), bcValid('7501000111207'), bcValid('12345'), bcValid('036000291452')]);
await clean(); await ev(() => { showTab('food'); openFoodLog(todayStr(), 'des'); }); await pause(300);
R.ui = await ev(() => ({ scan: !!document.getElementById('fl-scan'), chips: [...document.querySelectorAll('[data-fll]')].map(b => b.textContent) }));
await ev(() => document.querySelector('[data-fll=emp]').click());
R.empty = await ev(() => document.querySelector('.fl-list').textContent.trim());
await page.screenshot({ path: 'v61-1-registro.png' });
// Capa 1 + 3: cámara → OFF
await ev(() => document.getElementById('fl-scan').click());
await page.waitForFunction(() => { const v = document.getElementById('bc-v'); return v && v.readyState >= 2; }); await page.screenshot({ path: 'v61-2-camara.png' });
await page.waitForSelector('#fl-root .fl-ed', { timeout: 15000 });
R.scan = await ev(() => ({ sel: FL.sel, ed: document.querySelector('.fl-ed').textContent.replace(/\s+/g, ' '), prod: nState().prods['7501000111206'] }));
R.offCalls = offCalls.length; R.offUrl = offCalls[0];
await page.screenshot({ path: 'v61-3-encontrado.png' });
await ev(() => document.getElementById('fl-add').click());
await ev(() => document.getElementById('fl-save').click());
R.meal = await ev(() => (DB.days[todayStr()].meals || []).map(m => [m.name, m.kcal, m.g]));
// Capa 2: segunda vez sale del teléfono
offCalls = [];
await ev(() => { openFoodLog(todayStr(), 'sna'); document.getElementById('fl-scan').click(); });
await page.waitForSelector('#bc-code'); await typed('7501000111206');
await page.waitForSelector('#fl-root .fl-ed'); R.local = { offCalls: offCalls.length, sel: await ev(() => FL.sel.id) };
// Capa 4: no está en OFF → captura por porción
const code2 = await ev(() => { for (let d = 0; d < 10; d++) if (bcValid('750105530007' + d)) return '750105530007' + d; });
await ev(() => document.getElementById('fl-scan').click()); await page.waitForSelector('#bc-code');
R.invalid = await typed('12345');
await typed(code2);
await page.waitForSelector('#bf-save'); R.formWhy = await ev(() => document.querySelector('.bc-form p.small').textContent);
await page.fill('#bf-n', 'Yogur griego natural'); await page.fill('#bf-b', 'Prueba'); await page.fill('#bf-sg', '150');
await page.click('[data-per=por]');
for (const [k, v] of [['k', '130'], ['p', '15'], ['c', '6'], ['f', '5'], ['na', '75']]) await page.fill('#bf-' + k, v);
await page.screenshot({ path: 'v61-4-captura.png' });
await page.click('#bf-save'); await page.waitForSelector('#fl-root .fl-ed');
R.captured = await ev(c => ({ prod: nState().prods[c], row: NF_BY['bc_' + c].slice(0, 9), ed: document.querySelector('.fl-prev').textContent }), code2);
// Cambiar base por 100 g ↔ porción en el formulario
await ev(() => document.getElementById('bc-fix').click()); await page.waitForSelector('#bf-save');
R.fixPor = await ev(() => ['k', 'p', 'na'].map(k => document.getElementById('bf-' + k).value));
await page.click('[data-per="100"]'); R.fix100 = await ev(() => ['k', 'p', 'na'].map(k => document.getElementById('bf-' + k).value));
await page.click('#bf-x');
// Sin conexión → captura
offMode = 'down';
const code3 = await ev(() => { for (let d = 0; d < 10; d++) if (bcValid('750100011199' + d)) return '750100011199' + d; });
await ev(() => document.getElementById('fl-scan').click()); await page.waitForSelector('#bc-code');
await typed(code3); await page.waitForSelector('#bf-save');
R.down = await ev(() => document.querySelector('.bc-form p.small').textContent);
await page.click('#bf-x');
// Interruptor apagado: no sale a internet
await ev(() => closeModal(true)); offCalls = []; offMode = 'ok';
await ev(() => { nutTab = 'aj'; showTab('food'); }); await pause(300); await clean();
R.aj = await ev(() => document.getElementById('na-bc')?.textContent + ' | ' + document.querySelector('#na-bc + p').textContent);
await ev(() => document.querySelector('[data-bc="0"]').click());
R.off = await ev(() => nState().bcOnline);
await ev(() => { openFoodLog(todayStr(), 'com'); document.getElementById('fl-scan').click(); }); await page.waitForSelector('#bc-code');
R.offNote = await ev(() => [...document.querySelectorAll('.bc-scan p.small')].map(p => p.textContent).find(t => /apagada/.test(t)));
await typed(code3); await page.waitForSelector('#bf-save');
R.offline = { calls: offCalls.length, why: await ev(() => document.querySelector('.bc-form p.small').textContent) };
await page.click('#bf-x');
// Persistencia y búsqueda tras recargar
await ev(() => flushSave()); await page.reload(); await pause(1500);
R.reload = await ev(() => { openFoodLog(todayStr(), 'com'); document.querySelector('[data-fll=emp]').click(); const l = [...document.querySelectorAll('.fl-pick b')].map(b => b.textContent);
  const q = document.getElementById('fl-q'); q.value = 'bimbo'; q.oninput(); return { list: l, search: [...document.querySelectorAll('.fl-pick b')].map(b => b.textContent), on: nState().bcOnline }; });
for (const w of [320, 360]) {
  await page.setViewportSize({ width: w, height: 740 });
  await ev(() => { closeModal(true); bcForm('7501000111206', nState().prods['7501000111206'], 'x'); }); await pause(150);
  const o1 = await ev(() => [...document.querySelectorAll('#modal *')].filter(e => e.getBoundingClientRect().right > innerWidth + 1).map(e => e.id || e.className).slice(0, 4));
  await ev(() => { closeModal(true); openFoodLog(todayStr(), 'com'); }); await pause(150);
  const o2 = await ev(() => [...document.querySelectorAll('#modal *')].filter(e => e.getBoundingClientRect().right > innerWidth + 1).map(e => e.id || e.className).slice(0, 4));
  R['ovf' + w] = [o1, o2];
}
await ev(() => closeModal(true));
console.log(JSON.stringify(R, null, 1)); console.log('ERRORS', errors); await b.close();
