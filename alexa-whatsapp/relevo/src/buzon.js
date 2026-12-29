import { DurableObject } from 'cloudflare:workers';
import { crearAvisador } from '../../src/avisos.js';
import { Bandeja } from '../../src/bandeja.js';
import { limpiar } from '../../src/contactos.js';
import { crearSkill } from '../../src/skill.js';
import { Chats } from './chats.js';

// El teléfono descarta una respuesta que le llegue más tarde que esto, para que
// un mensaje dado por perdido no salga por sorpresa al volver la señal.
const VIGENCIA_MS = 15_000;
const BUSCAR_MS = 2_500; // Alexa corta a los 8 s

const TEXTOS = {
  sinPermiso: 'Ya no puedo responder a ese chat desde la notificación.',
  desconectado: 'Ojo: tu teléfono no está conectado.',
};

const texto = (v, max) => (typeof v === 'string' ? v.slice(0, max) : '');

/** Un único objeto con todo el estado: bandeja, chats, PIN y el teléfono conectado. */
export class Buzon extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    ctx.storage.sql.exec('CREATE TABLE IF NOT EXISTS datos (clave TEXT PRIMARY KEY, valor TEXT NOT NULL)');
    this.bandeja = new Bandeja({
      cargar: () => this.#leer('bandeja'),
      guardar: (d) => this.#escribir('bandeja', d),
    });
    this.chats = new Chats(this.#leer('chats') ?? []);
    this.candado = this.#leer('candado') ?? { fallos: 0, bloqueadoHasta: 0 };
    this.apodos = this.#leer('apodos') ?? {};
    this.esperas = new Map();
    this.avisar = crearAvisador({ token: env.VOICEMONKEY_TOKEN, device: env.VOICEMONKEY_DEVICE });
    const buzon = this;
    this.skill = crearSkill({
      skillId: env.ALEXA_SKILL_ID,
      pin: env.PIN,
      contactos: {
        buscar: (dicho) => this.chats.buscar(dicho),
        porTelefono: (chat) => this.chats.porTelefono(chat),
        buscarAgenda: (dicho) => this.#buscarAgenda(dicho),
      },
      bandeja: this.bandeja,
      whatsapp: {
        get conectado() {
          return buzon.#telefono() !== null;
        },
        enviar: ({ telefono: chat }, mensaje) => this.#pedir({ tipo: 'responder', chat, texto: mensaje }),
        preparar: ({ telefono: contacto }, mensaje) =>
          this.#pedir({ tipo: 'preparar', contacto, texto: mensaje }),
      },
      candado: this.candado,
      textos: {
        ...TEXTOS,
        desconocido: (quien) =>
          this.#conAgenda()
            ? `No encontré a ${quien} en tu teléfono.`
            : `No veo a ${quien} entre quienes te han escrito hace poco.`,
      },
      nombres: () => [...Object.keys(this.apodos), ...this.chats.lista.map((c) => c.nombre)],
      apodos: {
        resolver: (dicho) => (Object.hasOwn(this.apodos, limpiar(dicho)) ? this.apodos[limpiar(dicho)] : null),
        guardar: (apodo, nombre) => {
          this.apodos[apodo] = nombre;
          this.#escribir('apodos', this.apodos);
        },
      },
    });
  }

  #leer(clave) {
    const [fila] = this.ctx.storage.sql.exec('SELECT valor FROM datos WHERE clave = ?', clave);
    return fila ? JSON.parse(fila.valor) : null;
  }

  #escribir(clave, valor) {
    this.ctx.storage.sql.exec(
      'INSERT OR REPLACE INTO datos (clave, valor) VALUES (?, ?)',
      clave,
      JSON.stringify(valor),
    );
  }

  /** Petición de Alexa, ya verificada por el worker. */
  async alexa(peticion) {
    const antes = JSON.stringify(this.candado);
    const respuesta = await this.skill.invoke(peticion);
    if (JSON.stringify(this.candado) !== antes) this.#escribir('candado', this.candado);
    return respuesta;
  }

  // --- Teléfono -------------------------------------------------------------

  #telefono() {
    return this.ctx.getWebSockets().find((ws) => ws.readyState === WebSocket.OPEN) ?? null;
  }

  /** Conexión del teléfono, ya autenticada por el worker. */
  async fetch() {
    for (const viejo of this.ctx.getWebSockets()) viejo.close(4000, 'reemplazado');
    const { 0: cliente, 1: servidor } = new WebSocketPair();
    this.ctx.acceptWebSocket(servidor);
    return new Response(null, { status: 101, webSocket: cliente });
  }

  #conAgenda() {
    return this.#telefono()?.deserializeAttachment()?.agenda === true;
  }

  /** Busca en la agenda del teléfono, que nunca sale de él: solo vuelven los parecidos. */
  async #buscarAgenda(dicho) {
    if (!this.#conAgenda()) return [];
    try {
      const r = await this.#pedir({ tipo: 'buscar', dicho: texto(dicho, 100) }, BUSCAR_MS);
      return (Array.isArray(r.contactos) ? r.contactos : [])
        .slice(0, 5)
        .map((c) => ({ telefono: texto(c?.contacto, 64), nombre: texto(c?.nombre, 100), nuevo: true }))
        .filter((c) => c.telefono && c.nombre);
    } catch (e) {
      console.error('Agenda:', e.message);
      return [];
    }
  }

  async #pedir(orden, plazo = VIGENCIA_MS) {
    const ws = this.#telefono();
    if (!ws) throw new Error('teléfono desconectado');
    const id = crypto.randomUUID();
    return new Promise((resolve, reject) => {
      const reloj = setTimeout(() => {
        this.esperas.delete(id);
        reject(new Error('el teléfono no contestó'));
      }, plazo);
      this.esperas.set(id, (r) => {
        clearTimeout(reloj);
        this.esperas.delete(id);
        r.ok ? resolve(r) : reject(new Error(`el teléfono no pudo: ${texto(r.error, 100)}`));
      });
      ws.send(JSON.stringify({ ...orden, id, vence: Date.now() + plazo }));
    });
  }

  async webSocketMessage(ws, crudo) {
    let m;
    try {
      m = JSON.parse(crudo);
    } catch {
      return;
    }
    if (m?.tipo === 'resultado') {
      this.esperas.get(m.id)?.(m);
      return;
    }
    if (m?.tipo === 'estado' && Array.isArray(m.chats)) {
      ws.serializeAttachment({ agenda: m.agenda === true });
      this.chats.reemplazar(
        m.chats
          .map((c) => ({ chat: texto(c?.chat, 64), nombre: texto(c?.nombre, 100) }))
          .filter((c) => c.chat && c.nombre),
      );
      this.#escribir('chats', this.chats.datos());
      return;
    }
    const id = texto(m?.id, 64);
    const chat = texto(m?.chat, 64);
    if (!id || !chat) return;
    if (m.tipo === 'leido') this.bandeja.limpiarChat(chat);
    if (m.tipo === 'mensaje') this.#recibir(id, chat, m);
    // Hasta recibir este acuse, el teléfono lo guarda y lo reenvía.
    ws.send(JSON.stringify({ tipo: 'recibido', id }));
  }

  #recibir(id, chat, m) {
    const nombre = texto(m.nombre, 100) || 'un número desconocido';
    const grupo = m.grupo === true;
    if (!grupo) {
      this.chats.registrar(chat, nombre);
      this.#escribir('chats', this.chats.datos());
    }
    const nuevo = this.bandeja.agregar({ id, chat, nombre, texto: texto(m.texto, 1000), grupo });
    if (nuevo) this.ctx.waitUntil(this.avisar({ chat, nombre }));
  }

  async webSocketClose(ws, codigo) {
    try {
      ws.close(codigo === 1005 || codigo === 1006 ? 1000 : codigo);
    } catch {
      // ya estaba cerrado
    }
  }
}
