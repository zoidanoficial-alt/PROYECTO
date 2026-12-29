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
      '--var', `ALEXA_SKILL_ID:${ID}`,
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

test('en workerd: anota, sobrevive un reinicio y rechaza lo que no firma Amazon', async () => {
  let base = await arrancar();
  const di = async (...a) =>
    leer(await (await fetch(`${base}/prueba`, { method: 'POST', body: JSON.stringify(peticion(...a)) })).json());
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
});
