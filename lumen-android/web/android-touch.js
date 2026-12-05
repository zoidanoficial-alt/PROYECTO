/* LUMEN para Android · gestos con dos dedos sobre la foto.
 * Un dedo hace lo mismo que el ratón en el editor (crear/mover luces, pintar máscaras, recortar).
 * Dos dedos: pellizcar = zoom y arrastrar = mover la foto. Si el primer dedo ya había empezado algo
 * (una luz nueva, un trazo), se deshace: la intención era mover la vista, no editar.
 */
(function () {
  'use strict';
  var touches = {}, gesture = null, first = null;
  function count() { return Object.keys(touches).length; }
  function pts() { return Object.keys(touches).map(function (k) { return touches[k]; }); }
  function editor() { return window.LumenEditor; }
  function local(e, cv) { var r = cv.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; }

  function begin(cv) {
    var LE = editor(), ED = LE.ED, V = LE.view();
    // cancelar lo que empezó el primer dedo
    if (first) {
      try { cv.dispatchEvent(new PointerEvent('pointercancel', { pointerId: first.id, pointerType: 'touch', bubbles: true, clientX: first.cx, clientY: first.cy })); } catch (e) { /* sin PointerEvent */ }
      if (ED.undo.length > first.undo) { LE.undo(); ED.redo.length = Math.max(0, ED.redo.length - 1); }
    }
    var p = pts(), m = { x: (p[0].x + p[1].x) / 2, y: (p[0].y + p[1].y) / 2 };
    if (!V || !V.s) { gesture = null; return; }
    gesture = { d0: Math.max(10, Math.hypot(p[0].x - p[1].x, p[0].y - p[1].y)), z0: ED.zoom || 1,
      doc: { x: (m.x - V.ox) / V.s, y: (m.y - V.oy) / V.s } };          // punto de la foto bajo los dedos
  }
  function move() {
    var LE = editor(), ED = LE.ED, V = LE.view(), p = pts();
    if (!gesture || p.length < 2 || !V) return;
    var d = Math.hypot(p[0].x - p[1].x, p[0].y - p[1].y), m = { x: (p[0].x + p[1].x) / 2, y: (p[0].y + p[1].y) / 2 };
    var z = Math.max(1, Math.min(16, gesture.z0 * d / gesture.d0)), s2 = V.fit * z;
    ED.zoom = z;
    // el punto de la foto que estaba bajo los dedos sigue bajo los dedos
    ED.center = z > 1.0001 ? { x: gesture.doc.x + (V.w / 2 - m.x) / s2, y: gesture.doc.y + (V.h / 2 - m.y) / s2 } : null;
    LE.draw();
  }

  document.addEventListener('DOMContentLoaded', function () {
    var view = document.getElementById('eview'), cv = document.getElementById('ecanvas');
    if (!view || !cv) return;
    // fase de captura en el contenedor: llega antes que los manejadores del editor en el canvas
    view.addEventListener('pointerdown', function (e) {
      if (e.pointerType !== 'touch') return;
      touches[e.pointerId] = local(e, cv);
      if (count() === 1) { first = { id: e.pointerId, undo: editor().ED.undo.length, cx: e.clientX, cy: e.clientY }; return; }
      e.stopPropagation(); e.preventDefault();
      if (count() === 2 && !gesture) begin(cv);
    }, true);
    view.addEventListener('pointermove', function (e) {
      if (e.pointerType !== 'touch' || !touches[e.pointerId]) return;
      touches[e.pointerId] = local(e, cv);
      if (gesture) { e.stopPropagation(); e.preventDefault(); move(); }
    }, true);
    function up(e) {
      if (e.pointerType !== 'touch' || !touches[e.pointerId]) return;
      delete touches[e.pointerId];
      if (gesture) {
        e.stopPropagation(); e.preventDefault();
        if (!count()) { gesture = null; first = null; }
        return;
      }
      if (!count()) first = null;
    }
    view.addEventListener('pointerup', up, true);
    view.addEventListener('pointercancel', function (e) { if (e.isTrusted) up(e); }, true);
    // el navegador no debe hacer su propio zoom/desplazamiento sobre la foto
    view.style.touchAction = 'none';
  });
})();
