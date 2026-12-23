import { chromium } from 'playwright';
// 53.0 · Descanso automático, recuperación por músculo y sugerencia del siguiente entreno
const W = Number(process.argv[2]) || 393;
const b = await chromium.launch(); const page = await (await b.newContext({ viewport: { width: W, height: 852 } })).newPage();
const errs = []; page.on('pageerror', e => errs.push(e.message)); page.on('console', m => { if (m.type() === 'error' && !/navigator.vibrate/.test(m.text())) errs.push(m.text()); });
const fail = m => errs.push(m), ev = (f, a) => page.evaluate(f, a), wait = t => page.waitForTimeout(t), eq = (a, x, n) => { if (JSON.stringify(a) !== JSON.stringify(x)) fail(n + ': ' + JSON.stringify(a)); };
const clean = () => ev(() => document.querySelectorAll('#md-pop,.md-pop,.zelda,.zl-scene').forEach(e => e.remove()));
const shot = async n => { await ev(() => { const t = document.querySelector('#toast'); if (t) t.style.visibility = 'hidden'; }); await page.screenshot({ path: `out/v89-${n}-${W}.png` }); };
const over = async n => { const o = await ev(() => { const w = innerWidth, m = document.querySelector('#modal'); const bad = [...document.querySelectorAll('.rq *, .rq-soft *, .rq-sum *, .rq-m, .rq-rest')].filter(e => { const r = e.getBoundingClientRect(); return r.width && r.right > w + 1; }); return [document.documentElement.scrollWidth > w + 1, m && m.scrollWidth > m.clientWidth + 1, bad.length]; }); if (o.some(Boolean)) fail('desborda ' + n + JSON.stringify(o)); };
process.on('uncaughtException', e => { console.log('CRASH', String(e.message).slice(0, 300), JSON.stringify(errs)); process.exit(1); });
page.setDefaultTimeout(4000);
await page.addInitScript(() => { window.MP_DEFAULT_PLAN = 'gym'; });
await page.goto('http://127.0.0.1:8765/index.html');
await page.addStyleTag({ content: '#md-pop,.md-pop,.zelda,.zl-scene{display:none!important}' }); await page.fill('#ob-name', 'Dan'); for (let k = 0; k < 6; k++) await page.click('#ob-next');
await page.click('[data-ch="level|avanzado"]'); await page.click('#ob-next'); await wait(900);
for (let i = 0; i < 4; i++) { const g = await page.$('#gd-next'); if (g && await g.isVisible()) await g.click(); }
await ev(() => { try { closeModal(true); } catch (e) {} }); await clean();
await ev(() => { DB.profile.gym = 'completo'; DB.profile.equip = GYM_PRESETS.completo.equip.slice(); DB.profile.level = 'avanzado';
  window.reset = () => { DB.lifts = []; DB.sessions = []; DB.days = {}; DB.runs = []; DB.active = null; DB.achievements = []; delete DB.profile.rest; delete DB.profile.rqSnz; delete DB.profile.fr; DB.profile.dlwHist = []; delete DB.profile.dlw; DB.profile.tp = null; };
  /* h horas atrás, [[ejercicio, series, reps, rir, kg]] */
  window.did = (h, L, o) => { const at = Date.now() - h * 36e5, sid = uid(), date = rqDate(at); DB.sessions.push(Object.assign({ id: sid, routine: 'pro', dayName: 'x', date, start: at - 36e5, end: at }, o)); L.forEach(([ex, n, r, rir, w]) => { for (let k = 0; k < n; k++) DB.lifts.push({ id: uid(), ex, w: w == null ? 20 : w, r: r || 10, rir: rir == null ? 2 : rir, sid, date, t: at - (n - k) * 1e3 }); }); saveData(); return sid; };
  window.need = g => { const s = rqState()[g]; return [s.need, s.ok]; }; });
const C = 'Curl martillo', B = 'Press banca con barra';
eq(await ev(L => L.filter(x => !EX[x]), [C, B, 'Remo con barra', 'Aperturas con mancuernas']), [], 'ejercicios existen');
/* 1. Horas por músculo */
const N = (h, L, g) => ev(([h, L, g]) => { reset(); did(h, L); return need(g); }, [h, L, g]);
eq(await N(20, [[C, 6]], 'biceps'), [48, false], '6 series'); eq(await N(50, [[C, 6]], 'biceps'), [48, true], '6 series a las 50 h');
eq(await N(20, [[C, 12]], 'biceps'), [60, false], '12 series'); eq(await N(20, [[C, 6, 10, 0]], 'biceps'), [72, false], 'al fallo suma 24');
eq(await N(20, [['Remo con barra', 8]], 'biceps'), [24, false], 'solo ayudó'); eq(await N(20, [[C, 1]], 'biceps'), [0, true], 'una serie no cuenta');
eq(await ev(c => { reset(); did(500, [[c, 6]]); did(400, [[c, 6]]); did(300, [[c, 6]]); did(20, [[c, 6, 10, 2, 30]]); return need('biceps'); }, C), [60, false], 'más kilos que de costumbre');
eq(await ev(c => { reset(); did(30, [[c, 6]]); day(addDays(rqDate(Date.now() - 30 * 36e5), 1)).rec = { sleepH: 5 }; saveData(); return need('biceps'); }, C), [60, false], 'dormir poco');
eq(await ev(() => { reset(); DB.runs = [{ date: todayStr(), km: 12 }]; return rqState().pierna.need; }), 24, 'carrera larga');
/* 2. Historial: series, reps y kg */
eq(await ev(c => { reset(); did(24, [[c, 3, 10, 2, 20], ['Remo con barra', 2, 8, 2, 50]]); did(24 * 40, [[c, 2, 10, 2, 10]]); const a = rqTotals('biceps', addDays(todayStr(), -6)), t = rqTotals('biceps'), e = rqTotals('espalda'); return [a.sets, a.reps, a.kg, a.half, t.sets, t.reps, t.kg, e.sets, e.reps, e.kg]; }, C), [3, 30, 600, 1, 5, 50, 800, 2, 16, 800], 'historial');
/* 3. Descanso */
const R = (o, plan) => ev(([o, plan, B]) => { reset(); (o.old || []).forEach((L, i) => { const sid = did(24 * (4 + i * 4), []); L.forEach((r, k) => DB.lifts.push({ id: uid(), ex: o.ex || B, w: o.ow || 80, r, rir: 2, sid, date: rqDate(Date.now() - 24 * 36e5 * (4 + i * 4)), t: Date.now() - 24 * 36e5 * (4 + i * 4) + k })); });
  const sid = 'now'; let l; o.now.forEach(([w, r, rir], k) => { l = { id: uid(), ex: o.ex || B, w, r, rir, sid, date: todayStr(), t: Date.now() + k }; DB.lifts.push(l); }); const x = rqRest(l.ex, l, plan); return [x.sec, x.mode]; }, [o, plan, B]);
eq(await R({ now: [[80, 5, 1]] }, 120), [180, 'auto'], 'pesada sin historial'); eq(await R({ now: [[40, 15, 2]] }, 120), [90, 'auto'], 'ligera');
eq(await R({ old: [[8, 8], [8, 8]], now: [[85, 6, 2]] }, 120), [180, 'auto'], 'pesada por peso'); eq(await R({ old: [[8, 8], [8, 8]], now: [[50, 8, 4]] }, 120), [90, 'auto'], 'ligera por peso');
eq(await R({ old: [[8, 8], [8, 8]], now: [[80, 8, 0]] }, 120), [150, 'auto'], 'fallo'); eq(await R({ now: [[80, 10, 2], [80, 6, 2]] }, 120), [150, 'auto'], 'cayeron reps');
eq(await R({ old: [[12, 8], [12, 8], [12, 8]], now: [[80, 10, 2]] }, 120), [150, 'auto'], 'siempre caen'); eq(await R({ now: [[20, 20, 0]] }, 45), [45, 'plan'], 'descanso corto a propósito');
eq(await R({ ex: C, now: [[12, 12, 2]] }, 90), [75, 'auto'], 'aislamiento'); eq(await R({ now: [[40, 20, 3]] }, 240), [210, 'auto'], 'no baja más de 30 s');
/* 4. Ciclo: el descanso pasa solo y el pendiente se recorre */
const cyc = await ev(() => { reset(); DB.profile.routine = 'pro'; const D = getRoutine('pro').days, id = D.map(d => d.id + (d.rest ? '*' : '')), r0 = D.findIndex(d => d.rest), out = []; const go = (h, k, o) => did(h, [], { dayId: D[k].id, ...o }), nx = a => D.indexOf(nextDay('pro', a));
  go(1, r0 - 1); out.push(nx() === r0, nx(1) === r0); reset(); go(25, r0 - 1); out.push(nx() === r0, nx(1) === (r0 + 1) % D.length); reset(); go(75, r0 - 1); out.push(nx() === (r0 + 1) % D.length);
  reset(); go(1, 1, { due: D[0].id }); out.push(nx() === 0); go(.5, 0); out.push(D.indexOf(nextDay('pro')) === 2); return out; });
eq(cyc, [true, true, true, true, true, true, true], 'ciclo');
/* 5. Sugerencia con rutina propia: ayer brazo, hoy el plan dice brazo */
const setW = plan => ev(p => { reset(); DB.workouts = [{ id: 'wB', name: 'Brazo', ex: [['Curl martillo', 4, '10–12', 90], ['Extensión de tríceps en polea', 4, '10–12', 90]].filter(e => EX[e[0]]) }, { id: 'wE', name: 'Espalda', ex: [['Remo con barra', 5, '8–10', 120]] }, { id: 'wP', name: 'Pierna', ex: [['Sentadilla con barra', 5, '6–8', 150]] }]; DB.profile.routine = 'custom'; const t = weekdayIdx(todayStr()); DB.plan = [null, null, null, null, null, null, null]; Object.entries(p).forEach(([k, w]) => { DB.plan[(t + Number(k)) % 7] = w; }); saveData(); }, plan);
await setW({ 0: 'wB', 1: 'wE', 3: 'wP' }); await ev(c => { did(24, [[c, 8]]); did(100, [['Sentadilla con barra', 5]]); did(150, [['Remo con barra', 5]]); }, C);
eq(await ev(() => { const n = rqNext(0); return [n.kind, n.due.name, n.pick.name]; }), ['swap', 'Brazo', 'Espalda'], 'cambia brazo');
await ev(() => showTab('train')); await clean(); await wait(300);
console.log(await ev(() => { const n = rqNext(0); return [n.kind, planState().disc, !!activeSession(), dlwCard().slice(0, 200), dlwSignals().length, DB.profile.routine]; }));
const txt = await ev(() => { const e = document.querySelector('.rq-soft'); return e && e.innerText; }); console.log('renglón:', txt); if (!/Hoy te conviene: Espalda/.test(txt || '')) fail('sin renglón en Entrenar');
if (await ev(() => document.querySelectorAll('#view-train .fr-soft').length) !== 1) fail('más de un aviso'); await over('entrenar');
await ev(() => document.querySelector('.rq-soft').scrollIntoView({ block: 'center' })); await shot('entrenar');
await page.click('[data-rqn]'); await wait(300); console.log(await ev(() => document.querySelector('#modal').innerText.replace(/\n+/g, ' | '))); await over('sugerencia'); await shot('sugerencia');
await page.click('#rq-go'); await wait(400); eq(await ev(() => [activeSession().dayName, DB.plan.filter(Boolean).length]), ['Espalda', 3], 'empieza el sugerido sin tocar la semana');
/* 6. En el entreno: descanso automático y hoja */
await ev(() => { DB.profile.restAlerts = false; const v = document.querySelector('[data-rqrest]'); if (!v) throw new Error('sin botón de descanso'); });
await ev(() => { const s = activeSession(), e = sessionExercises(s)[0]; DB.lifts.push({ id: uid(), ex: e[0], w: 80, r: 5, rir: 0, sid: s.id, date: todayStr(), t: Date.now() }); startRest(e[3], 'Descanso · ' + e[0], null); renderSession(s); });
eq(await ev(() => REST.total), 210, 'cronómetro'); console.log('tarjeta:', await ev(() => document.querySelector('[data-rqrest]').innerText)); await wait(200); await over('entreno'); await ev(() => window.scrollTo(0, 0)); await shot('entreno');
eq(await ev(() => { saveRest(); restoreRest(); return REST.total; }), 210, 'retomar no recalcula');
await ev(() => { REST.end = Date.now() + 60000; saveRest(); restoreRest(); }); if (await ev(() => (REST.end - Date.now()) / 1000) > 61) fail('retomar alargó el descanso');
await page.click('[data-rqrest]'); await wait(250); await over('hoja descanso'); await shot('descanso'); await page.click('[data-rqf="120"]'); eq(await ev(() => rqRestFor(activeSession(), sessionExercises(activeSession())[0]).sec), 120, 'fijo');
await page.click('[data-rqr="plan"]'); eq(await ev(() => rqRestFor(activeSession(), sessionExercises(activeSession())[0]).mode), 'plan', 'rutina'); await page.click('[data-rqr="auto"]'); await page.click('#rq-x');
await page.click('#tb-label'); await wait(200); if (!(await page.$('[data-rqr]'))) fail('la etiqueta no abre la hoja'); await ev(() => { closeModal(true); stopRest(); });
/* 7. Al terminar */
await ev(() => { const s = activeSession(), e = sessionExercises(s)[0]; for (let k = 0; k < 4; k++) DB.lifts.push({ id: uid(), ex: e[0], w: 80, r: 8, rir: 1, sid: s.id, date: todayStr(), t: Date.now() + k }); s.end = Date.now(); DB.active = null; saveData(); openSessionSummary(s); }); await wait(500);
console.log('resumen:', await ev(() => { const e = document.querySelector('.rq-sum'); return e && e.innerText.replace(/\n+/g, ' | '); })); if (!(await page.$('.rq-sum'))) fail('sin sugerencia en el resumen');
await over('resumen'); await ev(() => document.querySelector('.rq-sum').scrollIntoView({ block: 'center' })); await shot('resumen'); await page.click('#rq-sum'); await wait(200); await page.click('#rq-x'); await wait(200); await page.click('#sum-ok'); await wait(300);
eq(await ev(() => [rqNext(1).kind, rqNext(1).due.name]), ['swap', 'Espalda'], 'mañana'); await ev(() => showTab('train')); await wait(300); if (!/Mañana te conviene/.test(await ev(() => (document.querySelector('.rq-soft') || {}).innerText || ''))) fail('sin renglón de mañana');
await page.click('[data-rqz]'); await wait(200); eq(await ev(() => !!document.querySelector('.rq-soft')), false, 'ocultar'); await page.click('#snack-act'); await wait(200); eq(await ev(() => !!document.querySelector('.rq-soft')), true, 'deshacer');
/* 8. Músculos en Progreso */
await ev(() => { progSec = 'gym'; progSub.gym = 'musc'; progMode = 'musc'; progLast = 'musc'; showTab('progress'); }); await wait(300); eq(await ev(() => document.querySelectorAll('#view-progress [data-rqm]').length), 10, 'lista de músculos'); await over('músculos'); await ev(() => document.querySelector('#view-progress [data-rqm]').scrollIntoView({ block: 'start' })); await ev(() => scrollBy(0, -130)); await shot('musculos');
await page.click('#view-progress [data-rqm="biceps"]'); await wait(250); await over('bíceps'); await shot('biceps'); await page.click('#rq-x');
/* 9. Plan que va bien: sin renglón. Sin alternativa: descansar. Datos viejos: rápido */
await setW({ 0: 'wP', 1: 'wB' }); await ev(c => did(24, [[c, 8]]), C); eq(await ev(() => { showTab('train'); return [rqNext(0).kind, !!document.querySelector('.rq-soft')]; }), ['plan', false], 'plan bien, sin aviso');
await setW({ 0: 'wB' }); await ev(c => did(20, [[c, 8]]), C); eq(await ev(() => rqNext(0).kind), 'off', 'mejor descansa'); await ev(() => { showTab('home'); }); await wait(300); console.log('hoy:', await ev(() => (document.querySelector('#view-home .rq-soft') || {}).innerText)); 
await ev(() => { reset(); openRqMus(); }); await ev(() => closeModal(true));
console.log('ms', await ev(() => { reset(); const E = Object.keys(EX).slice(0, 40); for (let d = 0; d < 365; d++) did(d * 48 + 5, Array.from({ length: 8 }, (_, k) => [E[(d * 3 + k) % 40], 3])); const T = f => { const a = performance.now(); f(); return Math.round(performance.now() - a); }; return { lifts: DB.lifts.length, entrenar: T(() => showTab('train')), hoy: T(() => showTab('home')), lista: T(() => openRqMus()), musculo: T(() => openRqMuscle('pecho')), sesion: T(() => { closeModal(true); startSession('pro', getRoutine('pro').days.find(d => !d.rest).id); showTab('train'); }) }; }));
console.log('ERRORS', JSON.stringify(errs)); await b.close();
