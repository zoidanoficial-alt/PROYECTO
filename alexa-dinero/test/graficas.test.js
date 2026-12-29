import assert from 'node:assert/strict';
import test from 'node:test';
import { cambio, eje, escalon, mosaico, velas } from '../web/graficas.js';

const curva = { inicio: '2026-12-01', base: 0, puntos: [['2026-12-01', 1000], ['2026-12-03', -300], ['2026-12-03', 500], ['2026-12-10', -200]] };

test('velas por día: abren donde cerró la anterior y guardan máximo y mínimo', () => {
  const v = velas(curva, '2026-12-10', 'mes');
  assert.equal(v.length, 10); // empieza cuando hay datos
  assert.deepEqual(v[2], { dia: '2026-12-03', abre: 1000, cierra: 1200, alto: 1200, bajo: 700 });
  v.slice(1).forEach((x, i) => assert.equal(x.abre, v[i].cierra));
  assert.equal(v.at(-1).cierra, 1000);
  assert.equal(velas({ ...curva, inicio: '2025-01-01' }, '2026-12-10', 'mes').length, 31);
});

test('velas agrupadas y de hoy cierran en el saldo', () => {
  for (const r of ['semana', 'mes', 'trimestre', 'anio']) assert.equal(velas(curva, '2026-12-10', r, true).at(-1).cierra, 1000, r);
  const s = velas(curva, '2026-12-10', 'trimestre', true);
  assert.deepEqual(s.map((x) => [x.dia, x.abre, x.cierra]), [['2026-12-01', 0, 1200], ['2026-12-07', 1200, 1000]]);
  assert.deepEqual(velas(curva, '2026-12-10', 'hoy').map((x) => [x.abre, x.cierra]), [[1200, 1000]]);
  assert.deepEqual(velas(curva, '2026-12-11', 'hoy').map((x) => [x.abre, x.cierra]), [[1000, 1000]]);
  assert.equal(velas({ inicio: '2026-12-11', base: 0, puntos: [['2026-12-12', 5]] }, '2026-12-11', 'hoy').at(-1).cierra, 5);
  assert.deepEqual(velas({ inicio: null, base: 0, puntos: [] }, '2026-12-11', 'mes'), []);
});

test('ejes redondos que contienen los datos', () => {
  assert.deepEqual([0.3, 3, 30, 700].map(escalon), [1, 5, 50, 1000]);
  for (const [a, b] of [[0, 0], [694142, 694142], [-5000, 90000], [100, 101]]) {
    const e = eje(a, b);
    assert.ok(e.desde <= a && e.hasta >= b && e.marcas.length > 0 && e.marcas.length < 12, `${a} ${b}`);
  }
});

test('el mosaico llena el espacio sin encimarse', () => {
  const c = mosaico([500, 210, 130, 98, 52, 35, 1].map((total, i) => ({ total, i })), 360, 200);
  assert.ok(Math.abs(c.reduce((t, x) => t + x.w * x.h, 0) - 72000) < 1);
  for (const x of c) assert.ok(x.x >= -1e-6 && x.y >= -1e-6 && x.x + x.w <= 360.001 && x.y + x.h <= 200.001);
  assert.deepEqual([cambio(150, 100), cambio(5, 0)], [50, null]);
});
