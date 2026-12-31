'use strict';
/* =====================================================================
 *  66.0 · Ilustraciones con el músculo marcado (solo en la copia del dueño)
 *  268 imágenes que consiguió el equipo; son de otros sitios (casi todas de homegymreview.co.uk) y no hay permiso para
 *  repartirlas. Van en personal/ex/il (fuera del repositorio). Sin ellas XIL no existe y todo usa las fotos libres.
 *  No se recortan ni se les quita la marca de su autor.
 *  Dónde salen: primero en la ficha de técnica, y como miniatura en los ejercicios que no tienen foto.
 * ===================================================================== */
const xilUrl = slug => { const p = window.XIL.dir + slug + '.webp'; return typeof __A === 'function' ? __A(p) : p; };
/** Dirección de la ilustración de este ejercicio, o null. */
const xilOf = name => window.XIL && window.XIL.map[name] ? xilUrl(window.XIL.map[name]) : null;
/** Aviso cuando la ilustración no es del ejercicio exacto. */
const xilNote = name => window.XIL && name in window.XIL.ap ? `Imagen aproximada.${window.XIL.ap[name] ? ' ' + window.XIL.ap[name] + '.' : ''}` : '';
{
  const f0 = exIcon;
  exIcon = function (name, size) { const u = !EX_PHOTO[name] && !xvOwn(name) && !pfmEx(name) && xilOf(name); return u ? `<img class="ex-photo xil" src="${u}" width="${size || 44}" height="${size || 44}" loading="lazy" alt="">` : f0(name, size); };
}
