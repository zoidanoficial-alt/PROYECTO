'use strict';
/* =====================================================================
 *  46.6 · Respaldo en tu nube.
 *  Eliges (o creas) un archivo en Google Drive, Dropbox, OneDrive… con el
 *  selector de Android. FIERRO lo sobrescribe solo cuando tus datos cambian:
 *  ~1 min después de un cambio y al salir de la app. La app de la nube lo sube.
 *  Sin cuentas ni servidores nuestros: el archivo es tuyo.
 *  Formato: el mismo de "Exportar" (una línea JSON) + salto de línea final.
 *  Así, aunque un proveedor no recorte el archivo al sobrescribirlo, la
 *  primera línea siempre es el respaldo completo.
 *  Seguridad: si conectas un respaldo que ya existe (teléfono nuevo), no se
 *  escribe nada hasta que restaures o confirmes sobrescribirlo.
 * ===================================================================== */

const NB_KEY = 'fierro.nube';
function nbCfg() { try { return JSON.parse(localStorage.getItem(NB_KEY)) || {}; } catch (e) { return {}; } }
function nbSet(p) { const c = Object.assign(nbCfg(), p); try { localStorage.setItem(NB_KEY, JSON.stringify(c)); } catch (e) { /* lleno */ } return c; }
function nbAvail() { return !!(bridge && bridge.bkPick && bridge.bkWrite); }
function nbInfo() { if (!nbAvail()) return null; try { const s = bridge.bkInfo(); return s ? JSON.parse(s) : null; } catch (e) { return null; } }
/** Nombre de la nube según el proveedor; null si el archivo quedó en el propio teléfono. */
function nbHost(h) {
  h = String(h || '');
  if (/google\.android\.apps\.docs/.test(h)) return 'Google Drive';
  if (/dropbox/i.test(h)) return 'Dropbox';
  if (/skydrive|onedrive|microsoft/i.test(h)) return 'OneDrive';
  if (/mega/i.test(h)) return 'MEGA';
  if (/externalstorage|providers\.downloads|providers\.media|^media$|com\.android\.providers/i.test(h)) return null;
  return h || null;
}
function nbHash(s) { let h = 0x811c9dc5; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193); } return (h >>> 0).toString(36) + s.length.toString(36); }
function nbAgo(t) {
  if (!t) return 'nunca'; const m = Math.round((Date.now() - t) / 60000);
  return m < 1 ? 'hace un momento' : m < 60 ? `hace ${m} min` : m < 1440 ? `hace ${Math.round(m / 60)} h` : `hace ${Math.round(m / 1440)} d`;
}
function nbSize(n) { return n > 1e6 ? (n / 1e6).toFixed(1) + ' MB' : Math.max(1, Math.round(n / 1e3)) + ' KB'; }
const NB_ERR = {
  perm: 'Se perdió el permiso sobre el archivo. Vuelve a elegirlo.',
  gone: 'El archivo ya no existe (¿lo borraste o lo moviste?). Elige o crea otro.',
  mode: 'La app de la nube no aceptó la escritura. Prueba con Google Drive.',
  nolink: 'No hay archivo conectado.',
  tiny: 'Pausado: este teléfono casi no tiene datos y el respaldo sí. Restaura primero para no perder nada.'
};
function nbErrText(e) { return NB_ERR[e] || (String(e || '').startsWith('io:') ? 'No se pudo escribir (' + e.slice(3) + '). Se intentará de nuevo.' : 'No se pudo escribir. Se intentará de nuevo.'); }

/** Datos a respaldar: el ciclo menstrual solo si lo autorizaste. */
function nbData(c) {
  if (c.cyc || typeof hasCycleData !== 'function' || !hasCycleData()) return DB;
  const d = JSON.parse(JSON.stringify(DB)); Object.keys(d.days || {}).forEach(k => { delete d.days[k].cyc; }); return d;
}
let NB_BUSY = false, NB_T = 0, NB_PENDING = null;
/** Escribe el respaldo. manual=true lo fuerza aunque no haya cambios. Devuelve '' si salió bien. */
async function nbRun(manual) {
  if (!nbInfo() || NB_BUSY) return null;
  const c = nbCfg(); if (c.hold && !manual) return 'hold';
  NB_BUSY = true;
  try {
    const photos = c.photos !== false ? await photoStore.all() : [];
    const dj = JSON.stringify(nbData(c));
    const sig = [nbHash(dj), photos.length, photos.reduce((a, p) => Math.max(a, p.created || 0), 0), c.photos !== false ? 1 : 0, c.cyc ? 1 : 0].join(':');
    if (!manual && sig === c.sig) return 'same';
    if (!manual && Object.keys(DB.days || {}).length < 2 && (c.size || 0) > 50000) { nbSet({ err: 'tiny', errAt: Date.now() }); return 'tiny'; }
    const payload = '{"app":"miprogreso","version":4,"auto":true,"exportedAt":' + JSON.stringify(new Date().toISOString()) + ',"data":' + dj + (photos.length ? ',"photos":' + JSON.stringify(photos) : '') + '}\n';
    const err = bridge.bkWrite(payload);
    if (err) { nbSet({ err, errAt: Date.now() }); return err; }
    nbSet({ last: Date.now(), sig, size: payload.length, nPhotos: photos.length, err: null, hold: false });
    return '';
  } catch (e) { nbSet({ err: 'io:' + (e && e.name || 'Error'), errAt: Date.now() }); return 'io'; }
  finally { NB_BUSY = false; nbRefresh(); }
}
/** Respaldo ~1 min después del último cambio. */
function nbSoon() { if (!nbAvail()) return; clearTimeout(NB_T); NB_T = setTimeout(() => nbRun(false), 60000); }

/** Restaura desde el texto de un respaldo (mismo formato que Exportar). */
async function nbRestoreText(text) {
  let obj;
  try { obj = JSON.parse(String(text || '').split('\n')[0]); } catch (e) { toast('Ese archivo no es un respaldo de FIERRO válido'); return false; }
  if (!obj || obj.app !== 'miprogreso' || !obj.data) { toast('Ese archivo no es un respaldo de FIERRO'); return false; }
  const nP = (obj.photos || []).length;
  if (!confirm(`Respaldo del ${obj.exportedAt ? obj.exportedAt.slice(0, 10) : '?'}: ${Object.keys(obj.data.days || {}).length} días, ${(obj.data.lifts || []).length} series, ${nP} fotos.\n\nReemplazará los datos de este teléfono. ¿Continuar?`)) return false;
  localStorage.setItem(KEY, JSON.stringify(obj.data));
  DB = loadData(); registerCustomExercises();
  if (obj.photos) { await photoStore.clear(); for (const p of obj.photos) await photoStore.put(p); }
  try { photoCache = await photoStore.all(); } catch (e) { /* sin fotos */ }
  nbSet({ hold: false, sig: null, err: null });
  toast('Respaldo restaurado'); showTab('home');
  return true;
}

/** Respuesta del selector de Android. */
async function nbPicked(name, host) {
  const mode = NB_PENDING; NB_PENDING = null;
  if (!name) {
    if (host === 'perm') toast('Esa app no permite usar el archivo de forma permanente. Prueba con Google Drive.');
    else if (host === 'nopicker') toast('Este teléfono no tiene selector de archivos.');
    nbRefresh(); return;
  }
  nbSet({ name, host, linkedAt: Date.now(), hold: mode === 'open', sig: null, err: null, last: null, size: 0 });
  if (mode === 'open') {
    const t = bridge.bkRead ? bridge.bkRead() : '';
    if (!t) toast('No pude leer el archivo. Queda conectado en pausa.');
    else if (!(await nbRestoreText(t))) toast('Conectado en pausa: no se escribirá nada hasta que restaures o confirmes.');
  } else {
    const e = await nbRun(true);
    toast(e ? nbErrText(e) : 'Respaldo creado' + (nbHost(host) ? ' en ' + nbHost(host) : ''));
  }
  nbRefresh();
}

/* ---------- Tarjeta en Más → Tus datos ---------- */
function nbCardHtml() {
  if (!nbAvail()) return `<h2>Respaldo en tu nube</h2><p class="small muted" style="margin:0">Disponible en la app de Android: guarda una copia automática en tu Google Drive, Dropbox u OneDrive.</p>`;
  const inf = nbInfo(), c = nbCfg();
  if (!inf) return `<h2>Respaldo en tu nube</h2>
    <p class="small" style="margin-top:0">Elige un archivo en <b>Google Drive</b>, Dropbox u OneDrive y FIERRO lo actualiza solo cada vez que cambian tus datos. Si pierdes o cambias de teléfono, lo restauras en segundos.</p>
    <p class="small muted">Es tu cuenta y tu archivo: no pasa por ningún servidor nuestro.</p>
    <button class="block" id="nb-new">Crear respaldo en mi nube</button>
    <button class="ghost block" id="nb-open">Ya tengo un respaldo (teléfono nuevo)</button>`;
  const where = nbHost(inf.host), hasCyc = typeof hasCycleData === 'function' && hasCycleData();
  return `<h2>Respaldo en tu nube</h2>
    <div class="nb-file">${ico('database', 20)}<span><b>${esc(inf.name)}</b><small>${where ? esc(where) : 'En este teléfono'}</small></span></div>
    ${where ? '' : '<p class="small nb-warn">Ese archivo quedó en la memoria del teléfono, no en la nube: si pierdes el teléfono, lo pierdes también. Vuelve a elegir y toca Google Drive en el menú del selector.</p>'}
    ${c.hold ? '<p class="small nb-warn">En pausa: conectaste un respaldo que ya existía. Restáuralo o confirma que quieres sobrescribirlo con lo de este teléfono.</p>' : c.err ? `<p class="small nb-warn">${esc(nbErrText(c.err))}</p>` : ''}
    <p class="small muted" style="margin:8px 0">Último respaldo: <b>${nbAgo(c.last)}</b>${c.size ? ` · ${nbSize(c.size)}${c.nPhotos ? ` · ${c.nPhotos} fotos` : ''}` : ''}. Se actualiza solo al minuto de cada cambio y al salir de la app.</p>
    <label class="check"><input type="checkbox" id="nb-photos" ${c.photos !== false ? 'checked' : ''}> Incluir fotos de progreso</label>
    ${hasCyc ? `<label class="check"><input type="checkbox" id="nb-cyc" ${c.cyc ? 'checked' : ''}> Incluir datos del ciclo menstrual</label>` : ''}
    <div class="grid2" style="margin-top:10px"><button class="secondary" id="nb-now">Respaldar ahora</button><button class="secondary" id="nb-rest">Restaurar</button></div>
    <button class="ghost block" id="nb-off">Desconectar archivo</button>`;
}
function nbBind(root) {
  const on = (id, f) => { const b = $('#' + id, root); if (b) b.onclick = f; };
  on('nb-new', () => { NB_PENDING = 'new'; bridge.bkPick('new'); });
  on('nb-open', () => { NB_PENDING = 'open'; bridge.bkPick('open'); });
  on('nb-now', async () => {
    if (nbCfg().hold && !confirm('Esto sobrescribe el respaldo de la nube con los datos de este teléfono. ¿Seguro?')) return;
    const e = await nbRun(true); toast(e ? nbErrText(e) : 'Respaldo actualizado');
  });
  on('nb-rest', async () => { const t = bridge.bkRead ? bridge.bkRead() : ''; if (!t) { toast('No pude leer el archivo de la nube'); return; } await nbRestoreText(t); });
  on('nb-off', () => { if (!confirm('El archivo se queda en tu nube, pero FIERRO deja de actualizarlo. ¿Desconectar?')) return; bridge.bkForget(); localStorage.removeItem(NB_KEY); nbRefresh(); });
  const ph = $('#nb-photos', root); if (ph) ph.onchange = () => { nbSet({ photos: ph.checked }); nbSoon(); };
  const cy = $('#nb-cyc', root); if (cy) cy.onchange = () => { if (cy.checked && !confirm('Tus datos del ciclo se guardarán en tu nube junto con lo demás. ¿Incluirlos?')) { cy.checked = false; return; } nbSet({ cyc: cy.checked }); nbSoon(); };
}
function nbRefresh() {
  const card = $('#nb-card'); if (!card) return;
  card.innerHTML = nbCardHtml(); nbBind(card);
}
function nbMount() {
  const ex = $('#bk-export'), card = ex && ex.closest('.card'); if (!card) return;
  const p = $('p.small.muted', card); if (p && /solo en este teléfono/.test(p.textContent)) p.textContent = 'Copia manual en un archivo (queda en Descargas). Para algo automático, usa Respaldo en tu nube.';
  const old = $('#nb-card'); if (old) old.remove();
  card.insertAdjacentHTML('beforebegin', '<div class="card" id="nb-card"></div>'); nbRefresh();
}

window.addEventListener('load', () => {
  const rm = renderMore; renderMore = function () { const r = rm.apply(this, arguments); try { nbMount(); } catch (e) { /* sin tarjeta */ } return r; };
  const sd = saveData; saveData = function () { const r = sd.apply(this, arguments); nbSoon(); return r; };
  document.addEventListener('visibilitychange', () => { if (document.hidden) { clearTimeout(NB_T); nbRun(false); } });
  setTimeout(() => nbRun(false), 5000);
});
