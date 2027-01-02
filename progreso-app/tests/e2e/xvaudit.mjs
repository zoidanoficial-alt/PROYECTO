import { chromium } from 'playwright';
const b = await chromium.launch(); const page = await (await b.newContext()).newPage();
await page.goto('http://127.0.0.1:8765/index.html'); await page.waitForTimeout(800);
console.log(await page.evaluate(() => {
  const out = {};
  const scan = (label, v, depth = 0) => {
    if (depth > 6 || !v) return;
    if (Array.isArray(v)) { if (typeof v[0] === 'string' && v.length <= 4 && v[0].length > 2 && v[0].length < 60 && /^[A-ZÁÉÍÓÚÑ0-9]/.test(v[0])) (out[label] = out[label] || new Set()).add(v[0]); v.forEach(x => scan(label, x, depth + 1)); }
    else if (typeof v === 'object') Object.values(v).forEach(x => scan(label, x, depth + 1));
  };
  for (const g of ['HX_ROUTINES', 'HXR', 'RETOS', 'XM_WOD', 'NAV_WOD', 'CBUM', 'CB_RUT', 'CHAMPS', 'PECHO', 'CB_WORKOUTS', 'HR_WEEKS', 'HR_RACE', 'PEC_LIST', 'ATH_BLOCKS']) if (window[g] !== undefined || (() => { try { return eval(g); } catch (e) { return undefined; } })()) scan(g, eval(g));
  return Object.entries(out).map(([k, s]) => k + ': ' + [...s].filter(n => !xvFind(n) && !EX_PHOTO[n]).join(' | ')).join('\n');
}));
await b.close();
