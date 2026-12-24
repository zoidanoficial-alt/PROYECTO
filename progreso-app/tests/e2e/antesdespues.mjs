import { chromium } from 'playwright';
// Capturas para comparar: node ../antesdespues.mjs <prefijo>
const pre = process.argv[2] || 'antes';
const b = await chromium.launch(); const page = await (await b.newContext({ viewport: { width: 393, height: 852 }, deviceScaleFactor: 2 })).newPage();
const errs = []; page.on('pageerror', e => errs.push(e.message));
await page.addInitScript(() => { window.MP_DEFAULT_PLAN = 'gym'; });
await page.goto(process.env.URL || 'http://127.0.0.1:8765/index.html');
await page.fill('#ob-name', 'Daniel'); for (let k = 0; k < 6; k++) await page.click('#ob-next');
await page.click('[data-ch="level|avanzado"]'); await page.click('#ob-next');
await page.waitForTimeout(900);
for (let i = 0; i < 4; i++) { const g = await page.$('#gd-next'); if (g && await g.isVisible()) await g.click(); }
await page.evaluate(() => { try { localStorage.setItem('fierro.tour', '1'); } catch (e) {} document.querySelectorAll('.tour, #tour, .fx-tour').forEach(e => e.remove()); try { closeModal(true); } catch (e) {} });
await page.waitForTimeout(800);
const shots = [['hoy', "showTab('home')"], ['entrenar', "showTab('train')"], ['comida', "showTab('food')"], ['progreso', "showTab('progress')"], ['perfil', "showTab('more')"], ['mas', "document.querySelector('.fab').click()"]];
for (const [n, js] of shots) {
  await page.evaluate(js => { document.getElementById('md-pop')?.remove(); try { closeModal(true); } catch (e) {} eval(js); scrollTo(0, 0); }, js); await page.waitForTimeout(500);
  const m = await page.evaluate(() => { const v = document.querySelector('.modal-bg.open .modal') || document.querySelector('section.view.active'); const vis = e => { const q = e.getBoundingClientRect(); return q.width > 0 && q.height > 0 && !e.closest('[hidden]') && !(e.parentElement && e.parentElement.closest('details:not([open])')); };
    return { pantallas: +(v.scrollHeight / innerHeight).toFixed(1), botones: [...v.querySelectorAll('button')].filter(vis).length, tarjetas: [...v.querySelectorAll('.card,.hero,.fold,.kit-item,.np-card')].filter(vis).length, nav: document.querySelectorAll('#tabs button:not([hidden])').length }; });
  console.log(n, JSON.stringify(m));
  await page.screenshot({ path: `${pre}-${n}.png` });
}
console.log('ERRORS', errs);
await b.close();
