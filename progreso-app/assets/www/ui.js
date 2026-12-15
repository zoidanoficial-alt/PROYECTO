'use strict';
/* =====================================================================
 *  46.7 · Pulido de interfaz.
 *  - Barra inferior con 6 secciones (Logros vive dentro de Perfil y Progreso).
 *  - El botón + se esconde mientras tapa un botón o un campo; vuelve al
 *    hacer scroll y quedar libre.
 * ===================================================================== */
const UI_NAV_LABELS = { food: 'Comida' };

function uiNav() {
  const lg = document.querySelector('#tabs [data-tab=logros]'); if (lg) lg.hidden = true;
  Object.entries(UI_NAV_LABELS).forEach(([t, l]) => { const s = document.querySelector(`#tabs [data-tab=${t}] .tl`); if (s) s.textContent = l; });
}

/** ¿El botón + tapa algo que se pueda tocar? */
function uiFabCheck() {
  const fab = document.getElementById('fab'); if (!fab || getComputedStyle(fab).display === 'none') return;
  const was = fab.classList.contains('fab-dodge');
  fab.classList.remove('fab-dodge');            // medir en su lugar real
  const r = fab.getBoundingClientRect(), pad = 6;
  if (!r.width) return;
  const view = document.querySelector('section.view.active') || document.querySelector('main');
  let hit = false;
  if (view && !document.querySelector('.modal-bg.open')) {
    for (const el of view.querySelectorAll('button, a[href], input, select, textarea, [role=button]')) {
      const q = el.getBoundingClientRect();
      if (!q.width || !q.height || q.bottom < 0 || q.top > innerHeight) continue;
      if (q.left < r.right + pad && q.right > r.left - pad && q.top < r.bottom + pad && q.bottom > r.top - pad) { hit = true; break; }
    }
  }
  if (hit) fab.classList.add('fab-dodge');
  else if (was) { fab.classList.remove('fab-dodge'); }
}
let UI_RAF = 0;
function uiFabSoon() { if (UI_RAF) return; UI_RAF = requestAnimationFrame(() => { UI_RAF = 0; uiFabCheck(); }); }

window.addEventListener('load', () => {
  uiNav();
  if (typeof showTab === 'function') {
    const st = showTab;
    showTab = function (tab) {
      const r = st.apply(this, arguments); uiNav();
      if (tab === 'logros') { const m = document.querySelector('#tabs [data-tab=more]'); if (m) m.classList.add('on'); } setTimeout(uiFabSoon, 60); return r;
    };
  }
  addEventListener('scroll', uiFabSoon, { passive: true });
  addEventListener('resize', uiFabSoon);
  new MutationObserver(uiFabSoon).observe(document.querySelector('main') || document.body, { childList: true, subtree: true });
  setTimeout(uiFabCheck, 300);
});
