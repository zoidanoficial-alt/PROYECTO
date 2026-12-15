import { chromium } from 'playwright';
// 46.4 · Cocina de CBum: recetas por fase ligadas al entreno, su porción / tu porción y registrar.
const b = await chromium.launch(); const page = await (await b.newContext({ viewport: { width: 393, height: 851 }, deviceScaleFactor: 2 })).newPage(); await page.addInitScript(() => { window.MP_DEFAULT_PLAN = 'gym'; });
const errors = []; page.on('pageerror', e => errors.push(e.message)); page.on('console', m => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errors.push(m.text()); });
await page.clock.install({ time: new Date('2026-12-14T13:00:00') });
await page.goto('http://127.0.0.1:8765/index.html');
await page.fill('#ob-name', 'Daniel'); for (let k = 0; k < 6; k++) await page.click('#ob-next');
await page.click('[data-ch="level|avanzado"]'); await page.click('#ob-next');
await page.clock.runFor(900); for (let i = 0; i < 4; i++) await page.click('#gd-next'); await page.clock.runFor(8600);
const ev = (f, a) => page.evaluate(f, a);
const clean = () => ev(() => { const p = document.getElementById('md-pop'); if (p) p.remove(); document.querySelectorAll('.hy-toast,.hype').forEach(x => x.remove()); });
const R = {};
R.data = await ev(() => ({ n: CBK.length, missing: CBK.flatMap(r => r.i.filter(([id]) => !NF_BY[id]).map(x => r.id + ':' + x[0])), fases: Object.keys(CBK_FASES).map(f => CBK.filter(r => r.f === f).length),
  mac: CBK.filter(r => r.his).map(r => [r.id, r.his.kcal, cbkMac(r.i).kcal]), tg: targets().protein, meals: nState().plan.meals }));
await clean(); await ev(() => { nutTab = 'apr'; showTab('food'); window.scrollTo(0, 0); }); await page.clock.runFor(500); await clean();
R.tool = await ev(() => document.getElementById('np-t-cb')?.textContent);
await ev(() => document.getElementById('np-t-cb').click()); await page.clock.runFor(300);
R.list = await ev(() => [...document.querySelectorAll('.cbk-item')].map(b => b.textContent));
await page.screenshot({ path: 'v60-1-lista.png' });
await ev(() => document.querySelector('[data-cbf=vol]').click());
R.vol = await ev(() => [...document.querySelectorAll('.cbk-item b')].map(b => b.textContent));
await ev(() => { document.querySelector('.cbk-reglas').open = true; document.querySelector('.cbk-reglas').scrollIntoView(); });
await page.screenshot({ path: 'v60-2-reglas.png' });
await ev(() => { document.querySelector('[data-cbf=def]').click(); document.querySelector('[data-cbr=pk22]').click(); });
R.tu = await ev(() => ({ mac: document.querySelector('.cbk-mac').textContent, ing: [...document.querySelectorAll('.cbk-ing div')].map(d => d.textContent) }));
await page.screenshot({ path: 'v60-3-receta.png' });
await ev(() => document.querySelector('[data-cbm="0"]').click());
R.su = await ev(() => ({ mac: document.querySelector('.cbk-mac').textContent, ing: [...document.querySelectorAll('.cbk-ing div b')].map(d => d.textContent) }));
await ev(() => { document.querySelector('[data-cbr]') ; CBK_UI.r = 'pk23'; cbkRender(); });
R.his = await ev(() => [...document.querySelectorAll('#cbk-root p.small')].map(p => p.textContent).find(t => /Su app/.test(t)));
await ev(() => { CBK_UI.mine = true; cbkRender(); document.getElementById('cbk-log').click(); });
await page.clock.runFor(300);
R.basket = await ev(() => ({ slot: FL.slot, items: [...document.querySelectorAll('.fl-bi span')].map(s => s.textContent) }));
await ev(() => document.getElementById('fl-save').click());
R.meals = await ev(() => (DB.days[todayStr()].meals || []).map(m => [m.fid, m.g, m.kcal, m.slot]));
for (const w of [320, 360]) { await page.setViewportSize({ width: w, height: 760 }); await ev(() => openCbKitchen('tun23')); await page.clock.runFor(200);
  R['ovf' + w] = await ev(() => { const m = document.getElementById('modal'); return [...m.querySelectorAll('*')].filter(e => e.getBoundingClientRect().right > innerWidth + 1).map(e => e.className).slice(0, 5); }); }
await page.screenshot({ path: 'v60-4-320.png' });
console.log(JSON.stringify(R, null, 1)); console.log('ERRORS', errors); await b.close();
