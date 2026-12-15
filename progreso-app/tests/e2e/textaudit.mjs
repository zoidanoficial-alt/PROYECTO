import { chromium } from 'playwright';
// Auditoría de texto: títulos cortados (…), botones/chips/etiquetas cortos que se parten en 2+ líneas,
// títulos con una palabra sola en la última línea (viuda) y texto que se sale de su caja.
// Uso: node textaudit.mjs <ancho> <zoomTexto> [capturas]
const W = Number(process.argv[2] || 393), Z = Number(process.argv[3] || 1), SHOTS = process.argv[4] === 'shots';
const b = await chromium.launch();
const ctx = await b.newContext({ viewport: { width: W, height: 800 }, deviceScaleFactor: SHOTS ? 2 : 1 });
const page = await ctx.newPage(); const errors = [];
page.on('pageerror', e => errors.push(e.message)); page.on('dialog', d => d.accept());
await page.addInitScript(() => { window.MP_DEFAULT_PLAN = 'gym'; });
await page.goto('http://127.0.0.1:8765/index.html');
await page.fill('#ob-name', 'Daniel'); for (let k = 0; k < 6; k++) await page.click('#ob-next');
await page.click('[data-ch="level|avanzado"]'); await page.click('#ob-next');
await page.waitForTimeout(900); for (let i = 0; i < 4; i++) await page.click('#gd-next'); await page.waitForTimeout(1200);
await page.evaluate(() => { const p = document.getElementById('md-pop'); if (p) p.remove(); });
const all = {};
const probe = async label => {
  await page.waitForTimeout(250);
  const r = await page.evaluate(Z => {
    document.querySelectorAll('.hy-toast,.hype,#md-pop').forEach(x => x.remove());
    if (Z !== 1) { const els = [...document.querySelectorAll('body *')].filter(e => !e.dataset.zz); const fs = els.map(e => parseFloat(getComputedStyle(e).fontSize)); els.forEach((e, i) => { e.style.fontSize = fs[i] * Z + 'px'; e.dataset.zz = 1; }); }
    const root = document.querySelector('.modal-bg.open .modal') || document.querySelector('section.view.active');
    const out = [];
    const txt = e => (e.innerText || '').replace(/\s+/g, ' ').trim();
    const trects = e => { const out = []; const w = document.createTreeWalker(e, NodeFilter.SHOW_TEXT); let n; while ((n = w.nextNode())) { if (!n.textContent.trim()) continue; const r = document.createRange(); r.selectNodeContents(n); out.push(...[...r.getClientRects()].filter(q => q.width > 1)); } return out; };
    const lines = e => { const tops = []; trects(e).forEach(q => { if (!tops.some(t => Math.abs(t - q.top) < 4)) tops.push(q.top); }); return tops.length; };
    for (const e of root.querySelectorAll('*')) {
      const rc = e.getBoundingClientRect(); if (!rc.width || !rc.height) continue;
      const cs = getComputedStyle(e); if (cs.visibility === 'hidden' || e.closest('[hidden]')) continue;
      const t = txt(e); if (!t) continue;
      const own = [...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim());
      // 1) cortado con … o recortado
      if (own && (cs.textOverflow === 'ellipsis' || cs.overflow === 'hidden' || cs.overflowX === 'hidden') && e.scrollWidth > e.clientWidth + 1) out.push(['cortado', t.slice(0, 50), e.className || e.tagName]);
      // 2) controles cortos partidos
      const isCtl = e.matches('button, .chip-btn, .chip, label, .pill, .badge, .tag, nav *, .seg > *, th, .tl, small') ;
      if (isCtl && own && t.length <= 28 && lines(e) >= 2) out.push(['partido', t, e.className || e.tagName]);
      // 3) títulos con palabra viuda o en 3+ líneas
      if (e.matches('h1,h2,h3,h4,.hx-eyebrow,.ds-h,summary b, .kit-item b, .card-title')) {
        const n = lines(e);
        if (n >= 2) {
          const rects = trects(e);
          const lastTop = Math.max(...rects.map(q => Math.round(q.top))); const lastW = rects.filter(q => Math.round(q.top) === lastTop).reduce((a, q) => a + q.width, 0);
          if (lastW < rc.width * 0.25 || n >= 3) out.push([n >= 3 ? 'titulo3' : 'viuda', t.slice(0, 60), e.tagName + '.' + e.className]);
        }
      }
      // 4) se sale de su caja (texto más ancho que el contenedor sin scroll)
      if (own && e.scrollWidth > e.clientWidth + 2 && cs.overflowX === 'visible' && !e.closest('[data-hscroll],.seg.scroll,.scroll-x')) out.push(['fuera', t.slice(0, 50), e.className || e.tagName]);
    }
    return out;
  }, Z);
  const seen = new Set(); all[label] = r.filter(x => { const k = x.join('|'); if (seen.has(k)) return false; seen.add(k); return true; });
  if (SHOTS) await page.screenshot({ path: `ta-${W}-${Z}-${label}.png`, fullPage: false });
};
const go = async (label, js) => { try { await page.evaluate(js => { try { closeModal(true); } catch (e) {} eval(js); window.scrollTo(0, 0); }, js); await probe(label); } catch (e) { all[label] = [['skip', e.message.slice(0, 80)]]; } };
await go('home', "showTab('home')");
await go('train', "showTab('train')");
await go('food-hoy', "nutTab='hoy'; showTab('food')");
await go('food-reg', "nutTab='reg'; showTab('food')");
await go('food-estr', "nutTab='estr'; showTab('food')");
await go('food-plan', "nutTab='plan'; showTab('food')");
await go('food-apr', "nutTab='apr'; showTab('food')");
await go('food-aj', "nutTab='aj'; showTab('food')");
await go('progress', "showTab('progress')");
await go('more', "showTab('more')");
await go('m-foodlog', "showTab('food'); openFoodLog(todayStr(), 'com')");
await go('m-cbk', "openCbKitchen('pk22')");
await go('m-checkin', 'openCheckin()');
await go('m-quick', "document.querySelector('.fab').click()");
await go('m-scan', "showTab('food'); openFoodLog(todayStr(), 'com'); bcScan()");
for (const t of ['hyrox', 'run']) await go('disc-' + t, `showTab('train'); planSetDisc && planSetDisc('${t}'); renderTrain()`);
let n = 0;
for (const [k, v] of Object.entries(all)) { if (!v.length) continue; n += v.length; console.log('##', k); v.slice(0, 25).forEach(x => console.log('  ', x.join(' | '))); }
console.log('TOTAL', n, 'errors', JSON.stringify(errors.slice(0, 3)));
await b.close();
