'use strict';
/* ------------------------------------------------------------------ *
 *  FIERRO 57.1 · Grasa corporal automática.
 *  Con peso, estatura, edad y sexo hay un primer cálculo desde el día uno (Deurenberg y col., 1991);
 *  en cuanto hay cintura se usa RFM (Woolcott y Bergman, 2018), que es mejor referencia.
 *  El brazo no dice cuánta grasa tienes: sirve para saber si lo que cambió fue grasa o músculo.
 *  Solo adultos. Es un estimado y siempre se enseña con su margen.
 * ------------------------------------------------------------------ */
const GC_ERR = 5;
const gcBmi = (kg, cm) => kg / Math.pow(cm / 100, 2);
const gcByWeight = (kg, cm, age, f) => 1.2 * gcBmi(kg, cm) + 0.23 * age - (f ? 0 : 10.8) - 5.4;
/** Función pura → { bf, src:'cintura'|'peso', lo, hi, fat, lean } o null si no se puede o no conviene estimar. */
function gcEst({ kg, cm, age, f, waist }) {
  if (!(kg > 30 && kg < 300 && cm >= 130 && cm <= 230 && age >= 18 && age < 100)) return null;
  const w = waist >= 40 && waist <= 220, b = gcBmi(kg, cm);
  if (!w && (b < 18.5 || b > 45)) return null;   // en los extremos el peso solo no alcanza para estimar
  const bf = w ? rfm(cm, waist, f) : gcByWeight(kg, cm, age, f); if (!(bf >= 4 && bf <= 60)) return null;
  const r = Math.round(bf), fat = Math.round(kg * bf / 100); return { bf, r, src: w ? 'cintura' : 'peso', lo: Math.max(3, r - GC_ERR), hi: r + GC_ERR, fat, lean: Math.round(kg) - fat };
}
const gcBase = () => { const p = DB.profile; return { kg: currentWeight(), cm: Number(p.height), age: Number(p.age), f: fem() }; };
const gcLast = () => { const w = pzWaistsAll(); return w[w.length - 1] || null; };
function gcNow() { const l = gcLast(), e = gcEst(Object.assign(gcBase(), { waist: l && l.waist })); return e && Object.assign(e, l ? { date: l.date, old: daysBetween(l.date, todayStr()), cm: l.waist } : {}); }
/** Qué cambió desde la medida anterior: cintura + brazo + peso (función pura sobre las diferencias). */
function gcRead(dw, da, dk) {
  const c = v => pzN(Math.abs(Math.round(v * 10) / 10)) + ' cm', arm = da != null;
  if (dw <= -1) return arm && da <= -0.5 ? `Tu cintura bajó ${c(dw)}, y tu brazo ${c(da)}. Cuida la proteína y mantén tus pesos para no perder músculo.`
    : `Tu cintura bajó ${c(dw)}${arm ? da >= 0.5 ? ` y tu brazo creció ${c(da)}` : ' y tu brazo se mantuvo' : ''}. ${arm ? 'Todo apunta a menos grasa y músculo cuidado.' : 'Buena señal: vas bajando grasa. Mide también tu brazo para ver si cuidas el músculo.'}`;
  if (dw >= 1) return arm && da >= 0.5 ? `Tu brazo creció ${c(da)} y tu cintura ${c(dw)}. Estás creciendo, con algo de grasa: es normal en Hipertrofia.`
    : `Tu cintura subió ${c(dw)}. Puede ser hinchazón o que mediste distinto: confírmalo con la próxima medida.`;
  if (arm && da >= 0.5) return `Tu brazo creció ${c(da)} con la misma cintura. Lo más probable es que sea músculo.`;
  return `Tu cintura sigue igual${dk != null && Math.abs(dk) >= 1 ? ` y tu peso ${dk > 0 ? 'subió' : 'bajó'} ${pzN(Math.abs(Math.round(dk * 10) / 10))} kg` : ''}. Menos de 1 cm puede ser solo la cinta.`;
}
function gcChange() {
  const w = pzWaists(), a = w[w.length - 1]; if (!a) return null; const p = w.filter(m => daysBetween(m.date, a.date) >= 10).pop(); if (!p) return null;
  const wa = weekAvg(a.date), wp = weekAvg(p.date);
  return { from: p.date, txt: gcRead(a.waist - p.waist, a.arm && p.arm ? a.arm - p.arm : null, wa && wp ? wa.avg - wp.avg : null) };
}
/** Meta que conviene: la misma regla que usa la Temporada (22 % hombres, 32 % mujeres). */
const gcGoal = e => e.bf >= (fem() ? 32 : 22) && pzCanLose() ? 'definicion' : 'volumen';
function gcCard() {
  const b = gcBase(), e = gcNow();
  const base = `<button class="linkish gc-base" data-gcbase>${b.f ? 'Mujer' : 'Hombre'} · ${b.cm > 0 ? pzN(b.cm) + ' cm' : 'falta tu estatura'} · ${b.age > 0 ? b.age + ' años' : 'falta tu edad'} · ${nnKg(b.kg)} kg <u>Corregir</u></button>`;
  if (!e) return `<div class="card gc"><h2>Tu grasa corporal</h2><p>${b.age < 18 ? 'Este cálculo es para adultos. A tu edad el cuerpo todavía está cambiando y el número no sería correcto.' : gcLast() ? 'Con estos datos no sale un número confiable. Revisa que tu estatura y tu cintura estén bien.' : 'Mide tu cintura y te digo tu número.'}</p>${base}</div>`;
  const w = e.src === 'cintura', ch = w && gcChange(), g = gcGoal(e), on = nOn() && nState().mode;
  return `<div class="card gc"><h2>Tu grasa corporal <small>· estimada</small></h2>
    <div class="gc-top"><b>≈ ${e.r} %</b><span>Lo más probable: entre ${e.lo} y ${e.hi} %<small>${w ? `Con tu cintura de ${pzN(e.cm)} cm${e.old > 45 ? `, de hace ${e.old} días` : ''}` : 'Primer cálculo, solo con tu peso'}</small></span></div>
    <div class="gc-bar" role="img" aria-label="${e.fat} kg de grasa y ${e.lean} kg de músculo, huesos y agua"><i style="width:${e.r}%"></i></div>
    <div class="gc-kg"><span><b>≈ ${e.fat} kg</b><small>de grasa</small></span><span><b>≈ ${e.lean} kg</b><small>de músculo, huesos y agua</small></span></div>
    ${ch ? `<p class="gc-say"><b>Desde el ${esc(shortDate(ch.from))}:</b> ${esc(ch.txt)}</p>` : ''}
    ${w ? `<p class="gc-say">${on === g ? `<b>Tu meta, ${NN_GOAL[g].n}, te queda bien.</b>` : `<b>Te conviene ${NN_GOAL[g].n}.</b> ${g === 'definicion' ? 'Bajar algo de grasa primero te da mejor punto de partida para crecer.' : 'Es buen punto para construir músculo.'}`}</p>${on === g ? '' : `<button class="secondary block" data-gcgoal="${g}">Ver cuánto comer</button>`}`
      : `<p class="gc-say">El peso no distingue músculo de grasa: si estás fuerte, aquí sale de más. <b>Mide tu cintura y lo afino.</b></p><button class="block" data-gcmeas>Medir mi cintura</button>`}
    ${base}
    <details class="fr-alt"><summary>¿Qué tan exacto es?</summary><p class="small">Puede fallar unos ${GC_ERR} puntos hacia arriba o abajo. No compares este porcentaje con el de alguien medido de otra forma: mira si el tuyo cambia, midiéndote siempre igual. ${w ? 'Usa la fórmula RFM: tu estatura entre tu cintura.' : 'Usa tu peso, estatura, edad y sexo (Deurenberg, 1991). Con tu cintura cambia a la fórmula RFM.'} El brazo, el pecho y la cadera no entran en el porcentaje; sirven para ver si cambió la grasa o el músculo. No aplica en el embarazo.</p></details></div>`;
}
function gcBind(root, again) {
  $$('[data-gcbase]', root).forEach(b => b.onclick = () => openBodyBase(again));
  $$('[data-gcmeas]', root).forEach(b => b.onclick = () => openMeasureForm());
  $$('[data-gcgoal]', root).forEach(b => b.onclick = () => openNeed(b.dataset.gcgoal));
}
/** Al guardar la cintura. */
function openBodyResult() {
  openModal(`<h3 style="margin:0 44px 10px 0">Tus medidas</h3>${gcCard()}${rvCard()}<button class="block" id="gc-x" style="margin-top:12px">Listo</button>`, m => { m.scrollTop = 0; gcBind(m, openBodyResult); rvBind(m, openBodyResult); $('#gc-x', m).onclick = () => closeModal(); });
}
/** Los datos con los que se calcula: si uno está mal, todo sale mal. */
function openBodyBase(again) {
  const p = DB.profile; let sx = fem() ? 'f' : 'm';
  openModal(`<h3 style="margin:0 44px 4px 0">Tus datos</h3><p class="small muted" style="margin-top:0">Con esto calculo tu grasa y tus calorías.</p>
    <div class="ds-h">Sexo, para las fórmulas</div><div class="seg" style="margin-bottom:12px">${[['m', 'Hombre'], ['f', 'Mujer']].map(([k, n]) => `<button data-gcsx="${k}" class="${sx === k ? 'on' : ''}">${n}</button>`).join('')}</div>
    <div class="grid2"><label>Estatura (cm)<input id="gb-h" inputmode="numeric" value="${esc(String(p.height || ''))}"></label><label>Edad<input id="gb-a" inputmode="numeric" value="${esc(String(p.age || ''))}"></label></div>
    <label>Peso de hoy (kg)<input id="gb-w" inputmode="decimal" value="${nnKg(currentWeight())}"></label>
    <button class="block" id="gb-ok">Guardar</button><button class="ghost block" id="gb-x">Cancelar</button>`, m => {
    const w0 = $('#gb-w', m).value;
    $$('[data-gcsx]', m).forEach(b => b.onclick = () => { sx = b.dataset.gcsx; $$('[data-gcsx]', m).forEach(x => x.classList.toggle('on', x === b)); });
    const out = () => { closeModal(); if (typeof again === 'function') again(); };
    $('#gb-x', m).onclick = out;
    $('#gb-ok', m).onclick = () => {
      let h = num($('#gb-h', m).value); const a = num($('#gb-a', m).value), w = num($('#gb-w', m).value); if (h > 1 && h < 2.4) h = Math.round(h * 100);   // "1.80" también vale
      if (!(h >= 130 && h <= 230)) { toast('Revisa tu estatura: va en centímetros'); return; } if (!(a > 10 && a < 100)) { toast('Revisa tu edad'); return; } if (!(w > 30 && w < 300)) { toast('Revisa tu peso'); return; }
      Object.assign(p, { height: h, age: Math.round(a), sex: sx }); if ($('#gb-w', m).value !== w0) day(todayStr()).weight = w;
      saveData(); render(currentTab); toast('Guardado'); out();
    };
  });
}
/** Línea en vivo de la bienvenida: con los primeros datos ya hay un número. */
function gcObLine(d) {
  const e = gcEst(d);
  return e ? `<b>Tu grasa corporal: ≈ ${e.r} %</b> (unos ${e.fat} kg). ${e.src === 'cintura' ? 'Es un estimado; te digo cómo cambia cada vez que te midas.' : 'Primer estimado, solo con tu peso. Si pones tu cintura, lo afino.'}` : '';
}
