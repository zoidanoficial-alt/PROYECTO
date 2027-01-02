import { chromium } from 'playwright';
const b = await chromium.launch(); const page = await (await b.newContext({ viewport: { width: 900, height: 1400 } })).newPage();
const errs = []; page.on('pageerror', e => errs.push(e.message));
await page.goto('http://127.0.0.1:8765/index.html'); await page.waitForTimeout(800);
await page.evaluate(() => {
  const d = document.createElement('div'); d.id = 'sheet'; d.style.cssText = 'position:fixed;inset:0;z-index:99999;background:#222;display:flex;flex-wrap:wrap;gap:6px;padding:6px;overflow:auto';
  d.innerHTML = Object.keys(XV_POSES).map(k => `<div style="width:210px;color:#fff;font:11px sans-serif">${xvPose(k)}<br>${k}</div>`).join('');
  document.body.appendChild(d);
  d.querySelectorAll('animate,animateTransform').forEach(a => a.remove());
});
await page.screenshot({ path: 'poses-A.png', fullPage: false });
await page.evaluate(() => { const d = document.getElementById('sheet'); d.innerHTML = Object.keys(XV_POSES).map(k => `<div style="width:210px;color:#fff;font:11px sans-serif">${xvPose(k).replace(/<animate[^>]*>/g,'')}<br>${k}</div>`).join(''); });
// fase B: swap A and B
await page.evaluate(() => { const d = document.getElementById('sheet'); d.innerHTML = Object.keys(XV_POSES).map(k => { const p = XV_POSES[k]; return `<div style="width:210px;color:#fff;font:11px sans-serif"><svg viewBox="0 0 200 140" width="200"><rect width="200" height="140" fill="#0e0e0e"/>${XV_MAT}${(XV_EQ[k]||'')}${artFigure(p[1], p[1])}</svg><br>${k} B</div>`; }).join(''); });
await page.screenshot({ path: 'poses-B.png' });
console.log('ERRORS', errs);
await b.close();
