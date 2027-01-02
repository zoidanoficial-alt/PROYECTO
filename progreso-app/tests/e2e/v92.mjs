import { chromium } from 'playwright';
// 56.1 · Las repeticiones también cuentan: medallas peso × reps, series con esfuerzo y récord de reps
const W = Number(process.argv[2]) || 393;
const b = await chromium.launch(); const page = await (await b.newContext({ viewport: { width: W, height: 852 } })).newPage();
const errs = []; page.on('pageerror', e => errs.push(e.message)); page.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
const ev = (f, a) => page.evaluate(f, a), wait = t => page.waitForTimeout(t), ok = (c, n) => { if (!c) errs.push(n); }, shot = n => page.screenshot({ path: `out/v92-${n}-${W}.png` });
process.on('uncaughtException', e => { console.log('ERRORS', String(e.message).slice(0, 600), JSON.stringify(errs)); process.exit(1); }); page.setDefaultTimeout(4000);
const inside = async n => { const r = await ev(() => [...document.querySelectorAll('#modal *')].filter(e => { const r = e.getBoundingClientRect(); return r.width && !e.closest('.pr-rays,.fx,svg,.md-fam') && !/pr-rays|burst|conf/.test(String(e.className)) && (r.left < -1 || r.right > innerWidth + 1); }).map(e => e.className || e.tagName).slice(0, 4)); if (r.length) errs.push(n + ' se sale: ' + r); };
await page.addInitScript(() => { window.MP_DEFAULT_PLAN = 'gym'; });
await page.goto('http://127.0.0.1:8765/index.html');
await page.fill('#ob-name', 'Dan'); for (let k = 0; k < 6; k++) await page.click('#ob-next');
await page.click('[data-ch="level|avanzado"]'); await page.click('#ob-next'); await wait(900);
for (let i = 0; i < 4; i++) { const g = await page.$('#gd-next'); if (g && await g.isVisible()) await g.click(); }
const clean = () => ev(() => { try { closeModal(true); } catch (e) {} document.querySelectorAll('#md-pop,.hype,#fx-shout').forEach(e => e.remove()); HYPE_Q.length = 0; hypeBusy = false; fxStop(0); }); await clean();

/* 1. Mucho peso y muchas reps ganan lo mismo; las de kilos siguen pidiendo kilos */
const T = await ev(() => { const got = (w, r) => { const L = DB.lifts; DB.lifts = [{ id: 'a', ex: 'Press banca con barra', w, r, rir: 2, date: todayStr(), t: 1 }]; const c = mdCtx(), o = id => mdDone(mdCatalog().find(m => m.id === id), c); const x = [o('eq-bp-100'), o('max-bp-100')]; DB.lifts = L; return x.map(Number).join(''); };
  return { h: got(100, 1), m: got(77.5, 10), l: got(62.5, 20), no: got(60, 12), many: got(20, 100), uniq: new Set(mdCatalog().map(m => m.id)).size === mdCatalog().length, n: mdCatalog().length, reps: [eqReps(100, 100), eqReps(60, 100), eqReps(40, 100)] }; });
ok(T.h === '11' && T.m === '10' && T.l === '10' && T.no === '00' && T.many === '00' && T.uniq, 'equivalencia ' + JSON.stringify(T)); ok(T.reps.join() === '1,21,', 'reps ' + T.reps); console.log('catálogo', T.n);
/* 2. Cada fila de la tabla gana de verdad la medalla, en kg y en lb */
const bad = await ev(() => { const out = []; mdCatalog().filter(m => m.cat === 'eq').forEach(m => { const d = document.createElement('div'); d.innerHTML = eqTable(m); [...d.querySelectorAll('span')].forEach(s => { const w = parseFloat(s.querySelector('b').textContent.replace(/,/g, '')), lb = /lb/.test(s.textContent), r = Number(s.querySelector('small').textContent.slice(2)); if (eqLvl(lb ? toKg(w, 'lb') : w, r) < m.goal - 0.15) out.push(m.id + ' ' + s.textContent); }); }); return out.slice(0, 5); }); ok(!bad.length, 'tabla ' + bad);
/* 3. Esfuerzo: RIR 0 y 3 valen igual, 4 y sin anotar no cuentan */
ok(await ev(() => { const L = DB.lifts; DB.lifts = [0, 3, 4, null].map((rir, i) => ({ id: 'e' + i, ex: 'Press banca con barra', w: 40, r: 20, rir, date: todayStr(), t: i })); const n = mdCtx().hardMg.pecho; DB.lifts = L; return n; }) === 2, 'esfuerzo');
/* 4. Mejora con reps altas: no compara 5 pesadas contra 20 ligeras */
const G = await ev(() => { const L = DB.lifts, t = todayStr(), f = (a, b) => { DB.lifts = [[a, 100], [b, 2]].map(([[w, r], d], i) => ({ id: 'g' + i, ex: 'Press banca con barra', w, r, rir: 2, date: addDays(t, -d), t: i })); const g = mdCtx().liftGain.bp; DB.lifts = L; return Math.round(g); }; return [f([50, 15], [50, 20]), f([100, 1], [70, 20])]; }); ok(G[0] === 11 && G[1] <= 0, 'mejora ' + G);
/* 5. Siguiente medalla: quien trabaja a reps ve reps */
const mx = await ev(() => { const t = todayStr(), add = (ex, w, r, d, x) => DB.lifts.push(Object.assign({ id: uid(), ex, w, r, rir: 2, sid: 's' + d, date: addDays(t, -d), t: Date.now() - d * 864e5 }, x)); add('Press banca con barra', 60, 15, 7); add('Sentadilla con barra', 100, 3, 7); add('Dominadas / chin-ups', 0, 8, 7); medalScan({ silent: true }); saveData(); mxReset(); return ['Press banca con barra', 'Sentadilla con barra'].map(e => mxNext(e).map(r => [r.m.id, mxMiss(r)])); });
console.log(JSON.stringify(mx)); ok(/^eq-bp-90/.test(mx[0][0][0]) && mx[0][0][1] === 'falta 1 rep con 60 kg', 'press ' + mx[0][0]); ok(/^max-sq/.test(mx[1][0][0]), 'sentadilla ' + mx[1][0]);
/* 6. Medalla abierta, estante y Récords */
await ev(() => openMedal('eq-bp-100')); await wait(250); ok(await page.$$eval('.eq-tbl span', x => x.length) >= 5, 'tabla'); await inside('medalla'); await shot('medalla');
await ev(() => { closeModal(true); openGymGroup('pecho'); }); await wait(250); const hs = await page.$$eval('#modal .ds-h', x => x.map(e => e.textContent)); ok(hs.some(h => /Peso × reps/.test(h)) && hs.some(h => /Series con esfuerzo/.test(h)), 'estante ' + hs); await inside('estante'); await shot('estante'); await clean();
await ev(() => { lgView = 'rec'; mdRecEx = 'Press banca con barra'; showTab('logros'); }); await wait(500); ok(await page.$('.eq-best'), 'récords'); await ev(() => document.querySelector('.eq-best').scrollIntoView({ block: 'center' })); await shot('records'); await ev(() => { lgView = 'shelf'; });
/* 7. Récord de reps en el resumen, con peso y en peso corporal */
for (const [ex, w, r, prev] of [['Press banca con barra', 60, 17, 15], ['Dominadas / chin-ups', 0, 10, 8]]) {
  await clean(); await ev(([ex, w, r]) => { const s = { id: 'z' + r, date: todayStr(), start: Date.now() - 3e6, end: Date.now(), type: 'libre', extra: [[ex, 1, '8–15', 90]] }; DB.sessions.push(s); const l = { id: uid(), ex, w, r, rir: 1, sid: s.id, date: s.date, t: Date.now() }; DB.lifts.push(l); checkSetRecords(l); openSessionSummary(s); }, [ex, w, r]); await wait(1200);
  await ev(() => document.querySelectorAll('#md-pop,.hype').forEach(e => e.remove())); ok(await page.$('#sum-pr'), ex + ': sin botón de récord'); await page.click('#sum-pr'); await wait(500);
  const tx = await page.$eval('#modal', m => m.innerText); ok(/Nuevo récord de reps/i.test(tx) && tx.includes(String(r)) && tx.includes('antes ' + prev), ex + ': ' + tx.slice(0, 160)); await inside('récord'); await shot('reps-' + w); }
await clean(); console.log('ERRORS', JSON.stringify(errs)); await b.close();
