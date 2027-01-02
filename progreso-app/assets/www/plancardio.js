'use strict';
/* =====================================================================
 *  76.0 · CARDIO EN TU DÍA Y COLORES POR DEPORTE
 *  Pedido del dueño: poner cardio desde los entrenamientos del calendario, y estos colores:
 *  HYROX verde · Cardio azul · Gym rojo · Spartan dorado.
 *  - El cardio se suma al día: no quita tus pesas. Un día puede llevar los dos.
 *  - Igual que las pesas, se guarda solo en esa fecha y repetir es un interruptor.
 *  DB.profile.dx = { 'AAAA-MM-DD': [x] } · DB.profile.dxw = { 0..6: [x] } (se repite)
 *  x = { id, k: 'c', q: aparato, ses, min } o { id, k: 's', w: sesión Spartan }
 * ===================================================================== */
const dxOf = d => { const a = (DB.profile.dx || {})[d]; return a !== undefined ? a : (DB.profile.dxw || {})[weekdayIdx(d)] || []; };
const dxWeekly = d => (DB.profile.dx || {})[d] === undefined && dxOf(d).length > 0;
function dxPut(d, L) { const o = DB.profile.dx = DB.profile.dx || {}; if (L.length || ((DB.profile.dxw || {})[weekdayIdx(d)] || []).length) o[d] = L; else delete o[d]; }
const dxName = x => x.k === 's' ? (wodById(x.w) || {}).n || 'Spartan' : x.q === 'correr' ? 'Correr' : (CA_M[x.q] || {}).n || 'Cardio';
const dxSub = x => { if (x.k === 's') return 'Spartan'; if (x.q === 'cinta') { const w = tmWorkouts()[x.ses]; return w ? w.name : 'Libre'; } const s = CA_SES[x.ses]; return ['sua', 'lib'].includes(x.ses) || !s ? `${x.q === 'correr' ? 'Con GPS' : 'Suave'} · ${x.min || 20} min` : `${s.n} · ${Math.round(caDur(s.st()) / 60)} min`; };
const dxPic = x => x.k === 's' ? `<span class="ca-pic d">${ico('mountain', 22)}</span>` : x.q === 'correr' ? `<span class="ca-pic d">${ico('footprints', 22)}</span>` : caPic(x.q);
const dxDone = (d, x) => x.k === 's' ? wodLog('spartan').some(y => y.date === d) : caLog().some(y => y.date === d && (y.q === x.q || (x.q === 'correr' && y.src === 'act' && /^Correr|^Carrera/.test(y.n))));
/** Lo que falta de hoy en adelante. */
const dxLeft = d => d < todayStr() ? [] : dxOf(d).filter(x => !dxDone(d, x));
/** Cuántas veces has hecho hoy ese cardio. */
const dxN = x => { const t = todayStr(); return x.k === 's' ? wodLog('spartan').filter(y => y.date === t).length : caLog().filter(y => y.date === t && (y.q === x.q || (x.q === 'correr' && y.src === 'act' && /^Correr|^Carrera/.test(y.n)))).length; };
/** 82.2 · d: de qué día viene. Se hace hoy; si era de otro día, al terminar pregunta si lo quita de allá. */
let DX_ASK = 0;
function dxAskMove() {
  const F = DB.profile.dxF; if (!F || DX_ASK || caLive()) return; if (F.on !== todayStr()) { delete DB.profile.dxF; return; } const x = dxOf(F.d).find(y => y.id === F.id); if (!x || F.d <= F.on) return; if (dxN(x) <= F.n) return;
  DX_ASK = 1; setTimeout(() => { DX_ASK = 0; if ($('#modal-bg').classList.contains('open') || DB.profile.dxF !== F) return; delete DB.profile.dxF; saveData(); const w = fdW(F.d); const q = $('#snack'); if (q) q.classList.remove('show');
    openModal(`<h3>Ya hiciste el cardio del ${w}</h3><p>Hoy quedó registrado. ¿Quito ${esc(dxName(x).toLowerCase())} del ${w}?</p><div class="fi-b"><button id="dm-y">Sí, quitarlo</button><button class="secondary" id="dm-n">Dejarlo</button></div>`, m => { $('#dm-n', m).onclick = () => closeModal(); $('#dm-y', m).onclick = () => { closeModal(true); dxDel(F.d, dxOf(F.d).indexOf(x)); }; }); }, 700);
}
/** Flecha del cardio en curso. Menos de un minuto: cancela y vuelve. Más: pregunta. */
function dxBack() {
  const L = caLive(); if (!L) return; const F = DB.profile.dxF, out = () => { const o = JSON.stringify(L), f = F && JSON.stringify(F); delete DB.profile.dxF; caDrop(); renderTrain(); if (F && F.d >= todayStr()) openDate(F.d); snack('Cardio cancelado', 'Deshacer', () => { caS().live = JSON.parse(o); if (f) DB.profile.dxF = JSON.parse(f); saveData(); caGo(); }); };
  if (caSec(L) < 60) return out(); const n = Math.round(caSec(L) / 60);
  openModal(`<h3>¿Salir del cardio?</h3><p>Llevas ${n} ${n === 1 ? 'minuto' : 'minutos'}.</p><button class="block" id="db-go">Seguir con el cardio</button><button class="secondary block" id="db-ok" style="margin-top:8px">Terminar y guardar</button><button class="ghost block bs-del" id="db-del" style="margin-top:8px">Borrar este cardio</button>`, m => { $('#db-go', m).onclick = () => closeModal(); $('#db-ok', m).onclick = () => { closeModal(true); caFinish(); }; $('#db-del', m).onclick = () => { closeModal(true); out(); }; });
}
function dxStart(x, d) {
  if (!caLive()) DB.profile.dxF = { d: d || todayStr(), id: x.id, n: dxN(x), on: todayStr() }; saveData(); closeModal(true); if (x.k === 's') return startWod(x.w); if (x.q === 'correr') { TRV = 'cardio'; return startRun({ title: 'Carrera libre', cinta: false }); }
  if (x.q === 'cinta') { const w = tmWorkouts()[x.ses] || tmWorkouts().free; TRV = 'cardio'; return startRun({ title: w.name, segs: w.segs, cinta: true, note: w.segs ? w.note : null }); }
  if (x.q === 'nado') return caForm({ q: 'nado', date: todayStr(), min: x.min || '', rpe: 3, ses: 'lib' }); caStart(x.q, CA_SES[x.ses] ? x.ses : 'sua', x.min || 20);
}
const dxDel = (d, i, re) => { const x = dxOf(d)[i]; if (x) mrDo(`${dxName(x)} eliminado del ${fdShort(d).toLowerCase()}`, () => dxPut(d, dxOf(d).filter((_, j) => j !== i)), re); };
const dxAdd = (d, x, re) => mrDo(`${dxName(x)}: ${fdLong(d).toLowerCase()}`, () => dxPut(d, dxOf(d).concat(Object.assign({ id: uid() }, x))), re);
/** El cardio de un día, con deslizar para eliminar. */
function dxHtml(d) {
  const L = dxOf(d), t = d === todayStr(); if (!L.length) return '';
  return `<div class="ds-h dx-h"><i class="kc"></i>Cardio</div><div class="fd-l">${L.map((x, i) => { const ok = dxDone(d, x); return `<div class="fd-r" data-dxx="${i}"><button class="fd-b" data-dxo="${i}">${dxPic(x)}<span class="grow"><b>${esc(dxName(x))}</b><small>${esc(dxSub(x))}</small></span></button>${ok ? `<em class="dx-ok">${ico('check', 16)}Hecho</em>` : `<button class="dx-go" data-dxg="${i}">Iniciar</button>`}<button class="icon-btn fd-t" data-dxt="${i}" aria-label="Eliminar ${esc(dxName(x))}">${ico('trash-2', 18)}</button></div>`; }).join('')}</div>${t || clPlan(d) ? '' : `<p class="small muted fd-hoy">Si lo inicias, lo haces hoy, aunque está en tu ${fdW(d)}.</p>`}
    <label class="fd-rep"><span class="grow"><b>Repetir el cardio cada ${fdW(d)}</b><small>${dxWeekly(d) ? 'Apágalo para dejarlo solo este día' : 'Ahora es solo de este día'}</small></span><input type="checkbox" role="switch" id="dx-rep" ${dxWeekly(d) ? 'checked' : ''}></label>`;
}
function dxBind(m, d, re) {
  const L = dxOf(d); $$('[data-dxt]', m).forEach(b => b.onclick = () => dxDel(d, Number(b.dataset.dxt), re)); $$('[data-dxg]', m).forEach(b => b.onclick = () => dxStart(L[b.dataset.dxg], d));
  $$('[data-dxo]', m).forEach(b => b.onclick = () => { const i = Number(b.dataset.dxo); dxPick(d, re, L[i].k, i); });
  const r = $('#dx-rep', m), k = weekdayIdx(d); if (r) r.onchange = () => mrDo(r.checked ? `Cardio cada ${fdW(d)}` : `Cardio solo el ${fdLong(d).toLowerCase()}`, () => { const p = DB.profile, c = JSON.parse(JSON.stringify(dxOf(d))); p.dxw = p.dxw || {}; p.dx = p.dx || {}; if (r.checked) { p.dxw[k] = c; delete p.dx[d]; } else { delete p.dxw[k]; p.dx[d] = c; } }, re);
}
/** Elegir cardio (k = 'c') o Spartan (k = 's') para una fecha. i: cambia uno que ya estaba. */
function dxPick(d, back, k, i) {
  const put = x => { const fin = back || (() => openDate(d)); if (i == null) dxAdd(d, x, fin); else mrDo(`${dxName(x)}: cambiado`, () => dxPut(d, dxOf(d).map((y, j) => j === i ? Object.assign({ id: y.id }, x) : y)), fin); }, out = () => back ? back() : openDayPick(d);
  const show = (h, up, f) => openModal(`<div class="ca dx">${h}<button class="ghost block" id="dx-x">← Volver</button></div>`, m => { m.scrollTop = 0; LV.cur = { again: () => {}, dirty: () => false, back: up }; $('#dx-x', m).onclick = up; f(m); });
  const row = (at, n, s, r) => `<button class="kit-item" ${at}><span class="grow"><b>${esc(n)}</b><small>${esc(s)}</small></span><em>${r}</em></button>`;
  if (k === 's') return show(`<h3 class="mt-t">Spartan · ${fdShort(d).toLowerCase()}</h3><div class="kit-list">${WODS.spartan.map(w => row(`data-dxs="${w.id}"`, w.n, w.why, w.cap ? w.cap + ' min' : '')).join('')}</div>`, out, m => $$('[data-dxs]', m).forEach(b => b.onclick = () => put({ k: 's', w: b.dataset.dxs })));
  const home = () => {
    const use = {}; caLog().forEach(x => { if (x.q) use[x.q] = (use[x.q] || 0) + 1; }); const ids = Object.keys(CA_M).filter(q => !CA_M[q].out), my = ids.filter(q => caHas(q) || use[q]).sort((a, b) => (use[b] || 0) - (use[a] || 0)), more = ids.filter(q => !my.includes(q)), tile = q => `<button class="ca-t" data-dxq="${q}">${caPic(q)}<b>${CA_M[q].n}</b></button>`;
    show(`<h3 class="mt-t">Cardio · ${fdShort(d).toLowerCase()}</h3><div class="ca-g">${my.map(tile).join('')}</div>${more.length ? `<details class="fr-alt"><summary>Más aparatos</summary><div class="ca-g">${more.map(tile).join('')}</div></details>` : ''}
      <div class="ds-h">Sin aparato</div><div class="ca-o"><button data-dxq="correr">${ico('footprints', 18)}<b>Correr</b></button>${Object.keys(CA_M).filter(q => CA_M[q].out).map(q => `<button data-dxq="${q}">${ico(CA_ICO[q], 18)}<b>${CA_M[q].n}</b></button>`).join('')}</div>`, out, m => $$('[data-dxq]', m).forEach(b => b.onclick = () => ses(b.dataset.dxq)));
  };
  const ses = q => {
    const M = CA_M[q] || { n: 'Correr', d: 'Con GPS: mide tu distancia, ritmo y ruta.' }, W = q === 'cinta' ? tmWorkouts() : null, guided = CA_M[q] && !W && q !== 'nado'; let min = caS().mins || 20;
    show(`<div class="ca-mh">${dxPic({ k: 'c', q })}<div><h3>${M.n}</h3><p>${M.d}</p></div></div>
      ${W ? `<div class="kit-list">${['incl', 'walk', 'int', 'hill', 'free'].map(s => row(`data-dxt2="${s}"`, W[s].name, W[s].who, W[s].segs ? Math.round(W[s].segs.reduce((a, z) => a + (z.sec || 0), 0) / 60) + ' min' : 'Libre')).join('')}</div>`
        : `<small class="mq-lbl">Suave, ¿cuántos minutos?</small><div class="seg dx-m">${[10, 20, 30, 45, 60].map(n => `<button data-dxm="${n}" class="${n === min ? 'on' : ''}">${n}</button>`).join('')}</div><button class="block" id="dx-ok">Ponerlo el ${fdShort(d).toLowerCase()}</button>
        ${guided ? `<div class="ds-h">O una sesión guiada</div><div class="kit-list">${caSesOf(q).filter(s => !['sua', 'lib'].includes(s)).map(s => row(`data-dxt2="${s}"`, CA_SES[s].n, CA_SES[s].d, Math.round(caDur(CA_SES[s].st()) / 60) + ' min')).join('')}</div>` : ''}`}`, home, m => {
      $$('[data-dxm]', m).forEach(b => b.onclick = () => { min = Number(b.dataset.dxm); $$('[data-dxm]', m).forEach(c => c.classList.toggle('on', c === b)); }); const o = $('#dx-ok', m); if (o) o.onclick = () => put({ k: 'c', q, ses: 'sua', min }); $$('[data-dxt2]', m).forEach(b => b.onclick = () => put({ k: 'c', q, ses: b.dataset.dxt2 }));
    });
  };
  if (i != null) ses(dxOf(d)[i].q); else home();
}
/** Cada deporte con su color. g gym · c cardio · h HYROX · e Spartan. Devuelve { done, plan } en orden. */
const DX_K = ['g', 'h', 'e', 'c'], DX_N = { g: 'Gym', c: 'Cardio', h: 'HYROX', e: 'Spartan' };
function dxKinds(d, M) { const k = M || {}, done = DX_K.filter(x => k[x]), p = {}, t = todayStr(); if (d >= t) { if (!k.g && !k.h) { const w = clPlan(d); if (w) p[w.hyrox ? 'h' : 'g'] = 1; } dxLeft(d).forEach(x => { const q = x.k === 's' ? 'e' : 'c'; if (!k[q] || x.k === 'c') p[q] = 1; }); } return { done, plan: DX_K.filter(x => p[x] && !k[x]) }; }
SD_K.unshift(['.fd-r[data-dxx]', r => dxDel(FD.d, Number(r.dataset.dxx), FD.re)]);

window.addEventListener('load', () => {
  const o = DB.profile.dx; if (o) { const a = addDays(todayStr(), -120); Object.keys(o).forEach(d => { if (d < a) delete o[d]; }); }
  /* En el calendario, lo que falta de hoy se empieza desde ahí */
  const cd = clDetail; clDetail = function (d) {
    const r = cd.apply(this, arguments), t = todayStr(); if (d < t) return r; const L = dxLeft(d), gym = DB.sessions.some(s => s.date === d && s.end);
    const add = d === t && gym ? '<button class="cl-m" id="cl-ca">Añadir cardio</button>' : ''; if (!L.length) return r + add;
    const rows = L.map(x => `<div class="cl-x">${dxPic(x)}<span class="grow"><b>${esc(dxName(x))}</b><small>${esc(dxSub(x))}</small></span><button class="dx-go" data-dxid="${x.id}">Iniciar</button></div>`).join(''), none = !clPlan(d) && !gym && /<b>Descanso<\/b>/.test(r);
    return none ? r.replace('<b>Descanso</b>', '<b>Cardio</b>').replace(/<span>Recuperar[^<]*<\/span>/, '').replace(/<button class="cl-m" id="cl-ch">[^<]*<\/button>/, '') + rows + '<button class="cl-m" id="cl-ch">Ver o cambiar este día</button>' : r + `<div class="cl-s">${d === t && gym ? 'Te falta' : 'Cardio'}</div>` + rows + add;
  };
  const cb = clBind; clBind = function (v) { const r = cb.apply(this, arguments); $$('.cl [data-dxid]', v).forEach(b => b.onclick = () => dxStart(dxOf(CL.d).find(x => x.id === b.dataset.dxid), CL.d)); const a = $('#cl-ca', v); if (a) a.onclick = () => dxPick(CL.d, () => closeModal(), 'c'); return r; };
  /* En el espacio de Cardio: lo de hoy, a la vista */
  const ch = caHtml; caHtml = function () { const r = ch.apply(this, arguments), x = caLive() ? null : dxLeft(todayStr()).find(y => y.k === 'c'); return x ? r.replace('<p class="ca-tip">', `<button class="qs-card" id="dx-hoy">${ico('play', 22)}<span class="grow"><b>Hoy te toca: ${esc(dxName(x).toLowerCase())}</b><small>${esc(dxSub(x))}</small></span>${ico('chevron-right', 18)}</button><p class="ca-tip">`).replace('class="qs-card" id="ca-rep"', 'class="kit-item" id="ca-rep"') : r; };
  const rd = render; render = function () { const r = rd.apply(this, arguments); dxAskMove(); return r; }; const rt = renderTrain; renderTrain = function () { const r = rt.apply(this, arguments); dxAskMove(); return r; };
  const lh = caLiveHtml; caLiveHtml = function () { return lh.apply(this, arguments).replace('<div class="ca-lh">', `<div class="ca-lh"><button class="icon-btn sess-back" id="ca-bk" aria-label="Regresar">${ico('arrow-left', 22)}</button>`); }; const lb = caLiveBind; caLiveBind = function (v) { const r = lb.apply(this, arguments), b = $('#ca-bk', v); if (b) b.onclick = dxBack; return r; };
  const cr = caRender; caRender = function (v) { const r = cr.apply(this, arguments), b = $('#dx-hoy', v); if (b) b.onclick = () => dxStart(dxLeft(todayStr()).find(y => y.k === 'c')); return r; };
  if (currentTab === 'train') renderTrain();
});
