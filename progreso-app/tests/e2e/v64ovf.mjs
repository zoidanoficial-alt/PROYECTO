import { chromium } from 'playwright';
const W = Number(process.argv[2] || 320), Z = Number(process.argv[3] || 1.15);
const b = await chromium.launch(); const page = await (await b.newContext({ viewport: { width: W, height: 740 } })).newPage();
const errs = []; page.on('pageerror', e => errs.push(e.message));
await page.addInitScript(() => { window.MP_DEFAULT_PLAN = 'gym'; });
await page.goto('http://127.0.0.1:8765/index.html');
await page.fill('#ob-name', 'Daniel'); for (let k = 0; k < 6; k++) await page.click('#ob-next');
await page.click('[data-ch="level|avanzado"]'); await page.click('#ob-next'); await page.waitForTimeout(900);
for (let i = 0; i < 4; i++) { const g = await page.$('#gd-next'); if (g && await g.isVisible()) await g.click(); }
await page.evaluate(z => { try { closeModal(true); } catch (e) {} document.getElementById('md-pop')?.remove(); }, Z);
const check = async (name, fn) => {
  await page.evaluate(fn); await page.waitForTimeout(250);
  await page.evaluate(Z => { if (Z !== 1) { const els = [...document.querySelectorAll('#modal *')]; const fs = els.map(e => parseFloat(getComputedStyle(e).fontSize)); els.forEach((e, i) => { e.style.fontSize = fs[i] * Z + 'px'; }); } }, Z); await page.waitForTimeout(100);
  const bad = await page.evaluate(() => { const m = document.querySelector('#modal'), R0 = m.getBoundingClientRect(), R = { left: Math.max(0, R0.left), right: Math.min(innerWidth, R0.right) }; const out = [];
    m.querySelectorAll('*').forEach(e => { const r = e.getBoundingClientRect(); if (r.width && (r.right > R.right + 1 || r.left < R.left - 1) && !e.closest('.hh-chips')) out.push(e.tagName + '.' + e.className + ' ' + (e.textContent || '').trim().slice(0, 30)); if (e.scrollWidth > e.clientWidth + 2 && getComputedStyle(e).overflowX === 'visible' && e.children.length === 0 && !['SELECT','INPUT'].includes(e.tagName)) out.push('cut ' + e.tagName + ' ' + e.textContent.trim().slice(0, 30)); });
    return out.slice(0, 8); });
  if (bad.length) errs.push(name + ': ' + bad.join(' | '));
  await page.screenshot({ path: `v64ovf-${name}-${W}.png` });
};
await page.evaluate(() => { personalizeRoutine(Object.keys(ROUTINES)[0]); DB.profile.myRoutines = [{ id: 'a', name: 'Rutina de volumen de verano larga', plan: DB.plan.slice(), t: 1 }]; });
await check('mr', () => openMyRoutines());
await page.evaluate(() => { const R = hx().results, d = n => addDays(todayStr(), -n); [[70, 5520], [42, 5410], [3, 5290]].forEach(([n, s], i) => R.push({ id: 's' + i, kind: 'sim', sec: s, date: d(n), t: i })); [[9, 300], [2, 310]].forEach(([n, s], i) => R.push({ id: 'w' + i, kind: 'st', st: 'push', sec: s, date: d(n), t: i })); });
await check('hh', () => openHxHistory());
await check('wo', () => openWorkoutEditor(DB.workouts[0].id));
console.log('ERRORS', JSON.stringify(errs)); await b.close();
