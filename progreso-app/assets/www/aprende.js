'use strict';
/* =====================================================================
 *  46.8 · Fase 3: Aprende en un solo lugar, recorrido de 3 pasos y
 *  pantallas vacías que dicen qué hacer.
 * ===================================================================== */

/* ---------- Biblioteca Aprende ---------- */
const APR_ITEMS = [
  ['ath', 'trophy', 'Rutinas de atletas', 'Sesiones de Chris Bumstead explicadas'],
  ['kitchen', 'utensils', 'Cocina de CBum', 'Recetas por fase con tus porciones'],
  ['food', 'book-open', 'Nutrición', 'Guías, mitos, microbiota y temporada'],
  ['supps', 'pill', 'Suplementos', 'Qué sirve y tu lista de hoy'],
  ['mind', 'brain', 'Mente y hábitos', 'Mentalidad, 7 reglas y el bombeo'],
  ['hyrox', 'timer', 'HYROX', 'Métodos de campeones, estaciones y rankings']
];
function openAprende() {
  const back = currentTab;
  openModal(`<h3>Aprende</h3><p class="small muted" style="margin-top:0">Todo lo que la app te enseña, en un solo lugar.</p>
    <div class="apr-list">${APR_ITEMS.filter(([k]) => k !== 'kitchen' || typeof openCbKitchen === 'function').map(([k, ic, n, d]) => `<button class="pf-row" data-apr="${k}">${ico(ic, 20)}<span class="grow"><b>${esc(n)}</b><small>${esc(d)}</small></span>${ico('chevron-right', 16)}</button>`).join('')}</div>
    <button class="ghost block" id="apr-x">Cerrar</button>`, m => {
    $('#apr-x', m).onclick = () => closeModal();
    $$('[data-apr]', m).forEach(b => b.onclick = () => {
      const k = b.dataset.apr; closeModal(true);
      if (k === 'ath') { if (!OR_ATH && typeof renderTrain === 'function') { try { renderTrain(); } catch (e) {} } return openAthletes(); }
      if (k === 'kitchen') return openCbKitchen();
      if (k === 'food') { nutTab = 'apr'; return showTab('food'); }
      if (k === 'supps') return pfOpen('tools', back, 'Suplementos');
      if (k === 'mind') return pfOpen('aprende', back);
      if (k === 'hyrox') return showTab('hyrox');
    });
  });
}

/* ---------- Recorrido de 3 pasos (la primera vez) ---------- */
const OR_TOUR = [
  ['house', 'Hoy: lo que toca', 'Arriba está lo que toca hoy. Debajo, <b>Tu día</b>: entreno, comida, agua y peso con un toque.'],
  ['plus', 'El + registra todo', 'Peso, comida, agua, entreno, foto o medidas: siempre desde el botón <b>+</b>.'],
  ['layers', 'Cada cosa en su lugar', '<b>Entrenar</b>: tu rutina. <b>Nutrición</b>: tu meta y lo que comes. <b>Progreso</b>: avances y logros. <b>Perfil</b>: ajustes y respaldo.']
];
function orTour(again) {
  let i = 0;
  const draw = m => {
    const [ic, t, x] = OR_TOUR[i], last = i === OR_TOUR.length - 1;
    m.innerHTML = `<div class="guide"><div class="g-ico or-g-ico">${ico(ic, 34)}</div><h3>${t}</h3><p>${x}</p>
      <div class="g-dots">${OR_TOUR.map((_, k) => `<i class="${k === i ? 'on' : ''}"></i>`).join('')}</div>
      <div class="row"><button class="ghost" id="gd-skip" style="flex:1">${last ? '' : 'Saltar'}</button><button id="gd-next" style="flex:2">${last ? 'Empezar' : 'Siguiente'}</button></div></div>`;
    const end = () => { DB.profile.guideSeen = true; saveData(); closeModal(); };
    $('#gd-skip', m).onclick = end;
    $('#gd-next', m).onclick = () => { if (!last) { i++; draw(m); } else end(); };
  };
  openModal('', draw);
}

/* ---------- Pantallas vacías que dicen qué hacer ---------- */
const orEmptyBox = (ic, t, x, btn, id) => `<div class="or-empty">${ico(ic, 26)}<div><b>${t}</b><p>${x}</p>${btn ? `<button class="secondary" id="${id}">${btn}</button>` : ''}</div></div>`;
function orEmpty(v) {
  if (!v || $('.or-empty', v)) return;
  const t = todayStr(), meals = (DB.days[t] && DB.days[t].meals) || [];
  const body = $('#nu-body', v);
  if (v.id === 'view-food' && body) {
    if (nutTab === 'reg' && !meals.length) body.insertAdjacentHTML('afterbegin', orEmptyBox('utensils', 'Aún no registras comida hoy', 'Toca + y elige Comida, o agrega directo a desayuno, comida o cena.', 'Registrar comida', 'oe-meal'));
    if (nutTab === 'hist' && !Object.values(DB.days).some(d => d && d.meals && d.meals.length)) body.insertAdjacentHTML('afterbegin', orEmptyBox('notebook-pen', 'Tu historial empieza con tu primera comida', 'Cada día que registres aparece aquí con sus calorías y macros.', 'Registrar comida', 'oe-meal'));
    const b = $('#oe-meal', v); if (b) b.onclick = () => orMeal();
  }
}
function orEmptyProgress(v) {
  if (!v || $('.or-empty', v)) return;
  const any = DB.sessions.some(s => s.end) || weightEntries().length > 1 || (DB.wods && DB.wods.log && DB.wods.log.length);
  if (any) return;
  const html = orEmptyBox('trending-up', 'Aquí verás cómo avanzas', 'Termina tu primer entreno o registra tu peso con el botón +. Con unos días de datos aparecen tus gráficas y récords.', 'Ir a entrenar', 'oe-train');
  const lg = $('#pg-logros', v); if (lg) lg.insertAdjacentHTML('afterend', html); else v.insertAdjacentHTML('afterbegin', html);
  $('#oe-train', v).onclick = () => showTab('train');
}

window.addEventListener('load', () => {
  openGuide = orTour;
  const rp = renderProgress; renderProgress = function () { const r = rp.apply(this, arguments); try { orEmptyProgress($('#view-progress')); } catch (e) { console.error(e); } return r; };
});
