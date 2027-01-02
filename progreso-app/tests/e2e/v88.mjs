import { chromium } from 'playwright';
// 52.0 · ¿Por qué me estanqué?: regla única, diagnóstico, prueba de 3 semanas, descarga por señales, alcohol
const W = Number(process.argv[2]) || 393;
const b = await chromium.launch(); const page = await (await b.newContext({ viewport: { width: W, height: 852 } })).newPage();
const errs = []; page.on('pageerror', e => errs.push(e.message)); page.on('console', m => { if (m.type() === 'error' && !/navigator.vibrate/.test(m.text())) errs.push(m.text()); });
const fail = m => errs.push(m), ev = (f, a) => page.evaluate(f, a), wait = t => page.waitForTimeout(t), eq = (a, x, n) => { if (JSON.stringify(a) !== JSON.stringify(x)) fail(n + ': ' + JSON.stringify(a)); };
const clean = () => ev(() => document.querySelectorAll('#md-pop,.md-pop,.zelda,.zl-scene').forEach(e => e.remove()));
const shot = async n => { await ev(() => { const t = document.querySelector('#toast'); if (t) t.style.visibility = 'hidden'; }); await page.screenshot({ path: `out/v88-${n}-${W}.png` }); };
const over = async n => { const o = await ev(() => { const w = innerWidth, m = document.querySelector('#modal'); const bad = [...document.querySelectorAll('.fr *, .fr-soft *, .fr-line, .fr-days *')].filter(e => { const r = e.getBoundingClientRect(); return r.width && r.right > w + 1; }); return [document.documentElement.scrollWidth > w + 1, m && m.scrollWidth > m.clientWidth + 1, bad.length]; }); if (o.some(Boolean)) fail('desborda ' + n + JSON.stringify(o)); };
page.setDefaultTimeout(4000);
await page.addInitScript(() => { window.MP_DEFAULT_PLAN = 'gym'; });
await page.goto('http://127.0.0.1:8765/index.html');
await page.addStyleTag({ content: '#md-pop,.md-pop,.zelda,.zl-scene{display:none!important}' }); await page.fill('#ob-name', 'Dan'); for (let k = 0; k < 6; k++) await page.click('#ob-next');
await page.click('[data-ch="level|avanzado"]'); await page.click('#ob-next'); await wait(900);
for (let i = 0; i < 4; i++) { const g = await page.$('#gd-next'); if (g && await g.isVisible()) await g.click(); }
await ev(() => { try { closeModal(true); } catch (e) {} }); await clean();
const A = 'Press banca con barra', B = 'Remo con barra';
/* Historial armable: sets por día, reps, RIR, sueño, peso y proteína */
await ev(k => { DB.profile.gym = k; DB.profile.equip = GYM_PRESETS[k].equip.slice();
  window.mk = o => {
    const t = todayStr(), O = Object.assign({ rir: 2, sleep: 7.6, stress: 2, prot: 160, kcal: 2600, slope: 0, sets: 3, days: [2, 5, 9, 12, 16, 19, 24, 28, 33, 38], up: false, phase: 'volumen' }, o);
    DB.lifts = []; DB.sessions = []; DB.days = {}; DB.active = null; delete DB.profile.fr; delete DB.profile.dlw; DB.profile.dlwHist = []; delete DB.profile.dlwSnooze; DB.nutri = null; DB.profile.phase = O.phase; DB.profile.tp = null; DB.profile.autoMacros = true; tpSync();
    O.days.forEach(d => { const sid = 'h' + d, date = addDays(t, -d), at = Date.now() - d * 864e5; DB.sessions.push({ id: sid, routine: 'pro', dayName: 'x', date, start: at, end: at + 36e5 });
      for (let k = 0; k < O.sets; k++) DB.lifts.push({ id: uid(), ex: 'Press banca con barra', w: O.up ? 100 - d : 80, r: 8, rir: O.rir, sid, date, t: at + k }, { id: uid(), ex: 'Aperturas con mancuernas', w: O.up ? 30 - d / 10 : 20 + (40 - d) / 10, r: 10, rir: 2, sid, date, t: at + 50 + k }); });
    for (let i = 0; i < 22; i++) { const d = addDays(t, -i); DB.days[d] = { weight: 80 + (i - 21) * -O.slope, rec: { sleepH: O.sleep, stress: O.stress, energy: 3 }, meals: i ? [{ id: uid(), slot: 'com', name: 'Comida', p: O.prot, c: 250, f: 70, kcal: O.kcal }] : [] }; }
    saveData();
  };
  window.dg = () => { const d = frDiag('Press banca con barra'); return [d.top && d.top.k, d.top && d.top.fix.act, d.sure]; };
}, 'completo');
/* 1. Una sola regla */
await ev(() => mk({})); eq(await ev(a => [stalled(a), aiStalled(a), stalled('Aperturas con mancuernas'), coachFor(a, '8–10').kind], A), [true, true, false, 'estancado'], 'regla');
eq(await ev(a => { mk({ up: true }); return stalled(a); }, A), false, 'subiendo no es estancado');
eq(await ev(a => { mk({ days: [2, 5, 9, 45, 50, 55] }); return stalled(a); }, A), false, 'volver de una pausa');
eq(await ev(a => { mk({}); DB.profile.dlwHist = [{ start: addDays(todayStr(), -20), end: todayStr() }]; return stalled(a); }, A), false, 'descarga no cuenta');
/* 2. Diagnóstico: cada freno por separado y el orden */
const cases = [['sueño', { sleep: 5.6 }, ['rest', 'sleep', 2]], ['estrés', { stress: 4 }, ['rest', 'stress', 2]], ['déficit', { slope: -0.12, phase: 'definicion' }, ['food', 'kcal', 2]], ['lejos del fallo', { rir: 4 }, ['work', 'rir', 2]], ['pocas series', { sets: 1 }, ['work', 'more', 2]], ['proteína', { prot: 90, slope: 0.02 }, ['prot', 'prot', 2]], ['sueño antes que proteína', { sleep: 5.6, prot: 90 }, ['rest', 'sleep', 2]], ['sueño justo no tapa la proteína', { sleep: 6.7, prot: 90 }, ['prot', 'prot', 2]], ['volumen sin subir', {}, ['food', 'kcal', 1]], ['muchas semanas', { slope: 0.02, days: [2, 5, 9, 12, 16, 19, 24, 28, 33, 38, 45, 52, 59, 66] }, ['same', 'var', 1]], ['nada claro', { slope: 0.02 }, ['same', 'var', 0]], ['definición bien', { slope: -0.05, phase: 'definicion' }, [null, null, 0]]];
for (const [n, o, x] of cases) eq(await ev(o => { mk(o); return dg(); }, o), x, n);
eq(await ev(() => { mk({ slope: 0.02 }); for (let i = 0; i < 12; i += 3) day(addDays(todayStr(), -i)).alc = true; saveData(); return dg(); }), ['prot', 'alc', 2], 'alcohol');
eq(await ev(() => { mk({}); DB.days = {}; saveData(); return frDiag('Press banca con barra').checks.map(c => c.st); }), ['none', 'none', 'ok', 'ok', 'none'], 'dice que no hay datos');
eq(await ev(() => [['Cerveza', 1], ['Vino tinto', 1], ['Cerveza sin alcohol', 0], ['Vinagre', 0], ['Ron con cola', 1], ['Arroz con pollo', 0]].map(([n, x]) => { DB.days['2020-01-01'] = { meals: [{ name: n }] }; return frDrank('2020-01-01') === !!x; }).every(Boolean)), true, 'bebidas');
const v = await ev(() => { mk({ slope: 0.02 }); const x = frVariant('Press banca con barra'); return [exInfo(x).g, okForMe(x), x]; }); console.log('variante', v); eq(v.slice(0, 2), ['pecho', true], 'variante');
/* 3. Entrenar: una línea, se abre, se prueba, se deshace */
await ev(() => { mk({ sleep: 5.6 }); showTab('train'); }); await wait(300); await clean();
if (await page.$('.dlw-card')) fail('propone descarga por estar estancado'); await page.$eval('.fr-soft', e => e.scrollIntoView({ block: 'center' })); await shot('entrenar'); await over('entrenar');
await page.click('#fr-open'); await wait(200); await shot('lista'); await over('lista'); await page.click('[data-frx]'); await wait(200); await shot('hoja'); await over('hoja');
if (!/Lo más probable.*Duermes 5\.6 h/s.test(await page.textContent('.tp-prop'))) fail('hoja: ' + await page.textContent('.tp-prop'));
await page.click('#fr-go'); await wait(200); eq(await ev(() => [frCur().act, !!document.querySelector('.fr-soft')]), ['sleep', false], 'probando'); await page.click('#snack-act'); await wait(100); eq(await ev(() => [frCur(), !!document.querySelector('.fr-soft')]), [null, true], 'deshacer');
await page.click('#fr-snz'); await wait(100); eq(await ev(() => { render('train'); return !!document.querySelector('.fr-soft'); }), false, 'ocultar');
/* 4. En el entreno: línea en el ejercicio, series y variante aplicadas solas, y la rutina intacta */
const go = o => ev(o => { mk(o.d); startSession('libre'); let s = activeSession(); s.routine = 'custom'; s.base = null; DB.sessions = DB.sessions.filter(x => x.id !== s.id); DB.active = null; DB.workouts = [{ id: 'w1', name: 'Pecho', ex: [['Press banca con barra', 3, '8–10', 90], ['Aperturas con mancuernas', 3, '10–12', 60], ['Remo con barra', 3, '8–10', 90]] }]; DB.plan = ['w1', null, null, null, null, null, null]; DB.profile.routine = 'custom'; if (o.start) frStart('Press banca con barra', frDiag('Press banca con barra').top.fix); startSession('custom', null, 'w1'); s = activeSession(); SESS_UI.open = 0; showTab('train'); return [sessionExercises(s).map(e => [e[0], e[1]]), DB.workouts[0].ex.map(e => e[1])]; }, o);
await go({ d: { sleep: 5.6 } }); await wait(300); await clean(); if (!/no subo aquí/.test(await page.textContent('.fr-line'))) fail('sin línea'); await page.$eval('[data-card="0"]', e => e.scrollIntoView()); await shot('entreno'); await over('entreno');
await page.click('.fr-line'); await wait(150); if (!await page.$('#fr-go')) fail('línea no abre'); await ev(() => closeModal(true));
eq(await go({ d: { sets: 1 }, start: 1 }), [[[A, 4], ['Aperturas con mancuernas', 4], [B, 3]], [3, 3, 3]], 'suma series'); await clean();
const vr = await go({ d: { slope: 0.02 }, start: 1 }); eq([vr[0][0][0] !== A, vr[0].length], [true, 3], 'variante'); await wait(200); await clean(); eq(await ev(() => DB.workouts[0].ex[0][0]), A, 'rutina intacta'); if (!/variante que estás probando/.test(await page.textContent('[data-card="0"]'))) fail('no explica la variante'); await page.$eval('[data-card="0"]', e => e.scrollIntoView()); await shot('variante');
await go({ d: { rir: 4 }, start: 1 }); eq(await ev(a => suggestion(a, '8–10').why, A), 'Termina cuando sientas que solo te quedan 1 o 2 repeticiones.', 'pista de esfuerzo');
await ev(() => { DB.sessions = DB.sessions.filter(s => s.id !== DB.active); DB.active = null; });
/* 5. Resultado: funcionó, no era eso, no se cumplió */
const res = (o, w, sl) => ev(([o, w, sl]) => { mk(o); const E = 'Press banca con barra'; frStart(E, frDiag(E).top.fix); const c = frCur(); c.start = addDays(todayStr(), -22); c.end = addDays(todayStr(), -1); c.at = Date.now() - 22 * 864e5; if (sl) for (let i = 0; i < 22; i++) day(addDays(todayStr(), -i)).rec.sleepH = sl; if (w) DB.lifts.push({ id: uid(), ex: E, w, r: 8, rir: 2, date: todayStr(), t: Date.now() }); saveData(); frTick(); const h = frSt().news; return [h && h.res, frCur(), (frSt().keep || []).length, h && frNewsText(h)[1], h && h.res === 'no' ? frDiag(E).checks[0].st : null]; }, [o, w, sl]);
let r = await res({ sleep: 5.6 }, 85, 7.4); eq([r[0], r[1], r[2]], ['ok', null, 0], 'funcionó'); console.log(r[3]);
r = await res({ sleep: 5.6 }, 0, 7.4); eq([r[0], r[4]], ['no', 'ok'], 'no era eso'); console.log(r[3]);
r = await res({ sleep: 5.6 }, 0, 0); eq(r[0], 'skip', 'no se cumplió'); console.log(r[3]);
r = await res({ sets: 1 }, 85); eq([r[0], r[2]], ['ok', 1], 'lo que funciona se queda'); console.log(r[3]);
await ev(() => { closeModal(true); showTab('train'); }); await wait(200); await clean(); await ev(() => document.querySelector('#snack').classList.remove('show')); if (!/resultado de tu prueba/.test(await page.textContent('.fr-soft'))) fail('sin aviso de resultado'); await page.click('#fr-open'); await wait(150); await shot('resultado'); await over('resultado'); await page.click('[data-frk]'); eq(await ev(() => frSt().keep.length), 0, 'quitar lo activo'); await ev(() => closeModal(true));
/* calorías: suben y al dejar la prueba regresan */
eq(await ev(() => { mk({ slope: -0.12, phase: 'definicion' }); nStartPhase('definicion', 'x'); const a = targets().kcal, E = 'Press banca con barra'; frStart(E, frDiag(E).top.fix); const c = targets().kcal; frEnd('stop', true); return [c - a, targets().kcal - a]; }), [150, 0], 'calorías');
await ev(() => closeModal(true));
/* 6. Temporada: sin señales no hay descarga; con señales sí */
const tp = o => ev(o => { mk(o); tpEnable('fisico', 'volumen'); DB.profile.tp.blockStart = addDays(weekKey(todayStr()), -28); if (o.pain) [1, 4].forEach(i => { DB.days[addDays(todayStr(), -i)].pain = ['x']; }); tpTick(); if (!DB.profile.dlw && fiProposals().some(x => x.k === 'deload')) dlwStart('vol', []); return [!!DB.profile.dlw, DB.profile.tp.block, tpWeek().wk]; }, o);   // 77.0: se propone, no empieza sola
eq(await tp({ up: true }), [false, 2, 1], 'sin señales sigue'); eq(await ev(() => tpDecisions().some(d => /sin semana de descarga/.test(d.t))), true, 'lo explica'); eq(await ev(() => tpDecisions().some(d => /Meta de la semana/.test(d.t))), true, 'conserva la meta');
eq(await tp({ up: true, sleep: 5, pain: 1 }), [true, 1, 5], 'con señales descarga');
eq(await ev(() => { delete DB.profile.dlw; fiS().no.deload = todayStr(); tpTick(); return [!!DB.profile.dlw, DB.profile.tp.block, !!DB.profile.tp.dlSkip]; }), [false, 2, false], 'si la deshaces, sigues');
/* 7. Progreso, alcohol y aprender */
await ev(() => { mk({ sleep: 5.6 }); progMode = 'analysis'; showTab('progress'); }); await wait(400); await clean();
const an = await ev(() => { const d = document.createElement('div'); document.body.appendChild(d); renderAnalysis(d); const x = d.querySelectorAll('[data-frx]').length; d.remove(); return x; }); eq(an, 1, 'análisis');
await ev(a => techniqueSheet(a, null, 'prog'), A); await wait(200); await page.click('#modal .fr-line'); await wait(100); await page.click('#fr-alc'); await wait(100); const dd = await page.$$('[data-alc]'); await dd[13].click(); await dd[10].click(); await wait(350); await shot('alcohol'); await over('alcohol'); eq(await ev(() => [frDrank(todayStr()), frAlc(addDays(todayStr(), -13), todayStr())]), [true, 2], 'marcar'); await page.click('#al-x'); await wait(100); if (!await page.$('#fr-go')) fail('alcohol no vuelve'); await page.click('#fr-x'); await wait(150); if (!await page.$('#xp-c')) fail('no vuelve a progreso');
await ev(() => { closeModal(true); openCheckin(); }); await wait(100); await page.$eval('#ck-alc', e => { e.scrollIntoView({ block: 'center' }); e.click(); }); eq(await ev(() => frDrank(addDays(todayStr(), -1))), true, 'chequeo'); await shot('chequeo'); await ev(() => { closeModal(true); openBebidas(); }); await wait(100); await page.click('#beb-alc'); eq(await ev(() => frDrank(todayStr())), false, 'bebidas'); await ev(() => closeModal(true));
await ev(() => openAprende()); await wait(150); await page.click('[data-apr="freno"]'); await wait(150); eq(await ev(() => document.querySelector('#modal').scrollTop), 0, 'guía desde arriba'); await shot('guia'); await over('guia'); await ev(() => window.onAndroidBack()); await wait(100); if (!await page.$('[data-apr="freno"]')) fail('guía no vuelve');
eq(await ev(() => { closeModal(true); mk({ sleep: 5.6 }); frStart('Press banca con barra', frDiag('Press banca con barra').top.fix); return 1; }), 1, 'x'); await page.reload(); await wait(700); eq(await ev(() => [frCur() && frCur().act, frDrank(todayStr())]), ['sleep', false], 'se guarda');
console.log('ERRORS', JSON.stringify(errs));
await b.close();
