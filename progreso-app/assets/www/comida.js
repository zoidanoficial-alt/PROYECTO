'use strict';
/* =====================================================================
 *  47.8 · Comida sin culpa y en pocos toques
 *  - Pasarte de tu meta no es un error: texto neutral y sin color de alerta.
 *  - "Repetir lo de ayer" por horario: 1 toque desde Comida.
 *  - "Tus comidas de siempre": combinaciones que repites (o que guardaste) se registran con 1 toque.
 * ===================================================================== */
const CM_DAYS = 14;
const cmKcal = m => m.kcal != null ? m.kcal : m.p * 4 + m.c * 4 + m.f * 9;
function cmMeals(d, slot) { const e = DB.days[d]; return ((e && e.meals) || []).filter(m => !slot || m.slot === slot); }
function cmYesterday(slot) { return cmMeals(addDays(todayStr(), -1), slot); }

/** Copia comidas (de ayer o de una combinación) al día y horario indicados, con Deshacer. */
function cmLog(date, slot, items, label) {
  if (!items.length) return;
  const e = day(date); e.meals = e.meals || [];
  const t = Date.now(), added = items.map((m, i) => Object.assign({}, m, { slot, t: t + i }));
  e.meals.push(...added);
  const s = nState(); added.forEach(m => { if (m.fid && NF_BY[m.fid]) s.recents = [{ id: m.fid, u: 'g', n: m.g || 100, g: m.g || 100 }].concat(s.recents.filter(r => r.id !== m.fid)).slice(0, 30); });
  saveData(); closeModal(true); render(currentTab);
  const kc = Math.round(added.reduce((a, m) => a + cmKcal(m), 0));
  snack(`✓ ${label} · ${nKcal(kc)} kcal en ${SLOTS[slot].toLowerCase()}`, 'Deshacer', () => {
    const ee = day(date); ee.meals = (ee.meals || []).filter(m => !added.includes(m)); saveData(); render(currentTab); toast('Listo, como estaba');
  });
}

/** Combinaciones que repites: mismo horario y mismos alimentos en 2 o más días de las últimas 2 semanas, más las guardadas. */
function cmFrequent(slot) {
  const t = todayStr(), seen = {};
  for (let k = 1; k <= CM_DAYS; k++) {
    const d = addDays(t, -k), ms = cmMeals(d, slot).filter(m => m.fid);
    if (!ms.length) continue;
    const key = ms.map(m => m.fid).sort().join('|');
    (seen[key] = seen[key] || { n: 0, items: ms, last: d }).n++;
  }
  const auto = Object.values(seen).filter(x => x.n >= 2).sort((a, b) => b.n - a.n).slice(0, 3)
    .map(x => ({ name: x.items.map(m => m.name).join(' + '), items: x.items, n: x.n }));
  const saved = (nState().saved || []).map(sv => ({
    name: sv.name, saved: true,
    items: sv.items.map(it => { const f = NF_BY[it.id]; if (!f) return null; const m = nfMacros(f, it.g); return { name: nfName(f) + ' · ' + Math.round(it.g) + ' g', p: m.p, c: m.c, f: m.f, s: 0, kcal: m.kcal, fid: it.id, g: it.g }; }).filter(Boolean)
  })).filter(x => x.items.length);
  return saved.concat(auto.filter(a => !saved.some(s => s.items.map(m => m.fid).sort().join('|') === a.items.map(m => m.fid).sort().join('|'))));
}

/* ---------- Hoy: una fila de "repetir" bajo los horarios ---------- */
function cmQuickRow() {
  const t = todayStr(), now = slotNow();
  const order = [now].concat(Object.keys(SLOTS).filter(k => k !== now));
  const opts = order.filter(k => !cmMeals(t, k).length && cmYesterday(k).length).slice(0, 2);
  if (!opts.length) return '';
  return `<div class="cm-quick">${opts.map(k => { const kc = Math.round(cmYesterday(k).reduce((a, m) => a + cmKcal(m), 0));
    return `<button class="cm-rep" data-cmrep="${k}">${ico('rotate-ccw', 16)}<span><b>${SLOTS[k]} de ayer</b><small>${nKcal(kc)} kcal · 1 toque</small></span></button>`; }).join('')}</div>`;
}

window.addEventListener('load', () => {
  /* Sin culpa: pasarte un día es información, no un fallo. */
  const top = nuHoyTop;
  nuHoyTop = function () {
    let h = top.apply(this, arguments);
    if (!nOn()) return h;
    h = h.replace(' class="over"', ' class="cm-over"').replace('kcal por encima', 'kcal sobre tu meta');
    const tg = targets(), tot = dayTotals(todayStr());
    if (tot.kcal > tg.kcal) h = h.replace('<div class="nu-macs">', '<p class="cm-calm">Un día arriba no cambia tu progreso: la app ajusta con tu promedio de la semana.</p><div class="nu-macs">');
    return h.replace(/(<div class="nu-slots">[\s\S]*?<\/div>)/, '$1' + cmQuickRow());
  };
  const bind = nuBindTop;
  nuBindTop = function (v) {
    const r = bind.apply(this, arguments);
    $$('[data-cmrep]', v).forEach(b => b.onclick = () => { const k = b.dataset.cmrep; cmLog(todayStr(), k, cmYesterday(k), SLOTS[k] + ' de ayer'); });
    return r;
  };

  /* Registro: "repetir" y "de siempre" arriba, registran con 1 toque. */
  const fr = flRender;
  flRender = function () {
    const r = fr.apply(this, arguments);
    const root = $('#fl-root'); if (!root || FL.q || FL.sel || FL.basket.length) return r;
    const y = cmYesterday(FL.slot), sig = ms => ms.map(m => m.fid || m.name).sort().join('|'), ys = sig(y);
    const fq = cmFrequent(FL.slot).filter(x => !y.length || sig(x.items) !== ys).slice(0, 4);
    if (!y.length && !fq.length) return r;
    const ykc = Math.round(y.reduce((a, m) => a + cmKcal(m), 0));
    const html = `<div class="cm-fast"><div class="cm-fast-h">Registra en 1 toque</div>
      ${y.length ? `<button class="cm-one" data-cmy="1">${ico('rotate-ccw', 18)}<span><b>Lo mismo que ayer</b><small>${esc(y.map(m => m.name).join(' + ').slice(0, 80))} · ${nKcal(ykc)} kcal</small></span></button>` : ''}
      ${fq.map((x, i) => `<button class="cm-one" data-cmf="${i}">${ico(x.saved ? 'star' : 'refresh-cw', 18)}<span><b>${esc(x.saved ? x.name : 'Tu ' + SLOTS[FL.slot].toLowerCase() + ' de siempre')}</b><small>${esc(x.saved ? x.items.map(m => m.name.split(' · ')[0]).join(' + ').slice(0, 80) : x.name.slice(0, 80))} · ${nKcal(Math.round(x.items.reduce((a, m) => a + cmKcal(m), 0)))} kcal</small></span></button>`).join('')}</div>`;
    const anchor = $('.fl-lists', root) || $('.fl-qrow', root);
    if (anchor) anchor.insertAdjacentHTML('afterend', html);
    const yb = $('[data-cmy]', root); if (yb) yb.onclick = () => cmLog(FL.date, FL.slot, y, 'Lo mismo que ayer');
    $$('[data-cmf]', root).forEach(b => b.onclick = () => { const x = fq[+b.dataset.cmf]; cmLog(FL.date, FL.slot, x.items, x.saved ? x.name : 'Tu ' + SLOTS[FL.slot].toLowerCase() + ' de siempre'); });
    return r;
  };
  /* En Hoy, lo primero es tu día: las dietas de película y las bebidas bajan al final. */
  const rf = renderFood;
  renderFood = function () {
    const r = rf.apply(this, arguments);
    try { const v = $('#view-food'); if (v && nutTab === 'hoy') ['#cd-open', '#beb-open'].forEach(id => { const c = $(id, v); if (c) v.appendChild(c); }); } catch (e) { console.error(e); }
    return r;
  };
  if (currentTab === 'food') render('food');
});
