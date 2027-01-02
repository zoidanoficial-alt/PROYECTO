import { chromium } from 'playwright';
const b = await chromium.launch(); const page = await (await b.newContext()).newPage();
await page.goto('http://127.0.0.1:8765/index.html'); await page.waitForTimeout(800);
const r = await page.evaluate(() => {
  const names = new Map(); const add = (n, src) => { if (typeof n === 'string' && n.length > 1) { if (!names.has(n)) names.set(n, new Set()); names.get(n).add(src); } };
  Object.keys(EX).forEach(n => add(n, 'EX'));
  const walk = (o, src, d = 0) => { if (!o || d > 7) return; if (Array.isArray(o)) { if (typeof o[0] === 'string' && EX[o[0]] !== undefined) add(o[0], src); o.forEach(x => walk(x, src, d + 1)); } else if (typeof o === 'object') Object.values(o).forEach(x => walk(x, src, d + 1)); };
  for (const k of ['ROUTINES', 'COMP_ROUTINES']) try { walk(eval(k), k); } catch (e) {}
  // nombres usados en rutinas aunque no estén en EX
  const used = new Set(); const walk2 = (o, d = 0) => { if (!o || d > 8) return; if (Array.isArray(o)) { if (typeof o[0] === 'string' && typeof o[1] === 'number') used.add(o[0]); o.forEach(x => walk2(x, d + 1)); } else if (typeof o === 'object') Object.values(o).forEach(x => walk2(x, d + 1)); };
  try { walk2(ROUTINES); walk2(COMP_ROUTINES); } catch (e) {}
  const all = [...new Set([...names.keys(), ...used])];
  const missing = all.filter(n => !EX_PHOTO[n]);
  return { total: all.length, withPhoto: all.length - missing.length, missing: missing.map(n => n + (EX[n] ? '' : ' [no-EX]')) };
});
console.log(r.total, r.withPhoto); console.log(r.missing.join('\n'));
await b.close();
