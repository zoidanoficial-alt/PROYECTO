'use strict';
/* =====================================================================
 *  77.0 · RESGUARDO: tus datos no se pierden
 *  Hallazgo de la auditoría de FIERRO 100: si el archivo de datos no se podía leer, la app abría vacía y el
 *  siguiente guardado pisaba lo que había. Ahora:
 *  1. Si no se puede leer, no se guarda nada encima hasta que tú decidas.
 *  2. Cada día que abres la app, y antes de estrenar versión, se guarda una copia aparte (IndexedDB), en el teléfono.
 *  3. Se conservan 7 días y la última de las 2 versiones anteriores. Una copia casi vacía nunca desplaza a una buena.
 * ===================================================================== */
const RG_MAX = 7;
const rgzDb = (mode, fn) => new Promise((ok, ko) => { const r = indexedDB.open('fierro-copias', 1); r.onupgradeneeded = () => r.result.createObjectStore('c', { keyPath: 'id' }); r.onerror = () => ko(r.error); r.onsuccess = () => { const d = r.result, x = d.transaction('c', mode), q = fn(x.objectStore('c')); x.oncomplete = () => { d.close(); ok(q && q.result); }; x.onerror = () => { d.close(); ko(x.error); }; }; });
const rgzAll = () => rgzDb('readonly', s => s.getAll()).then(L => (L || []).sort((a, b) => b.at - a.at));
const rgzCount = d => ({ s: (d.sessions || []).filter(x => x.end).length, l: (d.lifts || []).length, d: Object.keys(d.days || {}).length });
const rgzOff = () => !!(window.FIERRO_WEB && !window.FIERRO_WEB.keep) || typeof indexedDB === 'undefined';   // computadora no recordada: ahí no se queda nada
/** Qué copias se quedan: las últimas 7, la última de cada una de las 2 versiones anteriores y la más grande. */
function rgzKeep(L) {
  const keep = new Set(L.slice(0, RG_MAX).map(c => c.id)), V = []; L.forEach(c => { if (!V.includes(c.v)) { V.push(c.v); if (V.length <= 3) keep.add(c.id); } });
  const big = L.reduce((a, c) => !a || c.n.l > a.n.l ? c : a, null); if (big) keep.add(big.id); return keep;
}
async function rgzSave(raw, v, why) {
  if (rgzOff() || !raw) return false; let d; try { d = JSON.parse(raw); } catch (e) { return false; } const n = rgzCount(d); if (!n.s && !n.l && !n.d) return false;
  const id = todayStr() + '|' + v + (why ? '|' + why + Date.now() : ''), L = await rgzAll(); if (L.some(c => c.id === id)) return false;
  await rgzDb('readwrite', s => s.put({ id, at: Date.now(), v, why: why || '', n, size: raw.length, data: raw }));
  const all = await rgzAll(), K = rgzKeep(all); for (const c of all) if (!K.has(c.id)) await rgzDb('readwrite', s => s.delete(c.id)); return true;
}
async function rgzRestore(id) {
  const c = (await rgzAll()).find(x => x.id === id); if (!c) return toast('Esa copia ya no está'); try { JSON.parse(c.data); } catch (e) { return toast('Esa copia no se puede leer'); }
  if (!window.DB_BAD) { flushSave(); await rgzSave(localStorage.getItem(KEY), APP_VERSION, 'antes'); } else try { localStorage.setItem(KEY + '.mal', String(window.DB_BAD).slice(0, 2e6)); } catch (e) {}
  window.DB_BAD = window.DB_BAD || 1;   // que el cierre de la página no escriba encima
  localStorage.setItem(KEY, c.data); location.reload();
}
const rgzTxt = c => `${c.n.s} ${c.n.s === 1 ? 'entreno' : 'entrenos'} · ${c.n.d} ${c.n.d === 1 ? 'día' : 'días'} registrados`;
const rgzRow = c => `<div class="rz-r"><span class="grow"><b>${c.why ? 'Antes de restaurar' : swCap(fdLong(dateStr(new Date(c.at))).toLowerCase())}</b><small>${rgzTxt(c)} · FIERRO ${esc(c.v)}</small></span><button class="secondary" data-rz="${esc(c.id)}">Usar</button></div>`;
/** Los datos no se pudieron leer: nada se borra. */
async function rgzRescue() {
  const L = await rgzAll().catch(() => []); MODAL_LOCK = true;
  openModal(`<div class="rz"><h3>Tus datos no abrieron bien</h3><p>No he borrado nada. ${L.length ? 'Elige una copia para seguir donde ibas.' : 'No encontré copias en este teléfono.'}</p>${L.slice(0, 6).map(rgzRow).join('')}
    <button class="secondary block" id="rz-save" style="margin-top:12px">Guardar el archivo dañado</button><button class="ghost block" id="rz-new">Empezar de cero</button><p class="small muted">Si tienes una copia en tu nube o en Descargas, empieza de cero y después impórtala en Perfil → Tus datos.</p></div>`, m => {
    $$('[data-rz]', m).forEach(b => b.onclick = () => rgzRestore(b.dataset.rz)); $('#rz-save', m).onclick = () => rgzFile(String(window.DB_BAD), 'fierro-danado.txt');
    $('#rz-new', m).onclick = () => { if (!confirm('Se abrirá sin tus datos anteriores. ¿Seguro?')) return; try { localStorage.setItem(KEY + '.mal', String(window.DB_BAD).slice(0, 2e6)); } catch (e) {} window.DB_BAD = null; saveData(); flushSave(); MODAL_LOCK = false; location.reload(); };
  });
}
function rgzFile(txt, name) { try { if (window.AndroidBridge && AndroidBridge.saveFile) return AndroidBridge.saveFile(name, txt); } catch (e) {} const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([txt], { type: 'text/plain' })); a.download = name; a.click(); }
async function rgzCard() {
  const v = $('#view-more'), b = v && $('#bk-export', v), c = b && b.closest('.card'); if (!c || $('#rz-l', c) || rgzOff()) return; const L = await rgzAll().catch(() => []); if ($('#rz-l', c)) return;
  c.insertAdjacentHTML('beforeend', `<div id="rz-l"><div class="ds-h">Copias automáticas</div><p class="small muted">Se hacen solas y se quedan en este teléfono. Si lo pierdes, se pierden: para eso está tu nube.</p>${L.length ? L.map(rgzRow).join('') : '<p class="small">La primera se hace mañana, al abrir la app.</p>'}</div>`);
  $$('[data-rz]', c).forEach(x => x.onclick = () => { if (confirm('Vuelves a cómo estaba ese día. Lo de ahora se guarda como otra copia, por si te arrepientes.')) rgzRestore(x.dataset.rz); });
}
window.addEventListener('load', () => {
  if (window.DB_BAD) return rgzRescue();
  const raw = window.DB_RAW0; window.DB_RAW0 = null; const was = DB.profile.appV || 'anterior'; setTimeout(() => rgzSave(raw, was).catch(e => console.warn(e)), 1500);
  if (DB.profile.appV !== APP_VERSION) { DB.profile.appV = APP_VERSION; saveData(); } try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist(); } catch (e) {}
  const rm = renderMore; renderMore = function () { const r = rm.apply(this, arguments); rgzCard(); return r; };
});
