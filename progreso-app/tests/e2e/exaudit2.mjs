import { chromium } from 'playwright';
const b = await chromium.launch(); const page = await (await b.newContext()).newPage();
await page.goto('http://127.0.0.1:8765/index.html'); await page.waitForTimeout(800);
const r = await page.evaluate(() => {
  const m = {};
  for (const [disc, list] of Object.entries(WODS)) for (const w of list) for (const p of (w.b || w.parts || w.steps || [])) { const n = Array.isArray(p) ? p[0] : p.n; if (n) (m[n] = m[n] || new Set()).add(disc); }
  return Object.entries(m).map(([n, s]) => n + '  <' + [...s].join(',') + '>' + (EX_PHOTO[n] ? ' FOTO' : ''));
});
console.log(r.length); console.log(r.join('\n'));
console.log(await page.evaluate(() => Object.keys(WODS[Object.keys(WODS)[0]][0]).join(',') + ' :: ' + JSON.stringify(WODS[Object.keys(WODS)[0]][0]).slice(0, 300)));
await b.close();
