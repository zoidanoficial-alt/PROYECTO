'use strict';
/* =====================================================================
 *  68.0 · MODO OLYMPIA · pantallas (las cuentas están en arena.js)
 *  Todo vive en las hojas de siempre. En Entrenar es un renglón junto al de tus medallas; en la sesión, un marcador que
 *  toma el lugar del texto de ánimo. Nada se abre solo ni empuja el botón de guardar.
 * ===================================================================== */
Object.assign(ICONS_L, {   // Lucide, licencia ISC
  swords: '<polyline points="14.5 17.5 3 6 3 3 6 3 17.5 14.5"/><line x1="13" x2="19" y1="19" y2="13"/><line x1="16" x2="20" y1="16" y2="20"/><line x1="19" x2="21" y1="21" y2="19"/><polyline points="14.5 6.5 18 3 21 3 21 6 17.5 9.5"/><line x1="5" x2="9" y1="14" y2="18"/><line x1="7" x2="4" y1="17" y2="20"/><line x1="3" x2="5" y1="19" y2="21"/>',
  ghost: '<path d="M9 10h.01"/><path d="M15 10h.01"/><path d="M12 2a8 8 0 0 0-8 8v12l3-3 2.5 2.5L12 19l2.5 2.5L17 19l3 3V10a8 8 0 0 0-8-8z"/>',
  crown: '<path d="M11.562 3.266a.5.5 0 0 1 .876 0L15.39 8.87a1 1 0 0 0 1.516.294L21.183 5.5a.5.5 0 0 1 .798.519l-2.834 10.246a1 1 0 0 1-.956.734H5.81a1 1 0 0 1-.957-.734L2.02 6.02a.5.5 0 0 1 .798-.519l4.276 3.664a1 1 0 0 0 1.516-.294z"/><path d="M5 21h14"/>',
  users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>'
});
const arIni = n => n === 'Mamdouh Elssbiay' ? 'BR' : String(n || '?').split(' y ')[0].split(/\s+/).filter(w => !/^(y|de|el|van|v\.)$/i.test(w)).slice(0, 2).map(w => w[0]).join('').toUpperCase() || '?';
const arFace = (n, c) => `<span class="ar-f ${c || ''}" aria-hidden="true">${esc(arIni(n))}</span>`;
const arMe = () => DB.profile.name || 'Tú';
const arHead = (t, s) => `<div class="ar-h"><h3>${esc(t)}</h3>${s ? `<p>${s}</p>` : ''}</div>`;
const arBack = '<button class="ghost block" id="ar-x">← Volver</button>';
const arLi = (id, ic, t, s, on) => `<button class="kit-item" id="${id}">${ico(ic, 22)}<span class="grow"><b>${t}</b><small>${s}</small></span>${on ? '<i class="ar-dot"></i>' : ''}${ico('chevron-right', 18)}</button>`;
const arVsRow = (e, sc, b) => `<div class="ar-vs"><span class="ar-p">${arFace(arMe(), 'me')}<b>${sc}</b><small>${esc(arMe())}</small></span><span class="ar-mid"><em>VS</em></span><span class="ar-p r">${arFace(e.p[0])}<b>${b[0]}</b><small>${esc(e.p[0])}</small></span></div>`;
/** Barra de 0 a 100 con las tres marcas del podio. */
const arTrack = (s, b) => `<div class="ar-tr" role="img" aria-label="Llevas ${s} puntos. El campeón tiene ${b[0]}"><i class="${s >= b[0] ? 'win' : ''}" style="width:${Math.min(100, s)}%"></i>${[2, 1, 0].map(k => `<u class="${k ? '' : 'c'}${s >= b[k] ? ' on' : ''}" style="left:${b[k]}%"></u>`).join('')}</div><p class="ar-tl">3.º con ${b[2]} · 2.º con ${b[1]} · <b>campeón con ${b[0]}</b></p>`;

/* ---------- Pantalla principal ---------- */
function openArena(back) {
  if (!arFull()) return openGhost(back); arSettle(); if (arPend().length) return openArResult(back);
  const S = arS(), L = arLife(), re = () => openArena(back), T = Object.keys(S.tt || {}).length;
  const du = arSex() === 'm' ? arDuels(arDefMode()).filter(d => d.n === 5).length : 0, more = `<div class="kit-list ar-list">
      ${S.wk ? arLi('ar-map', 'map', 'El mapa', `${arWins()} ganados · siguiente parada ${arNow().y}`) : ''}
      ${arSex() === 'm' ? arLi('ar-du', 'swords', 'Duelos de fuerza', `${du ? `${du} de ${arDuels(arDefMode()).length} vencidos` : 'Las marcas reales de los campeones, ajustadas a tu peso'}`) : ''}
      ${arLi('ar-gh', 'ghost', 'Tu fantasma', L.w + L.l ? `Tú ${rmN(L.w)}, tu pasado ${rmN(L.l)}` : 'Tú contra tu mejor marca reciente')}
      ${arLi('ar-ti', 'crown', 'Tus títulos', T ? `${T} ${T === 1 ? 'ganado' : 'ganados'}` : 'El primero está cerca')}
      ${arLi('ar-lg', 'users', 'Liga con amigos', (S.lg || []).length ? `${S.lg.length + 1} en tu liga` : 'Rétalos sin compartir tu peso')}</div>`;
  const J = arJ(), jue = `<div class="ds-h">También cuenta (opcional)</div><div class="ar-j">${[['sl', 'moon', 'Dormir 7 horas'], ['pr', 'utensils', 'Llegar a mi proteína']].map(([k, i, n]) => `<label class="habit"><input type="checkbox" data-arj="${k}" ${((S.jn && S.jn.j) || J)[k] ? 'checked' : ''}> ${n}</label>`).join('')}</div>
    <p class="small muted" style="margin:4px 0 0">${S.jn ? 'El cambio empieza el lunes, para que la pelea sea pareja.' : 'Márcalo solo si lo anotas en FIERRO. Los días sin anotar cuentan como no cumplidos.'}</p>`;
  let main;
  if (!S.wk) {
    const e = arEds()[0]; main = `${arHead(AR_BRAND.mode, `Cada semana te enfrentas a un ${arBrand()} de verdad, desde ${e.y} hasta 2026. Le ganas entrenando.`)}
      <div class="ar-card">${arFace(e.p[0], 'big')}<div><small>Tu primer rival</small><b>${esc(e.p[0])}</b><span>${arBrand()} ${e.y}</span></div></div>
      <ul class="ar-ul"><li>${ico('calendar', 18)}<span>Cumple los entrenos que planeaste.</span></li><li>${ico('ghost', 18)}<span>Supera tus propias marcas: una repetición más ya cuenta.</span></li><li>${ico('trophy', 18)}<span>Si le ganas, avanzas en el mapa. Si no, hay revancha.</span></li></ul>
      <button class="block" id="ar-start">Empezar contra ${esc(arShort(e.p[0]))}</button>`;
  } else {
    const e = arNow(), b = arBar(e), x = arScore(S.wk), wait = S.wk > weekKey(todayStr()), can = arCan(), r = arRank();
    main = `<div class="ar-top"><small>${arBrand()} · ${esc(arEraN(e.y))}</small><h3>${e.y}</h3><span class="ar-rk">${ico('crown', 14)}${r.n}</span></div>
      ${arVsRow(e, wait ? '–' : x.s, b)}${wait ? '' : arTrack(x.s, b)}
      <p class="ar-tip">${esc(arTip())}${arSolo(e) ? ' Ese año el campeón no tuvo rival, por eso pide menos.' : ''}</p>
      ${can ? `<button class="block" id="ar-claim">${ico('trophy', 18, 'lead')}Reclamar el título de ${e.y}</button>` : ''}
      ${wait || (x.none && !x.act) ? '' : `<div class="ar-parts">${x.P.map(p => `<div><span>${ico(p.ico, 16)}<b>${p.n}</b><small>${esc(p.t)}</small></span><em>${Math.round(p.pts)}<small>/${Math.round(p.of)}</small></em><i><u style="width:${Math.min(100, p.v / p.max * 100)}%"></u></i></div>`).join('')}</div>`}`;
  }
  openModal(`<div class="ar">${main}${more}
    <details class="fr-alt" id="ar-cfg"><summary>Cómo se califica y ajustes</summary>
      <p class="small">Entrenos 30 puntos, tu fantasma 40, tus series 20 y, si quieres, descanso y proteína 10. Si algo no aplica, se reparte entre lo demás. Entrenar de más no suma y bajar de peso no cuenta para nada.</p>
      <p class="small">En semana de descarga tu fantasma descansa: ganas cumpliéndola. Si no entrenas, el campeón te espera.</p>
      <p class="small muted">Los campeones y los años son reales. Los puntos y lo que pide cada uno son un juego de FIERRO, no un estudio. Muchos profesionales han usado esteroides: compararte con ellos aquí es diversión, no una meta de salud.</p>
      ${jue}<button class="linkish" id="ar-off" style="margin-top:10px">Apagar ${AR_BRAND.mode}</button></details>
    <button class="ghost block" id="ar-x">${back ? '← Volver' : 'Cerrar'}</button></div>`, m => {
    m.scrollTop = 0; const on = (id, f) => { const b = $('#' + id, m); if (b) b.onclick = f; };
    on('ar-start', () => { arStart(); vibrate(60); arRefresh(); openArena(back); });
    on('ar-claim', () => { if (arClaim()) { arRefresh(); openArResult(back); } });
    on('ar-map', () => openArMap(re)); on('ar-du', () => openArDuels(re)); on('ar-gh', () => openGhost(re)); on('ar-ti', () => openArTitles(re)); on('ar-lg', () => openLeague(re));
    on('ar-off', () => { S.off = true; saveData(); closeModal(); arRefresh(); snack(`${AR_BRAND.mode} apagado. Tu avance se queda guardado.`, 'Deshacer', () => { delete S.off; saveData(); arRefresh(); }); });
    on('ar-x', () => back ? back() : closeModal());
    $$('[data-arj]', m).forEach(c => c.onchange = () => { const j = {}; $$('[data-arj]', m).forEach(q => { j[q.dataset.arj] = q.checked; }); if (S.wk && arScore(S.wk).act) S.jn = { wk: addDays(weekKey(todayStr()), 7), j }; else S.j = j; saveData(); openArena(back); const d = $('#ar-cfg'); if (d) { d.open = true; d.scrollIntoView({ block: 'center' }); } });
  });
}
const arRefresh = () => { if (currentTab === 'train' && !activeSession()) keepScroll(renderTrain); else if (currentTab === 'progress') keepScroll(renderProgress); else if (currentTab === 'more') keepScroll(renderMore); };

/* ---------- Resultado de la semana ---------- */
const AR_LACK = { ses: 'Faltaron entrenos', gh: 'Tu fantasma te ganó varios rounds', ser: 'Quedaron series sin hacer', des: 'Faltó descanso o proteína' };
function openArResult(back) {
  const S = arS(), L = arPend(), r = L[0]; if (!r) return openArena(back);
  const e = arEds().find(x => x.y === r.y), win = r.pl === 1, retro = L.filter(x => x.retro), many = r.retro && retro.length > 1, last = many ? retro[retro.length - 1] : r, nx = arNow(), P = win ? [arMe(), e.p[0], e.p[1]] : r.pl === 2 ? [e.p[0], arMe(), e.p[1]] : r.pl === 3 ? [e.p[0], e.p[1], arMe()] : [e.p[0], e.p[1], e.p[2]];
  const low = (r.P || []).slice().sort((a, b) => (b[2] - b[1]) - (a[2] - a[1]))[0], ti = arCatalog().filter(t => (S.tt || {})[t.id] && (t.who === e.p[0] && t.g === 'camp' || t.g === 'era' && t.y === arDec(r.y)) && t.p[0] >= t.p[1]);
  (many ? retro : [r]).forEach(x => { x.seen = 1; }); saveData(); arRefresh();
  const pod = many ? `<div class="ar-won">${retro.map(x => `<span>${ico('trophy', 18)}<b>${x.y}</b><small>${esc(arShort(arEds().find(q => q.y === x.y).p[0]))}</small></span>`).join('')}</div>`
    : `<div class="ar-pod">${[1, 0, 2].map(k => P[k] ? `<div class="p${k + 1}${P[k] === arMe() ? ' me' : ''}">${arFace(P[k], P[k] === arMe() ? 'me' : '')}<small>${esc(P[k] === arMe() ? arMe() : arShort(P[k]))}</small><i>${k + 1}</i></div>` : '<div></div>').join('')}</div>`;
  openModal(`<div class="ar ar-res ${win ? 'win' : ''}">
    <small class="ar-ey">${many ? 'Tu historial ya compitió' : `${arBrand()} ${r.y} · ${r.pl === 4 ? 'fuera del podio' : r.pl + '.º lugar'}`}</small>
    <h3>${many ? `Empiezas con ${retro.length} títulos` : win ? `Ganaste el ${arBrand()} de ${r.y}` : `Esta la ganó ${esc(arShort(e.p[0]))}`}</h3>${pod}
    <p class="ar-say">${many ? `Tus últimas semanas les ganan a ${esc([...new Set(retro.map(x => arShort(arEds().find(q => q.y === x.y).p[0])))].join(' y '))}.` : win ? `${r.s} a ${r.b}. Venciste a ${esc(arSolo(e) ? e.p[0] + ', que ese año no tuvo rival' : e.p.filter(Boolean).join(', ').replace(/, ([^,]*)$/, ' y $1'))}.`
      : `${r.b} a ${r.s}. ${low ? AR_LACK[low[0]] + '.' : ''} La revancha ya empezó.`}${r.pl === 2 && arSex() === 'm' ? ' Jay Cutler quedó segundo cuatro veces y terminó con cuatro títulos.' : ''}</p>
    ${ti.length && win ? ti.map(t => `<div class="ar-new">${ico('crown', 20)}<span><small>Título nuevo</small><b>${esc(t.n)}</b></span></div>`).join('') : ''}
    ${L.length > (many ? retro.length : 1) ? '<button class="block" id="ar-nx">Ver el siguiente resultado</button>' : `<button class="block" id="ar-nx">${win ? `Siguiente parada: ${nx.y}, ${esc(arShort(nx.p[0]))}` : 'Ver mi revancha'}</button>`}
    ${win ? `<button class="secondary block" id="ar-sh" style="margin-top:8px">${ico('share-2', 17, 'lead')}Presumir</button>` : ''}</div>`, m => {
    m.scrollTop = 0; if (win && hypeOn()) { hypeSound('win'); vibrate([60, 40, 60, 40, 180]); if (!reduceMotion()) burst($('.ar-pod .me, .ar-won', m)); }
    $('#ar-nx', m).onclick = () => openArena(back); const s = $('#ar-sh', m); if (s) s.onclick = () => arShare(last, () => openArena(back));
  });
}

/* ---------- El mapa ---------- */
function openArMap(back) {
  const S = arS(), E = arEds(), now = arNow(), W = {}; (S.h || []).forEach(r => { if (r.pl === 1) W[r.y] = r; });
  const ng = S.ng ? E.length : S.i || 0, X = [17, 50, 83], H = 88, D = [...new Set(E.map(e => arDec(e.y)))]; let k = 0;
  const pt = i => { const r = Math.floor(i / 3), c = i % 3; return [X[r % 2 ? 2 - c : c], r * H + 40]; };
  const road = n => { let d = ''; for (let i = 0; i < n; i++) { const [x, y] = pt(i); if (!i) { d = `M${x} ${y}`; continue; } const [a, b] = pt(i - 1), o = x > 50 ? 13 : -13; d += b === y ? ` L${x} ${y}` : ` C${a + o} ${b} ${x + o} ${y} ${x} ${y}`; } return d; };
  const eras = D.map(d => { const L = E.filter(e => arDec(e.y) === d), i0 = k; k += L.length; const won = L.filter((e, i) => i0 + i < ng).length, h = Math.ceil(L.length / 3) * H, lock = i0 > (S.i || 0) && !S.ng;
    return `<section class="ar-era${won === L.length ? ' full' : ''}${lock ? ' lock' : ''}" style="--e:${D.indexOf(d)}"><div class="ar-eh"><span><b>${esc((arSex() === 'f' ? AR_ERA_F : AR_ERA)[d])}</b><small>${L[0].y} a ${L[L.length - 1].y}</small></span><em>${won}/${L.length}</em></div>
      <div class="ar-road" style="height:${h}px"><svg viewBox="0 0 100 ${h}" preserveAspectRatio="none" aria-hidden="true"><path d="${road(L.length)}"/>${won > 1 || (won && won < L.length) ? `<path class="on" d="${road(Math.min(L.length, won + (won < L.length ? 1 : 0)))}"/>` : ''}</svg>
        ${L.map((e, i) => { const [x, y] = pt(i), st = i0 + i < ng ? 'won' : e.y === now.y ? 'now' : 'off'; return `<button class="ar-n ${st}" data-ary="${e.y}" style="left:${x}%;top:${y}px" aria-label="${e.y}, ${esc(e.p[0])}${st === 'won' ? ', ganado' : st === 'now' ? ', tu rival de ahora' : ''}"><i>${st === 'won' ? ico('trophy', 20) : esc(arIni(e.p[0]))}</i><b>${e.y}</b></button>`; }).join('')}</div></section>`; }).join('');
  openModal(`<div class="ar ar-map">${arHead('El mapa', `${E.length} paradas. Ganas una y pasas a la siguiente.${S.ng ? ` Vuelta ${S.ng + 1}.` : ''}`)}${eras}${arBack}</div>`, m => {
    $('#ar-x', m).onclick = back; $$('[data-ary]', m).forEach(b => b.onclick = () => openArYear(Number(b.dataset.ary), () => openArMap(back)));
    const n = $('.ar-n.now', m); m.scrollTop = 0; if (n) m.scrollTop = Math.max(0, n.getBoundingClientRect().top - m.getBoundingClientRect().top - m.clientHeight * 0.4);
  });
}
function openArYear(y, back) {
  const S = arS(), e = arEds().find(x => x.y === y), H = (S.h || []).filter(r => r.y === y), w = H.find(r => r.pl === 1), now = arNow().y === y, b = arBar(e), n = arEds().filter(x => x.p[0] === e.p[0]);
  openModal(`<div class="ar">${arHead(`${arBrand()} ${y}`, esc(arEraN(y)))}
    <div class="ar-card">${arFace(e.p[0], 'big')}<div><small>${w ? 'Lo venciste' : now ? 'Tu rival de esta semana' : 'Campeón'}</small><b>${esc(e.p[0])}</b><span>${n.length > 1 ? `${n.findIndex(x => x.y === y) + 1}.º de sus ${n.length} títulos` : 'Su único título'}</span></div></div>
    ${e.p[1] ? `<table class="small ar-t"><tbody>${e.p.map((p, i) => p ? `<tr><th>${i + 1}.º</th><td>${esc(p)}</td></tr>` : '').join('')}</tbody></table>` : arSolo(e) ? '<p class="small">Ese año nadie se presentó contra él. Por eso pide menos puntos.</p>' : ''}
    ${w ? `<p class="ar-tip">${ico('trophy', 16)} Ganaste ${w.s} a ${w.b}, semana del ${shortDate(w.id)}${w.retro ? ', con tu historial' : ''}.</p><button class="secondary block" id="ar-sh">${ico('share-2', 17, 'lead')}Presumir</button>` : `<p class="ar-tip">${now ? `Necesitas ${b[0]} puntos.` : 'Llegas aquí ganando las paradas anteriores.'}${H.length ? ` Llevas ${H.length} ${H.length === 1 ? 'intento' : 'intentos'}; el mejor, ${Math.max(...H.map(r => r.s))}.` : ''}</p>`}
    ${arBack}</div>`, m => { m.scrollTop = 0; $('#ar-x', m).onclick = back; const s = $('#ar-sh', m); if (s) s.onclick = () => arShare(w, () => openArYear(y, back)); });
}

/* ---------- Duelos de fuerza ---------- */
const arPips = n => `<span class="ar-pips" role="img" aria-label="${n} de 5 rounds">${[0, 1, 2, 3, 4].map(k => `<i class="${k < n ? 'on' : ''}"></i>`).join('')}</span>`;
function openArDuels(back) {
  const S = arS(), m0 = arDefMode(); arTitles(); saveData();
  openModal(`<div class="ar">${arHead('Duelos de fuerza', 'Lo que levantó cada campeón, ajustado a tu peso. Cada rival tiene 5 rounds.')}
    <div class="seg">${['b', 's'].map(k => `<button data-arm="${k}" class="${k === m0 ? 'on' : ''}">${AR_MODE[k]}</button>`).join('')}</div>
    ${Object.keys(AR_DUEL).map(k => { const D = AR_DUEL[k], me = arMax(k, m0), ex = D.ex[m0][0], u = unitFor(ex);
      return `<div class="ds-h"><span>${D.s}</span><span class="ds-h-r">${me ? `Tu máximo estimado: ${wFmt(me, u)}` : 'Aún sin series'}</span></div>
        ${k === 'dead' && m0 === 's' ? '<p class="small muted" style="margin:0 0 8px">En Smith se compara tu peso muerto rumano. Es otro movimiento y pesa distinto: tómalo como versión propia.</p>' : ''}
        <div class="kit-list">${D.L.map((_, i) => { const d = arDuel(k, i, m0); return `<button class="kit-item ar-d${d.n === 5 ? ' ko' : ''}" data-ard="${k}|${i}">${arFace(d.who)}<span class="grow"><b>${esc(arShort(d.who))}</b><small>${d.n === 5 ? 'Vencido' : `Sigue: ${arFor8(d.next, ex)}`}</small></span>${arPips(d.n)}</button>`; }).join('')}</div>`; }).join('')}
    <p class="small muted" style="margin-top:12px">Barra libre y Smith van por separado porque no pesan igual. Solo cuentan series de 10 repeticiones o menos. No necesitas probar tu máximo.</p>${arBack}</div>`, m => {
    m.scrollTop = 0; $('#ar-x', m).onclick = back; $$('[data-arm]', m).forEach(b => b.onclick = () => { S.dm = b.dataset.arm; saveData(); openArDuels(back); });
    $$('[data-ard]', m).forEach(b => b.onclick = () => { const [k, i] = b.dataset.ard.split('|'); openArDuel(k, Number(i), m0, () => openArDuels(back)); });
  });
}
function openArDuel(k, i, m0, back) {
  const d = arDuel(k, i, m0), D = AR_DUEL[k], ex = D.ex[m0][0], u = unitFor(ex), pc = Math.min(100, d.me / d.goal * 100);
  openModal(`<div class="ar">${arHead(`${arShort(d.who)} en ${D.n}`, `${esc(d.mark)} · <b>${AR_V[d.v]}</b>${d.note ? ` · ${esc(d.note)}` : ''}`)}
    <div class="ar-card">${arFace(d.who, 'big')}<div><small>${d.n === 5 ? 'Vencido' : `Round ${d.n + 1} de 5`}</small><b>${d.n === 5 ? 'Le ganaste' : arFor8(d.next, ex)}</b><span>${d.n === 5 ? `El ${shortDate(d.d || todayStr())}` : `En ${esc(ex)}`}</span></div></div>
    <div class="ar-tr"><i class="${d.n === 5 ? 'win' : ''}" style="width:${pc}%"></i>${AR_RND.map((p, j) => `<u class="${j === 4 ? 'c' : ''}${d.n > j ? ' on' : ''}" style="left:${p * 100}%"></u>`).join('')}</div>
    <table class="small ar-t"><tbody>${AR_RND.map((p, j) => `<tr class="${d.n > j ? 'on' : ''}"><th>Round ${j + 1}</th><td>${arFor8(d.goal * p, ex)}</td><td>${d.n > j ? ico('check', 16) : `${Math.round(p * 100)} %`}</td></tr>`).join('')}</tbody></table>
    <p class="small muted">${d.me ? `Tu máximo estimado es ${wFmt(d.me, u)}. ` : 'Registra este ejercicio y tus series cuentan solas. '}A ${fmt(currentWeight())} kg de peso, su marca equivale a ${wFmt(d.goal, u)}. ${d.v === 'el' ? 'La cuenta él mismo; no hay prueba.' : d.v === 're' ? 'La reportó la prensa; no es oficial.' : ''}</p>${arBack}</div>`, m => { m.scrollTop = 0; $('#ar-x', m).onclick = back; });
}

/* ---------- Tu fantasma ---------- */
function openGhost(back) {
  const L = arLife(), t = todayStr(), R = arRounds(), seen = [], s = activeSession(), names = [...new Set((s ? sessionExercises(s).map(e => e[0]) : []).concat(R.slice().sort((a, b) => a.date < b.date ? 1 : -1).map(r => r.ex)))].slice(0, 14);
  const at = (ex, a, b) => { const X = DB.lifts.filter(l => l.ex === ex && l.r > 0 && l.date >= addDays(t, -a) && l.date <= addDays(t, -b)); return X.length ? arTop(X, X.every(l => !l.w)) : null; };
  const rows = names.map(ex => { const g = arGhost(ex, DB.active); if (!g) return ''; const u = unitFor(ex), o = [['Hace 6 semanas', at(ex, 56, 36)], ['Hace un año', at(ex, 400, 330)]].filter(x => x[1]); seen.push(ex);
    return `<div class="ar-g"><b>${esc(ex)}</b><span><small>Su marca</small>${esc(setTxt(g, u))}</span>${o.map(([n, l]) => `<span><small>${n}</small>${esc(setTxt(l, u))}</span>`).join('')}<em>Con ${g.w ? `${esc(setTxt({ w: g.w, r: g.r + 1 }, u))}` : `${g.r + 1} reps`} le ganas</em></div>`; }).join('');
  openModal(`<div class="ar">${arHead('Tu fantasma', 'Es tu mejor marca de las últimas 3 veces en cada ejercicio. Una repetición más y ganas el round.')}
    <div class="ar-score"><div><b>${rmN(L.w)}</b><small>Tú</small></div><i>–</i><div class="r"><b>${rmN(L.l)}</b><small>Tu pasado</small></div></div>
    <p class="small muted" style="text-align:center;margin:0 0 12px">${rmN(L.d)} ${L.d === 1 ? 'empate' : 'empates'} · ${rmN(L.fw)} ${L.fw === 1 ? 'entreno ganado' : 'entrenos ganados'}${L.run > 1 ? ` · racha de ${L.run}` : ''}. Este marcador nunca se reinicia.</p>
    ${rows || '<p class="small">Repite un ejercicio y aquí aparece tu fantasma.</p>'}
    <p class="small muted" style="margin-top:12px">En descarga, con dolor o si vuelves después de 6 semanas, no hay round.</p><button class="ghost block" id="ar-x">${back ? '← Volver' : 'Cerrar'}</button></div>`, m => { m.scrollTop = 0; $('#ar-x', m).onclick = () => back ? back() : closeModal(); });
}

/* ---------- Títulos ---------- */
const AR_G = [['camp', 'Campeones'], ['era', 'Eras'], ['duel', 'Duelos'], ['haz', 'Hazañas']];
function openArTitles(back) {
  const S = arS(); arTitles(); saveData(); const C = arCatalog(), got = t => (S.tt || {})[t.id], n = C.filter(got).length;
  const row = t => `<div class="ar-ti q${t.q}${got(t) ? ' on' : ''}">${t.who ? arFace(t.who) : `<span class="ar-f">${ico(t.g === 'era' ? 'crown' : 'zap', 18)}</span>`}<span class="grow"><b>${esc(t.n)}</b><small>${esc(t.d)}</small>${got(t) ? `<em>${AR_RAR[t.q]} · ${shortDate(got(t))}</em>` : t.p[1] > 1 ? `<span class="ar-pb"><i style="width:${t.p[0] / t.p[1] * 100}%"></i></span>` : ''}</span>${got(t) ? ico('trophy', 20) : `<u>${t.p[1] > 1 ? `${t.p[0]}/${t.p[1]}` : AR_RAR[t.q]}</u>`}</div>`;
  openModal(`<div class="ar">${arHead('Tus títulos', `${n} de ${C.length}. Un título ganado no se quita.`)}
    ${AR_G.map(([g, name]) => { const L = C.filter(t => t.g === g).sort((a, b) => (got(b) ? 1 : 0) - (got(a) ? 1 : 0) || b.p[0] / b.p[1] - a.p[0] / a.p[1]); if (!L.length) return ''; const a = L.slice(0, 4), z = L.slice(4); return `<div class="ds-h"><span>${name}</span><span class="ds-h-r">${L.filter(got).length} de ${L.length}</span></div>${a.map(row).join('')}${z.length ? `<details class="fr-alt"><summary>Ver ${z.length} más</summary>${z.map(row).join('')}</details>` : ''}`; }).join('')}${arBack}</div>`, m => { m.scrollTop = 0; $('#ar-x', m).onclick = back; });
}

/* ---------- Liga con amigos ---------- */
async function arCopy(txt) { try { if (bridge && bridge.copyText) { bridge.copyText(txt); return true; } await navigator.clipboard.writeText(txt); return true; } catch (e) { return false; } }
function openLeague(back, text) {
  const S = arS(), me = arMine(), wk = me.wk; saveData(); const all = [me].concat(S.lg || []), cur = all.filter(x => x.wk === wk).sort((a, b) => b.s - a.s || b.o - a.o), old = all.filter(x => x.wk !== wk), re = () => openLeague(back);
  const row = (x, i) => `<button class="kit-item ar-l${x === me ? ' me' : ''}" data-arl="${esc(x.id)}" ${x === me ? 'disabled' : ''}><i>${i == null ? '–' : i + 1}</i>${arFace(x.n, x === me ? 'me' : '')}<span class="grow"><b>${esc(x.n)}</b><small>${x.o} ${x.o === 1 ? 'título' : 'títulos'} en el mapa · racha de ${x.r}</small></span><em>${x.s}</em></button>`;
  openModal(`<div class="ar">${arHead('Liga con amigos', 'Gana quien mejor cumplió su propio plan esta semana, no quien carga más. Así un principiante le puede ganar a un avanzado.')}
    <div class="kit-list">${cur.map(row).join('')}</div>
    ${old.length ? `<div class="ds-h">Falta su ficha de esta semana</div><div class="kit-list ar-old">${old.map(x => row(x)).join('')}</div>` : ''}
    <button class="block" id="ar-cp" style="margin-top:14px">Copiar mi reto</button>
    <p class="small muted" style="margin:6px 0 14px">Pégalo en su chat. Lleva tu nombre y tus puntos, nunca tu peso, tus medidas ni tus kilos.</p>
    <label class="small" for="ar-in"><b>¿Te mandaron un reto?</b></label><textarea id="ar-in" rows="3" placeholder="Pega aquí el mensaje completo, o todo el chat del grupo">${esc(text || '')}</textarea>
    <button class="secondary block" id="ar-add" style="margin-top:8px">Agregar a mi liga</button>${arBack}</div>`, m => {
    m.scrollTop = 0; $('#ar-x', m).onclick = back;
    $('#ar-cp', m).onclick = async () => { const t = `Te reto en FIERRO. Llevo ${me.s} de 100 esta semana. Copia este mensaje y pégalo en ${AR_BRAND.mode} › Liga con amigos:\n${arCode()}`; if (await arCopy(t)) toast('Copiado. Pégalo en tu chat'); else { $('#ar-in', m).value = t; toast('No pude copiarlo: cópialo del recuadro'); } };
    $('#ar-add', m).onclick = () => { const v = $('#ar-in', m).value, N = arJoin(v); if (N.length) { vibrate(40); toast(`${N.join(', ')} ya ${N.length === 1 ? 'está' : 'están'} en tu liga`); re(); } else toast(arRead(v).length ? 'Ese reto es el tuyo' : 'No encontré un reto completo en ese texto'); };
    $$('[data-arl]', m).forEach(b => b.onclick = () => openVersus(b.dataset.arl, re));
  });
}
function openVersus(id, back) {
  const S = arS(), o = (S.lg || []).find(x => x.id === id); if (!o) return back(); const me = arMine(), old = o.wk !== me.wk, V = arVersus(me, o), v = x => x == null ? '–' : x;
  openModal(`<div class="ar">${arHead(`Tú contra ${o.n}`, old ? `Su ficha es de la semana del ${shortDate(o.wk)}. Pídele la de esta.` : '')}
    <div class="ar-vs"><span class="ar-p">${arFace(arMe(), 'me')}<b>${V.w}</b><small>${esc(arMe())}</small></span><span class="ar-mid"><em>${V.res > 0 ? 'Vas ganando' : V.res < 0 ? 'Va ganando' : 'Empate'}</em></span><span class="ar-p r">${arFace(o.n)}<b>${V.l}</b><small>${esc(o.n)}</small></span></div>
    <table class="small ar-t vs"><tbody>${V.R.map(r => `<tr><td class="${r.w > 0 ? 'on' : ''}">${v(r.a)}</td><th>${r.n}</th><td class="${r.w < 0 ? 'on' : ''}">${v(r.b)}</td></tr>`).join('')}</tbody></table>
    <button class="linkish" id="ar-rm">Quitar de mi liga</button>${arBack}</div>`, m => { m.scrollTop = 0; $('#ar-x', m).onclick = back; $('#ar-rm', m).onclick = () => { const L = S.lg; S.lg = L.filter(x => x.id !== id); saveData(); back(); snack(`${o.n} salió de tu liga`, 'Deshacer', () => { S.lg = L; saveData(); if ($('.ar-l')) back(); }); }; });
}

/* ---------- Presumir ---------- */
async function arPoster(r) {
  const W = 1080, H = 1350, c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d'), e = arEds().find(q => q.y === r.y); try { await document.fonts.load('850 80px Inter'); } catch (_) {}
  const T = (t, y, z, w, col) => { do { x.font = `${w} ${z}px Inter, system-ui, sans-serif`; z -= 2; } while (x.measureText(t).width > W - 140 && z > 24); x.fillStyle = col; x.textAlign = 'center'; x.fillText(t, W / 2, y); };
  const g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#1d201f'); g.addColorStop(1, '#0a0b0b'); x.fillStyle = g; x.fillRect(0, 0, W, H); x.strokeStyle = '#e0b43a'; x.lineWidth = 6; x.strokeRect(40, 40, W - 80, H - 80);
  T('FIERRO', 150, 54, 850, '#c6f432'); T(`${arBrand()} · ${r.y}`, 300, 46, 650, '#a5aca9'); T(String(r.y), 560, 260, 900, '#e0b43a'); T(arMe(), 720, 110, 850, '#ffffff'); T(`${r.s} a ${r.b}`, 850, 80, 850, '#c6f432'); T(`le ganó a ${e.p[0]}`, 940, 50, 650, '#ffffff');
  const L = arLife(); T(`${arWins()} de ${arEds().length} paradas · Tú ${rmN(L.w)}, tu pasado ${rmN(L.l)}`, 1130, 38, 600, '#a5aca9'); T('Mi calificación de la semana entrenando, en un juego de FIERRO', 1230, 30, 600, '#7d8582'); return c;
}
function arShare(r, back) {
  openModal(`<div class="ar">${arHead('Presumir')}<div class="sh-prev dark" id="ar-pv"></div><p class="small muted">La imagen se crea en tu teléfono y solo sale si tú la envías.</p><button class="block" id="ar-ok">${ico('share-2', 18, 'lead')}${bridge && bridge.shareFile ? 'Compartir' : 'Guardar imagen'}</button>${arBack}</div>`, m => {
    let cv = null; arPoster(r).then(c => { cv = c; const p = $('#ar-pv', m); if (p) p.replaceChildren(c); }).catch(e => { console.error(e); toast('No se pudo crear la imagen'); }); $('#ar-x', m).onclick = back;
    $('#ar-ok', m).onclick = () => { if (!cv) return; try { const raw = atob(cv.toDataURL('image/png').split(',')[1]), by = Uint8Array.from(raw, q => q.charCodeAt(0)), uri = saveBinary(`FIERRO-Olympia-${r.y}.png`, 'image/png', by); if (uri && bridge && bridge.shareFile) bridge.shareFile(uri, 'image/png', `Gané el ${arBrand()} de ${r.y} en FIERRO`); else toast('Imagen guardada'); } catch (e) { console.error(e); toast('No se pudo guardar la imagen'); } };
  });
}

/* ---------- Entrenar, sesión y resumen ---------- */
function arRow() {
  const S = arS(); if (!arFull() || (!S.wk && S.hid)) return '';
  if (!S.wk) return `<div class="ar-row new"><button id="ar-go">${ico('trophy', 24)}<span class="grow"><b>${AR_BRAND.mode}</b><small>Cada semana, un campeón. Empieza contra ${esc(arEds()[0].p[0])}.</small></span></button><button class="icon-btn" id="ar-hid" aria-label="Quitar de Entrenar">${ico('x', 16)}</button></div>`;
  const p = arPend(); if (p.length) { const r = p[0]; return `<button class="ar-row res" id="ar-go">${ico('trophy', 24)}<span class="grow"><b>Ya hay resultado</b><small>${p.length > 1 ? `${p.length} peleas terminaron` : `${arBrand()} ${r.y}, contra ${esc(arShort(arEds().find(e => e.y === r.y).p[0]))}`}</small></span>${ico('chevron-right', 18)}</button>`; }
  const e = arNow(), b = arBar(e), wait = S.wk > weekKey(todayStr()), x = wait ? null : arScore(S.wk);
  return `<button class="ar-row" id="ar-go"><span class="grow"><span class="ar-rt"><b>${e.y} · ${esc(arShort(e.p[0]))}</b>${wait ? '' : `<em><u>${x.s}</u> de ${b[0]}</em>`}</span>${wait ? '' : `<span class="ar-tr"><i class="${x.s >= b[0] ? 'win' : ''}" style="width:${Math.min(100, x.s)}%"></i><u class="c${x.s >= b[0] ? ' on' : ''}" style="left:${b[0]}%"></u></span>`}<small>${esc(arTip())}</small></span>${ico('chevron-right', 18)}</button>`;
}
const arHud = v => `<div class="ar-hud${v.w > v.l ? ' up' : ''}" id="ar-hud" role="status" aria-label="Contra tu fantasma: ${v.w} a ${v.l}"><span>Tú</span><b>${v.w}</b><i style="--a:${Math.max(0.5, v.w)};--b:${Math.max(0.5, v.l)}"></i><b class="r">${v.l}</b><span>Fantasma</span></div>`;
/** Qué decir de un ejercicio en la sesión. */
const arSay = r => r === 1 ? 'Round ganado a tu fantasma' : r === 0 ? 'Empate con tu fantasma' : 'Round de tu fantasma. Habrá revancha';
function arSum(s) {
  const R = arRounds().filter(r => r.sid === s.id), S = arS(); if (!R.length && !(arFull() && S.wk)) return ''; const w = R.filter(r => r.res === 1).length, l = R.filter(r => r.res === -1).length;
  let g = ''; if (arFull() && S.wk && S.wk <= weekKey(todayStr())) { const e = arNow(), b = arBar(e), x = arScore(S.wk); g = `<small>${e.y}, contra ${esc(arShort(e.p[0]))}: llevas ${x.s} de ${b[0]}</small>`; }
  return `<button class="ar-sum${w > l ? ' ok' : ''}" id="ar-sum">${ico(R.length ? 'ghost' : 'trophy', 22)}<span class="grow"><b>${!R.length ? 'Tu pelea de la semana' : w > l ? `Le ganaste a tu fantasma, ${w} a ${l}` : w === l ? `Empate con tu fantasma, ${w} a ${l}` : `Hoy ganó tu fantasma, ${l} a ${w}`}</b>${g}</span>${ico('chevron-right', 18)}</button>`;
}
window.addEventListener('load', () => {
  const sv = saveData; saveData = function () { AR.c = null; return sv.apply(this, arguments); };
  try { if (arFull()) arSettle(); } catch (e) { console.error(e); }
  const rt = renderTrain; renderTrain = function () {
    const r = rt.apply(this, arguments);
    try { const v = $('#view-train'); if (v && !activeSession() && arFull() && !$('.ar-row', v)) { arSettle(); const h = arRow(), rm = $('#rm-go', v), a = rm || $('.plan-card', v) || $('.routine-card', v); if (h && a) { a.insertAdjacentHTML(rm ? 'beforebegin' : 'afterend', h); $('#ar-go', v).onclick = () => openArena(); const x = $('#ar-hid', v); if (x) x.onclick = () => { arS().hid = true; saveData(); $('.ar-row', v).remove(); snack('Lo encuentras en Progreso', 'Deshacer', () => { delete arS().hid; saveData(); keepScroll(renderTrain); }); }; } } } catch (e) { console.error(e); }
    return r;
  };
  const rs = renderSession; renderSession = function (s) {
    const r = rs.apply(this, arguments);
    try {
      const v = $('#view-train'), L = v && arOn() ? arLive(s) : null; if (!L) return r;
      const c = $('.sess-head', v), card = c && c.closest('.card'), x = card && $('.xp-msg', card), dec = L.w + L.l + L.d; if (x && dec) { x.outerHTML = arHud(L); if (AR.sid === s.id && L.w > (AR.w || 0)) $('#ar-hud', v).classList.add('pop'); } AR.sid = s.id; AR.w = L.w;
      L.R.forEach(q => { const k = $(`.ex-card[data-card="${q.i}"]`, v); if (!k) return;
        if (q.res != null) { const m = $('.xp-msg', k); if (m) { if (!/Misión/.test(m.textContent)) m.textContent = arSay(q.res); } else { const p = $('.ex-head .xp', k) || $('.ex-head .ex-meta', k); if (p) p.insertAdjacentHTML('afterend', `<div class="xp-msg">${arSay(q.res)}</div>`); } }
        const g = !q.n && $('.rg-goal small', k); if (g && /^(Una rep más|A dieta)/.test(g.textContent)) { const u = unitFor(q.ex); g.textContent = `Tu fantasma hizo ${setTxt(q.g, u)}. ${/^A dieta/.test(g.textContent) ? 'A dieta, igualarlo ya es avanzar.' : `Con ${q.g.r + 1} le ganas.`}`; } });
    } catch (e) { console.error(e); }
    return r;
  };
  const os = openSessionSummary; openSessionSummary = function (s) {
    const r = os.apply(this, arguments);
    try { AR.c = null; if (arOn()) { const m = $('#modal'), a = $('.rs-stats', m), h = arSum(s); if (a && h) { a.insertAdjacentHTML('afterend', h); $('#ar-sum', m).onclick = () => { const b = () => openSessionSummary(s); if (arFull() && arS().wk) openArena(b); else openGhost(b); }; } if (arFull() && arS().wk) { const N = arTitles(); if (N.length) { saveData(); toast(`Título nuevo: ${N[0].n}${N.length > 1 ? ` y ${N.length - 1} más` : ''}`); } } } } catch (e) { console.error(e); }
    return r;
  };
  const ph = progressHero; progressHero = function () { const h = ph.apply(this, arguments); if (!arFull()) return h; const S = arS(), n = Object.keys(S.tt || {}).length; return h.replace('</div></div>\n    <section', `</div></div>\n    <button class="kit-item ar-prog" id="ar-prog">${ico('trophy', 22)}<span class="grow"><b>${AR_BRAND.mode}</b><small>${S.wk ? `${arRank().n} · ${n} ${n === 1 ? 'título' : 'títulos'} · siguiente: ${arNow().y}` : 'Mapa, rivales, duelos y liga con amigos'}</small></span>${ico('chevron-right', 18)}</button><section`); };
  const rp = renderProgress; renderProgress = function () { const r = rp.apply(this, arguments), b = $('#ar-prog'); if (b) b.onclick = () => openArena(); return r; };
  const re = renderMore; renderMore = function () {
    const r = re.apply(this, arguments);
    try { const g = $('#st-gamify'), l = g && g.closest('label'); if (l && arAdult() && !$('#st-arena')) { l.insertAdjacentHTML('afterend', `<label class="habit"><input type="checkbox" id="st-arena" ${arS().off ? '' : 'checked'}> ${AR_BRAND.mode}: rivales, mapa y duelos</label>`); $('#st-arena').onchange = e => { const S = arS(); if (e.target.checked) { delete S.off; delete S.hid; } else S.off = true; saveData(); }; } } catch (e) { console.error(e); }
    return r;
  };
  if (currentTab === 'train') renderTrain();
});
