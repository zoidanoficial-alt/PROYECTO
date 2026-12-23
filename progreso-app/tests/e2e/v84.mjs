import { chromium } from 'playwright';
// 50.0 · Anotar en un toque: tabla, tipos, superseries, orden, notas, discos, sonidos, compartir y progreso
const W = Number(process.argv[2]) || 393;
const b = await chromium.launch(); const page = await (await b.newContext({ viewport: { width: W, height: 852 }, acceptDownloads: true })).newPage();
const errs = []; page.on('pageerror', e => errs.push(e.message)); page.on('console', m => { if (m.type() === 'error') errs.push(m.text()); }); page.on('dialog', d => d.accept());
const fail = m => errs.push(m), wait = t => page.waitForTimeout(t), ev = (f, a) => page.evaluate(f, a);
const eq = (a, x, n) => { if (JSON.stringify(a) !== JSON.stringify(x)) fail(`${n}: ${JSON.stringify(a)} ≠ ${JSON.stringify(x)}`); };
const clean = () => ev(() => document.querySelectorAll('#md-pop,.md-pop,.zl,.hype,#snack').forEach(e => e.remove()));
const click = s => page.$eval(s, e => e.click());
const over = async n => { const o = await ev(() => { const w = innerWidth; return [...document.querySelectorAll('.modal *, section.view.active *')].filter(e => e.offsetParent && e.getBoundingClientRect().right > w + 1 && !e.closest('.chips,.env-row')).slice(0, 3).map(e => e.className + '|' + e.textContent.slice(0, 30)); }); if (o.length) fail('desborde ' + n + ' ' + JSON.stringify(o)); };
const shot = n => page.screenshot({ path: `out/v84-${n}-${W}.png` });
await page.addInitScript(() => { window.MP_DEFAULT_PLAN = 'gym'; });
await page.goto('http://127.0.0.1:8765/index.html');
await page.fill('#ob-name', 'Dan'); for (let k = 0; k < 6; k++) await page.click('#ob-next');
await page.click('[data-ch="level|avanzado"]'); await page.click('#ob-next'); await wait(900);
for (let i = 0; i < 4; i++) { const g = await page.$('#gd-next'); if (g && await g.isVisible()) await g.click(); }
await ev(() => { try { closeModal(true); } catch (e) {} }); await clean();

/* Historial y rutina */
const N = await ev(() => {
  const by = (e, g, t) => Object.keys(EX).find(n => EX[n].e === e && EX[n].g === g && okForMe(n) && (!t || EX[n].t === t));
  DB.profile.gym = 'completo'; DB.profile.equip = GYM_PRESETS.completo.equip.slice(); const A = by('barra', 'pecho', 'c') || by('smith', 'pecho', 'c'), B = by('polea', 'triceps') || by('manc', 'biceps'), C = by('manc', 'hombro');
  [21, 14, 7].forEach((ago, q) => { const sid = 'h' + q, date = addDays(todayStr(), -ago), t = Date.now() - ago * 864e5;
    DB.sessions.push({ id: sid, routine: 'custom', dayName: 'Pecho', date, start: t, end: t + 36e5, extra: [], swaps: {} });
    [[A, 50 + q * 2.5], [B, 20], [C, 12]].forEach(([ex, w]) => [0, 1, 2].forEach(k => DB.lifts.push({ id: sid + ex + k, ex, w, r: 8, rir: 2, date, t: t + k * 1e3 + 10, sid }))); });
  [A, B, C].forEach(n => { DB.units[n] = 'kg'; }); medalScan({ silent: true });
  DB.workouts.push({ id: 'w1', name: 'Pecho y brazo', ex: [[A, 3, '8–10', 120], [B, 2, '10–12', 60], [C, 2, '10–12', 75]] }); DB.profile.routine = 'custom'; saveData();
  startSession('custom', null, 'w1'); showTab('train'); return { A, B, C };
}); await wait(500); await clean(); console.log(JSON.stringify(N));

/* 1. La serie se anota sin desplazarse */
const M = await ev(() => { scrollTo(0, 0); const c = document.querySelector('.rgc.open'), r = document.querySelector('#save-0').getBoundingClientRect(); return { card: Math.round(c.getBoundingClientRect().height), save: Math.round(r.bottom), btns: c.querySelectorAll('button,input').length, w: document.querySelector('#rgw-0-0').value, r: document.querySelector('#rgr-0-0').value, prev: document.querySelector('.rg-r.cur .rg-a').textContent, sug: suggestion(sessionExercises(activeSession())[0][0], '8–10', activeSession().id).a }; });
console.log(JSON.stringify(M)); await shot('tabla'); await over('tabla');
if (M.save > 760) fail('✓ fuera de pantalla: ' + M.save); eq([Number(M.w), Number(M.r)], [M.sug.w, M.sug.r], 'prellenado'); eq(M.prev, '55×8', 'antes');
await click('#save-0'); await wait(500);
let L = await ev(() => DB.lifts.filter(l => l.sid === DB.active).map(l => [l.w, l.r, l.rir])); eq(L, [[M.sug.w, M.sug.r, 2]], 'serie 1');
if (await ev(() => $('#modal-bg').classList.contains('open') || !!document.querySelector('.zl'))) fail('celebración a media sesión');
if (!await page.$('.rg-r.done.pr')) fail('sin récord en el renglón'); if (!await ev(() => $('#timer-bar').classList.contains('show'))) fail('sin descanso');
await shot('serie');
/* 2. Desmarcar conserva los números y borra el récord */
await click('[data-rgx]'); await wait(200); eq(await ev(() => [DB.lifts.filter(l => l.sid === DB.active).length, DB.achievements.filter(a => a.pr).length, Number($('#rgw-0-0').value)]), [0, 0, M.sug.w], 'desmarcar');
/* 3. Escribir en una serie se hereda abajo; cambiar RIR */
await page.fill('#rgw-0-0', '61,25'); await wait(80); eq(await page.$eval('#rgw-0-1', e => e.value), '61.25', 'herencia');
await page.fill('#rgw-0-2', '70'); await page.fill('#rgw-0-0', '60'); eq(await ev(() => ['0', '1', '2'].map(p => $('#rgw-0-' + p).value)), ['60', '60', '70'], 'herencia respeta lo escrito');
await click('[data-rgq="0|0"]'); await wait(120); await shot('rir'); await over('rir'); await click('[data-rgqv="0|0|1"]'); await wait(120); eq(await ev(() => rgPending(activeSession(), sessionExercises(activeSession())[0], 0).map(v => v.rir)), [1, 1, 1], 'RIR');
/* 4. Tipos: calentamiento no cuenta; fallo y drop sí */
await click('[data-rgt="0|0"]'); await wait(150); await shot('tipos'); await over('tipos'); await click('[data-ty="calent"]'); await wait(200); await click('#save-0'); await wait(200);
eq(await ev(() => [DB.lifts.filter(l => l.sid === DB.active).length, activeSession().wu[sessionExercises(activeSession())[0][0]].length, document.querySelectorAll('.rgc.open input').length]), [0, 1, 6], 'calentamiento');
await click('[data-rgwt]'); await wait(150); await click('[data-ty="normal"]'); await wait(200); eq(await ev(() => DB.lifts.filter(l => l.sid === DB.active).map(l => l.w)), [60], 'calentamiento → normal');
await click('[data-rgdt]'); await wait(150); await click('[data-ty="drop"]'); await wait(200); eq(await ev(() => DB.lifts.find(l => l.sid === DB.active).tech), 'drop', 'drop');
await click('[data-rgdt]'); await wait(150); await click('[data-ty="fallo"]'); await wait(200); eq(await ev(() => { const l = DB.lifts.find(l => l.sid === DB.active); return [l.rir, l.tech == null]; }), [0, true], 'fallo');
/* 5. Validación */
await page.fill('#rgr-0-0', '0'); await click('#save-0'); await wait(100); eq(await ev(() => DB.lifts.filter(l => l.sid === DB.active).length), 1, 'reps 0'); await page.fill('#rgr-0-0', '8');
/* 6. Notas, discos, unidades, sonido */
await click('[data-rgm="0"]'); await wait(150); await shot('menu'); await over('menu'); await click('[data-rgk="note"]'); await wait(100); await page.fill('#en-t', 'Banca en 3 <b>ojo</b>'); await click('#en-ok'); await wait(150);
eq(await page.$eval('.rg-note span', e => e.textContent), 'Banca en 3 <b>ojo</b>', 'nota');
eq(await ev(() => [[100, 20], [62.5, 20], [20, 20], [101, 20], [80, 20]].map(([t, b]) => { const r = plCalc(t, b, PL_SET.kg); return [r.plates, r.total, r.exact]; })), [[[25, 15], 100, true], [[20, 1.25], 62.5, true], [[], 20, true], [[25, 15], 100, false], [[25, 5], 80, true]], 'discos');
eq(await ev(() => plCalc(100, 20, [25, 20])), { plates: [20, 20], total: 100, exact: true }, 'discos sin 15');
if (await page.$('[data-rgpl]')) { await click('[data-rgpl="0"]'); await wait(150); await page.fill('#pl-w', '100'); await shot('discos'); await over('discos'); await click('#pl-ok'); await wait(150); eq(await page.$eval('#rgw-0-0', e => e.value), '100', 'usar discos'); await page.fill('#rgw-0-0', '60'); } else fail('sin discos en ' + N.A);
await click('[data-rgu="0"]'); await wait(150); const lb = await page.$eval('#rgw-0-0', e => e.value); if (Math.abs(lb - 132.5) > 1) fail('lb ' + lb); await click('[data-rgu="0"]'); await wait(150); eq(Math.round(await page.$eval('#rgw-0-0', e => e.value)), 60, 'vuelta a kg');
await click('#rg-snd'); await wait(150); eq(await ev(() => [DB.profile.snd, $('#rg-snd').textContent.trim()]), [true, 'Pitidos: sí'], 'sonido');
await ev(() => { window.__b = []; const f = rgBeep; rgBeep = k => { __b.push(k); f(k); }; }); await click('#save-0'); await wait(150); await ev(() => { REST.end = Date.now() - 1; }); await wait(500); eq(await ev(() => __b), ['ok', 'rest'], 'sonidos');
/* 7. Superserie y orden */
await ev(() => { stopRest(); SESS_UI.open = 1; renderSession(activeSession()); }); await click('[data-rgm="1"]'); await wait(100); await click('[data-rgk="ss"]'); await wait(100); await shot('super'); await over('super'); await page.check('[data-ssk="2"]'); await click('#su-ok'); await wait(200);
eq(await ev(() => [ssGroup(activeSession(), 1), ssLetter(activeSession(), 2), document.querySelectorAll('.rgc.ss').length]), [[1, 2], 'A', 2], 'superserie');
await clean(); await shot('super2'); await click('#save-1'); await wait(900); eq(await ev(() => [SESS_UI.open, $('#timer-bar').classList.contains('show')]), [2, false], 'vuelta sin descanso');
await click('#save-2'); await wait(900); eq(await ev(() => [SESS_UI.open, $('#timer-bar').classList.contains('show'), REST.total]), [1, true, 75], 'descanso al cerrar la vuelta');
await click('#rg-ord'); await wait(120); await shot('orden'); await over('orden'); await click('[data-omv="2|-1"]'); await click('[data-omv="1|-1"]'); await click('#so-ok'); await wait(150);
eq(await ev(() => [...document.querySelectorAll('.rgc')].map(c => Number(c.dataset.card))), [2, 0, 1], 'orden'); eq(await ev(() => sessNext(activeSession(), sessionExercises(activeSession()), 1)), 2, 'siguiente');
/* 8. + Serie, quitar, palomear todas, "+ Igual" */
await click('[data-rgadd="1"]'); await wait(120); eq(await ev(() => sessionExercises(activeSession())[1][1]), 3, '+ serie');
await click('[data-rgt="1|1"]'); await wait(100); await click('#ty-del'); await wait(150); eq(await ev(() => sessionExercises(activeSession())[1][1]), 2, 'quitar serie');
await ev(() => { SESS_UI.open = 0; renderSession(activeSession()); rgMenu(activeSession(), 0); }); await wait(100); await ev(() => closeModal());
await click('#save-0'); await wait(1000); await ev(() => { SESS_UI.open = 1; renderSession(activeSession()); }); await click('#save-1'); await wait(900); await click('#save-2'); await wait(900); await clean(); await shot('fin'); await over('fin');
if (!await page.$('.all-done')) fail('no marca terminado');
/* 9. Ficha: progreso */
await ev(n => techniqueSheet(n, null, 'prog'), N.A); await wait(300); await shot('progreso'); await over('progreso'); eq(await ev(() => [document.querySelectorAll('.xp-hist > div').length, document.querySelectorAll('.xp-recs > div').length]), [4, 4], 'progreso');
await click('[data-xpm="vol"]'); await click('[data-xpp="0"]'); await wait(150); if (!/^Peso total del día: de /.test(await page.$eval('#xp-t', e => e.textContent))) fail('texto progreso'); await ev(() => closeModal());
/* 10. Terminar: medallas y récord al final, compartir */
await ev(() => { activeSession().start = Date.now() - 52 * 6e4; }); await click('#ss-finish'); await wait(400); await shot('resumen'); await over('resumen');
if (!await page.$('#sum-sh') || !await page.$('.rs-cmp')) fail('resumen sin compartir o comparación'); console.log(await page.$eval('.rs-cmp', e => e.textContent), '| medallas', await ev(() => document.querySelectorAll('[data-rsm]').length)); await wait(900); await clean();
await click('#sum-sh'); await wait(1200);
for (const k of ['dark', 'light', 'clear']) { await click(`[data-shb="${k}"]`); await wait(700); const px = await ev(() => { const c = document.querySelector('#sh-p canvas'); return [c.width, c.height, c.getContext('2d').getImageData(5, 5, 1, 1).data[3]]; }); eq(px, [1080, 1920, k === 'clear' ? 0 : 255], 'imagen ' + k); if (W === 393) { const u = await ev(() => document.querySelector('#sh-p canvas').toDataURL()); (await import('fs')).writeFileSync(`out/v84-img-${k}.png`, Buffer.from(u.split(',')[1], 'base64')); } }
eq(await ev(() => { const r = document.documentElement, o = r.dataset.theme; r.dataset.theme = 'light'; const m = [rgMark('dark'), rgMark('clear')]; r.dataset.theme = o; return m; }), ['#c6f82f', '#c6f82f'], 'acento legible en tema claro');
await shot('compartir'); await over('compartir');
const [dl] = await Promise.all([page.waitForEvent('download'), click('#sh-ok')]); if (!/^FIERRO-.*\.png$/.test(dl.suggestedFilename())) fail('descarga'); await click('#sh-x'); await wait(300); if (!await page.$('#sum-ok')) fail('volver al resumen'); await click('#sum-ok'); await wait(200);
/* 11. Rutina: superserie guardada, y sobrevive a la recarga */
await ev(() => { openWorkoutEditor('w1'); }); await wait(200); await click('[data-wolink="1"]'); await wait(100); await over('editor'); await shot('editor'); await click('#wo-save'); await wait(200);
eq(await ev(() => { const x = workoutById('w1').ex; return [x[0].length, !!x[1][4], x[1][4] === x[2][4]]; }), [4, true, true], 'superserie en rutina');
await ev(() => { stApplyNow('def'); }); eq(await ev(() => ssClean.length && workoutById('w1').ex[1][4] === workoutById('w1').ex[2][4] && !!workoutById('w1').ex[1][4]), true, 'etapas conservan superserie');
await ev(() => { startSession('custom', null, 'w1'); saveData(); }); await page.reload(); await wait(900); await ev(() => { document.querySelectorAll('.modal-bg.open').forEach(() => closeModal(true)); showTab('train'); }); await wait(300);
eq(await ev(() => [ssGroup(activeSession(), 1), exNote(sessionExercises(activeSession())[0][0]), DB.profile.snd]), [[1, 2], 'Banca en 3 <b>ojo</b>', true], 'recarga');
/* 12. Principiante conserva su tarjeta */
await ev(() => { DB.profile.level = 'principiante'; SESS_UI.open = 0; renderSession(activeSession()); }); await wait(200); if (!await page.$('.guided.open #save-0') || !await page.$('.guided.open .rg-note')) fail('guiada'); await click('.guided.open #save-0'); await wait(300); eq(await ev(() => DB.lifts.filter(l => l.sid === DB.active).length), 1, 'guiada guarda'); await shot('guiada');
await ev(() => { DB.profile.level = 'avanzado'; DB.profile.mode = 'simple'; renderSession(activeSession()); }); await over('simple');
await ev(() => { DB.profile.mode = null; exitSession(); }); await wait(200); if (await ev(() => !!activeSession())) fail('salir');
console.log('ERRORS', JSON.stringify(errs)); await b.close();
