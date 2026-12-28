import makeWASocket, {
  DisconnectReason,
  generateMessageIDV2,
  isJidGroup,
  isLidUser,
  jidNormalizedUser,
  normalizeMessageContent,
  useMultiFileAuthState,
} from 'baileys';
import pino from 'pino';
import qrcode from 'qrcode-terminal';
import { claveTelefono } from './contactos.js';

const UN_DIA_S = 24 * 60 * 60;

/** Texto que Alexa puede leer, o null si no es un mensaje (reacción, borrado...). */
export function textoDe(contenido) {
  const m = normalizeMessageContent(contenido);
  if (!m) return null;
  const conPie = (tipo, pie) => (pie ? `${tipo} que dice: ${pie}` : tipo);
  if (m.conversation) return m.conversation;
  if (m.extendedTextMessage?.text) return m.extendedTextMessage.text;
  if (m.imageMessage) return conPie('una foto', m.imageMessage.caption);
  if (m.videoMessage) return conPie('un video', m.videoMessage.caption);
  if (m.audioMessage) return m.audioMessage.ptt ? 'una nota de voz' : 'un audio';
  if (m.documentMessage) return conPie('un documento', m.documentMessage.caption);
  if (m.stickerMessage) return 'un sticker';
  if (m.locationMessage || m.liveLocationMessage) return 'una ubicación';
  if (m.contactMessage || m.contactsArrayMessage) return 'un contacto';
  return null;
}

export class WhatsApp {
  constructor({ rutaAuth, bandeja, contactos, incluirGrupos, numero, anunciar, avisar }) {
    Object.assign(this, { rutaAuth, bandeja, contactos, incluirGrupos, numero, anunciar, avisar });
    this.conectado = false;
    this.sock = null;
    this.grupos = new Map();
    this.intentos = 0;
    this.enviados = new Set();
  }

  async iniciar() {
    const { state, saveCreds } = await useMultiFileAuthState(this.rutaAuth);
    const sock = makeWASocket({
      auth: state,
      logger: pino({ level: 'silent' }),
      markOnlineOnConnect: false, // para que el teléfono siga recibiendo notificaciones
      syncFullHistory: false,
    });
    this.sock = sock;
    let codigoPedido = false;

    sock.ev.on('creds.update', saveCreds);

    sock.ev.on('connection.update', async ({ connection, lastDisconnect, qr }) => {
      if (qr && this.numero) {
        if (codigoPedido) return;
        codigoPedido = true;
        try {
          const codigo = await sock.requestPairingCode(this.numero);
          console.log(`\nWhatsApp > Dispositivos vinculados > Vincular con número de teléfono`);
          console.log(`Código: ${codigo}\n`);
        } catch (e) {
          console.error('No pude pedir el código de vinculación:', e.message);
        }
      } else if (qr) {
        console.log('\nWhatsApp > Dispositivos vinculados > Vincular dispositivo, y escanea:\n');
        qrcode.generate(qr, { small: true });
      }
      if (connection === 'open') {
        this.conectado = true;
        this.intentos = 0;
        console.log('WhatsApp conectado.');
      }
      if (connection === 'close') {
        this.conectado = false;
        this.#alCerrar(lastDisconnect?.error?.output?.statusCode);
      }
    });

    sock.ev.on('messages.upsert', async ({ messages, type }) => {
      for (const msg of messages) {
        try {
          await this.recibir(msg, type);
        } catch (e) {
          console.error('No pude procesar un mensaje:', e.message);
        }
      }
    });

    // unreadCount 0: el chat se abrió en el teléfono.
    sock.ev.on('chats.update', async (chats) => {
      for (const c of chats) {
        if (c.id && c.unreadCount === 0) this.bandeja.limpiarChat(await this.#idChat(c.id));
      }
    });
  }

  #alCerrar(codigo) {
    if (codigo === DisconnectReason.loggedOut) {
      console.error(`Sesión cerrada desde WhatsApp. Borra ${this.rutaAuth} y vuelve a vincular.`);
      return;
    }
    if (codigo === DisconnectReason.connectionReplaced) {
      console.error('Otra copia de este programa usa la misma sesión. Cierra una y reinicia.');
      return;
    }
    const espera =
      codigo === DisconnectReason.restartRequired ? 0 : Math.min(60_000, 2000 * 2 ** this.intentos++);
    console.log(`WhatsApp desconectado (${codigo ?? 'sin código'}). Reintento en ${espera / 1000}s.`);
    setTimeout(() => {
      this.iniciar().catch((e) => {
        console.error('Falló la reconexión:', e.message);
        this.#alCerrar();
      });
    }, espera);
  }

  /** Identificador estable del chat: teléfono para personas, JID para grupos. */
  async #idChat(jid, alternativo) {
    if (isJidGroup(jid)) return jid;
    let pn = jid;
    if (isLidUser(jid)) {
      pn =
        alternativo ??
        (await this.sock?.signalRepository?.lidMapping?.getPNForLID(jid).catch(() => null));
    }
    return pn ? claveTelefono(pn) : jidNormalizedUser(jid);
  }

  async recibir(msg, tipo) {
    const { key } = msg;
    const jid = key?.remoteJid;
    const grupo = Boolean(isJidGroup(jid));
    const persona = /@(s\.whatsapp\.net|lid)$/.test(jid ?? '');
    if (!grupo && !persona) return; // estados, canales, difusiones

    const chat = await this.#idChat(jid, key.remoteJidAlt);
    if (key.fromMe) {
      // Lo mandó esta skill: no significa que hayas leído lo pendiente.
      if (this.enviados.delete(key.id)) return;
      this.bandeja.limpiarChat(chat); // ya contestaste, así que ya lo leíste
      return;
    }
    if (grupo && !this.incluirGrupos) return;

    // "append" trae lo que llegó con el servidor apagado; ignora lo viejo.
    const edad = Date.now() / 1000 - Number(msg.messageTimestamp ?? 0);
    if (tipo !== 'notify' && edad > UN_DIA_S) return;

    const texto = textoDe(msg.message);
    if (!texto) return;

    const autor = grupo ? await this.#idChat(key.participant ?? '', key.participantAlt) : chat;
    const contacto = this.contactos.porTelefono(autor);
    let nombre = contacto?.nombre ?? msg.pushName ?? 'un número desconocido';
    if (grupo) nombre = `${nombre} en el grupo ${await this.#nombreGrupo(jid)}`;

    const nuevo = this.bandeja.agregar({ id: key.id, chat, nombre, texto, grupo });
    if (nuevo && tipo === 'notify' && (contacto || this.anunciar === 'todos')) {
      this.avisar({ chat, nombre });
    }
  }

  async #nombreGrupo(jid) {
    if (!this.grupos.has(jid)) {
      const datos = await this.sock.groupMetadata(jid).catch(() => null);
      if (!datos?.subject) return 'sin nombre';
      this.grupos.set(jid, datos.subject);
    }
    return this.grupos.get(jid);
  }

  /** Solo acepta contactos de contactos.json; nunca un número arbitrario. */
  async enviar(contacto, texto) {
    if (!this.conectado) throw new Error('WhatsApp no está conectado');
    if (!this.contactos.lista.includes(contacto)) throw new Error('Contacto no autorizado');
    // WhatsApp decide el JID real (en México puede ser 52... o 521...).
    const [cuenta] = (await this.sock.onWhatsApp(contacto.telefono)) ?? [];
    if (!cuenta?.exists) throw new Error('Ese número no tiene WhatsApp');
    const messageId = generateMessageIDV2(this.sock.user?.id);
    this.enviados.add(messageId);
    await this.sock.sendMessage(cuenta.jid, { text: texto }, { messageId });
  }
}
