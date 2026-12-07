from datetime import datetime, timedelta, timezone

import pytest

from radar.colectores.base import ErrorColector
from radar.colectores.youtube_web import ColectorYouTubeWeb
from radar.modelo import Anonimizador

AHORA = datetime.now(timezone.utc)
TS = lambda dias: int((AHORA - timedelta(days=dias)).timestamp())


class YDLFalso:
    """Imita yt_dlp.YoutubeDL: responde según la URL."""

    def __init__(self, respuestas, opciones, registro, advertencia=None):
        self.respuestas, self.opciones = respuestas, opciones
        registro.append(opciones)
        if advertencia:
            opciones["logger"].warning(advertencia)

    def __enter__(self):
        return self

    def __exit__(self, *a):
        return False

    def extract_info(self, url, download=False):
        r = self.respuestas[url.split("v=")[-1] if "watch" in url else "busqueda"]
        if isinstance(r, Exception):
            raise r
        return r


def colector(respuestas, **kw):
    registro, pausas = [], []
    col = ColectorYouTubeWeb(Anonimizador("s"), fabrica_ytdlp=lambda o: YDLFalso(respuestas, o, registro),
                             dormir=pausas.append, **kw)
    return col, registro, pausas


def video(vid, dias, comentarios=()):
    return {"id": vid, "title": "Debate", "description": "llama al 5512345678", "timestamp": TS(dias),
            "channel": "Noticiero", "channel_id": "UCn", "view_count": 10, "comments": list(comentarios)}


def test_trae_videos_recientes_con_comentarios_y_respuestas():
    respuestas = {
        "busqueda": {"entries": [{"id": "v1"}, {"id": "v_viejo"}, {"id": "v_privado"}]},
        "v1": video("v1", 1, [
            {"id": "c1", "parent": "root", "text": "de acuerdo", "author_id": "UCa", "timestamp": TS(0.5), "like_count": 3},
            {"id": "c1.r", "parent": "c1", "text": "no", "author_id": "UCb", "timestamp": TS(0.4)},
            {"id": "c_viejo", "parent": "root", "text": "x", "author_id": "UCc", "timestamp": TS(30)},
        ]),
        "v_viejo": video("v_viejo", 40),
        "v_privado": Exception("Private video"),
    }
    col, registro, pausas = colector(respuestas)
    pubs = list(col.recolectar("debate", AHORA - timedelta(days=7)))
    assert [(p.tipo, p.id_externo) for p in pubs] == [("publicacion", "v1"), ("comentario", "c1"), ("respuesta", "c1.r")]
    v, c, r = pubs
    assert v.fuente == "Noticiero" and "[TEL]" in v.texto and v.metricas["vistas"] == 10
    assert c.padre_id == "v1" and c.metricas["likes"] == 3 and r.padre_id == "c1"
    assert c.autor_hash == Anonimizador("s").autor("youtube", "UCa")
    assert registro[0]["extract_flat"] is True
    assert registro[1]["extractor_args"]["youtube"]["comment_sort"] == ["new"]
    assert pausas == [2.0, 2.0]  # pausa entre videos, no antes del primero


def test_bloqueo_anti_bot_detiene_con_mensaje_claro():
    col, _, _ = colector({"busqueda": Exception("Sign in to confirm you're not a bot")})
    with pytest.raises(ErrorColector, match="no eres un bot"):
        list(col.recolectar("x", AHORA - timedelta(days=7)))


def test_bloqueo_que_llega_como_advertencia_tambien_detiene():
    registro = []
    col = ColectorYouTubeWeb(
        Anonimizador("s"), dormir=lambda s: None,
        fabrica_ytdlp=lambda o: YDLFalso({"busqueda": {"entries": [{"id": "v1"}]}, "v1": video("v1", 1)}, o, registro,
                                         advertencia="[youtube] v1: Sign in to confirm you're not a bot" if "getcomments" in o else None))
    with pytest.raises(ErrorColector, match="no eres un bot"):
        list(col.recolectar("x", AHORA - timedelta(days=7)))


def test_respeta_limite_de_comentarios():
    coms = [{"id": f"c{i}", "parent": "root", "text": "t", "author_id": "a", "timestamp": TS(0.1)} for i in range(10)]
    col, _, _ = colector({"busqueda": {"entries": [{"id": "v1"}]}, "v1": video("v1", 1, coms)})
    pubs = list(col.recolectar("x", AHORA - timedelta(days=7), limite=4))
    assert sum(p.tipo == "comentario" for p in pubs) == 4
