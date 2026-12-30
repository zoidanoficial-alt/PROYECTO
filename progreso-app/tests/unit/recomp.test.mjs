// Pruebas unitarias del sistema de recomposición (función pura rcAnalyze de recomp.js).
// Uso: node tests/unit/recomp.test.mjs
import fs from 'node:fs'; import vm from 'node:vm'; import assert from 'node:assert/strict';
const www = new URL('../../assets/www/', import.meta.url);
const ctx = { window: { addEventListener() {} }, console, Math, Date, Number, Object, Array, JSON, isFinite };
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(new URL('recomp.js', www), 'utf8').replace(/^'use strict';/, ''), ctx, { filename: 'recomp.js' });
let n = 0; const test = (name, fn) => { fn(); n++; console.log('ok  ' + name); };
const base = { kg: 82.4, kgPrev: 82.8, pct: -0.49, prot: 164, protGoal: 165, steps: 8450, stepsBase: 8450, sleep: 7.8, weeks: 3, strD: 1, adh: 85, onBreak: false };
const A = o => vm.runInContext(`rcAnalyze(${JSON.stringify({ ...base, ...o })})`, ctx);
const st = (r, k) => (r.lines.find(l => l.k === k) || {}).st;
const txt = (r, k) => (r.lines.find(l => l.k === k) || {}).t;

test('Ejemplo de Daniel: ritmo adecuado, proteína prácticamente cumplida, mejorar actividad', () => {
  const r = A({});
  assert.equal(txt(r, 'rate'), 'Ritmo de pérdida adecuado.');
  assert.equal(txt(r, 'prot'), 'Proteína prácticamente cumplida.');
  assert.equal(st(r, 'steps'), 'warn');
  assert.equal(r.next.k, 'steps'); assert.match(r.next.t, /1,500 pasos/); assert.equal(r.stepsGoal, 10000);
});
test('Proteína al 92 %: "prácticamente cumplida"', () => assert.equal(txt(A({ prot: 152 }), 'prot'), 'Proteína prácticamente cumplida.'));
test('Bajar > 1 %/semana: alerta y primer objetivo subir calorías', () => { const r = A({ pct: -1.3, prot: 100 }); assert.equal(st(r, 'rate'), 'bad'); assert.equal(r.next.k, 'rate'); assert.match(r.plan[0], /Sube calorías/); });
test('Proteína baja va antes que los pasos', () => { const r = A({ prot: 110 }); assert.equal(st(r, 'prot'), 'bad'); assert.equal(r.next.k, 'prot'); assert.match(r.next.t, /165 g/); });
test('Sueño < 6.5 h: prioridad sobre pasos', () => { const r = A({ sleep: 5.8 }); assert.equal(st(r, 'sleep'), 'bad'); assert.equal(r.next.k, 'sleep'); assert.ok(r.plan.includes('Mejorar la regularidad del sueño.')); });
test('61.0 · 0.5–0.7 % ideal, 0.7–1 % rápido, más de 1 % demasiado', () => { assert.equal(txt(A({ pct: -0.6 }), 'rate'), 'Ritmo de pérdida adecuado.'); assert.equal(txt(A({ pct: -0.9 }), 'rate'), 'Ritmo rápido: vigila tu fuerza.'); assert.equal(st(A({ pct: -1.1 }), 'rate'), 'bad'); });
test('Peso subiendo en definición: aviso', () => assert.equal(st(A({ pct: 0.3 }), 'rate'), 'bad'));
test('Sin datos: pide pesarse y registrar comidas', () => { const r = A({ pct: null, prot: null, steps: null, sleep: null }); assert.equal(st(r, 'rate'), 'none'); assert.equal(st(r, 'prot'), 'none'); assert.equal(r.next.k, 'data'); });
test('Pausa a mantenimiento: a las 10 semanas en déficit', () => { assert.equal(A({ weeks: 9 }).brk, null); assert.match(A({ weeks: 10 }).brk.why, /10 semanas/); });
test('Pausa: estancado ≥ 4 semanas cumpliendo el plan', () => { assert.ok(A({ pct: -0.1, weeks: 5 }).brk); assert.equal(A({ pct: -0.1, weeks: 5, adh: 40 }).brk, null); assert.equal(A({ pct: -0.1, weeks: 2 }).brk, null); });
test('Pausa: fatiga (fuerza baja + sueño corto)', () => assert.ok(A({ strD: -8, sleep: 6.6, weeks: 5 }).brk));
test('En pausa: no recomienda otra y el objetivo es mantenimiento', () => { const r = A({ weeks: 12, onBreak: true }); assert.equal(r.brk, null); assert.equal(r.next.k, 'break'); assert.match(r.plan[0], /mantenimiento/); });
test('Todo bien: "mantén el plan" y plan de 4 puntos', () => { const r = A({ pct: -0.6, steps: 11000 }); assert.equal(r.next.k, 'keep'); assert.equal(r.plan.length, 4); assert.ok(r.plan.includes('Conservar el entrenamiento de fuerza.')); });
test('Nunca menciona clembuterol, yohimbina ni sinefrina como estrategia', () => { const s = JSON.stringify([A({}), A({ pct: -0.05, weeks: 6 }), A({ pct: null })]); assert.doesNotMatch(s, /clembuterol|yohimbina|sinefrina/i); });
console.log(`\n${n} pruebas OK`);
