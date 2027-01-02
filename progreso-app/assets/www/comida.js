'use strict';
/* =====================================================================
 *  47.8 · Comida sin culpa y en pocos toques
 *  - Pasarte de tu meta no es un error: texto neutral y sin color de alerta.
 *  - 50.1: lo primero es lo que comiste ese día. "Repetir" (lo de ayer y lo de siempre) es una lista más del registro.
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
    items: sv.items.map(it => { const f = NF_BY[it.id]; if (!f) return null; const m = nfMacros(f, it.g); return { name: nfName(f) + ' · ' + nuQty(...rsUnit(f, 'g', it.g), Math.round(it.g)), p: m.p, c: m.c, f: m.f, s: 0, kcal: m.kcal, fid: it.id, g: it.g }; }).filter(Boolean)
  })).filter(x => x.items.length);
  return saved.concat(auto.filter(a => !saved.some(s => s.items.map(m => m.fid).sort().join('|') === a.items.map(m => m.fid).sort().join('|'))));
}

/* ---------- Lo que comiste ese día, por horario ---------- */
const CM_OPEN = {};
function cmDayList(date, slot) {
  const ms = cmMeals(date), tg = targets(), kc = a => Math.round(a.reduce((x, m) => x + cmKcal(m), 0));
  const head = `<div class="cm-dh"><b>${date === todayStr() ? 'Hoy llevas' : 'El ' + shortDate(date) + ' comiste'}</b><span><b>${nKcal(kc(ms))}</b> de ${nKcal(tg.kcal)} kcal</span></div>`;
  if (!ms.length) return `<div class="cm-day">${head}<p class="small muted">Aquí irá apareciendo lo que comas.</p></div>`;
  const G = Object.keys(SLOTS).concat('otro').map(k => [k, ms.map((m, i) => [m, i]).filter(([m]) => (SLOTS[m.slot] ? m.slot : 'otro') === k)]).filter(g => g[1].length);
  return `<div class="cm-day">${head}${G.map(([k, L]) => `<details data-cmd="${date}|${k}" ${(CM_OPEN[date + '|' + k] != null ? CM_OPEN[date + '|' + k] : ms.length <= 8 || k === slot) ? 'open' : ''}><summary><span>${SLOTS[k] || 'Sin horario'}</span><small>${L.length > 1 ? L.length + ' alimentos · ' : ''}${nKcal(kc(L.map(x => x[0])))} kcal</small></summary>
    ${L.map(([m, i]) => `<div class="cm-it"><span>${esc(m.name)}</span><small>${nKcal(cmKcal(m))} kcal · P ${Math.round(m.p)}</small><button data-cmx="${i}" aria-label="Quitar ${esc(m.name)}">✕</button></div>`).join('')}</details>`).join('')}</div>`;
}
function cmBindDay(root, date) {
  $$('details[data-cmd] > summary', root).forEach(x => x.onclick = () => { const d = x.parentElement; CM_OPEN[d.dataset.cmd] = !d.open; });
  const again = () => keepScroll(() => { const y = $('#modal').scrollTop; render(currentTab); if ($('#fl-root')) { flRender(); $('#modal').scrollTop = y; } });
  $$('[data-cmx]', root).forEach(b => b.onclick = () => {
    const e = day(date), i = +b.dataset.cmx, m = e.meals.splice(i, 1)[0]; if (!m) return; saveData(); again();
    snack('Quitaste ' + m.name, 'Deshacer', () => { const x = day(date); x.meals = x.meals || []; x.meals.splice(Math.min(i, x.meals.length), 0, m); saveData(); again(); });
  });
}
/** Lo que puedes repetir en un horario: lo de ayer y tus combinaciones de siempre. */
function cmRepeat(slot) {
  const y = cmYesterday(slot), sig = ms => ms.map(m => m.fid || m.name).sort().join('|'), n = SLOTS[slot].toLowerCase();
  return (y.length ? [{ t: 'Lo mismo que ayer', items: y }] : []).concat(cmFrequent(slot).filter(x => !y.length || sig(x.items) !== sig(y)).slice(0, 4).map(x => ({ t: x.saved ? x.name : `Tu ${n} de siempre`, items: x.items })));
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
    return h.replace(/(<div class="nu-slots">[\s\S]*?<\/div>)/, (_, x) => x + cmDayList(todayStr(), slotNow()));
  };
  const bind = nuBindTop;
  nuBindTop = function (v) {
    const r = bind.apply(this, arguments);
cmBindDay(v, todayStr());
    return r;
  };

  /* Registro: arriba lo que comiste ese día; "Repetir" es una lista más. */
  const fr = flRender;
  flRender = function () {
    const rep = cmRepeat(FL.slot); if (FL.list === 'rep' && !rep.length) FL.list = 'rec';
    const r = fr.apply(this, arguments), root = $('#fl-root'); if (!root || FL.q || FL.sel) return r;
    const chips = $('.fl-lists', root); if (!chips) return r;
    if (rep.length) {
      const at = $('[data-fll="saved"]', chips); at.insertAdjacentHTML('beforebegin', `<button class="chip-btn ${FL.list === 'rep' ? 'on' : ''}" data-fll="rep">Repetir</button>`);
      $('[data-fll="rep"]', chips).onclick = () => { FL.list = 'rep'; flRender(); };
    }
    if (FL.list === 'rep') {
      $('.fl-list', root).innerHTML = rep.map((x, i) => `<div class="fl-row"><button class="fl-pick" data-cmf="${i}"><b>${esc(x.t)}</b><small>${esc(x.items.map(m => m.name.split(' · ')[0]).join(' + '))} · ${nKcal(x.items.reduce((a, m) => a + cmKcal(m), 0))} kcal</small></button></div>`).join('');
      $$('[data-cmf]', root).forEach(b => b.onclick = () => { const x = rep[+b.dataset.cmf]; cmLog(FL.date, FL.slot, x.items, x.t); });
    }
    chips.insertAdjacentHTML('beforebegin', cmDayList(FL.date, FL.slot)); cmBindDay(root, FL.date);
    const on = $('.on', chips); if (on && FL.list !== 'rec') chips.scrollLeft = Math.max(0, on.offsetLeft - chips.offsetLeft - 24);
    return r;
  };
  /* En Hoy, lo primero es tu día: las dietas de película y las bebidas bajan al final. */
  const rf = renderFood;
  renderFood = function () {
    const r = rf.apply(this, arguments);
    try { const v = $('#view-food'); if (v && nutTab === 'hoy' && $('.cm-day', v)) { const tb = $('.card.keep table', v); if (tb && !tb.closest('.cm-day')) tb.remove(); }   // la lista ya está arriba
      if (v && nutTab === 'hoy') ['#cd-open', '#beb-open'].forEach(id => { const c = $(id, v); if (c) v.appendChild(c); }); } catch (e) { console.error(e); }
    return r;
  };
  if (currentTab === 'food') render('food');
});
