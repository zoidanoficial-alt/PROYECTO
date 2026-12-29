import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { Bandeja } from '../src/bandeja.js';
import { Contactos } from '../src/contactos.js';
import { crearSkill } from '../src/skill.js';

const ID = 'amzn1.ask.skill.00000000-0000-0000-0000-000000000000';

function montar({ pin = null, enviar } = {}) {
  const enviados = [];
  const contactos = new Contactos([
    { nombre: 'Ana', telefono: '5215512345678', alias: ['Anita'] },
    { nombre: 'Luis Pérez', telefono: '5215500000001' },
    { nombre: 'Luis Gómez', telefono: '5215500000002' },
  ]);
  const bandeja = new Bandeja();
  const whatsapp = {
    conectado: true,
    enviar: enviar ?? (async (c, t) => void enviados.push([c.nombre, t])),
  };
  const reloj = { t: 0 };
  const skill = crearSkill({ skillId: ID, pin, contactos, bandeja, whatsapp, ahora: () => reloj.t });
  const nuevaSesion = () => {
    let attributes = {};
    return async (nombre, slots = {}, appId = ID) => {
      const r = await skill.invoke({
        version: '1.0',
        session: { new: false, sessionId: 's', application: { applicationId: appId }, attributes },
        context: { System: { application: { applicationId: appId }, user: { userId: 'u' } } },
        request:
          nombre === 'Launch'
            ? { type: 'LaunchRequest', requestId: 'r', locale: 'es-MX' }
            : {
                type: 'IntentRequest',
                requestId: 'r',
                locale: 'es-MX',
                intent: {
                  name: nombre,
                  slots: Object.fromEntries(
                    Object.entries(slots).map(([name, value]) => [name, { name, value }]),
                  ),
                },
              },
      });
      attributes = r.sessionAttributes ?? {};
      return {
        voz: r.response.outputSpeech.ssml,
        fin: r.response.shouldEndSession,
        dir: r.response.directives?.[0],
      };
    };
  };
  let n = 0;
  const llega = (nombre, texto, chat = '525512345678') =>
    bandeja.agregar({ id: String(n++), chat, nombre, texto, grupo: false });
  return { di: nuevaSesion(), nuevaSesion, enviados, bandeja, llega, reloj };
}

test('lee en lotes de tres y sigue al decir sí', async () => {
  const { di, llega, bandeja } = montar();
  for (const t of ['uno', 'dos', 'tres', 'cuatro']) llega('Ana', t);
  assert.match((await di('Launch')).voz, /4 mensajes nuevos/);
  const a = await di('LeerMensajesIntent');
  assert.match(a.voz, /Ana dice: uno.*También: dos.*tres.*Quedan 1/);
  assert.doesNotMatch(a.voz, /cuatro/);
  assert.match((await di('AMAZON.YesIntent')).voz, /cuatro.*Eso es todo/);
  assert.equal(bandeja.listar().length, 0);
});

test('al abrir ofrece leer, y basta con decir sí', async () => {
  const { di, llega } = montar({ pin: '4821' });
  llega('Ana', 'hola');
  await di('Launch');
  assert.match((await di('PinIntent', { pin: '4821' })).voz, /un mensaje nuevo. ¿Te lo leo\?/);
  assert.match((await di('AMAZON.YesIntent')).voz, /Ana dice: hola/);
});

test('envía solo tras confirmar, y una sola vez', async () => {
  const { di, enviados } = montar();
  let r = await di('EnviarMensajeIntent');
  assert.equal(r.dir.slotToElicit, 'contacto');
  r = await di('EnviarMensajeIntent', { contacto: 'anita' });
  assert.equal(r.dir.slotToElicit, 'mensaje');
  assert.equal(r.dir.updatedIntent.slots.contacto.value, 'Ana');
  r = await di('EnviarMensajeIntent', { contacto: 'Ana', mensaje: 'llego en diez minutos' });
  assert.match(r.voz, /Para Ana: Llego en diez minutos. ¿Lo envío\?/);
  assert.deepEqual(enviados, []);
  assert.match((await di('AMAZON.YesIntent')).voz, /Enviado a Ana/);
  await di('AMAZON.YesIntent');
  assert.deepEqual(enviados, [['Ana', 'Llego en diez minutos']]);
});

test('decir no, o cambiar de tema, cancela el envío', async () => {
  const { di, enviados } = montar();
  await di('EnviarMensajeIntent', { contacto: 'Ana', mensaje: 'x' });
  await di('AMAZON.NoIntent');
  await di('AMAZON.YesIntent');
  await di('EnviarMensajeIntent', { contacto: 'Ana', mensaje: 'x' });
  await di('LeerMensajesIntent');
  await di('AMAZON.YesIntent');
  assert.deepEqual(enviados, []);
});

test('contacto ambiguo o desconocido vuelve a preguntar', async () => {
  const { di } = montar();
  let r = await di('EnviarMensajeIntent', { contacto: 'Luis' });
  assert.match(r.voz, /Luis Pérez, o Luis Gómez/);
  assert.equal(r.dir.slotToElicit, 'contacto');
  r = await di('EnviarMensajeIntent', { contacto: 'Pedro' });
  assert.match(r.voz, /No tengo a Pedro/);
});

test('responder usa el último chat leído y exige contacto autorizado', async () => {
  const { di, llega } = montar();
  llega('Ana', 'hola');
  await di('LeerMensajesIntent');
  const r = await di('ResponderIntent');
  assert.equal(r.dir.slotToElicit, 'mensaje');
  assert.equal(r.dir.updatedIntent.name, 'EnviarMensajeIntent');
  llega('Extraño', 'hola', '14155550000');
  await di('LeerMensajesIntent');
  assert.match((await di('ResponderIntent')).voz, /no está en tus contactos/);
});

test('filtra por persona, aunque no esté en contactos', async () => {
  const { di, llega, bandeja } = montar();
  llega('Ana', 'de ana');
  llega('Taller Ruiz', 'su coche está listo', '14155550000');
  const r = await di('LeerDeContactoIntent', { contacto: 'taller' });
  assert.match(r.voz, /coche/);
  assert.doesNotMatch(r.voz, /de ana/);
  assert.equal(bandeja.listar().length, 1);
  assert.match((await di('LeerDeContactoIntent', { contacto: 'Luis' })).voz, /No tienes/);
});

test('el PIN protege todo y luego retoma lo pedido', async () => {
  const { di, llega } = montar({ pin: '4821' });
  llega('Ana', 'secreto');
  for (const i of ['Launch', 'AMAZON.YesIntent', 'AMAZON.RepeatIntent', 'LeerMensajesIntent']) {
    const { voz } = await di(i);
    assert.match(voz, /PIN/);
    assert.doesNotMatch(voz, /secreto|mensaje/);
  }
  assert.match((await di('PinIntent', { pin: '1111' })).voz, /no es correcto/);
  assert.match((await di('PinIntent', { pin: '4821' })).voz, /secreto/);
});

test('cinco fallos bloquean incluso en otra sesión, y luego expira', async () => {
  const { nuevaSesion, reloj } = montar({ pin: '4821' });
  for (let i = 0; i < 5; i++) await nuevaSesion()('PinIntent', { pin: '1111' });
  const r = await nuevaSesion()('PinIntent', { pin: '4821' });
  assert.match(r.voz, /Demasiados/);
  assert.equal(r.fin, true);
  reloj.t += 11 * 60_000;
  assert.match((await nuevaSesion()('PinIntent', { pin: '4821' })).voz, /No tienes mensajes/);
});

test('escapa SSML y resume enlaces', async () => {
  const { di, llega } = montar();
  llega('Ana', '</speak><audio src="x"/> & mira https://a.b/c?d=1');
  const { voz } = await di('LeerMensajesIntent');
  assert.doesNotMatch(voz, /<audio|https/);
  assert.match(voz, /&lt;audio.*&amp; mira un enlace/);
});

test('si WhatsApp falla, no dice que se envió', async () => {
  const { di } = montar({ enviar: async () => Promise.reject(new Error('caído')) });
  await di('EnviarMensajeIntent', { contacto: 'Ana', mensaje: 'x' });
  assert.match((await di('AMAZON.YesIntent')).voz, /No pude enviar/);
});

test('rechaza peticiones de otra skill', async () => {
  const { di } = montar();
  await assert.rejects(di('Launch', {}, 'amzn1.ask.skill.otra'));
});

test('el modelo declara los intents y slots que usa el código', () => {
  const { languageModel: lm, dialog } = JSON.parse(
    readFileSync(new URL('../modelo/es-MX.json', import.meta.url), 'utf8'),
  ).interactionModel;
  const codigo = readFileSync(new URL('../src/skill.js', import.meta.url), 'utf8');
  const usados = new Set(codigo.match(/(?<=')(?:AMAZON\.)?\w+Intent(?=')/g));
  const declarados = new Set(lm.intents.map((i) => i.name));
  for (const i of usados) assert.ok(declarados.has(i), i);
  for (const d of dialog.intents) assert.ok(declarados.has(d.name));
});

test('en una sola frase, y se puede corregir antes de enviar', async () => {
  const { di, enviados } = montar();
  assert.match((await di('DecirleIntent', { contacto: 'Ana', recado: 'ya voy' })).voz, /Para Ana: Ya voy\. ¿Lo envío\?/);
  const r = await di('CambiarMensajeIntent');
  assert.equal(r.dir.slotToElicit, 'mensaje');
  assert.equal(r.dir.updatedIntent.slots.contacto.value, 'Ana');
  await di('EnviarMensajeIntent', { contacto: 'Ana', mensaje: 'llego tarde' });
  await di('ResponderIntent', { mensaje: 'no llego' }); // "no, dile que no llego"
  assert.match((await di('AMAZON.YesIntent')).voz, /Enviado a Ana/);
  await di('AMAZON.YesIntent');
  assert.deepEqual(enviados, [['Ana', 'No llego']]);
});

test('conserva lo dictado mientras aclara a quién, y entiende nombres parecidos', async () => {
  const { di } = montar();
  const r = await di('DecirleIntent', { contacto: 'Luis', recado: 'ya voy' });
  assert.match(r.voz, /Tengo varios/);
  assert.equal(r.dir.updatedIntent.slots.mensaje.value, 'ya voy');
  assert.match((await di('DecirleIntent', { contacto: 'Luiz Peres', recado: 'ya voy' })).voz, /Para Luis Pérez/);
  assert.match((await di('DecirleIntent', { contacto: 'Pedro', recado: 'x' })).voz, /No tengo a Pedro/);
});

test('tras leer, "responde que..." contesta a esa persona', async () => {
  const { di, llega, enviados } = montar();
  llega('Ana', 'hola', '5215512345678');
  await di('LeerMensajesIntent');
  assert.match((await di('ResponderIntent', { mensaje: 'ya voy' })).voz, /Para Ana: Ya voy/);
  await di('AMAZON.YesIntent');
  assert.deepEqual(enviados, [['Ana', 'Ya voy']]);
});

test('el modelo de voz cumple las reglas de Alexa', () => {
  const { languageModel: lm, dialog } = JSON.parse(
    readFileSync(new URL('../modelo/es-MX.json', import.meta.url), 'utf8'),
  ).interactionModel;
  const vistos = new Set();
  for (const i of lm.intents) {
    const tipos = Object.fromEntries((i.slots ?? []).map((s) => [s.name, s.type]));
    for (const s of i.samples) {
      assert.ok(!vistos.has(s), `repetida: ${s}`);
      vistos.add(s);
      assert.match(s, /^[\p{L}' {}]+$/u);
      const usados = [...s.matchAll(/\{(\w+)\}/g)].map((x) => x[1]);
      for (const u of usados) assert.ok(tipos[u], `${i.name}: falta ${u}`);
      if (usados.some((u) => tipos[u] === 'AMAZON.SearchQuery')) {
        assert.equal(usados.length, 1, `SearchQuery va solo: ${s}`);
        assert.notEqual(s, `{${usados[0]}}`);
      }
    }
    for (const t of Object.values(tipos)) {
      assert.ok(t.startsWith('AMAZON.') || lm.types.some((x) => x.name === t), `falta el tipo ${t}`);
    }
  }
  for (const d of dialog.intents) {
    const i = lm.intents.find((x) => x.name === d.name);
    assert.deepEqual(d.slots.map((s) => s.name), i.slots.map((s) => s.name));
  }
});

test('dicta por partes hasta 500 letras', async () => {
  const { di, enviados } = montar();
  assert.match((await di('AgregarMensajeIntent', { mensaje: 'x' })).voz, /No hay ningún mensaje/);
  await di('DecirleIntent', { contacto: 'Ana', recado: 'ya voy' });
  assert.match((await di('AgregarMensajeIntent', { mensaje: 'compra pan' })).voz, /Agregué: compra pan\. ¿Lo envío\?/);
  assert.match((await di('AgregarMensajeIntent')).voz, /Qué le agrego/);
  await di('EnviarMensajeIntent', { contacto: 'Ana', mensaje: 'a'.repeat(400) });
  assert.match((await di('AgregarMensajeIntent', { mensaje: 'b'.repeat(90) })).voz, /Ya no cabe/);
  await di('AMAZON.YesIntent');
  assert.deepEqual(enviados, [['Ana', `Ya voy. Compra pan. A${'a'.repeat(399)}`]]);

  const largo = 'c'.repeat(500);
  assert.ok((await di('DecirleIntent', { contacto: 'Ana', recado: largo })).voz.includes(largo.slice(1)));
  assert.match((await di('DecirleIntent', { contacto: 'Ana', recado: `${largo}c` })).voz, /Es muy largo/);
});
