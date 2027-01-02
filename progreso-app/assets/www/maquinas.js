'use strict';
/* =====================================================================
 *  62.0 · Las máquinas con su foto
 *  Una foto por máquina en: el selector de ejercicios, tu entreno, "¿Qué es?" y Tu Planet Fitness (ahora en cuadrícula).
 *  Las 52 fotos son de los fabricantes (Matrix, Life Fitness, SciFit, FitBench, TRX, BOSU) y no tenemos permiso para repartirlas:
 *  solo van en la copia del dueño (carpeta personal, fuera del repositorio). Sin ellas, PFM_IMG no existe y todo usa
 *  las fotos de dominio público o un icono, sin huecos.
 *  Los ejercicios con barra, mancuerna, Smith o polea conservan su foto: ahí importa el movimiento, no el aparato.
 * ===================================================================== */
/* Ejercicio → máquina (solo cuando la máquina es de un solo ejercicio). */
const PFM_EX = {
  'Chest press (máquina)': 'chest', 'Press inclinado (máquina)': 'incl', 'Press de pecho Magnum (discos)': 'magbench', 'Pec deck (aperturas en máquina)': 'peck', 'Aperturas en máquina / polea': 'peck', 'Pájaro posterior (reverse pec deck)': 'peck',
  'Shoulder press (máquina)': 'hombro', 'Elevaciones laterales (máquina)': 'lateral', 'Jalón al pecho': 'jalon', 'Remo sentado (máquina)': 'remo', 'Curl de bíceps (máquina)': 'bic', 'Extensión de tríceps (máquina)': 'tri',
  'Prensa de piernas (máquina)': 'prensa', 'Prensa 45°': 'prensa45', 'Hack squat': 'hack', 'Extensión de cuádriceps': 'extcuad', 'Curl femoral sentado': 'curlfem', 'Curl femoral tumbado': 'curltumb', 'Abductor (máquina)': 'abductor', 'Aductor (máquina)': 'aductor',
  'Patada de glúteo (máquina)': 'gluteo', 'Glute drive Magnum (discos)': 'glutedrive', 'Elevación de talones sentado': 'seatcalf', 'Extensión de espalda (máquina)': 'lumbar', 'Crunch abdominal (máquina)': 'crunch', 'Remo en TRX': 'trx'
};
/* Equipo de Planet Fitness → sus fotos, cuando no se llama igual. */
const PFM_PF = { abd: ['abductor', 'aductor'], poleas: ['polea2', 'torre'], bancos: ['bplano', 'bajust'] };
/* Aparato de "¿Qué es?" → foto. */
const PFM_MQ = { pantsent: 'seatcalf', abd: 'abductor', poleas: 'polea2', bancos: 'bajust', pelota: 'pelotas' };

/* La zona funcional ya no carga con todo: el TRX y las pesas rusas tienen su propia tarjeta. */
{ const r = PF_MACHINES.find(m => m.id === 'rig'); if (r) r.name = 'Zona funcional PF 360 (barra para dominadas)'; }
/* `ver` = ejercicios que solo se muestran en la ficha: no deciden si el equipo entra a tus rutinas (eso lo hace `ex`).
   Lo que faltaba en el catálogo (lista del usuario, 30 dic 2026). Entra como "varía": no se da por hecho en ningún club. */
[
  { id: 'recstep', sec: 'cardio', name: 'Escaladora reclinada', conf: 'var', act: 'escalera', uso: 'Cardio sentado y de bajo impacto: brazos y piernas a la vez.' },
  { id: 'bancoabs', sec: 'libre', name: 'Banco de abdominales', conf: 'var', uso: 'Abdomen: sube sin jalar el cuello y baja lento. Entre más inclinado, más pesa.' },
  { id: 'beauty', sec: 'libre', name: 'Mancuernas ligeras (Beauty Bell)', conf: 'var', uso: 'Pesos bajos para elevaciones laterales, brazos y calentar.' },
  { id: 'fitbench', sec: 'libre', name: 'FitBench', conf: 'var', uso: 'Un banco que guarda mancuernas y accesorios: sirve para un circuito completo en un solo lugar.' },
  { id: 'kettle', sec: 'libre', name: 'Pesas rusas', conf: 'var', uso: 'Sentadilla goblet y peso muerto, igual que con mancuerna.', ver: ['Sentadilla goblet con mancuerna', 'Peso muerto rumano'] },
  { id: 'balones', sec: 'libre', name: 'Balones medicinales', conf: 'var', uso: 'Lanzamientos a la pared, giros y abdomen.' },
  { id: 'pelotas', sec: 'libre', name: 'Pelotas de ejercicio', conf: 'var', uso: 'Abdomen, equilibrio y movilidad.' },
  { id: 'estira', sec: 'libre', name: 'Plataforma de estiramiento', conf: 'var', uso: 'Estirar pierna y espalda con apoyo, al terminar.' },
  { id: 'trineo', sec: 'libre', name: 'Trineo de empuje', conf: 'var', uso: 'Empuje de pierna y resistencia. Empieza ligero y con pasos cortos.' },
  { id: 'trx', sec: 'libre', name: 'TRX (suspensión)', conf: 'var', uso: 'Remos, lagartijas y abdomen con tu peso. Entre más inclinado estés, más difícil.', ver: ['Remo en TRX'] },
  { id: 'cuerdas', sec: 'libre', name: 'Cuerdas de batalla', conf: 'var', uso: 'Cardio de brazos y hombros: ondas de 20–30 s, descansa y repite.' },
  { id: 'bandas', sec: 'libre', name: 'Bandas de fuerza', conf: 'var', uso: 'Calentar hombros y glúteos, o ayudarte en las dominadas: entre más gruesa, más ayuda.' },
  { id: 'bosu', sec: 'libre', name: 'Bosu', conf: 'var', uso: 'Equilibrio y abdomen. Úsalo sin peso o con muy poco.' }
].forEach(x => { if (!PF_MACHINES.some(m => m.id === x.id)) PF_MACHINES.push(x); });

const pfmHas = id => !!(window.PFM_IMG && window.PFM_IMG.ids.includes(id));
const pfmUrl = id => { const p = window.PFM_IMG.dir + id + '.webp'; return typeof __A === 'function' ? __A(p) : p; };
/** Foto de máquina para este ejercicio, o null. */
const pfmEx = name => { const id = PFM_EX[name]; return id && pfmHas(id) ? id : null; };
const pfmIds = x => (PFM_PF[x.id] || [x.id]).filter(pfmHas);
/** Cara de un equipo en la cuadrícula: su foto, la del ejercicio o un icono. */
function pfmFace(x) {
  const L = pfmIds(x); if (L.length) return `<span class="pfm-pic n${L.length}">${L.map(id => `<img src="${pfmUrl(id)}" alt="" loading="lazy">`).join('')}</span>`;
  const ex = (x.ex || x.ver || []).find(n => EX_PHOTO[n]); return `<span class="pfm-pic x${ex ? '' : ' i'}">${ex ? exIcon(ex, 120) : ico(x.sec === 'cardio' ? 'footprints' : 'dumbbell', 34)}</span>`;
}
const pfmYn = (x, v) => `<div class="pf-yn" role="group" aria-label="¿Hay ${esc(x.name)} en tu club?">${[['si', 'Sí', 'Sí hay'], ['no', 'No', 'No hay']].map(([k, t, a]) => `<button data-pf="${x.id}" data-v="${k}" class="${v === k ? 'on' : ''}" aria-label="${a}">${t}</button>`).join('')}</div>`;
const pfmTile = (x, v) => `<div class="pfm-t ${v || ''}"><button class="pfm-b" data-pfm-see="${x.id}">${pfmFace(x)}<b>${esc(x.name)}</b><small><span class="pf-conf ${x.conf}">${PF_CONF[x.conf]}</span></small></button>${pfmYn(x, v)}</div>`;
/** Ficha de un equipo: foto grande, para qué sirve y sus ejercicios. */
function openPfMachine(id, back) {
  const x = PF_MACHINES.find(m => m.id === id), exs = (x.ex || x.ver || []).filter(n => EX[n]), use = x.uso || (x.act ? 'Cardio.' : '');
  openModal(`<div class="pfm"><h3 style="margin:0 44px 10px 0">${esc(x.name)}</h3>${/ x i"/.test(pfmFace(x)) ? '' : pfmFace(x)}
    ${use ? `<p>${esc(use)}</p>` : ''}${x.info ? `<p class="small muted">${esc(x.info)}.</p>` : ''}
    ${exs.length ? `<div class="ds-h">Ejercicios aquí</div><div class="kit-list">${exs.map(n => `<button class="kit-item" data-pfmx="${esc(n)}">${exIcon(n, 44)}<span class="grow"><b>${esc(n)}</b><small>Ver cómo se hace</small></span>${ico('chevron-right', 16)}</button>`).join('')}</div>` : ''}
    ${pfmIds(x).length ? '<p class="small muted">La foto es del catálogo del fabricante: la de tu club puede ser de otra marca o modelo.</p>' : ''}
    <button class="ghost block" id="pfm-x">← Volver</button></div>`, m => {
    m.scrollTop = 0; $('#pfm-x', m).onclick = back; $$('[data-pfmx]', m).forEach(b => b.onclick = () => techniqueSheet(b.dataset.pfmx, () => openPfMachine(id, back)));
  });
}

const _pfmIcon0 = exIcon;
exIcon = function (name, size) { const id = !xvOwn(name) && pfmEx(name); return id ? `<img class="ex-photo pfm" src="${pfmUrl(id)}" width="${size || 44}" height="${size || 44}" loading="lazy" alt="">` : _pfmIcon0(name, size); };
if (typeof mqPic === 'function') { const _mq0 = mqPic; mqPic = function (id) { const p = PFM_MQ[id] || id; return pfmHas(p) ? `<img class="ex-photo pfm" src="${pfmUrl(p)}" width="52" height="52" alt="">` : _mq0(id); }; }
