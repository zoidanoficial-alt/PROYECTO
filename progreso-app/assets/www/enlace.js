'use strict';
/* =====================================================================
 *  59.0 · FIERRO EN TU COMPUTADORA (por Wi-Fi, como WhatsApp Web)
 *  El teléfono abre la página en tu red (WebLink.java) y la computadora entra con un código.
 *  Los datos viven en el teléfono. Los dos lados pueden anotar a la vez: se juntan comparando contra la última
 *  copia en la que estaban iguales (fusión de tres vías), así ni un cambio ni un borrado se pierde.
 *  Al recibir, los objetos se actualizan en su lugar: puedes tener un entreno abierto y no se rompe.
 *  Antes del primer cambio que llega de la computadora se guarda una copia, para poder deshacer todo.
 *  60.0 · Sin depender uno del otro: la computadora recordada y la versión HTML guardan su propia copia y siguen
 *  funcionando sin el teléfono. Al encontrarse se juntan. El teléfono contesta en segundo plano (LinkService) y se
 *  conecta solo al abrir la app. Cada copia guarda con qué base se comparó por última vez ("wl.sv"): si esa base no
 *  está, se junta todo sin borrar nada.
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
const wlWeb = window.FIERRO_WEB && !window.FIERRO_WEB.dead ? window.FIERRO_WEB : null;   // página servida por el teléfono
const wlHtml = !bridge && !window.FIERRO_WEB;                                                // versión HTML: vive sola y se conecta si la enlazas
/** W: la conexión de esta computadora. url '' = misma dirección; token solo en la versión HTML. */
let W = null; const WL_PC = 'fierro.pc';
const wlPc = () => { try { return JSON.parse(localStorage.getItem(WL_PC)); } catch (e) { return null; } };
const wlNow = () => JSON.parse(JSON.stringify(DB));
/** Repinta cuando no estorba: nunca encima de una ventana abierta ni mientras escribes. */
function wlPaint() {
  clearTimeout(WL.paint);
  const a = document.activeElement, typing = a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName) && a.closest('section.view'), modal = $('#modal-bg').classList.contains('open') && !$('#wl-sheet');
  if (typing || modal) { WL.paint = setTimeout(wlPaint, 700); return; }
  registerCustomExercises(); applyTheme(); if (!DB.active) document.body.classList.remove('in-session');
  keepScroll(() => render(currentTab)); const h = $('#hdr-title'); if (currentTab === 'home' && h) h.innerHTML = DB.profile.name ? `<span class="hi">${esc(greeting())},</span><b>${esc(DB.profile.name)}</b>` : esc(greeting());
}
function wlApply(next) { const act = DB.active; wlPatch(DB, next); if (act && !DB.active) { stopRest(); keepScreenOn(false); } WL.mute = true; saveData(); flushSave(); WL.mute = false; wlPaint(); }

/* ---------- En el teléfono ---------- */
const wlCan = () => !!(bridge && bridge.wlStart);
const wlInfo = () => { try { return JSON.parse(bridge.wlInfo()); } catch (e) { return { on: false }; } };
function wlTouch() { const h = nbHash(localStorage.getItem(KEY) || '') + ':' + (WL.pv || 0); if (h !== WL.hash) { WL.hash = h; WL.rev++; try { bridge.wlRev(WL.rev); } catch (e) {} } return WL.rev; }
/** Copias grandes, en IndexedDB (localStorage no alcanza para dos). */
const wlBox = (mode, fn) => new Promise((ok, ko) => { const r = indexedDB.open('fierro-enlace', 1); r.onupgradeneeded = () => r.result.createObjectStore('c'); r.onerror = () => ko(r.error); r.onsuccess = () => { const d = r.result, t = d.transaction('c', mode), q = fn(t.objectStore('c')); t.oncomplete = () => { d.close(); ok(q && q.result); }; t.onerror = () => { d.close(); ko(t.error); }; }; });
async function wlDo(m) {
  if (m.op === 'get') { flushSave(); return { rev: wlTouch(), data: DB, pv: WL.pv || 0 }; }
  if (m.op === 'put') {
    flushSave(); if (m.rev !== wlTouch()) return { conflict: true };
    if (!wlValid(m.data) || wlUnsafe(DB, m.data)) return { err: 'unsafe' };
    if (!WL.undo) { const snap = JSON.stringify(DB); try { await wlBox('readwrite', s => s.put({ at: Date.now(), json: snap }, 'antes')); WL.undo = true; } catch (e) { return { err: 'copia' }; } flushSave(); if (m.rev !== wlTouch()) return { conflict: true }; }
    wlApply(m.data); return { rev: wlTouch() };
  }
  if (m.op === 'photos') return { photos: await photoStore.all() };
  if (m.op === 'pids') return { ids: (await photoStore.all()).map(p => p.id) };
  if (m.op === 'pget') return { photo: (await photoStore.all()).find(p => p.id === m.id) || null };
  if (m.op === 'pput' && m.photo && m.photo.id) { await photoStore.put(m.photo); photoCache = await photoStore.all(); wlPaint(); return { ok: 1 }; }
  if (m.op === 'pdel') { await photoStore.del(m.id); photoCache = await photoStore.all(); wlPaint(); return { ok: 1 }; }
  return { err: 'op' };
}
/** La llama el servidor: hay una petición esperando. */
window.wlCall = async id => { let out; try { out = await wlDo(JSON.parse(bridge.wlTake(id))); } catch (e) { console.error(e); out = { err: 'phone' }; } bridge.wlReply(id, JSON.stringify(out)); };
window.wlSeen = why => { if (why === 'in') { toast('Computadora conectada'); vibrate(60); } if (why === 'lock') toast('Cerré el código: hubo demasiados intentos'); if ($('#wl-sheet')) openWebLink(why === 'lock'); if (currentTab === 'more') wlPaint(); };
function wlStart() {
  const i = JSON.parse(bridge.wlStart()); if (!i.on) return i;
  if (!WL.on) { WL.on = true; WL.undo = false; wlTouch(); bridge.wlRev(WL.rev); }
  return i;
}
function wlStop() { WL.on = false; try { bridge.wlStop(); } catch (e) {} if ($('#wl-sheet')) openWebLink(true); if (currentTab === 'more') wlPaint(); }
/** Al abrir la app o volver a ella: si ya hay una computadora recordada, se conecta sola. */
function wlAuto() { try { const i = wlInfo(); if (i.on) { WL.on = true; return; } WL.on = false; if (i.known > 0 && localStorage.getItem('fierro.enlace') !== 'off') wlStart(); } catch (e) { console.error(e); } }
async function wlUndo() {
  let c; try { c = await wlBox('readonly', s => s.get('antes')); } catch (e) {} if (!c) { toast('No hay nada que deshacer'); return; }
  if (!confirm(`Tus datos regresan a como estaban antes de que la computadora mandara cambios (${new Date(c.at).toLocaleString('es-MX', { weekday: 'long', hour: 'numeric', minute: '2-digit' })}). También se quita lo que hayas anotado en el teléfono desde entonces. ¿Seguro?`)) return;
  wlApply(JSON.parse(c.json)); wlTouch(); toast('Listo, quedó como antes');
}
function openWebLink(idle) {
  let i = wlCan() ? wlInfo() : { on: false }; if (idle !== true && wlCan()) { if (!i.on) { localStorage.setItem('fierro.enlace', 'on'); i = wlStart(); } if (i.on) i = JSON.parse(bridge.wlPair(true)); }
  const live = i.on && i.seen >= 0 && i.seen < 45, has = i.on && (i.known > 0 || i.pcs > 0), head = t => `<h3 style="margin:0 44px 4px 0">${t}</h3>`;
  const body = i.err === 'wifi' ? `${head('Falta el Wi-Fi')}<p class="small">Conecta este teléfono a la misma red Wi-Fi que tu computadora. Si no hay red, comparte internet desde el teléfono y conecta ahí la computadora.</p><button class="block" id="wl-try">Volver a intentar</button>`
    : !i.on ? `${head('En tu computadora')}<p class="small">${i.err ? 'No pude abrir la conexión. Cierra FIERRO, ábrelo y prueba otra vez.' : 'La conexión está cerrada.'}</p><button class="block" id="wl-try">Conectar</button>`
    : `${head(has ? 'Tu computadora' : 'Abre FIERRO en tu computadora')}
      ${has ? `<div class="rq-box">${ico('monitor', 20)}<span><b>${live ? 'Conectada ahora' : 'Recordada'}${i.agent && live ? ': ' + esc(i.agent) : ''}</b><small>${live ? 'Lo que anotes en un lado sale en el otro, aunque salgas de FIERRO.' : 'La página funciona aunque no esté este teléfono. Al encontrarse en el mismo Wi-Fi, se ponen al día solos.'}</small></span></div><details class="fr-alt"><summary>Conectar otra</summary>` : ''}
      <ol class="wl-steps"><li>Conecta la computadora a <b>la misma red Wi-Fi</b> que este teléfono.</li><li>Abre el navegador y escribe esto (o ponlo en tu página HTML: Perfil → Conectar con mi teléfono):<b class="wl-big">${esc(i.ip)}:${i.port}</b></li><li>Pon este código:<b class="wl-big wl-code">${i.code ? i.code.slice(0, 3) + ' ' + i.code.slice(3) : '···'}</b></li></ol>${has ? '</details>' : ''}
      <p class="small muted">Úsalo en tu Wi-Fi de casa o de confianza: en una red pública alguien podría ver tus datos.</p>
      ${WL.undo ? '<button class="linkish" id="wl-undo">Deshacer los cambios de la computadora</button>' : ''}
      <button class="secondary block" id="wl-stop">Desconectar</button>${i.known > 0 ? '<button class="ghost block" id="wl-forget">Olvidar mis computadoras</button>' : ''}`;
  openModal(`<div id="wl-sheet">${body}<button class="ghost block" id="wl-x">Cerrar</button></div>`, m => {
    const on = (id, f) => { const b = $('#' + id, m); if (b) b.onclick = f; };
    on('wl-x', () => closeModal()); on('wl-try', () => openWebLink()); on('wl-undo', wlUndo); on('wl-stop', () => { localStorage.setItem('fierro.enlace', 'off'); wlStop(); toast('Computadora desconectada'); });
    on('wl-forget', () => { if (confirm('Para volver a entrar, cada computadora va a necesitar un código nuevo. ¿Olvidarlas?')) { bridge.wlForget(); openWebLink(); } });
  });
}

/* ---------- En la computadora ---------- */
const wlHead = x => Object.assign({ 'X-Fierro': '1' }, W && W.token ? { 'X-Token': W.token } : {}, x || {});
/** fetch con límite: una dirección que ya no existe puede tardar minutos en fallar. */
async function wlNet(path, o, ms, url) { const c = new AbortController(), t = setTimeout(() => c.abort(), ms); try { return await fetch((url != null ? url : W.url) + path, Object.assign({ signal: c.signal, cache: 'no-store' }, o)); } finally { clearTimeout(t); } }
async function wlRpc(m) {
  const r = await wlNet('/api/rpc', { method: 'POST', headers: wlHead(), body: JSON.stringify(m) }, 25000);
  if (r.status === 401) { WL.gone = true; throw new Error('login'); } if (!r.ok) throw new Error('http ' + r.status); return r.json();
}
function wlPill(state) {
  if (WL.state === state) return; WL.state = state; let p = $('#wl-pill'); if (!p) { p = document.createElement('div'); p.id = 'wl-pill'; p.setAttribute('role', 'status'); document.body.appendChild(p); }
  p.className = 'wl-pill ' + state; clearTimeout(WL.pt);
  p.innerHTML = state === 'ok' ? `${ico('check', 15)}<span>Al día con tu teléfono</span>` : state === 'out' ? `<span>Esta computadora ya no tiene permiso.</span><button id="wl-in">Conectar de nuevo</button>`
    : state === 'bad' ? `<span>El teléfono no aceptó estos cambios para proteger tus datos.</span><button id="wl-in">Recargar</button>` : state === 'ask' ? `<span>Tu teléfono y esta página tienen cantidades muy distintas de datos.</span><button id="wl-in">Revisar</button>`
    : W && W.keep ? `<span>Tu teléfono no está a la mano. Sigue normal: lo que hagas se guarda aquí y se pasa solo.</span>` : `<span>Sin conexión. Abre FIERRO en tu teléfono: lo que anotes aquí se manda al volver.</span>`;
  const b = $('#wl-in', p); if (b) b.onclick = () => state === 'ask' || (state === 'bad' && W.keep) ? wlAsk() : wlHtml ? openPcLink() : (WL.leave = true, WL.drop = state === 'bad' && !W.keep, location.replace('/'));
  if (state === 'ok') WL.pt = setTimeout(() => p.classList.add('hide'), 2500); if (state === 'off' && W && W.keep) WL.pt = setTimeout(() => p.classList.add('hide'), 7000);
  if (currentTab === 'more') wlPaint();
}
/** Computadora no recordada: guarda en la pestaña lo que aún no llega, por si recargas. */
function wlKeep() {
  try {
    if (WL.drop) { sessionStorage.clear(); return; } if (!W || W.keep) return;
    if (!wlEq(wlNow(), W.base)) { sessionStorage.setItem(KEY, JSON.stringify(DB)); sessionStorage.setItem('wl.base', JSON.stringify({ rev: W.rev, data: W.base })); } else { sessionStorage.removeItem('wl.base'); sessionStorage.removeItem(KEY); }
  } catch (e) {}
}
/** Recuerda la base contra la que esta copia ya está comparada. Primero la base, luego los datos con su marca: si se corta a la mitad, la marca vieja sigue siendo correcta. */
async function wlBase(data, rev) {
  W.base = wlCopy(data); W.rev = WL.far = rev; if (!W.keep) return; const id = 'b:' + Date.now() + uid();
  try { await wlBox('readwrite', s => s.put({ rev, data: W.base }, id)); W.sv = id; WL.mute = true; flushSave(); WL.mute = false; const K = await wlBox('readonly', s => s.getAllKeys()); const old = K.filter(k => String(k).startsWith('b:')).sort().slice(0, -3); if (old.length) await wlBox('readwrite', s => { old.forEach(k => s.delete(k)); }); } catch (e) { console.error(e); }
}
async function wlSync() {
  if (!W || WL.busy || WL.gone || WL.bad || WL.asking) { WL.again = true; return; } WL.busy = true; clearTimeout(WL.t);
  try {
    for (let k = 0; k < 6; k++) {
      WL.again = false; const mine = wlNow(); let far = W.base, rev = W.rev;
      if (!W.base || WL.far !== rev || !wlEq(mine, W.base) || k) { const g = await wlRpc({ op: 'get' }); if (!g.data) throw new Error('get'); far = g.data; rev = g.rev; if (g.pv !== WL.pv) { WL.pv = g.pv; WL.ph = true; } }
      const next = W.base ? wlMerge(W.base, mine, far) : wlMerge({}, far, mine);   // sin base no hay forma de saber qué se borró: se junta todo y manda el teléfono
      if (wlUnsafe(mine, next)) { WL.asking = true; wlPill('ask'); return; }
      if (!wlEq(next, far)) { const p = await wlRpc({ op: 'put', rev, data: next }); if (p.conflict) continue; if (p.err === 'unsafe') { WL.bad = true; wlPill('bad'); return; } if (p.rev == null) throw new Error('put'); rev = p.rev; }
      const now = wlNow(), last = wlEq(now, mine) ? next : wlMerge(mine, now, next);   // lo que anotaste mientras viajaba
      if (!wlEq(now, last)) wlApply(last);
      if (!wlEq(W.base, next) || W.rev !== rev) await wlBase(next, rev);
      WL.dirty = !wlEq(wlNow(), W.base); if (!WL.dirty && !WL.again) break;
    }
    WL.fails = 0; WL.lost = 0; wlPill('ok'); if (WL.ph && W.keep) wlPhotos();
  } catch (e) { WL.fails++; if (WL.gone) wlPill('out'); else { if (WL.fails > 1) wlPill('off'); clearTimeout(WL.t); WL.t = setTimeout(wlSync, Math.min(15000, 1500 * WL.fails)); if (WL.fails % 4 === 3) wlFind(); } }
  finally { WL.busy = false; }
  if (WL.again && !WL.fails) wlSoon();
}
function wlSoon() { if (!W || WL.gone || WL.bad) return; clearTimeout(WL.t); WL.t = setTimeout(wlSync, 500); }
/** Espera avisos del teléfono; con la pestaña escondida descansa. */
async function wlListen(me) {
  for (;;) {
    if (W !== me || WL.gone) return; if (document.hidden) { await new Promise(r => document.addEventListener('visibilitychange', r, { once: true })); WL.fails = 0; wlSoon(); continue; }
    if (WL.fails || W.rev < 0) { await new Promise(r => setTimeout(r, 1500)); continue; }
    try { const r = await wlNet('/api/wait?v=' + W.rev, { headers: wlHead() }, 30000); if (r.status === 401) { WL.gone = true; wlPill('out'); return; } const j = await r.json(); if (j.rev !== W.rev) { WL.far = -1; await wlSync(); if (WL.busy || WL.asking || WL.bad) await new Promise(r => setTimeout(r, 1000)); } }
    catch (e) { WL.far = -1; if (!WL.busy) { WL.fails = Math.max(1, WL.fails); wlSync(); } await new Promise(r => setTimeout(r, 1500)); }
  }
}
/** Fotos (solo en la copia que se queda): mismas reglas, por id. */
async function wlPhotos() {
  if (WL.phb) return; WL.phb = true; WL.ph = false;
  try {
    const far = (await wlRpc({ op: 'pids' })).ids, mine = await wlOwn.all(), M = new Set(mine.map(p => p.id)), F = new Set(far), B = new Set((await wlBox('readonly', s => s.get('fotos'))) || []); let ch = false;
    for (const id of far) if (!M.has(id)) { if (B.has(id)) { await wlRpc({ op: 'pdel', id }); F.delete(id); } else { const p = (await wlRpc({ op: 'pget', id })).photo; if (p) { await wlOwn.put(p); ch = true; } } }
    for (const p of mine) if (!F.has(p.id)) { if (B.has(p.id)) { await wlOwn.del(p.id); ch = true; } else { await wlRpc({ op: 'pput', photo: p }); } }
    const ids = (await wlOwn.all()).map(p => p.id); await wlBox('readwrite', s => s.put(ids, 'fotos')); if (ch) { photoCache = await wlOwn.all(); wlPaint(); }
  } catch (e) { WL.ph = true; } finally { WL.phb = false; }
}
let wlOwn = null;   // las fotos de esta computadora
/** El teléfono pudo cambiar de dirección: se busca en la misma red (solo la versión HTML puede cambiar de dirección). */
async function wlFind() {
  if (!W || !W.url || WL.finding || Date.now() - (WL.lost || 0) < 60000) return; WL.finding = true; WL.lost = Date.now();
  try {
    const m = /^http:\/\/(\d+\.\d+\.\d+)\.(\d+):(\d+)$/.exec(W.url); if (!m) return; const me = W, ips = []; for (let d = 1; d < 255; d++) if (d !== Number(m[2])) ips.push(d); ips.sort((a, b) => Math.abs(a - m[2]) - Math.abs(b - m[2]));
    for (let i = 0; i < ips.length && W === me && WL.fails; i += 32) {
      const hit = (await Promise.all(ips.slice(i, i + 32).map(async d => { const u = `http://${m[1]}.${d}:${m[3]}`; try { const j = await (await wlNet('/api/ping', {}, 1500, u)).json(); return j.app === 'fierro' && j.id === W.id ? u : null; } catch (e) { return null; } }))).find(Boolean);
      if (hit) { W.url = hit; const c = wlPc(); c.url = hit; localStorage.setItem(WL_PC, JSON.stringify(c)); WL.fails = 0; wlSoon(); return; }
    }
  } finally { WL.finding = false; }
}
/** De golpe falta más de la mitad en un lado: decide la persona, nunca la app. */
function wlAsk() {
  openModal(`<div id="wl-sheet"><h3 style="margin:0 44px 6px 0">¿Con qué datos te quedas?</h3><p class="small">Tu teléfono y esta página tienen cantidades muy distintas de datos. Pasa con un teléfono nuevo o si borraste muchas cosas en un lado. Por seguridad no toqué nada.</p><button class="block" id="wa-up">Juntar los dos</button><button class="secondary block" id="wa-dn" style="margin-top:8px">Quedarme con los del teléfono</button><button class="ghost block" id="wl-x">Decidir después</button></div>`, m => {
    $('#wl-x', m).onclick = () => closeModal();
    $('#wa-up', m).onclick = () => { closeModal(); WL.asking = WL.bad = false; W.base = null; W.sv = null; wlSync(); };
    $('#wa-dn', m).onclick = async () => { if (!confirm('Se quita de esta página lo que tu teléfono no tiene. ¿Seguro?')) return; closeModal(); try { const g = await wlRpc({ op: 'get' }); wlApply(g.data); await wlBase(g.data, g.rev); WL.asking = WL.bad = false; wlSync(); } catch (e) { toast('No alcanzo a tu teléfono. Intenta de nuevo.'); } };
  });
}

/* ---------- Conectar la versión HTML ---------- */
const wlHasOwn = () => DB.lifts.length > 0 || DB.sessions.length > 0 || DB.measures.length > 0 || Object.keys(DB.days).some(d => (DB.days[d].meals || []).length) || weightEntries().length > 1;
async function wlEnter(addr, code) {
  const a = String(addr).trim().replace(/^https?:\/\//, '').replace(/\/.*$/, ''), url = 'http://' + (a.includes(':') ? a : a + ':8420'); if (!/^http:\/\/[\w.-]+:\d+$/.test(url)) return 'Revisa la dirección: es como 192.168.1.72:8420.';
  let r, j; try { r = await wlNet('/api/login', { method: 'POST', headers: { 'X-Fierro': '1', 'X-Remember': '1' }, body: String(code) }, 7000, url); j = await r.json(); } catch (e) { return 'No encuentro tu teléfono. Revisa la dirección, que los dos usen el mismo Wi-Fi y, si el navegador pide permiso para tu red local, acéptalo.'; }
  if (!r.ok) return j.closed ? 'El código ya se cerró. En tu teléfono abre otra vez Perfil → En tu computadora.' : j.fresh ? 'Fueron varios intentos y el código cambió. Escribe el nuevo.' : 'Ese no es el código. Revísalo en tu teléfono.';
  const old = wlPc(), same = old && old.id === j.id && localStorage.getItem('wl.sv'); W = { url, token: j.token, id: j.id, keep: true, rev: -1, base: null }; WL.gone = WL.bad = WL.asking = false; WL.fails = 0; WL.state = null;
  const save = () => localStorage.setItem(WL_PC, JSON.stringify({ url, token: j.token, id: j.id, keep: 1 }));
  if (same) { save(); await wlLoadBase(); wlGo(); return ''; }
  let g; try { g = await wlRpc({ op: 'get' }); } catch (e) { W = null; return 'Me conecté, pero tu teléfono no contestó. Deja FIERRO abierto e intenta otra vez.'; }
  const join = wlHasOwn() ? await wlChoose() : false; if (join === null) { W = null; return null; }
  localStorage.removeItem('wl.sv'); save(); if (!join) { wlApply(g.data); await wlBase(g.data, g.rev); }
  WL.ph = true; closeModal(true); wlGo(); return '';
}
const wlChoose = () => new Promise(ok => openModal(`<div id="wl-sheet"><h3 style="margin:0 44px 6px 0">Esta página ya tiene datos</h3><p class="small">¿Qué hago con lo que habías anotado aquí?</p><button class="block" id="wc-j">Juntarlo con mi teléfono</button><button class="secondary block" id="wc-p" style="margin-top:8px">Usar solo lo de mi teléfono</button><p class="small muted">Al juntar no se borra nada. Si un dato está en los dos, como tu estatura, se queda el del teléfono.</p><button class="ghost block" id="wc-x">Cancelar</button></div>`, m => {
  $('#wc-j', m).onclick = () => ok(true); $('#wc-p', m).onclick = () => { if (confirm('Se borra de esta página lo que no esté en tu teléfono. ¿Seguro?')) ok(false); }; $('#wc-x', m).onclick = () => { closeModal(); ok(null); };
}));
function openPcLink() {
  const c = wlPc(), on = W && !WL.gone, done = on && WL.state !== 'off';
  if (on) return openModal(`<div id="wl-sheet"><h3 style="margin:0 44px 4px 0">Tu teléfono</h3><div class="rq-box">${ico('smartphone', 20)}<span><b>${done ? 'Al día' : 'No está a la mano'}</b><small>${done ? 'Lo que anotes en un lado sale en el otro.' : 'Sigue usando esta página. Al abrir FIERRO en tu teléfono, con el mismo Wi-Fi, se juntan los cambios.'}</small></span></div><button class="block" id="wl-now" style="margin-top:12px">Buscar ahora</button><button class="secondary block" id="wl-bye" style="margin-top:8px">Desconectar esta computadora</button><button class="ghost block" id="wl-x">Cerrar</button></div>`, m => {
    $('#wl-x', m).onclick = () => closeModal(); $('#wl-now', m).onclick = async () => { WL.fails = 0; WL.lost = 0; WL.state = null; WL.far = -1; await wlSync(); if (WL.fails) { WL.fails = 3; await wlFind(); await wlSync(); } if (WL.state !== 'ok') toast('Todavía no lo encuentro. Abre FIERRO en tu teléfono.'); if ($('#wl-now')) openPcLink(); };
    $('#wl-bye', m).onclick = () => wlBye();
  });
  openModal(`<div id="wl-sheet"><h3 style="margin:0 44px 4px 0">Conectar con mi teléfono</h3><ol class="wl-steps"><li>En tu teléfono abre <b>FIERRO → Perfil → En tu computadora</b>.</li><li>Copia aquí la dirección y el código que ves.</li></ol>
    <label>Dirección<input id="wp-a" placeholder="192.168.1.72:8420" autocomplete="off" value="${esc(c && c.url ? c.url.replace('http://', '') : '')}"></label><label>Código<input id="wp-c" inputmode="numeric" maxlength="7" autocomplete="off" placeholder="000 000"></label>
    <p class="small" id="wp-e" role="alert"></p><button class="block" id="wp-ok">Conectar</button><p class="small muted">Los dos en el mismo Wi-Fi. Después la página funciona aunque el teléfono no esté.</p><button class="ghost block" id="wl-x">Cancelar</button></div>`, m => {
    $('#wl-x', m).onclick = () => { closeModal(); if (!DB.profile.onboarded) openOnboarding(); };
    $('#wp-ok', m).onclick = async e => { const b = e.currentTarget; b.disabled = true; b.textContent = 'Conectando…'; const t = await wlEnter($('#wp-a', m).value, $('#wp-c', m).value); if (t === '') { toast('Conectada con tu teléfono'); showTab('home'); return; } if (t === null || !$('#wp-e')) return; $('#wp-e').textContent = t; b.disabled = false; b.textContent = 'Conectar'; };
  });
}
async function wlBye() {
  if (W && !WL.gone) await wlSync(); if ((WL.dirty || WL.fails) && !confirm(W.keep && wlHtml ? 'No alcanzo a tu teléfono: lo que falte por pasar se queda solo en esta página. ¿Desconectar?' : 'Puede haber cambios que no llegaron a tu teléfono y se van a perder. ¿Desconectar?')) return;
  try { await wlNet('/api/logout', { method: 'POST', headers: wlHead() }, 4000); } catch (e) {}
  if (wlHtml) { W = null; localStorage.removeItem(WL_PC); localStorage.removeItem('wl.sv'); const p = $('#wl-pill'); if (p) p.remove(); WL.state = null; closeModal(); toast('Desconectada. Tus datos siguen en esta página.'); if (currentTab === 'more') wlPaint(); return; }
  WL.leave = WL.drop = true; [KEY, 'wl.sv', WL_PC].forEach(k => localStorage.removeItem(k)); sessionStorage.clear(); try { await wlBox('readwrite', s => s.clear()); await wlOwn.clear(); } catch (e) {} location.replace('/');
}
function wlWebSheet() {
  openModal(`<div id="wl-sheet"><h3 style="margin:0 44px 4px 0">En tu computadora</h3><p class="small">${W.keep ? 'Esta computadora guarda su propia copia y se pone al día con tu teléfono cuando los dos están en el mismo Wi-Fi.' : 'Todo lo que ves y anotas aquí vive en tu teléfono. Al cerrar esta pestaña no queda nada guardado en la computadora.'}</p><button class="secondary block" id="wl-bye">Desconectar${W.keep ? ' y borrar de esta computadora' : ' esta computadora'}</button><button class="ghost block" id="wl-x">Cerrar</button></div>`, m => { $('#wl-x', m).onclick = () => closeModal(); $('#wl-bye', m).onclick = () => wlBye(); });
}
async function wlLoadBase() { W.sv = localStorage.getItem('wl.sv'); let b = null; if (W.sv) try { b = await wlBox('readonly', s => s.get(W.sv)); } catch (e) {} W.base = b ? b.data : null; W.rev = b ? b.rev : -1; }
/** Enciende la sincronización de esta computadora. */
function wlGo() { WL.far = -1; wlSync(); wlListen(W); }

window.addEventListener('load', async () => {
  if (window.FIERRO_WEB && window.FIERRO_WEB.dead) return;
  const rm = renderMore; renderMore = function () {
    const r = rm.apply(this, arguments);
    try {
      const m = $('#pf-menu'); if (m && !$('#wl-row', m)) {
        const i = wlCan() ? wlInfo() : {}, st = wlHtml ? (W ? (WL.state === 'off' ? 'Tu teléfono no está a la mano' : 'Al día con tu teléfono') : 'Tus mismos datos aquí y en tu teléfono') : wlWeb ? (WL.state === 'off' ? 'Tu teléfono no está a la mano' : 'Al día con tu teléfono') : i.on ? (i.seen >= 0 && i.seen < 45 ? 'Conectada' : i.known > 0 ? 'Lista: se conecta sola' : 'Esperando a tu computadora') : 'Tus mismos datos en pantalla grande, por Wi-Fi';
        m.insertAdjacentHTML('afterbegin', `<button class="pf-row" id="wl-row">${ico(wlHtml ? 'smartphone' : 'monitor', 20)}<span class="grow"><b>${wlHtml ? (W ? 'Tu teléfono' : 'Conectar con mi teléfono') : 'En tu computadora'}</b><small>${st}</small></span>${ico('chevron-right', 16)}</button>`);
        $('#wl-row', m).onclick = () => wlHtml ? openPcLink() : wlWeb ? wlWebSheet() : openWebLink();
      }
    } catch (e) { console.error(e); }
    return r;
  };
  if (bridge) {
    if (wlCan()) {
      const fs = flushSave; flushSave = function () { const r = fs.apply(this, arguments); if (WL.on) wlTouch(); return r; };
      ['put', 'del', 'clear'].forEach(k => { const f = photoStore[k]; photoStore[k] = async function () { const r = await f.apply(this, arguments); WL.pv = (WL.pv || 0) + 1; if (WL.on) wlTouch(); return r; }; }); WL.pv = Date.now() % 1e9;
      const cm = closeModal; closeModal = function () { const s = $('#wl-sheet'), r = cm.apply(this, arguments); if (s && !$('#wl-sheet') && WL.on) try { bridge.wlPair(false); } catch (e) {} return r; };   // sin la hoja a la vista no hay código
      document.addEventListener('visibilitychange', () => { if (!document.hidden) { wlAuto(); if (WL.on) wlPaint(); } }); wlAuto();
    }
    if (currentTab === 'more') render('more'); return;
  }
  /* Computadora */
  const fs = flushSave; flushSave = function () { if (WL.drop) return; const r = fs.apply(this, arguments); if (W && W.keep && W.sv) try { localStorage.setItem('wl.sv', W.sv); } catch (e) {} if (WL.mute || !W) return r;   // al salir, Chrome avisa "escondida" después de cerrar: sin WL.drop dejaría una copia
    if (WL.busy) WL.again = true; else { WL.dirty = true; wlSoon(); } return r; };
  wlOwn = Object.assign({}, photoStore);
  if (wlWeb) {
    document.body.classList.add('wl-web'); W = { url: '', keep: wlWeb.keep, rev: wlWeb.rev, base: wlWeb.base ? wlCopy(wlWeb.base) : null };
    if (W.keep) { if (W.base) await wlBase(W.base, W.rev); else await wlLoadBase(); }
    else Object.assign(photoStore, { all: async () => (await wlRpc({ op: 'photos' })).photos || [], put: p => wlRpc({ op: 'pput', photo: p }), del: id => wlRpc({ op: 'pdel', id }), clear: async () => {} });
  } else {
    const c = wlPc(); if (c && c.token) { W = { url: c.url, token: c.token, id: c.id, keep: true, rev: -1, base: null }; await wlLoadBase(); }
    const ob = $('#ob-name'); if (ob && !DB.profile.onboarded) { ob.closest('label').insertAdjacentHTML('beforebegin', '<button class="secondary block" id="ob-link" style="margin-bottom:14px">Ya uso FIERRO en mi teléfono: conectar</button>'); $('#ob-link').onclick = () => { MODAL_LOCK = false; openPcLink(); }; }
  }
  if (!W || W.keep) ['put', 'del'].forEach(k => { photoStore[k] = async function () { const r = await wlOwn[k].apply(this, arguments); if (W) { WL.ph = true; wlSoon(); } return r; }; });
  photoStore.all().then(p => { photoCache = p; }).catch(() => {});
  window.addEventListener('beforeunload', e => { if (W && !W.keep && WL.dirty && WL.fails && !WL.leave) e.preventDefault(); });
  window.addEventListener('pagehide', wlKeep); window.addEventListener('online', () => { WL.fails = 0; wlSoon(); });
  if (W) wlGo(); if (currentTab === 'more') render('more');
});
ICONS_L.monitor = ICONS_L.monitor || '<rect width="20" height="14" x="2" y="3" rx="2"/> <path d="M8 21h8"/> <path d="M12 17v4"/>';   // Lucide, licencia ISC
ICONS_L.smartphone = ICONS_L.smartphone || '<rect width="14" height="20" x="5" y="2" rx="2" ry="2"/> <path d="M12 18h.01"/>';
