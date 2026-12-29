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
  await di('IngresoIntent', { monto: '1', origen: 'x' });
  assert.match(await di('PagoFijoIntent', { pago: 'la renta', monto: '5000', numero: '31' }), /renta, 5000 pesos, es en 2 días/);
  await di('PagoFijoIntent', { pago: 'luz', monto: '300', numero: '5' }); // el 5 ya pasó: el próximo mes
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

test('quincena: pregunta al tocar, un sí la anota una vez y borrarla la regresa', async () => {
  const { di, api, haz, enFecha } = montar('2026-12-29T18:00:00Z');
  haz('saldo', { centavos: 100000 });
  assert.match(await di('SueldoIntent', { monto: '10000', frecuencia: 'al mes' }), /5000 pesos cada quincena, .* es el 31 de diciembre\. Todavía no lo sumo/);
  assert.match(await di('SueldoIntent', { monto: '5000', frecuencia: 'cada quince días' }), /5000 pesos cada quincena/);
  assert.equal(api.estado().saldo, 100000);
  haz('pago', { nombre: 'luz', centavos: 20000, dia: 30 });
  haz('pago', { nombre: 'renta', centavos: 300000, dia: 31 }); // el mismo día que cobra: no se aparta
  assert.match(await di('PorDiaIntent'), /Faltan 2 días para tu quincena del 31 de diciembre: puedes gastar hasta 400 pesos al día, ya apartados 200 pesos/);
  assert.doesNotMatch(await di('Launch'), /quincena/);
  assert.equal(api.avisos({ sueldo: true }).some((a) => a.tipo === 'sueldo'), false);

  enFecha('2027-01-01T04:00:00Z'); // 31 de diciembre en México
  assert.equal(api.avisos({ sueldo: true }).at(-1).tipo, 'sueldo');
  assert.equal(api.avisos().some((a) => a.tipo === 'sueldo'), false);
  assert.match(await di('Launch'), /¿Ya te cayó la quincena de 5000 pesos\?/);
  assert.match(await di('AMAZON.NoIntent'), /luego te pregunto/);
  await di('Launch');
  assert.match(await di('AMAZON.YesIntent'), /Anoté 5000 pesos de tu quincena\. Ahora tienes 6000 pesos\. Faltan 15 días para tu quincena del 15 de enero/);
  assert.equal(api.estado().sueldo.siguiente, '2027-01-15');
  assert.match(await di('CobreIntent'), /La que sigue es hasta el 15 de enero/);
  assert.equal(api.estado().saldo, 600000);

  await di('BorrarIntent');
  await di('AMAZON.YesIntent');
  assert.equal(api.estado().sueldo.siguiente, '2026-12-31');
  haz('cobrar', { clave: 'cobro-uno' });
  haz('cobrar', { clave: 'cobro-uno' });
  assert.deepEqual([api.estado().saldo, api.estado().sueldo.siguiente], [600000, '2027-01-15']);

  // Si le pagan otra cantidad, o antes por fin de semana, también cuenta.
  enFecha('2027-01-13T18:00:00Z');
  assert.match(await di('IngresoIntent', { monto: '4800', origen: 'la quincena' }), /entraron 4800/);
  assert.equal(api.estado().sueldo.siguiente, '2027-01-31');
  await di('IngresoIntent', { monto: '300', origen: 'una venta' });
  assert.equal(api.estado().sueldo.siguiente, '2027-01-31');
  assert.equal(haz('sueldo', { centavos: 500000, siguiente: '2027-01-29' }).sueldo.siguiente, '2027-01-29');
  enFecha('2027-01-29T18:00:00Z');
  assert.equal(haz('cobrar', { clave: 'cobro-dos' }).sueldo.siguiente, '2027-02-15');
  assert.throws(() => haz('sueldo', { centavos: 1, siguiente: '2030-01-01' }), DatoInvalido);
  assert.equal(haz('sueldo', { centavos: 0 }).sueldo, null);
  assert.match(await di('PorDiaIntent'), /dime cuánto ganas/);
});

test('un sí repetido, ya confirmado desde la app, no duplica', async () => {
  const { di, haz } = montar('2026-12-31T18:00:00Z');
  haz('saldo', { centavos: 0 });
  haz('sueldo', { centavos: 500000 });
  await di('Launch');
  haz('cobrar', { clave: 'desde-app' });
  assert.match(await di('AMAZON.YesIntent'), /ya estaba anotada/);
  assert.equal(haz('costo', { centavos: 0 }).saldo, 500000);
});

test('apartados: salen del total, y gastar de uno no toca el saldo', async () => {
  const { di, api, haz } = montar();
  haz('saldo', { centavos: 1000000 });
  assert.match(await di('ApartarIntent', { monto: '5000', meta: 'el coche' }), /Aparté 5000 pesos para coche\. Llevas 5000 pesos\. Ya no cuentan en tu total: ahora tienes 5000/);
  assert.match(await di('GastoApartadoIntent', { monto: '300', concepto: 'llantas', meta: 'coche' }), /300 pesos en llantas, del apartado de coche\. Ahí quedan 4700 pesos, y tu saldo no cambió/);
  let e = api.estado();
  assert.deepEqual([e.saldo, e.metas[0].lleva, e.gasto, e.porCategoria[0].categoria], [500000, 470000, 30000, 'Transporte']);
  assert.match(await di('CorregirIntent', { monto: '700' }), /Corregido/);
  e = api.estado();
  assert.deepEqual([e.saldo, e.metas[0].lleva, e.gasto], [500000, 430000, 70000]);
  assert.match(await di('CorregirIntent', { monto: '9000' }), /no hay tanto dinero/);
  assert.match(await di('GastoApartadoIntent', { monto: '9000', meta: 'coche' }), /solo hay 4300 pesos, así que no anoté nada/);
  await di('BorrarIntent');
  await di('AMAZON.YesIntent');
  e = api.estado();
  assert.deepEqual([e.saldo, e.metas[0].lleva, e.gasto], [500000, 500000, 0]);
  haz('anotar', { ...gasto, centavos: 10000, apartado: 'coche', clave: 'de-coche' });
  e = haz('anotar', { ...gasto, centavos: 10000, apartado: 'coche', clave: 'de-coche' });
  assert.deepEqual([e.saldo, e.metas[0].lleva, e.gasto], [500000, 490000, 10000]);
  assert.throws(() => haz('anotar', { ...gasto, apartado: 'nada' }), DatoInvalido);
});

test('la curva termina en el saldo real y empieza con el saldo inicial', async () => {
  const { api, haz, enFecha } = montar('2026-10-01T18:00:00Z');
  haz('anotar', { ...gasto, centavos: 777, dia: '2026-09-01' }); // antes del saldo inicial: ya va contado
  assert.deepEqual(api.estado().curva, { inicio: null, base: 0, puntos: [] });
  haz('saldo', { centavos: 100000 });
  haz('anotar', { ...gasto, centavos: 5000, dia: '2026-09-15' }); // atrasado: no puede ir antes del inicio
  enFecha('2026-12-29T18:00:00Z');
  haz('prestamo', { tipo: 'deuda', centavos: 999, persona: 'Juan' });
  haz('ahorro', { centavos: 20000, meta: 'coche' });
  const fin = ({ curva }) => curva.puntos.reduce((t, [, c]) => t + c, curva.base);
  let e = api.estado();
  assert.deepEqual(e.curva, { inicio: '2026-10-01', base: 100000, puntos: [['2026-10-01', -5000], ['2026-12-29', -20000]] });
  assert.equal(fin(e), e.saldo);
  enFecha('2027-11-01T18:00:00Z');
  e = api.estado();
  assert.deepEqual(e.curva, { inicio: '2026-10-01', base: 95000, puntos: [['2026-12-29', -20000]] });
  assert.equal(fin(e), e.saldo);
});

test('la página y el servidor usan la misma versión', async () => {
  const { readFileSync } = await import('node:fs');
  const [, web] = /const VERSION = (\d+);/.exec(readFileSync(new URL('../web/app.js', import.meta.url), 'utf8'));
  assert.equal(Number(web), montar().api.estado().version);
});
