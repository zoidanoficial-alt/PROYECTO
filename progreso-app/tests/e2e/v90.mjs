import { chromium } from 'playwright';
// 54.0 · ¿Grasa o hinchazón?: preguntas, cintura/estatura, fibra, molestias con comidas, prueba de un cambio y respiración
const W = Number(process.argv[2]) || 393;
const b = await chromium.launch(); const page = await (await b.newContext({ viewport: { width: W, height: 852 } })).newPage();
const errs = []; page.on('pageerror', e => errs.push(e.message)); page.on('console', m => { if (m.type() === 'error' && !/navigator.vibrate/.test(m.text())) errs.push(m.text()); });
const fail = m => errs.push(m), ev = (f, a) => page.evaluate(f, a), wait = t => page.waitForTimeout(t), eq = (a, x, n) => { if (JSON.stringify(a) !== JSON.stringify(x)) fail(n + ': ' + JSON.stringify(a)); };
const clean = () => ev(() => document.querySelectorAll('#md-pop,.md-pop,.zelda,.zl-scene').forEach(e => e.remove()));
const shot = async n => { await page.evaluate(() => Promise.all(document.getAnimations().filter(a => a.effect.getTiming().iterations !== Infinity).map(a => Promise.race([a.finished, new Promise(r => requestAnimationFrame(() => requestAnimationFrame(() => { try { a.finish(); } catch (e) {} r(); })))]).catch(() => 0)))).catch(() => 0); await ev(() => { ['#toast', '#snack'].forEach(s => { const t = document.querySelector(s); if (t) t.style.visibility = 'hidden'; }); }); await page.screenshot({ path: `out/v90-${n}-${W}.png` }); await ev(() => { const t = document.querySelector('#snack'); if (t) t.style.visibility = ''; }); };
const over = async n => { const o = await ev(() => { const w = innerWidth; const bad = [...document.querySelectorAll('.pz, .pz *, .pz-soft *')].filter(e => { const r = e.getBoundingClientRect(); return r.width && (r.right > w + 1 || r.left < -1) && !e.closest('svg'); }); return [document.documentElement.scrollWidth > w, bad.slice(0, 3).map(e => e.className + ':' + (e.textContent || '').slice(0, 30))]; }); if (o[0] || o[1].length) fail('se sale ' + n + JSON.stringify(o)); };
const txt = s => ev(s => { const e = document.querySelector(s); return e ? e.innerText.replace(/\n+/g, ' | ') : ''; }, s);
process.on('uncaughtException', e => { console.log('CRASH', String(e.message).slice(0, 1800), JSON.stringify(errs)); process.exit(1); });
page.setDefaultTimeout(4000);
await page.addInitScript(() => { window.MP_DEFAULT_PLAN = 'gym'; });
await page.goto('http://127.0.0.1:8765/index.html');
await page.addStyleTag({ content: '#md-pop,.md-pop,.zelda,.zl-scene{display:none!important}' }); await page.fill('#ob-name', 'Dan'); for (let k = 0; k < 6; k++) await page.click('#ob-next');
await page.click('[data-ch="level|avanzado"]'); await page.click('#ob-next'); await wait(900);
for (let i = 0; i < 4; i++) { const g = await page.$('#gd-next'); if (g && await g.isVisible()) await g.click(); }
await ev(() => { try { closeModal(true); } catch (e) {} }); await clean();
await ev(() => { window.reset = o => { DB.lifts = []; DB.sessions = []; DB.days = {}; DB.runs = []; DB.activities = []; DB.measures = []; DB.active = null; DB.achievements = []; ['pz', 'fr', 'waistSite', 'rqSnz', 'dlw', 'tp'].forEach(k => delete DB.profile[k]);
    Object.assign(DB.profile, { height: 174, age: 30, sex: 'm', phase: 'definicion', kcal: 2100, protein: 170, autoMacros: false, startWeight: 85 }, o); nState().phases = []; nState().on = false; stallReset(); saveData(); };
  /* peso por día: kg0 hoy, pct por semana */
  window.weigh = (kg, pct, n = 21) => { for (let i = 0; i < n; i++) day(addDays(todayStr(), -i)).weight = Math.round(kg * (1 + pct / 100 * i / 7) * 100) / 100; };
  window.waist = (ago, cm, site) => DB.measures.push({ id: uid(), date: addDays(todayStr(), -ago), waist: cm, ...(site ? { site } : {}) });
  window.eat = (ago, L) => { const e = day(addDays(todayStr(), -ago)); e.meals = (e.meals || []).concat(L.map(([id, g], i) => { const f = NF_BY[id], m = nfMacros(f, g); return { name: nfName(f), fid: id, g, p: m.p, c: m.c, f: m.f, kcal: m.kcal, s: 0, slot: 'com', t: Date.now() - ago * 864e5 + i }; })); };
  window.lift = n => { for (let i = 0; i < 28; i++) if (i % 7 < n) DB.lifts.push({ id: uid(), ex: 'Sentadilla con barra', w: 80, r: 8, rir: 2, date: addDays(todayStr(), -i) }); };
  window.gut = (ago, s = ['hinchazon']) => { const e = day(addDays(todayStr(), -ago)); e.gut = (e.gut || []).concat({ t: Date.now() - ago * 864e5, sym: s, sus: [], sev: 2 }); }; });
/* 1. Clasificación */
const S = (a, r = null, sex = 'm') => ev(([a, r, sex]) => { DB.profile.sex = sex; return pzScore(a, r); }, [a, r, sex]);
eq(await S({ day: 0, feel: 0, gas: 0, bath: 0, since: 1 }), 'gut', 'hinchazón clara'); eq(await S({ day: 2, feel: 1, gas: 2, bath: 1, since: 0 }, 0.56), 'fat', 'grasa clara');
eq(await S({ day: 0, feel: 1, gas: 0, bath: 1, since: 0 }, 0.55), 'both', 'las dos'); eq(await S({ day: 1, feel: 2, gas: 2, bath: 1, since: 1 }, 0.44), 'gut', 'variable con cintura chica');
eq(await S({ day: 2, feel: 2, gas: 2, bath: 1, since: 1 }, 0.44), 'none', 'no es claro'); eq(await S({ day: 1, feel: 2, gas: 2, bath: 1, since: 1, cyc: 0 }, null, 'f'), 'gut', 'ciclo suma');
/* 2. Cintura entre estatura y punto de medida */
const R = await ev(() => { reset(); const a = pzRatio(); waist(30, 92); waist(1, 89); const r = pzRatio(), n = nWaist(); waist(0, 85, 'mid'); const x = pzWaists().length, n2 = nWaist(); return [a, Math.round(r.r * 1000), r.goal, r.site, n.delta, x, n2.delta, pzRatio().site, pzZone(.49)[0], pzZone(.5)[0], pzZone(.6)[0], pzZone(.39)[0]]; });
eq(R, [null, 511, 87, 'navel', -3, 1, 0, 'mid', 'ok', 'mid', 'high', 'low'], 'cintura');
/* 3. Fibra */
const F = await ev(() => { reset(); eat(0, [['frijol_n', 100], ['manzana', 200], ['tortilla', 50]]); const a = pzFibDay(todayStr()); eat(0, [['pl_burrito', 300]]); const c = pzFibDay(todayStr()); return [Math.round(a.g * 10) / 10, a.share, c.nk, c.n, c.share < 1, pzFibGoal(), ['tortilla', 'avena', 'brocoli', 'pollo'].map(i => NF_X[i][0])]; });
eq(F, [16.7, 1, 3, 4, true, 29, [6.3, 10.1, 3.3, 0]], 'fibra');
eq(await ev(() => NF.filter(f => !NF_X[f[0]] && !['rest', 'emp', 'pla'].includes(f[6])).map(f => f[0])), ['matcha'], 'básicos sin fibra');
if (await ev(() => Object.keys(NF_FIB).some(i => !NF_BY[i]))) fail('fibra de un alimento que no existe: ' + await ev(() => Object.keys(NF_FIB).filter(i => !NF_BY[i]).join()));
eq(await ev(() => { const r = bcRow('123', { n: 'x', k: 100, p: 1, c: 1, f: 1, fb: 7, src: 'yo' }); NF_BY.zz = r; const v = pzFibOf({ fid: 'zz', g: 50 }); delete NF_BY.zz; return v; }), 3.5, 'fibra del código de barras');
/* 4. Coincidencia molestia–comida */
const M = await ev(() => { reset(); for (let i = 0; i < 20; i++) { eat(i, [['pollo', 150], ['arroz', 200]]); if (i % 2) { eat(i, [['leche', 250]]); if (i % 4 === 1 || i < 8) gut(i); } } const m = pzMatch(); return [m.top && m.top.k, m.days, m.sick]; }); eq(M.slice(0, 2), ['lac', 20], 'lácteos ' + M);
eq(await ev(() => { reset(); for (let i = 0; i < 20; i++) { eat(i, [['pollo', 150], ['arroz', 200]]); if (i % 2) eat(i, [['leche', 250]]); if (i % 3 === 0) gut(i); } return pzMatch().top; }), null, 'sin coincidencia');
eq(await ev(() => [pzFisher(5, 0, 0, 5).toFixed(4), pzFisher(3, 1, 1, 3).toFixed(4)]), ['0.0040', '0.2429'], 'Fisher');
eq(await ev(() => { reset(); const c = s => { DB.days[todayStr()] = { meals: s.map(n => ({ name: n, p: 1, c: 1, f: 1 })) }; return [...pzCats(todayStr())].sort().join(); }; return [c(['Leche de almendra sin azúcar', 'Agua natural']), c(['Pizza de queso', 'Coca-Cola']), c(['Tacos dorados', 'Frijoles negros']), c(['Crema de cacahuate']), c(['Pechuga de pollo asada'])]; }), ['', 'gas,lac,tri', 'fri,leg', '', ''], 'grupos');
/* 5. Diagnóstico de grasa */
const D = f => ev(`(() => { ${f}; saveData(); const d = pzFatDiag(); return [d.top && d.top.fix.act, d.checks.map(c => c.k + ':' + c.st).join(' '), d.lose]; })()`);
let d = await D(`reset(); waist(2, 95); weigh(85, 0); lift(3)`); console.log('sin registro', d); eq(d[0], 'log', 'definición sin bajar y sin registrar');
d = await D(`reset(); waist(2, 95); weigh(85, 0); lift(3); for (let i = 1; i < 15; i++) eat(i, [['pollo', 300], ['arroz', 500], ['aguacate', 200]])`); console.log('registra', d); eq(d[0], 'kcal', 'definición sin bajar');
eq(await ev(() => { DB.profile.kcal = 1700; const f = pzFatDiag().checks[0].fix; return f; }), null, 'nunca bajo el piso');
d = await D(`reset(); waist(2, 95); weigh(85, 1.6); lift(3)`); console.log('rápido', d); eq([d[0], await ev(() => pzFatDiag().top.fix.n)], ['kcal', 150], 'baja muy rápido');
if (await ev(() => pzFatDiag().checks.find(c => c.k === 'aer').fix)) fail('no debe pedir más cardio si baja muy rápido');
d = await D(`reset(); waist(2, 95); weigh(85, 0.7); lift(3)`); console.log('ritmo', d); eq(d[0], 'aer', 'buen ritmo: falta cardio');
d = await D(`reset({ phase: 'mantener' }); waist(2, 95); weigh(85, 0); lift(3)`); console.log('mantener', d);
d = await D(`reset(); waist(2, 72); weigh(58, 0); lift(3)`); console.log('delgado', d); eq(d[2], false, 'delgado no baja'); if (d[0] === 'kcal' || d[0] === 'phase') fail('dieta a alguien delgado');
d = await D(`reset({ age: 16 }); waist(2, 95); weigh(85, 0); lift(3)`); eq([d[2], ['kcal', 'phase', 'log'].includes(d[0])], [false, false], 'menor de edad');
/* 6. Flujo: señal de alarma */
await ev(() => { reset({ sex: 'f' }); openPanza(); }); eq(await ev(() => document.querySelectorAll('[data-pza]').length), 9, 'señales para mujeres'); await over('alarma'); await shot('alarma');
await page.click('[data-pza="2"]'); eq(await txt('#pz-go'), 'Continuar', 'botón cambia'); await page.click('#pz-go'); let t = await txt('#modal'); if (!/médico hoy/.test(t) || /Probar/.test(t)) fail('alarma: ' + t); await over('doctor'); await shot('doctor');
await page.click('#pz-x'); await page.click('[data-pza="8"]'); await page.click('#pz-go'); if (!/embarazo/.test(await txt('#modal'))) fail('embarazo'); await page.click('#pz-ok');
eq(await ev(() => { openPanza(); return !!document.querySelector('[data-pza]'); }), true, 'tras alarma vuelve a preguntar'); await ev(() => closeModal(true));
await ev(() => { reset(); openPanza(); }); eq(await ev(() => document.querySelectorAll('[data-pza]').length), 7, 'señales para hombres');
/* 7. Flujo: hinchazón */
await page.click('#pz-go'); for (const k of [0, 0]) await page.click(`[data-pzo="${k}"]`); await shot('pregunta'); await page.click('#pz-b'); await page.click('[data-pzo="0"]'); for (const k of [0, 0, 1]) await page.click(`[data-pzo="${k}"]`);
t = await txt('#modal'); console.log(t.slice(0, 900)); if (!/Parece más hinchazón/.test(t) || !/Camina 30 minutos/.test(t)) fail('resultado hinchazón'); await over('hinchazón'); await shot('hinchazon');
await page.click('#pz-try'); await wait(200); eq(await ev(() => [pzCur().kind, pzCur().act, daysBetween(pzCur().start, pzCur().end)]), ['gut', 'bath', 14], 'prueba en marcha');
await page.click('#snack-act'); eq(await ev(() => pzCur()), null, 'deshacer'); await ev(() => pzStart(pzGutSteps().top, 'gut'));
await ev(() => { const c = pzCur(); c.start = addDays(todayStr(), -14); c.end = todayStr(); saveData(); showTab('home'); }); await clean(); await wait(200); if (!/Cómo va tu hinchazón/.test(await txt('.pz-soft'))) fail('sin renglón en Hoy'); await over('hoy');
await ev(() => document.querySelector('.pz-soft').scrollIntoView({ block: 'center' })); await shot('hoy'); await page.click('#pz-hz'); eq(await ev(() => !!document.querySelector('.pz-soft')), false, 'ocultar'); await page.click('#snack-act'); await page.click('#pz-h'); await wait(300);
eq(await ev(() => [currentTab, progMode]), ['progress', 'panza'], 'va a Panza'); await page.click('[data-pzr="no"]'); await wait(200); if (!/Sigue igual/.test(await txt('#prog-body'))) fail('sin resultado: ' + await txt('#prog-body'));
eq(await ev(() => pzGutSteps().top.act), 'eat', 'pasa al siguiente paso');
eq(await ev(() => { ['eat', 'br'].forEach(a => { pzSt().hist.push({ kind: 'gut', act: a, k: null, end: todayStr(), res: 'no' }); }); return pzGutSteps().top; }), null, 'se acaban los pasos'); await ev(() => openPanza()); if (!/un médico o nutriólogo/.test(await txt('#modal'))) fail('fin de pasos'); await ev(() => closeModal(true));
/* 8. Flujo: grasa, una prueba de 4 semanas que se cierra con la cintura */
await ev(() => { reset(); waist(2, 95); weigh(85, 0.7); lift(3); saveData(); openPanza(); }); await page.click('#pz-go'); for (const k of [2, 1, 2, 1, 0]) await page.click(`[data-pzo="${k}"]`);
t = await txt('#modal'); console.log(t.slice(0, 1100)); if (!/Parece más grasa/.test(t) || !/Camina 30 minutos, 3 días/.test(t)) fail('resultado grasa'); await over('grasa'); await shot('grasa'); await ev(() => document.querySelector('.fr-l').scrollIntoView()); await shot('grasa2');
await page.click('#pz-try'); await wait(200); eq(await ev(() => [pzCur().act, pzCur().w0, daysBetween(pzCur().start, pzCur().end)]), ['aer', 95, 28], 'prueba de cardio');
const end = (cm, walk) => ev(([cm, walk]) => { const c = pzCur(); if (c.end !== todayStr()) DB.measures.forEach(m => { m.date = addDays(m.date, -28); }); c.start = addDays(todayStr(), -28); c.end = todayStr(); if (walk) for (let i = 1; i < 28; i += 2) DB.activities.push({ id: uid(), date: addDays(todayStr(), -i), type: 'caminar', min: 30 }); if (cm) waist(0, cm); saveData(); pzTick(); const h = pzSt().news; return h ? [h.res, h.d] : null; }, [cm, walk]);
eq(await end(0, 0), null, 'espera la medida'); if (!/Mide tu cintura/.test(await ev(() => pzCurBox()))) fail('no pide medir'); eq(await end(93.5, 1), ['ok', -1.5], 'bajó');
await ev(() => { reset(); waist(2, 95); weigh(85, 0.7); lift(3); pzSt().last = { date: todayStr(), kind: 'fat', a: {} }; pzStart(pzFatDiag().top.fix, 'fat'); }); eq(await end(94.6, 0), ['skip', -0.4], 'no lo hizo');
await ev(() => { reset(); waist(2, 95); weigh(85, 0.7); lift(3); pzSt().last = { date: todayStr(), kind: 'fat', a: {} }; pzStart(pzFatDiag().top.fix, 'fat'); }); eq(await end(95, 1), ['no', 0], 'lo hizo y no cambió');
/* kcal: aplicar, dejar de probar y deshacer */
eq(await ev(() => { reset(); waist(2, 95); weigh(85, 1.6); lift(3); const k0 = targets().kcal; pzSt().last = { date: todayStr(), kind: 'fat', a: {} }; pzStart(pzFatDiag().top.fix, 'fat'); const k1 = targets().kcal; pzEnd('stop'); return [k1 - k0, targets().kcal - k0]; }), [150, 0], 'calorías');
/* 9. Medidas y Panza en Progreso */
await ev(() => { reset(); waist(60, 97); waist(30, 95); for (let i = 0; i < 7; i++) eat(i, i === 3 ? [['pl_burrito', 400]] : [['frijol_n', 150], ['manzana', 200], ['tortilla', 90], ['pollo', 200]]); gut(1); gut(3, ['gases']); saveData(); closeModal(true); pzGoView(); }); await wait(300); await over('panza'); console.log((await txt('#prog-body')).slice(0, 900)); await shot('panza'); await ev(() => document.querySelector('#pz-gut').scrollIntoView({ block: 'center' })); await shot('panza2');
await page.click('.pz details summary'); await page.click('[data-pzdel]'); await wait(200); eq(await ev(() => pzLogs(30).length), 1, 'borrar molestia'); await page.click('#snack-act'); eq(await ev(() => pzLogs(30).length), 2, 'deshacer borrar');
await ev(() => { progSub.cuerpo = 'measures'; progMode = 'measures'; progLast = 'measures'; renderProgress(); }); await over('medidas'); await shot('medidas'); if (!/0\.55/.test(await txt('#prog-body')) || !/hace 30 días/.test(await txt('#prog-body'))) fail('medidas: ' + (await txt('#prog-body')).slice(0, 300));
await page.click('#meas-add'); await page.click('[data-msite="mid"]'); if (!/comparación nueva/.test(await txt('#m-site'))) fail('aviso de punto'); await shot('form'); await page.fill('#m-waist', '9'); await page.click('#m-save'); eq(await ev(() => DB.measures.length), 2, 'rechaza 9 cm'); await page.fill('#m-waist', '90'); await page.click('#m-save'); await wait(200); await page.click('#gc-x');
eq(await ev(() => [DB.measures[2].site, DB.profile.waistSite, pzWaists().length]), ['mid', 'mid', 1], 'guarda el punto'); if (!/Cambiaste el punto/.test(await txt('#prog-body'))) fail('sin aviso en la gráfica');
await page.click('[data-pzhow]'); await wait(200); await over('cómo medir'); await shot('como'); await page.click('#ph-x');
/* 10. Botón +, guía de Comida y Aprende */
await ev(() => { reset(); eat(0, [['pollo', 200], ['frijol_n', 150]]); showTab('food'); openQuickSheet(); }); await page.click('[data-qs="gut"]'); if (!/pechuga de pollo/.test(await txt('#modal'))) fail('no compara con lo de hoy'); await page.click('[data-gs="gases"]'); await shot('molestia'); await page.click('[data-ga="1"]'); await page.click('#gf-save'); eq(await ev(() => DB.days[addDays(todayStr(), -1)].gut.length), 1, 'molestia de ayer');
await ev(() => { nutTab = 'apr'; renderFood(); }); await wait(200); eq(await ev(() => [!!document.querySelector('#fd-gut'), !!document.querySelector('[data-pzopen]')]), [true, true], 'guía Panza en paz'); if (!/Tu meta de fibra: 29 g/.test(await ev(() => document.querySelector('#view-food').textContent))) fail('meta de fibra en microbiota');
if (/pz-w|Panza/.test(await ev(() => { nutTab = 'hoy'; renderFood(); return document.querySelector('#view-food').innerText; }))) fail('no debe haber nada nuevo en Comida');
await ev(() => { document.querySelector('#snack').classList.remove('show'); openAprende(); }); await page.click('[data-apr="pz"]'); await page.click('#pz-x'); if (!/Todo lo que la app/.test(await txt('#modal'))) fail('no regresa a Aprende'); await page.click('[data-apr="pzbr"]'); await over('respira'); await page.click('[data-brm="3"]');
/* 11. Respiración con reloj simulado */
await page.clock.install(); await page.click('#br-go'); await page.clock.runFor(3400); if (!/Entra aire/.test(await txt('#br-w'))) fail('inhala: ' + await txt('#br-w')); await page.clock.runFor(4200); if (!/Suelta/.test(await txt('#br-w'))) fail('exhala'); await over('círculo'); await shot('respira');
await page.clock.runFor(70000); await ev(() => closeModal(true)); await page.clock.runFor(500); eq(await ev(() => [DB.days[todayStr()].breath, PZ_BR]), [1, null], 'guarda al cerrar'); await ev(() => openBreath()); await page.click('#br-go'); await page.clock.runFor(184000); if (!/Listo/.test(await txt('#modal'))) fail('termina'); eq(await ev(() => DB.days[todayStr()].breath), 4, 'suma minutos');
/* 12. Aviso de medirse, respaldo y mitos */
eq(await ev(() => { reset(); closeModal(true); waist(27, 90); const N = notifCfg(); N.on = true; const a = buildReminders().filter(r => r.type === 'waist').length; DB.measures = []; return [a, buildReminders().filter(r => r.type === 'waist').length]; }), [1, 0], 'aviso cada 4 semanas');
eq(await ev(() => B3_MYTHS.filter(x => /detox|faja|quemagrasas|probióticos/i.test(x[0])).length), 4, 'mitos'); eq(await ev(() => ['search', 'wind', 'stethoscope', 'trash-2', 'ruler', 'utensils', 'target', 'shield', 'timer', 'x'].filter(i => !/<path|<circle|<rect|<line/.test(ico(i, 16) || ''))), [], 'iconos');
eq(await ev(() => { reset(); for (let d = 0; d < 730; d++) { eat(d, [['pollo', 150], ['arroz', 200], ['leche', 200], ['manzana', 100]]); if (d % 5 === 0) gut(d); } waist(3, 95); weigh(85, 0.7, 700); lift(3); DB.days[todayStr()].x = 1; const t0 = performance.now(); pzMatch(); pzFatDiag(); pzFib(addDays(todayStr(), -14), todayStr()); const ms = performance.now() - t0; console.log('ms', ms); return ms < 250; }), true, 'velocidad con 2 años');
console.log('ERRORS', JSON.stringify(errs)); await b.close();
