'use strict';
/* =====================================================================
 *  48.1 · VITRINA DE GIMNASIO POR MÚSCULO
 *  La vitrina "Gimnasio" ya no es una sola lista: primero eliges el grupo
 *  muscular (pecho, espalda, hombro, bíceps, tríceps…) y ves su estante con
 *  su progreso. "Volver" regresa un nivel: medalla → músculo → lista de músculos.
 *  Se suman familias de fuerza máxima para que cada músculo tenga su escalera
 *  (jalón, laterales, curl con mancuernas, tríceps, femoral, pantorrilla…).
 *  Este archivo va justo después de medals.js: amplía MD_LIFTS antes de que
 *  se arme el catálogo.
 * ===================================================================== */
Object.assign(MD_LIFTS, {
  lat: { n: 'Jalón al pecho', ex: ['Jalón al pecho'], kg: [20, 25, 30, 35, 40, 45, 50, 55, 60, 65, 70, 75, 80, 90, 100, 110, 120], mg: 'espalda' },
  dsp: { n: 'Press de hombro con mancuernas', ex: ['Press militar con mancuernas'], kg: [6, 8, 10, 12, 14, 16, 18, 20, 22, 24, 26, 28, 30, 32, 36, 40, 45, 50], per: 'por mano', mg: 'hombro' },
  latr: { n: 'Elevaciones laterales', ex: ['Elevaciones laterales', 'Elevaciones laterales sentado'], kg: [4, 5, 6, 7, 8, 9, 10, 11, 12, 14, 16, 18, 20, 22, 25], per: 'por mano', mg: 'hombro' },
  dcurl: { n: 'Curl con mancuernas', ex: ['Curl martillo', 'Curl inclinado con mancuernas'], kg: [6, 8, 10, 12, 14, 16, 18, 20, 22, 24, 26, 28, 30, 32, 36, 40], per: 'por mano', mg: 'biceps' },
  tri: { n: 'Extensión de tríceps', ex: ['Extensión de tríceps en polea', 'Extensión de tríceps (máquina)'], kg: [10, 15, 20, 25, 30, 35, 40, 45, 50, 55, 60, 70, 80, 90, 100], mg: 'triceps' },
  cgb: { n: 'Press agarre cerrado', ex: ['Press banca agarre cerrado'], kg: [30, 40, 50, 60, 70, 80, 90, 100, 110, 120, 130, 140, 150, 160, 180], mg: 'triceps' },
  lext: { n: 'Extensión de cuádriceps', ex: ['Extensión de cuádriceps'], kg: [20, 30, 40, 50, 60, 70, 80, 90, 100, 110, 120, 130, 140, 160], mg: 'pierna' },
  lcurl: { n: 'Curl femoral', ex: ['Curl femoral tumbado', 'Curl femoral sentado'], kg: [15, 20, 25, 30, 35, 40, 50, 60, 70, 80, 90, 100, 110, 120], mg: 'femoral' },
  calf: { n: 'Elevación de talones', ex: ['Elevación de talones de pie', 'Elevación de talones sentado', 'Elevación de talones en prensa'], kg: [20, 40, 60, 80, 100, 120, 140, 160, 180, 200, 230, 260, 300], mg: 'pantorrilla' }
});
Object.entries({ sq: 'pierna', dl: 'espalda', bp: 'pecho', ohp: 'hombro', ht: 'gluteo', row: 'espalda', leg: 'pierna', rdl: 'femoral', inc: 'pecho', lun: 'pierna', dbp: 'pecho', curl: 'biceps' })
    .forEach(([k, g]) => { if (MD_LIFTS[k] && !MD_LIFTS[k].mg) MD_LIFTS[k].mg = g; });
MD_CAT = null;   // por si algo ya armó el catálogo

/* 48.2 · Brazo medido (cm, flexionado): se ve en los estantes de Bíceps y Tríceps */
MD_CATS.brazo = { n: 'Brazo medido', ico: 'ruler', shape: 'circle', rib: '#c6f432' };
const VT_ARM = [32, 34, 35, 36, 37, 38, 39, 40, 41, 42, 43, 44, 45, 46, 48, 50];
(SHELVES.find(x => x.k === 'gym') || { cats: [] }).cats.push('brazo');
const vtCat0 = mdCatalog;
mdCatalog = function () {
  if (MD_CAT) return MD_CAT;
  const out = vtCat0();
  VT_ARM.forEach((cm, i) => out.push({ id: `arm-${cm}`, n: `Brazo de ${cm} cm`, d: `Mide ${cm} cm de brazo flexionado (en frío, antes de entrenar) en Medidas.`, lab: String(cm), sub: 'CM BRAZO', stat: 'armMax', goal: cm, cat: 'brazo', fam: 'arm', tier: Math.min(5, Math.floor(i / VT_ARM.length * 6)), ord: i, ico: 'ruler', dir: 'up', score: cm }));
  return out;
};
const vtCtx0 = mdCtx;
mdCtx = function () { const c = vtCtx0(); c.armMax = (DB.measures || []).reduce((a, m) => Math.max(a, Number(m.arm) || 0), 0); return c; };

const VT_GROUPS = [
  { k: 'pecho', n: 'Pecho' }, { k: 'espalda', n: 'Espalda' }, { k: 'hombro', n: 'Hombro' },
  { k: 'biceps', n: 'Bíceps' }, { k: 'triceps', n: 'Tríceps' }, { k: 'pierna', n: 'Cuádriceps' },
  { k: 'femoral', n: 'Femoral' }, { k: 'gluteo', n: 'Glúteo' }, { k: 'pantorrilla', n: 'Pantorrilla' },
  { k: 'gen', n: 'Cuerpo completo', d: 'Reps con peso, récords y volumen' }
];
const VT_BW = { pull: 'espalda', push: 'pecho', dip: 'triceps' };

/** Grupo muscular de una medalla de la vitrina Gimnasio. */
function vtGroupOf(m) {
  if (m.cat === 'brazo') return ['biceps', 'triceps'];
  if (m.cat === 'peso_c') return VT_BW[m.arg] || 'gen';
  if (['fuerza', 'rel', 'prog'].includes(m.cat) && MD_LIFTS[m.arg]) return MD_LIFTS[m.arg].mg || 'gen';
  return 'gen';
}
function vtGymCats() { const S = SHELVES.find(x => x.k === 'gym'); return S ? S.cats : ['fuerza', 'reps', 'rel', 'prog', 'peso_c', 'pr', 'vol']; }
function vtData() {
  const cats = vtGymCats(), st = mdState(), c = mdCtx();
  const all = mdCatalog().filter(m => cats.includes(m.cat));
  const by = {}; VT_GROUPS.forEach(g => { by[g.k] = []; });
  all.forEach(m => { [].concat(vtGroupOf(m)).forEach(g => (by[g] || by.gen).push(m)); });
  return { all, by, st, c };
}
/** Título corto de una familia dentro del estante del músculo. */
function vtFamName(f, m) {
  if (m.cat === 'brazo') return 'Brazo flexionado · cm';
  if (m.cat === 'peso_c') return MD_BW[m.arg] ? MD_BW[m.arg].n + ' · reps seguidas' : '';
  const L = MD_LIFTS[m.arg]; if (!L) return '';
  if (m.cat === 'fuerza') return L.n + (L.per ? ' · ' + L.per : '');
  if (m.cat === 'rel') return L.n + ' · veces tu peso';
  if (f.startsWith('times-')) return L.n + ' · sesiones';
  if (f.startsWith('gain-')) return L.n + ' · % de mejora';
  return L.n;
}

let vtRet = null, vtCur = null, vtLimit = false;
const vtMedal = (m, st, c, size) => `<button class="sh-m ${st.got[m.id] ? 'on' : 'off'}" data-md="${m.id}" aria-label="${esc(m.n)}">${mdSvg(m, !!st.got[m.id], size)}${st.got[m.id] ? '' : `<i style="--p:${Math.round(mdProgress(m, c) * 100)}%"></i>`}</button>`;

/** Nivel 1: lista de grupos musculares. */
function openGymGroups() {
  vtRet = null; vtCur = null;
  const { all, by, st, c } = vtData(), gotAll = all.filter(m => st.got[m.id]).length;
  const tile = g => {
    const L = by[g.k] || []; if (!L.length) return '';
    const mine = L.filter(m => st.got[m.id]).sort((a, b) => b.tier - a.tier || b.score - a.score);
    const near = L.filter(m => !st.got[m.id]).map(m => ({ m, p: mdProgress(m, c) })).sort((a, b) => b.p - a.p)[0];
    const face = mine[0] || (near && near.m) || L[0], pct = Math.round(mine.length / L.length * 100);
    return `<button class="vt-g" data-vtg="${g.k}">${mdSvg(face, !!st.got[face.id], 50)}
      <span class="vt-gt"><b>${esc(g.n)}</b><small>${mine.length}/${L.length} medallas · ${pct} %</small>
      <span class="td-bar"><i style="--w:${pct}%"></i></span>
      ${near && near.p > 0 ? `<em>Muy cerca: ${esc(near.m.n)} · ${Math.round(near.p * 100)} %</em>` : g.d ? `<em>${esc(g.d)}</em>` : ''}</span>${ico('chevron-right', 18)}</button>`;
  };
  openModal(`<div class="hx-eyebrow">VITRINA</div><h3 style="margin:2px 0 4px">Gimnasio</h3>
    <p class="small muted" style="margin:0 0 10px">${gotAll} de ${all.length} medallas · elige un músculo para ver su estante.</p>
    <span class="td-bar vt-tot"><i style="--w:${all.length ? gotAll / all.length * 100 : 0}%"></i></span>
    <div class="vt-groups">${VT_GROUPS.map(tile).join('')}</div>
    <button class="ghost block" id="vt-x">← Volver</button>`, md => {
    $$('[data-vtg]', md).forEach(b => b.onclick = () => openGymGroup(b.dataset.vtg));
    $('#vt-x', md).onclick = () => closeModal();
  });
}

/** Nivel 2: el estante de un músculo, por tipo de medalla y por ejercicio. */
function openGymGroup(gk, scroll) {
  const G = VT_GROUPS.find(g => g.k === gk); if (!G) return openGymGroups();
  if (vtCur !== gk) vtLimit = false;
  vtCur = gk; vtRet = null;
  const { by, st, c } = vtData(), L = by[gk] || [], got = L.filter(m => st.got[m.id]).length;
  const near = L.filter(m => !st.got[m.id]).map(m => ({ m, p: mdProgress(m, c) })).filter(x => x.p > 0).sort((a, b) => b.p - a.p).slice(0, 5);
  let more = false;
  const sections = vtGymCats().map(ct => {
    const l = L.filter(m => m.cat === ct); if (!l.length) return '';
    const head = `<div class="ds-h">${esc(MD_CATS[ct].n)} <span class="ds-h-r">${l.filter(m => st.got[m.id]).length}/${l.length}</span></div>`;
    if (ct === 'rpx') return head + rmShelf(l, st);   // 67.0: un renglón por ejercicio
    if (gk === 'gen') {   // reps con peso, récords, volumen: ganadas primero
      const s = l.slice().sort((a, b) => (!!st.got[b.id] - !!st.got[a.id]) || (a.fam < b.fam ? -1 : a.fam > b.fam ? 1 : a.ord - b.ord));
      const per = vtLimit ? s.length : Math.max(15, s.filter(m => st.got[m.id]).length + 5);
      if (s.length > per) more = true;
      return head + `<div class="sh-grid">${s.slice(0, per).map(m => vtMedal(m, st, c, 52)).join('')}</div>`;
    }
    const fams = []; l.forEach(m => { let f = fams.find(x => x.f === m.fam); if (!f) fams.push(f = { f: m.fam, l: [] }); f.l.push(m); });
    fams.sort((a, b) => b.l.filter(m => st.got[m.id]).length - a.l.filter(m => st.got[m.id]).length);
    return head + fams.map(f => { const g2 = f.l.filter(m => st.got[m.id]).length;
      return `<div class="vt-fam"><span>${esc(vtFamName(f.f, f.l[0]))}</span><small>${g2}/${f.l.length}</small></div>
        <div class="sh-grid">${f.l.sort((a, b) => a.ord - b.ord).map(m => vtMedal(m, st, c, 52)).join('')}</div>`; }).join('');
  }).join('');
  openModal(`<div class="hx-eyebrow">VITRINA · GIMNASIO</div><h3 style="margin:2px 0 4px">${esc(G.n)}</h3>
    <p class="small muted" style="margin:0 0 8px">${got} de ${L.length} medallas · ${L.length ? Math.round(got / L.length * 100) : 0} %</p>
    <span class="td-bar vt-tot"><i style="--w:${L.length ? got / L.length * 100 : 0}%"></i></span>
    ${near.length ? `<div class="ds-h">Muy cerca</div><div class="sh-grid">${near.map(x => vtMedal(x.m, st, c, 52)).join('')}</div>` : ''}
    ${sections || '<p class="small muted">Aún no hay medallas para este músculo.</p>'}
    ${more ? '<button class="secondary block" id="vt-more">Mostrar todas</button>' : ''}
    <button class="ghost block" id="vt-back">← Grupos musculares</button>`, md => {
    $$('[data-md]', md).forEach(b => b.onclick = () => {
      const y = $('#modal').scrollTop;
      openMedal(b.dataset.md);
      vtRet = () => openGymGroup(gk, y); vtBindBack();
    });
    $$('[data-rmx]', md).forEach(b => b.onclick = () => { const y = $('#modal').scrollTop; openExMedals(b.dataset.rmx, () => openGymGroup(gk, y)); });
    const mo = $('#vt-more', md); if (mo) mo.onclick = () => { vtLimit = true; openGymGroup(gk, $('#modal').scrollTop); };
    $('#vt-back', md).onclick = () => openGymGroups();
  });
  const box = $('#modal'); box.scrollTop = scroll || 0;
}
function vtBindBack() { if (!vtRet) return; const x = $('#md-x'); if (x) { x.textContent = '← Volver a ' + (VT_GROUPS.find(g => g.k === vtCur) || { n: 'la vitrina' }).n.toLowerCase(); x.onclick = vtRet; } }

/** Atajo en el estante "Gimnasio" de la pestaña Logros: chips por músculo. */
function vtChips() {
  const sec = document.querySelector('#lg-body .sh[data-shelf="gym"]'); if (!sec || sec.querySelector('.vt-chips')) return;
  const { by, st } = vtData();
  const chips = VT_GROUPS.filter(g => (by[g.k] || []).length).map(g => { const L = by[g.k]; return `<button class="chip-btn" data-vtc="${g.k}">${esc(g.n)} <small>${L.filter(m => st.got[m.id]).length}/${L.length}</small></button>`; }).join('');
  const all = sec.querySelector('.sh-all');
  const div = document.createElement('div'); div.className = 'chips vt-chips'; div.innerHTML = chips;
  sec.insertBefore(div, all || null);
  $$('[data-vtc]', div).forEach(b => b.onclick = () => openGymGroup(b.dataset.vtc));
  if (all) all.textContent = 'Ver por músculo ›';
}

window.addEventListener('load', () => {
  // Las medallas nuevas que ya cumplías con tu historial se guardan sin lluvia de avisos.
  try { const st = mdState(); if (!st.vt482) { st.vt481 = st.vt482 = 1; st.first = true; } } catch (e) { console.error(e); }
  const os = openShelf; openShelf = function (k, keep) { return k === 'gym' ? openGymGroups() : os(k, keep); };
  const om = openMedal; openMedal = function (id) { om(id); vtBindBack(); };
  const cm = closeModal; closeModal = function (force) { const r = cm(force); if (!$('#modal-bg').classList.contains('open')) { vtRet = null; vtCur = null; } return r; };
  const rl = renderLogrosTab; renderLogrosTab = function () { const r = rl.apply(this, arguments); try { vtChips(); } catch (e) { console.error(e); } return r; };
});
