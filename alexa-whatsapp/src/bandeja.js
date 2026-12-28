import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';

const MAX_PENDIENTES = 200;
const MAX_VISTOS = 1000;

/** Mensajes sin leer. Se guardan en disco para sobrevivir reinicios. */
export class Bandeja {
  constructor(ruta = null) {
    this.ruta = ruta;
    this.pendientes = [];
    this.vistos = [];
    if (!ruta) return;
    try {
      const { pendientes, vistos } = JSON.parse(readFileSync(ruta, 'utf8'));
      this.pendientes = pendientes ?? [];
      this.vistos = vistos ?? [];
    } catch (e) {
      if (e.code !== 'ENOENT') console.error('No pude leer la bandeja; empiezo vacía:', e.message);
    }
  }

  /** mensaje: { id, chat, nombre, texto, grupo }. Devuelve false si es repetido. */
  agregar(mensaje) {
    const clave = `${mensaje.chat}/${mensaje.id}`;
    if (this.vistos.includes(clave)) return false;
    this.vistos = [...this.vistos, clave].slice(-MAX_VISTOS);
    this.pendientes = [...this.pendientes, mensaje].slice(-MAX_PENDIENTES);
    this.#guardar();
    return true;
  }

  listar(chat = null) {
    return chat ? this.pendientes.filter((m) => m.chat === chat) : [...this.pendientes];
  }

  /** Saca y devuelve hasta n mensajes, del más antiguo al más nuevo. */
  tomar(n, chat = null) {
    const lote = this.listar(chat).slice(0, n);
    if (lote.length) {
      this.pendientes = this.pendientes.filter((m) => !lote.includes(m));
      this.#guardar();
    }
    return lote;
  }

  /** El chat ya se leyó o respondió desde el teléfono. */
  limpiarChat(chat) {
    const antes = this.pendientes.length;
    this.pendientes = this.pendientes.filter((m) => m.chat !== chat);
    if (this.pendientes.length !== antes) this.#guardar();
  }

  #guardar() {
    if (!this.ruta) return;
    mkdirSync(dirname(this.ruta), { recursive: true, mode: 0o700 });
    const tmp = `${this.ruta}.tmp`;
    writeFileSync(tmp, JSON.stringify({ pendientes: this.pendientes, vistos: this.vistos }), {
      mode: 0o600,
    });
    renameSync(tmp, this.ruta);
  }
}
