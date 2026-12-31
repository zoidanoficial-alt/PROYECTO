import { chromium } from 'playwright'; import fs from 'fs';
// 51.0 · ¿Qué aparato es?: modelo real, placa, memoria, elegir a mano y las dos entradas
const W = Number(process.argv[2]) || 393, WWW = new URL('../../assets/www/', import.meta.url).pathname;
const b = await chromium.launch({ args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] }); const ctx = await b.newContext({ viewport: { width: W, height: 852 }, permissions: ['camera'] }), page = await ctx.newPage();
const errs = [], net = []; page.on('pageerror', e => errs.push(e.message)); page.on('console', m => { if (m.type() === 'error') errs.push(m.text()); }); page.on('request', r => { if (!/^(http:\/\/127\.0\.0\.1:8765|data:|blob:)/.test(r.url())) net.push(r.url()); });
const fail = m => errs.push(m), wait = t => page.waitForTimeout(t), ev = (f, a) => page.evaluate(f, a), click = s => page.$eval(s, e => e.click());
const eq = (a, x, n) => { if (JSON.stringify(a) !== JSON.stringify(x)) fail(`${n}: ${JSON.stringify(a)} ≠ ${JSON.stringify(x)}`); };
const shot = n => page.screenshot({ path: `out/v86-${n}-${W}.png` });
const over = async n => { const o = await ev(() => [...document.querySelectorAll('.modal *, section.view.active *')].filter(e => e.offsetParent && e.getBoundingClientRect().right > innerWidth + 1 && !e.closest('[data-hscroll],.chips,.seg.scroll,.p2-chips,.rd-strip,.cp-strip')).slice(0, 3).map(e => e.className + '|' + e.textContent.slice(0, 30))); if (o.length) fail('desborde ' + n + ' ' + JSON.stringify(o)); };
await page.addInitScript(() => { window.MP_DEFAULT_PLAN = 'gym'; }); await page.goto('http://127.0.0.1:8765/index.html');
await page.fill('#ob-name', 'Dan'); for (let k = 0; k < 6; k++) await page.click('#ob-next'); await page.click('[data-ch="level|avanzado"]'); await page.click('#ob-next'); await wait(900);
for (let i = 0; i < 4; i++) { const g = await page.$('#gd-next'); if (g && await g.isVisible()) await g.click(); }
await ev(() => { closeModal(true); DB.profile.equip = GYM_PRESETS.completo.equip.slice(); DB.profile.plan = Object.assign(DB.profile.plan || {}, { disc: 'gym' }); saveData(); showTab('train'); document.querySelectorAll('#md-pop,.zl,.hype').forEach(e => e.remove()); }); await wait(300);
/* Catálogo: todo ejercicio existe y toda placa apunta a un aparato */
eq(await ev(() => Object.entries(MQ_CAT).flatMap(([id, c]) => c[2].filter(n => !EX[n]).map(n => id + ':' + n))), [], 'ejercicios que no existen');
eq(await ev(() => Object.keys(MQ_PLACA).filter(k => !MQ_CAT[k])), [], 'placas huérfanas');
eq(await ev(async () => { const T = await (await fetch('vendor/mac/textos.json')).json(); return [T.ids.filter(i => !MQ_CAT[i]), Object.keys(MQ_CAT).filter(i => !T.ids.includes(i))]; }), [[], []], 'modelo y catálogo');
/* Lectura de placas: orden, errores del lector y nada inventado */
const P = [['LEGPRESS', 'prensa'], ['SEATED LEG CURL', 'curlfem'], ['PRONELEGCURL', 'curltumb'], ['LEG EXTENSI0N', 'extcuad'], ['LATPULLDOWN', 'jalon'], ['PECTORAL FLY|REAR DELTOID', 'peck'], ['HIPABDUCTOR', 'abd'], ['Leg Press / Calf Press', 'prensa'], ['Converging|Chest Press', 'chest'], ['PRENSA DE PIERNA', 'prensa'], ['JALÓN AL PECHO', 'jalon'], ['LEG|PRESS', 'prensa'], ['HAMMER STRENGTH|1. Adjust the seat.|Return slowly.', null], ['Muscles: abdominal, biceps and triceps', null], ['SEATED DIP', 'fondos'], ['Triceps Press', 'tri'], ['ABDOMINAL', 'crunch'], ['SMITH', 'smith'], ['PRESS', null], ['Low Row', 'remo'], ['LOWER BACK', 'lumbar'], ['STANDING CALF', 'pantpie'], ['Rotary Torso', 'crunch'], ['WARNING: serious injury', null]];
for (const [t, x] of P) eq(await ev(s => { const r = mqPlaca(s.split('|').map(t => ({ t }))); return r && r.id; }, t), x, 'placa ' + t);
/* Entrada en Entrenar: mismo alto que antes, sin bloque nuevo */
await shot('entrenar'); await over('entrenar'); eq(await ev(() => { const a = $('#qs-go').getBoundingClientRect(), c = $('#mq-go-tr').getBoundingClientRect(); return [Math.abs(a.height - c.height) < 1, a.top === c.top, a.height < 125]; }), [true, true, true], 'botón al lado');
await click('#mq-go-tr'); await wait(500); await shot('camara'); await over('cámara'); eq(await ev(() => !$('#mq-shot').disabled), true, 'cámara lista');
const done = () => page.waitForFunction(() => MQ && MQ.step === 'res' && !MQ.leyendo, null, { timeout: 60000 }), T = () => page.$eval('#mq-root h3', e => e.textContent);
const file = async (buf, sel = '#mq-file') => page.setInputFiles(sel, { name: 'x.jpg', mimeType: 'image/jpeg', buffer: buf });
const placa = t => ev(async t => { const c = document.createElement('canvas'); c.width = 900; c.height = 700; const x = c.getContext('2d'); x.fillStyle = '#555'; x.fillRect(0, 0, 900, 700); x.translate(450, 350); x.rotate(.06); x.fillStyle = '#eee'; x.fillRect(-260, -110, 520, 220); x.fillStyle = '#112'; x.font = '700 46px sans-serif'; x.textAlign = 'center'; x.fillText(t, 0, 0); x.font = '20px sans-serif'; x.fillText('1. Adjust the seat', 0, 60); return c.toDataURL('image/jpeg', .85).split(',')[1]; }, t).then(s => Buffer.from(s, 'base64'));
/* Placa → seguro, y entrenar */
const t0 = Date.now(); await file(await placa('LEG EXTENSION')); await done(); console.log('primera foto, ms', Date.now() - t0); await shot('placa'); await over('placa');
eq(await T(), 'Extensión de pierna', 'placa'); if (!/Lo leí en la placa/.test(await page.textContent('#mq-root'))) fail('no dice que lo leyó');
eq(await ev(() => MQ_W && MQ_W.then(f => f.name === 'run')), true, 'corre en worker');
await click('#mq-go'); await wait(500); eq(await ev(() => sessionExercises(activeSession()).map(e => e[0])), ['Extensión de cuádriceps'], 'entrenar aquí'); eq(await ev(() => mqMem().length), 0, 'un puro letrero no se memoriza');
eq(await ev(() => { const v = i => { const e = new Float32Array(512); e[i] = 1; return e; }, mix = (a, b, k) => v(0).map((_, i) => a[i] * k + b[i] * Math.sqrt(1 - k * k)), a = v(0), o = v(9); DB.profile.macMem = [{ m: 'remo', e: mqPack(a.map(x => x * .3)) }]; const f = (k, top) => { const r = mqKnown(mix(a, o, k), top); return r && r.id; }, r = [f(.96, []), f(.94, []), f(.94, ['remo']), f(.92, ['remo'])]; DB.profile.macMem = []; return r; }), ['remo', null, 'remo', null], 'memoria con doble llave');
/* Foto real de dominio público: opciones; elegir a mano, y la segunda vez lo recuerda */
const foto = fs.readFileSync(WWW + 'img/ex/Wide-Grip_Lat_Pulldown-0.webp');
await click('#ss-add'); await wait(300); await over('selector'); await shot('selector'); await click('[data-p2]'); const pre = await ev(() => document.querySelector('.p2c.on [data-p2]').dataset.p2);
await click('#mq-pk'); await wait(300); await file(foto); await done(); const conf = await ev(() => mqDecide(MQ.v, MQ.placa, null).conf); console.log('jalón: ', conf, await T()); await shot('duda'); await over('duda');
if (conf === 'lo') { await click('[data-mqg="jal"]'); eq(await ev(() => [...document.querySelectorAll('[data-mq]')].every(e => MQ_CAT[e.dataset.mq][1] === 'jal')), true, 'acota'); await shot('acotado'); }
await click('#mq-todos'); await page.fill('#mq-q', 'jalon'); await over('lista'); await shot('lista'); await click('[data-mqa="jalon"]'); eq(await T(), 'Jalón al pecho', 'elegido'); await click('#mq-go'); await wait(400);
eq(await ev(() => $('#p2-done').textContent), 'Añadir 2 ejercicios', 'no pierde la selección'); await click('#p2-done'); await wait(400); eq(await ev(() => mqMem().length), 1, 'aprende del elegido'); eq(await ev(() => sessionExercises(activeSession()).map(e => e[0])), ['Extensión de cuádriceps', pre, 'Jalón al pecho'], 'añade al entreno');
await ev(() => openAparato()); await wait(200); await file(foto); await done(); eq([await T(), await ev(() => mqDecide(MQ.v, MQ.placa, null).conf)], ['Jalón al pecho', 'mem'], 'lo recuerda'); await shot('recuerda');
const M = await ev(() => JSON.stringify(DB.profile.macMem)); if (/data:image/.test(M)) fail('guardó la foto'); console.log('memoria, bytes por aparato', Math.round(M.length));
/* Ficha y regreso; última vez; botón atrás de Android */
await click('[data-mqi]'); await wait(200); await click('#tq-back'); await wait(200); eq(await T(), 'Jalón al pecho', 'regresa de la ficha');
await click('#mq-pl'); await wait(300); eq(await T(), 'Acércate a la placa', 'leer placa'); await file(await placa('LEG PRESS')); await done(); eq(await T(), 'Prensa de pierna', 'solo placa manda'); await ev(() => window.onAndroidBack()); await wait(200); eq(await ev(() => !!$('#mq-root')), false, 'atrás');
/* Placa a medias: no presume */
await ev(() => openAparato()); await wait(200); await file(await placa('LEG CURL')); await done(); eq([await T(), await ev(() => [...document.querySelectorAll('[data-mq]')].map(e => e.dataset.mq).sort())], ['Creo que es uno de estos', ['curlfem', 'curlpie', 'curltumb']], 'leg curl ambiguo'); await shot('ambiguo');
/* Cardio */
await ev(() => { openAparato(); }); await wait(200); await file(await placa('TREADMILL')); await done(); eq(await T(), 'Caminadora', 'cardio'); await click('#mq-act'); await wait(300); if (await page.$('#mq-root')) fail('cardio no abrió');
/* No es un aparato: no inventa */
await ev(() => { closeModal(true); openAparato(); }); await wait(200); await file(Buffer.from(await ev(() => { const c = document.createElement('canvas'); c.width = c.height = 600; const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, 600, 600); x.fillStyle = '#222'; x.font = '18px serif'; for (let i = 0; i < 26; i++) x.fillText('Lorem ipsum dolor sit amet consectetur adipiscing elit sed do', 30, 40 + i * 21); return c.toDataURL('image/jpeg').split(',')[1]; }), 'base64')); await done(); const nt = await T(); console.log('hoja de texto:', nt); if (!/No veo|No estoy/.test(nt)) fail('inventó: ' + nt); await shot('no');
/* Suelta la memoria y vuelve a cargar solo */
await ev(() => mqSuelta()); eq(await ev(() => MQ_W), null, 'suelta el motor'); eq(await ev(() => mqRun('lista')), true, 'vuelve a cargar');
/* Olvidar con deshacer; sesión fresca recarga la memoria */
const n = await ev(() => DB.profile.macMem.length); await click('#mq-otra'); await wait(300); await click('#mq-olv'); eq(await ev(() => DB.profile.macMem.length), 0, 'olvidar'); await page.click('#snack-act'); eq(await ev(() => DB.profile.macMem.length), n, 'deshacer');
await page.reload(); await wait(700); eq(await ev(() => DB.profile.macMem.length), n, 'persiste');
/* Si el modelo no carga, hay salida */
await page.route('**/vendor/mac/*.onnx', r => r.abort()); await ev(() => { closeModal(true); openAparato(); }); await wait(200); await file(foto); await page.waitForFunction(() => MQ.step === 'res', null, { timeout: 30000 }); eq(await T(), 'No pude analizarla', 'sin modelo'); await click('#mq-todos'); eq(await ev(() => document.querySelectorAll('[data-mqa]').length), await ev(() => Object.keys(MQ_CAT).length), 'lista completa');
if (net.length) fail('salió a internet: ' + net[0]);
const real = errs.filter(e => !/ERR_FAILED/.test(e)); console.log('ERRORS', JSON.stringify(real)); await b.close();
