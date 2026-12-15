import { chromium } from 'playwright';
// Inventario de arquitectura: por pantalla, alto total, tarjetas, botones visibles y encabezados.
const b = await chromium.launch(); const page = await (await b.newContext({ viewport: { width: 393, height: 800 } })).newPage();
await page.addInitScript(() => { window.MP_DEFAULT_PLAN = 'gym'; });
await page.goto('http://127.0.0.1:8765/index.html');
await page.fill('#ob-name', 'Daniel'); for (let k = 0; k < 6; k++) await page.click('#ob-next');
await page.click('[data-ch="level|avanzado"]'); await page.click('#ob-next');
await page.waitForTimeout(900); for (let i = 0; i < 4; i++) await page.click('#gd-next'); await page.waitForTimeout(1200);
const inv = async (label, js) => {
  await page.evaluate(js => { document.getElementById('md-pop')?.remove(); try { closeModal(true); } catch (e) {} eval(js); scrollTo(0, 0); }, js); await page.waitForTimeout(350);
  const r = await page.evaluate(() => {
    const v = document.querySelector('.modal-bg.open .modal') || document.querySelector('section.view.active');
    const vis = e => { const q = e.getBoundingClientRect(); return q.width > 0 && q.height > 0 && !e.closest('[hidden]'); };
    const t = e => (e.innerText || '').replace(/\s+/g, ' ').trim().slice(0, 48);
    const heads = [...v.querySelectorAll('h2,h3,.ds-h,summary,.eyebrow,.hx-eyebrow,.fold > button b, .kit-item b')].filter(vis).map(t).filter(Boolean);
    return { altoPantallas: +(v.scrollHeight / innerHeight).toFixed(1), botones: [...v.querySelectorAll('button')].filter(vis).length, tarjetas: [...v.querySelectorAll('.card,.hero,.fold,.kit-item,.np-card')].filter(vis).length, encabezados: [...new Set(heads)].slice(0, 40) };
  });
  console.log('## ' + label, JSON.stringify({ alto: r.altoPantallas, botones: r.botones, tarjetas: r.tarjetas })); console.log('   ' + r.encabezados.join(' | '));
};
await inv('Hoy', "showTab('home')");
await inv('Plan', "showTab('train')");
await inv('HYROX', "showTab('hyrox')");
await inv('Comida·Hoy', "nutTab='hoy'; showTab('food')");
await inv('Progreso', "showTab('progress')");
await inv('Perfil', "showTab('more')");
await inv('Logros', "showTab('logros')");
await inv('Botón +', "document.querySelector('.fab').click()");
console.log('Nutrición pestañas:', await page.evaluate(() => N_TABS.map(x => x[1]).join(', ')));
console.log('Progreso modos:', await page.evaluate(() => [...document.querySelectorAll('#view-progress [data-pm], #view-progress .seg button')].map(b => b.textContent.trim()).join(', ')));
await b.close();
