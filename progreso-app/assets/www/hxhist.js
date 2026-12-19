'use strict';
/* =====================================================================
 *  46.9 · Histórico de tiempos HYROX
 *  Lo que pidieron los testers: ver de un vistazo si tu tiempo subió o bajó.
 *  Fuente: hx().results (cronómetro, pruebas escritas, carreras oficiales). Sin datos inventados.
 *  Series: carrera completa, 1 km fresco, running bajo fatiga y cada estación.
 *  Menos tiempo = mejor: ▼ verde = más rápido, ▲ rojo = más lento.
 * ===================================================================== */
let HH_SEL = null;
function hhSeries() {
  if (!DB.hyrox || !hx().results) return [];
  const out = [{ id: 'sim', n: 'Carrera completa', kind: 'sim' }, { id: 'run1k', n: '1 km fresco', kind: 'run1k' }, { id: 'comp', n: 'Running bajo fatiga', kind: 'comp' }]
    .concat(HX_STATIONS.map(s => ({ id: 'st:' + s.k, n: s.n, kind: 'st', st: s.k })));
  out.forEach(x => { x.rs = hxResults(x.kind, x.st); x.last = x.rs.length ? x.rs[x.rs.length - 1] : null; });
  return out.filter(x => x.rs.length);
}
const hhDelta = d => Math.abs(d) < 0.5 ? '<span class="hh-d eq">= igual</span>'
  : d < 0 ? `<span class="hh-d up">▼ ${hxT(-d)} más rápido</span>` : `<span class="hh-d down">▲ ${hxT(d)} más lento</span>`;
const hhPct = (a, b) => Math.round((a - b) / b * 1000) / 10;

/** Línea de tiempos por fecha. Más arriba = más rápido; récord dorado, último resaltado. */
function hhChart(rs) {
  const W = 320, H = 156, L = 54, R = 12, T = 14, B = 26, n = rs.length, v = rs.map(r => r.sec);
  const lo0 = Math.min(...v), hi0 = Math.max(...v), pad = Math.max(3, (hi0 - lo0) * 0.12), lo = lo0 - pad, hi = hi0 + pad;
  const X = i => n === 1 ? (L + W - R) / 2 : L + (W - L - R) * i / (n - 1), Y = s => T + (H - T - B) * (s - lo) / (hi - lo);
  const best = v.indexOf(lo0), path = rs.map((r, i) => (i ? 'L' : 'M') + X(i).toFixed(1) + ' ' + Y(r.sec).toFixed(1)).join(' ');
  const yt = [hi0, (hi0 + lo0) / 2, lo0].filter((x, i, a) => a.indexOf(x) === i);
  const step = Math.ceil(n / 5);
  return `<svg class="hh-chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Tus tiempos por fecha">
    ${yt.map(s => `<line x1="${L}" x2="${W - R}" y1="${Y(s).toFixed(1)}" y2="${Y(s).toFixed(1)}" class="pv-grid"/><text x="${L - 6}" y="${(Y(s) + 4).toFixed(1)}" text-anchor="end" class="pv-tick">${hxT(s)}</text>`).join('')}
    <path d="${path}" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round" class="pv-line"/>
    ${rs.map((r, i) => `<circle cx="${X(i).toFixed(1)}" cy="${Y(r.sec).toFixed(1)}" r="${i === best ? 5.5 : i === n - 1 ? 5 : 3}" class="hh-pt${i === best ? ' best' : ''}${i === n - 1 ? ' last' : ''}"/>`).join('')}
    ${rs.map((r, i) => i % step === 0 || i === n - 1 ? `<text x="${X(i).toFixed(1)}" y="${H - 8}" text-anchor="middle" class="pv-tick">${esc(shortDate(r.date))}</text>` : '').join('')}
  </svg>`;
}
/** Contenido del histórico dentro de un contenedor. */
function hhView(el, opts) {
  opts = opts || {};
  const S = hhSeries();
  if (!S.length) {
    el.innerHTML = `<div class="cp-diag empty"><b>Aún no hay tiempos HYROX</b><p>Cada vez que uses el cronómetro HYROX (simulación, estación o 1 km) o registres una carrera, tu tiempo aparece aquí y ves si subió o bajó.</p>
      ${opts.noGo ? '' : `<button class="secondary" id="hh-go">${ico('timer', 18, 'lead')}Ir a Centro HYROX</button>`}</div>`;
    const g = $('#hh-go', el); if (g) g.onclick = () => { closeModal(); showTab('hyrox'); };
    return;
  }
  if (!HH_SEL || !S.some(x => x.id === HH_SEL)) HH_SEL = (S.find(x => x.id === 'sim') || S.slice().sort((a, b) => (b.last.date + b.last.t).localeCompare(a.last.date + a.last.t))[0]).id;
  const x = S.find(s => s.id === HH_SEL), rs = x.rs, n = rs.length, last = rs[n - 1], prev = n > 1 ? rs[n - 2] : null, first = rs[0];
  const best = rs.reduce((a, r) => r.sec < a.sec ? r : a);
  const head = prev ? `Último vs anterior: ${hhDelta(last.sec - prev.sec)}` : 'Tu primer tiempo: el próximo ya se compara con este.';
  const trend = n > 1 ? `<div class="hh-sum">
      <div><small>Desde el primero</small>${hhDelta(last.sec - first.sec)}<em>${hhPct(last.sec, first.sec) > 0 ? '+' : ''}${hhPct(last.sec, first.sec)} %</em></div>
      <div><small>Contra tu récord</small>${last.id === best.id ? '<span class="hh-d up">🏆 Es tu récord</span>' : hhDelta(last.sec - best.sec)}<em>récord ${hxT(best.sec)} · ${esc(shortDate(best.date))}</em></div>
    </div>` : '';
  const rows = rs.slice().reverse().slice(0, opts.all ? 999 : 12).map(r => {
    const i = rs.indexOf(r), p = i > 0 ? rs[i - 1] : null;
    return `<tr><td>${esc(shortDate(r.date))}${r.note ? `<br><small class="muted">${esc(r.note.split(':')[0])}</small>` : r.auto ? '<br><small class="muted">cronómetro</small>' : ''}</td>
      <td><b>${hxT(r.sec)}</b>${r.id === best.id ? ' 🏆' : ''}</td><td>${p ? hhDelta(r.sec - p.sec) : '<span class="hh-d eq">primero</span>'}</td></tr>`;
  }).join('');
  el.innerHTML = `<div class="hh">
    <div class="hh-chips" role="tablist">${S.map(s => `<button class="chip-btn ${s.id === HH_SEL ? 'on' : ''}" data-hh="${s.id}">${esc(s.n.replace('Burpee broad jumps', 'Burpees').replace('Sandbag lunges', 'Lunges').replace('Farmers carry', 'Farmers'))} <small>${s.rs.length}</small></button>`).join('')}</div>
    ${pvCard(x.n, hxT(last.sec), head, n > 1 ? `${n} tiempos` : '', n > 1 ? hhChart(rs) : '', n > 1 ? 'Más arriba = más rápido. Punto dorado: tu récord; punto relleno: el último.' : '')}
    ${trend}
    <div class="ds-h">Todos tus tiempos <span class="ds-h-r">del más nuevo al más viejo</span></div>
    <table class="small hx-tbl hh-tbl"><tbody>${rows}</tbody></table>
    ${!opts.all && n > 12 ? `<button class="ghost block" id="hh-all">Ver los ${n}</button>` : ''}
  </div>`;
  $$('[data-hh]', el).forEach(b => b.onclick = () => { HH_SEL = b.dataset.hh; hhView(el, opts); });
  const a = $('#hh-all', el); if (a) a.onclick = () => hhView(el, Object.assign({}, opts, { all: true }));
  const on = $('.hh-chips .on', el); if (on) on.parentNode.scrollLeft = Math.max(0, on.offsetLeft - 16);
}
function openHxHistory(back) {
  openModal(`<h3 style="margin:0">Histórico de tiempos</h3><div id="hh-body" style="margin-top:8px"></div>`, m => {
    hhView($('#hh-body', m));
  });
}
/** Botón para Centro HYROX: resume el último cambio. */
function hhButton() {
  const S = hhSeries();
  let sub = 'Mira si tus tiempos suben o bajan';
  if (S.length) {
    const x = S.slice().sort((a, b) => (b.last.date + b.last.t).localeCompare(a.last.date + a.last.t))[0], rs = x.rs;
    if (rs.length > 1) { const d = rs[rs.length - 1].sec - rs[rs.length - 2].sec; sub = `${x.n.replace('Burpee broad jumps', 'Burpees')}: ${Math.abs(d) < 0.5 ? 'igual que la vez pasada' : d < 0 ? '▼ ' + hxT(-d) + ' más rápido' : '▲ ' + hxT(d) + ' más lento'}`; }
    else sub = `${S.reduce((a, s) => a + s.rs.length, 0)} tiempos guardados`;
  }
  return `<button class="pl-card-btn hh-btn" id="hh-open">${ico('trending-up', 24)}<span><b>Histórico de tiempos</b><small>${esc(sub)}</small></span>${ico('chevron-right', 16)}</button>`;
}

window.addEventListener('load', () => {
  /* Progreso → HYROX: "Histórico" es la primera vista. */
  if (typeof PROG_SECS === 'object' && typeof PS_EXTRA === 'object') {
    const s = PROG_SECS.find(x => x.k === 'hyrox');
    if (s && !s.views.some(v => v[0] === 'hxhist')) s.views.unshift(['hxhist', 'Histórico']);
    PS_EXTRA.hxhist = el => hhView(el);
  }
  /* Centro HYROX: botón arriba, debajo de la tarjeta principal. */
  if (typeof renderHyroxTab === 'function') {
    const _r = renderHyroxTab;
    renderHyroxTab = function (root0, mode) {
      const out = _r.apply(this, arguments);
      const root = root0 || $('#view-hyrox');
      if (root && !$('#hh-open', root)) {
        const hero = $('.cp-hero', root), box = document.createElement('div');
        box.innerHTML = hhButton();
        const btn = box.firstElementChild;
        if (hero && hero.parentNode) hero.parentNode.insertBefore(btn, hero.nextSibling); else root.prepend(btn);
        btn.onclick = () => openHxHistory();
      }
      return out;
    };
  }
});
