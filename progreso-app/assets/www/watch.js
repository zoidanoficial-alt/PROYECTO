'use strict';
/* =====================================================================
 *  28.0 · Mi reloj: Mi Fitness → Health Connect, pulso en vivo y control remoto
 *  Xiaomi no deja instalar apps en el Mi Watch ni dentro de Mi Fitness. FIERRO se conecta así:
 *   1) Health Connect: la app del reloj escribe ahí y FIERRO lee (ver connect.js, 79.0).
 *   2) Control remoto: el reloj controla la música del teléfono; FIERRO se presenta como
 *      reproductor y play/pausa/siguiente manejan el temporizador HYROX.
 *   3) Pulso en vivo: perfil Bluetooth estándar (bandas de pecho y relojes que lo transmiten).
 * ===================================================================== */

const WATCH = { hr: null, rr: [], devices: [], hrStatus: 'idle', hcReq: {}, testing: false };
function wst() {
  if (!DB.watch) DB.watch = { hrDev: null, hcOn: false, hcSync: null, hcOrigins: [], remoteOk: false, maxHr: null };
  return DB.watch;
}
const hasBridge = k => !!(bridge && typeof bridge[k] === 'function');
function maxHr() { const w = wst(); return w.maxHr || Math.round(208 - 0.7 * (Number(DB.profile.age) || 30)); }   // Tanaka (estimado)
function hrZone(bpm) { if (!bpm) return 0; const p = bpm / maxHr(); return p < 0.6 ? 1 : p < 0.7 ? 2 : p < 0.8 ? 3 : p < 0.9 ? 4 : 5; }
const ZONE_N = ['', 'Z1 suave', 'Z2 aeróbica', 'Z3 tempo', 'Z4 umbral', 'Z5 máximo'];

/* ---------- Pulso en vivo ---------- */
window.onHr = (bpm, rr, contact, at) => {
  if (!bpm || bpm < 25 || bpm > 240) return;
  WATCH.hr = { bpm, at: at || Date.now(), contact: contact !== false };
  if (rr && rr.length) { WATCH.rr.push(...rr); if (WATCH.rr.length > 600) WATCH.rr.splice(0, WATCH.rr.length - 600); }
  if (typeof hxtOnHr === 'function') hxtOnHr(bpm, rr || [], WATCH.hr.at);
  $$('.live-hr').forEach(el => { el.textContent = bpm; el.dataset.z = hrZone(bpm); });
  $$('.live-zone').forEach(el => { el.textContent = ZONE_N[hrZone(bpm)]; el.dataset.z = hrZone(bpm); });
};
window.onHrDevice = d => { if (!WATCH.devices.some(x => x.id === d.id)) { WATCH.devices.push(d); const l = $('#wt-devs'); if (l) l.innerHTML = wtDevicesHtml(); wtBindDevices(); } };
window.onHrStatus = s => {
  WATCH.hrStatus = s;
  const el = $('#wt-hrst'); if (el) el.textContent = HR_STATUS[s] || s;
  if (s === 'streaming' && typeof toast === 'function' && wst().hrDev) toast('Pulso en vivo: ' + wst().hrDev.name);
};
const HR_STATUS = { idle: 'Sin sensor', scanning: 'Buscando sensores… (15 s)', scan_done: 'Búsqueda terminada', connecting: 'Conectando…', connected: 'Conectado, leyendo…', streaming: 'Recibiendo pulso en vivo', disconnected: 'Desconectado (reintenta solo)', off: 'Activa el Bluetooth', denied: 'Sin permiso de Bluetooth', unsupported: 'Este teléfono no tiene Bluetooth LE', no_hr_service: 'Ese dispositivo no transmite pulso', scan_failed: 'No se pudo buscar; reintenta' };
function hrAutoConnect() { const d = wst().hrDev; if (d && hasBridge('hrConnect') && WATCH.hrStatus !== 'streaming') bridge.hrConnect(d.id); }

/* ---------- Health Connect ---------- */
function hcStatus() { try { return hasBridge('hcStatus') ? bridge.hcStatus() : 'web'; } catch (e) { return 'web'; } }
window.onHcStatus = (s, fromRequest) => {
  const w = wst(), was = w.hcOn; w.hcOn = (s === 'granted' || s === 'partial') && !cxS().off; WATCH.hcState = s; saveData();
  if (w.hcOn && (fromRequest || !was || !w.hcSync || Date.now() - w.hcSync > 30 * 60e3)) hcSync(!!fromRequest).then(() => $('#wt-root') && wtRender());
  if ($('#wt-root')) wtRender();
};

/* ---------- Control remoto desde el reloj ---------- */
window.onWatchCmd = (c, at) => {
  if (WATCH.testing) { WATCH.testing = false; wst().remoteOk = true; saveData(); toast('¡Tu reloj controla FIERRO!'); if (hasBridge('watchStop')) bridge.watchStop(); if ($('#wt-root')) wtRender(); return; }
  if (typeof hxtCommand === 'function') hxtCommand(c, at || Date.now());
};
/** Toques que llegaron mientras la página estaba cerrada (con su hora real). */
function watchDrain() {
  if (!hasBridge('watchDrain')) return;
  try { JSON.parse(bridge.watchDrain() || '[]').forEach(x => window.onWatchCmd(x.c, x.at)); } catch (e) {}
}
document.addEventListener('visibilitychange', () => {
  if (document.hidden) return;
  watchDrain();
  const w = DB && DB.watch;
  if (w && w.hcOn && (!w.hcSync || Date.now() - w.hcSync > 30 * 60e3)) hcSync(false);
});
// Privacidad: Health Connect abre la app para mostrar cómo usamos los datos.
(() => { const prev = window.onNotifOpen; window.onNotifOpen = tab => { if (tab === 'hcprivacy') { openWatchPrivacy(); return; } if (prev) prev(tab); }; })();

/* ---------- Pantalla "Mi reloj" ---------- */
function openWatch() { openModal('<div id="wt-root"></div>', () => { wtRender(); if (wst().hcOn && (!wst().hcSync || Date.now() - wst().hcSync > 10 * 60e3)) hcSync(false).then(() => $('#wt-root') && wtRender()); }); }
function wtDevicesHtml() { return WATCH.devices.length ? WATCH.devices.map(d => `<button class="kit-item" data-hrd="${esc(d.id)}">${ico('heart-pulse', 20)}<span class="grow"><b>${esc(d.name)}</b><small>señal ${d.rssi} dBm</small></span>${ico('chevron-right', 16)}</button>`).join('') : ''; }
function wtBindDevices() { $$('[data-hrd]').forEach(b => b.onclick = () => { const d = WATCH.devices.find(x => x.id === b.dataset.hrd); wst().hrDev = { id: d.id, name: d.name }; saveData(); bridge.hrConnect(d.id); }); }
function openWatchPrivacy() {
  openModal(`<h3>Tus datos de salud</h3>
    <ul class="comp-list">
      <li>${ico('check', 16)}<span>FIERRO <b>solo lee</b> de Health Connect lo que tú permites: sueño, pulso, pasos, calorías y entrenos. Variabilidad, oxígeno y presión son opcionales. No escribe ni borra nada.</span></li>
      <li>${ico('check', 16)}<span>Se usan para tu recuperación, el pulso de tus sesiones y comparar lo que comes con lo que gastas.</span></li>
      <li>${ico('check', 16)}<span>Todo se guarda en tu teléfono. No se envía a ningún servidor ni se comparte; no hay cuentas.</span></li>
      <li>${ico('check', 16)}<span>Si escribes un dato a mano, el del reloj no lo reemplaza.</span></li>
      <li>${ico('check', 16)}<span>Puedes desconectarlo cuando quieras en FIERRO Connect y elegir si lo ya importado se queda o se borra.</span></li>
    </ul><button class="block" id="pv-x">Entendido</button>`, m => { $('#pv-x', m).onclick = closeModal; });
}

// Al abrir la app: aplica toques del reloj pendientes y trae datos nuevos de Mi Fitness.
window.addEventListener('load', () => setTimeout(() => { try { watchDrain(); if (DB.watch && DB.watch.hcOn) hcSync(false); } catch (e) {} }, 800));
