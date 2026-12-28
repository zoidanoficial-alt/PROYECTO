import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { almacenArchivo } from '../src/archivo.js';
import { crearAvisador } from '../src/avisos.js';
import { Bandeja } from '../src/bandeja.js';
import { Contactos } from '../src/contactos.js';
import { crearServidor } from '../src/servidor.js';
import { crearSkill } from '../src/skill.js';
import { WhatsApp, textoDe } from '../src/whatsapp.js';

const contactos = new Contactos([{ nombre: 'Ana', telefono: '5215512345678' }]);
const ahora = () => Math.floor(Date.now() / 1000);
let n = 0;
const msg = (jid, texto, key = {}) => ({
  key: { remoteJid: jid, id: `m${n++}`, fromMe: false, ...key },
  message: { conversation: texto },
  messageTimestamp: ahora(),
  pushName: 'Perfil',
});

function montar(opciones = {}) {
  const avisos = [];
  const bandeja = new Bandeja();
  const wa = new WhatsApp({
    bandeja,
    contactos,
    incluirGrupos: false,
    anunciar: 'contactos',
    avisar: (a) => avisos.push(a.nombre),
    ...opciones,
  });
  return { wa, bandeja, avisos };
}

test('identifica al contacto con 52, 521 o LID', async () => {
  const { wa, bandeja, avisos } = montar();
  await wa.recibir(msg('525512345678@s.whatsapp.net', 'a'), 'notify');
  await wa.recibir(msg('5215512345678@s.whatsapp.net', 'b'), 'notify');
  await wa.recibir(
    msg('999@lid', 'c', { remoteJidAlt: '5215512345678@s.whatsapp.net' }),
    'notify',
  );
  wa.sock = {
    signalRepository: {
      lidMapping: { getPNForLID: async () => '5215512345678:0@s.whatsapp.net' },
    },
  };
  await wa.recibir(msg('999@lid', 'd'), 'notify');
  assert.deepEqual(bandeja.listar().map((m) => m.nombre), ['Ana', 'Ana', 'Ana', 'Ana']);
  assert.equal(new Set(bandeja.listar().map((m) => m.chat)).size, 1);
  assert.equal(avisos.length, 4);
});

test('ignora estados, grupos, reacciones, repetidos y mensajes viejos', async () => {
  const { wa, bandeja, avisos } = montar();
  await wa.recibir(msg('status@broadcast', 'x'), 'notify');
  await wa.recibir(msg('123@newsletter', 'x'), 'notify');
  await wa.recibir(msg('123@g.us', 'x', { participant: '1@lid' }), 'notify');
  await wa.recibir(
    { ...msg('1@s.whatsapp.net', ''), message: { reactionMessage: { text: '👍' } } },
    'notify',
  );
  await wa.recibir({ ...msg('1@s.whatsapp.net', 'x'), messageTimestamp: 1000 }, 'append');
  assert.equal(bandeja.listar().length, 0);
  const m = msg('14155550000@s.whatsapp.net', 'hola');
  await wa.recibir(m, 'append');
  await wa.recibir(m, 'notify');
  assert.equal(bandeja.listar().length, 1);
  assert.deepEqual(avisos, []); // no es contacto
});

test('contestar desde el teléfono limpia el chat; enviar por la skill no', async () => {
  const { wa, bandeja } = montar();
  const jid = '5215512345678@s.whatsapp.net';
  await wa.recibir(msg(jid, 'pendiente'), 'notify');
  let enviado;
  wa.conectado = true;
  wa.sock = {
    onWhatsApp: async () => [{ jid, exists: true }],
    sendMessage: async (j, c, o) => (enviado = { j, c, o }),
  };
  await wa.enviar(contactos.lista[0], 'hola');
  assert.equal(enviado.j, jid);
  assert.equal(enviado.c.text, 'hola');
  await wa.recibir(msg(jid, 'hola', { fromMe: true, id: enviado.o.messageId }), 'append');
  assert.equal(bandeja.listar().length, 1);
  await wa.recibir(msg(jid, 'otro', { fromMe: true }), 'append');
  assert.equal(bandeja.listar().length, 0);
  await assert.rejects(wa.enviar({ nombre: 'X', telefono: '1' }, 'x'), /no autorizado/);
});

test('describe los adjuntos', () => {
  assert.equal(textoDe({ imageMessage: { caption: 'mira' } }), 'una foto que dice: mira');
  assert.equal(textoDe({ audioMessage: { ptt: true } }), 'una nota de voz');
  assert.equal(
    textoDe({ ephemeralMessage: { message: { conversation: 'temporal' } } }),
    'temporal',
  );
});

test('la bandeja sobrevive a un reinicio', () => {
  const dir = mkdtempSync(join(tmpdir(), 'bandeja-'));
  try {
    const ruta = join(dir, 'x', 'b.json');
    const m = { id: '1', chat: 'c', nombre: 'Ana', texto: 'hola' };
    new Bandeja(almacenArchivo(ruta)).agregar(m);
    const otra = new Bandeja(almacenArchivo(ruta));
    assert.deepEqual(otra.listar(), [m]);
    assert.equal(otra.agregar(m), false);
  } finally {
    rmSync(dir, { recursive: true });
  }
});

test('el aviso agrupa ráfagas y no incluye el texto', async () => {
  const cuerpos = [];
  const reloj = { t: 0 };
  const avisar = crearAvisador({
    token: 't',
    device: 'd',
    ahora: () => reloj.t,
    fetchFn: async (_u, o) => (cuerpos.push(JSON.parse(o.body)), { ok: true }),
  });
  await avisar({ chat: 'c', nombre: 'Ana', texto: 'secreto' });
  await avisar({ chat: 'c', nombre: 'Ana' });
  reloj.t += 61_000;
  await avisar({ chat: 'c', nombre: 'Ana' });
  assert.equal(cuerpos.length, 2);
  assert.deepEqual(cuerpos[0], { token: 't', device: 'd', speech: 'Mensaje nuevo de Ana' });
});

test('el servidor rechaza peticiones sin firma de Amazon', async () => {
  const skill = crearSkill({
    skillId: 'amzn1.ask.skill.x',
    contactos,
    bandeja: new Bandeja(),
    whatsapp: {},
  });
  const srv = crearServidor(skill).listen(0, '127.0.0.1');
  await new Promise((r) => srv.once('listening', r));
  try {
    const base = `http://127.0.0.1:${srv.address().port}`;
    assert.equal(await (await fetch(`${base}/salud`)).text(), 'ok');
    const r = await fetch(`${base}/alexa`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ request: { type: 'LaunchRequest', timestamp: new Date() } }),
    });
    assert.equal(r.status, 400);
  } finally {
    srv.close();
  }
});
