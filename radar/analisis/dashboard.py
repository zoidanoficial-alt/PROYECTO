"""Dashboard HTML autocontenido (un solo archivo, sin servidor ni internet).

Python junta los datos ya analizados (país, actores, postura, emociones,
técnicas, narrativas, coordinación) y los incrusta como JSON; el navegador
filtra y recalcula todo al instante: buscador de palabras clave, plataforma,
tipo de publicación y rango de fechas.

Solo entra la conversación clasificada como mexicana. Los autores van como
índices anónimos (sirven para contar personas distintas, nada más).
"""
from __future__ import annotations

import json
import sqlite3
from datetime import datetime, timezone
from pathlib import Path

from buscador.texto import STOPWORDS, tokenizar

from .actores import CatalogoActores
from .desinformacion import ETIQUETAS as ETIQUETAS_DESINF
from .psicologia import EMOCIONES, ETIQUETAS, TECNICAS

PLATAFORMAS = ["youtube", "bluesky", "threads", "facebook"]
_POSTURA = {"a_favor": "f", "en_contra": "c", "neutral": "n"}
_RUIDO = STOPWORDS | {"jaja", "jajaja", "jajajaja", "q", "xq", "pq", "si", "ya", "asi", "solo", "hay", "va",
                      "ser", "son", "esta", "estan", "fue", "van", "puede", "hace", "bien", "mas", "tan", "aqui",
                      "ahi", "eso", "esa", "ese", "todo", "todos", "nada", "nos", "les", "http", "https", "www",
                      "com", "the", "and", "pues", "porque", "cuando", "donde", "quien", "hoy", "dia", "vez"}


def _json_seguro(obj) -> str:
    return json.dumps(obj, ensure_ascii=False, separators=(",", ":")).replace("</", "<\\/")


def datos(con: sqlite3.Connection, catalogo: CatalogoActores, solo_mexico: bool = True, busqueda: dict | None = None) -> dict:
    posturas: dict[tuple, dict] = {}
    for pl, ide, actor, postura in con.execute("SELECT plataforma, id_externo, actor, postura FROM posturas"):
        posturas.setdefault((pl, ide), {})[actor] = _POSTURA.get(postura, "n")
    autores: dict[str, int] = {}
    registros = []
    sql = """SELECT p.plataforma, p.id_externo, p.tipo, p.texto, p.fecha, p.autor_hash, p.metricas,
                    a.actores, a.contexto, a.narrativa, a.grupo, s.emociones, s.tecnicas, s.intensidad,
                    d.senales, d.desmentidos, d.respuestas
             FROM publicaciones p JOIN analisis a USING (plataforma, id_externo)
             LEFT JOIN psicologia s USING (plataforma, id_externo)
             LEFT JOIN desinformacion d USING (plataforma, id_externo)
             WHERE (a.pais = 'MX' OR NOT ?) ORDER BY p.fecha"""
    for (pl, ide, tipo, texto, fecha, autor, metricas, act, ctx, narr, grupo, emo, tec, inten,
         des, desm, nresp) in con.execute(sql, (solo_mexico,)):
        m = json.loads(metricas or "{}")
        tokens = [t for t in tokenizar(texto) if t not in _RUIDO and len(t) > 2 and not t.isdigit()]
        registros.append({
            "pl": PLATAFORMAS.index(pl) if pl in PLATAFORMAS else len(PLATAFORMAS),
            "ti": tipo[0],  # p(ublicación) c(omentario) r(espuesta)
            "ts": int(datetime.fromisoformat(fecha).timestamp()),
            "au": autores.setdefault(autor, len(autores)),
            "x": texto[:600],
            "tk": " ".join(dict.fromkeys(tokens)),
            "ac": json.loads(act or "[]"), "cx": json.loads(ctx or "[]"),
            "po": posturas.get((pl, ide), {}),
            "em": json.loads(emo or "[]"), "te": json.loads(tec or "[]"), "in": inten or 0,
            "na": narr if narr is not None else -1, "gr": grupo or 0,
            "de": json.loads(des or "[]"), "dm": desm or 0, "nr": nresp or 0,
            "li": int(m.get("likes") or 0), "re": int(m.get("respuestas") or m.get("comentarios") or 0),
        })
    narrativas = {n: {"etiqueta": e, "terminos": json.loads(t)} for n, e, t in
                  con.execute("SELECT id, etiqueta, terminos FROM narrativas")}
    grupos = [dict(zip(("id", "tipo", "n", "autores", "plataformas", "desde", "hasta", "ejemplo"), g))
              for g in con.execute("SELECT id, tipo, n, autores, plataformas, desde, hasta, ejemplo FROM grupos "
                                   "ORDER BY n DESC")]
    return {
        "generado": datetime.now(timezone.utc).isoformat(timespec="minutes"),
        "plataformas": PLATAFORMAS,
        "actores": {a.clave: {"nombre": a.nombre, "bloque": a.bloque} for a in catalogo.actores.values()},
        "emociones": list(EMOCIONES), "tecnicas": list(TECNICAS),
        "etiquetas": {**ETIQUETAS, **ETIQUETAS_DESINF}, "desinformacion": list(ETIQUETAS_DESINF),
        "solo_mexico": solo_mexico, "busqueda": busqueda or {},
        "narrativas": narrativas, "grupos": grupos, "registros": registros,
    }


def pagina(datos_json: str = "null", consulta: str = "", modo: str = "estatico") -> str:
    plantilla = (Path(__file__).with_name("dashboard.html")).read_text(encoding="utf-8")
    return (plantilla.replace("/*__DATOS__*/null", datos_json)
            .replace("__CONSULTA__", json.dumps(consulta, ensure_ascii=False).replace("</", "<\\/"))
            .replace("__MODO__", modo))


def generar(con: sqlite3.Connection, catalogo: CatalogoActores, consulta: str = "",
            solo_mexico: bool = True, busqueda: dict | None = None) -> str:
    return pagina(_json_seguro(datos(con, catalogo, solo_mexico, busqueda)), consulta)
