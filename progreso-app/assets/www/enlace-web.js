'use strict';
/* 59.0 · Arranque en la computadora. El servidor del teléfono lo mete antes que todo lo demás: trae tus datos
   ANTES de que la app los lea. Aquí nada queda guardado al cerrar la pestaña (sessionStorage en vez de localStorage). */
window.FIERRO_WEB = { rev: -1, base: null };
(() => {
  const S = window.sessionStorage, K = 'miprogreso.v1', W = window.FIERRO_WEB;
  try { Object.defineProperty(window, 'localStorage', { value: S, configurable: true }); } catch (e) {}
  const keep = S.getItem('wl.base');   // se recargó la página con cambios que aún no llegaban al teléfono
  if (keep && S.getItem(K)) { const k = JSON.parse(keep); W.rev = k.rev; W.base = k.data; S.removeItem('wl.base'); return; }
  let st = 0, j = null;
  try { const x = new XMLHttpRequest(); x.open('POST', '/api/rpc', false); x.setRequestHeader('X-Fierro', '1'); x.send('{"op":"get"}'); st = x.status; if (st === 200) j = JSON.parse(x.responseText); } catch (e) {}
  if (j && j.data) { W.rev = j.rev; W.base = j.data; S.setItem(K, JSON.stringify(j.data)); return; }
  if (st === 401) { location.replace('/'); return; }
  W.dead = true;
  document.addEventListener('DOMContentLoaded', () => { document.body.innerHTML = '<div style="min-height:100vh;display:grid;place-items:center;text-align:center;padding:24px;background:#000;color:#fff;font:17px/1.5 system-ui"><div><b style="font-size:24px">Abre FIERRO en tu teléfono</b><p style="color:#a1a1aa">Tus datos viven ahí. En cuanto lo abras, esta página carga sola.</p></div></div>'; });
  setTimeout(() => location.reload(), 4000);
})();
