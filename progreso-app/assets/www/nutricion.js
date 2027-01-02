'use strict';
/* =====================================================================
 *  57.0 · NUTRICIÓN: DOS METAS, TU PESO Y UN "+" (comentarios de testers)
 *  - La pestaña se llama Nutrición.
 *  - Arriba, dos opciones: Hipertrofia o Déficit calórico. Las otras metas siguen en "Otras metas".
 *  - "¿Cuánto necesito?": pones tu peso y cuántos días entrenas, y ves kcal y macros antes de aceptar.
 *    Usa el mismo motor de siempre (nCalc); aquí no hay fórmulas nuevas.
 *  - Déficit no se ofrece a menores, con peso bajo ni con cintura ya chica (pzCanLose).
 *  - "+ Alimento nuevo": código de barras, etiqueta o "se parece a…" si no tienes datos.
 * ===================================================================== */
const NN_GOAL = {
  volumen: { n: 'Hipertrofia', d: 'Ganar músculo', ico: 'trending-up', tp: 'volumen' },
  definicion: { n: 'Déficit calórico', d: 'Bajar grasa', ico: 'flame', tp: 'definicion' }
};
const NN_ACT = [['sed', '0'], ['lig', '1–2'], ['mod', '3–5'], ['alt', '6–7']];
NUTRI_MODES.volumen.n = NN_GOAL.volumen.n; NUTRI_MODES.definicion.n = NN_GOAL.definicion.n;
BC_SRC.sim = 'Estimado por ti con un alimento parecido.';

/** Actividad: la que elegiste; si llevas menos de 4 semanas registrando, los días que dijiste que entrenas; después, lo que muestran tus registros.
 *  70.0: antes, con poco historial, contaba como sedentario a quien sí entrena y le daba cientos de calorías de menos. */
function nnAf() {
  const s = nState(); if (s.af) return s.af; const f = DB.sessions.filter(x => x.end).reduce((m, x) => !m || x.date < m ? x.date : m, ''), su = nSuggestAf(), O = Object.keys(NAF);
  if (f && f <= addDays(todayStr(), -28)) return su;
  const d = Number(DB.profile.weeklyTarget) || 0; const pl = d >= 6 ? 'alt' : d >= 3 ? 'mod' : d >= 1 ? 'lig' : 'sed'; return O.indexOf(su) > O.indexOf(pl) ? su : pl;
}
/** Corre fn como si hoy pesaras w kg (sin guardar nada). */
function nnAs(w, fn) {
  if (!(w > 0)) return fn();
  const t = todayStr(), had = DB.days[t], old = had && had.weight;
  DB.days[t] = Object.assign({}, had, { weight: w });
  try { return fn(); } finally { if (had) { DB.days[t] = had; had.weight = old; if (old === undefined) delete had.weight; } else delete DB.days[t]; }
}
function nnCalc(mode, w, af) { return nnAs(w, () => nCalc(Object.assign(nInputs(), { mode, af: af || nnAf(), adj: nState().mode === mode ? nState().adj || 0 : 0 }))); }
/** Motivo por el que no conviene un déficit, o null. */
function nnNoCut(w) {
  return nnAs(w, () => pzCanLose() ? null : pzAdult() ? 'Con tu peso y tu cintura de hoy no te conviene bajar más. Mejor come para mantenerte o para ganar músculo.' : 'A tu edad no toca hacer déficit: comer bien y entrenar es suficiente. Puedes elegir Hipertrofia o mantenerte.');
}
const nnW = () => Math.round(currentWeight() * 10) / 10, nnKg = w => fmt(w, Math.round(w * 10) % 10 ? 1 : 0);
const nnHush = () => { const e = $('#snack'); if (e) e.classList.remove('show'); };   // el aviso anterior no tapa la ventana nueva

/* ---------- Arriba en Hoy ---------- */
function nnTop() {
  const on = nOn(), cur = nState().mode, btn = (k, G) => `<button data-nng="${k}" class="${cur === k ? 'on' : ''}" aria-pressed="${cur === k}">${ico(G.ico, on ? 18 : 24)}<span><b>${G.n}</b>${on ? '' : `<small>${G.d}</small><em>${nnNoCut() && k === 'definicion' ? 'Ver si te conviene' : '≈ ' + nKcal(nnCalc(k).kcal) + ' kcal al día'}</em>`}</span></button>`;
  const two = `<div class="nn-two${on ? ' sm' : ''}">${Object.entries(NN_GOAL).map(([k, G]) => btn(k, G)).join('')}</div>`;
  if (!on) return `<section class="nn-pick"><h2>¿Qué quieres lograr?</h2>${two}<p class="small muted">Calculado con tu peso: ${nnKg(nnW())} kg. <button class="linkish" data-nnother>Otras metas</button></p></section>`;
  return `<section class="nn-goal">${two}<div class="nn-line"><button data-nng="${cur}">${ico('weight', 16)}<span>${NN_GOAL[cur] ? '' : esc(NUTRI_MODES[cur].short) + ' · '}Para tus <b>${nnKg(nnW())} kg</b></span></button><button data-nneat>Qué comer ${ico('chevron-right', 14)}</button></div></section>`;
}
function nnBind(v) {
  $$('[data-nng]', v).forEach(b => b.onclick = () => openNeed(b.dataset.nng));
  $$('[data-nnother]', v).forEach(b => b.onclick = () => openStrategyPicker());
  $$('[data-nneat]', v).forEach(b => b.onclick = () => { nutTab = 'plan'; renderFood(); window.scrollTo(0, 0); });
  const n = $('#nn-new', v); if (n) n.onclick = () => { FL = { date: todayStr(), slot: slotNow(), q: '', list: 'emp', basket: [], sel: null }; openNewFood(''); };
}

/* ---------- ¿Cuánto necesito? ---------- */
let NN = null;
function openNeed(mode) {
  nnHush(); const w = nnW(); NN = { mode: NN_GOAL[mode] || mode === 'mantener' ? mode : 'volumen', w, w0: w, af: nnAf(), af0: nnAf() };
  openModal('<div id="nn-root"></div>', nnDraw);
}
/** Cuánto de cada alimento junta g gramos de proteína. */
function nnFoods(g) {
  return ['pollo', 'huevo', 'atun', DB.nutri && nState().recents.some(r => r.id === 'zeus_whey') ? 'zeus_whey' : 'whey'].map(id => NF_BY[id]).filter(f => f && f[3] > 0).map(f => {
    const need = g / f[3] * 100, U = Object.entries(f[8] || {}).find(([k]) => /^pieza|scoop/.test(k));
    if (!U) return [f[1], `${Math.round(need / 10) * 10} g`];
    const n = Math.max(0.5, Math.round(need / U[1] * 2) / 2); return [f[1], `${n} ${n === 1 ? U[0] : U[0].replace(/^(pieza|scoop)/, '$1s')}`];
  });
}
function nnDraw() {
  const root = $('#nn-root'); if (!root) return;
  const G = NN_GOAL[NN.mode], okW = NN.w >= 30 && NN.w <= 300, no = okW && NN.mode === 'definicion' ? nnNoCut(NN.w) : null, n = okW ? nnCalc(NN.mode, NN.w, NN.af) : null;
  const avg = okW ? nnAs(NN.w, () => currentWeight()) : null, d = n ? n.kcal - n.tdee : 0, pm = n ? Math.round(n.protein / 4) : 0;
  root.innerHTML = `<h3 style="margin:0 44px 10px 0">¿Cuánto necesito?</h3>
    <div class="nn-two sm">${Object.entries(NN_GOAL).map(([k, g]) => `<button data-nnm="${k}" class="${NN.mode === k ? 'on' : ''}" aria-pressed="${NN.mode === k}">${ico(g.ico, 18)}<span><b>${g.n}</b></span></button>`).join('')}</div>
    <div class="nn-in"><div><small>Tu peso</small><div class="nn-w"><button id="nn-m" aria-label="Menos">−</button><label><input id="nn-w" inputmode="decimal" value="${NN.raw != null ? esc(NN.raw) : NN.w}" aria-label="Tu peso en kilos"><i>kg</i></label><button id="nn-p" aria-label="Más">+</button></div></div>
      <div><small>Días de ejercicio por semana</small><div class="seg">${NN_ACT.concat(NN.af === 'muy' ? [['muy', '2 al día']] : []).map(([k, t]) => `<button data-nna="${k}" class="${NN.af === k ? 'on' : ''}">${t}</button>`).join('')}</div></div></div>
    ${!okW ? '<p class="small muted">Escribe tu peso en kilos.</p>' : no ? `<div class="status info"><b>Mejor no bajar por ahora</b>${esc(no)}</div><button class="block" id="nn-keep" style="margin-top:10px">Comer para mantenerme</button>` : `
    <div class="nn-out"><div class="nn-k"><b>${nKcal(n.kcal)}</b><span>kcal al día<small>${Math.abs(d) < 30 ? 'Lo mismo que gastas' : `${nKcal(Math.abs(d))} ${d > 0 ? 'más' : 'menos'} de las que gastas`}</small></span></div>
      <div class="nn-mac">${[['Proteína', n.protein, 'p'], ['Carbohidratos', n.carbs, 'c'], ['Grasa', n.fat, 'f']].map(([t, g, c]) => `<div class="${c}"><b>${g} g</b><small>${t}</small></div>`).join('')}</div></div>
    <details class="nn-eg"><summary>¿Cómo junto la proteína?<small>4 comidas de ${pm} g</small></summary><p class="small muted">Cada una de estas te da unos ${pm} g:</p>${nnFoods(pm).map(([a, b]) => `<div class="nu-pi"><span><b>${esc(a)}</b></span><small>${esc(b)}</small></div>`).join('')}</details>
    ${Math.abs(avg - NN.w) > 0.3 ? `<p class="small muted">Uso tu promedio de la semana: ${nnKg(avg)} kg.</p>` : ''}${n.notes.map(x => `<p class="small muted">${esc(x)}</p>`).join('')}
    ${NN.mode === 'definicion' ? `<p class="small muted">${SV_ED}</p>` : ''}<button class="block" id="nn-ok" style="margin-top:12px">Usar esta meta</button>`}
    <p class="small muted nn-foot">Es una estimación: se afina con tu peso y lo que registras. <button class="linkish" id="nn-other">Otras metas</button></p>`;
  const setW = x => { NN.w = Math.round(x * 10) / 10; NN.raw = null; nnDraw(); };
  $$('[data-nnm]', root).forEach(b => b.onclick = () => { NN.mode = b.dataset.nnm; nnDraw(); });
  $$('[data-nna]', root).forEach(b => b.onclick = () => { NN.af = b.dataset.nna; nnDraw(); });
  $('#nn-m', root).onclick = () => setW(Math.max(30, (NN.w || NN.w0) - 0.5)); $('#nn-p', root).onclick = () => setW(Math.min(300, (NN.w || NN.w0) + 0.5));
  const inp = $('#nn-w', root); inp.oninput = () => { const at = inp.selectionStart; NN.raw = inp.value; NN.w = num(inp.value) || 0; nnDraw(); const i = $('#nn-w'); i.focus(); try { i.setSelectionRange(at, at); } catch (e) {} };
  const ok = $('#nn-ok', root); if (ok) ok.onclick = () => nnUse(NN.mode);
  const kp = $('#nn-keep', root); if (kp) kp.onclick = () => nnUse('mantener');
  $('#nn-other', root).onclick = () => openStrategyPicker();
}
/** Guarda meta, peso y actividad. Si la Temporada está encendida, cambia con ella para que entreno y comida digan lo mismo. */
function nnUse(mode) {
  const t = todayStr(), s = nState(), before = JSON.stringify({ n: DB.nutri, p: DB.profile, w: DB.workouts }), w0 = DB.days[t] && DB.days[t].weight, chgW = NN.w !== NN.w0;
  if (chgW) day(t).weight = NN.w;
  if (NN.af !== NN.af0 || NN.af !== nSuggestAf()) s.af = NN.af;
  const T = DB.profile.tp, ph = { volumen: 'volumen', definicion: 'definicion', mantener: 'mant' }[mode];
  if (s.mode !== mode) { if (T && T.on && T.goal === 'fisico' && T.phase !== ph) tpSetPhase(ph, 'Elegida en Nutrición'); else nStartPhase(mode, 'Elegida por ti'); }
  DB.profile.autoMacros = true; saveData(); closeModal(); nutTab = 'hoy'; showTab('food');
  snack(`${NUTRI_MODES[mode].n}: ${nKcal(targets().kcal)} kcal al día`, 'Deshacer', () => {
    const b = JSON.parse(before); DB.nutri = b.n; DB.profile = b.p; DB.workouts = b.w; if (chgW) { if (w0 == null) delete DB.days[t].weight; else DB.days[t].weight = w0; if (!Object.keys(DB.days[t]).length) delete DB.days[t]; }
    if (DB.profile.tp && DB.profile.tp.on) tpSync(); saveData(); render(currentTab);
  });
}

/* ---------- + Alimento nuevo ---------- */
const nnCap = q => q ? q[0].toUpperCase() + q.slice(1) : '';
const nnBackLog = () => openModal('<div id="fl-root"></div>', flRender);
function openNewFood(q) {
  nnHush();
  openModal(`<h3 style="margin:0 44px 4px 0">Agregar un alimento</h3><p class="small muted" style="margin:0 0 10px">Se queda en Mis productos y sale en el buscador.</p>
    <label>¿Cómo se llama?<input id="nw-n" maxlength="60" value="${esc(nnCap(q))}" placeholder="Ej. Gorditas de mi mamá"></label>
    <div class="nn-ways">${[['sim', 'utensils', 'No tengo los datos', 'Es casero o de la calle: lo comparo con uno parecido'], ['lab', 'clipboard-list', 'Tengo la etiqueta', 'Copio calorías y macros'], ['scan', 'scan-barcode', 'Tiene código de barras', 'Lo escaneo con la cámara']].map(([k, i, t, d]) => `<button class="pf-row" data-nw="${k}">${ico(i, 20)}<span class="grow"><b>${t}</b><small>${d}</small></span>${ico('chevron-right', 16)}</button>`).join('')}</div>
    <button class="ghost block" id="nw-x">← Buscar en la lista</button>`, m => {
    $('#nw-x', m).onclick = nnBackLog;
    $$('[data-nw]', m).forEach(b => b.onclick = () => { const n = nnCap($('#nw-n', m).value.trim()), k = b.dataset.nw;
      if (k === 'scan') return bcScan();
      if (k === 'lab') return bcForm('mio_' + uid(), { n }, 'Copia los datos de la etiqueta. Queda en Mis productos y sale en el buscador.');
      if (!n) { toast('Primero ponle nombre'); $('#nw-n', m).focus(); return; }
      openSimilar(n);
    });
  });
}
function openSimilar(name) {
  const st = { q: name, id: null, g: 0 }, base = f => { const u = Object.entries(f[8] || {})[0]; return u ? u[1] : 100; };
  openModal('<div id="ns-root"></div>', () => { draw(); });
  function draw() {
    const root = $('#ns-root'); if (!root) return; const f = st.id && NF_BY[st.id];
    const L = f ? [] : nfSearch(st.q).filter(x => !/^bc_/.test(x[0]) && !rsNoG(x)).slice(0, 6), m = f && st.g > 0 ? nfMacros(f, st.g) : null, b = f ? base(f) : 0;
    root.innerHTML = `<h3 style="margin:0 44px 4px 0">${esc(name)}</h3>
      ${f ? `<p class="small" style="margin:0 0 10px">Se parece a <b>${esc(nfName(f))}</b> <button class="linkish" id="si-ch">Cambiar</button></p>
        <small class="mq-lbl">¿Qué tan grande es tu porción?</small><div class="seg">${[[0.75, 'Chica'], [1, 'Normal'], [1.35, 'Grande']].map(([x, t]) => `<button data-sg="${Math.round(b * x)}" class="${st.g === Math.round(b * x) ? 'on' : ''}">${t}</button>`).join('')}</div>
        <label>Gramos de una porción<input id="si-g" inputmode="numeric" value="${st.g || ''}"></label>
        <div class="fl-prev" id="si-pv">${m ? `Una porción · <b>${m.kcal} kcal</b> · P ${m.p} · C ${m.c} · G ${m.f}` : 'Escribe los gramos'}</div>
        <p class="small muted">Es un estimado. Si luego consigues la etiqueta, lo corriges.</p><button class="block" id="si-ok">Guardar y agregar</button>`
      : `<label>¿A qué se parece?<input id="si-q" value="${esc(st.q)}" placeholder="Ej. gordita, pollo, pastel" autocomplete="off"></label>
        <div class="fl-list">${L.length ? L.map(x => `<div class="fl-row"><button class="fl-pick" data-si="${x[0]}"><b>${esc(nfName(x))}</b><small>${x[2]} kcal por 100 g</small></button></div>`).join('') : '<p class="small muted">Escribe algo más general, como "gordita", "pan" o "caldo".</p>'}</div>`}
      <button class="ghost block" id="si-x">← Volver</button>`;
    $('#si-x', root).onclick = () => openNewFood(name);
    if (!f) {
      const q = $('#si-q', root); q.oninput = () => { st.q = q.value; const at = q.selectionStart; draw(); const i = $('#si-q'); i.focus(); i.setSelectionRange(at, at); };
      $$('[data-si]', root).forEach(x => x.onclick = () => { st.id = x.dataset.si; st.g = Math.round(base(NF_BY[st.id])); draw(); }); return;
    }
    $('#si-ch', root).onclick = () => { st.id = null; draw(); };
    $$('[data-sg]', root).forEach(x => x.onclick = () => { st.g = Number(x.dataset.sg); draw(); });
    const gi = $('#si-g', root); gi.oninput = () => { st.g = Math.round(num(gi.value) || 0); const x = st.g > 0 ? nfMacros(f, st.g) : null; $('#si-pv', root).innerHTML = x ? `Una porción · <b>${x.kcal} kcal</b> · P ${x.p} · C ${x.c} · G ${x.f}` : 'Escribe los gramos'; $$('[data-sg]', root).forEach(o => o.classList.toggle('on', Number(o.dataset.sg) === st.g)); };
    $('#si-ok', root).onclick = () => {
      if (!(st.g > 0 && st.g <= 3000)) { toast('Revisa los gramos'); return; }
      const X = NF_X[f[0]] || [], code = 'mio_' + uid(); bcSave(code, { n: name.slice(0, 60), b: '', k: f[2], p: f[3], c: f[4], f: f[5], fb: X[0] == null ? null : X[0], na: X[1] == null ? null : X[1], sg: st.g, pk: 0, src: 'sim' }); bcBackToLog(code, 'Guardado en Mis productos');
    };
  }
}

/* ---------- Ganchos ---------- */
window.addEventListener('load', () => {
  TITLES.food = OR_NAV.food = 'Nutrición';
  const ht = nuHoyTop; nuHoyTop = function () {
    const h = ht.apply(this, arguments).replace(/<button class="nu-cta" id="nu-start">[\s\S]*?<\/button>/, '');
    return nnTop() + h.replace(/<button class="ph-cta"[\s\S]*?<\/button>/, x => `<div class="nn-row">${x}<button class="ph-cta nn-new" id="nn-new">${ico('plus', 22)}<span><b>Alimento nuevo</b><small>¿No está en la lista?</small></span></button></div>`);
  };
  // En "Otras metas", las dos principales pasan por "¿Cuánto necesito?" (ahí está el aviso de cuándo no conviene bajar).
  const sp = openStrategyPicker; openStrategyPicker = function () { const r = sp.apply(this, arguments); $$('#modal [data-mode]').forEach(b => { if (NN_GOAL[b.dataset.mode]) b.onclick = () => openNeed(b.dataset.mode); }); return r; };
  const bt = nuBindTop; nuBindTop = function (v) { const r = bt.apply(this, arguments); nnBind(v); return r; };
  const es = nuEstrategia; nuEstrategia = function (el) { const r = es.apply(this, arguments); ['#ns-pick', '#ns-change'].forEach(q => { const b = $(q, el); if (b) b.onclick = () => openNeed(nState().mode || 'volumen'); }); return r; };
  const fr = flRender; flRender = function () {
    const r = fr.apply(this, arguments), root = $('#fl-root'), b = root && $('#fl-new', root), list = root && $('.fl-list', root); if (!b || !list) return r;
    const raw = String(FL.q || '').trim(), one = raw && !/,/.test(raw) ? raw.replace(/^[\d.½¼¾/]+\s*(g|gr|gramos|ml|pzas?|piezas?)?\s+/i, '') : '', none = !$('.fl-row', list) && !!one;
    b.className = none ? 'block nn-add' : 'nn-add slim'; b.innerHTML = `${ico('plus', 18, 'lead')}${none ? `Agregar «${esc(one.slice(0, 24))}»` : '¿No está? Agrega tu alimento'}`;
    b.onclick = () => { FL.q = ''; openNewFood(one); };
    if (FL.sel) b.remove(); else if (none || (FL.list === 'rest' && !FL.q) || rsIn()) list.after(b); else list.before(b);
    const e = $('.fl-list > p', root); if (e && none) e.textContent = 'No lo tengo. Agrégalo y ya te sale siempre.';
    return r;
  };
  orNav(); const s = document.querySelector('#tabs [data-tab=food] .tl'); if (s) s.textContent = 'Nutrición';
  if (currentTab === 'food') render('food');
});
