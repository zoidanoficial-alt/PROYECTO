import { buscarEn, normalizar } from '../../src/contactos.js';

const MAX = 50;

/**
 * Chats que el teléfono puede responder ahora mismo. Cumple la misma interfaz
 * que Contactos; aquí "telefono" es el identificador opaco del chat.
 */
export class Chats {
  constructor(lista = []) {
    this.reemplazar(lista);
  }

  reemplazar(lista) {
    this.lista = [];
    for (const { chat, nombre } of lista) this.registrar(chat, nombre);
  }

  registrar(chat, nombre) {
    this.lista = this.lista.filter((c) => c.telefono !== chat);
    this.lista.push({ telefono: chat, nombre, claves: [normalizar(nombre)] });
    this.lista = this.lista.slice(-MAX);
  }

  buscar(dicho) {
    return buscarEn(this.lista, dicho);
  }

  porTelefono(chat) {
    return this.lista.find((c) => c.telefono === chat);
  }

  datos() {
    return this.lista.map(({ telefono, nombre }) => ({ chat: telefono, nombre }));
  }
}
