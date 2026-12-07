"""Almacenamiento en SQLite: idempotente y trazable.

  * Clave primaria (plataforma, id_externo): recolectar dos veces lo mismo no
    duplica; solo actualiza las métricas (likes, respuestas), que cambian.
  * Cada ejecución queda en `corridas` (qué, cuándo, cuántas, error) y cada
    publicación apunta a la corrida que la trajo por primera vez.

SQLite alcanza para millones de filas en una sola máquina. Cuando el volumen
o la concurrencia lo pidan, el mismo esquema migra a PostgreSQL.
"""
from __future__ import annotations

import json
import sqlite3
from datetime import datetime, timezone
from typing import Iterable

from .modelo import Publicacion

ESQUEMA = """
CREATE TABLE IF NOT EXISTS corridas (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    plataforma TEXT NOT NULL,
    consulta TEXT NOT NULL,
    inicio TEXT NOT NULL,
    fin TEXT,
    recibidas INTEGER DEFAULT 0,
    nuevas INTEGER DEFAULT 0,
    error TEXT
);
CREATE TABLE IF NOT EXISTS publicaciones (
    plataforma TEXT NOT NULL,
    id_externo TEXT NOT NULL,
    tipo TEXT NOT NULL,
    texto TEXT NOT NULL,
    fecha TEXT NOT NULL,
    autor_hash TEXT NOT NULL,
    url TEXT,
    padre_id TEXT,
    fuente TEXT,
    metricas TEXT,
    consulta TEXT,
    corrida_id INTEGER REFERENCES corridas(id),
    recolectado_en TEXT NOT NULL,
    PRIMARY KEY (plataforma, id_externo)
);
CREATE INDEX IF NOT EXISTS idx_pub_fecha ON publicaciones(fecha);
CREATE INDEX IF NOT EXISTS idx_pub_autor ON publicaciones(autor_hash);
"""


def _ahora() -> str:
    return datetime.now(timezone.utc).isoformat(timespec="seconds")


class Almacen:
    def __init__(self, ruta: str = "radar.db"):
        self.con = sqlite3.connect(ruta)
        self.con.row_factory = sqlite3.Row
        self.con.execute("PRAGMA journal_mode=WAL")
        self.con.executescript(ESQUEMA)

    def iniciar_corrida(self, plataforma: str, consulta: str) -> int:
        cur = self.con.execute("INSERT INTO corridas (plataforma, consulta, inicio) VALUES (?, ?, ?)",
                               (plataforma, consulta, _ahora()))
        self.con.commit()
        return cur.lastrowid

    def cerrar_corrida(self, corrida_id: int, recibidas: int, nuevas: int, error: str | None = None) -> None:
        self.con.execute("UPDATE corridas SET fin=?, recibidas=?, nuevas=?, error=? WHERE id=?",
                         (_ahora(), recibidas, nuevas, error, corrida_id))
        self.con.commit()

    def guardar(self, pubs: Iterable[Publicacion], corrida_id: int | None = None,
                lote: int = 500) -> tuple[int, int]:
        """Devuelve (recibidas, nuevas). Hace commit cada `lote` filas."""
        recibidas = nuevas = 0
        try:
            for pub in pubs:
                recibidas += 1
                metricas = json.dumps(pub.metricas, ensure_ascii=False)
                cur = self.con.execute(
                    """INSERT OR IGNORE INTO publicaciones
                       (plataforma, id_externo, tipo, texto, fecha, autor_hash, url, padre_id,
                        fuente, metricas, consulta, corrida_id, recolectado_en)
                       VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)""",
                    (pub.plataforma, pub.id_externo, pub.tipo, pub.texto, pub.fecha.isoformat(),
                     pub.autor_hash, pub.url, pub.padre_id, pub.fuente, metricas, pub.consulta,
                     corrida_id, _ahora()))
                if cur.rowcount:
                    nuevas += 1
                else:
                    self.con.execute("UPDATE publicaciones SET metricas=? WHERE plataforma=? AND id_externo=?",
                                     (metricas, pub.plataforma, pub.id_externo))
                if recibidas % lote == 0:
                    self.con.commit()
        finally:
            # si el colector falla a la mitad, lo ya recibido no se pierde
            self.con.commit()
        return recibidas, nuevas

    def nuevas_de_corrida(self, corrida_id: int) -> int:
        return self.con.execute("SELECT COUNT(*) FROM publicaciones WHERE corrida_id=?",
                                (corrida_id,)).fetchone()[0]

    def resumen(self) -> list[sqlite3.Row]:
        return self.con.execute(
            """SELECT plataforma, tipo, COUNT(*) AS n, COUNT(DISTINCT autor_hash) AS autores,
                      MIN(fecha) AS desde, MAX(fecha) AS hasta
               FROM publicaciones GROUP BY plataforma, tipo ORDER BY plataforma, tipo""").fetchall()

    def corridas(self, n: int = 10) -> list[sqlite3.Row]:
        return self.con.execute("SELECT * FROM corridas ORDER BY id DESC LIMIT ?", (n,)).fetchall()
