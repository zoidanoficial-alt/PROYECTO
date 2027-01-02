'use strict';
/* =====================================================================
 *  45.2 · Versión navideña de FIERRO
 *  - Se prende sola del 1 de diciembre al 6 de enero (Perfil → Modo navideño: Automático / Siempre / Apagado).
 *  - Nieve ligera, gorro en el logo, acento rojo y entrada "FELIZ NAVIDAD".
 *  - Reto "12 días de FIERRO": 12 días activos entre el 1 de dic y el 6 de ene (entreno, actividad o carrera).
 *  - WOD navideño "12 días de FIERRO": escalera de 12 a 1.
 *  No cambia datos ni la clave de guardado; solo agrega DB.profile.xmas (modo) y xmasDone (año completado).
 * ===================================================================== */
const XM_RED = '#E5383B';
const XM_HAT = `<svg class="xm-hat" viewBox="0 0 64 52" aria-hidden="true"><path d="M8 38 C14 14 34 2 52 8 C58 10 60 20 56 30 L50 22 C44 30 40 36 40 38 Z" fill="${XM_RED}"/><path d="M50 22 C52 14 50 10 46 10" fill="none" stroke="#B3202A" stroke-width="2"/><rect x="2" y="34" width="44" height="12" rx="6" fill="#F4F4F4"/><circle cx="57" cy="32" r="6.5" fill="#F4F4F4"/></svg>`;
WODS.crossfit.push({ id: 'xm1', n: '12 días de FIERRO', type: 'fortime', cap: 30, b: [
  ['Burpees', 12], ['Sentadillas', 11], ['Lagartijas', 10], ['Swings con kettlebell', 9, '16–24 kg'], ['Zancadas', 8], ['Abdominales sit-up', 7],
  ['Saltos al cajón o step-ups', 6], ['Remo (calorías)', 5], ['Thrusters con mancuernas', 4, '2 × 15 kg'], ['Dominadas o jalón', 3], ['Burpees', 2], ['Plancha', '60s']
], why: 'Escalera navideña de 12 a 1: un ejercicio por cada día. Para quemar el recalentado.' });

function xmasMode() { return (DB.profile && DB.profile.xmas) || 'auto'; }
function xmasSeason(d) { const m = +d.slice(5, 7), day = +d.slice(8, 10); return m === 12 || (m === 1 && day <= 6); }
function xmasOn() { const m = xmasMode(); return m === 'on' || (m === 'auto' && xmasSeason(todayStr())); }
/** Ventana del reto: 1 dic → 6 ene de la temporada actual. */
function xmasWindow() {
  const t = todayStr(), y = +t.slice(0, 4), start = t.slice(5, 7) === '01' ? (y - 1) + '-12-01' : y + '-12-01';
  return { start, end: (+start.slice(0, 4) + 1) + '-01-06', y: +start.slice(0, 4) };
}
function xmasDays() { const W = xmasWindow(); return [...activeDates()].filter(d => d >= W.start && d <= W.end).sort(); }
function xmasCountdown() {
  const t = todayStr(), y = +t.slice(0, 4), m = t.slice(5, 7), dd = +t.slice(8, 10);
  if (m === '12' && dd < 24) { const n = Math.round((new Date(y + '-12-24T12:00:00') - new Date(t + 'T12:00:00')) / 864e5); return n === 1 ? 'Mañana es Nochebuena' : `Faltan ${n} días para Nochebuena`; }
  if (m === '12' && dd <= 25) return '¡Feliz Navidad!';
  if (m === '12') return 'Cierra el año con FIERRO';
  if (dd === 1) return '¡Feliz año nuevo!';
  return 'Hasta el Día de Reyes';
}
function xmasCard() {
  const days = xmasDays(), n = Math.min(12, days.length), W = xmasWindow(), done = (DB.profile.xmasDone || 0) === W.y;
  return `<div class="xm-card"><div class="xm-top"><span class="hx-eyebrow xm-eb">${esc(xmasCountdown().toUpperCase())}</span>${XM_HAT}</div>
    <h3>12 días de FIERRO</h3><p class="small muted" style="margin:0 0 10px">${done ? 'Reto completado. Ya te ganaste el recalentado.' : `Entrena 12 días entre el 1 de diciembre y el Día de Reyes. Vas ${n} de 12.`}</p>
    <div class="xm-balls">${Array.from({ length: 12 }, (_, i) => `<i class="${i < n ? 'on' : ''}" style="--d:${i * 40}ms"></i>`).join('')}</div>
    <button class="block" id="xm-wod">Hacer el WOD navideño</button></div>`;
}
function xmasCheck() {
  const W = xmasWindow();
  if (xmasOn() && xmasDays().length >= 12 && (DB.profile.xmasDone || 0) !== W.y) {
    DB.profile.xmasDone = W.y; saveData();
    if (typeof achToast === 'function') achToast('12 días de FIERRO', 'Reto navideño completado');
  }
}
function xmasSnow() {
  let s = document.getElementById('xm-snow');
  if (!xmasOn()) { if (s) s.remove(); return; }
  if (s) return;
  s = document.createElement('div'); s.id = 'xm-snow'; s.setAttribute('aria-hidden', 'true');
  let h = ''; for (let i = 0; i < 22; i++) { const x = (i * 37) % 100, sz = 3 + (i * 7) % 5, dur = 9 + (i * 5) % 9, del = -((i * 13) % 17); h += `<i style="left:${x}%;width:${sz}px;height:${sz}px;animation-duration:${dur}s;animation-delay:${del}s;--dx:${(i % 2 ? 1 : -1) * (10 + i % 20)}px"></i>`; }
  s.innerHTML = h; document.body.appendChild(s);
}
function xmasApply() {
  const on = xmasOn();
  document.documentElement.classList.toggle('xmas', on);
  const hdr = document.querySelector('header'), hat = hdr && hdr.querySelector('.xm-hat');
  if (on && hdr && !hat) { const l = hdr.querySelector('.hdr-logo'); if (l) l.insertAdjacentHTML('afterend', XM_HAT); }
  const h2 = hdr && hdr.querySelector('.xm-hat'), lg = hdr && hdr.querySelector('.hdr-logo');
  if (on && h2 && lg) { h2.style.left = (lg.offsetLeft + lg.offsetWidth * 0.42) + 'px'; h2.style.top = (lg.offsetTop - lg.offsetHeight * 0.30) + 'px'; }
  if (!on && hat) hat.remove();
  xmasSnow();
}
function xmasModeLabel() { return { auto: 'Automático (1 dic – 6 ene)', on: 'Siempre encendido', off: 'Apagado' }[xmasMode()]; }

/* Entrada: se cambia el lema antes de que termine la animación */
(function () {
  try {
    const d = JSON.parse(localStorage.getItem('miprogreso.v1') || '{}'), m = (d.profile && d.profile.xmas) || 'auto', t = new Date();
    const on = m === 'on' || (m === 'auto' && (t.getMonth() === 11 || (t.getMonth() === 0 && t.getDate() <= 6)));
    const tag = document.querySelector('#fx-boot .fxb-tag');
    if (on && tag) { tag.textContent = 'FELIZ NAVIDAD'; document.getElementById('fx-boot').classList.add('xm'); }
  } catch (e) {}
})();

window.addEventListener('load', () => {
  xmasApply();
  const rh0 = renderHome;
  renderHome = function () {
    const r = rh0.apply(this, arguments);
    xmasApply(); xmasCheck();
    const v = $('#view-home');
    if (v && xmasOn() && !$('.xm-card', v)) {
      v.insertAdjacentHTML('afterbegin', xmasCard());
      $('#xm-wod', v).onclick = () => startWod('xm1');
    }
    return r;
  };
  const ph0 = perfilHeader;
  perfilHeader = function () {
    return ph0.apply(this, arguments) + `<button class="pf-row" id="pf-xmas">${XM_HAT.replace('xm-hat', 'xm-hat xm-ico')}<span class="grow"><b>Modo navideño</b><small>${esc(xmasModeLabel())}</small></span>${ico('chevron-right', 16)}</button>`;
  };
  const bp0 = bindPerfil;
  bindPerfil = function (root) {
    bp0.apply(this, arguments);
    const b = $('#pf-xmas', root);
    if (b) b.onclick = () => { const order = ['auto', 'on', 'off']; DB.profile.xmas = order[(order.indexOf(xmasMode()) + 1) % 3]; saveData(); xmasApply(); toast('Modo navideño: ' + xmasModeLabel()); render(currentTab); };
  };
  if (typeof currentTab !== 'undefined' && currentTab === 'home') renderHome();
});
