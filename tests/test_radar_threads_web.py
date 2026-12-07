import json
from datetime import datetime, timedelta, timezone

import pytest

from radar.colectores.base import ErrorColector
from radar.colectores.threads_web import ColectorThreadsWeb, extraer_grupos
from radar.modelo import Anonimizador

AHORA = datetime.now(timezone.utc)
TS = lambda dias: int((AHORA - timedelta(days=dias)).timestamp())


def post(pk, dias, texto, usuario, respuesta=False, likes=0):
    return {"post": {"pk": pk, "code": f"C{pk}", "taken_at": TS(dias), "like_count": likes,
                     "caption": {"text": texto}, "user": {"pk": f"u{usuario}", "username": usuario},
                     "text_post_app_info": {"reply_to_author": {"username": "x"} if respuesta else None,
                                            "direct_reply_count": 2, "repost_count": 1, "quote_count": 0}}}


def pagina(*hilos):
    datos = {"require": [["x", {"data": {"searchResults": {"edges": [
        {"node": {"thread": {"thread_items": list(h)}}} for h in hilos]}}}]]}
    return (f'<html><script type="application/json" data-sjs>{{"otro": 1}}</script>'
            f'<script type="application/json" data-sjs>{json.dumps(datos)}</script></html>')


HTML = pagina(
    [post("1", 1, "La reforma judicial, escríbeme a a@b.mx", "ana", likes=265),
     post("2", 0.5, "No estoy de acuerdo", "beto", respuesta=True)],
    [post("3", 60, "viejo", "carla")],
    [post("1", 1, "duplicado", "ana")],
)


def test_extraer_grupos_encuentra_hilos_anidados():
    grupos = extraer_grupos(HTML)
    assert [[p["pk"] for p in g] for g in grupos] == [["1", "2"], ["3"], ["1"]]


def test_colector_convierte_filtra_y_deduplica():
    urls = []
    col = ColectorThreadsWeb(Anonimizador("s"), renderizar=lambda u: urls.append(u) or HTML, dormir=lambda s: None)
    pubs = list(col.recolectar("reforma judicial", AHORA - timedelta(days=30)))
    assert urls == ["https://www.threads.com/search?q=reforma%20judicial&serp_type=default"]
    assert [(p.id_externo, p.tipo, p.padre_id) for p in pubs] == [("1", "publicacion", None), ("2", "respuesta", "1")]
    p1 = pubs[0]
    assert "[EMAIL]" in p1.texto and p1.metricas == {"likes": 265, "respuestas": 2, "reposts": 1, "citas": 0}
    assert p1.url == "https://www.threads.com/@ana/post/C1"
    assert p1.autor_hash == Anonimizador("s").autor("threads", "uana")


def test_pausa_entre_busquedas_consecutivas():
    pausas = []
    col = ColectorThreadsWeb(Anonimizador("s"), renderizar=lambda u: HTML, dormir=pausas.append)
    list(col.recolectar("a", AHORA - timedelta(days=30)))
    list(col.recolectar("b", AHORA - timedelta(days=30)))
    assert pausas == [5.0]


def test_pagina_sin_datos_da_error_claro():
    col = ColectorThreadsWeb(Anonimizador("s"), renderizar=lambda u: "<html>Inicia sesión</html>")
    with pytest.raises(ErrorColector, match="iniciar sesión"):
        list(col.recolectar("x", AHORA - timedelta(days=30)))
