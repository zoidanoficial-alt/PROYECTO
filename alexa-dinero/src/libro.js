import { contiene } from './texto.js';

/**
 * Movimientos en SQLite. `sql(consulta, ...datos)` devuelve filas: en la nube es
 * el Durable Object y en las pruebas node:sqlite. El dinero va en centavos enteros.
 * tipo: 'gasto' | 'ingreso' | 'ajuste' (el ajuste cuadra el saldo y puede ser negativo).
 */
export class Libro {
  constructor(sql) {
    this.sql = sql;
    sql(`CREATE TABLE IF NOT EXISTS movimientos (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      tipo TEXT NOT NULL CHECK (tipo IN ('gasto', 'ingreso', 'ajuste')),
      centavos INTEGER NOT NULL,
      concepto TEXT NOT NULL,
      categoria TEXT NOT NULL,
      dia TEXT NOT NULL
    )`);
    sql('CREATE INDEX IF NOT EXISTS por_dia ON movimientos (dia)');
  }

  anotar({ tipo, centavos, concepto, categoria = '', dia }) {
    this.sql(
      'INSERT INTO movimientos (tipo, centavos, concepto, categoria, dia) VALUES (?, ?, ?, ?, ?)',
      tipo, centavos, concepto, categoria, dia,
    );
  }

  /** Lo último que se dictó, aunque sea de un día anterior. */
  ultimos(n = 1) {
    return this.sql('SELECT * FROM movimientos ORDER BY id DESC LIMIT ?', n);
  }

  borrar(id) {
    return this.sql('DELETE FROM movimientos WHERE id = ? RETURNING *', id)[0] ?? null;
  }

  corregir(id, centavos) {
    this.sql('UPDATE movimientos SET centavos = ? WHERE id = ?', centavos, id);
  }

  saldo() {
    return this.sql(
      "SELECT COALESCE(SUM(CASE tipo WHEN 'gasto' THEN -centavos ELSE centavos END), 0) AS total FROM movimientos",
    )[0].total;
  }

  tieneSaldoInicial() {
    return this.sql("SELECT 1 FROM movimientos WHERE tipo = 'ajuste' LIMIT 1").length > 0;
  }

  total(tipo, { desde, hasta }, { categoria = null, concepto = null } = {}) {
    return this.sql(
      'SELECT centavos, concepto, categoria FROM movimientos WHERE tipo = ? AND dia BETWEEN ? AND ?',
      tipo, desde, hasta,
    )
      .filter((m) => !categoria || m.categoria === categoria)
      .filter((m) => !concepto || contiene(m.concepto, concepto))
      .reduce((t, m) => t + m.centavos, 0);
  }

  porCategoria({ desde, hasta }) {
    return this.sql(
      `SELECT categoria, SUM(centavos) AS total FROM movimientos
       WHERE tipo = 'gasto' AND dia BETWEEN ? AND ? GROUP BY categoria ORDER BY total DESC`,
      desde, hasta,
    );
  }
}
