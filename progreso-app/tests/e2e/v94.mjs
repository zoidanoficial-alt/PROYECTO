import { chromium } from 'playwright';
// 57.1 · Grasa corporal automática (bienvenida y Medidas) y "¿A quién le ganas?"
const W = Number(process.argv[2]) || 393;
const b = await chromium.launch(); const page = await (await b.newContext({ viewport: { width: W, height: 852 } })).newPage();
const errs = []; page.on('pageerror', e => errs.push(e.message)); page.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
const ev = (f, a) => page.evaluate(f, a), wait = t => page.waitForTimeout(t), ok = (c, n) => { if (!c) errs.push(n); }, shot = n => page.screenshot({ path: `out/v94-${n}-${W}.png` });
process.on('uncaughtException', e => { console.log('ERRORS', String(e.stack).slice(0, 900), JSON.stringify(errs)); process.exit(1); }); page.setDefaultTimeout(4000);
const txt = s => page.$eval(s, e => e.textContent.replace(/\s+/g, ' '));
const fits = async n => { const r = await ev(() => { const M = document.querySelector('#modal-bg.open') ? '#modal *' : '#prog-body *'; return [...document.querySelectorAll(M)].filter(e => { const r = e.getBoundingClientRect(); return r.width && !e.closest('svg,.chips,[data-hscroll]') && (r.left < -1 || r.right > innerWidth + 1); }).map(e => e.className || e.tagName).slice(0, 4); }); if (r.length) errs.push(n + ': ' + r); };
await page.addInitScript(() => { window.MP_DEFAULT_PLAN = 'gym'; }); await page.goto('http://127.0.0.1:8765/index.html');
/* 1. Bienvenida: con el peso sale un número, con la cintura se afina */
await page.fill('#ob-name', 'Dan'); await page.fill('#ob-w', '88'); await page.fill('#ob-h', '180'); await page.fill('#ob-a', '30');
const o1 = await txt('#ob-gc'); ok(/≈ 23 %/.test(o1) && /solo con tu peso/.test(o1), 'bienvenida peso: ' + o1); await page.fill('#ob-c', '89'); ok(/≈ 24 %/.test(await txt('#ob-gc')), 'bienvenida cintura ' + await txt('#ob-gc'));
await page.click('[data-obsex="f"]'); ok(/≈ 36 %/.test(await txt('#ob-gc')), 'fórmula de mujer'); await page.click('[data-obsex="m"]'); await fits('bienvenida'); await wait(2200); await shot('bienvenida');
await ev(() => { mdCelebrate = () => {}; hypeShow = () => {}; }); for (let k = 0; k < 6; k++) await page.click('#ob-next'); await page.click('[data-ch="level|avanzado"]'); await page.click('#ob-next'); await wait(900);
for (let i = 0; i < 4; i++) { const g = await page.$('#gd-next'); if (g && await g.isVisible()) await g.click(); }
ok(await ev(() => DB.measures.length === 1 && DB.measures[0].waist === 89 && DB.profile.sex === 'm'), 'no guarda la cintura de la bienvenida');
await ev(() => { try { closeModal(true); } catch (e) {} mdCelebrate = () => {}; hypeShow = () => {}; document.querySelectorAll('#md-pop,.hype').forEach(e => e.remove()); });
const med = async () => { await ev(() => { closeModal(true); showTab('progress'); progSec = 'cuerpo'; progSub.cuerpo = progMode = progLast = 'measures'; renderProgress(); }); await wait(250); };
/* 2. Medidas: tarjeta y, sin brazo, invita a medirlo */
await med(); ok(/≈ 24 %/.test(await txt('.gc')) && /entre 19 y 29 %/.test(await txt('.gc')), 'tarjeta ' + await txt('.gc')); ok(await page.$('[data-rvmeas]'), 'no invita a medir el brazo'); await fits('medidas'); 
/* 3. Al guardar la cintura sale el resultado, y a quién le ganas */
await page.click('#meas-add'); await page.fill('#m-waist', '88'); await page.fill('#m-chest', '104'); await page.fill('#m-arm', '37'); await page.fill('#m-hip', '101'); await page.click('#m-save'); await wait(300);
ok(/Tus medidas/.test(await txt('#modal')) && /≈ 23 %/.test(await txt('#modal .gc')), 'resultado al guardar'); const say = await txt('#modal .rv-say'); ok(/37 cm.*Ya alcanzaste a Tom Holland.*a la par de Brad Pitt: 2 cm más/.test(say), say); await fits('resultado'); await shot('resultado');
await page.evaluate(() => { document.querySelector('#modal .rv-open').scrollIntoView({ block: 'center' }); }); await shot('resultado2');
await page.click('#modal [data-rvopen]'); await wait(200); ok(/Brad Pitt/.test(await txt('.rv-who')), 'no abre el que sigue'); const t0 = await txt('.rv-t'); ok(/Brazo3736–39A la par/.test(t0) && /Pecho104109Te faltan 5 cm/.test(t0) && /Cadera101Sin dato/.test(t0) && !/Cintura8884.{0,3}(Te|Lo)/.test(t0), 'tabla ' + t0); await fits('rival'); await shot('rival');
await page.click('[data-rv="hemsworth"]'); const a1 = await txt('.rv-t'); await page.click('[data-rvm="1"]'); const a2 = await txt('.rv-t'); ok(a1 !== a2 && /36–43/.test(a2), 'con tu estatura ' + a2); await fits('estatura'); await shot('estatura');
await page.click('[data-rv="cbum"]'); ok(/esteroides/.test(await txt('#modal .rv')) && await page.$('#rv-pot'), 'CBum sin aviso'); await fits('cbum'); await page.click('.rv details summary'); await shot('cbum'); await page.click('#rv-pot'); await wait(200); ok(/potencial natural/i.test(await txt('#modal')), 'techo natural'); await ev(() => rvDraw(openBodyResult)); await page.click('#rv-x'); ok(await page.$('#gc-x'), 'volver'); await page.click('#gc-x');
/* 4. Reglas puras y casos límite */
const R = await ev(() => ({ s: [30, 36, 38, 39, 44, 46, 48, 53, 60].map(rvSay), l: [20, 34, 37, 60].map(v => rvLadder(v).match(/width:([\d.-]+)/)[1]).map(Number), order: RV.every((r, i) => !i || rvCm(r, 'arm')[1] >= rvCm(RV[i - 1], 'arm')[1]) }));
ok(R.order && /Sigue Tom Holland: te faltan 3 cm/.test(R.s[0]) && /a la par de Brad Pitt/.test(R.s[1]) && /techo natural/.test(R.s[5]) && /techo natural/.test(R.s[6]) && /Arnold/.test(R.s[8]), 'frases ' + JSON.stringify(R.s)); ok(!R.s.some(x => /undefined|NaN/.test(x)) && R.l[0] < R.l[1] && R.l[1] < R.l[2] && R.l[2] < R.l[3] && R.l[3] <= 100 && R.l[0] >= 0, 'escalera ' + R.l);
await ev(() => { DB.measures = [{ id: 'a', date: todayStr(), arm: 41, waist: null, chest: null, hip: null }]; }); await med(); await ev(() => openRivals()); ok(/Hemsworth/.test(await txt('.rv-who')), 'solo brazo'); await ev(() => { closeModal(); DB.profile.height = null; openRivals('cbum'); }); ok(!await page.$('[data-rvm]'), 'sin estatura'); await ev(() => { DB.profile.height = 180; });
/* 5. Solo brazo guardado: lo dice el aviso; editar una medida vieja no abre el resultado */
await med(); await page.click('#meas-add'); await page.fill('#m-arm', '38'); await page.click('#m-save'); await wait(200); ok(!await page.$('#gc-x') && /Tu brazo: 38 cm/.test(await txt('body')), 'aviso de brazo');
await ev(() => { DB.measures = [{ id: 'a', date: todayStr(), arm: 37, chest: 104, waist: 89, hip: null }]; openRivals('pitt'); }); ok(/Cintura89/.test(await txt('.rv-t')), 'medida vieja sin punto'); await ev(() => closeModal());
/* 6. Menor: ni porcentaje ni rivales. Mujer: contra ella misma */
await ev(() => { DB.measures = [{ id: 'a', date: addDays(todayStr(), -30), arm: 27, waist: 80, chest: 90, hip: 101 }, { id: 'b', date: todayStr(), arm: 28, waist: 77.5, chest: 90, hip: 100 }]; DB.profile.age = 16; }); await med(); ok(!await page.$('.rv') && !/≈ \d+ %/.test(await txt('.gc')), 'menor'); await shot('menor');
await ev(() => { DB.profile.age = 30; DB.profile.sex = 'f'; DB.profile.height = 163; day(todayStr()).weight = 62; }); await med(); const f = await txt('.card.rv'); ok(/Tú contra ti/.test(f) && /Brazo\+1 cm/.test(f) && /Cintura−2.5 cm/.test(f) && /Pechoigual/.test(f) && !/Holland/.test(f), 'mujer ' + f); await fits('mujer'); await shot('mujer');
await ev(() => { DB.profile.sex = 'm'; document.documentElement.dataset.theme = 'light'; }); await med(); await ev(() => openRivals()); await wait(200); await shot('claro');
console.log('ERRORS', JSON.stringify(errs)); await b.close();
