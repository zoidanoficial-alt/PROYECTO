'use strict';
/* =====================================================================
 *  79.0 · FIERRO CONNECT
 *  El lector de Android (connect/HealthConnectRepository.kt) entrega registros crudos con su fuente. Aquí se limpian,
 *  se validan, se elige UNA fuente por dato y se guardan. Piezas: cxNorm (normaliza), cxOk (valida), cxPut (fuente y
 *  respeto a lo escrito a mano), CX_REG (compatibilidad), hcSync (sincroniza) y cxRender (pantalla).
 *  Reglas: nada se inventa; lo escrito a mano manda; un dato solo se borra si Health Connect avisó de un borrado;
 *  ningún reloj aparece como "probado" sin una prueba real registrada en CX_REG.
 *  DB.watch.cx = { off, last, token, log, apps, dev, got, tests, cal }   DB.days[d].wx = lo que puso el reloj ese día
 * ===================================================================== */
const CX_T = {
  sleep: ['moon', 'Sueño', 'Tu recuperación de cada mañana', 1], rhr: ['heart-pulse', 'Pulso en reposo', 'Notar cansancio contra tu promedio', 1],
  steps: ['footprints', 'Pasos', 'Tu actividad diaria', 1], kcal: ['flame', 'Calorías totales', 'Comparar lo que gastas con lo que comes', 1],
  akcal: ['zap', 'Calorías en movimiento', 'Lo que gastas además de estar en reposo', 1], ex: ['dumbbell', 'Entrenamientos', 'Registrar lo que grabaste en el reloj', 1],
  hr: ['activity', 'Pulso', 'El pulso de tus sesiones', 1], hrv: ['gauge', 'Variabilidad (HRV)', 'Afinar tu recuperación', 0],
  spo2: ['droplet', 'Oxígeno', 'Solo para verlo', 0], bp: ['heart', 'Presión', 'Solo si usas un baumanómetro', 0]
};
const CX_CORE = Object.keys(CX_T).filter(k => CX_T[k][3]);
/** Compatibilidad. tests se llena solo con pruebas reales: { mod, app, and, ok: [tipos], no: [tipos], at }. Hoy no hay ninguna. */
const CX_REG = [
  { k: 'xiaomi', n: 'Xiaomi', app: 'Mi Fitness', p: ['com.mi.health', 'com.xiaomi.wearable'], how: 'En Mi Fitness: Perfil o Ajustes, y busca Health Connect o compartir datos.', tests: [] },
  { k: 'samsung', n: 'Samsung', app: 'Samsung Health', p: ['com.sec.android.app.shealth'], how: 'En Samsung Health: Ajustes, y busca Health Connect.', tests: [] },
  { k: 'garmin', n: 'Garmin', app: 'Garmin Connect', p: ['com.garmin.android.apps.connectmobile'], how: 'En Garmin Connect: Ajustes, y busca Health Connect.', tests: [] },
  { k: 'fitbit', n: 'Fitbit', app: 'Fitbit', p: ['com.fitbit.FitbitMobile'], how: 'En Fitbit: Ajustes, y busca Health Connect.', tests: [] },
  { k: 'otro', n: 'Otra marca', app: 'la app de tu reloj', p: [], how: 'Busca Health Connect en los ajustes de la app de tu reloj. Si no aparece, no comparte datos.', tests: [] }
];
const cxS = () => { const w = wst(), c = w.cx = w.cx || {}; c.log = c.log || []; c.apps = c.apps || {}; c.dev = c.dev || {}; c.got = c.got || {}; c.tests = c.tests || {}; return c; };
const cxBrand = p => CX_REG.find(r => r.p.includes(p));
const cxApp = p => { const a = cxS().apps[p], r = cxBrand(p); return a && a.n || (r ? r.app : p || ''); };
function cxState() { try { return hasBridge('hcState') ? JSON.parse(bridge.hcState() || '{}') : {}; } catch (e) { return {}; } }
const cxPerm = () => cxState().perms || {};
const cxAgo = ms => { const m = Math.round((Date.now() - ms) / 6e4), h = Math.round(m / 60); return m < 1 ? 'ahora' : m < 60 ? `hace ${m} min` : h < 24 ? `hace ${h} h` : `hace ${Math.round(h / 24)} ${Math.round(h / 24) === 1 ? 'día' : 'días'}`; };

/* ---------- Normalizar y validar ---------- */
const cxDay = (ms, off) => off == null ? dateStr(new Date(ms)) : new Date(ms + off * 1000).toISOString().slice(0, 10);   // el día de donde se midió, no de donde estás hoy
const CX_LIM = { rhr: [30, 130], hrv: [5, 250], hr: [25, 240], spo2: [70, 100], steps: [0, 100000], kcal: [0, 12000], akcal: [0, 10000] };
const cxOk = (k, v) => Number.isFinite(v) && v >= CX_LIM[k][0] && v <= CX_LIM[k][1];
const cxOver = (a, b, c, d) => Math.max(0, Math.min(b, d) - Math.max(a, c)) / Math.max(1, Math.min(b - a, d - c));
const cxMean = L => L.reduce((a, b) => a + b, 0) / L.length;
/** De varias fuentes se queda una: la que más datos dejó. */
function cxBest(L, src) { const by = {}; L.forEach(x => (by[src(x) || ''] = by[src(x) || ''] || []).push(x)); return Object.values(by).sort((a, b) => b.length - a.length)[0] || []; }
function cxNight(L) {   // una noche, una fuente: fases primero, luego la más larga; tramos encimados se cuentan una vez
  const by = {}; L.forEach(x => (by[x[3] || ''] = by[x[3] || ''] || []).push(x));
  const one = Object.keys(by).map(src => {
    const S = by[src].slice().sort((a, b) => (b[1] - b[0]) - (a[1] - a[0])), keep = []; S.forEach(x => { if (!keep.some(k => cxOver(k[0], k[1], x[0], x[1]) > 0.3)) keep.push(x); });
    const o = { deep: 0, rem: 0, light: 0, awake: 0, total: 0, src };
    keep.forEach(([s, e, st]) => { o.total += (e - s) / 6e4; (st || []).forEach(([a, b, t]) => { const k = STAGE[t]; if (k) o[k] += (b - a) / 6e4; }); }); o.sleep = o.total - Math.min(o.awake, o.total); return o;
  });
  return one.sort((a, b) => (b.deep + b.rem > 0) - (a.deep + a.rem > 0) || b.sleep - a.sleep)[0];
}
function cxNorm(d) {
  const out = { bad: 0, day: {}, ex: [], hr: [] }, D = x => out.day[x] = out.day[x] || {}, chk = (k, v) => cxOk(k, v) || (out.bad++, false), from = d.fromDay;
  const group = (k, L, off) => { const o = {}; (L || []).forEach(x => { const dd = cxDay(x[0], x[off]); if (dd >= from && chk(k, x[1])) (o[dd] = o[dd] || []).push(x); }); return o; };
  ['steps', 'kcal', 'akcal'].forEach(k => (d[k] || []).forEach(([dd, v, src]) => { if (chk(k, v) && (v > 0)) D(dd)[k] = { v: Math.round(v), src: (src || [])[0] || '' }; }));
  const N = {}; (d.sleep || []).forEach(x => { const dd = cxDay(x[1], x[4]), h = (x[1] - x[0]) / 36e5; if (dd < from) return; if (!(h >= 0.25 && h <= 16)) { out.bad++; return; } (N[dd] = N[dd] || []).push(x); });
  Object.keys(N).forEach(dd => { const n = cxNight(N[dd]); D(dd).sleep = { v: Math.round(n.sleep / 6) / 10, src: n.src, st: Object.fromEntries(['deep', 'rem', 'light', 'awake', 'total'].map(k => [k, Math.round(n[k])])) }; });
  ['rhr', 'hrv'].forEach(k => { const g = group(k, d[k], 3); Object.keys(g).forEach(dd => { const L = cxBest(g[dd], x => x[2]), x = L[L.length - 1]; D(dd)[k] = { v: Math.round(x[1]), src: x[2] || '' }; }); });
  const sp = group('spo2', d.spo2, 3); Object.keys(sp).forEach(dd => { const L = cxBest(sp[dd], x => x[2]), v = L.map(x => x[1]); D(dd).spo2 = { v: { avg: Math.round(cxMean(v) * 10) / 10, min: Math.round(Math.min(...v) * 10) / 10, n: v.length }, src: L[0][2] || '' }; });
  (d.bp || []).forEach(([t, s, i, src, off]) => { const dd = cxDay(t, off); if (dd < from) return; if (!(s > i && s >= 60 && s <= 260 && i >= 30 && i <= 170)) { out.bad++; return; } const c = D(dd).bp; if (!c || t > c.v.at) D(dd).bp = { v: { sys: Math.round(s), dia: Math.round(i), at: t, src: src || '' }, src: src || '' }; });
  out.hr = (d.hr || []).filter(x => chk('hr', x[1]));
  /* El mismo entreno en dos apps es uno: gana el que trae vueltas y, si no, el más largo */
  (d.ex || []).filter(x => x[1] - x[0] >= 6e4 && x[1] - x[0] < 864e5).sort((a, b) => ((b[5] || []).length - (a[5] || []).length) || (b[1] - b[0]) - (a[1] - a[0])).forEach(x => { if (!out.ex.some(y => cxOver(x[0], x[1], y[0], y[1]) > 0.5)) out.ex.push(x); });
  out.ex.sort((a, b) => a[0] - b[0]);
  const inEx = t => out.ex.some(x => t >= x[0] - 5 * 6e4 && t <= x[1] + 10 * 6e4), H = {}; out.hr.forEach(x => { if (!inEx(x[0])) { const dd = cxDay(x[0], x[3]); (H[dd] = H[dd] || []).push(x); } });
  Object.keys(H).forEach(dd => { const L = cxBest(H[dd], x => x[2]), v = L.map(x => x[1]); if (v.length >= 10) D(dd).hrDay = { v: { avg: Math.round(cxMean(v)), min: v.reduce((a, b) => Math.min(a, b)), max: v.reduce((a, b) => Math.max(a, b)), n: v.length }, src: L[0][2] || '' }; });
  return out;
}

/* ---------- Guardar con su fuente ---------- */
const CX_AT = { steps: ['steps'], sleep: ['rec', 'sleepH'], rhr: ['rec', 'rhr'], hrv: ['rec', 'hrv'], spo2: ['spo2'], bp: ['bp'], hrDay: ['hrDay'], kcal: ['burn', 't'], akcal: ['burn', 'a'] };
const cxGet = (e, k) => { const [a, b] = CX_AT[k]; return b ? (e[a] || {})[b] : e[a]; };
const cxSame = (a, b) => JSON.stringify(a) === JSON.stringify(b);
/** ¿Lo que hay lo puso el reloj? Si no coincide con lo último que escribió, lo escribiste tú. */
function cxMine(e, k) {
  const cur = cxGet(e, k), wx = e.wx || {}; if (cur == null) return true; if (wx[k]) return cxSame(wx[k].v, cur);
  return k === 'spo2' || k === 'bp' || k === 'hrDay' || k === 'kcal' || k === 'akcal' || !!(e.rec && e.rec.src && e.rec.src[k === 'sleep' ? 'sleepH' : k] === 'watch');
}
function cxPut(d, k, x) {
  const e = DB.days[d] = DB.days[d] || {}, cur = cxGet(e, k);
  if (!cxMine(e, k) && !(k === 'steps' && !(e.wx || {}).steps && x.v >= cur)) return false;   // pasos de antes de la 79: si el total nuevo es mayor, el viejo estaba cortado
  const [a, b] = CX_AT[k]; if (b) { e[a] = e[a] || {}; e[a][b] = x.v; } else e[a] = x.v;
  (e.wx = e.wx || {})[k] = { v: x.v, s: x.src };
  if (k === 'sleep') { e.sleep = x.v; e.sleepStages = x.st; } if (a === 'rec') e.rec.src = Object.assign(e.rec.src || {}, { [b]: 'watch' });
  return !cxSame(cur, x.v);
}
function cxDrop(d, k) {
  const e = DB.days[d]; if (!e || !(e.wx || {})[k]) return false; const mine = cxMine(e, k); delete e.wx[k]; if (!mine) return false;
  const [a, b] = CX_AT[k]; if (b) { if (e[a]) { delete e[a][b]; if (e[a].src) delete e[a].src[b]; if (!Object.keys(e[a]).some(q => q !== 'src' || Object.keys(e[a].src).length)) delete e[a]; } } else delete e[a];
  if (k === 'sleep') { delete e.sleep; delete e.sleepStages; } return true;
}
/** Entreno tuyo ya registrado que coincide en hora con uno del reloj. */
function cxOwn(s, e) {
  const hit = (a, b) => a && b > a && cxOver(s, e, a, b) > 0.5;
  return DB.sessions.find(x => hit(x.start, x.end)) || ((DB.hyrox && DB.hyrox.runs) || []).find(x => hit(x.t0, x.t1)) || (DB.runs || []).find(x => x.dur && hit(x.start || (x.t - x.dur * 1000), x.start ? x.start + x.dur * 1000 : x.t))
    || (DB.activities || []).find(x => x.wx === String(s) || x.date === dateStr(new Date(s)) && x.t && hit(x.t - x.min * 6e4, x.t));
}
function cxHrOf(H, s, e) { const L = cxBest(H.filter(x => x[0] >= s && x[0] <= e), x => x[2]); return L.length ? { L, avg: Math.round(cxMean(L.map(x => x[1]))), max: L.reduce((a, x) => Math.max(a, x[1]), 0) } : null; }
function cxTrain(n, d) {
  const w = wst(); w.seenEx = w.seenEx || []; w.exInbox = (w.exInbox || []).filter(x => !cxOwn(x.start, x.end)); let add = 0;
  if ((d.changes || {}).deleted > 0 && d.ex) w.exInbox = w.exInbox.filter(x => cxDay(x.start) < d.fromDay || n.ex.some(y => String(y[0]) === x.key));
  n.ex.forEach(([s, e, type, title, origin, laps, segs]) => {
    const key = String(s), own = cxOwn(s, e), h = cxHrOf(n.hr, s, e);
    if (own) { if (h && h.L.length >= 3 && !own.hrAvg) { own.hrAvg = h.avg; own.hrMax = h.max; own.hrSrc = origin; } if (!w.seenEx.includes(key)) w.seenEx.push(key); return; }
    if (w.seenEx.includes(key) || w.exInbox.some(x => cxOver(x.start, x.end, s, e) > 0.5) || s < Date.now() - 7 * 864e5) return;
    w.seenEx.push(key); add++;
    w.exInbox.push({ key, start: s, end: e, type, title: title || '', origin: origin || '', laps: laps || [], segs: segs || [], hrAvg: h ? h.avg : null, hrMax: h ? h.max : null, hr: h ? h.L.filter((_, i) => i % 3 === 0).map(x => [x[0], x[1]]) : [] });
  });
  w.exInbox.sort((a, b) => a.start - b.start); w.seenEx = w.seenEx.slice(-300); return add;
}
/** Pulso de las sesiones del temporizador hechas sin sensor en vivo. */
function cxRuns(H) {
  let n = 0; ((DB.hyrox && DB.hyrox.runs) || []).filter(r => !r.hrLive && !r.hrFromWatch).forEach(r => {
    const h = cxHrOf(H, r.t0, r.t1); if (!h || h.L.length < 3) return;
    r.segs.forEach(g => { const p = h.L.filter(x => x[0] >= g.start && x[0] <= g.end).map(x => x[1]); if (p.length) { g.hrAvg = Math.round(cxMean(p)); g.hrMax = Math.max(...p); } });
    r.hrAvg = h.avg; r.hrMax = h.max; r.hrFromWatch = true; n++;
  }); return n;
}

/* ---------- Sincronizar ---------- */
let CX_RUN = null;
window.onHcData = (id, data) => { const cb = WATCH.hcReq[id]; delete WATCH.hcReq[id]; if (cb) cb(data); };
function cxAsk(opts) {
  return new Promise(res => {
    if (!hasBridge('hcSync')) return res({ error: 'web' });
    const id = 'r' + Date.now() + Math.random().toString(36).slice(2, 6); WATCH.hcReq[id] = res; bridge.hcSync(id, JSON.stringify(opts));
    setTimeout(() => { if (WATCH.hcReq[id]) { delete WATCH.hcReq[id]; res({ error: 'timeout' }); } }, 60000);
  });
}
const CX_ERR = { unavailable: 'Health Connect no está listo. Instálalo o actualízalo.', permission: 'Falta tu permiso para leer los datos.', timeout: 'Health Connect tardó demasiado. Intenta otra vez.' };
function hcSync(manual) { return CX_RUN = CX_RUN || cxSync(manual).finally(() => { CX_RUN = null; }); }
async function cxSync(manual) {
  const w = wst(), c = cxS(); if (!w.hcOn || c.off) return null;
  const P = cxPerm(), keys = Object.keys(P).filter(k => P[k]).sort().join(); if (c.keys !== keys) { c.keys = keys; delete c.token; delete c.last; }   // cambió un permiso: se empieza de nuevo
  const now = Date.now(), day = 864e5, from = c.last ? Math.min(c.last - day, now - day) : now - 29 * day;   // la primera vez repara hasta 30 días
  const d = await cxAsk({ from, to: now, hrFrom: Math.max(from, now - 7 * day), token: c.token || null });
  const log = x => { c.log.unshift(Object.assign({ at: now }, x)); c.log.length = Math.min(c.log.length, 30); };
  if (!d || d.error) { log({ e: (d && d.error) || 'error' }); saveData(); if (manual) toast(CX_ERR[d && d.error] || 'No pude leer Health Connect'); return null; }
  const n = cxNorm(d), err = d.errors || {}, got = {}; let ch = 0, del = 0;
  Object.keys(n.day).sort().forEach(dd => Object.keys(n.day[dd]).forEach(k => { const x = n.day[dd][k]; if (cxPut(dd, k, x)) ch++; if (CX_T[k]) { got[k] = (got[k] || 0) + 1; c.got[k] = { d: dd, s: x.src }; } }));
  if (n.ex.length) { got.ex = n.ex.length; c.got.ex = { d: cxDay(n.ex[n.ex.length - 1][0]), s: n.ex[n.ex.length - 1][4] }; } if (n.hr.length) { const x = n.hr.reduce((a, b) => b[0] > a[0] ? b : a); got.hr = n.hr.length; c.got.hr = { d: cxDay(x[0]), s: x[2] || '' }; }
  if ((d.changes || {}).deleted > 0) Object.keys(DB.days).filter(dd => dd >= d.fromDay).forEach(dd => Object.keys(CX_AT).forEach(k => { if (k !== 'hrDay' && d[k] && !(n.day[dd] || {})[k] && cxDrop(dd, k)) del++; }));
  const add = cxTrain(n, d), runs = cxRuns(n.hr), miss = Object.keys(err);
  Object.assign(c.apps, d.apps || {}); Object.keys(d.devices || {}).forEach(p => { c.dev[p] = d.devices[p].filter(x => x.man || x.mod).slice(0, 4); });
  if ((d.changes || {}).token) c.token = d.changes.token; if (!miss.some(k => err[k] !== 'permission')) c.last = now;   // si algo falló, la próxima vez se vuelve a leer desde aquí
  if (typeof FIC !== 'undefined') FIC.m = null; w.hcSync = now; w.hcOrigins = d.origins || []; log({ m: manual ? 1 : 0, ch, got, miss, del, bad: n.bad, add, days: daysBetween(d.fromDay, d.toDay) + 1 }); saveData();
  if (manual) toast(miss.length ? `Sincronizado, pero falló: ${miss.map(k => CX_T[k][1].toLowerCase()).join(', ')}` : ch || add || runs || del ? `Listo: ${ch + del} ${ch + del === 1 ? 'dato actualizado' : 'datos actualizados'}${add ? ` y ${add} ${add === 1 ? 'entreno' : 'entrenos'} por revisar` : ''}` : Object.keys(got).length ? 'Ya estaba al día' : 'Health Connect no tiene datos. Abre la app de tu reloj para que sincronice.');
  return { days: ch, hr: n.hr.length, sessionsFilled: runs, origins: w.hcOrigins };
}
function cxRevoke(wipe) {
  const w = wst(), c = cxS(); if (hasBridge('hcRevoke')) bridge.hcRevoke(); c.off = true; w.hcOn = false; delete c.token; delete c.last; c.got = {}; w.exInbox = [];
  if (wipe) Object.keys(DB.days).forEach(d => Object.keys(CX_AT).forEach(k => cxDrop(d, k))); saveData();
}

/* ---------- Comido y gastado ---------- */
const cxBmr = () => { try { const b = nCalc(nInputs()).bmr; return b > 800 && b < 4000 ? b : null; } catch (e) { return null; } };
/** Gasto de un día según el reloj. part = el día no ha terminado. null = no hay dato que sirva (por ejemplo, no traías el reloj). */
function cxBurn(d, bmr) {
  const e = DB.days[d] || {}, b = e.burn; if (!b) return null; bmr = bmr === undefined ? cxBmr() : bmr; if (!bmr) return null;
  const today = d === todayStr(), at = today ? wst().hcSync || Date.now() : 0, f = today ? Math.max(0.02, Math.min(1, (at - parseDate(d)) / 864e5)) : 1, rest = bmr * f;
  const act = b.a || 0, moved = act > 0 || ((e.wx || {}).steps && e.steps >= 500); if (!today && !moved) return null;   // Health Connect rellena con reposo los días sin reloj
  let v = b.t, est = false; if (v == null || v < rest * 0.9) { if (!act) return null; v = rest + act; est = true; }
  const c = (cxS().cal || {}).f || 1; return { v: Math.round(v * c), raw: Math.round(v), act, est, part: today, at, f };
}
/** Compara el reloj con lo que dicen tu comida anotada y tu peso en las mismas 3 semanas. */
function cxCheck() {
  const t = todayStr(), bmr = cxBmr(), o = nObserved(), L = []; if (!bmr) return { ok: false, need: ['tu estatura, edad y peso'] };
  for (let i = 1; i <= 21; i++) { const d = addDays(t, -i), b = cxBurn(d, bmr); if (b) L.push(b.raw); }
  const need = []; if (L.length < 10) need.push(`${10 - L.length} ${10 - L.length === 1 ? 'día' : 'días'} con reloj`);
  if (!o.ok) { const a = Math.max(0, 10 - (o.logged || 0)), p = Math.max(0, 6 - (o.weighs || 0)); if (a) need.push(`${a} ${a === 1 ? 'día' : 'días'} de comida completa`); if (p) need.push(`${p} ${p === 1 ? 'pesaje' : 'pesajes'}`); if (!a && !p) need.push('pesajes repartidos en 2 semanas'); }
  if (need.length) return { ok: false, need };
  const w = Math.round(cxMean(L)), real = Math.round(o.v), k = o.v / w; return { ok: true, w, real, gap: w - real, k, eat: o.avgIntake, fit: Math.abs(k - 1) < 0.07, odd: k < 0.6 || k > 1.4, n: L.length, food: o.logged };
}
const cxR = n => nKcal(Math.round(n / 10) * 10), cxTime = ms => new Date(ms).toLocaleTimeString('es-MX', { hour: 'numeric', minute: '2-digit' });
/** Solo días terminados con comida y reloj. */
function cxDays(n) { const t = todayStr(), bmr = cxBmr(), out = []; for (let i = 1; i <= n; i++) { const d = addDays(t, -i), f = nIntake(d), b = cxBurn(d, bmr); out.push({ d, eat: f && f.kcal >= 800 ? Math.round(f.kcal) : null, burn: b ? b.v : null }); } return out; }
function openBalance() {
  const t = todayStr(), eat = Math.round(dayTotals(t).kcal), b = cxBurn(t), D = cxDays(7), P = D.filter(x => x.eat && x.burn), C = cxCheck(), cal = cxS().cal, bmr = cxBmr(), on = wst().hcOn;
  const avg = P.length ? Math.round(cxMean(P.map(x => x.eat - x.burn))) : 0, dif = n => `${n > 0 ? '+' : n < 0 ? '−' : ''}${cxR(Math.abs(n))}`;
  const chk = !C.ok ? `<p>Ningún reloj mide las calorías exactas. FIERRO lo puede comprobar con tu comida y tu peso.</p><div class="cx-need"><b>Me falta</b>${C.need.map(x => `<span>${x}</span>`).join('')}</div>`
    : C.odd ? `<p>Los números no cuadran: tu reloj dice ${cxR(C.w)} y tu peso dice ${cxR(C.real)}. Es demasiada diferencia para corregirla. Revisa que estés anotando la comida completa y que tu peso sea reciente.</p>`
    : `<div class="cx-vs"><div><small>Según tu reloj gastas</small><b>${cxR(C.w)}</b></div><div><small>Según tu comida y tu peso</small><b>${cxR(C.real)}</b></div></div>`
      + (C.fit ? '<p>Cuadran. Puedes confiar en lo que anotas y en lo que mide tu reloj.</p>'
        : cal && cal.m === 'log' ? `<p>Dijiste que se te pasan cosas. Anotas ${cxR(C.eat)} al día y probablemente comes cerca de <b>${cxR(C.eat + C.gap)}</b>.</p>`
        : cal && cal.m === 'watch' ? `<p>Dijiste que anotas todo. Ya corrijo tu reloj: <b>${cal.f < 1 ? 'le quito' : 'le sumo'} ${Math.round(Math.abs(1 - cal.f) * 100)} %</b> a lo que marca.</p>`
        : C.gap > 0 ? `<p>Hay <b>${cxR(C.gap)} kcal al día</b> de diferencia. O tu reloj exagera, o hay comida sin anotar. Eso solo lo sabes tú:</p><div class="cx-two"><button class="secondary" data-cal="watch">Anoto todo</button><button class="secondary" data-cal="log">Se me pasan cosas</button></div>`
        : `<p>Tu reloj marca <b>${cxR(-C.gap)} kcal menos</b> de las que gastas de verdad.</p><button class="secondary block" data-cal="watch">Corregir mi reloj</button>`)
      + (cal && !C.fit ? '<button class="ghost block" data-cal="">Cambiar mi respuesta</button>' : '') + `<p class="small muted">Con ${C.n} días de reloj y ${C.food} de comida. Es un cálculo aproximado.</p>`;
  openModal(`<h3>Comido y gastado</h3>
    <div class="cx-vs cx-2"><div><small>Comiste hoy</small><b>${nKcal(eat)}</b><span>kcal anotadas</span></div><div><small>Gastaste hoy</small><b>${b ? cxR(b.v) : '—'}</b><span>${b ? `hasta las ${cxTime(b.at)}` : on ? 'sin dato del reloj' : 'sin reloj'}</span></div></div>
    ${b && bmr && b.f < 0.98 ? `<p class="small">El día no termina: solo en reposo gastarás otras ${cxR(bmr * (1 - b.f))}. Compara al final del día.</p>` : ''}
    ${b && b.est ? '<p class="small muted">Tu reloj solo comparte lo que gastas en movimiento. El reposo lo calcula FIERRO con tu peso, estatura y edad.</p>' : ''}
    ${!b ? `<button class="block" id="cb-go">${on ? 'Revisar mi reloj' : 'Conectar mi reloj'}</button>` : ''}
    ${D.some(x => x.burn) ? `<h4>Últimos 7 días</h4><div class="cx-tb"><div class="h"><span></span><span>Comido</span><span>Gastado</span><span>Diferencia</span></div>${D.map(x => `<div><span>${['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'][parseDate(x.d).getDay()]} ${parseDate(x.d).getDate()}</span><span>${x.eat ? nKcal(x.eat) : '—'}</span><span>${x.burn ? cxR(x.burn) : '—'}</span><b>${x.eat && x.burn ? dif(x.eat - x.burn) : '—'}</b></div>`).join('')}</div>
      <p class="small">${P.length >= 3 ? (Math.abs(avg) < 100 ? `En promedio comes lo mismo que gastas (${P.length} días).` : `En promedio comes <b>${cxR(Math.abs(avg))} kcal ${avg < 0 ? 'menos' : 'más'}</b> de las que gastas (${P.length} días).${!C.ok || C.odd || !C.fit && !(cal && cal.m === 'watch') ? ' Es lo que dice tu reloj, todavía sin comprobar.' : ''}`) : 'Con 3 días completos verás tu promedio.'}</p>` : ''}
    <h4>¿Qué tan cierto es?</h4><div class="cx-chk">${chk}</div>
    <p class="small muted">En un estudio con 7 relojes, todos fallaron más de 20 % al medir calorías (Shcherbina y col., 2017). Por eso tu meta de comida no cambia con este dato: los cambios te los propongo en tu revisión semanal.</p>
    <button class="block secondary" id="cb-x">Cerrar</button>`, m => {
    $('#cb-x', m).onclick = closeModal; const g = $('#cb-go', m); if (g) g.onclick = () => openWatch();
    $$('[data-cal]', m).forEach(x => x.onclick = () => { const c = cxS(), v = x.dataset.cal; if (!v) delete c.cal; else c.cal = { m: v, f: v === 'watch' ? Math.round(C.k * 100) / 100 : 1, at: todayStr() }; saveData(); openBalance(); if (currentTab === 'food') render('food'); });
  });
}

/* ---------- Pantalla FIERRO CONNECT ---------- */
/** Lo que se sabe de un dato en ESTE teléfono: llegó, no llegó o falta permiso. */
function cxLevel(k, perm) { const c = cxS(), g = c.got[k]; return perm[k] === false ? 'perm' : g ? (c.tests[k] === 1 ? 'ok' : c.tests[k] === 0 ? 'bad' : 'in') : 'none'; }
function cxReport() {
  const s = cxState(), c = cxS(), P = s.perms || {}, src = wst().hcOrigins || [], dev = src.flatMap(p => (c.dev[p] || []).map(x => `${x.man} ${x.mod}`.trim()));
  const t = { ok: 'llega y coincide', bad: 'llega y NO coincide', in: 'llega, sin comparar', none: 'no llegó', perm: 'sin permiso' };
  return ['INFORME FIERRO CONNECT (sin valores de salud)', `FIERRO ${APP_VERSION} · Android ${s.android || '?'} · ${s.man || ''} ${s.mod || ''}`.trim(), `Apps: ${src.map(p => `${cxApp(p)} ${(c.apps[p] || {}).v || ''}`.trim()).join(', ') || 'ninguna'}`, `Reloj: ${[...new Set(dev)].join(', ') || 'no lo dice'}`]
    .concat(Object.keys(CX_T).map(k => `${CX_T[k][1]}: ${t[cxLevel(k, P)]}`), `Sincronizaciones: ${c.log.length}, con error: ${c.log.filter(x => x.e || (x.miss || []).length).length}`, `Botones del reloj: ${wst().remoteOk ? 'probados' : 'sin probar'}`, `Pulso en vivo: ${wst().hrDev ? 'con ' + wst().hrDev.name : 'sin probar'}`).join('\n');
}
function wtRender() {
  const root = $('#wt-root'); if (!root) return;
  const w = wst(), c = cxS(), st = hcStatus(), native = !!bridge, live = WATCH.hr && Date.now() - WATCH.hr.at < 10000, perm = cxPerm(), ready = st === 'granted' || st === 'partial', on = ready && !c.off, src = w.hcOrigins || [], last = c.log[0], open = [...root.querySelectorAll('details[open]')].map(x => x.id);
  const lack = CX_CORE.filter(k => perm[k] === false), bad = last && (last.e || (last.miss || []).length), stale = w.hcSync && Object.keys(c.got).length && !Object.values(c.got).some(g => g.d >= addDays(todayStr(), -1));
  const B = (id, t, k) => `<button class="${k || ''} block" id="${id}">${t}</button>`;
  const H = st === 'web' ? ['off', 'Solo en Android', 'Abre FIERRO en tu teléfono para conectar tu reloj.', '']
    : st === 'unavailable' ? ['off', 'Health Connect no funciona aquí', 'Necesita Android 9 o más nuevo y Google Play. Los botones del reloj y el pulso en vivo sí funcionan.', '']
    : st === 'install' ? ['off', 'Falta Health Connect', 'Es una app gratuita de Google. Ahí tu reloj deja sus datos y FIERRO los lee.', B('wt-hci', 'Instalar Health Connect')]
    : st === 'checking' ? ['off', 'Revisando…', '', '']
    : !on ? ['off', 'Sin conectar', 'FIERRO solo lee lo que tú permites. Nada sale de tu teléfono.', B('wt-hcp', 'Conectar')]
    : WATCH.syncing ? ['on', 'Sincronizando…', 'Puede tardar un minuto la primera vez.', '']
    : bad ? ['warn', 'La última lectura falló', last.e ? CX_ERR[last.e] || 'Health Connect no respondió.' : `No pude leer: ${last.miss.map(k => CX_T[k][1].toLowerCase()).join(', ')}.`, B('wt-sync', 'Intentar otra vez')]
    : w.hcSync && !Object.keys(c.got).length ? ['warn', 'Conectado, pero sin datos', 'La app de tu reloj todavía no comparte nada. Sigue el paso de abajo.', B('wt-sync', 'Sincronizar')]
    : stale ? ['warn', 'Tu reloj no ha mandado datos', 'El dato más nuevo tiene más de un día. Abre la app de tu reloj y espera a que sincronice.', B('wt-sync', 'Sincronizar')]
    : lack.length ? ['warn', 'Falta un permiso', `Sin leer: ${lack.map(k => CX_T[k][1].toLowerCase()).join(', ')}.`, B('wt-hcp', 'Dar permiso') + B('wt-sync', 'Sincronizar', 'secondary')]
    : ['on', 'Al día', w.hcSync ? `Sincronizado ${cxAgo(w.hcSync)}. No es en vivo: llega cuando tu reloj sincroniza.` : '', B('wt-sync', 'Sincronizar', 'secondary')];
  const L = { ok: 'Coincide', bad: 'No coincide', in: 'Llega', none: 'No ha llegado', perm: '' };
  const row = k => { const x = CX_T[k], v = cxLevel(k, perm), g = c.got[k]; return `<button class="cx-r" data-cxk="${k}">${ico(x[0], 20)}<span class="grow"><b>${x[1]}</b><small>${g && v !== 'perm' ? `${g.d === todayStr() ? 'Hoy' : shortDate(g.d)}${g.s ? ` · ${esc(cxApp(g.s))}` : ''}` : x[2]}</small></span>${v === 'perm' ? '<em class="cx-add">Permitir</em>' : `<em class="cx-${v}">${L[v]}</em>`}</button>`; };
  const D = (id, t, s, body) => `<details class="cx-d" id="${id}" ${open.includes(id) ? 'open' : ''}><summary><span><b>${t}</b><small>${s}</small></span></summary><div>${body}</div></details>`;
  const had = Object.keys(c.got), br = CX_REG.find(r => r.k === (c.brand || (src.map(cxBrand).filter(Boolean)[0] || {}).k));
  root.innerHTML = `<div class="hx-eyebrow">FIERRO CONNECT</div><h3 class="cx-h">Tu reloj</h3>
    <section class="cx-st ${H[0]}"><div><i></i><b>${H[1]}</b></div>${H[2] ? `<p>${H[2]}</p>` : ''}${H[3]}</section>
    ${on && src.length ? `<div class="cx-src">${src.map(p => { const v = c.dev[p] || []; return `<button data-cxo="${esc(p)}">${ico('activity', 18)}<span class="grow"><b>${esc(cxApp(p))}</b><small>${esc([...new Set(v.map(x => `${x.man} ${x.mod}`.trim()))].join(', ') || (c.apps[p] || {}).v && 'Versión ' + c.apps[p].v || 'Comparte datos contigo')}</small></span><em>Abrir</em></button>`; }).join('')}</div>` : ''}
    ${ready || st === 'install' || st === 'none' ? (!had.length ? `<div class="cx-how"><b>En la app de tu reloj</b><p>Activa que comparta datos con Health Connect. ¿Cuál es tu reloj?</p><div class="cx-br">${CX_REG.map(r => `<button class="chip-btn ${br === r ? 'on' : ''}" data-cxb="${r.k}">${r.n}</button>`).join('')}</div>${br ? `<p>${br.how}</p><p class="small muted">El menú cambia según la versión. ${br.tests.length ? '' : 'Todavía no lo hemos probado con un reloj de esta marca.'}</p>${br.p[0] ? B('wt-mif', `Abrir ${br.app}`, 'secondary') : ''}` : ''}</div>` : '') : ''}
    ${on ? `<h4>Lo que llega</h4><div class="cx-l">${CX_CORE.map(row).join('')}</div>
      ${had.includes('kcal') || had.includes('akcal') ? `<button class="kit-item cx-bal" id="cx-bal">${ico('utensils', 20)}<span class="grow"><b>Comido y gastado</b><small>Lo que comes contra lo que gastas</small></span>${ico('chevron-right', 16)}</button>` : ''}
      ${D('cx-opt', 'Datos opcionales', 'Variabilidad, oxígeno y presión', `<div class="cx-l">${Object.keys(CX_T).filter(k => !CX_T[k][3]).map(row).join('')}</div><p class="small muted">Estrés y energía corporal no se pueden leer: Health Connect no tiene esos datos. Los que ves en FIERRO los calcula la app y dicen “estimado”.</p>`)}` : ''}
    ${D('cx-live', 'Durante el entreno', 'Botones del reloj y pulso en vivo', `
      <div class="wt-h">${ico('play', 20)}<b>Controlar con el reloj</b>${w.remoteOk ? '<span class="ev-ver ok"><i></i>Probado</span>' : ''}</div>
      <p class="small">Usa la pantalla de <b>música</b> de tu reloj. En el gimnasio: ▶ empieza el descanso, ⏭ lo salta y ⏮ suma 15 segundos. Al correr: ▶ pausa y ⏭ te dice tu ritmo. En HYROX: ⏭ marca la siguiente estación.</p>
      ${native ? B('wt-test', WATCH.testing ? 'Esperando… toca ▶ en tu reloj' : 'Probar con mi reloj', WATCH.testing ? 'secondary' : '') : '<p class="small muted">Disponible en la app de Android.</p>'}
      ${w.remoteOk ? `<label class="habit"><input type="checkbox" id="wg-all" ${w.remoteAll !== false ? 'checked' : ''}> Usarlo también en gimnasio y carrera</label>` : ''}
      <p class="small muted">Si suena música de otra app, los botones la controlan a ella. Primero pon tu música y después empieza en FIERRO.</p>
      <div class="wt-h" style="margin-top:18px">${ico('heart-pulse', 20)}<b>Pulso en vivo</b></div>
      <p class="small">Por Bluetooth, sin pasar por Health Connect. Funciona con bandas de pecho y con relojes que <b>transmiten el pulso</b>. Muchos relojes no lo hacen.</p>
      <div class="wt-live"><b class="live-hr t-metric" data-z="${live ? hrZone(WATCH.hr.bpm) : 0}">${live ? WATCH.hr.bpm : '—'}</b><span><small class="live-zone">${live ? ZONE_N[hrZone(WATCH.hr.bpm)] : 'lpm'}</small><small id="wt-hrst">${HR_STATUS[WATCH.hrStatus] || ''}</small></span></div>
      ${w.hrDev ? `<p class="small">Sensor guardado: <b>${esc(w.hrDev.name)}</b>. Se conecta solo al iniciar el temporizador.</p>` : ''}
      ${native ? `<div class="row" style="gap:8px"><button class="secondary" id="wt-scan" style="flex:1">Buscar sensores</button>${w.hrDev ? '<button class="ghost" id="wt-forget">Olvidar</button>' : ''}</div><div id="wt-devs">${wtDevicesHtml()}</div>` : '<p class="small muted">Disponible en la app de Android.</p>'}
      <label>Pulso máximo (lpm)<input id="wt-max" inputmode="numeric" value="${w.maxHr || ''}" placeholder="${maxHr()} (estimado por edad)"></label>`)}
    ${typeof wgGoalHtml === 'function' ? D('cx-goal', 'Para qué te sirve', 'Según tu objetivo', wgGoalHtml()) : ''}
    ${c.log.length ? D('cx-log', 'Historial', `${c.log.length} ${c.log.length === 1 ? 'sincronización' : 'sincronizaciones'}`, `<div class="cx-lg">${c.log.slice(0, 12).map(x => `<div class="${x.e || (x.miss || []).length ? 'bad' : ''}"><b>${new Date(x.at).toLocaleString('es-MX', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })}</b><small>${x.e ? CX_ERR[x.e] || 'Health Connect no respondió' : [x.ch ? `${x.ch} ${x.ch === 1 ? 'dato nuevo' : 'datos nuevos'}` : 'Sin cambios', x.add ? `${x.add} ${x.add === 1 ? 'entreno' : 'entrenos'}` : '', x.del ? `${x.del} ${x.del === 1 ? 'borrado' : 'borrados'}` : '', x.bad ? `${x.bad} ${x.bad === 1 ? 'descartado' : 'descartados'} por no tener sentido` : '', (x.miss || []).length ? 'falló ' + x.miss.map(k => CX_T[k][1].toLowerCase()).join(', ') : ''].filter(Boolean).join(' · ')}</small></div>`).join('')}</div>`) : ''}
    ${native ? D('cx-more', 'Permisos y conexión', 'Informe, ajustes y desconectar', `${on ? B('cx-rep', 'Copiar informe', 'secondary') + '<p class="small muted">Dice qué llega y desde qué reloj. No lleva tus valores de salud.</p>' : ''}${ready ? B('wt-hcs', 'Ajustes de Health Connect', 'ghost') : ''}${B('wt-priv', 'Cómo usamos tus datos', 'ghost')}${on ? B('cx-off', 'Desconectar', 'ghost cx-off') : ''}`) : ''}
    ${B('wt-x', 'Cerrar', 'ghost')}`;
  const go = (id, f) => { const b = $('#' + id, root); if (b) b.onclick = f; }, sync = () => { WATCH.syncing = true; wtRender(); hcSync(true).then(() => { WATCH.syncing = false; wtRender(); if (typeof render === 'function') render(currentTab); }); };
  const ask = k => { delete c.off; saveData(); if (!k.some(q => perm[q] === false) && ready) { w.hcOn = true; return sync(); } bridge.hcRequestTypes(k.join(',')); };
  go('wt-hcp', () => ask(CX_CORE)); go('wt-hci', () => bridge.hcInstall()); go('wt-hcs', () => bridge.hcOpenSettings()); go('wt-sync', sync); go('cx-bal', openBalance); go('wt-priv', openWatchPrivacy);
  go('wt-mif', () => br.k === 'xiaomi' ? bridge.openMiFitness() : bridge.openApp(br.p[0]));
  $$('[data-cxb]', root).forEach(b => b.onclick = () => { c.brand = b.dataset.cxb; saveData(); wtRender(); }); $$('[data-cxo]', root).forEach(b => b.onclick = () => bridge.openApp(b.dataset.cxo));
  $$('[data-cxk]', root).forEach(b => b.onclick = () => { const k = b.dataset.cxk; perm[k] === false ? ask([k]) : openCxType(k); });
  go('cx-rep', () => { const t = cxReport(); (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(() => toast('Informe copiado')).catch(() => openModal(`<h3>Informe</h3><textarea rows="18" readonly>${esc(t)}</textarea><button class="block" id="ri-x">Cerrar</button>`, m => { $('textarea', m).select(); $('#ri-x', m).onclick = openWatch; })); });
  go('cx-off', () => openModal(`<h3>Desconectar tu reloj</h3><p>FIERRO deja de leer Health Connect. ¿Qué hago con lo que ya llegó?</p>${B('co-k', 'Conservar mi historial')}${B('co-w', 'Borrar lo que puso el reloj', 'secondary')}<p class="small muted">Lo que escribiste tú no se toca en ningún caso.</p>${B('co-x', 'Cancelar', 'ghost')}`, m => {
    const f = wipe => { const B0 = JSON.stringify({ d: DB.days, w: DB.watch }); cxRevoke(wipe); openWatch(); render(currentTab); snack('Reloj desconectado', wipe ? 'Recuperar datos' : '', wipe ? () => { const o = JSON.parse(B0), off = DB.watch.cx.off; DB.days = o.d; DB.watch = o.w; DB.watch.hcOn = false; DB.watch.cx.off = off; saveData(); render(currentTab); } : null); };
    $('#co-k', m).onclick = () => f(false); $('#co-w', m).onclick = () => f(true); $('#co-x', m).onclick = openWatch; }));
  go('wt-test', () => { if (WATCH.testing) { WATCH.testing = false; bridge.watchStop(); } else { WATCH.testing = true; bridge.watchStart('Toca ▶ en tu reloj', 'Prueba de FIERRO'); } wtRender(); });
  go('wt-scan', () => { WATCH.devices = []; bridge.hrScan(); wtRender(); }); go('wt-forget', () => { w.hrDev = null; saveData(); if (hasBridge('hrDisconnect')) bridge.hrDisconnect(); wtRender(); });
  go('wt-x', () => { if (WATCH.testing) { WATCH.testing = false; bridge.watchStop(); } closeModal(); });
  const mx = $('#wt-max', root); if (mx) mx.onchange = () => { const v = num(mx.value); w.maxHr = v && v > 120 && v < 230 ? Math.round(v) : null; saveData(); }; const al = $('#wg-all', root); if (al) al.onchange = () => { w.remoteAll = al.checked; saveData(); };
  wtBindDevices();
}
/** Un dato: lo último que llegó, para compararlo con el reloj. Es la prueba real, hecha por quien lo usa. */
function openCxType(k) {
  const c = cxS(), x = CX_T[k], g = c.got[k], unit = { sleep: 'h', rhr: 'lpm', hrv: 'ms', steps: 'pasos', kcal: 'kcal', akcal: 'kcal' }[k], L = [];
  if (unit) Object.keys(DB.days).sort().reverse().some(d => { const q = (DB.days[d].wx || {})[k]; if (q) L.push([d, q]); return L.length >= 5; });
  openModal(`<h3>${x[1]}</h3><p>${x[2]}.</p>${L.length ? `<div class="cx-lg">${L.map(([d, q]) => `<div><b>${d === todayStr() ? 'Hoy, hasta ahora' : shortDate(d)}</b><small>${k === 'sleep' ? fmt(q.v) : nKcal(q.v)} ${unit}${q.s ? ' · ' + esc(cxApp(q.s)) : ''}${cxSame(cxGet(DB.days[d], k), q.v) ? '' : ' · tú escribiste otro valor y ese se usa'}</small></div>`).join('')}</div>` : g ? `<p>Último dato: ${shortDate(g.d)}${g.s ? ', de ' + esc(cxApp(g.s)) : ''}.</p>` : '<p>No ha llegado ninguno. Puede que la app de tu reloj no lo comparta, o que tu reloj no lo mida. FIERRO funciona sin él.</p>'}
    ${g ? `<h4>¿Es lo mismo que dice tu reloj?</h4><div class="cx-two"><button class="${c.tests[k] === 1 ? '' : 'secondary'}" data-cxt="1">Sí, coincide</button><button class="${c.tests[k] === 0 ? '' : 'secondary'}" data-cxt="0">No coincide</button></div>${k === 'sleep' ? '<p class="small muted">Puede variar un poco: aquí no se cuentan tus ratos despierto.</p>' : ''}` : ''}
    <button class="ghost block" id="ct-x">Volver</button>`, m => { $('#ct-x', m).onclick = openWatch; $$('[data-cxt]', m).forEach(b => b.onclick = () => { c.tests[k] = +b.dataset.cxt; saveData(); openWatch(); toast(c.tests[k] ? 'Gracias, quedó confirmado' : 'Anotado. Cópiame el informe para revisarlo.'); }); });
}
window.addEventListener('load', () => {
  /* En Nutrición la fila "Hoy llevas" muestra también lo gastado. Mide lo mismo: no baja tu lista de comida. */
  const rf = renderFood; renderFood = function () {
    const r = rf.apply(this, arguments);
    try { const h = nutTab === 'hoy' && $('#view-food .nu-dash .cm-dh'), b = h && wst().hcOn && cxBurn(todayStr()); if (b) { const e = document.createElement('button'); e.className = 'cm-dh cx-dh'; e.id = 'cx-dh'; e.innerHTML = `<span>Comido <b>${nKcal(Math.round(dayTotals(todayStr()).kcal))}</b></span><span>Gastado <b>${cxR(b.v)}</b>${ico('chevron-right', 16)}</span>`; e.onclick = openBalance; h.replaceWith(e); } } catch (e) { console.error(e); }
    return r;
  };
  if (currentTab === 'food') render('food');
});
