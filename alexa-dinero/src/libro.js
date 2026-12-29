import { contiene } from './texto.js';

const TABLAS = [
  `CREATE TABLE IF NOT EXISTS registro (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    tipo TEXT NOT NULL CHECK (tipo IN ('gasto', 'ingreso', 'ajuste', 'ahorro', 'prestamo', 'deuda')),
    centavos INTEGER NOT NULL,
    concepto TEXT NOT NULL,
    categoria TEXT NOT NULL,
    dia TEXT NOT NULL,
    pago TEXT,
    clave TEXT UNIQUE
  )`,
  'CREATE INDEX IF NOT EXISTS registro_por_dia ON registro (dia)',
  'CREATE TABLE IF NOT EXISTS metas (nombre TEXT PRIMARY KEY, centavos INTEGER NOT NULL, limite TEXT NOT NULL)',
  'CREATE TABLE IF NOT EXISTS limites (categoria TEXT PRIMARY KEY, centavos INTEGER NOT NULL)',
  'CREATE TABLE IF NOT EXISTS pagos (nombre TEXT PRIMARY KEY, centavos INTEGER NOT NULL, dia INTEGER NOT NULL, siguiente TEXT NOT NULL)',
  'CREATE TABLE IF NOT EXISTS sueldo (id INTEGER PRIMARY KEY CHECK (id = 1), centavos INTEGER NOT NULL, siguiente TEXT NOT NULL)',
  'CREATE TABLE IF NOT EXISTS ajustes (clave TEXT PRIMARY KEY, valor INTEGER NOT NULL)',
];

/**
 * Todo lo anotado, en SQLite. `sql(consulta, ...datos)` devuelve filas: en la nube
 * es el Durable Object y en las pruebas node:sqlite. El dinero va en centavos enteros.
 *
 * Qué le hace cada tipo al saldo:
 *   gasto     resta
 *   ingreso   suma
 *   ajuste    suma; cuadra el saldo y puede ser negativo
 *   ahorro    resta; se aparta para la meta `concepto` (negativo si se saca)
 *   prestamo  resta; dinero que le di a la persona `concepto` (negativo si me lo dio)
 *   deuda     nada; solo apunta quién debe (positivo: me deben)
 */
export class Libro {
  /** Sube con cada escritura: quien llama sabe si hay algo nuevo que avisar. */
  cambios = 0;

  constructor(sql) {
    this.sql = sql;
    for (const t of TABLAS) sql(t);
  }

  #escribir(consulta, ...datos) {
    this.cambios += 1;
    return this.sql(consulta, ...datos);
  }

  /** `clave` evita anotar dos veces lo mismo si la app reintenta sin señal. */
  anotar({ tipo, centavos, concepto, categoria = '', dia, pago = null, clave = null }) {
    return (
      this.#escribir(
        `INSERT INTO registro (tipo, centavos, concepto, categoria, dia, pago, clave) VALUES (?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT (clave) DO NOTHING RETURNING *`,
        tipo, centavos, concepto, categoria, dia, pago, clave,
      )[0] ?? null
    );
  }

  existe(clave) {
    return Boolean(clave) && this.sql('SELECT 1 FROM registro WHERE clave = ?', clave).length > 0;
  }

  /** Lo último que se anotó, aunque sea de un día anterior. */
  ultimos(n = 1) {
    return this.sql('SELECT * FROM registro ORDER BY id DESC LIMIT ?', n);
  }

  uno(id) {
    return this.sql('SELECT * FROM registro WHERE id = ?', id)[0] ?? null;
  }

  entre({ desde, hasta }) {
    return this.sql('SELECT * FROM registro WHERE dia BETWEEN ? AND ? ORDER BY dia DESC, id DESC', desde, hasta);
  }

  borrar(id) {
    return this.#escribir('DELETE FROM registro WHERE id = ? RETURNING *', id)[0] ?? null;
  }

  corregir(id, centavos) {
    this.#escribir('UPDATE registro SET centavos = ? WHERE id = ?', centavos, id);
  }

  editar(id, { centavos, concepto, categoria, dia }) {
    this.#escribir(
      'UPDATE registro SET centavos = ?, concepto = ?, categoria = ?, dia = ? WHERE id = ?',
      centavos, concepto, categoria, dia, id,
    );
  }

  /**
   * Para graficar el saldo: cuánto había antes de `desde` y cada movimiento que lo
   * cambió, en orden. Antes de poner el saldo inicial no hay nada que graficar.
   */
  curva(desde) {
    const inicio = this.sql("SELECT MIN(id) AS id FROM registro WHERE tipo = 'ajuste'")[0].id;
    if (inicio === null) return { inicio: null, base: 0, puntos: [] };
    const filas = this.sql(
      `SELECT id, dia, CASE WHEN tipo IN ('gasto', 'ahorro', 'prestamo') THEN -centavos ELSE centavos END AS cambio
       FROM registro WHERE tipo <> 'deuda' ORDER BY id`,
    );
    // Lo anotado antes del saldo inicial ya está contado en él.
    let base = filas.filter((f) => f.id <= inicio).reduce((t, f) => t + f.cambio, 0);
    const primero = filas.find((f) => f.id === inicio).dia;
    const puntos = filas.filter((f) => f.id > inicio).map((f) => [f.dia < primero ? primero : f.dia, f.cambio]);
    puntos.sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0)); // estable: respeta el orden dentro del día
    while (puntos.length && puntos[0][0] < desde) base += puntos.shift()[1];
    return { inicio: primero, base, puntos };
  }

  saldo() {
    return this.sql(
      `SELECT COALESCE(SUM(CASE WHEN tipo IN ('gasto', 'ahorro', 'prestamo') THEN -centavos
        WHEN tipo = 'deuda' THEN 0 ELSE centavos END), 0) AS total FROM registro`,
    )[0].total;
  }

  tieneSaldoInicial() {
    return this.sql("SELECT 1 FROM registro WHERE tipo = 'ajuste' LIMIT 1").length > 0;
  }

  total(tipo, { desde, hasta }, { categoria = null, concepto = null } = {}) {
    return this.sql(
      'SELECT centavos, concepto, categoria FROM registro WHERE tipo = ? AND dia BETWEEN ? AND ?',
      tipo, desde, hasta,
    )
      .filter((m) => !categoria || m.categoria === categoria)
      .filter((m) => !concepto || contiene(m.concepto, concepto))
      .reduce((t, m) => t + m.centavos, 0);
  }

  porCategoria({ desde, hasta }) {
    return this.sql(
      `SELECT categoria, SUM(centavos) AS total FROM registro
       WHERE tipo = 'gasto' AND dia BETWEEN ? AND ? GROUP BY categoria ORDER BY total DESC`,
      desde, hasta,
    );
  }

  primerDia() {
    return this.sql('SELECT MIN(dia) AS dia FROM registro')[0].dia;
  }

  /** { concepto: centavos }, sin los que quedaron en cero. */
  #sumar(tipos) {
    const filas = this.sql(
      `SELECT concepto, SUM(centavos) AS total FROM registro WHERE tipo IN (${tipos.map(() => '?')})
       GROUP BY concepto HAVING total <> 0 ORDER BY total DESC`,
      ...tipos,
    );
    return Object.fromEntries(filas.map((f) => [f.concepto, f.total]));
  }

  /** Lo apartado por meta. */
  apartado() {
    return this.#sumar(['ahorro']);
  }

  /** Por persona: positivo, me debe; negativo, le debo. */
  deudas() {
    return this.#sumar(['prestamo', 'deuda']);
  }

  /** Todas las personas con las que hubo cuentas, aunque ya estén a mano. */
  personas() {
    return this.sql("SELECT DISTINCT concepto FROM registro WHERE tipo IN ('prestamo', 'deuda')").map((f) => f.concepto);
  }

  metas() {
    return this.sql('SELECT * FROM metas ORDER BY limite');
  }

  fijarMeta({ nombre, centavos, limite }) {
    this.#escribir('INSERT OR REPLACE INTO metas (nombre, centavos, limite) VALUES (?, ?, ?)', nombre, centavos, limite);
  }

  borrarMeta(nombre) {
    return this.#escribir('DELETE FROM metas WHERE nombre = ? RETURNING *', nombre).length > 0;
  }

  limites() {
    return this.sql('SELECT * FROM limites ORDER BY categoria');
  }

  /** Cero lo quita. */
  fijarLimite(categoria, centavos) {
    if (centavos) this.#escribir('INSERT OR REPLACE INTO limites (categoria, centavos) VALUES (?, ?)', categoria, centavos);
    else this.#escribir('DELETE FROM limites WHERE categoria = ?', categoria);
  }

  /** `siguiente` es el mes ("AAAA-MM") que falta pagar. */
  pagos() {
    return this.sql('SELECT * FROM pagos ORDER BY siguiente, dia');
  }

  fijarPago({ nombre, centavos, dia, siguiente }) {
    this.#escribir(
      'INSERT OR REPLACE INTO pagos (nombre, centavos, dia, siguiente) VALUES (?, ?, ?, ?)',
      nombre, centavos, dia, siguiente,
    );
  }

  borrarPago(nombre) {
    return this.#escribir('DELETE FROM pagos WHERE nombre = ? RETURNING *', nombre).length > 0;
  }

  /** { centavos, siguiente }: lo de cada quincena y la fecha de la que falta cobrar. */
  sueldo() {
    return this.sql('SELECT centavos, siguiente FROM sueldo')[0] ?? null;
  }

  /** Cero lo quita. */
  fijarSueldo(centavos, siguiente) {
    if (centavos) this.#escribir('INSERT OR REPLACE INTO sueldo (id, centavos, siguiente) VALUES (1, ?, ?)', centavos, siguiente);
    else this.#escribir('DELETE FROM sueldo');
  }

  ajuste(clave) {
    return this.sql('SELECT valor FROM ajustes WHERE clave = ?', clave)[0]?.valor ?? null;
  }

  ajustar(clave, valor) {
    this.#escribir('INSERT OR REPLACE INTO ajustes (clave, valor) VALUES (?, ?)', clave, valor);
  }
}
