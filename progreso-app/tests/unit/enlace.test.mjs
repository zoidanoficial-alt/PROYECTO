// Fusión de datos entre teléfono y computadora (59.0). Uso: node tests/unit/enlace.test.mjs
import fs from 'node:fs'; import vm from 'node:vm'; import assert from 'node:assert/strict';
const ctx = { bridge: null, window: { addEventListener() {} }, console, ICONS_L: {}, JSON, Math, Object, Array, Map, Set, Date };
vm.createContext(ctx); vm.runInContext(fs.readFileSync(new URL('../../assets/www/enlace.js', import.meta.url), 'utf8').replace(/^'use strict';/, ''), ctx);
const run = c => vm.runInContext(c, ctx), P = x => JSON.parse(JSON.stringify(x));
const merge = (b, m, t) => P(run(`wlMerge(${JSON.stringify(b)}, ${JSON.stringify(m)}, ${JSON.stringify(t)})`)); let n = 0; const test = (name, fn) => { fn(); n++; console.log('ok  ' + name); };
const L = (...ids) => ids.map(i => ({ id: i, w: 10 }));
test('series nuevas en los dos lados: quedan todas', () => assert.deepEqual(merge(L('a'), L('a', 'm'), L('a', 't')).map(x => x.id).sort(), ['a', 'm', 't']));
test('lo borrado en un lado se borra', () => { assert.deepEqual(merge(L('a', 'b'), L('a'), L('a', 'b')), L('a')); assert.deepEqual(merge(L('a', 'b'), L('a', 'b', 'c'), L('b')), L('b', 'c')); });
test('borrado aquí y editado allá: gana la edición', () => assert.deepEqual(merge(L('a'), [], [{ id: 'a', w: 12 }]), [{ id: 'a', w: 12 }]));
test('campos distintos de la misma serie se juntan', () => assert.deepEqual(merge([{ id: 'a', w: 1, r: 1 }], [{ id: 'a', w: 2, r: 1 }], [{ id: 'a', w: 1, r: 9 }]), [{ id: 'a', w: 2, r: 9 }]));
test('el mismo campo en los dos: gana donde estás', () => assert.equal(merge({ w: 80 }, { w: 81 }, { w: 82 }).w, 81));
test('días: peso en uno y comida en el otro', () => assert.deepEqual(merge({ d: {} }, { d: { h: { weight: 88 } } }, { d: { h: { meals: [{ id: 1 }] } } }), { d: { h: { weight: 88, meals: [{ id: 1 }] } } }));
test('listas sin id (eventos): se suman sin repetir', () => assert.equal(merge([{ date: 'x', text: 'a' }], [{ date: 'x', text: 'a' }, { text: 'b' }], [{ text: 'a', date: 'x' }, { text: 'c' }]).length, 3));
test('listas con orden (plan de la semana) no se mezclan', () => assert.deepEqual(merge([1, null, 2], [1, 3, 2], [1, null, 2]), [1, 3, 2]));
test('sin cambios propios se toma lo del teléfono, sin inventar', () => assert.deepEqual(merge({ a: 1 }, { a: 1 }, { b: 2 }), { b: 2 }));
test('converge: fusionar otra vez no cambia nada', () => { const b = { l: L('a', 'b') }, m = { l: L('a', 'c'), x: 1 }, t = { l: L('a', 'b', 'd') }, r = merge(b, m, t); assert.deepEqual(merge(r, r, r), r); assert.deepEqual(merge(b, r, r), r); });
test('actualizar en su lugar conserva los objetos abiertos', () => assert.equal(run(`(() => { const D = { s: [{ id: 'a', k: { x: 1 } }, { id: 'b' }], active: 'a' }, s = D.s[0], k = s.k; wlPatch(D, { s: [{ id: 'z' }, { id: 'a', k: { x: 2 } }] }); return D.s[1] === s && s.k === k && k.x === 2 && D.s.length === 2 && !('active' in D); })()`), true));
test('no acepta perder más de la mitad de las series', () => { const d = n => JSON.stringify({ lifts: L(...Array(n).keys()), days: {} }); assert.equal(run(`wlUnsafe(${d(40)}, ${d(10)})`), true); assert.equal(run(`wlUnsafe(${d(40)}, ${d(39)})`), false); });
test('200 rondas al azar: nada se pierde y los dos lados quedan iguales', () => {
  let sd = 7; const R = k => (sd = (sd * 16807) % 2147483647) % k;
  for (let q = 0; q < 200; q++) {
    const base = { l: Array.from({ length: R(8) }, (_, i) => ({ id: 'b' + i, w: R(5) })), d: {} }, m = P(base), t = P(base); let c = 0; const add = [];
    [m, t].forEach((s, z) => { for (let i = 0; i < R(6); i++) { const o = R(3); if (o === 0) { const id = 'n' + z + c++; s.l.push({ id, w: 1 }); add.push(id); } else if (o === 1 && s.l.length) s.l[R(s.l.length)].w = R(99); else s.d['k' + R(5)] = R(9); } });
    const r = merge(base, m, t); add.forEach(id => assert.ok(r.l.some(x => x.id === id))); assert.equal(new Set(r.l.map(x => x.id)).size, r.l.length); assert.deepEqual(merge(m, m, r), r); assert.deepEqual(merge(t, t, r), r);
  }
});
console.log(n + ' pruebas OK');
