'use strict';
/* =====================================================================
 *  82.4 · DIAGRAMA DE FLUJO de cada tipo de serie
 *  Con pasos en lista los testers no entendían. Pidieron un diagrama, sin fotos: cajas de lo que haces, flechas con lo que
 *  descansas, y una pregunta que dice si repites o terminas.
 *  Escenas: R haz · D descansa · C cambia algo sin descansar · T aviso o repetición.
 * ===================================================================== */
const ejMin = s => s < 60 ? `${s} segundos` : s % 60 ? `${Math.floor(s / 60)} ${s < 120 ? 'minuto' : 'minutos'} y ${s % 60 === 30 ? 'medio' : `${s % 60} segundos`}` : `${s / 60} ${s === 60 ? 'minuto' : 'minutos'}`;
const jR = (n, c, o) => Object.assign({ t: 'R', n, c }, o), jD = (s, c, o) => Object.assign({ t: 'D', s, c: c || `Suelta el peso y descansa ${ejMin(s)}` }, o), jC = (c, o) => Object.assign({ t: 'C', c }, o), jT = c => ({ t: 'T', c });
const H = { h: 1 };   // al final le cuesta y para
/* Las que FIERRO no guía: f es parte del peso de ejemplo, x el ejercicio */
const EJ_X = (() => {
  const pi = 'Press inclinado con mancuernas', pb = 'Press banca con mancuernas', ap = 'Aperturas con mancuernas', cu = 'Curl en polea', tr = 'Extensión de tríceps en polea', la = 'Elevaciones laterales', ja = 'Jalón al pecho', sq = 'Sentadilla con barra', pr = 'Prensa 45°', rb = 'Remo con barra', mi = 'Press militar con barra', cz = 'Cruces en polea', ta = 'Elevación de talones de pie', x = (e, o) => Object.assign({ x: e }, o);
  const par = (a, na, b, nb) => [jR(10, `Primero ${na}: haz 10`, x(a)), jC(`Sin descansar, cámbiate a ${nb}`, x(b)), jR(10, `Haz 10 de ${nb}`, x(b)), jD(90, 'Ahora sí, descansa 1 minuto y medio', x(b)), jT('Repite las dos hasta completar 3 vueltas')];
  return {
    mec: [jR(10, 'Press inclinado: haz las que puedas', x(pi, H)), jC('Sin descansar, baja el banco a plano. Mismo peso', x(pb)), jR(6, 'En plano es más fácil: salen otras', x(pb, H)), jT('Terminaste')],
    rack: [jR(10, 'Haz las que puedas', x('Curl martillo', H)), jC('Deja esas y toma unas más ligeras', x('Curl martillo', { f: 0.8 })), jR(7, 'Sigue, sin descansar', x('Curl martillo', { f: 0.8, h: 1 })), jC('Otra vez más ligeras', x('Curl martillo', { f: 0.6 })), jR(6, 'Las últimas', x('Curl martillo', { f: 0.6, h: 1 })), jT('Terminaste')],
    d110: [jR(1, 'Haz 1, muy pesada', { f: 1.4 }), jC('Baja un poco el peso', { f: 1.3 }), jR(2, 'Haz 2', { f: 1.3 }), jC('Baja otro poco', { f: 1.2 }), jR(3, 'Haz 3', { f: 1.2 }), jT('Sigue igual: menos peso y una repetición más cada vez'), jR(10, 'Hasta llegar a 10', { f: 0.7, h: 1 })],
    widow: [jR(10, 'Haz 10. Ya cuesta', x(pr, H)), jD(6, 'Sin soltar el peso, respira 3 veces', x(pr)), jR(2, 'Haz 2 más', x(pr)), jD(6, 'Respira 3 veces', x(pr)), jR(2, 'Haz 2 más', x(pr)), jT('Sigue así hasta juntar 20')],
    sst: [jR(10, 'Haz las que puedas', H), jD(20), jR(6, 'Mismo peso, las que salgan', H), jD(20), jR(4, 'Otra vez', H), jC('Baja el peso', { f: 0.8 }), jR(6, 'Las que salgan', { f: 0.8, h: 1 }), jD(15, 'Al final aguanta quieto', { f: 0.8 }), jT('Terminaste')],
    dc: [jR(10, 'Haz unas 10, hasta que ya no salgan', H), jD(30, 'Respira hondo de 10 a 15 veces'), jR(5, 'Mismo peso, las que salgan', H), jD(30, 'Respira igual'), jR(3, 'Las últimas', H), jT('Terminaste')],
    t30: [jR(8, 'Haz las que salgan', H), jD(30), jR(6, 'Ya van 14', H), jD(30), jR(5, 'Ya van 19', H), jD(30), jR(4, 'Ya van 23', H), jT('Sigue así hasta juntar 30')],
    sup: par(cu, 'bíceps', tr, 'tríceps'), comp: par(pb, 'press', ap, 'aperturas'), pre: par(ap, 'aperturas', pb, 'press'), post: par(pb, 'press', ap, 'aperturas'),
    tri: [jR(10, 'Primero bíceps', x(cu)), jC('Sin descansar, tríceps', x(tr)), jR(10, 'Haz 10', x(tr)), jC('Sin descansar, hombro', x(la)), jR(10, 'Haz 10', x(la)), jD(120, 'Ahora sí, descansa 2 minutos', x(la)), jT('Repite las tres')],
    gig: [jR(10, 'Press', x(pb)), jC('Sin descansar', x(ap)), jR(10, 'Aperturas', x(ap)), jC('Sin descansar', x(pi)), jR(10, 'Press inclinado', x(pi)), jC('Sin descansar', x(cz)), jR(10, 'Cruces', x(cz)), jD(180, 'Ahora sí, descansa 3 minutos', x(cz)), jT('Repite 2 o 3 vueltas')],
    circ: [jR(10, 'Pierna', x(sq)), jC('Camina al siguiente', x(pb)), jR(10, 'Pecho', x(pb)), jC('Camina al siguiente', x(ja)), jR(10, 'Espalda', x(ja)), jC('Camina al siguiente', x(la)), jR(10, 'Hombro', x(la)), jD(120, 'Descansa 2 minutos', x(la)), jT('Repite todo')],
    cpl: [jR(4, 'Haz 4 pesadas', x(sq)), jD(120, 'Descansa 2 minutos', x(sq)), jT('Ahora haz 5 saltos, lo más alto que puedas')],
    cbar: [jR(6, 'Remo: haz 6', x(rb)), jC('Sin soltar la barra, súbela a los hombros', x(mi)), jR(6, 'Press: haz 6', x(mi)), jC('Sin soltar la barra, a la espalda', x(sq)), jR(6, 'Sentadilla: haz 6', x(sq)), jT('Así con seis ejercicios, sin soltar la barra')],
    neg: [jC('Tu ayudante te sube el peso', { f: 1.2 }), jR(4, 'Tú bajas solo, contando hasta 4', { f: 1.2, m: 'neg' }), jT('Terminaste. Nunca lo hagas sin ayudante')],
    forz: [jR(8, 'Haz las que puedas solo', H), jC('Ya no puede. Su compañero empuja un poquito'), jR(2, 'Con ayuda: 2 más', { m: 'lenta' }), jT('Terminaste')],
    tramp: [jR(10, 'Haz tu serie bien hecha', H), jR(3, 'Ahora 3 más con un poquito de impulso'), jT('Terminaste')],
    iso: [jD(25, 'Lleva el peso a la mitad y aguanta quieto', { m: 'quieto' }), jD(60), jD(25, 'Otra vez: aguanta y respira', { m: 'quieto' }), jT('Hazlo 3 veces')],
    estir: [jR(12, 'Haz tu serie', x(ta)), jD(20, 'Estira la pantorrilla 20 segundos', x(ta)), jR(12, 'Haz la siguiente serie', x(ta)), jT('Repite igual')],
    bfr: [jT('Un profesional te pone la banda'), jR(30, 'Muy poco peso: haz 30', { f: 0.3 }), jD(30, 'Descansa 30 segundos'), jR(15, 'Haz 15', { f: 0.3 }), jD(30, 'Descansa 30 segundos'), jR(15, 'Haz 15', { f: 0.3 }), jD(30, 'Descansa 30 segundos'), jR(15, 'Las últimas 15', { f: 0.3 }), jT('Quita la banda')],
    cien: [jR(60, 'Muy poco peso: haz 60 seguidas', { f: 0.35 }), jD(15, 'Pausa corta'), jR(20, 'Ya van 80', { f: 0.35 }), jD(15, 'Pausa corta'), jR(20, 'Ya van 100', { f: 0.35 }), jT('Terminaste')],
    emom: [jT('Empieza el minuto 1'), jR(5, 'Haz 5'), jD(40, 'Descansa lo que sobra del minuto'), jT('Empieza el minuto 2'), jR(5, 'Haz 5 otra vez'), jD(40, 'Descansa lo que sobra'), jT('Así durante 10 minutos')],
    edt: [jR(6, 'Haz 6 de bíceps', x(cu)), jC('Cámbiate', x(tr)), jR(6, 'Haz 6 de tríceps', x(tr)), jC('Regresa', x(cu)), jR(6, 'Haz 6 de bíceps', x(cu)), jT('Sigue así hasta que suenen los 15 minutos')]
  };
})();
const flReps = n => `Haz ${n} ${String(n) === '1' ? 'repetición' : 'repeticiones'}`;
const FL_M = { pausa: 'En cada una quédate quieto abajo y cuenta 1, 2.', lenta: 'En cada una baja contando 1, 2, 3.', media: 'Cada una es: completa, baja a la mitad y sube otra vez.' }, FL_21 = [['Haz 7 de abajo a la mitad', 'Solo la primera mitad del movimiento.'], ['Haz 7 de la mitad hacia arriba', 'Solo la segunda mitad.'], ['Haz 7 completas', 'De abajo hasta arriba.']];
/* ---------- Piezas ---------- */
const fxDo = (t, s) => `<div class="fx-do"><b>${esc(t)}</b>${s ? `<small>${esc(s)}</small>` : ''}</div>`;
const fxGo = (k, t) => `<div class="fx-go ${k}"><i></i>${t ? `<span>${esc(t)}</span><i></i>` : ''}<em></em></div>`;
const fxAsk = (q, no) => `${fxGo('', '')}<div class="fx-ask"><b>${esc(q)}</b><div><p><u>No</u>${esc(no)}</p><p class="si"><u>Sí</u>Sigue hacia abajo</p></div></div>`;
const fxLoop = (h, q, no) => `<div class="fx-loop">${h}${fxAsk(q, no)}</div>`;
const fxEnd = t => `<div class="fx-end">${ico('check', 20)}<b>${esc(t)}</b></div>`;
/** Una serie por dentro. Junta los tramos iguales en una sola caja que se repite. */
function fxRow(v, u) {
  const W = w => Number(w) > 0 ? `${w} ${u}` : '', G = v.seg, last = v.ty === 'fallo' || v.ty === 'amrap', stop = last ? 'Sigue hasta que ya no te salga otra bien hecha.' : v.rir <= 1 ? SE_STOP : '', w = W(v.w);
  if (!G) return fxDo(last ? 'Haz todas las que puedas' : flReps(v.r), [w && `Con ${w}.`, FL_M[v.k], stop].filter(Boolean).join(' ')) + (v.ty === 'parc' ? fxGo('now', 'Sin descansar') + fxDo('Haz 5 más, a medias', 'Solo la parte donde el músculo está estirado.') : '');
  if (v.ty === 'x21') return G.map((g, i) => (i ? fxGo('now', 'Sin descansar') : '') + fxDo(FL_21[i][0], FL_21[i][1])).join('');
  let h = '', i = 0; while (i < G.length) { const g = G[i], p = G[i - 1]; let n = 1; while ((!i || g[2]) && G[i + n] && G[i + n][0] === g[0] && G[i + n][1] === g[1] && G[i + n][2] === (i ? g[2] : G[i + n][2])) n++; if (!i) n = v.ty === 'clu' ? G.length : 1;
    if (i) h += g[2] ? fxGo('rest', `Suelta el peso y respira ${g[2]} segundos`) : fxGo('now', `Sin descansar, ${W(g[0]) ? `baja a ${W(g[0])}` : 'quita un poco de peso'}`);
    const free = i && ['dset', 'rp'].includes(v.ty), box = fxDo(free ? 'Haz las que te salgan bien' : flReps(g[1]), [free && `Calcula unas ${g[1]}.`, !i && w && `Con ${w}.`, !i && ['dset', 'rp', 'myo'].includes(v.ty) && SE_STOP, i && g[2] && 'Con el mismo peso.'].filter(Boolean).join(' '));
    h += n > 1 ? fxLoop(box, `¿Ya hiciste esto ${n} veces?`, `Respira ${g[2] || (G[i + 1] || [])[2]} segundos y haz otras ${g[1]}`) : box; i += n; } return h;
}
/** El diagrama completo. V: tus series de hoy con ese tipo. */
function fxHtml(k, V, one) {
  if (!SE_ROWS[k] && !SE_LAST.includes(k) && k !== 'rectas') {   // las que no guía
    const S = EJ_X[k]; return `<div class="fx">${S.map((q, n) => { const p = S[n - 1], g = n && p.t !== 'C' && p.t !== 'D' && q.t !== 'C' && q.t !== 'D' ? fxGo('', '') : '';
      if (q.t === 'D') return q.m ? g + (p && p.t === 'D' ? '' : n ? fxGo('', '') : '') + fxDo(q.c, `Cuenta ${q.s} segundos sin dejar de respirar.`) : fxGo('rest', q.c); if (q.t === 'C') return n ? fxGo('now', q.c) : fxDo(q.c); if (q.t === 'R') return g + fxDo(/\d|Haz|haz/.test(q.c) ? q.c : flReps(q.n), [/\d|Haz|haz/.test(q.c) ? '' : q.c + '.', q.h ? SE_STOP : ''].filter(Boolean).join(' '));
      return g + (/^Terminaste/.test(q.c) ? fxEnd(q.c) : n === S.length - 1 ? `<div class="fx-rep">${ico('refresh-cw', 18)}<b>${esc(q.c)}</b></div>${fxGo('', '')}${fxEnd('Terminaste')}` : fxDo(q.c)); }).join('')}${S[S.length - 1].t === 'T' ? '' : fxGo('', '') + fxEnd('Terminaste')}</div>`;
  }
  const u = V.u, B = [], rg = repRange(one || ''); V.n.forEach(v => { if (!(Number(v.r) > 0)) v.r = rg[0] === rg[1] ? rg[0] : `de ${rg[0]} a ${rg[1]}`; }); const key = v => [v.w, v.r, v.ty, JSON.stringify(v.seg || 0)].join(); V.n.forEach(v => { const l = B[B.length - 1]; if (l && l.key === key(v)) l.n++; else B.push({ key: key(v), v: Object.assign({ k }, v), n: 1 }); }); let h = '';
  B.forEach((b, i) => { const v = b.v, p = B[i - 1], R = ejMin(v.rest || 90); if (i) { const d = Number(v.w) - Number(p.v.w), up = v.w === '' ? v.r < p.v.r ? ' y sube el peso' : v.r > p.v.r ? ' y baja el peso' : '' : d > 0 ? ` y sube a ${v.w} ${u}` : d < 0 ? ` y baja a ${v.w} ${u}` : ''; h += fxGo('rest', `Descansa ${ejMin(p.v.rest || 90)}${up}`); }
    const r = fxRow(v, u); h += b.n > 1 ? fxLoop(r, `¿Ya llevas ${b.n} ${v.seg ? 'vueltas' : 'series'}?`, `Descansa ${R} y ${v.seg ? 'vuelve a empezar' : 'hazlo otra vez'}`) : r; });
  return `<div class="fx">${h}${fxGo('', '')}${fxEnd(V.n.length === 1 && V.n[0].seg ? 'Terminaste. Todo eso fue 1 serie' : 'Terminaste')}</div>`;
}
