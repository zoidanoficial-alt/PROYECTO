'use strict';
/* =====================================================================
 *  46.8 · Orden: una app más fácil de entender.
 *  Nada se borra, todo se mueve:
 *   - Barra de 5: Hoy · Entrenar · Comida · Progreso · Perfil.
 *     Entrenar abre el centro HYROX si tu disciplina es HYROX. Logros vive en Progreso.
 *   - Hoy: lo que toca ahora + "Tu día" (entreno, comida, agua, peso) + tu semana + una idea.
 *     Todo lo demás, en "Ver más de hoy".
 *   - Perfil: una lista corta; cada entrada abre su subpantalla.
 *   - El botón + es el único lugar para registrar.
 * ===================================================================== */
const OR_NAV = { train: 'Entrenar', food: 'Nutrición' };
const orHx = () => typeof mainSport === 'function' && mainSport() === 'hyrox';
/** Pestaña de la barra que se ilumina para cada vista. */
const OR_LIT = { hyrox: 'train', logros: 'progress' };

function orNav() {
  ['hyrox', 'logros'].forEach(t => { const b = document.querySelector(`#tabs [data-tab=${t}]`); if (b) b.hidden = true; });
  Object.entries(OR_NAV).forEach(([t, l]) => { const s = document.querySelector(`#tabs [data-tab=${t}] .tl`); if (s) s.textContent = l; });
  const lit = OR_LIT[currentTab] || currentTab;
  document.querySelectorAll('#tabs button[data-tab]').forEach(b => b.classList.toggle('on', b.dataset.tab === lit));
  document.body.classList.add('or-on');
}

/* ---------------- Hoy ---------------- */
function orDayTiles() {
  const t = todayStr(), tot = dayTotals(t), e = DB.days[t] || {}, p = DB.profile;
  const nd = typeof nextDay === 'function' ? nextDay(p.routine) : null;
  const trained = activeDates().has(t), rest = !trained && nd && nd.rest;
  const wGoal = p.waterGoal || 2500, simple = isSimple();
  const tiles = [
    ['train', 'dumbbell', 'Entreno', trained ? 'Hecho' : rest ? 'Descanso' : 'Pendiente', trained || rest],
    simple ? null : ['meal', 'utensils', 'Comida', tot.meals ? `${tot.kcal.toLocaleString('es-MX')} kcal` : 'Falta', tot.meals > 0],
    simple ? null : ['water', 'droplet', 'Agua', `${+((tot.water || 0) / 1000).toFixed(1)} / ${+(wGoal / 1000).toFixed(1)} L`, (tot.water || 0) >= wGoal],
    ['weight', 'weight', 'Peso', e.weight ? `${fmt(e.weight)} kg` : 'Falta', !!e.weight]
  ].filter(Boolean);
  const n = tiles.filter(x => x[4]).length;
  return `<section class="td-sec keep od-day"><div class="td-sec-h"><h2>Tu día</h2><span class="td-count"><b>${n}</b> de ${tiles.length}</span></div>
    <div class="od-grid" style="--n:${tiles.length}">${tiles.map(([k, ic, lab, sub, ok]) => `<button class="od-t${ok ? ' ok' : ''}" data-od="${k}" aria-label="${esc(lab)}: ${esc(sub)}">
      <span class="od-ic">${ico(ok ? 'check' : ic, 20)}</span><b>${esc(lab)}</b><small>${esc(sub)}</small></button>`).join('')}</div>
    ${!simple ? '<p class="od-hint">Un toque registra. Agua suma 250 ml.</p>' : ''}</section>`;
}
function orIdea() {
  const [title, text, src] = mindsetOfDay();
  return `<section class="td-sec keep od-idea"><div class="od-idea-h">${ico('lightbulb', 18)}<span class="hx-eyebrow">Idea del día</span></div>
    <b>${esc(title)}</b><p>${esc(text)}</p><div class="row spread"><small class="muted">${esc(src)}</small><button class="linkish" id="od-learn">Más en Aprende ${ico('chevron-right', 14)}</button></div></section>`;
}
function orHome() {
  const v = $('#view-home'); if (!v || $('.od-day', v)) return;
  const xm = $('.xm-card', v);
  if (xm) {   // Navidad: un listón pequeño
    xm.classList.add('xm-mini');
    const h = $('h3', xm), n = $$('.xm-balls i.on', xm).length;
    if (h) h.innerHTML = `${typeof XM_HAT === 'string' ? XM_HAT.replace('xm-hat', 'xm-hat xm-ico') : ''}<span>12 días de FIERRO</span><small>${n}/12</small>`;
    const b = $('#xm-wod', xm); if (b) b.textContent = 'WOD';
  }
  const keep = el => el.matches('.xm-card, #td-goal, .hero, .od-day, .od-idea, .rc-card, #od-more') || !!el.querySelector('.td-week, #pwo-left');
  // "Tu día" va justo después de lo que toca hoy
  const hero = $('.hero', v);
  (hero || v.firstElementChild || v).insertAdjacentHTML(hero ? 'afterend' : 'afterbegin', orDayTiles());
  const wk = [...v.children].find(c => c.matches('.td-sec') && c.querySelector('.td-week'));
  if (wk) { $('.od-day', v).after(wk); wk.insertAdjacentHTML('afterend', orIdea()); }
  else $('.od-day', v).insertAdjacentHTML('afterend', orIdea());
  // Todo lo demás, a "Ver más de hoy"
  const more = document.createElement('details');
  more.className = 'more-group fold'; more.id = 'od-more'; more.dataset.fold = 'grp-ver-mas-de-hoy';
  more.open = !!(DB.profile.folds || {})['grp-ver-mas-de-hoy'];
  const body = document.createElement('div'); body.className = 'od-more-body';
  [...v.children].forEach(c => {
    if (keep(c)) return;
    if (c.matches('details.more-group') && !c.id) { [...c.children].forEach(x => { if (x.tagName !== 'SUMMARY') body.appendChild(x); }); c.remove(); return; }
    if (c.matches('.quick.qa[hidden]')) return;
    body.appendChild(c);
  });
  const titles = [...body.querySelectorAll(':scope > .td-sec h2, :scope > button b, :scope > details > summary b')].map(x => x.textContent.trim()).filter(Boolean);
  more.innerHTML = `<summary><span class="f-txt"><b>Ver más de hoy</b><small>${esc(titles.slice(0, 4).join(' · '))}${titles.length > 4 ? '…' : ''}</small></span><span class="f-badge">${body.children.length}</span></summary>`;
  more.appendChild(body);
  more.ontoggle = () => { DB.profile.folds = DB.profile.folds || {}; DB.profile.folds['grp-ver-mas-de-hoy'] = more.open; saveData(); };
  v.appendChild(more);
  $$('[data-od]', v).forEach(b => b.onclick = () => {
    const k = b.dataset.od;
    if (k === 'train') return b.classList.contains('ok') ? showTab('train') : orTrainGo();
    if (k === 'meal') return orMeal();
    quickAction(k);
  });
  const lr = $('#od-learn', v); if (lr) lr.onclick = () => openAprende();
}
function orMeal() { if (typeof openFoodLog === 'function') openFoodLog(todayStr(), typeof slotNow === 'function' ? slotNow() : undefined); else quickAction('meal'); }
/** Entrenar: si hay un botón principal en Hoy, úsalo; si no, abre la pestaña. */
function orTrainGo() { const b = $('#view-home .hero button'); if (b) b.click(); else showTab('train'); }

/* ---------------- Perfil: lista corta + subpantallas ---------------- */
const PF_GROUPS = [
  ['perfil', 'Tu perfil y objetivo', 'user', 'Disciplina, objetivo y lesiones'],
  ['ajustes', 'Ajustes', 'settings', 'Modo, apariencia y avisos'],
  ['tools', 'Herramientas', 'layers', 'Chequeo, retos, reloj y más'],
  ['datos', 'Tus datos y respaldo', 'database', 'Nube, copia y exportar'],
  ['ayuda', 'Ayuda', 'info', 'Recorrido y sugerencias']
];
/* Grupo de cada pieza: por id/clase o por el título de su sección. 'aprende' vive en la biblioteca. */
const PF_BY_SEL = [['#pf-sport', 'perfil'], ['#pf-goal', 'perfil'], ['#pf-food', 'perfil'], ['#pf-xmas', 'ajustes'], ['#pf-check', 'tools'], ['#pf-retos', 'tools'],
  ['#pf-health', 'tools'], ['#pf-medals', 'logros'], ['.explore-card', 'tools'], ['.level-card', 'ajustes'], ['.fb-card', 'ayuda'], ['#more-foot', 'ayuda']];
const PF_BY_TITLE = [['Cómo quieres la app', 'ajustes'], ['Notificaciones', 'ajustes'], ['Apariencia', 'ajustes'], ['Dónde entrenas', 'perfil'], ['Molestias', 'perfil'],
  ['Constancia', 'perfil'], ['Ciclo', 'perfil'], ['Perfil y objetivos', 'perfil'], ['Equipo', 'tools'], ['Encuentra dónde', 'tools'], ['Suplementos', 'tools'],
  ['Fisiología', 'aprende'], ['Mentalidad', 'aprende'], ['7 reglas', 'aprende'], ['Exportar', 'datos'], ['Sin trucos', 'datos'], ['Copia de seguridad', 'datos'], ['Zona peligrosa', 'datos']];
let PF_G = null, PF_BACK = null, PF_OPENING = false;
function orPerfil() {
  const v = $('#view-more'); if (!v || $('#pf-menu', v)) return;
  const bins = {};
  const put = (g, el) => { (bins[g] = bins[g] || []).push(el); };
  [...v.children].forEach(c => {
    if (c.matches('.pf-head, .pf-stats')) return;
    if (c.matches('.section-title')) { c.remove(); return; }
    const s = PF_BY_SEL.find(([q]) => c.matches(q));
    if (s) return put(s[1], c);
    const title = (c.querySelector('summary b, summary .f-txt b, h2') || c).textContent || '';
    const tt = PF_BY_TITLE.find(([k]) => title.includes(k)) || PF_BY_TITLE.find(([k]) => (c.textContent || '').slice(0, 80).includes(k));
    put(tt ? tt[1] : 'tools', c);
  });
  const list = document.createElement('div'); list.className = 'pf-menu'; list.id = 'pf-menu';
  list.innerHTML = PF_GROUPS.map(([k, n, ic, d]) => `<button class="pf-row" data-pfg="${k}">${ico(ic, 20)}<span class="grow"><b>${esc(n)}</b><small>${esc(d)}</small></span>${ico('chevron-right', 16)}</button>`).join('');
  v.appendChild(list);
  [...PF_GROUPS.map(g => g[0]), 'aprende', 'logros'].forEach(k => {
    const box = document.createElement('div'); box.className = 'pf-sub'; box.dataset.pfsub = k; box.hidden = true;
    const meta = PF_GROUPS.find(g => g[0] === k) || [k, k === 'aprende' ? 'Mente y hábitos' : 'Logros', 'book-open', ''];
    box.innerHTML = `<button class="ghost pf-back" data-pfback>${ico('arrow-left', 18, 'lead')}<span>Volver</span></button><h2 class="pf-sub-h">${esc(meta[1])}</h2>`;
    (bins[k] || []).forEach(el => box.appendChild(el));
    if (k === 'ayuda') box.insertAdjacentHTML('beforeend', `<button class="pf-row" id="pf-tour">${ico('play', 20)}<span class="grow"><b>Ver el recorrido de nuevo</b><small>3 pasos: qué hay en cada pantalla</small></span>${ico('chevron-right', 16)}</button>
      <button class="pf-row" id="pf-learn">${ico('book-open', 20)}<span class="grow"><b>Aprende</b><small>Rutinas de atletas, recetas, nutrición, mente y HYROX</small></span>${ico('chevron-right', 16)}</button>`);
    // pocas piezas: ábrelas de una vez
    const folds = $$(':scope > details.fold', box); if (folds.length && folds.length <= 2) folds.forEach(d => { d.open = true; });
    v.appendChild(box);
  });
  $$('[data-pfg]', v).forEach(b => b.onclick = () => pfOpen(b.dataset.pfg));
  $$('[data-pfback]', v).forEach(b => b.onclick = () => pfClose());
  const tr = $('#pf-tour', v); if (tr) tr.onclick = () => orTour(true);
  const lr = $('#pf-learn', v); if (lr) lr.onclick = () => openAprende();
  if (PF_G) pfShow(PF_G);
}
function pfShow(g) {
  const v = $('#view-more'); if (!v) return;
  const on = !!g;
  [...v.children].forEach(c => {
    if (c.matches('.pf-sub')) c.hidden = c.dataset.pfsub !== g;
    else c.hidden = on;
  });
  v.classList.toggle('pf-in', on);
}
/** Abre una subpantalla de Perfil. back = pestaña a la que vuelve "Volver". */
function pfOpen(g, back, focus) {
  PF_G = g; PF_BACK = back || null;
  if (currentTab !== 'more') { PF_OPENING = true; showTab('more'); PF_OPENING = false; } else pfShow(g);
  scrollTo(0, 0);
  if (focus) {   // abre y lleva a una sección concreta (p. ej. Suplementos)
    const d = $$(`[data-pfsub="${g}"] details`).find(x => (x.querySelector('summary') || {}).textContent.includes(focus));
    if (d) { d.open = true; setTimeout(() => d.scrollIntoView({ block: 'start' }), 30); }
  }
}
function pfClose() {
  const back = PF_BACK; PF_G = null; PF_BACK = null;
  if (back && back !== 'more') return showTab(back);
  pfShow(null); scrollTo(0, 0);
}

/* ---------------- Progreso: Logros adentro ---------------- */
function orProgress() {
  const v = $('#view-progress'); if (!v || $('#pg-logros', v) || !gamify()) return;
  const got = typeof mdState === 'function' ? Object.keys(mdState().got).length : 0, all = typeof mdCatalog === 'function' ? mdCatalog().length : 0;
  const row = `<button class="pf-row" id="pg-logros">${ico('medal', 20)}<span class="grow"><b>Logros y medallas</b><small>${all ? `${got} de ${all.toLocaleString('es-MX')} medallas` : 'Tus récords y medallas'}</small></span>${ico('chevron-right', 16)}</button>`;
  const first = v.firstElementChild;
  const stats = first && first.matches('.prog-hero, .pg-hero, .pf-stats, .td-sec, .tf-hero') ? first : [...v.children].find(c => /entrenos/.test(c.textContent || '') && c.getBoundingClientRect().height < 260);
  if (stats) stats.insertAdjacentHTML('afterend', row); else v.insertAdjacentHTML('afterbegin', row);
  $('#pg-logros', v).onclick = () => showTab('logros');
}

/* ---------------- El botón + ---------------- */
const OR_LOG = [['weight', 'weight', 'Peso'], ['meal', 'utensils', 'Comida'], ['water', 'droplet', 'Agua'], ['train', 'dumbbell', 'Entreno'], ['photo', 'camera', 'Foto'], ['measure', 'ruler', 'Medidas']];
function openLogSheet() {
  const simple = isSimple(), main = OR_LOG.filter(([k]) => !simple || !['meal', 'water'].includes(k));
  openModal(`<h3>¿Qué registras?</h3>
    <div class="sheet-grid or-grid">${main.map(([k, ic, n]) => `<button data-qs="${k}">${ico(ic, 26)}<span class="or-l">${n}</span></button>`).join('')}</div>
    <div class="or-more"><button class="ghost" data-qs="activity">${ico('footprints', 16, 'lead')}Otra actividad</button>${simple ? '' : `<button class="ghost" data-qs="recovery">${ico('bed', 16, 'lead')}Cómo dormiste</button>`}</div>`, m => {
    $$('[data-qs]', m).forEach(b => b.onclick = () => { closeModal(); const k = b.dataset.qs; if (k === 'meal') orMeal(); else quickAction(k); });
  });
}


/* ---------------- Fase 2 · Comida en 4 pestañas + engrane ---------------- */
const OR_NU = [['hoy', 'Hoy', [['hoy', 'Resumen'], ['reg', 'Por comida']]], ['plan', 'Plan', [['estr', 'Estrategia'], ['plan', 'Plan del día']]],
  ['prog', 'Avance', [['prog', 'Gráficas'], ['hist', 'Historial']]], ['apr', 'Aprende', []]];
const orNuGroup = k => (OR_NU.find(([, , subs]) => subs.some(([x]) => x === k)) || OR_NU.find(([g]) => g === k) || [k])[0];
/** Guías de "Salud y conocimiento" que antes vivían en Comida · Hoy. */
function orNuGuides(v) {
  const out = []; let on = false;
  [...v.children].forEach(c => {
    if (c.matches('.section-title')) { on = /conocimiento/i.test(c.textContent); if (on) c.remove(); return; }
    const t = (c.querySelector('summary b') || {}).textContent || '';
    if (on || /Proteína completa/.test(t)) out.push(c);
  });
  out.forEach(c => c.remove());
  return out;
}
function orNuTabs(v) {
  const old = $('.nu-tabs', v); if (!old) return;
  const g = orNuGroup(nutTab), grp = OR_NU.find(x => x[0] === g);
  old.outerHTML = `<div class="or-nu"><div class="seg nu-tabs or-nu-tabs">${OR_NU.map(([k, n]) => `<button data-nug="${k}" class="${g === k ? 'on' : ''}">${n}</button>`).join('')}</div>
    <button class="or-nu-gear${nutTab === 'aj' ? ' on' : ''}" id="or-nu-aj" aria-label="Ajustes de nutrición">${ico('settings', 20)}</button></div>
    ${grp && grp[2].length ? `<div class="or-nu-sub">${grp[2].map(([k, n]) => `<button data-nus="${k}" class="${nutTab === k ? 'on' : ''}">${n}</button>`).join('')}</div>` : ''}
    ${nutTab === 'aj' ? `<h2 class="or-nu-h">Ajustes de nutrición</h2>` : ''}`;
  const go = k => { nutTab = k; redrawChart = () => {}; renderFood(); window.scrollTo(0, 0); };
  $$('[data-nug]', v).forEach(b => b.onclick = () => { const G = OR_NU.find(x => x[0] === b.dataset.nug); go(G[2].length ? G[2][0][0] : G[0]); });
  $$('[data-nus]', v).forEach(b => b.onclick = () => go(b.dataset.nus));
  $('#or-nu-aj', v).onclick = () => go('aj');
}
function orFoodWrap() {
  const rf = renderFood;
  renderFood = function () {
    const v = $('#view-food');
    if (nutTab === 'apr') {
      // Las guías de salud se suman a Aprende (se generan con la vista Hoy y se mueven aquí).
      let guides = [];
      try { nutTab = 'hoy'; rf.apply(this, arguments); guides = orNuGuides(v); } catch (e) { console.error(e); }
      nutTab = 'apr'; rf.apply(this, arguments);
      if (guides.length) {
        const box = document.createElement('div'); box.className = 'or-guides';
        box.innerHTML = '<div class="ds-h">Guías rápidas</div>';
        guides.forEach(x => box.appendChild(x));
        const body = $('#nu-body', v) || v; body.prepend(box);
      }
    } else {
      rf.apply(this, arguments);
      if (nutTab === 'hoy') orNuGuides(v);
    }
    orNuTabs(v);
    if (typeof orEmpty === 'function') orEmpty(v);
  };
}

/* ---------------- Fase 2 · Entrenar: tu sesión primero ---------------- */
let OR_ATH = null;
function orTrain() {
  const v = $('#view-train'); if (!v || $('#or-ath', v)) return;
  const plan = $('.plan-card', v), ai = $('.pn-ai-card', v);
  if (plan && ai && (ai.compareDocumentPosition(plan) & Node.DOCUMENT_POSITION_FOLLOWING)) plan.after(ai);
  const h = [...v.querySelectorAll(':scope > .ds-h')].find(x => /Aprende de los mejores/i.test(x.textContent));
  const list = h && h.nextElementSibling && h.nextElementSibling.matches('.kit-list') ? h.nextElementSibling : null;
  const anchor = $('.tool-row', v) || list || h;
  const n = list ? list.children.length : 0;
  const rows = `<div class="or-rows" id="or-ath">
    <button class="pf-row" id="or-ath-open">${ico('trophy', 20)}<span class="grow"><b>Rutinas de atletas</b><small>${n ? n + ' sesiones de Chris Bumstead' : 'Cómo entrenan los mejores'}</small></span>${ico('chevron-right', 16)}</button>
    ${orHx() ? '' : `<button class="pf-row" id="or-hx-open">${ico('timer', 20)}<span class="grow"><b>Centro HYROX</b><small>Simulaciones, estaciones y tu carrera</small></span>${ico('chevron-right', 16)}</button>`}</div>`;
  if (anchor) anchor.insertAdjacentHTML('afterend', rows); else v.insertAdjacentHTML('beforeend', rows);
  if (list) { OR_ATH = list; list.remove(); }
  if (h) h.remove();
  $('#or-ath-open', v).onclick = () => openAthletes();
  const hx = $('#or-hx-open', v); if (hx) hx.onclick = () => showTab('hyrox');
}
function openAthletes() {
  openModal(`<h3>Rutinas de atletas</h3><p class="small muted" style="margin-top:0">Sesiones reales explicadas: qué hacen, por qué y cómo llevarlo a tu plan.</p><div id="or-ath-box"></div>
    <button class="ghost block" id="or-ath-x">Cerrar</button>`, m => {
    if (OR_ATH) $('#or-ath-box', m).appendChild(OR_ATH);
    else $('#or-ath-box', m).innerHTML = '<p class="small muted">Abre Entrenar una vez para cargar las rutinas.</p>';
    $('#or-ath-x', m).onclick = () => closeModal();
  });
}

/* ---------------- Ganchos ---------------- */
window.addEventListener('load', () => {
  Object.assign(TITLES, { train: 'Entrenar', food: 'Nutrición' });
  const fab = $('#fab'); if (fab) fab.onclick = openLogSheet;
  openQuickSheet = openLogSheet;
  // Entrenar se adapta: con HYROX como disciplina abre el centro HYROX.
  $('#tabs').addEventListener('click', e => {
    const b = e.target.closest('button[data-tab]'); if (!b) return;
    if (b.dataset.tab === 'train' && orHx()) { e.stopPropagation(); showTab('hyrox'); }
  }, true);
  const st = showTab;
  showTab = function (tab) {
    if (!PF_OPENING) { PF_G = null; PF_BACK = null; }
    const r = st.apply(this, arguments);
    orNav(); return r;
  };
  const rh = renderHome; renderHome = function () { const r = rh.apply(this, arguments); try { orHome(); } catch (e) { console.error(e); } return r; };
  const rm = renderMore; renderMore = function () { const r = rm.apply(this, arguments); try { orPerfil(); } catch (e) { console.error(e); } return r; };
  const rp = renderProgress; renderProgress = function () { const r = rp.apply(this, arguments); try { orProgress(); } catch (e) { console.error(e); } return r; };
  orFoodWrap();
  const rt = renderTrain; renderTrain = function () { const r = rt.apply(this, arguments); try { orTrain(); } catch (e) { console.error(e); } return r; };
  const back = window.onAndroidBack;
  window.onAndroidBack = function () {
    if (!$('#modal-bg').classList.contains('open') && currentTab === 'more' && PF_G) { pfClose(); return true; }
    if (!$('#modal-bg').classList.contains('open') && (currentTab === 'logros')) { showTab('progress'); return true; }
    return back ? back.apply(this, arguments) : false;
  };
  orNav();
  // La primera vista ya se pintó antes de estos ganchos: se reacomoda sin volver a dibujarla.
  try { ({ home: orHome, more: orPerfil, progress: orProgress, train: orTrain })[currentTab]?.(); if (currentTab === 'food') orNuTabs($('#view-food')); } catch (e) { console.error(e); }
});
