import { chromium } from 'playwright';
const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 393, height: 852 }, deviceScaleFactor: 2 }); const page = await ctx.newPage();
const errs = []; page.on('pageerror', e => errs.push(e.message));
await page.goto('http://127.0.0.1:8765/index.html'); await page.waitForTimeout(800);
await page.fill('#ob-name', 'Dan'); for (let i = 0; i < 6; i++) await page.click('#ob-next');
await page.click('[data-ch="level|avanzado"]'); await page.click('#ob-next');
for (let i = 0; i < 4; i++) { const g = await page.$('#gd-next'); if (g) await g.click(); }
await page.waitForTimeout(400);
// audit: every WOD step + EX + hyrox routine names
const miss = await page.evaluate(() => {
  const names = new Set();
  for (const list of Object.values(WODS)) for (const w of list) for (const p of w.b) names.add(p[0]);
  Object.keys(EX).forEach(n => names.add(n));
  return [...names].filter(n => !EX_PHOTO[n] && !xvFind(n));
});
console.log('SIN IMAGEN', miss.length, miss.join(' | '));
for (const [id, file] of [['cf1', 'xv-cf'], ['yg1', 'xv-yoga'], ['pl1', 'xv-pil'], ['ca1', 'xv-cardio']]) {
  const ok = await page.evaluate(id => { const w = wodById(id) || (WODS[{cf:'crossfit',yg:'yoga',pl:'pilates',ca:'cardio'}[id.slice(0,2)]] || [])[0]; if (!w) return false; startWod(w.id); return true; }, id);
  if (!ok) { console.log('no wod', id); continue; }
  await page.waitForTimeout(900); await page.screenshot({ path: file + '.png' });
  await page.evaluate(() => { WP = null; MODAL_LOCK = false; closeModal(); });
}
console.log('ERRORS', errs);
await b.close();
