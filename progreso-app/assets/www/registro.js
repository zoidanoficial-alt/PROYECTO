'use strict';
/* =====================================================================
 *  50.0 · Anotar en un toque
 *  - Tabla por ejercicio: serie · antes · peso · reps · RIR · ✓, ya llena con lo que FIERRO recomienda.
 *  - Notas por ejercicio, tipo de serie, superseries, reordenar, discos y sonidos.
 *  - Imagen del entreno para compartir y progreso dentro de la ficha de cada ejercicio.
 *  Las series de trabajo siguen en DB.lifts con el formato de siempre. El calentamiento marcado a mano
 *  vive en la sesión (s.wu) para que no cuente en volumen, récords ni recomendaciones.
 *  Los principiantes conservan su tarjeta guiada (decide.js).
 * ===================================================================== */
Object.assign(ICONS_L, {   // Lucide, licencia ISC
  'volume-2': '<path d="M11 4.7a.7.7 0 0 0-1.2-.5L6.4 7.6A1.4 1.4 0 0 1 5.4 8H3a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h2.4a1.4 1.4 0 0 1 1 .4l3.4 3.4a.7.7 0 0 0 1.2-.5z"/> <path d="M16 9a5 5 0 0 1 0 6"/> <path d="M19.4 18.4a9 9 0 0 0 0-12.7"/>',
  'link': '<path d="M9 17H7A5 5 0 0 1 7 7h2"/> <path d="M15 7h2a5 5 0 1 1 0 10h-2"/> <path d="M8 12h8"/>',
  'share-2': '<circle cx="18" cy="5" r="3"/> <circle cx="6" cy="12" r="3"/> <circle cx="18" cy="19" r="3"/> <path d="m8.6 13.5 6.8 4"/> <path d="m15.4 6.5-6.8 4"/>',
  'arrow-up-down': '<path d="m21 16-4 4-4-4"/> <path d="M17 20V4"/> <path d="m3 8 4-4 4 4"/> <path d="M7 4v16"/>',
  'disc': '<circle cx="12" cy="12" r="10"/> <circle cx="12" cy="12" r="2"/>'
});

/* ---------- Sonidos (opcionales) ---------- */
const rgSnd = () => !!DB.profile.snd;
let rgAudio = null;
function rgBeep(kind, force) {
  if (!rgSnd() && !force) return;
  try {
    rgAudio = rgAudio || new (window.AudioContext || window.webkitAudioContext)();
    if (rgAudio.state === 'suspended') rgAudio.resume();
    const t = rgAudio.currentTime + 0.01;
    const N = { ok: [[740, 0, 0.08], [1110, 0.07, 0.12]], rest: [[988, 0, 0.13], [988, 0.22, 0.13], [1319, 0.44, 0.4]], end: [[523, 0, 0.14], [659, 0.13, 0.14], [784, 0.26, 0.14], [1047, 0.39, 0.45]] }[kind] || [];
    N.forEach(([f, d, l]) => {
      const o = rgAudio.createOscillator(), g = rgAudio.createGain(); o.type = 'triangle'; o.frequency.value = f;
      g.gain.setValueAtTime(0.0001, t + d); g.gain.exponentialRampToValueAtTime(kind === 'rest' ? 0.4 : 0.22, t + d + 0.015); g.gain.exponentialRampToValueAtTime(0.0001, t + d + l);
      o.connect(g); g.connect(rgAudio.destination); o.start(t + d); o.stop(t + d + l + 0.03);
    });
  } catch (e) {}
}
function rgSndToggle(after) {
  DB.profile.snd = !rgSnd(); saveData();
  if (rgSnd()) rgBeep('ok', true);
  toast(rgSnd() ? 'Pitidos activados: al palomear y al acabar el descanso' : 'Pitidos apagados'); if (after) after();
}

/* ---------- Notas por ejercicio ---------- */
const exNote = name => ((DB.profile.exNotes || {})[name] || '');
function openExNote(name, after) {
  openModal(`<h3>Nota de ${esc(name)}</h3>
    <p class="small muted" style="margin-top:0">La verás cada vez que te toque este ejercicio. Sirve para el ajuste de la máquina, el agarre o lo que quieras recordar.</p>
    <textarea id="en-t" rows="3" maxlength="200" placeholder="Ej. Asiento en 4, respaldo en 2, agarre abierto">${esc(exNote(name))}</textarea>
    <div class="row" style="margin-top:12px"><button class="secondary" id="en-x" style="flex:1">Cancelar</button><button id="en-ok" style="flex:1">Guardar</button></div>`, m => {
    const done = () => { closeModal(); if (after) after(); };
    $('#en-x', m).onclick = done;
    $('#en-ok', m).onclick = () => {
      const N = DB.profile.exNotes = DB.profile.exNotes || {}, v = $('#en-t', m).value.trim();
      if (v) N[name] = v; else delete N[name];
      saveData(); done();
    };
  });
}
function rgNote(name) {
  const n = exNote(name); if (!n) return '';
  return `<button class="rg-note" data-rgnote="${esc(name)}">${ico('map-pin', 15)}<span>${esc(n)}</span></button>`;
}

/* ---------- Superseries ---------- */
/** Índices de la superserie de i, en el orden de la pantalla. [i] si va solo. */
function ssGroup(s, i) {
  const g = s.ss && s.ss[i]; if (!g) return [i];
  const n = sessionExercises(s).length, o = sessOrder(s, n).filter(k => s.ss[k] === g);
  return o.length > 1 ? o : [i];
}
function ssLetter(s, i) {
  const seen = [], n = sessionExercises(s).length;
  sessOrder(s, n).forEach(k => { const g = s.ss && s.ss[k]; if (g && ssGroup(s, k).length > 1 && !seen.includes(g)) seen.push(g); });
  return 'ABCDEFGH'[seen.indexOf(s.ss[i])] || '';
}
function ssJoin(s, i, ks) {
  const n = sessionExercises(s).length, g = (s.ss && s.ss[i]) || uid();
  s.ss = s.ss || {};
  Object.keys(s.ss).forEach(k => { if (s.ss[k] === g) delete s.ss[k]; });
  if (ks.length) {
    s.ss[i] = g; ks.forEach(k => { s.ss[k] = g; });
    const o = sessOrder(s, n).filter(k => !ks.includes(k)); o.splice(o.indexOf(i) + 1, 0, ...sessOrder(s, n).filter(k => ks.includes(k)));
    s.ord = o;
  }
  saveData();
}
function openSuperset(s, i, after) {
  const exs = sessionExercises(s), sel = new Set(ssGroup(s, i).filter(k => k !== i)), had = sel.size > 0;
  openModal(`<h3>Superserie</h3>
    <p class="small muted" style="margin-top:0">Haces una serie de cada ejercicio sin descanso entre ellos. El descanso empieza al terminar la vuelta.</p>
    <div class="ds-h">${esc(exs[i][0])} junto con</div>
    <div class="rg-list">${sessOrder(s, exs.length).filter(k => k !== i).map(k => `<label class="rg-opt"><input type="checkbox" data-ssk="${k}" ${sel.has(k) ? 'checked' : ''}><span><b>${esc(exs[k][0])}</b><small>${exs[k][1]} × ${esc(exs[k][2])}</small></span></label>`).join('') || '<p class="small muted">Añade otro ejercicio al entreno para poder unirlos.</p>'}</div>
    <div class="row" style="margin-top:12px"><button class="secondary" id="su-x" style="flex:1">${had ? 'Separar' : 'Cancelar'}</button><button id="su-ok" style="flex:1">Unir</button></div>
    ${had ? '<button class="ghost block" id="su-b" style="margin-top:6px">← Volver sin cambios</button>' : ''}`, m => {
    const done = () => { closeModal(); after(); };
    $('#su-x', m).onclick = () => { if (had) ssJoin(s, i, []); done(); };
    $('#su-ok', m).onclick = () => { const ks = $$('[data-ssk]', m).filter(x => x.checked).map(x => Number(x.dataset.ssk)); if (!ks.length) { toast('Elige al menos un ejercicio'); return; } ssJoin(s, i, ks); done(); toast('Superserie lista: el descanso empieza al terminar la vuelta'); };
    const b = $('#su-b', m); if (b) b.onclick = done;
  });
}

/* ---------- Reordenar ---------- */
function openSessOrder(s, after) {
  const draw = m => {
    const exs = sessionExercises(s), o = sessOrder(s, exs.length);
    m.innerHTML = `<h3>Ordenar ejercicios</h3><p class="small muted" style="margin-top:0">Solo cambia el entreno de hoy. Tu rutina se queda igual.</p>
      <div class="rg-list">${o.map((k, p) => `<div class="rg-ord"><b>${p + 1}</b><span class="grow">${esc(exs[k][0])}</span><button class="icon-btn" data-omv="${p}|-1" ${p ? '' : 'disabled'} aria-label="Subir ${esc(exs[k][0])}">↑</button><button class="icon-btn" data-omv="${p}|1" ${p < o.length - 1 ? '' : 'disabled'} aria-label="Bajar ${esc(exs[k][0])}">↓</button></div>`).join('')}</div>
      <button class="block" id="so-ok" style="margin-top:12px">Listo</button>`;
    $$('[data-omv]', m).forEach(b => b.onclick = () => { const [p, d] = b.dataset.omv.split('|').map(Number); [o[p], o[p + d]] = [o[p + d], o[p]]; s.ord = o; saveData(); vibrate(15); const y = m.scrollTop; draw(m); m.scrollTop = y; });
    $('#so-ok', m).onclick = () => { closeModal(); after(); };
  };
  openModal('', draw);
}

/* ---------- Calculadora de discos ---------- */
const PL_SET = { kg: [25, 20, 15, 10, 5, 2.5, 1.25], lb: [45, 35, 25, 10, 5, 2.5] };
const PL_BAR = { kg: [20, 15, 10, 7], lb: [45, 35, 25, 15] };
const plUse = name => ['barra', 'smith'].includes(exInfo(name).e);
/** Discos por lado para llegar al peso: el más cercano sin pasarse y con el menor número de discos. */
function plCalc(total, bar, set) {
  const Q = 4, side = Math.max(0, Math.floor((total - bar) / 2 * Q + 1e-6)), c = set.map(x => Math.round(x * Q));
  const n = new Array(side + 1).fill(Infinity), from = []; n[0] = 0;
  for (let v = 1; v <= side; v++) c.forEach((x, j) => { if (x <= v && n[v - x] + 1 < n[v]) { n[v] = n[v - x] + 1; from[v] = j; } });
  let v = side; while (v > 0 && n[v] === Infinity) v--;
  const out = []; for (let q = v; q > 0; q -= c[from[q]]) out.push(set[from[q]]);
  return { plates: out.sort((a, b) => b - a), total: bar + v / Q * 2, exact: Math.abs(bar + v / Q * 2 - total) < 0.01 };
}
function openPlates(name, w0, onUse) {
  const u = unitFor(name), P = DB.profile.plates = DB.profile.plates || {}, off = P['off' + u] = P['off' + u] || [], bars = P.bar = P.bar || {};
  const key = name + '|' + u; let w = w0 || PL_BAR[u][0], bar = bars[key] != null ? bars[key] : exInfo(name).e === 'smith' ? PL_BAR[u][1] : PL_BAR[u][0];
  openModal(`<h3>Discos</h3><p class="small muted" style="margin-top:0">${esc(name)}. El peso que anotas incluye la barra.</p>
    <div class="grid2"><label>Peso total (${u})<input id="pl-w" inputmode="decimal" value="${w}"></label><label>Barra (${u})<input id="pl-b" inputmode="decimal" value="${bar}"></label></div>
    <div class="chips" style="margin-bottom:10px">${PL_BAR[u].map(b => `<button class="chip-btn" data-plb="${b}">${b} ${u}</button>`).join('')}</div>
    ${exInfo(name).e === 'smith' ? '<p class="small muted" style="margin:0 0 10px">La barra del Smith pesa distinto en cada máquina. Pregunta en tu gimnasio y ponla una sola vez.</p>' : ''}
    <div id="pl-out"></div>
    <div class="ds-h">Discos de tu gimnasio</div>
    <div class="chips">${PL_SET[u].map(x => `<button class="chip-btn ${off.includes(x) ? '' : 'on'}" data-plo="${x}">${x}</button>`).join('')}</div>
    <div class="row" style="margin-top:14px"><button class="secondary" id="pl-x" style="flex:1">Cerrar</button>${onUse ? '<button id="pl-ok" style="flex:1">Usar</button>' : ''}</div>`, m => {
    let res;
    const draw = () => {
      w = num($('#pl-w', m).value) || 0; bar = num($('#pl-b', m).value) || 0;
      const set = PL_SET[u].filter(x => !off.includes(x)); res = plCalc(Math.min(w, 1000), bar, set);
      const cnt = []; res.plates.forEach(x => { const l = cnt[cnt.length - 1]; if (l && l[0] === x) l[1]++; else cnt.push([x, 1]); });
      const h = x => 34 + 46 * x / PL_SET[u][0];
      $('#pl-out', m).innerHTML = w < bar ? `<div class="status warn"><b>Menos que la barra</b>La barra sola ya pesa ${bar} ${u}.</div>`
        : `<div class="pl-bar"><i class="pl-stem"></i>${res.plates.map(x => `<span class="pl-d" style="height:${h(x)}px">${x}</span>`).join('')}<i class="pl-end"></i></div>
          <div class="pl-t"><b>${cnt.length ? 'Por lado: ' + cnt.map(([x, n]) => (n > 1 ? n + ' de ' : '') + x).join(' + ') : 'Solo la barra'}</b>${res.exact ? '' : `<small>Con esos discos no salen ${w} ${u}. Lo más cerca sin pasarte: ${roundTo(res.total, 0.25)} ${u}.</small>`}</div>`;
      const ok = $('#pl-ok', m); if (ok) { ok.disabled = w < bar; ok.textContent = `Usar ${roundTo(Math.max(res.total, bar), 0.25)} ${u}`; }
      $$('[data-plb]', m).forEach(b => b.classList.toggle('on', Number(b.dataset.plb) === bar));
    };
    const saveBar = () => { bars[key] = bar; saveData(); };
    $('#pl-w', m).oninput = draw; $('#pl-b', m).oninput = () => { draw(); saveBar(); };
    $$('[data-plb]', m).forEach(b => b.onclick = () => { $('#pl-b', m).value = b.dataset.plb; draw(); saveBar(); });
    $$('[data-plo]', m).forEach(b => b.onclick = () => { const x = Number(b.dataset.plo), j = off.indexOf(x); if (j >= 0) off.splice(j, 1); else off.push(x); b.classList.toggle('on', j >= 0); saveData(); draw(); });
    $('#pl-x', m).onclick = () => closeModal();
    const ok = $('#pl-ok', m); if (ok) ok.onclick = () => { const v = roundTo(res.total, 0.25); closeModal(); onUse(v); };
    draw();
  });
}

/* ---------- Tabla de series ---------- */
let SE_RST = 0;   // 82.0: pausa que pide el tipo de serie
const RG_TY = { normal: ['', 'Normal', 'Serie de trabajo'], calent: ['C', 'Calentamiento', 'No cuenta como serie ni para récords'], fallo: ['F', 'Al fallo', 'No podías otra: RIR 0'], drop: ['D', 'Drop set', 'Bajas el peso y sigues sin descansar'], forced: ['R', 'Repeticiones forzadas', 'Con ayuda al final'], neg: ['N', 'Negativas', 'Bajada lenta'], shock: ['S', 'Shock', 'Técnica de choque'] };
const rgIsSec = reps => /\d\s*(s|seg|segundos)\b/i.test(String(reps));
const rgW = (kg, u) => roundTo(fromKg(kg, u), u === 'lb' ? 0.5 : 0.25);
const rgSets = (s, ex) => DB.lifts.filter(l => l.sid === s.id && l.ex === ex).sort((a, b) => a.t - b.t);
const rgType = l => l.tech && RG_TY[l.tech] && l.tech !== 'normal' ? l.tech : l.rir === 0 ? 'fallo' : 'normal';
/** Series que faltan, con lo que FIERRO recomienda. Lo que escribes en una se hereda a las de abajo. */
function rgPending(s, e, i) {
  const [name, sets, reps] = e, u = unitFor(name), done = rgSets(s, name), D = (SESS_UI.draft = SESS_UI.draft || {})[i] || [];
  const work = done.filter(l => l.tech !== 'drop'), last = work[work.length - 1] || done[done.length - 1], sug = last ? null : suggestion(name, reps, s.id);
  const rir0 = b6On() ? b6Rir() : 2;   // 61.0: el esfuerzo que pide la semana
  let cur = last ? { w: rgW(last.w, u), r: last.r, rir: last.rir != null ? last.rir : rir0 }
    : { w: sug ? sug.a.w : ['corporal', 'fija'].includes(exInfo(name).e) ? 0 : '', r: sug ? sug.a.r : '', rir: rir0 };
  const out = [];
  for (let p = 0; p < Math.max(0, sets - done.length); p++) {
    const d = D[p] || {}, v = { w: d.w != null ? d.w : cur.w, r: d.r != null ? d.r : cur.r, rir: d.ty === 'fallo' ? 0 : d.rir != null ? d.rir : cur.rir, ty: d.ty || 'normal' };
    out.push(v); if (v.ty === 'normal') cur = v;
  }
  return out;
}
function rgDraft(i, p, o) { const D = SESS_UI.draft = SESS_UI.draft || {}, a = D[i] = D[i] || []; a[p] = Object.assign(a[p] || {}, o); }
/** Escribe en pantalla los valores heredados sin redibujar (para no perder el teclado). */
function rgSync(s, i) {
  rgPending(s, sessionExercises(s)[i], i).forEach((v, p) => [['w', v.w], ['r', v.r]].forEach(([f, x]) => { const el = $(`#rg${f}-${i}-${p}`); if (el && el !== document.activeElement && el.value !== String(x)) el.value = x; }));
}

function rgTable(s, e, i) {
  const [name, sets, reps] = e, u = unitFor(name), done = rgSets(s, name), pend = rgPending(s, e, i), lt = lastTime(name, s.id), wu = (s.wu && s.wu[name]) || [];
  const bw = ['corporal', 'fija'].includes(exInfo(name).e), prev = k => { const x = lt && lt.sets[k]; return x ? (x.w ? rgW(x.w, u) + '×' : '') + x.r : ''; };
  const row = (cls, n, ty, k, w, r, rir, end, extra) => `<div class="rg-r ${cls}" ${extra || ''}>${n}<span class="rg-a">${k == null ? '' : prev(k) || '–'}</span>${w}${r}${rir}${end}</div>`;
  const num1 = (ty, k, attr, lab) => `<button class="rg-n ${ty !== 'normal' ? 't-' + ty : ''}" ${attr} aria-label="Tipo de serie: ${lab}">${RG_TY[ty][0] || k}</button>`;
  let h = `<div class="rg-r rg-h"><span>Serie</span><span>Antes</span><button data-rgu="${i}" aria-label="Cambiar entre kg y lb">${bw ? '+' : ''}${u}</button><span>${rgIsSec(reps) ? 'Seg' : 'Reps'}</span><button data-info="1" aria-label="¿Qué es el RIR?">RIR<i>?</i></button><span></span></div>`;
  wu.forEach((d, k) => { h += row('done wu', num1('calent', 0, `data-rgwt="${i}|${k}"`, 'calentamiento'), 'calent', null, `<span class="rg-v">${rgW(d.w, u)}</span>`, `<span class="rg-v">${d.r}</span>`, '<span class="rg-v">–</span>', `<button class="rg-c" data-rgwx="${i}|${k}" aria-label="Borrar serie de calentamiento">${ico('check', 18)}</button>`); });
  done.forEach((d, k) => {
    const ty = rgType(d), pr = DB.achievements.some(a => a.pr && a.id.startsWith('pr-' + d.id));
    h += row(`done${pr ? ' pr' : ''}`, num1(ty, k + 1, `data-rgdt="${d.id}|${i}"`, RG_TY[ty][1]), ty, pr ? null : k, `<button class="rg-v" data-edit="${d.id}" aria-label="Corregir peso">${rgW(d.w, u)}</button>`, `<button class="rg-v" data-edit="${d.id}" aria-label="Corregir repeticiones">${d.r}</button>`, `<button class="rg-v" data-edit="${d.id}" aria-label="Corregir RIR">${d.rir == null ? '–' : d.rir >= 4 ? '4+' : d.rir}</button>`, `<button class="rg-c" data-rgx="${d.id}|${i}" aria-label="Desmarcar serie ${k + 1}">${ico('check', 18)}</button>`)
      .replace('<span class="rg-a"></span>', pr ? `<span class="rg-a rg-pr">${ico('trophy', 13)}Récord</span>` : '<span class="rg-a"></span>');
  });
  const st = stepFor(name, u);
  pend.forEach((v, p) => {
    const k = done.length + p;
    h += row(p ? '' : 'cur', num1(v.ty, k + 1, `data-rgt="${i}|${p}"`, RG_TY[v.ty][1]), v.ty, k,
      `<input class="rg-v" id="rgw-${i}-${p}" data-rgi="${i}|${p}|w" inputmode="decimal" value="${v.w}" placeholder="${u}" aria-label="Peso de la serie ${k + 1} en ${u}">`,
      `<input class="rg-v" id="rgr-${i}-${p}" data-rgi="${i}|${p}|r" inputmode="numeric" value="${v.r}" placeholder="0" aria-label="${rgIsSec(reps) ? 'Segundos' : 'Repeticiones'} de la serie ${k + 1}">`,
      `<button class="rg-v rg-q" data-rgq="${i}|${p}" aria-label="RIR ${v.rir}, cambiar">${v.ty === 'calent' ? '–' : v.rir >= 4 ? '4+' : v.rir}</button>`,
      `<button class="rg-c" id="${p ? '' : 'save-' + i}" data-rgok="${i}|${p}" aria-label="Guardar serie ${k + 1}">${ico('check', 18)}</button>`);
    if (SESS_UI.rirOpen === i + '|' + p) h += `<div class="rg-rir"><small>¿Cuántas más podías hacer?</small><div class="rir-row">${[[0, 'fallo'], [1, 'una'], [2, 'dos'], [3, 'tres'], [4, 'fácil']].map(([x, l]) => `<button data-rgqv="${i}|${p}|${x}" class="${x === Math.min(4, v.rir) ? 'on' : ''}">${x === 4 ? '4+' : x}<small>${l}</small></button>`).join('')}</div></div>`;
    if (!p) h += `<div class="rg-st"><span><button data-rgst="${i}|w|${-st}" aria-label="Quitar ${st} ${u}">−</button><em>${st} ${u}</em><button data-rgst="${i}|w|${st}" aria-label="Sumar ${st} ${u}">+</button></span><span><button data-rgst="${i}|r|-1" aria-label="Una repetición menos">−</button><em>1 ${rgIsSec(reps) ? 'seg' : 'rep'}</em><button data-rgst="${i}|r|1" aria-label="Una repetición más">+</button></span></div>`;
  });
  return `<div class="rg-t">${h}</div>`;
}

exerciseCard = function (s, e, i) {
  const [name, sets, reps, rest] = e, info = exInfo(name), u = unitFor(name), done = rgSets(s, name);
  const complete = done.length >= sets, open = SESS_UI.open === i, beat = beatLast(name, done, s.id), won = beat && beat.ratio >= 1;
  const mis = missionFor(s, i, name, sets, reps), misOk = s.missionOk && s.missionOk[i], ss = ssGroup(s, i), inSS = ss.length > 1;
  const msg = misOk ? '¡Misión cumplida!' : won ? 'Superaste tu última vez' : complete ? 'Completado' : '';
  const card = (cls, body) => `<div class="ex-card rgc ${cls} ${complete && !open ? 'done' : ''} ${inSS ? 'ss' : ''}" data-card="${i}">
    ${inSS ? `<div class="rg-ss">${ico('link', 13)}Superserie ${ssLetter(s, i)} · ${ss.indexOf(i) + 1} de ${ss.length}</div>` : ''}
    <div class="ex-head" data-open="${i}">
      <div class="ex-ico-wrap" data-howto="${esc(name)}">${exIcon(name, open ? 52 : 46)}${complete ? '<span class="ex-done">✓</span>' : ''}</div>
      <div style="flex:1;min-width:0"><h4>${esc(name)}</h4>
        <div class="ex-meta">${sets} × ${esc(reps)} · ${ico('timer', 12)} ${mmss(rest || 90)}${info.pf && DB.profile.gym === 'pf' ? ' · <span style="color:var(--violet)">PF</span>' : ''}</div>
        ${progBar(done.length, sets, 'ex' + i)}${msg ? `<div class="xp-msg">${msg}</div>` : ''}</div>
      <button class="icon-btn" data-swap="${i}" aria-label="Cambiar ejercicio" title="Máquina ocupada: cambiar">⇄</button>${open ? `<button class="icon-btn" data-rgm="${i}" aria-label="Más opciones de ${esc(name)}">${ico('ellipsis', 20)}</button>` : ''}
    </div>
    ${s.adapt && s.adapt[i] && s.swaps && s.swaps[i] === name ? `<div class="adapt-note">Adaptado: ${esc(s.adapt[i])}</div>` : ''}
    ${exIssues(name).length ? `<div class="adapt-note warn">⚠ ${esc(issueText(exIssues(name), name))}. Toca ⇄ para cambiarlo.</div>` : ''}${body}</div>`;
  if (!open) return card('', '');
  const sug = suggestion(name, reps, s.id), warm = typeof warmupHtml === 'function' ? warmupHtml(s, e, i) : '', wp = warm && typeof warmupPlan === 'function' ? warmupPlan(s, e, i) : null;
  const tip = typeof coachTip === 'function' ? coachTip(s, name, i) : '', best = done.length ? Math.max(...done.map(d => e1rm(d.w, d.r))) : null, T = SESS_UI.tips = SESS_UI.tips || {};
  const chip = o => `<button class="chip-btn" data-rgs="${i}|${o.w}|${o.r}">${o.w ? `${o.w} ${u} × ${o.r}` : `${o.r} ${rgIsSec(reps) ? 'seg' : 'reps'}`}</button>`;
  return card('open', `
    <div class="ex-body rg">
      ${rgNote(name)}${typeof painNote === 'function' ? painNote(s, name) : ''}
      ${done.length ? '' : `<div class="rg-goal">${ico('target', 16)}<span>${sug ? `<b class="rt-v ${rtKind(sug)}">${rtLabel(sug)}</b> ${chip(sug.a)}${sug.b ? ' o ' + chip(sug.b) : ''}<small>${esc(sug.why)}</small>` : '<b>Primera vez</b><small>Elige un peso cómodo y anota tu punto de partida.</small>'}</span></div>`}
      ${warm ? `<details class="rg-more" data-rgd="w${i}" ${T['w' + i] ? 'open' : ''}><summary>${ico('flame', 15)}<span>Calentamiento${wp && wp.sets ? `: ${wp.sets.map(([kg, r]) => kg + '×' + r).join(' · ')}` : ''}</span></summary>${warm}</details>` : ''}
      ${rgTable(s, e, i)}
      <div class="rg-tools"><span class="rg-sn"><button data-rgdel="${i}" aria-label="Quitar una serie de ${esc(name)}">−</button><em>Serie</em><button data-rgadd="${i}" aria-label="Añadir una serie de ${esc(name)}">+</button></span>${plUse(name) ? `<button data-rgpl="${i}">${ico('disc', 15)}Discos</button>` : `<button data-rgnt="${i}">${ico('pencil', 15)}Nota</button>`}<button data-pain="${i}">${ico('bandage', 15)}Me duele</button></div>
      <details class="rg-more" data-rgd="t${i}" ${T['t' + i] ? 'open' : ''}><summary>${ico('lightbulb', 15)}<span>Consejo y comparación</span></summary>
        <div class="mission ${mis.kind} ${misOk ? 'ok' : ''}">${misOk ? '✅ ' : ''}${esc(mis.text)}</div>${tip}
        ${beat ? `<p class="small" style="margin:8px 0 0">${won ? `Ya superaste tu última vez: ${Math.round(beat.ratio * 100)} % de aquel trabajo.` : `Llevas ${Math.round(beat.ratio * 100)} % de lo que hiciste la última vez.`}</p>` : ''}
        ${sug ? `<p class="small muted" style="margin:6px 0 0">Última vez (${shortDate(sug.last.date)}): ${sug.last.sets.map(x => wFmt(x.w, u) + ' × ' + x.r).join(', ')}</p>` : ''}
        ${best && !isSimple() ? `<p class="small muted" style="margin:6px 0 0">1RM estimado hoy: ${wFmt(best, u)}${sug ? ' · antes ' + wFmt(sug.last.best, u) : ''}</p>` : ''}
      </details>
    </div>`);
};

/* ---------- Guardar, desmarcar y cambiar de tipo ---------- */
function rgUndoPR(id) { DB.achievements = DB.achievements.filter(a => !a.id.startsWith('pr-' + id)); }
/** Guarda la serie pendiente p del ejercicio i con lo que hay en su renglón. */
function rgLog(s, i, p, quiet) {
  const exs = sessionExercises(s), e = exs[i], ex = e[0], u = unitFor(ex), sec = rgIsSec(e[2]), v = rgPending(s, e, i)[p]; if (!v) return false;
  const w = num(v.w), r = num(v.r);
  if (w == null || w < 0) { toast(['corporal', 'fija'].includes(exInfo(ex).e) ? 'Pon 0 si no usaste peso extra' : 'Escribe el peso'); const el = $(`#rgw-${i}-${p}`); if (el) el.focus(); return false; }
  if (r == null || r < 1 || r > (sec ? 900 : Math.max(100, repRange(e[2])[1] * 2))) { toast(sec ? 'Revisa los segundos' : 'Revisa las repeticiones'); const el = $(`#rgr-${i}-${p}`); if (el) el.focus(); return false; }
  const D = SESS_UI.draft[i]; if (D) D.splice(p, 1);
  SESS_UI.rirOpen = null;
  if (v.ty === 'calent') {
    s.wu = s.wu || {}; (s.wu[ex] = s.wu[ex] || []).push({ w: toKg(w, u), r: Math.round(r), t: Date.now() });
    saveData(); vibrate(25); rgBeep('ok'); keepScroll(() => renderSession(s)); return true;
  }
  const before = rgSets(s, ex).length, t = Math.max(sessNow(s), ...rgSets(s, ex).map(l => l.t + 1));
  const set = { id: uid(), ex, w: toKg(w, u), r: Math.round(r), rir: v.rir, date: s.date, t, sid: s.id };
  if (!['normal', 'fallo'].includes(v.ty)) set.tech = v.ty;
  if (typeof seSave === 'function') seSave(s, i, v, set);
  DB.lifts.push(set);
  const prs = checkSetRecords(set), n = before + 1, finished = n === e[1];
  const mis = s.missions && s.missions[i];
  if (mis && !(s.missionOk && s.missionOk[i]) && missionMet(s, mis)) { s.missionOk = s.missionOk || {}; s.missionOk[i] = true; }
  saveData(); vibrate(prs.length ? 150 : 40);
  if (quiet) return true;
  rgBeep('ok');
  if (finished) SESS_UI.celebrate = i;
  // Superserie: pasa al compañero sin descanso; el descanso llega al cerrar la vuelta.
  const G = ssGroup(s, i), cnt = k => rgSets(s, exs[k][0]).length, pend = G.filter(k => cnt(k) < exs[k][1]);
  let go = -1, restNow = v.ty !== 'drop';
  if (G.length > 1) {
    const at = G.indexOf(i), cyc = G.slice(at + 1).concat(G.slice(0, at)), nx = cyc.find(k => pend.includes(k) && cnt(k) < n);
    if (nx != null) { go = nx; restNow = false; stopRest(); toast('Sin descanso: ' + exs[nx][0]); }
    else if (pend.length) go = pend.reduce((a, k) => cnt(k) < cnt(a) ? k : a);
    else go = sessNext(s, exs, G[G.length - 1]);
  } else if (n >= e[1]) {
    go = sessNext(s, exs, i);
    if (go >= 0) toast('✓ Completo · siguiente: ' + exs[go][0]); else if (finished) toast('✓ ' + ex + ' completo');
  }
  SE_RST = v.rest || 0;
  if (restNow && !coOld(s)) startRest(G.length > 1 ? Math.max(...G.map(k => exs[k][3] || 90)) : v.rest || e[3] || 90, 'Descanso · ' + ex, G.length < 2 && n < e[1] ? { sid: s.id, i, ex } : null);
  SE_RST = 0; if (go >= 0) SESS_UI.open = go;
  keepScroll(() => renderSession(s));
  if (go >= 0 && go !== i) setTimeout(() => { const c = $(`#view-train [data-card="${go}"]`); if (c) c.scrollIntoView({ behavior: 'smooth', block: 'start' }); }, finished ? 700 : 60);
  return true;
}
/** Quitar la palomita: la serie vuelve a su renglón con los mismos números. */
function rgUnlog(s, id, i) {
  const l = DB.lifts.find(x => x.id === id); if (!l) return;
  const u = unitFor(l.ex), D = SESS_UI.draft = SESS_UI.draft || {};
  DB.lifts = DB.lifts.filter(x => x.id !== id); rgUndoPR(id);
  (D[i] = D[i] || []).unshift({ w: rgW(l.w, u), r: typeof seTot === 'function' ? seTot(l) : l.r, rir: l.rir, ty: rgType(l), ...(l.seg ? { seg: l.seg.map((x, n) => [rgW(x[0], u), x[1], n ? (seSeg(rgType(l), 1, 1, l.ex) || [])[n] && seSeg(rgType(l), 1, 1, l.ex)[n][2] || 0 : 0]), segW: String(rgW(l.w, u)) } : {}) });
  if (REST.repeat && REST.repeat.ex === l.ex) stopRest();
  saveData(); vibrate(25); keepScroll(() => renderSession(s));
}
/** Hoja de tipo de serie. at = {p} pendiente · {id} guardada · {k} calentamiento guardado. */
function rgTypeSheet(s, i, at) {
  const exs = sessionExercises(s), e = exs[i], ex = e[0], l = at.id && DB.lifts.find(x => x.id === at.id), wu = at.k != null && s.wu[ex][at.k];
  const cur = l ? rgType(l) : wu ? 'calent' : rgPending(s, e, i)[at.p].ty, done = rgSets(s, ex).length;
  const list = Object.keys(RG_TY).filter(k => !isSimple() || ['normal', 'calent', 'fallo', 'drop'].includes(k)).filter(k => !['parc', 'amrap'].includes(k) || !isSimple()), re = () => { closeModal(); keepScroll(() => renderSession(s)); };
  openModal(`<h3>Tipo de serie</h3><div class="rg-list">${list.map(k => `<button class="rg-ty ${k === cur ? 'on' : ''}" data-ty="${k}"><b class="rg-n ${k !== 'normal' ? 't-' + k : ''}">${RG_TY[k][0] || '1'}</b><span><b>${RG_TY[k][1]}</b><small>${RG_TY[k][2]}</small></span>${k === cur ? ico('check', 18) : ''}</button>`).join('')}</div>
    <button class="danger block" id="ty-del" style="margin-top:10px">Quitar esta serie</button><button class="secondary block" id="ty-x" style="margin-top:8px">Cerrar</button>`, m => {
    $('#ty-x', m).onclick = () => closeModal();
    const del = $('#ty-del', m); del.onclick = () => { closeModal(); if (l) { if (done > 1 || e[1] > 1) coDelLift(s, i, l.id); else coDelSet(s, i); } else if (wu) coDo(s, 'Calentamiento quitado', () => { s.wu[ex].splice(at.k, 1); }); else coDelSet(s, i, at.p); };
    $$('[data-ty]', m).forEach(b => b.onclick = () => {
      const ty = b.dataset.ty; if (ty === cur) { closeModal(); return; }
      if (at.p != null) rgDraft(i, at.p, { ty });
      else if (l && ty === 'calent') {   // deja de ser serie de trabajo: sale del historial y de los récords
        DB.lifts = DB.lifts.filter(x => x.id !== l.id); rgUndoPR(l.id);
        s.wu = s.wu || {}; (s.wu[ex] = s.wu[ex] || []).push({ w: l.w, r: l.r, t: l.t });
      } else if (l) { if (ty === 'normal' || ty === 'fallo') { delete l.tech; l.rir = ty === 'fallo' ? 0 : l.rir === 0 ? 1 : l.rir; } else l.tech = ty; }
      else if (wu) {
        s.wu[ex].splice(at.k, 1);
        const set = { id: uid(), ex, w: wu.w, r: wu.r, rir: ty === 'fallo' ? 0 : 2, date: s.date, t: wu.t, sid: s.id }; if (!['normal', 'fallo'].includes(ty)) set.tech = ty;
        DB.lifts.push(set); checkSetRecords(set);
      }
      saveData(); re();
    });
  });
}
function rgMenu(s, i) {
  const exs = sessionExercises(s), e = exs[i], name = e[0], u = unitFor(name), left = Math.max(0, e[1] - rgSets(s, name).length), re = () => keepScroll(() => renderSession(s));
  const it = [['note', 'pencil', exNote(name) ? 'Editar nota' : 'Agregar nota', exNote(name) || 'Asiento, agarre, lo que quieras recordar'],
    ['ss', 'link', ssGroup(s, i).length > 1 ? 'Superserie: cambiar o separar' : 'Hacer superserie', 'Dos o más ejercicios con un solo descanso'],
    ['ord', 'arrow-up-down', 'Ordenar ejercicios', 'Solo por hoy'],
    plUse(name) && ['pl', 'disc', 'Calculadora de discos', 'Qué poner de cada lado'],
    left > 1 && ['all', 'list-checks', `Palomear las ${left} que faltan`, 'Con los números que ves en la tabla'],
    ['pr', 'trending-up', 'Mi progreso', 'Gráfica, récords e historial'], ['how', 'book-open', 'Cómo se hace', 'Técnica, músculos y alternativas'],
    ['unit', 'refresh-cw', `Cambiar a ${u === 'kg' ? 'lb' : 'kg'}`, 'Solo para este ejercicio'],
    !isSimple() && ['vid', 'camera', 'Grabar mi técnica', 'Video y velocidad de la barra'],
    e[1] - left > 0 && ['rst', 'rotate-ccw', 'Reiniciar este ejercicio', 'Borra sus series de hoy'],
    ['del', 'trash-2', 'Quitar este ejercicio', 'Solo de este entreno. Tu rutina se queda igual']].filter(Boolean);
  openModal(`<h3>${esc(name)}</h3><div class="kit-list">${it.map(([k, ic, t, d]) => `<button class="kit-item" data-rgk="${k}">${ico(ic, 20)}<span class="grow"><b>${esc(t)}</b><small>${esc(d)}</small></span></button>`).join('')}</div><button class="ghost block" id="rm-x" style="margin-top:8px">← Volver</button>`, m => {
    $('#rm-x', m).onclick = () => closeModal();
    const A = {
      note: () => openExNote(name, re), ss: () => openSuperset(s, i, re), ord: () => openSessOrder(s, re), pl: () => rgPlates(s, i),
      all: () => {
        closeModal(); let ok = 0;
        while (ok < left && rgPending(s, sessionExercises(s)[i], i).length) { const last = rgPending(s, sessionExercises(s)[i], i).length === 1; if (!rgLog(s, i, 0, !last)) break; ok++; }
        if (ok) setTimeout(() => toast(`✓ ${ok} serie${ok > 1 ? 's' : ''} guardada${ok > 1 ? 's' : ''}`), 50); if (ok < left) re();
      },
      pr: () => techniqueSheet(name, () => rgMenu(s, i), 'prog'), how: () => techniqueSheet(name, () => rgMenu(s, i)),
      unit: () => { closeModal(); rgUnit(s, i); }, vid: () => openVideo(name),
      rst: () => { closeModal(); rgReset(s, i); }, del: () => { closeModal(); coDelEx(s, i); }
    };
    $$('[data-rgk]', m).forEach(b => b.onclick = () => A[b.dataset.rgk]());
  });
}
function rgReset(s, i) {
  const ex = sessionExercises(s)[i][0], gone = rgSets(s, ex), ids = gone.map(l => l.id), ach = DB.achievements.filter(a => ids.some(id => a.id.startsWith('pr-' + id))), wu = s.wu && s.wu[ex];
  DB.lifts = DB.lifts.filter(l => !ids.includes(l.id)); DB.achievements = DB.achievements.filter(a => !ach.includes(a)); if (wu) delete s.wu[ex];
  delete SESS_UI.draft[i]; if (REST.repeat && REST.repeat.ex === ex) stopRest();
  saveData(); keepScroll(() => renderSession(s));
  snack(ex + ' reiniciado', 'Deshacer', () => { DB.lifts = DB.lifts.concat(gone); DB.achievements = ach.concat(DB.achievements); if (wu) { s.wu = s.wu || {}; s.wu[ex] = wu; } saveData(); if (activeSession() === s) keepScroll(() => renderSession(s)); });
}
function rgUnit(s, i) {
  const ex = sessionExercises(s)[i][0], u = unitFor(ex), nu = u === 'kg' ? 'lb' : 'kg', D = (SESS_UI.draft || {})[i];
  if (D) D.forEach(d => { if (d && num(d.w) != null) d.w = rgW(toKg(num(d.w), u), nu); });
  DB.units[ex] = nu; saveData(); keepScroll(() => renderSession(s)); toast(`${ex}: ahora en ${nu}`);
}
function rgPlates(s, i) {
  const e = sessionExercises(s)[i], v = rgPending(s, e, i)[0], lt = rgSets(s, e[0]).pop();
  openPlates(e[0], v ? num(v.w) : lt ? rgW(lt.w, unitFor(e[0])) : 0, v ? w => { rgDraft(i, 0, { w }); keepScroll(() => renderSession(s)); } : null);
}

/* ---------- Enlaces de la sesión ---------- */
function rgBind(s) {
  const v = $('#view-train'), on = (a, fn) => $$(`[${a}]`, v).forEach(b => b.onclick = ev => { ev.stopPropagation(); fn(b, b.getAttribute(a).split('|')); }), re = () => keepScroll(() => renderSession(s));
  $$('[data-rgi]', v).forEach(inp => {
    const [i, p, f] = inp.dataset.rgi.split('|');
    inp.onfocus = () => { try { inp.select(); } catch (e) {} };
    inp.oninput = () => { rgDraft(Number(i), Number(p), { [f]: inp.value.replace(',', '.') }); rgSync(s, Number(i)); };
    inp.onkeydown = ev => { if (ev.key !== 'Enter') return; ev.preventDefault(); if (f === 'w') { const r = $(`#rgr-${i}-${p}`); if (r) r.focus(); } else inp.blur(); };
  });
  on('data-rgok', (b, [i, p]) => rgLog(s, Number(i), Number(p)));
  on('data-rgx', (b, [id, i]) => rgUnlog(s, id, Number(i)));
  on('data-rgwx', (b, [i, k]) => { const ex = sessionExercises(s)[i][0]; s.wu[ex].splice(Number(k), 1); saveData(); re(); });
  on('data-rgt', (b, [i, p]) => rgTypeSheet(s, Number(i), { p: Number(p) }));
  on('data-rgdt', (b, [id, i]) => rgTypeSheet(s, Number(i), { id }));
  on('data-rgwt', (b, [i, k]) => rgTypeSheet(s, Number(i), { k: Number(k) }));
  on('data-rgq', (b, [i, p]) => { const k = i + '|' + p; SESS_UI.rirOpen = SESS_UI.rirOpen === k ? null : k; re(); });
  on('data-rgqv', (b, [i, p, x]) => { rgDraft(Number(i), Number(p), Number(x) === 0 ? { rir: 0 } : { rir: Number(x), ...(rgPending(s, sessionExercises(s)[i], Number(i))[p].ty === 'fallo' ? { ty: 'normal' } : {}) }); SESS_UI.rirOpen = null; vibrate(15); re(); });
  on('data-rgst', (b, [i, f, d]) => { const x = rgPending(s, sessionExercises(s)[i], Number(i))[0]; rgDraft(Number(i), 0, { [f]: Math.max(0, roundTo((num(x[f]) || 0) + Number(d), f === 'r' ? 1 : 0.25)) }); vibrate(15); rgSync(s, Number(i)); });
  on('data-rgs', (b, [i, w, r]) => { rgDraft(Number(i), 0, { w: Number(w), r: Number(r) }); vibrate(15); rgSync(s, Number(i)); });
  on('data-rgu', (b, [i]) => rgUnit(s, Number(i)));
  on('data-rgadd', (b, [i]) => { const e = sessionExercises(s)[i], n = rgSets(s, e[0]).length; s.sets = s.sets || {}; s.sets[i] = Math.min(20, Math.max(e[1], n) + 1); saveData(); vibrate(15); re(); });
  on('data-rgdel', (b, [i]) => coDelSet(s, Number(i))); on('data-coex', (b, [i]) => coDelEx(s, Number(i)));
  on('data-rgm', (b, [i]) => rgMenu(s, Number(i)));
  on('data-rgpl', (b, [i]) => rgPlates(s, Number(i)));
  on('data-rgnt', (b, [i]) => openExNote(sessionExercises(s)[i][0], re));
  on('data-rgnote', b => openExNote(b.dataset.rgnote, re));
  $$('details[data-rgd]', v).forEach(d => d.ontoggle = () => { (SESS_UI.tips = SESS_UI.tips || {})[d.dataset.rgd] = d.open; });
  const g = $('#ss-add', v); if (g && !isBeginner() && !$('#rg-ord', v)) {
    g.parentElement.insertAdjacentHTML('beforeend', `<button class="secondary" id="rg-ord">${ico('arrow-up-down', 16, 'lead')}Ordenar</button><button class="secondary" id="rg-snd" aria-pressed="${rgSnd()}">${ico('volume-2', 16, 'lead')}Pitidos: ${rgSnd() ? 'sí' : 'no'}</button>`);
    $('#rg-ord', v).onclick = () => openSessOrder(s, re); $('#rg-snd', v).onclick = () => rgSndToggle(re);
  }
}
{
  const rs = renderSession; renderSession = function (s) { const r = rs.apply(this, arguments); rgBind(s); return r; };
  const gc = guidedCard; guidedCard = function (s, e, i) { const h = gc.apply(this, arguments); return SESS_UI.open === i ? h.replace('<div class="ex-body">', '<div class="ex-body">' + (rgNote(e[0]) || `<button class="rg-note add" data-rgnote="${esc(e[0])}">${ico('pencil', 14)}<span>Agregar nota (asiento, agarre…)</span></button>`)) : h; };
  const ls = logSet; logSet = function (s) { const n = DB.lifts.length, r = ls.apply(this, arguments); if (DB.lifts.length > n) rgBeep('ok'); return r; };
  const rt = repeatFromTimer; repeatFromTimer = function () { const q = REST.repeat, n = DB.lifts.length; if (q && SESS_UI.draft && SESS_UI.draft[q.i]) SESS_UI.draft[q.i].splice(0, 1); const r = rt.apply(this, arguments); if (DB.lifts.length > n) rgBeep('ok'); return r; };
  const tr = tickRest; tickRest = function () { const f = REST.fired, r = tr.apply(this, arguments); if (!f && REST.fired) rgBeep('rest'); return r; };
}

const RG_NEWS = {};   // medallas del entreno, para volver al resumen sin repetir la fiesta
/* ---------- Lo de antes de empezar, plegado; celebraciones grandes, al final ---------- */
window.addEventListener('load', () => {
  const rs = renderSession; renderSession = function (s) {
    const r = rs.apply(this, arguments);
    try {
      const v = $('#view-train'); if (isBeginner() || !v) return r;
      const mv = ['.ck-mini', '.pain-ask', '.env-row', '.tp-sess', '.cn-fst', '.cb-sess', '.coach-banner'].map(q => $(q, v)).filter(Boolean); if (!mv.length) return r;
      const lab = [$('.ck-mini', v) && 'cómo llegas', $('.pain-ask', v) && 'molestias', $('.env-row', v) && 'dónde entrenas', $('.tp-sess', v) && 'tu temporada', ($('.cb-sess', v) || $('.cn-fst', v) || $('.coach-banner', v)) && 'indicaciones'].filter(Boolean).join(' · ');
      const d = document.createElement('details'); d.className = 'pn-more rg-pre'; d.open = !!SESS_UI.pre;
      d.innerHTML = `<summary>${ico('sliders-horizontal', 17)}<span><b>Ajustar el entreno de hoy</b><small>${esc(lab.charAt(0).toUpperCase() + lab.slice(1))}</small></span></summary>`;
      const head = v.querySelector('.sess-head'), at = head && head.closest('.card'); if (!at) return r;
      at.after(d); mv.forEach(x => d.appendChild(x)); d.ontoggle = () => { SESS_UI.pre = d.open; };
    } catch (e) { console.error(e); }
    return r;
  };
  const pc = openPRCelebration; openPRCelebration = function () { if (activeSession()) return; return pc.apply(this, arguments); };
  if (typeof mdCelebrate === 'function') {
    const mc = mdCelebrate; mdCelebrate = function (news) {
      const s = activeSession(); if (!s) return mc.apply(this, arguments);
      const first = !(s.mdNews || []).length; s.mdNews = (s.mdNews || []).concat(news.map(m => m.id)); saveData();
      if (first) toast('Ganaste medalla: la ves al terminar');
    };
  }
  const sum = openSessionSummary; openSessionSummary = function (s) {
    let news = RG_NEWS[s.id] || []; const again = !!RG_NEWS[s.id];
    if (!again) try { clearTimeout(mdScanT); const ids = (s.mdNews || []).concat(medalScan({ silent: true }).map(m => m.id)); delete s.mdNews; saveData(); news = mdCatalog().filter(m => ids.includes(m.id)); } catch (e) { console.error(e); }
    RG_NEWS[s.id] = news;
    const r = sum.apply(this, arguments); if (!again) rgBeep('end');
    try {
      const m = $('#modal'), ok = $('#sum-ok', m), sets = DB.lifts.filter(l => l.sid === s.id), pr = gamify() ? eqBestPR(sets) : null, cmp = isBeginner() ? '' : rgCompare(sessionVolume(s.id));
      const st = $('.rs-stats', m); if (st && cmp) st.insertAdjacentHTML('afterend', `<p class="rs-cmp">${ico('weight', 16)}<span>${esc(cmp)}</span></p>`);
      if (news.length && gamify()) (st || ok).insertAdjacentHTML(st ? 'afterend' : 'beforebegin', `<div class="rs-md">${news.slice(0, 4).map(x => `<button data-rsm="${x.id}">${mdSvg(x, true, 44)}<small>${esc(x.n)}</small></button>`).join('')}</div>`);
      ok.insertAdjacentHTML('beforebegin', `<div class="rs-act">${pr ? `<button class="secondary" id="sum-pr">${ico('trophy', 17, 'lead')}Ver mi récord</button>` : ''}<button class="secondary" id="sum-sh">${ico('share-2', 17, 'lead')}Compartir</button></div>`);
      const back = () => openSessionSummary(s);
      $('#sum-sh', m).onclick = () => openShareCard(s, back);
      if (pr) $('#sum-pr', m).onclick = () => pr.reps ? openRepsPR(pr.l) : openPRCelebration(pr.l.ex);
      $$('[data-rsm]', m).forEach(b => b.onclick = () => { openMedal(b.dataset.rsm); const x = $('#md-x'); if (x) { x.textContent = '← Volver'; x.onclick = back; } });
      if (news.length && gamify() && !again) setTimeout(() => { if ($('#sum-ok')) mdCelebrate(news.slice()); }, 900);
    } catch (e) { console.error(e); }
    return r;
  };
  const sd = openSessionDetail; openSessionDetail = function (id) {
    const r = sd.apply(this, arguments), b = $('#sd-del'), s = DB.sessions.find(x => x.id === id);
    if (b && s && s.end && DB.lifts.some(l => l.sid === id)) { b.insertAdjacentHTML('beforebegin', `<button class="secondary block" id="sd-sh" style="margin-top:14px">${ico('share-2', 17, 'lead')}Compartir imagen</button>`); $('#sd-sh').onclick = () => openShareCard(s, () => openSessionDetail(id)); }
    return r;
  };
});

/* ---------- Comparaciones (pesos aproximados) ---------- */
const RG_CMP = [['una moto', 'motos', 200], ['un caballo', 'caballos', 500], ['un vocho', 'vochos', 820], ['un hipopótamo', 'hipopótamos', 1500], ['un rinoceronte', 'rinocerontes', 2200], ['una camioneta pickup', 'camionetas pickup', 2800], ['un elefante asiático', 'elefantes asiáticos', 4000], ['un elefante africano', 'elefantes africanos', 6000], ['un T. rex', 'T. rex', 8000], ['un camión urbano', 'camiones urbanos', 12000], ['una ballena jorobada', 'ballenas jorobadas', 30000]];
function rgCompare(kg) {
  let best = null;
  RG_CMP.forEach(c => { const n = Math.round(kg / c[2]); if (n < 1 || n > 9) return; const err = Math.abs(kg / c[2] - n) / n + n * 0.012; if (!best || err < best.err) best = { err, n, c }; });
  return best ? `Moviste ${Math.round(kg).toLocaleString('es-MX')} kg: más o menos ${best.n === 1 ? best.c[0] : best.n + ' ' + best.c[1]}` : '';
}

/* ---------- Imagen para compartir (se dibuja en el teléfono) ---------- */
/* nombre, texto, texto suave, silueta. El color de acento es el de tu tema. */
const RG_BG = { dark: ['Oscura', '#f5f7f6', '#a5aca9', '#343a38'], light: ['Clara', '#161a19', '#5c6562', '#d8dedb'], clear: ['Transparente', '#ffffff', '#e6eae8', 'rgba(255,255,255,.35)'] };
function rgBody(parts, hit, sil, on) {
  const max = Math.max(1, ...Object.values(hit)), base = '<circle cx="50" cy="14" r="10"/><path d="M38 28H62L80 40L84 90H76L72 52L66 58L66 104L62 190H52L50 110L48 190H38L34 104L34 58L28 52L24 90H16L20 40Z"/>';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 200" width="400" height="800"><g fill="${sil.startsWith('rgba') ? '#fff' : sil}" ${sil.startsWith('rgba') ? 'fill-opacity=".35"' : ''}>${base}</g>${Object.keys(parts).filter(g => hit[g]).map(g => `<g fill="${on}" fill-opacity="${(0.5 + 0.5 * hit[g] / max).toFixed(2)}">${parts[g]}</g>`).join('')}</svg>`;
}
const rgImg = svg => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg); });
/** Acento de tu tema; si es muy oscuro para el fondo (tema claro), el lima de FIERRO. */
function rgMark(bg) {
  const x = document.createElement('canvas').getContext('2d'); x.fillStyle = '#c6f82f'; x.fillStyle = getVar('--accent') || '#c6f82f';
  const h = x.fillStyle, c = [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255);
  return bg !== 'light' && (h[0] !== '#' || 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2] < 0.5) && !(c[0] > 0.8) ? '#c6f82f' : h;
}
async function rgShareCanvas(s, bg, noLogo) {
  const [, ink, mut, sil] = RG_BG[bg], mark = rgMark(bg), acc = bg === 'light' ? ink : mark, W = 1080, H = 1920, c = document.createElement('canvas'); c.width = W; c.height = H;
  const x = c.getContext('2d'), sets = DB.lifts.filter(l => l.sid === s.id), vol = sessionVolume(s.id), exs = [...new Set(sets.map(l => l.ex))];
  try { await Promise.all(['800 60px Inter', '600 40px Inter'].map(f => document.fonts.load(f))); } catch (e) {}
  if (bg !== 'clear') { const g = x.createLinearGradient(0, 0, 0, H); (bg === 'dark' ? ['#1d201f', '#0a0b0b'] : ['#ffffff', '#e9edeb']).forEach((k, i) => g.addColorStop(i, k)); x.fillStyle = g; x.fillRect(0, 0, W, H); }
  else { x.shadowColor = 'rgba(0,0,0,.55)'; x.shadowBlur = 14; x.shadowOffsetY = 3; }
  const T = (t, px, y, size, w, col, al) => { x.font = `${w} ${size}px Inter, system-ui, sans-serif`; x.fillStyle = col; x.textAlign = al || 'left'; x.fillText(t, px, y); };
  const fit = (t, max, size, w) => { do { x.font = `${w} ${size}px Inter, system-ui, sans-serif`; if (x.measureText(t).width <= max) return size; size -= 2; } while (size > 30); return size; };
  const cut = (t, max, size, w) => { x.font = `${w} ${size}px Inter, system-ui, sans-serif`; if (x.measureText(t).width <= max) return t; while (t.length > 3 && x.measureText(t + '…').width > max) t = t.slice(0, -1); return t.trim() + '…'; };
  const L = 90, R = W - 90; let y = 250;   // zona segura: las historias tapan ~250 px arriba y abajo
  let lx = 34; const logo = $('.hdr-logo');
  if (!noLogo && logo && logo.complete && logo.naturalWidth) { const lh = 92, lw = lh * logo.naturalWidth / logo.naturalHeight; x.drawImage(logo, L, y - 66, lw, lh); lx = lw + 20; } else { x.fillStyle = mark; x.fillRect(L, y - 46, 14, 56); }
  T('FIERRO', L + lx, y, 58, 850, ink); T(longDate(s.date), R, y - 4, 32, 600, mut, 'right');
  y += 120; const name = s.dayName.split('·').pop().trim(), sz = fit(name, R - L, 84, 850); T(cut(name, R - L, sz, 850), L, y, sz, 850, ink);
  const hit = {}; sets.forEach(l => { const g = exInfo(l.ex).g; hit[g] = (hit[g] || 0) + 1; });
  const [f, b] = await Promise.all([rgImg(rgBody(BODY_FRONT, hit, sil, mark)), rgImg(rgBody(BODY_BACK, hit, sil, mark))]);
  y += 50; x.drawImage(f, W / 2 - 320, y, 290, 580); x.drawImage(b, W / 2 + 30, y, 290, 580); y += 640;
  const gs = Object.keys(hit).sort((a, k) => hit[k] - hit[a]).slice(0, 4).map(g => GROUPS[g] || g).join(' · '); T(cut(gs, R - L, 36, 650), W / 2, y, 36, 650, acc, 'center');
  y += 130; const stats = [[Math.max(1, Math.round((s.end - s.start) / 60000)), 'min'], [sets.length, 'series'], vol > 0 ? [Math.round(vol).toLocaleString('es-MX'), 'kg movidos'] : [sets.reduce((a, l) => a + l.r, 0), 'reps']];
  stats.forEach(([v, l], i) => { const cx = L + (R - L) * (i + 0.5) / 3; T(String(v), cx, y, 82, 850, ink, 'center'); T(l, cx, y + 48, 32, 600, mut, 'center'); });
  y += 140; const prs = {}; DB.achievements.filter(a => a.pr).forEach(a => { const l = sets.find(q => a.id.startsWith('pr-' + q.id)); if (l && (!prs[l.ex] || e1rm(l.w, l.r) > e1rm(prs[l.ex].w, prs[l.ex].r))) prs[l.ex] = l; });
  const P = Object.values(prs), rows = (P.length ? P : exs.map(ex => sets.filter(l => l.ex === ex).reduce((a, l) => e1rm(l.w, l.r) > e1rm(a.w, a.r) ? l : a))).slice(0, 4);
  T(P.length ? (P.length > 1 ? 'Récords de hoy' : 'Récord de hoy') : 'Mis mejores series', L, y, 34, 750, P.length ? acc : mut); y += 64;
  rows.forEach(l => { const v = l.w ? `${wFmt(l.w, unitFor(l.ex))} × ${l.r}` : `${l.r} reps`; T(v, R, y, 42, 800, ink, 'right'); const vw = x.measureText(v).width; T(cut(l.ex, R - L - vw - 40, 40, 600), L, y, 40, 600, ink); y += 66; });
  const cmp = rgCompare(vol); if (cmp) { const t = cmp.replace(/^.*: más o menos /, 'Como mover '); y = Math.min(1660, y + 30); const z = fit(t, R - L, 44, 750); T(cut(t, R - L, z, 750), W / 2, y, z, 750, acc, 'center'); }
  if (!noLogo) try { x.getImageData(0, 0, 1, 1); } catch (e) { return rgShareCanvas(s, bg, true); }   // logo de otro origen: sin él se puede exportar
  return c;
}
function openShareCard(s, back) {
  let bg = DB.profile.shareBg || 'dark', cv = null;
  openModal(`<h3>Compartir entreno</h3><div class="sh-prev" id="sh-p"></div>
    <div class="seg" style="margin-top:12px">${Object.keys(RG_BG).map(k => `<button data-shb="${k}">${RG_BG[k][0]}</button>`).join('')}</div>
    <p class="small muted" style="margin:0 0 12px">La imagen se crea en tu teléfono y solo sale si tú la envías. La transparente sirve para ponerla sobre tu foto.</p>
    <button class="block" id="sh-ok">${ico('share-2', 18, 'lead')}${bridge && bridge.shareFile ? 'Compartir' : 'Guardar imagen'}</button><button class="ghost block" id="sh-x" style="margin-top:6px">← Volver</button>`, m => {
    const draw = async () => {
      $$('[data-shb]', m).forEach(b => b.classList.toggle('on', b.dataset.shb === bg));
      const k = bg; try { const c = await rgShareCanvas(s, k); if (k !== bg) return; cv = c; const p = $('#sh-p', m); if (p) { p.className = 'sh-prev ' + bg; p.replaceChildren(c); } } catch (e) { console.error(e); toast('No se pudo crear la imagen'); }
    };
    $$('[data-shb]', m).forEach(b => b.onclick = () => { bg = b.dataset.shb; DB.profile.shareBg = bg; saveData(); draw(); });
    $('#sh-x', m).onclick = () => back ? back() : closeModal();
    $('#sh-ok', m).onclick = () => {
      if (!cv) return;
      try {
        const raw = atob(cv.toDataURL('image/png').split(',')[1]), by = new Uint8Array(raw.length); for (let i = 0; i < raw.length; i++) by[i] = raw.charCodeAt(i);
        const uri = saveBinary(`FIERRO-${s.date}.png`, 'image/png', by);
        if (uri && bridge && bridge.shareFile) bridge.shareFile(uri, 'image/png', 'Mi entreno de hoy en FIERRO'); else toast('Imagen guardada');
      } catch (e) { console.error(e); toast('No se pudo guardar la imagen'); }
    };
    draw();
  });
}

/* ---------- Progreso dentro de la ficha del ejercicio ---------- */
const XP = { per: 90, met: 'rm' };
function exProgHtml(name) {
  const h = exHistory(name), u = unitFor(name);
  const note = `<button class="rg-note ${exNote(name) ? '' : 'add'}" id="xp-note">${ico('pencil', 14)}<span>${esc(exNote(name) || 'Agregar nota (asiento, agarre…)')}</span></button>`;
  if (!h.length) return note + '<p class="small muted">Aún no lo registras. Con tu primera serie empieza tu historia aquí.</p>';
  const all = h.flatMap(d => d.sets), bw = all.every(l => !l.w), by = f => all.reduce((a, l) => f(l) > f(a) ? l : a), vol = d => d.sets.reduce((a, l) => a + (bw ? l.r : liftKg(l)), 0);
  const topV = h.reduce((a, d) => vol(d) > vol(a) ? d : a), S = l => l.w ? `${wFmt(l.w, u)} × ${l.r}` : `${l.r} reps`;
  const hv = by(l => l.w + l.r / 1000), rm = by(l => e1rm(l.w, l.r)), rp = by(l => l.r);
  const recs = [!bw && ['Peso máximo', S(hv), hv.date], !bw && ['Fuerza estimada', wFmt(e1rm(rm.w, rm.r), u), rm.date], ['Más repeticiones', S(rp), rp.date], ['Mejor sesión', bw ? vol(topV) + ' reps' : Math.round(fromKg(vol(topV), u)).toLocaleString('es-MX') + ' ' + u, topV.date]].filter(Boolean);
  return `${note}<div class="seg">${[[90, '3 meses'], [365, '1 año'], [0, 'Todo']].map(([k, l]) => `<button data-xpp="${k}" class="${XP.per === k ? 'on' : ''}">${l}</button>`).join('')}</div>
    ${bw ? '' : `<div class="chips" style="margin-bottom:8px">${[['rm', 'Fuerza'], ['w', 'Peso'], ['vol', 'Volumen']].map(([k, l]) => `<button class="chip-btn ${XP.met === k ? 'on' : ''}" data-xpm="${k}">${l}</button>`).join('')}</div>`}
    <canvas class="chart" id="xp-c" style="height:170px" role="img" aria-label="Gráfica de ${esc(name)}"></canvas><p class="small muted" id="xp-t" style="margin:4px 0 12px"></p>
    <div class="xp-recs">${recs.map(([a, b, d]) => `<div><small>${a}</small><b>${b}</b><small>${shortDate(d)}</small></div>`).join('')}</div>
    <div class="ds-h">Historial · ${h.length} ${h.length === 1 ? 'día' : 'días'}</div>
    <div class="xp-hist">${h.slice().reverse().slice(0, 12).map(d => `<div><b>${longDate(d.date)}</b><span>${d.sets.slice().sort((a, b) => a.t - b.t).map(l => S(l) + (l.rir != null ? ` <i>RIR ${l.rir}</i>` : '')).join('<br>')}</span></div>`).join('')}</div>
    ${h.length > 12 ? '<p class="small muted">Se muestran los últimos 12 días. El resto sale en Exportar.</p>' : ''}`;
}
function exProgBind(m, name, redraw) {
  const nt = $('#xp-note', m), s = activeSession(); if (nt) nt.onclick = () => openExNote(name, () => { if (s && currentTab === 'train') keepScroll(() => renderSession(s)); techniqueSheet(name, null, 'prog'); });
  $$('[data-xpp]', m).forEach(b => b.onclick = () => { XP.per = Number(b.dataset.xpp); const y = m.scrollTop; redraw(); m.scrollTop = y; });
  $$('[data-xpm]', m).forEach(b => b.onclick = () => { XP.met = b.dataset.xpm; const y = m.scrollTop; redraw(); m.scrollTop = y; });
  const c = $('#xp-c', m); if (!c) return;
  const u = unitFor(name), all = exHistory(name), bw = all.every(d => d.sets.every(l => !l.w)), h = all.filter(d => !XP.per || d.date >= addDays(todayStr(), -XP.per));
  const f = bw ? d => Math.max(...d.sets.map(l => l.r)) : XP.met === 'w' ? d => fromKg(Math.max(...d.sets.map(l => l.w)), u) : XP.met === 'vol' ? d => fromKg(d.sets.reduce((a, l) => a + liftKg(l), 0), u) : d => fromKg(d.best, u);
  const pts = h.map(d => ({ date: d.date, y: f(d) })), un = bw ? 'reps' : u;
  drawChart(c, { series: [{ points: pts, color: pal().b, dots: true, r: 4, width: 3 }], yDec: XP.met === 'vol' || bw ? 0 : 1, minPad: bw ? 1 : 2 });
  const a = pts[0], z = pts[pts.length - 1], q = v => fmt(v, XP.met === 'vol' || bw ? 0 : 1);
  $('#xp-t', m).textContent = !pts.length ? 'Sin registros en este periodo.' : pts.length < 2 ? 'Con otro día registrado se dibuja la línea.' : `${bw ? 'Tu mejor serie' : { rm: 'Repetición máxima estimada', w: 'Peso más alto', vol: 'Peso total del día' }[XP.met]}: de ${q(a.y)} a ${q(z.y)} ${un}.`;
}
