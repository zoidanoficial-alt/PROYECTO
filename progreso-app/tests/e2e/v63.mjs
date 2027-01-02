import { chromium } from 'playwright';
// 46.8 · Orden: barra de 5, Hoy en bloques, Perfil en lista, + único, Logros en Progreso, HYROX en Entrenar
const b = await chromium.launch(); const page = await (await b.newContext({ viewport: { width: 393, height: 852 } })).newPage();
const errs = []; page.on('pageerror', e => errs.push(e.message)); page.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
const fail = m => { errs.push(m); };
await page.addInitScript(() => { window.MP_DEFAULT_PLAN = 'gym'; });
await page.goto('http://127.0.0.1:8765/index.html');
await page.fill('#ob-name', 'Daniel'); for (let k = 0; k < 6; k++) await page.click('#ob-next');
await page.click('[data-ch="level|avanzado"]'); await page.click('#ob-next'); await page.waitForTimeout(900);
for (let i = 0; i < 4; i++) { const g = await page.$('#gd-next'); if (g && await g.isVisible()) await g.click(); }
await page.evaluate(() => { try { closeModal(true); } catch (e) {} document.getElementById('md-pop')?.remove(); });
// barra
const nav = await page.$$eval('#tabs button[data-tab]', bs => bs.filter(b => !b.hidden && b.offsetWidth).map(b => b.textContent.trim()));
if (nav.join('|') !== 'Hoy|Entrenar|Nutrición|Progreso|Perfil') fail('nav: ' + nav.join('|'));
// Hoy
await page.evaluate(() => showTab('home'));
const hoy = await page.evaluate(() => ({ day: !!document.querySelector('#view-home .od-day'), idea: !!document.querySelector('#view-home .od-idea'), more: !!document.querySelector('#od-more'), tiles: document.querySelectorAll('#view-home [data-od]').length, top: [...document.querySelectorAll('#view-home > *')].map(e => e.className || e.id).slice(0, 8) }));
console.log('hoy', JSON.stringify(hoy));
if (!hoy.day || !hoy.idea || !hoy.more || hoy.tiles !== 4) fail('hoy bloques');
// agua en un toque
await page.click('[data-od=water]'); await page.waitForTimeout(300);
const w = await page.evaluate(() => (DB.days[todayStr()] || {}).water || 0); if (w !== 250) fail('agua ' + w);
if (!(await page.textContent('[data-od=water] small')).startsWith('0.3 ')) fail('agua tile ' + await page.textContent('[data-od=water] small'));
// peso en un toque abre el formulario
await page.click('[data-od=weight]'); await page.waitForTimeout(300);
if (!await page.$('.modal-bg.open')) fail('peso no abrió'); await page.evaluate(() => closeModal(true));
// comida abre el registro con buscador
await page.click('[data-od=meal]'); await page.waitForTimeout(300);
if (!await page.$('.modal-bg.open #fl-q, .modal-bg.open .fl-qrow')) fail('comida no abrió el registro'); await page.evaluate(() => closeModal(true));
// Ver más guarda lo demás
const moreN = await page.$$eval('#od-more .od-more-body > *', x => x.length); if (moreN < 3) fail('ver más vacío ' + moreN);
// Perfil
await page.click('#tabs [data-tab=more]'); await page.waitForTimeout(200);
const rows = await page.$$eval('#pf-menu [data-pfg]', x => x.map(b => b.querySelector('b').textContent));
if (rows.length !== 5) fail('perfil filas ' + rows.join(','));
const visBtns = await page.evaluate(() => [...document.querySelectorAll('#view-more button')].filter(b => b.offsetWidth && b.offsetHeight).length);
console.log('perfil botones visibles', visBtns); if (visBtns > 12) fail('perfil con muchos botones ' + visBtns);
// cada subpantalla tiene contenido y regresa
for (const g of ['perfil', 'ajustes', 'tools', 'datos', 'ayuda']) {
  await page.click(`[data-pfg=${g}]`); await page.waitForTimeout(150);
  const n = await page.evaluate(g => { const s = document.querySelector(`[data-pfsub=${g}]`); return s && !s.hidden ? s.children.length : -1; }, g);
  if (n < 3) fail('sub ' + g + ' ' + n);
  await page.click(`[data-pfsub=${g}] [data-pfback]`); await page.waitForTimeout(100);
  if (!await page.isVisible('#pf-menu')) fail('no regresó de ' + g);
}
// todo lo que había en Perfil sigue en algún lado (nada se borró)
const lost = await page.evaluate(() => {
  const need = ['Cómo quieres la app', 'Dónde entrenas', 'Molestias', 'Constancia', 'Notificaciones', 'Apariencia', 'Perfil y objetivos', 'Equipo que sí sirve', 'Encuentra dónde', 'Suplementos', 'Fisiología', 'Mentalidad', '7 reglas', 'Exportar', 'Sin trucos', 'Copia de seguridad', 'Zona peligrosa', 'Respaldo en tu nube', 'Tu experiencia', 'Ayúdanos a mejorar', 'Chequeo de hoy', 'Retos de peso', 'Salud y reloj', 'Mi disciplina'];
  const txt = document.getElementById('view-more').textContent; return need.filter(k => !txt.includes(k));
});
if (lost.length) fail('perdido en Perfil: ' + lost.join(', '));
// un cambio de ajuste re-renderiza y te deja en la misma subpantalla
await page.click('[data-pfg=ajustes]'); await page.evaluate(() => render('more')); await page.waitForTimeout(150);
if (!await page.evaluate(() => !document.querySelector('[data-pfsub=ajustes]').hidden)) fail('ajustes no persistió tras render');
// back de Android cierra la subpantalla
const bk = await page.evaluate(() => window.onAndroidBack()); if (!bk || !await page.isVisible('#pf-menu')) fail('back subpantalla');
// Logros en Progreso
await page.click('#tabs [data-tab=progress]'); await page.waitForTimeout(200);
if (!await page.$('#pg-logros')) fail('sin logros en progreso');
await page.click('#pg-logros'); await page.waitForTimeout(200);
const lit = await page.evaluate(() => [currentTab, document.querySelector('#tabs .on')?.dataset.tab]); if (lit.join() !== 'logros,progress') fail('logros lit ' + lit);
// + único: 6 registros
await page.evaluate(() => showTab('home')); await page.evaluate(() => document.getElementById('fab').click()); await page.waitForTimeout(200);
const qs = await page.$$eval('.modal [data-qs]', x => x.map(b => b.dataset.qs)); console.log('+', qs.join(','));
if (!['weight', 'meal', 'water', 'train', 'photo', 'measure'].every(k => qs.includes(k)) || qs.includes('export')) fail('+ ' + qs);
await page.evaluate(() => closeModal(true));
// HYROX: Entrenar abre el centro HYROX y se ilumina Entrenar
await page.evaluate(() => { DB.profile.sport = 'hyrox'; saveData(); showTab('home'); });
await page.click('#tabs [data-tab=train]'); await page.waitForTimeout(300);
const hx = await page.evaluate(() => [currentTab, document.querySelector('#tabs .on')?.dataset.tab, document.getElementById('hdr-title').textContent]);
console.log('hyrox', hx); if (hx[0] !== 'hyrox' || hx[1] !== 'train') fail('hyrox entrenar ' + hx);
// y una sesión de gym desde código sigue llegando a Plan
await page.evaluate(() => showTab('train')); if (await page.evaluate(() => currentTab) !== 'train') fail('showTab train redirigido');
console.log('ERRORS', errs);
await b.close();
