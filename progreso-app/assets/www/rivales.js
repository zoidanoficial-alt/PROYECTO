'use strict';
/* ------------------------------------------------------------------ *
 *  FIERRO 57.1 · ¿A quién le ganas?
 *  Tus medidas junto a las publicadas de Tom Holland, Brad Pitt, Zac Efron, Chris Hemsworth, CBum y Arnold.
 *  Honestidad: ninguna es oficial. De los actores solo hay sitios de famosos que se contradicen, por eso
 *  se guarda el rango completo [mín, máx] en pulgadas, tal como se publicó. Nadie publica la cadera.
 *  Reglas: solo adultos; compites con el brazo y el pecho. La cintura se enseña, pero nunca se "gana".
 *  Ellas compiten contra su propia primera medida: no hay medidas de mujeres publicadas con respaldo.
 * ------------------------------------------------------------------ */
const RV = [
  { id: 'holland', n: 'Tom Holland', c: 'Holland', i: 'TH', rol: 'Spider-Man', h: 173, arm: [13, 14], chest: [38, 41], waist: [30, 33] },
  { id: 'pitt', n: 'Brad Pitt', c: 'Pitt', i: 'BP', rol: 'El club de la pelea y Troya', h: 180, arm: [14.25, 15.5], chest: [43, 43], waist: [33, 33] },
  { id: 'efron', n: 'Zac Efron', c: 'Efron', i: 'ZE', rol: 'Baywatch', h: 173, arm: [15, 16], chest: [41, 44], waist: [29, 34] },
  { id: 'hemsworth', n: 'Chris Hemsworth', c: 'Hemsworth', i: 'CH', rol: 'Thor', h: 190, arm: [15, 18], chest: [42, 48], waist: [33, 34] },
  { id: 'cbum', n: 'Chris Bumstead', c: 'CBum', i: 'CB', rol: '6 veces Classic Physique Olympia', h: 185, arm: [20, 21], chest: [51, 51], waist: [29, 30], pro: 1 },
  { id: 'arnold', n: 'Arnold Schwarzenegger', c: 'Arnold', i: 'AS', rol: '7 veces Mr. Olympia', h: 188, arm: [22, 22], chest: [57, 57], waist: [30, 34], pro: 1 }
];
const RV_M = [['arm', 'Brazo'], ['chest', 'Pecho'], ['waist', 'Cintura'], ['hip', 'Cadera']];
const rvCm = (r, k, k2) => r[k] ? r[k].map(x => Math.round(x * 2.54 * (k2 || 1))) : null;
const rvTxt = a => a[0] === a[1] ? String(a[0]) : `${a[0]}–${a[1]}`;
const rvN = v => pzN(Math.round(v * 10) / 10);
/** La medida más reciente de cada parte (no siempre se miden todas el mismo día) y la primera, para compararte contigo. */
function rvMine(k) {
  const L = k === 'waist' ? pzWaists() : (DB.measures || []).filter(m => m[k] > 0).sort((a, b) => a.date < b.date ? -1 : a.date > b.date ? 1 : 0);
  return L.length ? { v: L[L.length - 1][k], date: L[L.length - 1].date, first: L[0][k], from: L[0].date, n: L.length } : null;
}
/** Función pura: v contra el rango [mín, máx] → 'win' | 'par' | 'less'. */
const rvState = (v, a) => v >= a[1] ? 'win' : v >= a[0] ? 'par' : 'less';
/** Función pura: con tu brazo, a quién ya alcanzaste y quién sigue. */
function rvRank(arm) {
  const won = RV.filter(r => rvState(arm, rvCm(r, 'arm')) === 'win'), next = RV.find(r => rvState(arm, rvCm(r, 'arm')) !== 'win') || null;
  if (!next) return { won, next: null };
  const a = rvCm(next, 'arm'), par = arm >= a[0]; return { won, next, par, gap: Math.round(((par ? a[1] : a[0]) - arm) * 10) / 10 };
}
function rvSay(arm) {
  const R = rvRank(arm), last = R.won[R.won.length - 1], cm = R.next && `${rvN(R.gap)} cm`;
  const a = last ? `Ya alcanzaste a ${last.n}. ` : '';
  if (!R.next) return a.trim();
  if (R.par) return `${a}Estás a la par de ${R.next.n}: ${cm} más y lo pasas.`;
  if (R.next.pro) return `${a}No queda actor por delante: lo que sigue es tu propio techo natural.`;
  return `${a}Sigue ${R.next.n}: te ${R.gap === 1 ? 'falta' : 'faltan'} ${cm} para empatarlo.`;
}
/** "Tú contra ti": cada parte desde tu primera medida. */
function rvSelf() {
  const xs = RV_M.map(([k, n]) => [k, n, rvMine(k)]).filter(x => x[2] && x[2].n > 1 && x[2].from !== x[2].date);
  if (!xs.length) return '';
  return `<div class="rv-self">${xs.map(([k, n, m]) => { const d = Math.round((m.v - m.first) * 10) / 10; return `<span><small>${n}</small><b>${d ? (d > 0 ? '+' : '−') + rvN(Math.abs(d)) + ' cm' : 'igual'}</b><small>desde ${esc(shortDate(m.from))}</small></span>`; }).join('')}</div>`;
}
/** Escalera: un escalón por persona, a la misma distancia; tu raya cae entre los dos que te tocan. */
function rvLadder(arm) {
  const n = RV.length, mids = RV.map(r => { const a = rvCm(r, 'arm'); return (a[0] + a[1]) / 2; }), at = i => (i + 0.5) / n * 100;
  let k = mids.findIndex(m => m > arm), x;
  if (k === -1) x = 98; else if (k === 0) x = Math.max(2, at(0) * (1 - (mids[0] - arm) / 8)); else x = at(k - 1) + (at(k) - at(k - 1)) * (arm - mids[k - 1]) / (mids[k] - mids[k - 1]);
  return `<span class="rv-bar" aria-hidden="true"><u style="width:${x}%"></u>${RV.map((r, i) => `<i class="${rvState(arm, rvCm(r, 'arm'))}" style="left:${at(i)}%">${r.i}</i>`).join('')}<em style="left:${x}%"></em></span>`;
}
function rvCard() {
  if (!pzAdult()) return '';
  if (fem()) { const s = rvSelf(); return s ? `<div class="card rv" style="margin-top:12px"><h2>Tú contra ti</h2>${s}</div>` : ''; }
  const m = rvMine('arm');
  if (!m) return `<button class="card rv rv-open" data-rvmeas><span class="rv-h"><b>¿A quién le ganas?</b>${ico('chevron-right', 18)}</span><small>Mide tu brazo flexionado y compáralo con Tom Holland, Brad Pitt, Thor y CBum.</small></button>`;
  return `<button class="card rv rv-open" data-rvopen><span class="rv-h"><b>¿A quién le ganas?</b>${ico('chevron-right', 18)}</span>${rvLadder(m.v)}<span class="rv-say"><b>Tu brazo: ${rvN(m.v)} cm.</b> ${esc(rvSay(m.v))}</span></button>`;
}
let RV_UI = { id: null, mine: false };
function openRivals(id, back) {
  const m = rvMine('arm'), R = m && rvRank(m.v); RV_UI = { id: id || (R && R.next && !R.next.pro ? R.next.id : 'hemsworth'), mine: false }; rvDraw(back);
}
function rvDraw(back) {
  const r = RV.find(x => x.id === RV_UI.id), H = Number(DB.profile.height) || 0, can = H >= 140, k2 = RV_UI.mine && can ? H / r.h : 1;
  const row = ([k, n]) => {
    const me = rvMine(k), a = rvCm(r, k, k2); let v = '';
    if (a && me && k !== 'waist') { const s = rvState(me.v, a), g = s === 'par' ? a[1] - me.v : a[0] - me.v; v = s === 'win' ? `<em class="win">${ico('check', 14)} Lo alcanzaste</em>` : s === 'par' ? `<em class="par">A la par</em>` : `<em>Te ${Math.round(g * 10) === 10 ? 'falta' : 'faltan'} ${rvN(g)} cm</em>`; }
    return `<tr><th>${n}</th><td>${me ? rvN(me.v) : '—'}</td><td>${a ? rvTxt(a) : 'Sin dato'}</td></tr>${v ? `<tr class="v"><td colspan="3">${v}</td></tr>` : ''}`;
  };
  const c = rvMine('chest'), w = rvMine('waist'), mid = x => (x[0] + x[1]) / 2, vr = c && w ? c.v / w.v : null, vh = mid(r.chest) / mid(r.waist), self = rvSelf();
  openModal(`<div class="rv"><h3 style="margin:0 44px 10px 0">¿A quién le ganas?</h3>
    <div class="chips" data-hscroll>${RV.map(x => `<button class="chip-btn ${x.id === r.id ? 'on' : ''}" data-rv="${x.id}">${x.c}</button>`).join('')}</div>
    <p class="rv-who"><b>${r.n}</b> · ${r.rol} · ${rvN(r.h)} cm de estatura</p>
    ${can ? `<div class="seg" style="margin-bottom:10px"><button data-rvm="0" class="${RV_UI.mine ? '' : 'on'}">Sus medidas</button><button data-rvm="1" class="${RV_UI.mine ? 'on' : ''}">Con tu estatura</button></div>` : ''}
    <table class="rv-t"><thead><tr><th>cm</th><td>Tú</td><td>${r.c}</td></tr></thead><tbody>${RV_M.map(row).join('')}
      <tr><th>Forma en V<small>pecho entre cintura</small></th><td>${vr ? fmt(vr, 2) : '—'}</td><td>≈ ${fmt(vh, 2)}</td></tr></tbody></table>
    ${RV_UI.mine && can ? `<p class="small muted">Así serían sus medidas si midiera ${rvN(H)} cm como tú, con las mismas proporciones.</p>` : ''}
    ${r.pro ? `<p class="gc-say"><b>Ojo:</b> ${r.n} ha reconocido que usó esteroides y tiene genética de élite. Su tamaño no es una meta natural. La tuya sí la puedo calcular.</p><button class="secondary block" id="rv-pot">Ver mi techo natural</button>` : ''}
    ${self ? `<div class="ds-h">Tú contra ti</div>${self}` : ''}
    ${rvMine('arm') && c ? '' : '<button class="block" id="rv-meas">Agregar mis medidas</button>'}
    <details class="fr-alt"><summary>¿De dónde salen estos números?</summary><p class="small">De sitios de fitness y de famosos. No son oficiales: muchas veces no coinciden, y por eso ves un rango. ${r.pro ? 'Tampoco dicen si se midió en competencia o fuera de temporada.' : 'Ni él ni su entrenador las han confirmado, que sepamos, y cambian con cada papel.'} De la cadera no encontramos dato. La cintura no se compite: la tuya sana es la que mide menos de la mitad de tu estatura. Sin afiliación con ellos.</p></details>
    <button class="ghost block" id="rv-x">${back ? '← Volver' : 'Cerrar'}</button></div>`, m => {
    $$('[data-rv]', m).forEach(b => b.onclick = () => { RV_UI.id = b.dataset.rv; rvDraw(back); });
    const on = $('.chip-btn.on', m); if (on) on.parentElement.scrollLeft = on.offsetLeft - 60;
    $$('[data-rvm]', m).forEach(b => b.onclick = () => { RV_UI.mine = b.dataset.rvm === '1'; rvDraw(back); });
    const p = $('#rv-pot', m); if (p) p.onclick = () => openPotential(() => rvDraw(back));
    const q = $('#rv-meas', m); if (q) q.onclick = () => openMeasureForm();
    $('#rv-x', m).onclick = () => back ? back() : closeModal();
  });
}
function rvBind(root, back) {
  $$('[data-rvopen]', root).forEach(b => b.onclick = () => openRivals(null, back));
  $$('[data-rvmeas]', root).forEach(b => b.onclick = () => openMeasureForm());
}
