import { chromium } from 'playwright';
// 47.1 · Sistema de recomposición corporal en Hoy
const W = Number(process.argv[2]) || 393, FS = Number(process.argv[3]) || 1;
const b = await chromium.launch(); const page = await (await b.newContext({ viewport: { width: W, height: 852 } })).newPage();
const errs = []; page.on('pageerror', e => errs.push(e.message)); page.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
const fail = m => errs.push(m);
await page.addInitScript(() => { window.MP_DEFAULT_PLAN = 'gym'; });
await page.goto('http://127.0.0.1:8765/index.html');
await page.fill('#ob-name', 'Daniel'); for (let k = 0; k < 6; k++) await page.click('#ob-next');
await page.click('[data-ch="level|avanzado"]'); await page.click('#ob-next'); await page.waitForTimeout(900);
for (let i = 0; i < 4; i++) { const g = await page.$('#gd-next'); if (g && await g.isVisible()) await g.click(); }
await page.evaluate(() => { try { closeModal(true); } catch (e) {} document.getElementById('md-pop')?.remove(); });

// Sin definición: no aparece
await page.evaluate(() => { const s = nState(); s.mode = 'volumen'; DB.profile.phase = 'volumen'; render('home'); });
if (await page.$('#rc-card')) fail('aparece fuera de definición');

// 5 semanas en definición: peso bajando 0.4 kg/sem, proteína 160 g, 8,450 pasos, sueño 7.2 h
await page.evaluate(() => {
  const t = todayStr(), s = nState();
  s.mode = 'definicion'; s.adj = 0; DB.profile.phase = 'definicion'; DB.profile.autoMacros = true;
  s.phases = [{ id: 'ph1', mode: 'definicion', start: addDays(t, -35), weeks: [8, 12], kgStart: 84.4 }];
  for (let i = 0; i <= 35; i++) {
    const d = addDays(t, -i), e = DB.days[d] = DB.days[d] || {};
    if (i % 2 === 0) e.weight = Math.round((82.4 + i * 0.4 / 7) * 10) / 10;
    e.steps = i <= 7 ? 8450 : 8000; e.rec = { sleepH: 7.2 };
    if (i >= 1 && i <= 7) e.meals = [{ name: 'Pollo', p: 180, c: 160, f: 60, kcal: 1900 }];
  }
  saveData(); render('home');
});
await page.waitForTimeout(300);
const st = await page.evaluate(() => {
  const c = document.querySelector('#rc-card'); if (!c) return null;
  const prev = c.previousElementSibling;
  return { tiles: [...c.querySelectorAll('.rc-t')].map(t => t.innerText.replace(/\n/g, ' | ')), lines: [...c.querySelectorAll('.rc-lines li')].map(l => l.className + ':' + l.innerText),
    next: c.querySelector('.rc-next p').innerText, plan: [...c.querySelectorAll('.rc-plan li')].map(l => l.textContent), inMore: !!c.closest('#od-more'), after: prev && prev.className, brk: !!c.querySelector('[data-rcbrk]'), any: !!c.querySelector('#rc-brk-any'),
    quem: c.querySelector('.rc-more').textContent };
});
console.log(JSON.stringify(st, null, 1));
await page.evaluate(() => { const c = document.querySelector('#rc-card'); if (c) c.querySelector('.rc-more').open = true; });
await page.waitForTimeout(2500); await page.evaluate(() => document.querySelectorAll('body *').forEach(e => { const p = getComputedStyle(e).position; if ((p === 'fixed' || p === 'sticky') && !e.closest('#rc-card')) e.style.visibility = 'hidden'; }));
if (await page.$('#rc-card')) await (await page.$('#rc-card')).screenshot({ path: `rc-${W}.png` });
await page.evaluate(() => { const c = document.querySelector('#rc-card'); if (c) c.querySelector('.rc-more').open = false; document.querySelectorAll('body *').forEach(e => { if (e.style.visibility === 'hidden') e.style.visibility = ''; }); });
if (!st) { fail('no aparece el bloque'); } else {
  if (st.inMore) fail('quedó dentro de Ver más');
  if (!/od-day|hero/.test(st.after || '')) fail('no va después de Tu día: ' + st.after);
  if (st.tiles.length !== 4) fail('tiles ' + st.tiles.length);
  if (!/8,450/.test(st.tiles[3])) fail('pasos ' + st.tiles[3]);
  if (!/180 g/.test(st.tiles[2])) fail('proteína ' + st.tiles[2]);
  if (!/kg/.test(st.tiles[0]) || !/esta semana/.test(st.tiles[0])) fail('peso ' + st.tiles[0]);
  if (!/%/.test(st.tiles[1])) fail('ritmo ' + st.tiles[1]);
  if (!st.lines.some(l => /Puedes mejorar tu actividad/.test(l))) fail('interpretación pasos');
  if (!/pasos/.test(st.next)) fail('siguiente objetivo ' + st.next);
  if (st.plan.length < 4) fail('plan');
  if (!/clembuterol/.test(st.quem) || !/No uses/.test(st.quem) || !/ninguno sustituye el déficit/.test(st.quem)) fail('quemadores');
  if (st.brk) fail('recomienda pausa a las 5 semanas sin motivo');
  if (!st.any) fail('falta pausa manual');
}

// 11 semanas en déficit → recomienda pausa; aplicar 2 semanas sube a mantenimiento
await page.evaluate(() => { nState().phases[0].start = addDays(todayStr(), -77); render('home'); });
const kc0 = await page.evaluate(() => ({ k: targets().kcal, tdee: nTargets().tdee }));
if (!await page.$('#rc-card [data-rcbrk="2"]')) fail('no recomienda pausa a las 11 semanas');
else {
  await page.click('#rc-card [data-rcbrk="2"]'); await page.waitForTimeout(300);
  const kc1 = await page.evaluate(() => ({ k: targets().kcal, b: nState().dietBreak, pill: document.querySelector('#rc-card .rc-pill')?.innerText, on: !!document.querySelector('#rc-card .rc-brk.on') }));
  console.log('pausa', JSON.stringify(kc0), JSON.stringify(kc1));
  if (Math.abs(kc1.k - kc0.tdee) > 10) fail('no quedó en mantenimiento ' + kc1.k + ' vs ' + kc0.tdee);
  if (!kc1.on || kc1.pill !== 'En pausa') fail('no muestra la pausa');
  // persiste tras recargar
  await page.reload(); await page.waitForTimeout(800);
  if (!await page.$('#rc-card .rc-brk.on')) fail('pausa no persiste');
  // termina sola en su fecha
  await page.evaluate(() => { nState().dietBreak.end = todayStr(); saveData(); });
  await page.reload(); await page.waitForTimeout(800);
  const kc2 = await page.evaluate(() => ({ k: targets().kcal, b: nState().dietBreak, on: !!document.querySelector('#rc-card .rc-brk.on') }));
  console.log('fin', JSON.stringify(kc2));
  if (kc2.k !== kc0.k) fail('no regresó al déficit ' + kc2.k + ' vs ' + kc0.k);
  if (kc2.on) fail('sigue en pausa');
  if (!kc2.b.lastEnd) fail('no guarda el fin');
}
// Overflow
const ovf = await page.evaluate(fs => { document.documentElement.style.fontSize = (16 * fs) + 'px'; document.body.style.zoom = ''; const c = document.querySelector('#rc-card'); if (!c) return []; c.querySelector('.rc-more').open = true;
  const r = c.getBoundingClientRect(), out = []; c.querySelectorAll('*').forEach(e => { const q = e.getBoundingClientRect(); if (q.width && (q.right > r.right + 1 || q.left < r.left - 1)) out.push(e.className || e.tagName); });
  if (document.documentElement.scrollWidth > innerWidth + 1) out.push('page-scroll'); return out; }, FS);
if (ovf.length) fail('overflow ' + ovf.join(','));
console.log('ERRORS', JSON.stringify(errs));
await b.close();
