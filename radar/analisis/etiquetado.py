"""Etiquetado manual de postura con aprendizaje activo.

Tú decides la verdad; el modelo aprende de ti. Para que cada etiqueta valga lo
más posible, se te muestran primero los textos en los que el modelo está MÁS
INSEGURO (aprendizaje activo). Sin modelo todavía, se mezclan textos con y sin
señales léxicas para no sesgar el arranque.
"""
from __future__ import annotations

import json
import random
import sqlite3
from datetime import datetime, timezone
from typing import Callable

from .pipeline import preparar

TECLAS = {"f": "a_favor", "c": "en_contra", "n": "neutral"}


def candidatos(con: sqlite3.Connection, actor: str, n: int, modelo=None, semilla: int = 0) -> list[tuple]:
    preparar(con)
    filas = con.execute("""
        SELECT p.plataforma, p.id_externo, p.texto, padre.texto, a.actores, a.contexto, ps.confianza
        FROM analisis a JOIN publicaciones p USING (plataforma, id_externo)
        LEFT JOIN publicaciones padre ON padre.plataforma = p.plataforma AND padre.id_externo = p.padre_id
        JOIN posturas ps ON ps.plataforma = p.plataforma AND ps.id_externo = p.id_externo AND ps.actor = ?
        LEFT JOIN etiquetas e ON e.plataforma = p.plataforma AND e.id_externo = p.id_externo AND e.actor = ?
        WHERE a.pais = 'MX' AND e.postura IS NULL AND a.grupo IS NULL""", (actor, actor)).fetchall()
    rng = random.Random(semilla)
    if modelo is not None:
        filas.sort(key=lambda f: -modelo.incertidumbre(f[2], actor))
        return filas[:n]
    con_senal = [f for f in filas if f[6]]
    sin_senal = [f for f in filas if not f[6]]
    rng.shuffle(con_senal), rng.shuffle(sin_senal)
    mitad = n // 2
    elegidos = con_senal[:mitad] + sin_senal[: n - mitad]
    rng.shuffle(elegidos)
    return elegidos


def sesion(con: sqlite3.Connection, actor: str, nombre_actor: str, filas: list[tuple],
           leer: Callable[[str], str] = input, escribir: Callable[[str], None] = print) -> int:
    escribir(f"\nEtiquetando postura hacia: {nombre_actor}")
    escribir("  f = a favor · c = en contra · n = neutral/no se puede saber · s = saltar · q = terminar\n")
    hechas = 0
    for i, (plataforma, id_ext, texto, texto_padre, *_resto) in enumerate(filas, start=1):
        escribir(f"[{i}/{len(filas)}] {plataforma}")
        if texto_padre:
            escribir(f"  contexto: {texto_padre.splitlines()[0][:140]}")
        escribir(f"  » {texto[:600]}")
        while True:
            r = leer("  postura> ").strip().lower()
            if r in TECLAS or r in ("s", "q"):
                break
            escribir("  usa f, c, n, s o q")
        if r == "q":
            break
        if r == "s":
            continue
        con.execute("INSERT OR REPLACE INTO etiquetas VALUES (?,?,?,?,?)",
                    (plataforma, id_ext, actor, TECLAS[r], datetime.now(timezone.utc).isoformat(timespec="seconds")))
        con.commit()
        hechas += 1
    total = con.execute("SELECT postura, COUNT(*) FROM etiquetas WHERE actor=? GROUP BY 1", (actor,)).fetchall()
    escribir(f"\n{hechas} etiquetas nuevas. Acumuladas para {nombre_actor}: " +
             ", ".join(f"{p} {n}" for p, n in total))
    return hechas


def ejemplos_entrenamiento(con: sqlite3.Connection) -> list[tuple[str, str, str]]:
    preparar(con)
    return [tuple(r) for r in con.execute("""
        SELECT p.texto, e.actor, e.postura FROM etiquetas e
        JOIN publicaciones p USING (plataforma, id_externo)""")]
