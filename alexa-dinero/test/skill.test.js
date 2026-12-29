import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import test from 'node:test';
import { diaLocal, periodo } from '../src/fechas.js';
import { Libro } from '../src/libro.js';
import { crearSkill } from '../src/skill.js';
import { categoriaDe, dinero } from '../src/texto.js';
import { ID, leer, peticion } from './ayuda.js';

const ZONA = 'America/Mexico_City';

function montar(fecha = '2026-12-29T18:00:00Z') {
  const db = new DatabaseSync(':memory:');
  const libro = new Libro((q, ...d) => db.prepare(q).all(...d));
  const reloj = { t: Date.parse(fecha) };
  const skill = crearSkill({ skillId: ID, libro, zona: ZONA, ahora: () => reloj.t });
  let attributes = {};
  const di = async (nombre, slots, opciones = {}) => {
    const r = await skill.invoke(peticion(nombre, slots, { attributes, ...opciones }));
    attributes = r.sessionAttributes ?? {};
    return leer(r);
  };
  return { di, libro, reloj, enFecha: (f) => (reloj.t = Date.parse(f)) };
}

test('anota gastos, suma el mes y clasifica', async () => {
  const { di, libro } = montar();
  assert.match((await di('GastoIntent', { monto: '200', concepto: 'gasolina' })).voz, /^Anoté 200 pesos en gasolina\. Este mes llevas 200 pesos\./);
  assert.match((await di('GastoIntent', { monto: '99', centavos: '50', concepto: 'unos tacos' })).voz, /99 pesos con 50 centavos en unos tacos\. Este mes llevas 299 pesos con 50 centavos/);
  assert.deepEqual(libro.ultimos(2).map((m) => m.categoria), ['Comida', 'Transporte']);
});

test('pregunta lo que falta sin perder lo ya dicho', async () => {
  const { di, libro } = montar();
  const sinConcepto = await di('GastoIntent', { monto: '200' });
  assert.equal(sinConcepto.pide.slotToElicit, 'concepto');
  assert.equal(sinConcepto.pide.updatedIntent.slots.monto.value, '200');
  assert.equal(sinConcepto.fin, false);
  for (const monto of ['?', '0', undefined, '999999999999']) {
    assert.equal((await di('GastoIntent', { monto, concepto: 'luz' })).pide.slotToElicit, 'monto');
  }
  assert.equal(libro.ultimos().length, 0);
});

test('de corrido contesta y termina, salvo que falte algo', async () => {
  const { di } = montar();
  assert.equal((await di('GastoIntent', { monto: '50', concepto: 'pan' }, { nueva: true })).fin, true);
  assert.equal((await di('GastoIntent', { monto: '50' }, { nueva: true })).fin, false);
  assert.equal((await di('BorrarIntent', {}, { nueva: true })).fin, false);
});

test('saldo: empieza con lo que tienes, suma y resta', async () => {
  const { di } = montar();
  assert.match((await di('Launch')).voz, /cuánto tienes ahorita/);
  assert.match((await di('SaldoIntent')).voz, /no sé con cuánto empezaste/);
  await di('GastoIntent', { monto: '100', concepto: 'luz' });
  assert.match((await di('FijarSaldoIntent', { monto: '3000' })).voz, /tienes 3000 pesos/);
  await di('GastoIntent', { monto: '500', concepto: 'súper' });
  assert.match((await di('IngresoIntent', { monto: '1000', concepto: 'una venta' })).voz, /entraron 1000 pesos por una venta\. Ahora tienes 3500 pesos/);
  assert.match((await di('SaldoIntent')).voz, /^Tienes 3500 pesos/);
  await di('GastoIntent', { monto: '3600', concepto: 'renta' });
  assert.match((await di('SaldoIntent')).voz, /^Vas abajo por 100 pesos/);
  assert.match((await di('FijarSaldoIntent', { monto: '0' })).voz, /tienes 0 pesos/);
});

test('cuánto gasté por periodo, categoría y concepto', async () => {
  const m = montar('2026-11-30T18:00:00Z'); // lunes
  await m.di('GastoIntent', { monto: '1000', concepto: 'renta' });
  m.enFecha('2026-12-28T18:00:00Z'); // lunes
  await m.di('GastoIntent', { monto: '80', concepto: 'tacos' });
  m.enFecha('2026-12-29T18:00:00Z');
  await m.di('GastoIntent', { monto: '120', concepto: 'pizza' });
  const cuanto = async (s) => (await m.di('CuantoGasteIntent', s)).voz;
  assert.match(await cuanto({}), /Gastaste 200 pesos este mes/);
  assert.match(await cuanto({ periodo: 'hoy' }), /120 pesos hoy/);
  assert.match(await cuanto({ periodo: 'la semana' }), /200 pesos esta semana/);
  assert.match(await cuanto({ periodo: 'el mes pasado' }), /1000 pesos el mes pasado/);
  assert.match(await cuanto({ periodo: 'este año' }), /1200 pesos este año/);
  assert.match(await cuanto({ concepto: 'comida' }), /200 pesos en comida/);
  assert.match(await cuanto({ concepto: 'taco' }), /80 pesos en taco/);
  assert.match(await cuanto({ concepto: 'cine' }), /No tengo gastos anotados en cine/);
  assert.match(await cuanto({ periodo: 'la otra vida' }), /No entendí de qué fechas/);
});

test('gastos de ayer, también si Alexa pega el día al concepto', async () => {
  const { di, libro } = montar();
  assert.match((await di('GastoIntent', { monto: '10', concepto: 'pan', dia: 'ayer' })).voz, /pan de ayer/);
  await di('GastoIntent', { monto: '20', concepto: 'gasolina antier' });
  assert.deepEqual(libro.ultimos(2).map((m) => [m.concepto, m.dia]), [['gasolina', '2026-12-27'], ['pan', '2026-12-28']]);
});

test('borrar pide confirmación y borra una sola vez', async () => {
  const { di, libro } = montar();
  await di('GastoIntent', { monto: '10', concepto: 'pan' });
  await di('GastoIntent', { monto: '20', concepto: 'leche' });
  assert.match((await di('BorrarIntent')).voz, /20 pesos de gasto en leche\. ¿Lo borro\?/);
  await di('AMAZON.NoIntent');
  assert.equal(libro.ultimos(5).length, 2);
  await di('BorrarIntent');
  await di('SaldoIntent');
  await di('AMAZON.YesIntent'); // ya cambió de tema
  assert.equal(libro.ultimos(5).length, 2);
  await di('BorrarIntent');
  assert.match((await di('AMAZON.YesIntent')).voz, /Borré 20 pesos/);
  await di('AMAZON.YesIntent');
  assert.deepEqual(libro.ultimos(5).map((m) => m.concepto), ['pan']);
});

test('corrige la cantidad del último', async () => {
  const { di } = montar();
  await di('GastoIntent', { monto: '60', concepto: 'pan' });
  assert.match((await di('CorregirIntent', { monto: '70' })).voz, /Corregido: 70 pesos de gasto en pan\. Antes decía 60/);
  assert.match((await di('CuantoGasteIntent')).voz, /70 pesos/);
  await di('FijarSaldoIntent', { monto: '500' });
  assert.match((await di('CorregirIntent', { monto: '600' })).voz, /Di: tengo/);
});

test('resumen e ingresos', async () => {
  const { di } = montar();
  assert.match((await di('ResumenIntent')).voz, /No hay nada anotado este mes/);
  await di('IngresoIntent', { monto: '1000', concepto: 'sueldo' });
  await di('GastoIntent', { monto: '300', concepto: 'cine' });
  await di('GastoIntent', { monto: '900', concepto: 'ropa' });
  assert.match(
    (await di('ResumenIntent')).voz,
    /Este mes: entraron 1000 pesos, gastaste 1200 pesos, y gastaste 200 pesos más de lo que entró\. En lo que más gastaste: Ropa, 900 pesos; Diversión, 300 pesos\./,
  );
  assert.match((await di('CuantoGaneIntent', { periodo: 'hoy' })).voz, /Te entraron 1000 pesos hoy/);
  assert.match((await di('UltimosIntent')).voz, /900 pesos de gasto en ropa; .*; 1000 pesos de ingreso por sueldo/);
});

test('otra skill no entra y el texto dictado no inyecta SSML', async () => {
  const { di } = montar();
  await assert.rejects(di('SaldoIntent', {}, { appId: 'amzn1.ask.skill.otra' }));
  assert.match((await di('GastoIntent', { monto: '5', concepto: '<audio/> & más' })).voz, /&lt;audio\/&gt; &amp; más/);
});

test('fechas en hora de México, y cruces de año', () => {
  assert.equal(diaLocal(Date.parse('2027-01-01T05:30:00Z'), ZONA), '2026-12-31');
  const rango = (d, hoy) => Object.values(periodo(d, hoy)).slice(1);
  assert.deepEqual(rango('el mes pasado', '2027-01-15'), ['2026-12-01', '2026-12-31']);
  assert.deepEqual(rango('la semana pasada', '2027-01-03'), ['2026-12-21', '2026-12-27']); // domingo
  assert.deepEqual(rango('esta semana', '2027-01-03'), ['2026-12-28', '2027-01-03']);
});

test('dinero hablado y categorías', () => {
  assert.deepEqual([100, 50, 101, 2_000_000_00].map(dinero), ['1 peso', '50 centavos', '1 peso con 1 centavo', '2000000 de pesos']);
  assert.deepEqual(['la gasolina del carro', 'uber eats', 'uber', 'GASOLINA', 'xyz'].map(categoriaDe), ['Transporte', 'Comida', 'Transporte', 'Transporte', 'Otros']);
});
