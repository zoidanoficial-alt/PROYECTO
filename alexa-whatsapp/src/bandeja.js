const MAX_PENDIENTES = 200;
const MAX_VISTOS = 1000;

/**
 * Mensajes sin leer. `almacen` = { cargar(), guardar(datos) } decide dónde se
 * guardan; sin él, viven solo en memoria.
 */
export class Bandeja {
  constructor(almacen = null) {
    this.almacen = almacen;
    const { pendientes = [], vistos = [] } = almacen?.cargar() ?? {};
    this.pendientes = pendientes;
    this.vistos = vistos;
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
    this.almacen?.guardar({ pendientes: this.pendientes, vistos: this.vistos });
  }
}
