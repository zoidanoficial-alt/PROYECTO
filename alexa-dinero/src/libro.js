import { contiene } from './texto.js';

/**
 * Movimientos en SQLite. `sql(consulta, ...datos)` devuelve filas: en la nube es
 * el Durable Object y en las pruebas node:sqlite. El dinero va en centavos enteros.
 * tipo: 'gasto' | 'ingreso' | 'ajuste' (cuadra el saldo; puede ser negativo) |
 * 'ahorro' (se aparta del saldo para la meta `concepto`; negativo si se saca).
 */
export class Libro {
  constructor(sql) {
    this.sql = sql;
    sql(`CREATE TABLE IF NOT EXISTS registro (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      tipo TEXT NOT NULL CHECK (tipo IN ('gasto', 'ingreso', 'ajuste', 'ahorro')),
      centavos INTEGER NOT NULL,
      concepto TEXT NOT NULL,
      categoria TEXT NOT NULL,
      dia TEXT NOT NULL
    )`);
    sql('CREATE INDEX IF NOT EXISTS registro_por_dia ON registro (dia)');
    sql('CREATE TABLE IF NOT EXISTS metas (nombre TEXT PRIMARY KEY, centavos INTEGER NOT NULL, limite TEXT NOT NULL)');
    sql('CREATE TABLE IF NOT EXISTS ajustes (clave TEXT PRIMARY KEY, valor INTEGER NOT NULL)');
    // La primera versión usaba `movimientos`, que no admite ahorros.
    if (sql("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'movimientos'").length) {
      sql('INSERT INTO registro SELECT id, tipo, centavos, concepto, categoria, dia FROM movimientos');
      sql('DROP TABLE movimientos');
    }
  }

  anotar({ tipo, centavos, concepto, categoria = '', dia }) {
    this.sql(
      'INSERT INTO registro (tipo, centavos, concepto, categoria, dia) VALUES (?, ?, ?, ?, ?)',
      tipo, centavos, concepto, categoria, dia,
    );
  }

  /** Lo último que se dictó, aunque sea de un día anterior. */
  ultimos(n = 1) {
    return this.sql('SELECT * FROM registro ORDER BY id DESC LIMIT ?', n);
  }

  borrar(id) {
    return this.sql('DELETE FROM registro WHERE id = ? RETURNING *', id)[0] ?? null;
  }

  corregir(id, centavos) {
    this.sql('UPDATE registro SET centavos = ? WHERE id = ?', centavos, id);
  }

  saldo() {
    return this.sql(
      "SELECT COALESCE(SUM(CASE WHEN tipo IN ('gasto', 'ahorro') THEN -centavos ELSE centavos END), 0) AS total FROM registro",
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

  /** Lo apartado por meta: { nombre: centavos }. */
  apartado() {
    const filas = this.sql(
      "SELECT concepto, SUM(centavos) AS total FROM registro WHERE tipo = 'ahorro' GROUP BY concepto HAVING total <> 0",
    );
    return Object.fromEntries(filas.map((f) => [f.concepto, f.total]));
  }

  metas() {
    return this.sql('SELECT * FROM metas ORDER BY limite');
  }

  fijarMeta({ nombre, centavos, limite }) {
    this.sql('INSERT OR REPLACE INTO metas (nombre, centavos, limite) VALUES (?, ?, ?)', nombre, centavos, limite);
  }

  borrarMeta(nombre) {
    return this.sql('DELETE FROM metas WHERE nombre = ? RETURNING *', nombre).length > 0;
  }

  ajuste(clave) {
    return this.sql('SELECT valor FROM ajustes WHERE clave = ?', clave)[0]?.valor ?? null;
  }

  ajustar(clave, valor) {
    this.sql('INSERT OR REPLACE INTO ajustes (clave, valor) VALUES (?, ?)', clave, valor);
  }
}
