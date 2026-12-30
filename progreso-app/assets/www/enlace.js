'use strict';
/* =====================================================================
 *  59.0 · FIERRO EN TU COMPUTADORA (por Wi-Fi, como WhatsApp Web)
 *  El teléfono abre la página en tu red (WebLink.java) y la computadora entra con un código.
 *  Los datos viven en el teléfono. Los dos lados pueden anotar a la vez: se juntan comparando contra la última
 *  copia en la que estaban iguales (fusión de tres vías), así ni un cambio ni un borrado se pierde.
 *  Al recibir, los objetos se actualizan en su lugar: puedes tener un entreno abierto y no se rompe.
 *  Antes del primer cambio que llega de la computadora se guarda una copia, para poder deshacer todo.
 * ===================================================================== */

/* ---------- Fusión (funciones puras) ---------- */
const wlObj = x => !!x && typeof x === 'object' && !Array.isArray(x);
const wlCopy = x => x === undefined ? undefined : JSON.parse(JSON.stringify(x));
function wlEq(a, b) {
  if (a === b) return true; if (!a || !b || typeof a !== 'object' || typeof b !== 'object') return false;
  const A = Array.isArray(a), B = Array.isArray(b); if (A !== B) return false;
  if (A) return a.length === b.length && a.every((x, i) => wlEq(x, b[i]));
  const k = Object.keys(a).filter(x => a[x] !== undefined), l = Object.keys(b).filter(x => b[x] !== undefined); return k.length === l.length && k.every(x => b[x] !== undefined && wlEq(a[x], b[x]));
}
/** Lista de cosas con nombre propio: por id; sin id, por su contenido. null = lista donde importa el orden (se trata entera). */
function wlKeys(list) {
  if (!list.every(wlObj)) return null;
  const id = list.every(x => x.id != null), n = {}, out = list.map(x => { const k = id ? 'i:' + x.id : 'c:' + JSON.stringify(Object.keys(x).sort().map(y => [y, x[y]])); n[k] = (n[k] || 0) + 1; return n[k] > 1 ? k + '#' + n[k] : k; });
  return out;
}
/** base = última copia igual; mine = este lado; theirs = el otro. Si los dos cambiaron lo mismo, gana mine. */
function wlMerge(base, mine, theirs) {
  if (wlEq(mine, theirs)) return mine; if (wlEq(base, mine)) return theirs; if (wlEq(base, theirs)) return mine;
  if (wlObj(mine) && wlObj(theirs)) {
    const b = wlObj(base) ? base : {}, out = {};
    new Set([...Object.keys(theirs), ...Object.keys(mine)]).forEach(k => {
      const inM = mine[k] !== undefined, inT = theirs[k] !== undefined, inB = b[k] !== undefined;
      if (inM && inT) out[k] = wlMerge(b[k], mine[k], theirs[k]);
      else if (inM) { if (!inB || !wlEq(b[k], mine[k])) out[k] = mine[k]; }        // solo aquí: es nuevo, o lo cambiaste después de que allá lo borraron
      else if (!inB || !wlEq(b[k], theirs[k])) out[k] = theirs[k];
    });
    return out;
  }
  if (Array.isArray(mine) && Array.isArray(theirs)) {
    const b = Array.isArray(base) ? base : [], km = wlKeys(mine), kt = wlKeys(theirs), kb = wlKeys(b);
    if (km && kt && kb) {
      const M = new Map(km.map((k, i) => [k, mine[i]])), T = new Map(kt.map((k, i) => [k, theirs[i]])), B = new Map(kb.map((k, i) => [k, b[i]])), out = [];
      const one = k => { const m = M.get(k), t = T.get(k), o = B.get(k); if (m && t) return wlMerge(o, m, t); if (m) return !o || !wlEq(o, m) ? m : null; return !o || !wlEq(o, t) ? t : null; };
      kt.forEach(k => { const v = one(k); if (v) out.push(v); }); km.forEach(k => { if (!T.has(k)) { const v = one(k); if (v) out.push(v); } });
      return out;
    }
  }
  return mine;
}
/** Deja `cur` igual que `next` sin cambiar los objetos que ya existen (hay pantallas abiertas que los usan). */
function wlPatch(cur, next) {
  if (Array.isArray(cur)) {
    const kc = wlKeys(cur), kn = wlKeys(next), had = kc && kn ? new Map(kc.map((k, i) => [k, cur[i]])) : null;
    const list = next.map((x, i) => { const o = had ? had.get(kn[i]) : cur[i]; return wlEq(o, x) ? o : had && o ? wlPatch(o, x) : wlCopy(x); });
    cur.splice(0, cur.length, ...list); return cur;
  }
  Object.keys(cur).forEach(k => { if (next[k] === undefined) delete cur[k]; });
  Object.keys(next).forEach(k => { const a = cur[k], b = next[k]; if (wlEq(a, b)) return; cur[k] = (wlObj(a) && wlObj(b)) || (Array.isArray(a) && Array.isArray(b)) ? wlPatch(a, b) : wlCopy(b); });
  return cur;
}
const wlValid = d => wlObj(d) && wlObj(d.profile) && wlObj(d.days) && Array.isArray(d.lifts) && Array.isArray(d.sessions);
/** Una falla nunca debe vaciar el teléfono: si de golpe falta más de la mitad de tus series, no se acepta. */
const wlUnsafe = (cur, next) => (cur.lifts.length > 20 && next.lifts.length < cur.lifts.length / 2) || (Object.keys(cur.days).length > 10 && Object.keys(next.days).length < Object.keys(cur.days).length / 2);

/* ---------- Común ---------- */
const WL = { on: false, rev: Date.now(), hash: '', pc: false, undo: false, off: 0, busy: false, timer: 0, bad: false, dirty: false, sheet: false, fails: 0 };
const wlWeb = window.FIERRO_WEB && !window.FIERRO_WEB.dead ? window.FIERRO_WEB : null;
const wlNow = () => JSON.parse(JSON.stringify(DB));
/** Repinta cuando no estorba: nunca encima de una ventana abierta ni mientras escribes. */
function wlPaint() {
  clearTimeout(WL.paint);
  const a = document.activeElement, typing = a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName) && a.closest('section.view'), modal = $('#modal-bg').classList.contains('open') && !$('#wl-sheet');
  if (typing || modal) { WL.paint = setTimeout(wlPaint, 700); return; }
  registerCustomExercises(); applyTheme(); if (!DB.active) document.body.classList.remove('in-session');
  keepScroll(() => render(currentTab));
}
function wlApply(next) { const act = DB.active; wlPatch(DB, next); if (act && !DB.active) { stopRest(); keepScreenOn(false); } WL.mute = true; saveData(); flushSave(); WL.mute = false; wlPaint(); }

/* ---------- En el teléfono ---------- */
const wlCan = () => !!(bridge && bridge.wlStart);
const wlInfo = () => { try { return JSON.parse(bridge.wlInfo()); } catch (e) { return { on: false }; } };
function wlTouch() { const h = nbHash(localStorage.getItem(KEY) || ''); if (h !== WL.hash) { WL.hash = h; WL.rev++; try { bridge.wlRev(WL.rev); } catch (e) {} } return WL.rev; }
/** Copia de antes de conectar, en IndexedDB (localStorage no alcanza para dos). */
const wlBox = (mode, fn) => new Promise((ok, ko) => { const r = indexedDB.open('fierro-enlace', 1); r.onupgradeneeded = () => r.result.createObjectStore('c'); r.onerror = () => ko(r.error); r.onsuccess = () => { const d = r.result, t = d.transaction('c', mode), q = fn(t.objectStore('c')); t.oncomplete = () => { d.close(); ok(q && q.result); }; t.onerror = () => { d.close(); ko(t.error); }; }; });
async function wlDo(m) {
  if (m.op === 'get') { flushSave(); return { rev: wlTouch(), data: DB }; }
  if (m.op === 'put') {
    flushSave(); if (m.rev !== wlTouch()) return { conflict: true };
    if (!wlValid(m.data) || wlUnsafe(DB, m.data)) return { err: 'unsafe' };
    if (!WL.undo) { const snap = JSON.stringify(DB); try { await wlBox('readwrite', s => s.put({ at: Date.now(), json: snap }, 'antes')); WL.undo = true; } catch (e) { return { err: 'copia' }; } flushSave(); if (m.rev !== wlTouch()) return { conflict: true }; }
    wlApply(m.data); return { rev: wlTouch() };
  }
  if (m.op === 'photos') return { photos: await photoStore.all() };
  if (m.op === 'pput' && m.photo && m.photo.id) { await photoStore.put(m.photo); photoCache = await photoStore.all(); wlPaint(); return { ok: 1 }; }
  if (m.op === 'pdel') { await photoStore.del(m.id); photoCache = await photoStore.all(); wlPaint(); return { ok: 1 }; }
  return { err: 'op' };
}
/** La llama el servidor: hay una petición esperando. */
window.wlCall = async id => { let out; try { out = await wlDo(JSON.parse(bridge.wlTake(id))); } catch (e) { console.error(e); out = { err: 'phone' }; } bridge.wlReply(id, JSON.stringify(out)); };
window.wlSeen = why => { const i = wlInfo(); if (why === 'in') { toast('Computadora conectada'); vibrate(60); } WL.pc = i.pcs > 0; if ($('#wl-sheet')) openWebLink(); if (currentTab === 'more') wlPaint(); };
function wlStart() {
  const i = JSON.parse(bridge.wlStart()); if (!i.on) return i;
  WL.on = true; WL.undo = false; wlTouch(); bridge.wlRev(WL.rev); keepScreenOn(true); WL.off = Date.now();
  clearInterval(WL.timer); WL.timer = setInterval(() => { const n = wlInfo(); if (n.seen >= 0 && n.seen < 60) WL.off = Date.now(); if (!n.on) wlStop(); else if (Date.now() - WL.off > 18e5) { wlStop(); toast('Cerré la conexión con tu computadora: 30 minutos sin usarse'); } }, 20000);
  return i;
}
function wlStop() { WL.on = false; WL.pc = false; clearInterval(WL.timer); try { bridge.wlStop(); } catch (e) {} keepScreenOn(!!activeSession()); if ($('#wl-sheet')) openWebLink(true); if (currentTab === 'more') wlPaint(); }
async function wlUndo() {
  let c; try { c = await wlBox('readonly', s => s.get('antes')); } catch (e) {} if (!c) { toast('No hay nada que deshacer'); return; }
  if (!confirm(`Tus datos regresan a como estaban antes de conectar la computadora (${new Date(c.at).toLocaleTimeString('es-MX', { hour: 'numeric', minute: '2-digit' })}). También se quita lo que hayas anotado en el teléfono desde entonces. ¿Seguro?`)) return;
  wlApply(JSON.parse(c.json)); wlTouch(); toast('Listo, quedó como antes');
}
function openWebLink(idle) {
  let i = wlCan() ? wlInfo() : { on: false }; if (!i.on && idle !== true && wlCan()) i = wlStart();
  const seen = i.on && i.pcs > 0, live = seen && i.seen >= 0 && i.seen < 45, head = t => `<h3 style="margin:0 44px 4px 0">${t}</h3>`;
  const body = !wlCan() ? `${head('En tu computadora')}<p class="small">Se enciende desde la app de Android: Perfil → En tu computadora.</p>`
    : i.err === 'wifi' ? `${head('Falta el Wi-Fi')}<p class="small">Conecta este teléfono a la misma red Wi-Fi que tu computadora. Si no hay red, comparte internet desde el teléfono y conecta ahí la computadora.</p><button class="block" id="wl-try">Volver a intentar</button>`
    : !i.on ? `${head('En tu computadora')}<p class="small">${i.err ? 'No pude abrir la conexión. Cierra FIERRO, ábrelo y prueba otra vez.' : 'La conexión está cerrada.'}</p><button class="block" id="wl-try">Conectar</button>`
    : `${head(seen ? 'Computadora conectada' : 'Abre FIERRO en tu computadora')}
      ${seen ? `<div class="rq-box">${ico('monitor', 20)}<span><b>${esc(i.agent)}</b><small>${live ? 'Conectada. Lo que anotes en un lado sale en el otro.' : 'Sin actividad por ahora. Vuelve a esa pestaña y se conecta sola.'}</small></span></div><details class="fr-alt"><summary>Conectar otra</summary>` : ''}
      <ol class="wl-steps"><li>Conecta la computadora a <b>la misma red Wi-Fi</b> que este teléfono.</li><li>Abre Chrome, Edge, Safari o Firefox y escribe:<b class="wl-big">${esc(i.ip)}:${i.port}</b></li><li>Pon este código:<b class="wl-big wl-code">${i.code.slice(0, 3)} ${i.code.slice(3)}</b></li></ol>${seen ? '</details>' : ''}
      <p class="small muted">Deja FIERRO abierto en el teléfono. Úsalo en tu Wi-Fi de casa o de confianza: en una red pública alguien podría ver tus datos.</p>
      ${WL.undo ? '<button class="linkish" id="wl-undo">Deshacer los cambios de la computadora</button>' : ''}
      <button class="secondary block" id="wl-stop">Desconectar</button>`;
  openModal(`<div id="wl-sheet">${body}<button class="ghost block" id="wl-x">Cerrar</button></div>`, m => {
    const on = (id, f) => { const b = $('#' + id, m); if (b) b.onclick = f; };
    on('wl-x', () => closeModal()); on('wl-try', () => openWebLink()); on('wl-undo', wlUndo); on('wl-stop', () => { wlStop(); toast('Computadora desconectada'); });
  });
}

/* ---------- En la computadora ---------- */
async function wlRpc(m) {
  const r = await fetch('/api/rpc', { method: 'POST', headers: { 'X-Fierro': '1' }, body: JSON.stringify(m) });
  if (r.status === 401) { WL.gone = true; throw new Error('login'); } if (!r.ok) throw new Error('http ' + r.status); return r.json();
}
function wlPill(state) {
  if (WL.state === state) return; WL.state = state; let p = $('#wl-pill'); if (!p) { p = document.createElement('div'); p.id = 'wl-pill'; p.setAttribute('role', 'status'); document.body.appendChild(p); }
  p.className = 'wl-pill ' + state; clearTimeout(WL.pt);
  p.innerHTML = state === 'ok' ? `${ico('check', 15)}<span>Conectado con tu teléfono</span>` : state === 'out' ? `<span>Tu teléfono cerró la conexión.</span><button id="wl-in">Entrar de nuevo</button>` : state === 'bad' ? `<span>El teléfono no aceptó estos cambios para proteger tus datos.</span><button id="wl-in">Recargar</button>` : `<span>Sin conexión. Abre FIERRO en tu teléfono: lo que anotes aquí se manda al volver.</span>`;
  const b = $('#wl-in', p); if (b) b.onclick = () => { WL.leave = true; if (state === 'bad') WL.drop = true; location.replace('/'); };
  if (state === 'ok') WL.pt = setTimeout(() => p.classList.add('hide'), 2500);
}
/** Guarda en la pestaña lo que aún no llega al teléfono, por si recargas. */
function wlKeep() {
  try {
    if (WL.drop) { sessionStorage.clear(); return; }
    if (!wlEq(wlNow(), wlWeb.base)) { sessionStorage.setItem(KEY, JSON.stringify(DB)); sessionStorage.setItem('wl.base', JSON.stringify({ rev: wlWeb.rev, data: wlWeb.base })); } else { sessionStorage.removeItem('wl.base'); sessionStorage.removeItem(KEY); }
  } catch (e) {}
}
async function wlSync() {
  if (WL.busy || WL.gone || WL.bad) { WL.again = true; return; } WL.busy = true; clearTimeout(WL.t);
  try {
    for (let k = 0; k < 6; k++) {
      WL.again = false; const mine = wlNow(); let far = wlWeb.base, rev = wlWeb.rev;
      if (WL.far !== rev || wlEq(mine, wlWeb.base) === false || k) { const g = await wlRpc({ op: 'get' }); if (!g.data) throw new Error('get'); far = g.data; rev = g.rev; }
      const next = wlMerge(wlWeb.base, mine, far);
      if (!wlEq(next, far)) { const p = await wlRpc({ op: 'put', rev, data: next }); if (p.conflict) continue; if (p.err === 'unsafe') { WL.bad = true; wlPill('bad'); return; } if (p.rev == null) throw new Error('put'); rev = p.rev; }
      wlWeb.base = wlCopy(next); wlWeb.rev = WL.far = rev;
      const now = wlNow(), last = wlEq(now, mine) ? next : wlMerge(mine, now, next);   // lo que anotaste mientras viajaba
      if (!wlEq(now, last)) wlApply(last);
      WL.dirty = !wlEq(wlNow(), wlWeb.base); if (!WL.dirty && !WL.again) break;
    }
    WL.fails = 0; wlPill('ok');
  } catch (e) { WL.fails++; if (WL.gone) wlPill('out'); else { if (WL.fails > 1) wlPill('off'); WL.t = setTimeout(wlSync, Math.min(8000, 1500 * WL.fails)); } }
  finally { WL.busy = false; }
  if (WL.again && !WL.fails) wlSoon();
}
function wlSoon() { if (WL.gone || WL.bad) return; clearTimeout(WL.t); WL.t = setTimeout(wlSync, 500); }
/** Espera avisos del teléfono; con la pestaña escondida descansa (y el teléfono puede cerrar solo). */
async function wlListen() {
  for (;;) {
    if (WL.gone) return; if (document.hidden) { await new Promise(r => document.addEventListener('visibilitychange', r, { once: true })); continue; }
    try { const r = await fetch('/api/wait?v=' + wlWeb.rev); if (r.status === 401) { WL.gone = true; wlPill('out'); return; } const j = await r.json(); if (j.rev !== wlWeb.rev) { WL.far = -1; await wlSync(); if (WL.busy) await new Promise(r => setTimeout(r, 400)); } }
    catch (e) { WL.far = -1; if (!WL.busy) { WL.fails = Math.max(1, WL.fails); wlSync(); } await new Promise(r => setTimeout(r, 3000)); }
  }
}

window.addEventListener('load', () => {
  if (window.FIERRO_WEB && window.FIERRO_WEB.dead) return;
  const ks = keepScreenOn; keepScreenOn = on => ks(on || WL.on);
  const rm = renderMore; renderMore = function () {
    const r = rm.apply(this, arguments);
    try {
      const m = $('#pf-menu'); if (m && !$('#wl-row', m)) {
        const st = wlWeb ? 'Conectada con tu teléfono' : WL.on ? (WL.pc ? 'Conectada' : 'Esperando a tu computadora') : 'Tus mismos datos en pantalla grande, por Wi-Fi';
        m.insertAdjacentHTML('afterbegin', `<button class="pf-row" id="wl-row">${ico('monitor', 20)}<span class="grow"><b>En tu computadora</b><small>${st}</small></span>${ico('chevron-right', 16)}</button>`);
        $('#wl-row', m).onclick = () => wlWeb ? wlWebSheet() : openWebLink();
      }
    } catch (e) { console.error(e); }
    return r;
  };
  if (!wlWeb) { if (wlCan()) { const fs = flushSave; flushSave = function () { const r = fs.apply(this, arguments); if (WL.on) wlTouch(); return r; }; if (wlInfo().on) wlStop(); } if (currentTab === 'more') render('more'); return; }
  /* Computadora */
  document.body.classList.add('wl-web'); wlWeb.base = wlCopy(wlWeb.base); WL.far = wlWeb.rev;
  Object.assign(photoStore, { all: async () => (await wlRpc({ op: 'photos' })).photos || [], put: p => wlRpc({ op: 'pput', photo: p }), del: id => wlRpc({ op: 'pdel', id }), clear: async () => {} });
  photoStore.all().then(p => { photoCache = p; }).catch(() => {});
  const fs = flushSave; flushSave = function () { if (WL.drop) return; const r = fs.apply(this, arguments); if (WL.mute) return r;   // al salir, Chrome avisa "escondida" después de cerrar: sin esto dejaría una copia
    if (WL.busy) WL.again = true; else { WL.dirty = true; wlSoon(); } return r; };
  window.addEventListener('beforeunload', e => { if (WL.dirty && WL.fails && !WL.leave) e.preventDefault(); });
  window.addEventListener('pagehide', wlKeep);
  wlSync(); wlListen();
});
function wlWebSheet() {
  openModal(`<div id="wl-sheet"><h3 style="margin:0 44px 4px 0">En tu computadora</h3><p class="small">Todo lo que ves y anotas aquí vive en tu teléfono. Al cerrar esta pestaña no queda nada guardado en la computadora.</p><button class="secondary block" id="wl-bye">Desconectar esta computadora</button><button class="ghost block" id="wl-x">Cerrar</button></div>`, m => {
    $('#wl-x', m).onclick = () => closeModal();
    $('#wl-bye', m).onclick = async () => { await wlSync(); if (WL.dirty && !confirm('Hay cambios que todavía no llegan a tu teléfono y se van a perder. ¿Desconectar?')) return; WL.leave = WL.drop = true; try { await fetch('/api/logout', { method: 'POST', headers: { 'X-Fierro': '1' } }); } catch (e) {} location.replace('/'); };
  });
}
ICONS_L.monitor = ICONS_L.monitor || '<rect width="20" height="14" x="2" y="3" rx="2"/> <path d="M8 21h8"/> <path d="M12 17v4"/>';   // Lucide, licencia ISC
