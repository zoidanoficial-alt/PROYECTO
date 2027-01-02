import { chromium } from 'playwright';
// 51.1 · Quitar series y ejercicios, y reabrir un entreno terminado
const W = Number(process.argv[2]) || 393;
const b = await chromium.launch(); const page = await (await b.newContext({ viewport: { width: W, height: 852 } })).newPage();
const errs = []; page.on('pageerror', e => errs.push(e.message)); page.on('console', m => { if (m.type() === 'error') errs.push(m.text()); }); let dlg = 0; page.on('dialog', d => { dlg++; d.accept(); });
const fail = m => errs.push(m), wait = t => page.waitForTimeout(t), ev = (f, a) => page.evaluate(f, a), click = s => page.$eval(s, e => e.click());
const eq = (a, x, n) => { if (JSON.stringify(a) !== JSON.stringify(x)) fail(`${n}: ${JSON.stringify(a)} ≠ ${JSON.stringify(x)}`); };
const clean = () => ev(() => { document.querySelectorAll('#md-pop,.md-pop,.zl,.hype').forEach(e => e.remove()); const t = document.querySelector('#toast'); if (t) t.classList.remove('show'); });
const shot = n => page.screenshot({ path: `out/v87-${n}-${W}.png` });
const over = async n => { const o = await ev(() => [...document.querySelectorAll('.modal *, section.view.active *')].filter(e => e.offsetParent && e.getBoundingClientRect().right > innerWidth + 1 && !e.closest('[data-hscroll],.chips,.env-row,.rd-strip,.confetti')).slice(0, 3).map(e => e.className + '|' + e.textContent.slice(0, 30))); if (o.length) fail('desborde ' + n + ' ' + JSON.stringify(o)); };
await page.addInitScript(() => { window.MP_DEFAULT_PLAN = 'gym'; }); await page.goto('http://127.0.0.1:8765/index.html');
await page.fill('#ob-name', 'Dan'); for (let k = 0; k < 6; k++) await page.click('#ob-next'); await page.click('[data-ch="level|avanzado"]'); await page.click('#ob-next'); await wait(900);
for (let i = 0; i < 4; i++) { const g = await page.$('#gd-next'); if (g && await g.isVisible()) await g.click(); }
const [A, B, C] = ['Extensión de cuádriceps', 'Curl femoral sentado', 'Prensa de piernas (máquina)'];
await ev(([A, B, C]) => {
  closeModal(true); DB.profile.equip = GYM_PRESETS.completo.equip.slice(); const old = addDays(todayStr(), -10), t = Date.now() - 10 * 864e5; [A, B, C].forEach(n => { DB.units[n] = 'lb'; });
  DB.sessions.push({ id: 'viejo', routine: 'libre', dayName: 'Pierna vieja', date: old, start: t, end: t + 30 * 6e4, extra: [], swaps: {} }); [0, 1].forEach(k => DB.lifts.push({ id: 'v' + k, ex: A, w: 30, r: 10, rir: 2, date: old, t: t + k * 1e3, sid: 'viejo' }));
  DB.workouts.push({ id: 'w1', name: 'Pierna', ex: [[A, 5, '10–15', 75], [B, 3, '10–15', 75], [C, 3, '8–12', 90]] }); DB.profile.routine = 'custom'; saveData(); medalScan({ silent: true });
  startSession('custom', null, 'w1'); showTab('train');
}, [A, B, C]); await wait(500); await clean();
const X = () => ev(() => sessionExercises(activeSession()).map(e => [e[0], e[1]])), L = () => ev(() => DB.lifts.filter(l => l.sid === activeSession().id).map(l => [l.ex, l.r]));
/* 1. Quitar series con el botón a la vista */
await shot('tabla'); await over('tabla'); await ev(() => document.querySelector('.rg-tools').scrollIntoView({ block: 'center' })); await shot('botones'); if (await ev(() => [...document.querySelectorAll('.rg-tools button')].some(e => e.scrollWidth > e.clientWidth + 1))) fail('botones cortados'); await click('[data-rgdel="0"]'); await click('[data-rgdel="0"]'); eq((await X())[0][1], 3, 'dos series menos'); eq(await ev(() => document.querySelectorAll('.rgc.open [data-rgok]').length), 3, 'renglones');
await click('#snack-act'); eq((await X())[0][1], 4, 'deshacer'); await click('[data-rgdel="0"]'); await click('[data-rgadd="0"]'); eq((await X())[0][1], 4, 'añadir igual que antes'); await click('[data-rgdel="0"]');
/* Una en concreto, conservando lo escrito en las demás */
for (const [p, r] of [[0, 11], [1, 12], [2, 13]]) await page.fill(`#rgr-0-${p}`, String(r)); await page.fill('#rgw-0-0', '70');
await click('[data-rgt="0|1"]'); await shot('tipo'); await click('#ty-del'); await wait(150); eq(await ev(() => [...document.querySelectorAll('[id^="rgr-0-"]')].map(e => e.value)), ['11', '13'], 'quita la de en medio');
await click('#save-0'); await wait(200); await clean(); await click('#save-0'); await wait(400); await clean(); eq((await L()).map(x => x[1]), [11, 13], 'guardadas');
/* Con todo palomeado, − quita la última guardada y Deshacer la regresa con su récord */
await ev(() => { SESS_UI.open = 0; renderSession(activeSession()); }); const ach = await ev(() => DB.achievements.length);
await click('[data-rgdel="0"]'); eq([(await L()).length, (await X())[0][1]], [1, 1], 'quita la guardada'); await click('#snack-act'); eq([(await L()).length, (await X())[0][1], await ev(() => DB.achievements.length)], [2, 2, ach], 'regresa');
/* 2. Quitar un ejercicio: índices, superserie, orden y metas siguen en su lugar */
await ev(() => { const s = activeSession(); ssJoin(s, 1, [2]); s.sets = Object.assign(s.sets || {}, { 2: 7 }); s.ord = [2, 0, 1]; SESS_UI.open = 1; saveData(); renderSession(s); });
await click('[data-rgm="1"]'); await wait(150); await over('menú'); await shot('menu'); await click('[data-rgk="del"]'); await wait(200); eq(await X(), [[A, 2], [C, 7]], 'sin el ejercicio'); eq(await ev(() => sessOrder(activeSession(), 2)), [1, 0], 'orden');
await click('#snack-act'); eq([await X(), await ev(() => ssGroup(activeSession(), 1).length)], [[[A, 2], [B, 3], [C, 7]], 2], 'regresa entero'); eq(await ev(() => DB.workouts.find(w => w.id === 'w1').ex.length), 3, 'la rutina no cambia');
await ev(() => coDelEx(activeSession(), 2)); eq((await X()).length, 2, 'queda sin prensa');
/* Única serie: ofrece quitar el ejercicio */
await ev(() => { const s = activeSession(); s.sets[1] = 1; SESS_UI.open = 1; renderSession(s); coDelSet(s, 1); }); eq(await ev(() => document.querySelector('#snack-act').textContent), 'Quitar ejercicio', 'única serie');
await ev(() => { const s = activeSession(); s.sets[1] = 3; s.start -= 40 * 6e4; saveData(); renderSession(s); });
/* 3. Terminar sin querer → seguir */
await click('#ss-finish'); await wait(1200); await clean(); const id = await ev(() => DB.sessions[DB.sessions.length - 1].id), dur = () => ev(i => { const s = DB.sessions.find(x => x.id === i); return Math.round((s.end - s.start) / 6e4); }, id);
eq([await ev(() => DB.active), await dur()], [null, 40], 'terminado'); await ev(() => { const m = $('#modal'); m.scrollTop = m.scrollHeight; }); await shot('resumen'); await over('resumen');
await ev(i => { const s = DB.sessions.find(x => x.id === i); s.start -= 2 * 36e5; s.end -= 2 * 36e5; }, id);   // lo reabre dos horas después
await click('#sum-re'); await wait(500); await clean(); eq([await ev(() => DB.active), await X()], [id, [[A, 2], [B, 3]]], 'reabierto'); if (!/Reabierto · 40 min/.test(await page.textContent('.sess-head'))) fail('reloj: ' + await page.textContent('.sess-head')); await shot('reabierto'); await over('reabierto');
if (await page.$('#ss-reset')) fail('se puede reiniciar un entreno terminado');
await ev(() => { SESS_UI.open = 1; renderSession(activeSession()); }); await page.fill('#rgw-1-0', '70'); await page.fill('#rgr-1-0', '10'); await wait(30); await click('#save-1'); await wait(300);
await page.reload(); await wait(800); await clean(); eq([await ev(() => DB.active), (await L()).length], [id, 3], 'sobrevive si se cierra la app'); if (await page.$('#ss-cancel')) fail('ofrece dejar como estaba sin tener la copia');
await click('#ss-finish'); await wait(800); await clean(); eq([await ev(() => DB.active), await dur(), await ev(i => DB.lifts.filter(l => l.sid === i).length, id), await ev(() => DB.sessions.length)], [null, 40, 3, 2], 'guardado sin contar la pausa'); eq(await ev(i => DB.sessions.find(x => x.id === i).reop, id), undefined, 'limpio');
await ev(() => closeModal(true));
/* 4. La flecha ya no borra un entreno terminado, y "Dejarlo como estaba" lo deja igual */
await ev(() => showTab('train')); await wait(300); await clean(); await ev(() => { document.querySelector('[data-cle]').scrollIntoView({ block: 'center' }); }); await shot('fila'); await over('fila'); await click('[data-cle]'); await wait(200); eq(await ev(() => { const c = s => getComputedStyle(document.querySelector(s)).color; return c('.sd-sets .set-chip') === c('#modal h3'); }), true, 'contraste'); await ev(() => document.querySelector('#snack') && document.querySelector('#snack').classList.remove('show')); await wait(300); await shot('detalle'); await over('detalle');
await click('#sd-ed'); await wait(300); await click('#ss-back'); await wait(300); eq(await ev(i => [DB.sessions.some(s => s.id === i && s.end), DB.lifts.filter(l => l.sid === i).length], id), [true, 3], 'flecha guarda');
const antes = await ev(i => JSON.stringify([DB.sessions.find(s => s.id === i), DB.lifts.filter(l => l.sid === i).sort((a, b) => a.id < b.id ? -1 : 1), DB.achievements.map(a => a.id).sort()]), id);
await ev(i => coReopen(i), id); await wait(200); await ev(() => { coDelEx(activeSession(), 0); coDelEx(activeSession(), 0); }); eq(await X(), [], 'vacío'); await click('#ss-cancel'); await wait(200);
const des = await ev(i => JSON.stringify([DB.sessions.find(s => s.id === i), DB.lifts.filter(l => l.sid === i).sort((a, b) => a.id < b.id ? -1 : 1), DB.achievements.map(a => a.id).sort()]), id); const [q1, q2] = [antes, des].map(x => { const y = JSON.parse(x); delete y[0].pathBefore; return y; }); eq(q2[1], q1[1], 'series como estaban'); eq([q2[0].start, q2[0].end, q2[0].base.length], [q1[0].start, q1[0].end, q1[0].base.length], 'sesión como estaba'); eq(q2[2], q1[2], 'récords como estaban');
/* 5. Uno de otro día: desde el detalle, sin volverse "la última vez" ni mover la fecha */
await ev(() => openSessionDetail('viejo')); await click('[data-sdl="v0"]'); await wait(100); await page.fill('#es-r', '9'); await click('#es-save'); await wait(200); eq([await ev(() => DB.lifts.find(l => l.id === 'v0').r), !!await page.$('#sd-ed')], [9, true], 'corregir serie y volver');
await click('#sd-ed'); await wait(300); eq(await X(), [[A, 2]], 'arma los ejercicios con lo anotado'); if (!/Corrigiendo/.test(await page.textContent('.sess-head'))) fail('no dice corrigiendo');
await click('[data-rgadd="0"]'); await click('#save-0'); await wait(200); eq(await ev(() => [REST.end > Date.now(), lastTime('Extensión de cuádriceps').date === todayStr()]), [false, true], 'sin descanso y sin volverse lo último');
await click('#ss-finish'); await wait(300); eq(await ev(() => { const s = DB.sessions.find(x => x.id === 'viejo'); return [Math.round((s.end - s.start) / 6e4), DB.lifts.filter(l => l.sid === 'viejo' && l.date === s.date).length, DB.active]; }), [30, 3, null], 'viejo guardado');
/* Con otro en curso no se mezclan */
await ev(() => { startSession('libre'); coReopen('viejo'); }); eq(await ev(() => activeSession().dayName), 'Entreno libre', 'no pisa el que está en curso'); await ev(() => exitSession());
/* 6. Desde "Tu semana" */
await ev(() => { showTab('home'); openSwDay(todayStr()); }); await wait(200); await over('día'); await shot('dia'); await click('[data-swses]'); await wait(200); eq(await ev(() => !!$('#sd-ed')), true, 'del día al entreno');
/* 7. Principiante */
await ev(() => { closeModal(true); DB.profile.level = 'principiante'; DB.profile.lvl = 'principiante'; saveData(); startSession('custom', null, 'w1'); showTab('train'); }); await wait(300); await clean();
if (await ev(() => isBeginner())) { await click('[data-rgdel="0"]'); eq((await X())[0][1], 4, 'principiante: serie menos'); await ev(() => document.querySelector('.ex-tools').scrollIntoView({ block: 'center' })); await shot('guiado'); await over('guiado'); await click('[data-coex="0"]'); eq((await X()).length, 2, 'principiante: quitar ejercicio'); } else console.log('nota: no se activó principiante');
/* 8. Rutina predefinida: quitar no toca la rutina */
await ev(() => { exitSession(); DB.profile.routine = 'pro'; const d = getRoutine('pro').days.find(x => !x.rest); window.__n = d.ex.length; window.__d = d.id; startSession('pro', d.id); const s = activeSession(); s.base = null; coDelEx(s, 0); }); eq(await ev(() => [sessionExercises(activeSession()).length - window.__n, getRoutine('pro').days.find(x => x.id === window.__d).ex.length === window.__n]), [-1, true], 'predefinida');
console.log('ERRORS', JSON.stringify(errs)); await b.close();
