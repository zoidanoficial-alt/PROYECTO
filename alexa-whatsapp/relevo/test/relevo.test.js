import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import { createSign } from 'node:crypto';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test, { after, before } from 'node:test';
import { fileURLToPath } from 'node:url';
import WebSocket from 'ws';
import { urlCertificado, verificarPeticion } from '../src/firma.js';

const ID = 'amzn1.ask.skill.00000000-0000-0000-0000-000000000000';
const CLAVE = 'c'.repeat(43);
const dir = mkdtempSync(join(tmpdir(), 'relevo-'));
let base;
let wrangler;

const puertoLibre = () =>
  new Promise((r) => {
    const s = createServer().listen(0, '127.0.0.1', () => {
      const { port } = s.address();
      s.close(() => r(port));
    });
  });

before(async () => {
  const puerto = await puertoLibre();
  base = `http://127.0.0.1:${puerto}`;
  wrangler = spawn(
    process.execPath,
    [
      fileURLToPath(new URL('../../node_modules/wrangler/bin/wrangler.js', import.meta.url)),
      'dev', fileURLToPath(new URL('./worker-prueba.js', import.meta.url)),
      '--config', fileURLToPath(new URL('../wrangler.jsonc', import.meta.url)),
      '--ip', '127.0.0.1', '--port', String(puerto), '--inspector-port', '0',
      '--persist-to', dir, '--show-interactive-dev-session=false',
      '--var', `ALEXA_SKILL_ID:${ID}`, '--var', 'PIN:4821', '--var', `CLAVE_TELEFONO:${CLAVE}`,
    ],
    { env: { ...process.env, WRANGLER_SEND_METRICS: 'false', WRANGLER_HIDE_BANNER: 'true' }, detached: true },
  );
  let salida = '';
  for (const s of [wrangler.stdout, wrangler.stderr]) s.on('data', (d) => (salida += d));
  for (let i = 0; i < 120; i++) {
    if (await fetch(`${base}/salud`).then((r) => r.ok, () => false)) return;
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error(`wrangler no arrancó:\n${salida}`);
});

after(() => {
  try {
    process.kill(-wrangler.pid);
  } catch {
    // ya terminó
  }
  rmSync(dir, { recursive: true, force: true, maxRetries: 5 });
});

/** Teléfono simulado. */
async function telefono({ alResponder = () => ({ ok: true }), agenda = null } = {}) {
  const ws = new WebSocket(`${base.replace('http', 'ws')}/telefono`, {
    headers: { authorization: `Bearer ${CLAVE}` },
  });
  const acuses = new Map();
  const recibidos = [];
  ws.on('message', (d) => {
    const m = JSON.parse(d);
    if (m.tipo === 'recibido') acuses.get(m.id)?.();
    if (m.tipo === 'buscar') {
      ws.send(JSON.stringify({ tipo: 'resultado', id: m.id, ok: true, contactos: agenda(m.dicho) }));
    }
    if (m.tipo === 'responder' || m.tipo === 'preparar') {
      recibidos.push(m);
      const r = alResponder(m);
      if (r) ws.send(JSON.stringify({ tipo: 'resultado', id: m.id, ...r }));
    }
  });
  await new Promise((ok, mal) => ws.once('open', ok).once('error', mal));
  const enviar = (m) =>
    new Promise((ok) => {
      acuses.set(m.id, ok);
      ws.send(JSON.stringify(m));
    });
  return {
    ws,
    recibidos,
    enviar,
    mensaje: (id, chat, nombre, texto, extra = {}) =>
      enviar({ tipo: 'mensaje', id, chat, nombre, texto, grupo: false, ...extra }),
    cerrar: () => new Promise((ok) => (ws.once('close', ok), ws.close())),
  };
}

function sesionAlexa() {
  let attributes = {};
  return async (nombre, slots = {}) => {
    const application = { applicationId: ID };
    const r = await fetch(`${base}/prueba/alexa`, {
      method: 'POST',
      body: JSON.stringify({
        version: '1.0',
        session: { new: false, sessionId: 's', application, attributes },
        context: { System: { application, user: { userId: 'u' } } },
        request: {
          type: 'IntentRequest',
          requestId: 'r',
          locale: 'es-MX',
          intent: {
            name: nombre,
            slots: Object.fromEntries(Object.entries(slots).map(([name, value]) => [name, { name, value }])),
          },
        },
      }),
    });
    const j = await r.json();
    attributes = j.sessionAttributes ?? {};
    return { voz: j.response.outputSpeech.ssml, directivas: j.response.directives ?? [] };
  };
}

test('el teléfono sin clave correcta no entra, y /alexa exige firma', async () => {
  assert.equal((await fetch(`${base}/telefono`)).status, 401);
  assert.equal((await fetch(`${base}/telefono`, { headers: { authorization: 'Bearer x' } })).status, 401);
  assert.equal((await fetch(`${base}/alexa`, { method: 'POST', body: '{}' })).status, 400);
  assert.match(await (await fetch(`${base}/vincular`)).text(), /mimensajero:/);
});

test('lee y responde de punta a punta', async () => {
  const tel = await telefono();
  await tel.mensaje('m1', 'chatAna', 'Ana ❤️', '¿ya vienes?');
  await tel.mensaje('m1', 'chatAna', 'Ana ❤️', '¿ya vienes?'); // reenvío
  await tel.mensaje('m2', 'g', 'Luis en el grupo Fut', 'hoy no', { grupo: true });

  const di = sesionAlexa();
  assert.match((await di('LeerMensajesIntent')).voz, /PIN/);
  let r = await di('PinIntent', { pin: '4821' });
  assert.match(r.voz, /Ana.* dice: ¿ya vienes\?.*Luis en el grupo Fut dice: hoy no.*Eso es todo/);
  assert.deepEqual(r.directivas[0].types[0].values, [{ name: { value: 'ana' } }]);

  r = await di('EnviarMensajeIntent', { contacto: 'ana', mensaje: 'llego en diez' });
  assert.match(r.voz, /¿Lo envío\?/);
  assert.equal(tel.recibidos.length, 0);
  assert.match((await di('AMAZON.YesIntent')).voz, /Enviado a Ana/);
  assert.equal(tel.recibidos.length, 1);
  assert.equal(tel.recibidos[0].chat, 'chatAna');
  assert.equal(tel.recibidos[0].texto, 'Llego en diez');
  assert.ok(tel.recibidos[0].vence > Date.now());
  assert.match((await di('EnviarMensajeIntent', { contacto: 'Pedro' })).voz, /No veo a Pedro/);
  await tel.cerrar();
});

test('escribe desde cero a un contacto de la agenda', async () => {
  const tel = await telefono({ agenda: (d) => (d === 'Rosa' ? [{ contacto: '7', nombre: 'Rosa' }] : []) });
  tel.ws.send(JSON.stringify({ tipo: 'estado', chats: [], agenda: true }));
  await tel.enviar({ tipo: 'leido', id: 'a1', chat: 'x' });
  const di = sesionAlexa();
  await di('DecirleIntent', { contacto: 'Rosa', recado: 'ya voy' });
  assert.match((await di('PinIntent', { pin: '4821' })).voz, /Para Rosa: Ya voy.*listo en tu teléfono/);
  assert.match((await di('AMAZON.YesIntent')).voz, /Toca el aviso/);
  const { tipo, contacto, texto } = tel.recibidos[0];
  assert.deepEqual({ tipo, contacto, texto }, { tipo: 'preparar', contacto: '7', texto: 'Ya voy' });
  await tel.cerrar();
});

test('aprende que "mi mamá" es otro nombre y no lo olvida', async () => {
  const gaby = { contacto: '9', nombre: 'Amor Gaby de Mi Vida ❤️' };
  const tel = await telefono({ agenda: (d) => (/gaby/i.test(d) ? [gaby] : []) });
  tel.ws.send(JSON.stringify({ tipo: 'estado', chats: [], agenda: true }));
  await tel.enviar({ tipo: 'leido', id: 'g1', chat: 'x' });
  let di = sesionAlexa();
  await di('DecirleIntent', { contacto: 'mi mamá', recado: 'ya voy' });
  let r = await di('PinIntent', { pin: '4821' });
  assert.match(r.voz, /No encontré a mi mamá en tu teléfono.*Con qué nombre/);
  assert.equal(r.directivas[0].updatedIntent.slots.mensaje.value, 'ya voy');
  assert.match((await di('EnviarMensajeIntent', { contacto: 'Gaby', mensaje: 'ya voy' })).voz, /Para Amor Gaby/);
  assert.match((await di('AMAZON.YesIntent')).voz, /Quieres que mama sea Amor Gaby/);
  assert.match((await di('AMAZON.YesIntent')).voz, /Cuando digas mama/);
  di = sesionAlexa();
  await di('DecirleIntent', { contacto: 'a mi mamá', recado: 'hola' });
  assert.match((await di('PinIntent', { pin: '4821' })).voz, /Para Amor Gaby.*: Hola/);
  assert.match((await di('ApodoIntent', { contacto: 'jefa', apodo: 'Gaby' })).voz, /Cuando digas jefa, será Amor Gaby/);
  await tel.cerrar();
});

test('con dos chats del mismo nombre responde al último leído', async () => {
  const tel = await telefono();
  await tel.mensaje('d1', 'luis1', 'Luis', 'uno');
  await tel.mensaje('d2', 'luis2', 'Luis', 'dos');
  const di = sesionAlexa();
  await di('LeerMensajesIntent');
  await di('PinIntent', { pin: '4821' });
  const r = await di('ResponderIntent');
  assert.equal(r.directivas[0].slotToElicit, 'mensaje');
  await di('EnviarMensajeIntent', { contacto: 'Luis', mensaje: 'va' });
  await di('AMAZON.YesIntent');
  assert.equal(tel.recibidos[0].chat, 'luis2');
  await tel.cerrar();
});

test('leer en WhatsApp quita el mensaje; el estado define a quién responder', async () => {
  const tel = await telefono();
  await tel.mensaje('l1', 'chatEva', 'Eva', 'hola');
  await tel.enviar({ tipo: 'leido', id: 'l2', chat: 'chatEva' });
  tel.ws.send(JSON.stringify({ tipo: 'estado', chats: [{ chat: 'chatEva', nombre: 'Eva' }] }));
  await tel.enviar({ tipo: 'leido', id: 'l3', chat: 'x' }); // espera a que se procese lo anterior
  const di = sesionAlexa();
  await di('LeerMensajesIntent');
  assert.match((await di('PinIntent', { pin: '4821' })).voz, /No tienes mensajes nuevos/);
  assert.match((await di('EnviarMensajeIntent', { contacto: 'Ana' })).voz, /No veo a Ana/);
  assert.match((await di('EnviarMensajeIntent', { contacto: 'Eva' })).voz, /Qué le digo a Eva/);
  await tel.cerrar();
});

test('avisa si el teléfono falla o no está', async () => {
  const tel = await telefono({ alResponder: () => ({ ok: false, error: 'sin_accion' }) });
  await tel.mensaje('f1', 'chatAna', 'Ana', 'x');
  const di = sesionAlexa();
  await di('LeerMensajesIntent');
  await di('PinIntent', { pin: '4821' });
  await di('EnviarMensajeIntent', { contacto: 'Ana', mensaje: 'a' });
  assert.match((await di('AMAZON.YesIntent')).voz, /No pude enviar/);
  await tel.cerrar();
  await di('EnviarMensajeIntent', { contacto: 'Ana', mensaje: 'a' });
  assert.match((await di('AMAZON.YesIntent')).voz, /No pude enviar/);
});

test('un segundo teléfono reemplaza al primero', async () => {
  const uno = await telefono();
  const cierre = new Promise((r) => uno.ws.once('close', r));
  const dos = await telefono();
  assert.equal(await cierre, 4000);
  await dos.cerrar();
});

test('cinco PIN fallidos bloquean', async () => {
  for (let i = 0; i < 5; i++) await sesionAlexa()('PinIntent', { pin: '1111' });
  assert.match((await sesionAlexa()('PinIntent', { pin: '4821' })).voz, /Demasiados/);
});

// --- Firma ------------------------------------------------------------------

function certificados(san) {
  const o = (...args) => execFileSync('openssl', args, { cwd: dir, stdio: 'pipe' });
  o('req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-keyout', 'ca.key', '-out', 'ca.pem', '-subj', '/CN=CA', '-days', '2');
  o('req', '-newkey', 'rsa:2048', '-nodes', '-keyout', 'h.key', '-out', 'h.csr', '-subj', '/CN=hoja');
  writeFileSync(join(dir, 'ext'), `subjectAltName=DNS:${san}`);
  o('x509', '-req', '-in', 'h.csr', '-CA', 'ca.pem', '-CAkey', 'ca.key', '-CAcreateserial', '-days', '2', '-extfile', 'ext', '-out', 'h.pem');
  const leer = (f) => readFileSync(join(dir, f), 'utf8');
  return { pem: leer('h.pem') + leer('ca.pem'), hoja: leer('h.pem'), llave: leer('h.key'), ca: leer('ca.pem') };
}
let serie = 0;
const pedido = (c, cuerpo = JSON.stringify({ request: { timestamp: new Date().toISOString() } })) => ({
  cuerpo,
  pem: c.pem,
  cabeceras: {
    'signature-256': createSign('RSA-SHA256').update(cuerpo).sign(c.llave, 'base64'),
    signaturecertchainurl: `https://s3.amazonaws.com/echo.api/c${serie++}.pem`,
  },
});

test('verifica la firma en Node y en el motor de Cloudflare', async () => {
  const c = certificados('echo-api.amazon.com');
  const otra = certificados('echo-api.amazon.com');
  const viejo = JSON.stringify({ request: { timestamp: new Date(Date.now() - 200_000).toISOString() } });
  const casos = [
    [pedido(c), 'ok'],
    [{ ...pedido(c), cuerpo: '{"request":{}}' }, /firma no coincide/],
    [{ ...pedido(c), pem: c.hoja + otra.ca }, /cadena/],
    [pedido(c, viejo), /fuera de hora/],
    [pedido(certificados('malo.example.com')), /otro dominio/],
  ];
  for (const [p, esperado] of casos) {
    const local = await verificarPeticion(p.cuerpo, new Headers(p.cabeceras), {
      fetchFn: async () => new Response(p.pem),
    }).then(() => 'ok', (e) => e.message);
    const nube = await (await fetch(`${base}/prueba/firma`, { method: 'POST', body: JSON.stringify(p) })).text();
    for (const r of [local, nube]) {
      if (esperado === 'ok') assert.equal(r, 'ok');
      else assert.match(r, esperado);
    }
  }
});

test('solo acepta certificados del bucket de Amazon', () => {
  assert.ok(urlCertificado('https://s3.amazonaws.com:443/echo.api/../echo.api/x.pem'));
  for (const u of [
    'http://s3.amazonaws.com/echo.api/x.pem',
    'https://s3.amazonaws.com/otro/x.pem',
    'https://s3.amazonaws.com/echo.api/../otro/x.pem',
    'https://s3.amazonaws.com:563/echo.api/x.pem',
    'https://s3.amazonaws.com.malo.com/echo.api/x.pem',
    'https://a@s3.amazonaws.com/echo.api/x.pem',
  ]) assert.throws(() => urlCertificado(u), u);
});
