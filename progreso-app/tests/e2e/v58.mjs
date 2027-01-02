import { chromium } from 'playwright';
// 46.1 · Botón propio de Nutrición en la barra de abajo.
const b = await chromium.launch(); const R = {}; const errors = [];
for (const W of [320, 360, 393]) {
  const page = await (await b.newContext({ viewport: { width: W, height: 760 }, deviceScaleFactor: 2 })).newPage();
  await page.addInitScript(() => { window.MP_DEFAULT_PLAN = 'gym'; });
  page.on('pageerror', e => errors.push(W + ' ' + e.message));
  await page.clock.install({ time: new Date('2026-12-14T10:00:00') });
  await page.goto('http://127.0.0.1:8765/index.html');
  await page.fill('#ob-name', 'Daniel'); for (let k = 0; k < 6; k++) await page.click('#ob-next');
  await page.click('[data-ch="level|avanzado"]'); await page.click('#ob-next');
  await page.clock.runFor(900); for (let i = 0; i < 3; i++) await page.click('#gd-next'); await page.clock.runFor(8600);
  await page.evaluate(() => { const p = document.getElementById('md-pop'); if (p) p.remove(); });
  const r = {};
  for (const t of ['food', 'home', 'train', 'hyrox', 'progress', 'logros', 'more']) {
    await page.evaluate(t => { const p = document.getElementById('md-pop'); if (p) p.remove(); document.querySelector('#tabs [data-tab=' + t + ']').click(); }, t);
    await page.clock.runFor(400);
    r[t] = await page.evaluate(t => {
      const nav = document.getElementById('tabs').getBoundingClientRect();
      const btns = [...document.querySelectorAll('#tabs button')].filter(x => !x.hidden && x.offsetParent);
      const over = btns.filter(x => { const rc = x.getBoundingClientRect(); return rc.right > nav.right + 1 || rc.left < nav.left - 1 || rc.top > nav.top + 30; }).map(x => x.dataset.tab);
      const on = document.querySelector('#tabs button.on')?.dataset.tab;
      const lbl = document.querySelector('#tabs button.on .tl'); const trunc = lbl ? lbl.scrollWidth > lbl.clientWidth + 1 : null;
      return { n: btns.length, on, view: document.querySelector('section.view.active')?.id, over, trunc, title: document.getElementById('hdr-title').textContent.slice(0, 20) };
    }, t);
    await new Promise(r => setTimeout(r, 700)); r[t + 'W'] = await page.evaluate(() => { const l = document.querySelector('#tabs button.on .tl'); return l ? [l.scrollWidth, l.clientWidth] : null; }); if (t === 'food') await page.screenshot({ path: `v58-${W}-nutricion.png` });
  }
  R[W] = r;
  await page.close();
}
console.log(JSON.stringify(R, null, 1)); console.log('ERRORS', errors); await b.close();
