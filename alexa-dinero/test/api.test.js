import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import test from 'node:test';
import { crearApi, DatoInvalido } from '../src/api.js';
import { crearCuentas } from '../src/cuentas.js';
import { Libro } from '../src/libro.js';
import { crearSkill } from '../src/skill.js';
import { ID, leer, peticion } from './ayuda.js';

function montar(fecha = '2026-12-29T18:00:00Z') {
  const db = new DatabaseSync(':memory:');
  const libro = new Libro((q, ...d) => db.prepare(q).all(...d));
  const reloj = { t: Date.parse(fecha) };
  const cuentas = crearCuentas({ libro, zona: 'America/Mexico_City', ahora: () => reloj.t });
  const api = crearApi({ libro, cuentas });
  const skill = crearSkill({ skillId: ID, libro, cuentas });
  let attributes = {};
  const di = async (...a) => {
    const r = await skill.invoke(peticion(a[0], a[1], { attributes }));
    attributes = r.sessionAttributes ?? {};
    return leer(r).voz;
  };
  const haz = (orden, o = {}) => (api.ejecutar({ orden, ...o }), api.estado());
  return { libro, api, di, haz, enFecha: (f) => (reloj.t = Date.parse(f)) };
}
const gasto = { tipo: 'gasto', centavos: 20000, concepto: 'gasolina', dia: '2026-12-29' };

test('la app y Alexa ven lo mismo; un reintento no duplica', async () => {
  const { di, haz } = montar();
  haz('anotar', { ...gasto, clave: 'clave-uno' });
  const e = haz('anotar', { ...gasto, clave: 'clave-uno' });
  assert.equal(e.gasto, 20000);
  assert.equal(e.movimientos[0].categoria, 'Transporte');
  assert.equal(e.movimientos[0].clave, undefined);
  assert.match(await di('CuantoGasteIntent'), /200 pesos/);
  await di('GastoIntent', { monto: '50', concepto: 'pan' });
  assert.equal(haz('saldo', { centavos: 100000 }).saldo, 100000);
  assert.equal(haz('editar', { id: 1, centavos: 30000, concepto: 'uber', categoria: 'Negocio', dia: '2026-12-01' }).porCategoria[0].categoria, 'Negocio');
  assert.equal(haz('borrar', { id: 1 }).gasto, 5000);
});

test('rechaza datos inválidos sin escribir nada', () => {
  const { api, libro } = montar();
  const malas = [
    {}, null, { orden: 'constructor' }, { orden: 'anotar', ...gasto, tipo: 'ajuste' },
    { orden: 'anotar', ...gasto, centavos: -5 }, { orden: 'anotar', ...gasto, centavos: '5' },
    { orden: 'anotar', ...gasto, concepto: '  ' }, { orden: 'anotar', ...gasto, dia: '2026-02-30' },
    { orden: 'anotar', ...gasto, categoria: 'Inventada' }, { orden: 'anotar', ...gasto, clave: 'a b' },
    { orden: 'ahorro', centavos: -100, meta: 'viaje' }, { orden: 'meta', nombre: 'x', centavos: 5, limite: '2020-01-01' },
    { orden: 'pago', nombre: 'luz', centavos: 5, dia: 32 }, { orden: 'pagar', nombre: 'nada' }, { orden: 'editar', id: 9 },
  ];
  for (const o of malas) assert.throws(() => api.ejecutar(o), DatoInvalido, JSON.stringify(o));
  assert.throws(() => api.estado('2026-13'), DatoInvalido);
  assert.equal(libro.cambios, 0);
});

test('límite: avisa cuánto queda y cuándo te pasas', async () => {
  const { di, haz } = montar();
  assert.match(await di('LimiteIntent', { concepto: 'tacos', monto: '500' }), /límite de Comida es de 500 pesos al mes\. Te quedan 500/);
  assert.match(await di('GastoIntent', { monto: '300', concepto: 'pizza' }), /Te quedan 200 pesos de tu límite de Comida/);
  assert.match(await di('GastoIntent', { monto: '300', concepto: 'cena' }), /ya te pasaste 100 pesos/);
  assert.deepEqual({ ...haz('limite', { categoria: 'Ropa', centavos: 100 }).limites[0] }, { categoria: 'Comida', centavos: 50000, gastado: 60000 });
  assert.match(await di('LimitesIntent'), /^Ojo: ya te pasaste/);
  assert.match(await di('QuitarLimiteIntent', { concepto: 'comida' }), /Quité/);
});

test('pagos fijos: vencen, se pagan por voz y borrar el gasto los regresa', async () => {
  const { di, api, haz, enFecha } = montar('2026-12-29T18:00:00Z');
  await di('IngresoIntent', { monto: '1', concepto: 'x' });
  assert.match(await di('PagoFijoIntent', { concepto: 'la renta', monto: '5000', numero: '31' }), /renta, 5000 pesos, es en 2 días/);
  await di('PagoFijoIntent', { concepto: 'luz', monto: '300', numero: '5' }); // el 5 ya pasó: el próximo mes
  assert.deepEqual(api.estado().pagos.map((p) => [p.nombre, p.vence]), [['renta', '2026-12-31'], ['luz', '2027-01-05']]);
  assert.deepEqual(api.avisos().map((a) => a.nombre), ['renta']);
  assert.match(await di('Launch'), /Recuerda: renta, 5000 pesos, es en 2 días/);
  assert.match(await di('GastoIntent', { concepto: 'la renta' }), /Anoté 5000 pesos en la renta\. Ese pago fijo ya queda pagado/);
  assert.equal(api.estado().pagos.find((p) => p.nombre === 'renta').vence, '2027-01-31');
  await di('BorrarIntent');
  await di('AMAZON.YesIntent');
  assert.equal(api.estado().pagos[0].vence, '2026-12-31');
  enFecha('2027-01-02T18:00:00Z');
  assert.equal(api.avisos()[0].dias, -2);
  const e = haz('pagar', { nombre: 'renta', clave: 'pago-uno1' });
  haz('pagar', { nombre: 'renta', clave: 'pago-uno1' });
  assert.equal(e.gasto, 500000);
  assert.equal(api.estado().pagos.find((p) => p.nombre === 'renta').vence, '2027-01-31');
  // Un gasto parecido, lejos del vencimiento, no lo da por pagado.
  await di('GastoIntent', { monto: '100', concepto: 'renta de una película' });
  assert.equal(api.estado().pagos.find((p) => p.nombre === 'renta').vence, '2027-01-31');
});

test('deudas: préstamos mueven el saldo, lo que se debe solo se apunta', async () => {
  const { di, haz } = montar();
  haz('saldo', { centavos: 100000 });
  assert.match(await di('DiIntent', { monto: '300', persona: 'Juan' }), /Juan te debe 300/);
  assert.match(await di('SaldoIntent'), /Tienes 700/);
  assert.match(await di('MeDioIntent', { monto: '100', persona: 'juan' }), /te debe 200/);
  assert.match(await di('LeDeboIntent', { monto: '250', persona: 'Juan' }), /Le debes 50 pesos a Juan/);
  assert.match(await di('SaldoIntent'), /Tienes 800/);
  assert.match(await di('DiIntent', { monto: '50', persona: 'Juan' }), /están a mano/);
  await di('MeDebeIntent', { monto: '80', persona: 'mi mamá' });
  assert.match(await di('DeudasIntent'), /Mamá te debe 80 pesos/);
  assert.equal(haz('prestamo', { tipo: 'prestamo', centavos: -8000, persona: 'Mamá' }).deudas.length, 0);
});
