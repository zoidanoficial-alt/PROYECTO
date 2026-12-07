"""Reporte en Markdown a partir de las tablas de análisis."""
from __future__ import annotations

import json
import sqlite3
from collections import defaultdict
from datetime import datetime, timezone

from .actores import CatalogoActores

AVISO = ("> **Cómo leer esto.** Quien comenta en redes NO es una muestra representativa de México "
         "(más joven, más urbano, más intenso; hay bots). Las proporciones describen la conversación "
         "observada, no la opinión pública. Úsalas para ver *qué* se discute, *cómo cambia* y *quién empuja*, "
         "no para estimar porcentajes de voto.")


def generar(con: sqlite3.Connection, catalogo: CatalogoActores) -> str:
    r = [f"# Radar — reporte {datetime.now(timezone.utc):%Y-%m-%d %H:%M} UTC", "", AVISO, ""]
    total, mx = con.execute("SELECT COUNT(*), SUM(pais='MX') FROM analisis").fetchone()
    r += ["## Cobertura", "", f"- Publicaciones analizadas: **{total}**; de la conversación mexicana: "
          f"**{mx or 0}** ({100 * (mx or 0) / max(total, 1):.0f} %)."]
    paises = con.execute("SELECT pais, COUNT(*) FROM analisis GROUP BY pais ORDER BY 2 DESC").fetchall()
    r.append("- Por país/idioma: " + ", ".join(f"{p} {n}" for p, n in paises))
    plat = con.execute("""SELECT p.plataforma, COUNT(*) FROM publicaciones p JOIN analisis a USING (plataforma, id_externo)
                          WHERE a.pais='MX' GROUP BY 1 ORDER BY 2 DESC""").fetchall()
    r.append("- Mexicanas por plataforma: " + ", ".join(f"{p} {n}" for p, n in plat))
    metodo = con.execute("SELECT metodo, COUNT(*) FROM posturas GROUP BY 1").fetchall()

    r += ["", "## Postura por actor", "",
          f"Método: {', '.join(m for m, _ in metodo) or '—'}. Solo cuentan posturas con señal (confianza > 0).", "",
          "| Actor | Plataforma | A favor | En contra | Sin señal clara | Balance |", "|---|---|---|---|---|---|"]
    filas = con.execute("""SELECT ps.actor, ps.plataforma,
            SUM(ps.postura='a_favor' AND ps.confianza>0), SUM(ps.postura='en_contra' AND ps.confianza>0),
            SUM(ps.postura='neutral' OR ps.confianza=0)
        FROM posturas ps GROUP BY 1, 2 ORDER BY 1, 2""").fetchall()
    for actor, plataforma, fav, con_, neu in filas:
        nombre = catalogo.actores[actor].nombre if actor in catalogo.actores else actor
        polar = fav + con_
        balance = f"{100 * (fav - con_) / polar:+.0f}" if polar >= 10 else "n<10"
        r.append(f"| {nombre} | {plataforma} | {fav} | {con_} | {neu} | {balance} |")
    r += ["", "Balance = (a favor − en contra) / (a favor + en contra), de −100 a +100."]

    r += ["", "## Posible coordinación", "",
          "Textos casi idénticos publicados por varias cuentas, o ráfagas de una misma cuenta. "
          "Son señales para revisar, no pruebas.", ""]
    grupos = con.execute("SELECT tipo, n, autores, plataformas, desde, hasta, ejemplo FROM grupos "
                         "ORDER BY (tipo='coordinacion') DESC, autores DESC, n DESC LIMIT 8").fetchall()
    if not grupos:
        r.append("Sin grupos sospechosos en este periodo.")
    for tipo, n, autores, plats, desde, hasta, ejemplo in grupos:
        r.append(f"- **{tipo}** · {n} publicaciones, {autores} cuenta(s), {', '.join(json.loads(plats))}, "
                 f"{desde[:16]} → {hasta[:16]}: “{ejemplo[:160]}”")

    r += ["", "## Narrativas", ""]
    narr = con.execute("SELECT id, etiqueta, n, plataformas, posturas, ejemplos FROM narrativas ORDER BY n DESC").fetchall()
    if not narr:
        r.append("No hay suficientes textos para agrupar (mínimo 30).")
    for nid, etiqueta, n, plats, posturas, ejemplos in narr:
        r.append(f"### {nid}. {etiqueta}  ({n} publicaciones)")
        r.append(f"Plataformas: {', '.join(f'{k} {v}' for k, v in json.loads(plats).items())}")
        p = json.loads(posturas)
        if p:
            r.append("Posturas: " + ", ".join(f"{k.replace(':', ' ')} {v}" for k, v in p.items()))
        for e in json.loads(ejemplos):
            r.append(f"> {e[:220].replace(chr(10), ' ')}")
        r.append("")
    return "\n".join(r)
