import { chromium } from 'playwright';
// 46.6 · Respaldo en tu nube: puente Android simulado (el "archivo de Drive" vive en window.__cloud).
const b = await chromium.launch();
const mock = ({ host, cloud }) => {
  window.MP_DEFAULT_PLAN = 'gym';
  window.__cloud = cloud || null; window.__writes = 0; window.__fail = '';
  let linked = cloud ? null : null;
  window.AndroidBridge = {
    bkPick(mode) { setTimeout(() => { linked = { name: 'FIERRO-respaldo.json', host }; if (mode === 'new') window.__cloud = ''; nbPicked(linked.name, linked.host); }, 30); },
    bkInfo() { return linked ? JSON.stringify(linked) : ''; },
    bkWrite(s) { if (window.__fail) return window.__fail; window.__writes++; window.__cloud = s; return ''; },
    bkRead() { return window.__cloud || ''; },
    bkForget() { linked = null; }
  };
};
async function fresh(opts) {
  const ctx = await b.newContext({ viewport: { width: 393, height: 851 }, deviceScaleFactor: 2 });
  const page = await ctx.newPage(); await page.addInitScript(mock, opts);
  const errors = []; page.on('pageerror', e => errors.push(e.message)); page.on('console', m => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errors.push(m.text()); });
  page.on('dialog', d => { page.__dlg = (page.__dlg || []).concat(d.message().slice(0, 90)); return page.__decline ? d.dismiss() : d.accept(); });
  await page.clock.install({ time: new Date('2026-12-15T10:00:00') });
  await page.goto('http://127.0.0.1:8765/index.html');
  await page.fill('#ob-name', 'Daniel'); for (let k = 0; k < 6; k++) await page.click('#ob-next');
  await page.click('[data-ch="level|avanzado"]'); await page.click('#ob-next');
  await page.clock.runFor(900); for (let i = 0; i < 3; i++) await page.click('#gd-next'); await page.clock.runFor(8600);
  return { page, errors, ev: (f, a) => page.evaluate(f, a) };
}
const R = {};
const real = ms => new Promise(r => setTimeout(r, ms));
const settle = async P => { await P.clock.runFor(200); await real(400); await P.clock.runFor(50); await real(100); };
// ---------- Teléfono 1 ----------
const A = await fresh({ host: 'com.google.android.apps.docs.storage' });
const clean = ev => ev(() => { const p = document.getElementById('md-pop'); if (p) p.remove(); document.querySelectorAll('.hy-toast,.hype').forEach(x => x.remove()); });
await clean(A.ev); await A.ev(() => { showTab('more'); }); await settle(A.page);
const toCard = () => A.ev(() => { const c = document.getElementById('nb-card'); const d = c && c.closest('details'); if (d) d.open = true; c && c.scrollIntoView({ block: 'center' }); });
await toCard();
R.card0 = await A.ev(() => document.getElementById('nb-card')?.textContent.replace(/\s+/g, ' ').slice(0, 160));
R.manualText = await A.ev(() => document.getElementById('bk-export').closest('.card').querySelector('p').textContent);
await A.page.screenshot({ path: 'v62-1-sin-conectar.png' });
await A.ev(() => document.getElementById('nb-new').click()); await settle(A.page);
R.created = await A.ev(() => ({ writes: __writes, endsNl: /\n$/.test(__cloud), app: JSON.parse(__cloud.split('\n')[0]).app, auto: JSON.parse(__cloud.split('\n')[0]).auto, cfg: nbCfg(), card: document.getElementById('nb-card').textContent.replace(/\s+/g, ' ').slice(0, 200) }));
await toCard(); await A.page.screenshot({ path: 'v62-2-conectado.png' });
// Cambio de datos → respaldo al minuto
await A.ev(() => { DB.days[todayStr()] = Object.assign(DB.days[todayStr()] || {}, { weight: 81.4 }); saveData(); });
await A.page.clock.runFor(30000); R.after30s = await A.ev(() => __writes);
await A.page.clock.runFor(31000); await real(500); R.after61s = await A.ev(() => ({ writes: __writes, w: JSON.parse(__cloud.split('\n')[0]).data.days[todayStr()].weight }));
// Sin cambios → no escribe
R.same = await A.ev(() => nbRun(false));
// Ciclo excluido por defecto
await A.ev(() => { DB.days['2026-12-10'] = Object.assign(DB.days['2026-12-10'] || {}, { cyc: { p: 1 } }); saveData(); });
R.cyc = await A.ev(async () => { await nbRun(false); return { inFile: !!JSON.parse(__cloud.split('\n')[0]).data.days['2026-12-10']?.cyc, local: !!DB.days['2026-12-10'].cyc }; });
// Al salir de la app
await A.ev(() => { DB.days[todayStr()].weight = 81.2; saveData(); Object.defineProperty(document, 'hidden', { value: true, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); });
await settle(A.page);
R.onHide = await A.ev(() => JSON.parse(__cloud.split('\n')[0]).data.days[todayStr()].weight);
await A.ev(() => { Object.defineProperty(document, 'hidden', { value: false, configurable: true }); });
// Error de escritura
await A.ev(() => { __fail = 'gone'; DB.days[todayStr()].weight = 81.0; saveData(); });
R.err = await A.ev(async () => { const e = await nbRun(false); return [e, document.getElementById('nb-card').querySelector('.nb-warn')?.textContent]; });
await A.ev(() => { __fail = ''; }); R.recover = await A.ev(async () => [await nbRun(false), nbCfg().err]);
const cloud = await A.ev(() => __cloud);
R.errorsA = A.errors;
// ---------- Teléfono nuevo: conecta el respaldo existente ----------
const B = await fresh({ host: 'com.google.android.apps.docs.storage', cloud: cloud + 'basura-de-una-version-anterior-mas-larga' });
await clean(B.ev); await B.ev(() => showTab('more')); await settle(B.page);
B.page.__decline = true;   // primero dice que no a restaurar
await B.ev(() => document.getElementById('nb-open').click()); await settle(B.page);
R.newPhoneHold = await B.ev(async () => ({ hold: nbCfg().hold, auto: await nbRun(false), writes: __writes, warn: document.querySelector('#nb-card .nb-warn')?.textContent }));
B.page.__decline = false;
await B.ev(() => document.getElementById('nb-rest').click()); await settle(B.page);
R.restored = await B.ev(() => ({ w: DB.days[todayStr()] && DB.days[todayStr()].weight, hold: nbCfg().hold, writes: __writes, dlg: null }));
R.dialogsB = B.page.__dlg;
R.errorsB = B.errors;
// ---------- Archivo en la memoria del teléfono (no nube) ----------
const C = await fresh({ host: 'com.android.externalstorage.documents' });
await clean(C.ev); await C.ev(() => showTab('more')); await settle(C.page);
await C.ev(() => document.getElementById('nb-new').click()); await settle(C.page);
R.local = await C.ev(() => document.querySelector('#nb-card .nb-warn')?.textContent.slice(0, 80));
await C.page.setViewportSize({ width: 320, height: 700 }); await settle(C.page);
R.ovf320 = await C.ev(() => [...document.querySelectorAll('#nb-card *')].filter(e => e.getBoundingClientRect().right > innerWidth + 1).map(e => e.id || e.className).slice(0, 4));
R.errorsC = C.errors;
console.log(JSON.stringify(R, null, 1)); console.log('ERRORS', [...A.errors, ...B.errors, ...C.errors]); await b.close();
