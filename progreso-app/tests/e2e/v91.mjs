import { chromium } from 'playwright';
// 55.0 · Música al empezar y al lograr algo, «DALO TODO CARAJO», frases y meta de nutrición
const W = Number(process.argv[2]) || 393;
const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] }); const page = await (await b.newContext({ viewport: { width: W, height: 852 } })).newPage();
const errs = []; page.on('pageerror', e => errs.push(e.message)); page.on('console', m => { if (m.type() === 'error' && !/navigator.vibrate/.test(m.text())) errs.push(m.text()); });
const fail = m => errs.push(m), ev = (f, a) => page.evaluate(f, a), wait = t => page.waitForTimeout(t), ok = (c, n) => { if (!c) fail(n); };
const shot = n => page.screenshot({ path: `out/v91-${n}-${W}.png` });
const now = () => ev(() => FX.now && FX.now.src ? FX.now.k : null);
const inside = async (sel, n) => { const r = await ev(s => [...document.querySelectorAll(s)].filter(e => { const r = e.getBoundingClientRect(); return r.width && (r.left < -1 || r.right > innerWidth + 1); }).length, sel); if (r) fail(`${n}: se sale de la pantalla`); };
process.on('uncaughtException', e => { console.log('CRASH', String(e.message).slice(0, 900), JSON.stringify(errs)); process.exit(1); });
page.setDefaultTimeout(4000);
await page.addInitScript(() => { window.MP_DEFAULT_PLAN = 'gym'; window.SAID = []; speechSynthesis.speak = u => SAID.push(u.text); });
await page.goto('http://127.0.0.1:8765/index.html');
await page.fill('#ob-name', 'Dan'); for (let k = 0; k < 6; k++) await page.click('#ob-next');
await page.click('[data-ch="level|avanzado"]'); await page.click('#ob-next'); await wait(900);
for (let i = 0; i < 4; i++) { const g = await page.$('#gd-next'); if (g && await g.isVisible()) await g.click(); }
const clean = () => ev(() => { try { closeModal(true); } catch (e) {} document.querySelectorAll('#md-pop,.hype,#fx-shout').forEach(e => e.remove()); HYPE_Q.length = 0; hypeBusy = false; fxStop(0); });
await wait(1500); await clean(); ok(await ev(() => !!FX.raw.inicio && !!FX.raw.logro), 'no precargó los audios');
/* 1. Inicio en gimnasio: suena, frase, voz; el toque pasa a la app */
await ev(() => { FX.startAt = 0; startSession('libre'); showTab('train'); }); await wait(350);
ok(await now() === 'inicio', 'no suena el inicio'); ok(await ev(() => FX.ctx.state === 'running'), 'el audio no corre');
ok(Math.abs(await ev(async () => (await FX.buf.inicio).duration) - 17.16) < 0.3, 'duración del inicio');
ok((await ev(() => SAID)).join() === '¡Dalo todo, carajo!', 'voz'); ok(await ev(() => FX.now.g.gain.value === 1), 'no va al volumen original');
await wait(2600); ok(await ev(() => document.querySelector('#fx-shout').textContent) === 'DALO TODOCARAJOOOOOOO', 'texto'); ok(await ev(() => FX.now.g.gain.value === 1), 'cambia de volumen'); ok(await ev(async () => { const d = (await FX.buf.inicio).getChannelData(0); let m = 0; for (const x of d) m = Math.max(m, Math.abs(x)); return m > 0.95; }), 'el audio trae menos volumen que el original');
await inside('#fx-shout b', 'frase'); await shot('inicio');
ok(await ev(() => !document.elementFromPoint(150, 400).closest('#fx-shout')), 'la frase tapa los toques');
await page.mouse.click(5, 300); await wait(450); ok(!await page.$('#fx-shout'), 'un toque no la quita'); ok(await now() === 'inicio', 'el toque cortó la música'); await shot('pildora'); await page.click('#fx-pill'); await wait(300); ok(await now() === null && !await page.$('#fx-pill'), 'silenciar');
await ev(() => { FX.startAt = 0; fxStart(); startRest(90, 'Prueba'); }); await wait(700); ok(await ev(() => { const p = document.querySelector('#fx-pill').getBoundingClientRect(); return [...document.querySelectorAll('#timer-bar, #fab, nav, .sess-back, #ss-reset')].every(e => { const r = e.getBoundingClientRect(); return !r.width || r.right <= p.left || r.left >= p.right || r.bottom <= p.top || r.top >= p.bottom; }); }), 'Silenciar tapa algo'); await ev(() => stopRest()); await clean();
/* 2. Récord a media sesión: logro + frase; dos seguidos no reinician */
await ev(() => { fxStop(0); fxStart.x = 1; achToast('Récord de peso · Press de banca', '100 kg × 5'); FX.n1 = FX.now; }); await wait(900);
ok(await now() === 'logro', 'no suena el logro'); ok(/Paddy Pimblett/.test(await ev(() => document.querySelector('.hype').textContent)), 'frase en récord'); await inside('.hype, .hype *', 'aviso'); await shot('record');
ok(await ev(() => { hypeSound('win'); return FX.now === FX.n1; }), 'se reinicia'); await ev(() => document.querySelector('.hype').click()); await wait(350); ok(await now() === null, 'tocar el aviso no calla'); await clean();
/* 3. Salir de la sesión corta la música */
await ev(() => { FX.startAt = 0; fxStart(); }); await wait(300); await ev(() => exitSession()); await wait(200); ok(await now() === null, 'sigue sonando al salir'); await clean();
/* 4. Medalla */
await ev(() => { showTab('home'); mdCelebrate([mdCatalog()[0]]); }); await wait(2600); ok(await now() === 'logro', 'medalla sin música');
ok(await ev(() => { const q = document.querySelector('#md-pop .zl-q'); return q && /Paddy/.test(q.textContent); }), 'medalla sin frase'); await inside('#md-pop .zl-box, #md-pop .zl-box *', 'medalla'); await shot('medalla'); await clean();
/* 5. Meta de nutrición: una vez, solo en rango */
const eat = (p, kcal) => ev(([p, kcal]) => { Object.assign(DB.profile, { autoMacros: false, protein: 150, kcal: 2000 }); if (DB.nutri) { nState().on = false; } const e = day(todayStr()); (e.meals = e.meals || []).push({ name: 'x', p, c: 0, f: 0, s: 0, kcal, slot: 'comida' }); saveData(); }, [p, kcal]);
const nut = () => ev(() => [...document.querySelectorAll('.hype')].concat(HYPE_Q.map(x => ({ textContent: x.html }))).filter(e => /Meta de nutrición/.test(e.textContent)).length);
await eat(150, 1500); await wait(1000); ok(await nut() === 0, 'festeja sin llegar a calorías'); await eat(5, 400); await wait(1300); ok(await nut() === 1, 'no festeja la meta'); ok(await now() === 'logro', 'nutrición sin música'); await shot('nutricion'); await clean();
await eat(1, 10); await wait(1000); ok(await nut() === 0, 'festeja dos veces');
await ev(() => { const e = day(todayStr()); e.meals = []; delete e.nutOk; }); await eat(160, 2600); await wait(1000); ok(await nut() === 0, 'festeja pasado de calorías'); await clean();
/* 6. WOD, HYROX, carrera (sin medallas pendientes, que traen su propia música) */
await ev(() => { medalScan({ silent: true }); }); await wait(400); await clean();
for (const [n, f] of [['wod', () => startWod('xm1')], ['hyrox', () => { hxMission = () => ({ type: 'z2', changes: [], ses: { n: 'Prueba', measure: '', blocks: [['Trote', '20 min']] } }); hxStartSession(); }], ['carrera', () => startRun({ title: 'x', cinta: true })]]) {
  await ev(() => { FX.startAt = 0; SAID.length = 0; medalScan({ silent: true }); }); await ev(f); await wait(500); const st = await ev(() => ({ on: !!FX.now, hx: !!hx().active, v: FX.now && FX.now.g && FX.now.g.gain.value, k: FX.now && FX.now.k, md: !!document.querySelector('#md-pop'), t: (document.querySelector('.hype') || {}).textContent, s: SAID.join('|') }));
  ok(st.on, n + ' sin música'); if (n === 'carrera') ok(st.v === 1 && !/carajo/.test(st.s), 'carrera encima la voz ' + JSON.stringify(st));
  await clean(); await ev(() => { WP = null; clearInterval(wpTick); document.querySelectorAll('.wp,#wp').forEach(e => e.remove()); }); }
await ev(() => { RUN.st = null; clearInterval(RUN.timer); saveRunState(); hx().active = null; saveData(); });
/* 6b. Zeus whey: se encuentra, por scoop y con fibra; y el puente de Android */
const z = await ev(() => { const f = NF_BY.zeus_whey, m = nfMacros(f, f[8].scoop); return [nfSearch('zeus').length, m.kcal, m.p, m.c, m.f, Math.round(NF_X.zeus_whey[0] * .36 * 10) / 10]; }); ok(JSON.stringify(z) === '[1,139,22,7.9,2.2,1.1]', 'zeus ' + JSON.stringify(z));
{ const p2 = await (await b.newContext({ viewport: { width: W, height: 852 } })).newPage(); await p2.addInitScript(() => { window.CALLS = []; const h = n => (...a) => { CALLS.push(n + '(' + a.join() + ')'); return n === 'speak'; }; window.AndroidBridge = { fxBegin: h('fxBegin'), fxEnd: h('fxEnd'), vibratePattern: h('vibratePattern'), vibrate: h('vibrate'), speak: h('speak') }; });
  await p2.goto('http://127.0.0.1:8765/index.html'); await p2.waitForTimeout(900);
  const C = await p2.evaluate(async () => { const w = t => new Promise(r => setTimeout(r, t)); CALLS.length = 0; await fxStart(); await w(200); await fxPlay('logro'); await w(400); const a = CALLS.slice(); CALLS.length = 0; fxStop(0.05); await w(200); const e = CALLS.slice(); CALLS.length = 0; DB.profile.fxVl = false; await fxPlay('logro'); return [a, e, CALLS.slice()]; });
  ok(C[0].filter(x => /^fx/.test(x)).join('|') === 'fxBegin(90,true)|fxBegin(90,false)' && C[0].includes('speak(¡Dalo todo, carajo!)') && C[0].some(x => /^vibratePattern\(0,90,260/.test(x)), 'puente al sonar ' + C[0].join('|')); ok(C[1].join() === 'fxEnd()', 'no regresa el volumen ' + C[1]); ok(C[2].join() === 'fxBegin(0,false)', 'sube el volumen apagado ' + C[2]); await p2.close(); }
/* 7. Rotación: no repite hasta dar la vuelta */
ok(await ev(() => ['r', 'm', 'n'].every(u => { const n = FX_PADDY.filter(q => q[3].includes(u)).length; return new Set(Array.from({ length: n }, () => fxQuote(u)[0])).size === n; })), 'repite frases');
/* 8. Ajustes: se ven, apagan y prueban */
await ev(() => { showTab('logros'); }); await wait(500); ok(await page.$('#fx-in'), 'sin ajustes'); await page.click('.fx-src summary'); await ev(() => document.querySelector('#fx-set').scrollIntoView()); await wait(200); await inside('#fx-set, #fx-set *', 'ajustes'); await shot('ajustes');
await page.click('#fx-t2'); await wait(500); ok(await now() === 'logro', 'probar logro'); await clean(); await page.click('#fx-t1'); await wait(500); ok(await now() === 'inicio', 'probar inicio'); await clean();
await page.click('#fx-in'); await page.click('#fx-lo'); await page.click('#fx-pa'); await ev(() => { FX.startAt = 0; startSession('libre'); achToast('X', 'y'); }); await wait(500);
ok(await now() === null && !await page.$('#fx-shout') && !/Paddy/.test(await ev(() => document.querySelector('.hype').textContent)), 'apagado y aun así suena'); await clean();
/* 9. Audio que no carga: sigue la app con el tono de antes */
await ev(() => { ['fxIn', 'fxLo', 'fxPa'].forEach(k => delete DB.profile[k]); FX.raw = {}; FX.buf = {}; FX_SRC.logro = 'data/snd/no.mp3'; }); const n0 = errs.length; await ev(() => achToast('Sin audio', '')); await wait(500); ok(await now() === null && await page.$('.hype'), 'sin audio se rompe'); errs.splice(n0, errs.length, ...errs.slice(n0).filter(e => !/404/.test(e)));
console.log('ERRORS', JSON.stringify(errs)); await b.close();
