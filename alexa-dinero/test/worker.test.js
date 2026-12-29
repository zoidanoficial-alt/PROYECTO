import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test, { after } from 'node:test';
import { fileURLToPath } from 'node:url';
import { ID, leer, peticion } from './ayuda.js';

const ruta = (r) => fileURLToPath(new URL(r, import.meta.url));
const CLAVE = 'c'.repeat(43);
const dir = mkdtempSync(join(tmpdir(), 'dinero-'));
let proceso;

const puertoLibre = () =>
  new Promise((r) => {
    const s = createServer().listen(0, '127.0.0.1', () => {
      const { port } = s.address();
      s.close(() => r(port));
    });
  });

async function arrancar() {
  const puerto = await puertoLibre();
  const base = `http://127.0.0.1:${puerto}`;
  proceso = spawn(
    process.execPath,
    [
      ruta('../node_modules/wrangler/bin/wrangler.js'), 'dev', ruta('./worker-prueba.js'),
      '--config', ruta('../wrangler.jsonc'), '--ip', '127.0.0.1', '--port', String(puerto),
      '--inspector-port', '0', '--persist-to', dir, '--show-interactive-dev-session=false',
      '--var', `ALEXA_SKILL_ID:${ID}`, '--var', `CLAVE_APP:${CLAVE}`,
    ],
    { env: { ...process.env, WRANGLER_SEND_METRICS: 'false' }, detached: true },
  );
  let salida = '';
  for (const s of [proceso.stdout, proceso.stderr]) s.on('data', (d) => (salida += d));
  for (let i = 0; i < 120; i++) {
    if (await fetch(`${base}/salud`).then((r) => r.ok, () => false)) return base;
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error(`wrangler no arrancó:\n${salida}`);
}

const parar = () =>
  new Promise((r) => {
    proceso.once('exit', r);
    process.kill(-proceso.pid);
  });

after(async () => {
  await parar().catch(() => {});
  rmSync(dir, { recursive: true, force: true, maxRetries: 5 });
});

const abrirVivo = (base, clave) =>
  new Promise((ok, mal) => {
    const ws = new WebSocket(`${base.replace('http', 'ws')}/api/vivo`, ['dinero', clave]);
    ws.addEventListener('open', () => ok(ws));
    ws.addEventListener('error', () => mal(new Error('rechazado')));
  });

test('en workerd: anota, sobrevive un reinicio, sincroniza y rechaza a extraños', async () => {
  let base = await arrancar();
  const di = async (...a) =>
    leer(await (await fetch(`${base}/prueba`, { method: 'POST', body: JSON.stringify(peticion(...a)) })).json());
  assert.match((await di('Launch', {}, { nueva: true })).voz, /Aquí llevamos tu dinero/);
  assert.match((await di('GastoIntent', { monto: '200', concepto: 'gasolina' })).voz, /Anoté 200 pesos/);
  await di('BorrarIntent');
  const borrado = await di('AMAZON.YesIntent', {}, { attributes: { borrar: 1 } });
  assert.match(borrado.voz, /Borré 200 pesos/);
  await di('GastoIntent', { monto: '75', concepto: 'cine' });

  await parar();
  base = await arrancar();
  assert.match((await di('CuantoGasteIntent')).voz, /Gastaste 75 pesos este mes/);

  const sinFirma = await fetch(`${base}/alexa`, { method: 'POST', body: JSON.stringify(peticion('SaldoIntent')) });
  assert.equal(sinFirma.status, 400);
  assert.equal((await fetch(`${base}/otra`)).status, 404);

  // La página y la app comparten la libreta con Alexa.
  const api = (ruta, orden, clave = CLAVE) =>
    fetch(`${base}/api/${ruta}`, {
      headers: { authorization: `Bearer ${clave}` },
      ...(orden && { method: 'POST', body: JSON.stringify(orden) }),
    });
  assert.equal((await api('estado', null, 'x'.repeat(43))).status, 401);
  assert.equal((await fetch(`${base}/api/estado`)).status, 401);
  assert.equal((await (await api('estado')).json()).gasto, 7500);
  const mala = await api('orden', { orden: 'anotar', tipo: 'gasto', centavos: 1.5, concepto: 'x', dia: '2026-12-29' });
  assert.deepEqual([mala.status, (await mala.json()).error], [400, 'Revisa la cantidad']);

  // Lo que dice Alexa llega solo a las pantallas abiertas.
  await assert.rejects(abrirVivo(base, 'x'.repeat(43)));
  const ws = await abrirVivo(base, CLAVE);
  const aviso = new Promise((r) => ws.addEventListener('message', (m) => r(m.data), { once: true }));
  await di('GastoIntent', { monto: '25', concepto: 'pan' });
  assert.equal(await aviso, 'cambio');
  assert.equal((await (await api('estado')).json()).gasto, 10000);
  ws.close();

  const pagina = await fetch(base);
  assert.match(pagina.headers.get('content-security-policy'), /default-src 'self'/);
  assert.match(await pagina.text(), /<html/);
});
