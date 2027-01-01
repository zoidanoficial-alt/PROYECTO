'use strict';
/* =====================================================================
 *  59.1 · NADA SE PIERDE A MEDIAS
 *  Mientras armas un entreno o eliges ejercicios:
 *  - La ✕, Esc y "atrás" regresan UN paso (de la ficha a la lista, de la lista al entreno), no cierran todo.
 *  - Tocar fuera no cierra si hay cambios. Arrastrar para seleccionar texto y soltar fuera tampoco cuenta como tocar.
 *  - Si cierras con cambios, "Seguir" lo recupera; también si recargas o vuelves a entrar en 2 días.
 *  Y en computadora, las tiras que se deslizan con el dedo se pueden mover con el mouse.
 *  LV.cur = { again: reabrir, dirty: ¿hay cambios?, txt, back: un paso atrás, sync: leer los campos }
 * ===================================================================== */
const LV = { cur: null, base: new WeakMap() }, LV_KEY = 'fierro.borrador';
const lvJson = d => JSON.stringify([d.name, d.ex, d.days].concat(d.date ? [d.rep || 0] : []));
const lvClear = () => { LV.cur = null; };
/** Punto de partida de un borrador: contra esto se decide si hay cambios. */
function lvBase(d) { if (!LV.base.has(d)) LV.base.set(d, lvJson(d)); return LV.base.get(d); }
function lvDrop() { lvClear(); try { localStorage.removeItem(LV_KEY); } catch (e) {} }
function lvStore(d) { try { if (lvJson(d) !== lvBase(d)) localStorage.setItem(LV_KEY, JSON.stringify({ d, b: lvBase(d), t: Date.now() })); else localStorage.removeItem(LV_KEY); } catch (e) {} }
/** El editor avisa cada vez que se dibuja. */
function lvEditor(d, m, sync) {
  lvBase(d); lvStore(d);
  const read = () => { if ($('#wo-name', m)) { sync(m); lvStore(d); } };
  LV.cur = { again: () => openWorkoutEditor(d.isNew ? null : d.id, d), dirty: () => lvJson(d) !== lvBase(d), sync: read, txt: 'Tu entreno quedó a medias' };
  m.oninput = () => { clearTimeout(LV.t); LV.t = setTimeout(() => { if (LV.cur && LV.cur.sync === read) lvKeepTyping(d, m); }, 400); };
}
/** Guarda lo escrito sin tocar los campos (sync corrige valores a medio escribir). */
function lvKeepTyping(d, m) {
  const c = JSON.parse(JSON.stringify(d)), v = id => { const e = $('#' + id, m); return e ? e.value : null; }; if (v('wo-name') == null) return;
  c.name = v('wo-name'); c.ex.forEach((e, k) => { e[2] = v('wo-r-' + k) || e[2]; e[3] = num(v('wo-d-' + k)) || e[3]; });
  try { if (lvJson(c) !== lvBase(d)) localStorage.setItem(LV_KEY, JSON.stringify({ d: c, b: lvBase(d), t: Date.now() })); } catch (e) {}
}
/** Borrador guardado para este entreno (id) o para uno nuevo (null). No se usa si el original ya cambió. */
function lvKept(id) {
  let k; try { k = JSON.parse(localStorage.getItem(LV_KEY)); } catch (e) {} if (!k || !k.d || Date.now() - k.t > 1728e5) return null;
  if (id ? k.d.id !== id || k.d.isNew : !k.d.isNew) return null;
  if (id) { const w = workoutById(id); if (!w || JSON.stringify([w.name, w.ex]) !== JSON.stringify(JSON.parse(k.b).slice(0, 2))) return null; }
  LV.base.set(k.d, k.b);
  setTimeout(() => snack('Seguiste donde te quedaste', 'Empezar de cero', () => { lvDrop(); openWorkoutEditor(id); }, 8000), 0);
  return k.d;
}
/** Un paso atrás dentro de lo que estás haciendo. */
function lvBack() {
  if (LV.cur) {
    const b = $('#tq-back') || $('#ce-cancel') || Array.from($$('#modal button')).find(x => /^\s*(←|‹)/.test(x.textContent) || /^\s*Volver\b/i.test(x.textContent));
    if (b) { b.click(); return; } if (LV.cur.back) { LV.cur.back(); return; }
  }
  closeModal();
}

/* ---------- Tiras con el mouse ---------- */
const lvMouse = () => window.matchMedia && matchMedia('(hover: hover) and (pointer: fine)').matches;
function lvStrip(e) { for (let n = e; n && n !== document.body && n.nodeType === 1; n = n.parentElement) if (n.scrollWidth > n.clientWidth + 4 && /auto|scroll/.test(getComputedStyle(n).overflowX)) return n; return null; }
document.addEventListener('pointerdown', e => {
  if (e.pointerType !== 'mouse' || e.button || /^(INPUT|TEXTAREA|SELECT|CANVAS)$/.test(e.target.tagName)) return;
  const s = lvStrip(e.target); if (!s) return; const x0 = e.clientX, l0 = s.scrollLeft; let moved = false;
  const mv = v => { if (!moved && Math.abs(v.clientX - x0) > 5) { moved = true; s.classList.add('lv-drag'); } if (moved) { s.scrollLeft = l0 - (v.clientX - x0); v.preventDefault(); } };
  const up = () => { document.removeEventListener('pointermove', mv); document.removeEventListener('pointerup', up); document.removeEventListener('pointercancel', up); s.classList.remove('lv-drag'); if (moved) { const no = c => { c.stopPropagation(); c.preventDefault(); }; document.addEventListener('click', no, { capture: true, once: true }); setTimeout(() => document.removeEventListener('click', no, true), 60); } };   // arrastrar no es tocar
  document.addEventListener('pointermove', mv); document.addEventListener('pointerup', up); document.addEventListener('pointercancel', up);
});
document.addEventListener('dragstart', e => { if (e.target.tagName === 'IMG' && lvMouse() && lvStrip(e.target)) e.preventDefault(); });

window.addEventListener('load', () => {
  const cm = closeModal; closeModal = function () {
    const L = LV.cur; if (L && L.sync) try { L.sync(); } catch (e) {}
    const r = cm.apply(this, arguments); if (!L || $('#modal-bg').classList.contains('open')) return r;
    lvClear(); if (L.dirty()) snack(L.txt, 'Seguir', L.again, 12000); return r;
  };
  const ab = window.onAndroidBack; window.onAndroidBack = function () { if (LV.cur && $('#modal-bg').classList.contains('open')) { lvBack(); return true; } return ab ? ab.apply(this, arguments) : false; };
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && !e.defaultPrevented && $('#modal-bg').classList.contains('open') && !$('#modal .hxt') && !document.querySelector('#md-pop')) { e.preventDefault(); window.onAndroidBack(); } });
});
