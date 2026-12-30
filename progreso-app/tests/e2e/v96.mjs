import { chromium } from 'playwright';
import { spawn, execFileSync } from 'child_process'; import fs from 'fs'; import os from 'os'; import path from 'path'; import { fileURLToPath } from 'url';
// 59.0 · Teléfono ↔ computadora por Wi-Fi, con el servidor Java de verdad (WebLink.java) en medio
const W = Number(process.argv[2]) || 1280, CP = 8500 + W % 97, ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const errs = [], ok = (c, n) => { if (!c) errs.push(n); }; const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'enlace-'));
execFileSync('javac', ['-d', tmp, ROOT + '/src/com/zoidan/progreso/WebLink.java', ROOT + '/tests/e2e/link/LinkHarness.java'], { stdio: 'pipe' });
const srv = spawn('java', ['-cp', tmp, 'LinkHarness', ROOT + '/assets/www', String(CP)]); await new Promise(r => srv.stdout.on('data', d => String(d).includes('LISTO') && r()));
const bye = c => { try { srv.kill(); } catch (e) {} fs.rmSync(tmp, { recursive: true, force: true }); process.exit(c); };
process.on('uncaughtException', e => { console.log('ERRORS', String(e.stack).slice(0, 1200), JSON.stringify(errs)); bye(1); });
const b = await chromium.launch(), wait = t => new Promise(r => setTimeout(r, t));
const until = async (f, n, ms) => { const t = Date.now(); while (Date.now() - t < (ms || 6000)) { if (await f().catch(() => false)) return true; await wait(120); } errs.push('no llegó: ' + n); return false; };
const watch = (p, who, skip) => { p.setDefaultTimeout(5000); p.on('pageerror', e => errs.push(who + ': ' + e.message)); p.on('console', m => { if (m.type() === 'error' && !(skip && skip.test(m.text()))) errs.push(who + ': ' + m.text()); }); };
/* Teléfono */
const phone = await (await b.newContext({ viewport: { width: 393, height: 852 } })).newPage(); watch(phone, 'tel');
await phone.addInitScript(cp => {
  window.MP_DEFAULT_PLAN = 'gym'; const U = 'http://127.0.0.1:' + cp, x = (p, b) => { const r = new XMLHttpRequest(); r.open('POST', U + p, false); r.send(b || ''); return r.responseText; };
  window.AndroidBridge = { wlStart: () => x('/start'), wlStop: () => { x('/stop'); }, wlInfo: () => x('/info'), wlTake: id => x('/take?' + id), wlReply: (id, j) => { x('/reply?' + id, j); }, wlRev: v => { x('/rev?' + Math.round(v)); } };
  (async () => { for (;;) { try { const c = await (await fetch(U + '/js')).text(); if (c && !window.SLEEP) (0, eval)(c); } catch (e) { await new Promise(r => setTimeout(r, 300)); } } })();
}, CP);
await phone.goto('http://127.0.0.1:8765/index.html'); await phone.fill('#ob-name', 'Dan'); for (let k = 0; k < 6; k++) await phone.click('#ob-next'); await phone.click('[data-ch="level|avanzado"]'); await phone.click('#ob-next'); await wait(900);
for (let i = 0; i < 4; i++) { const g = await phone.$('#gd-next'); if (g && await g.isVisible()) await g.click(); }
await phone.evaluate(() => { try { closeModal(true); } catch (e) {} mdCelebrate = () => {}; hypeShow = () => {}; fxStart = async () => {}; document.querySelectorAll('#md-pop,.hype').forEach(e => e.remove());
  for (let i = 1; i < 40; i++) DB.lifts.push({ id: 'old' + i, sid: 's0', date: addDays(todayStr(), -i), t: Date.now() - i * 864e5, ex: 'Press banca con barra', w: 60, r: 8 }); saveData(); showTab('more'); });
await wait(300); ok(/Tus mismos datos/.test(await phone.textContent('#wl-row')), 'fila en Perfil'); await phone.click('#wl-row'); await wait(200);
const info = () => phone.evaluate(() => JSON.parse(AndroidBridge.wlInfo())); let I = await info(); ok(I.on && /^\d{6}$/.test(I.code) && (await phone.textContent('#wl-sheet')).includes(`${I.ip}:${I.port}`), 'hoja del teléfono'); await phone.screenshot({ path: `out/v96-tel-${W}.png` });
const URL0 = `http://${I.ip}:${I.port}/`;
/* Seguridad: sin código no hay nada */
const st = async (p, o) => (await fetch(URL0 + p, o)).status; ok(await st('index.html') === 401 && await st('app.js') === 401 && await st('api/wait?v=1') === 401 && await st('api/rpc', { method: 'POST', headers: { 'X-Fierro': '1' }, body: '{"op":"get"}' }) === 401, 'entra sin código'); ok(await st('api/login', { method: 'POST', body: I.code }) === 403, 'POST sin encabezado');
ok(await new Promise(r => { import('http').then(h => h.get({ host: I.ip, port: I.port, path: '/', headers: { Host: 'malo.com' } }, x => r(x.statusCode === 403))); }), 'acepta otro Host');
{ const net = await import('net'), t = Date.now(); await new Promise(r => { const c = net.connect(I.port, I.ip, () => c.write(Buffer.from([0x16, 3, 1, 0, 5, 1, 0, 0, 1, 0]))); c.on('data', () => {}); c.on('close', r); c.on('error', r); }); ok(Date.now() - t < 1000, 'https lo deja esperando'); }
const bad = I.code === '000000' ? '111111' : '000000'; for (let i = 0; i < 5; i++) ok(await st('api/login', { method: 'POST', headers: { 'X-Fierro': '1' }, body: bad }) === 401, 'código malo'); ok((await info()).code !== I.code, 'el código no cambia tras 5 errores'); I = await info();
/* Computadora */
const pcx = await b.newContext({ viewport: { width: W, height: 800 } }), pc = await pcx.newPage(); watch(pc, 'pc', /Failed to load resource|ERR_/); await pc.addInitScript(() => { window.addEventListener('load', () => setTimeout(() => { mdCelebrate = () => {}; hypeShow = () => {}; }, 0)); });
await pc.goto(URL0); await pc.fill('#c', '123'); await pc.click('#b'); await until(async () => /no es el código/.test(await pc.textContent('#e')), 'aviso de código'); await pc.screenshot({ path: `out/v96-codigo-${W}.png` }); await pc.fill('#c', I.code.slice(0, 3) + ' ' + I.code.slice(3)); await pc.click('#b');
await until(() => pc.evaluate(() => typeof DB === 'object' && DB.profile.name === 'Dan' && DB.lifts.length === 39 && !document.querySelector('#modal-bg.open')), 'la compu con tus datos', 9000); await until(async () => /Computadora conectada/.test(await phone.textContent('#wl-sheet')), 'teléfono avisado'); ok((await info()).code !== I.code, 'el código se puede reusar'); ok(await st('app.js', { headers: { cookie: 'fierro=x' } }) === 401, 'cookie inventada'); ok(await st('..%2f..%2fetc/passwd') === 401, 'ruta');
ok(await pc.evaluate(async () => (await fetch('/%2e%2e/%2e%2e/build.gradle.kts')).status === 404 && (await fetch('/..%2f..%2fbuild.gradle.kts')).status === 404), 'sale de la carpeta');
await phone.evaluate(() => closeModal()); const pd = f => phone.evaluate(f), cd = f => pc.evaluate(f); await wait(1500);
/* Ida, vuelta y los dos a la vez */
await cd(() => { day(todayStr()).weight = 87.4; saveData(); render('home'); }); await until(() => pd(() => DB.days[todayStr()].weight === 87.4), 'peso compu → teléfono');
await pd(() => { DB.measures.push({ id: 'm1', date: todayStr(), waist: 88, chest: null, arm: 38, hip: null }); saveData(); }); await until(() => cd(() => DB.measures.some(m => m.id === 'm1')), 'medida teléfono → compu');
await Promise.all([pd(() => { DB.lifts.push({ id: 'tel', date: todayStr(), t: Date.now(), ex: 'Curl martillo', w: 14, r: 10 }); saveData(); }), cd(() => { DB.lifts.push({ id: 'pc', date: todayStr(), t: Date.now(), ex: 'Curl martillo', w: 16, r: 8 }); DB.lifts = DB.lifts.filter(l => l.id !== 'old5'); saveData(); })]);
const same = () => Promise.all([pd(() => JSON.stringify(DB.lifts.map(l => l.id).sort())), cd(() => JSON.stringify(DB.lifts.map(l => l.id).sort()))]).then(([a, c]) => a === c && a.includes('"tel"') && a.includes('"pc"') && !a.includes('"old5"')); await until(same, 'los dos a la vez');
/* Entreno abierto en el teléfono: no se rompe y se ve en la compu */
await pd(() => { DB.workouts = DB.workouts.concat({ id: 'tw', name: 'Torso', ex: [['Press inclinado con mancuernas', 3, '8–12', 90]] }); startSession('custom', null, 'tw'); showTab('train'); window.S0 = activeSession(); }); await until(() => cd(() => !!activeSession()), 'entreno en la compu'); await cd(() => { day(todayStr()).water = 500; saveData(); }); await until(() => pd(() => DB.days[todayStr()].water === 500 && activeSession() === S0 && document.querySelector('#view-train .sess-head')), 'el entreno se rompe al recibir'); await cd(() => showTab('train')); await wait(1300); ok(!await pc.$eval('#flow-bar,.flow-bar', e => e.offsetHeight > 0 && getComputedStyle(e).opacity !== '0').catch(() => false), 'barra Volver sobra'); ok(await pc.$('#view-train .sess-head'), 'compu no ve el entreno'); await pc.screenshot({ path: `out/v96-compu-${W}.png` });
/* No repinta encima de lo que escribes */
await pd(() => { closeSession(); showTab('home'); openMeasureForm(); }); await phone.fill('#m-waist', '91'); await cd(() => { day(todayStr()).water = 750; saveData(); }); await until(() => pd(() => DB.days[todayStr()].water === 750), 'dato con ventana abierta'); ok(await phone.inputValue('#m-waist') === '91', 'borra lo que escribías'); await pd(() => closeModal());
/* Se queda quieto cuando nadie toca nada */
await wait(1500); const r0 = await pd(() => WL.rev); await wait(2500); ok(await pd(() => WL.rev) === r0, 'no se queda quieto');
/* Fotos */
await pd(() => photoStore.put({ id: 'f1', date: todayStr(), created: 1, data: 'data:image/png;base64,iVBORw0KGgo=' })); ok(await cd(async () => (await photoStore.all()).length === 1), 'fotos'); await cd(() => photoStore.put({ id: 'f2', date: todayStr(), created: 2, data: 'data:,x' })); ok(await pd(async () => (await photoStore.all()).length === 2), 'foto compu → teléfono');
/* Teléfono dormido: se avisa, se conserva al recargar y llega al volver */
await pd(() => { window.SLEEP = true; }); await wait(5200); await pc.route('**/api/rpc', r => r.fulfill({ status: 503, body: '{}' })); await cd(() => { day(todayStr()).weight = 86.9; saveData(); }); await until(async () => /Sin conexión/.test(await pc.textContent('#wl-pill')), 'aviso sin conexión'); await pc.screenshot({ path: `out/v96-sin-${W}.png` });
pc.on('dialog', d => d.accept()); await pc.reload(); ok(await cd(() => DB.days[todayStr()].weight === 86.9), 'se pierde al recargar'); await pd(() => { DB.days[todayStr()].sleepNote = 'x'; saveData(); window.SLEEP = false; }); await pc.unroute('**/api/rpc'); await until(() => pd(() => DB.days[todayStr()].weight === 86.9 && DB.days[todayStr()].sleepNote === 'x'), 'llega al volver', 15000);
/* Protección, deshacer y desconectar */
await wait(1500); { const g = await cd(async () => { const g = await wlRpc({ op: 'get' }); return [await wlRpc({ op: 'put', rev: g.rev, data: Object.assign({}, g.data, { lifts: [] }) }), await wlRpc({ op: 'put', rev: 1, data: g.data }), await wlRpc({ op: 'put', rev: g.rev, data: { profile: {} } }), g.data.lifts.length]; }); ok(g[0].err === 'unsafe' && g[1].conflict && g[2].err === 'unsafe', 'acepta vaciar el teléfono ' + JSON.stringify(g)); }
phone.on('dialog', d => d.accept()); await pd(() => openWebLink()); await phone.click('#wl-undo'); await until(() => pd(() => DB.lifts.some(l => l.id === 'old5') && !DB.lifts.some(l => l.id === 'pc')), 'deshacer'); await until(() => cd(() => DB.lifts.some(l => l.id === 'old5') && !DB.lifts.some(l => l.id === 'pc')), 'deshacer en la compu');
await cd(() => showTab('more')); await wait(200); await pc.click('#wl-row'); await pc.click('#wl-bye'); await pc.waitForSelector('#c'); ok(await cd(() => sessionStorage.length === 0 && localStorage.length === 0), 'quedan datos en la compu ' + await cd(() => JSON.stringify(Object.keys(sessionStorage)))); ok((await info()).pcs === 0, 'sesión viva');
await pd(() => openWebLink()); await phone.click('#wl-stop'); ok(!(await info()).on && await fetch(URL0).then(() => false, () => true), 'sigue abierto');
console.log('ERRORS', JSON.stringify(errs)); await b.close(); bye(0);
