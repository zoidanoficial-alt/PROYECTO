import json
from datetime import datetime, timedelta, timezone

import pytest

from radar.almacen import Almacen
from radar.colectores.archivo import ImportadorArchivo
from radar.colectores.base import ClienteHTTP, ErrorColector, ErrorHTTP
from radar.colectores.bluesky import ColectorBluesky
from radar.colectores.meta import ColectorPaginaFacebook, ColectorThreads
from radar.colectores.youtube import ColectorYouTube
from radar.modelo import Anonimizador, Publicacion, parsear_fecha

AHORA = datetime(2026, 12, 7, 12, tzinfo=timezone.utc)
HACE_7D = AHORA - timedelta(days=7)


class Resp:
    def __init__(self, cuerpo, estado=200, headers=None):
        self.status_code, self.headers = estado, headers or {}
        self._cuerpo = cuerpo
        self.text = cuerpo if isinstance(cuerpo, str) else json.dumps(cuerpo)

    def json(self):
        return self._cuerpo


class SesionFalsa:
    """Responde según una función (método, url, params, json) -> Resp."""

    def __init__(self, rutas):
        self.rutas, self.llamadas = rutas, []

    def request(self, metodo, url, headers=None, timeout=None, params=None, json=None):
        self.llamadas.append({"metodo": metodo, "url": url, "headers": headers, "params": dict(params or {})})
        return self.rutas(metodo, url, params or {}, json)


def http(rutas):
    return ClienteHTTP(sesion=SesionFalsa(rutas), dormir=lambda s: None)


@pytest.fixture
def anon():
    return Anonimizador("sal-de-prueba")


# ---------------------------------------------------------------- modelo
def test_anonimizador_es_estable_y_no_revela_el_id(anon):
    h = anon.autor("youtube", "UC_usuario_real")
    assert h == anon.autor("youtube", "UC_usuario_real")
    assert "usuario" not in h and len(h) == 24
    assert h != anon.autor("bluesky", "UC_usuario_real")
    assert h != Anonimizador("otra-sal").autor("youtube", "UC_usuario_real")


def test_anonimizador_enmascara_correo_y_telefono(anon):
    t = anon.texto("escríbeme a juan.perez@gmail.com o al 55 1234 5678, voto 2027")
    assert "juan" not in t and "1234" not in t
    assert "[EMAIL]" in t and "[TEL]" in t and "2027" in t


def test_sal_obligatoria(monkeypatch):
    monkeypatch.delenv("RADAR_SAL", raising=False)
    with pytest.raises(RuntimeError, match="RADAR_SAL"):
        Anonimizador.desde_entorno()


def test_parsear_fecha_formatos():
    esperado = datetime(2026, 12, 1, 10, 0, tzinfo=timezone.utc)
    assert parsear_fecha("2026-12-01T10:00:00Z") == esperado
    assert parsear_fecha("2026-12-01T04:00:00-0600") == esperado
    assert parsear_fecha(esperado.timestamp()) == esperado


# ---------------------------------------------------------------- HTTP
def test_cliente_reintenta_429_y_luego_responde():
    respuestas = iter([Resp("lento", 429, {"Retry-After": "3"}), Resp({"ok": True})])
    esperas = []
    c = ClienteHTTP(sesion=SesionFalsa(lambda *a: next(respuestas)), dormir=esperas.append)
    assert c.get("https://x/api") == {"ok": True}
    assert esperas == [3.0]


def test_error_http_no_expone_tokens_de_la_url():
    c = http(lambda *a: Resp("prohibido", 403))
    with pytest.raises(ErrorHTTP) as e:
        c.get("https://graph.example/next?access_token=SECRETO")
    assert "SECRETO" not in str(e.value)


# ---------------------------------------------------------------- YouTube
def _comentario(cid, fecha, texto="buen punto", autor="UCautor"):
    return {"id": cid, "snippet": {"textOriginal": texto, "publishedAt": fecha, "likeCount": 2,
                                   "authorChannelId": {"value": autor}, "videoId": "v1"}}


def rutas_youtube(metodo, url, params, cuerpo):
    if url.endswith("/search"):
        return Resp({"items": [{"id": {"videoId": "v1"}, "snippet": {
            "title": "Debate", "description": "Tel 5512345678", "publishedAt": "2026-12-05T00:00:00Z",
            "channelId": "UCmedio", "channelTitle": "Noticiero MX"}}]})
    if params.get("videoId") == "v1":
        return Resp({"items": [
            {"snippet": {"totalReplyCount": 1,
                         "topLevelComment": _comentario("c1", "2026-12-06T00:00:00Z", "me escribes a a@b.mx")},
             "replies": {"comments": [_comentario("r1", "2026-12-06T01:00:00Z")]}},
            {"snippet": {"totalReplyCount": 0,
                         "topLevelComment": _comentario("c_viejo", "2026-11-01T00:00:00Z")}},
        ]})
    raise AssertionError(url)


def test_youtube_trae_video_comentarios_y_respuestas(anon):
    col = ColectorYouTube(anon, api_key="k", http=http(rutas_youtube))
    pubs = list(col.recolectar("debate", HACE_7D))
    assert [(p.tipo, p.id_externo) for p in pubs] == [
        ("publicacion", "v1"), ("comentario", "c1"), ("respuesta", "r1")]  # c_viejo se corta por fecha
    video, com, resp = pubs
    assert video.fuente == "Noticiero MX" and "[TEL]" in video.texto
    assert "[EMAIL]" in com.texto and com.metricas == {"likes": 2, "respuestas": 1}
    assert resp.padre_id == "c1" and com.padre_id == "v1"
    assert com.autor_hash == anon.autor("youtube", "UCautor")
    assert col.unidades_usadas == 101


def test_youtube_manda_la_clave_en_encabezado_no_en_url(anon):
    sesion = SesionFalsa(rutas_youtube)
    list(ColectorYouTube(anon, api_key="CLAVE", http=ClienteHTTP(sesion=sesion)).recolectar("x", HACE_7D))
    for llamada in sesion.llamadas:
        assert llamada["headers"]["X-Goog-Api-Key"] == "CLAVE"
        assert "CLAVE" not in json.dumps(llamada["params"])


def test_youtube_salta_videos_con_comentarios_desactivados(anon):
    def rutas(m, url, params, c):
        if url.endswith("/search"):
            return rutas_youtube(m, url, params, c)
        return Resp('{"error": {"errors": [{"reason": "commentsDisabled"}]}}', 403)
    pubs = list(ColectorYouTube(anon, api_key="k", http=http(rutas)).recolectar("x", HACE_7D))
    assert [p.tipo for p in pubs] == ["publicacion"]


def test_youtube_respeta_presupuesto_de_cuota(anon):
    col = ColectorYouTube(anon, api_key="k", http=http(rutas_youtube), presupuesto_unidades=50)
    with pytest.raises(ErrorColector, match="presupuesto"):
        list(col.recolectar("x", HACE_7D))


def test_youtube_exige_clave(anon, monkeypatch):
    monkeypatch.delenv("YOUTUBE_API_KEY", raising=False)
    with pytest.raises(ErrorColector):
        ColectorYouTube(anon)


# ---------------------------------------------------------------- Bluesky
def _post_bsky(n, respuesta_a=None):
    record = {"text": f"post {n}", "createdAt": "2026-12-06T10:00:00.000Z"}
    if respuesta_a:
        record["reply"] = {"parent": {"uri": respuesta_a}}
    return {"uri": f"at://did:plc:abc/app.bsky.feed.post/{n}", "author": {"did": "did:plc:abc"},
            "record": record, "indexedAt": "2026-12-06T10:00:01Z", "likeCount": 3, "replyCount": 1}


def test_bluesky_sin_cuenta_pagina_por_fecha_sin_cursor(anon):
    def post(n, fecha, padre=None):
        p = _post_bsky(n, padre)
        p["record"]["createdAt"] = fecha
        return p

    pedidos = []

    def rutas(m, url, params, c):
        assert url.startswith("https://api.bsky.app/") and "cursor" not in params
        pedidos.append(params.get("until"))
        if params.get("until") is None:
            return Resp({"posts": [post(1, "2026-12-06T10:00:00Z"), post(2, "2026-12-06T09:00:00Z", "at://padre")],
                         "cursor": "ignorado"})
        if params["until"] == "2026-12-06T09:00:00Z":
            # Bluesky puede repetir el post del borde: no debe contarse dos veces
            return Resp({"posts": [post(2, "2026-12-06T09:00:00Z"), post(3, "2026-12-06T08:00:00Z")]})
        return Resp({"posts": []})

    pubs = list(ColectorBluesky(anon, http=http(rutas), handle="", app_password="").recolectar("ine", HACE_7D))
    assert [p.id_externo.rsplit("/", 1)[-1] for p in pubs] == ["1", "2", "3"]
    assert pubs[1].tipo == "respuesta" and pubs[1].padre_id == "at://padre"
    assert pubs[0].url == "https://bsky.app/profile/did:plc:abc/post/1" and pubs[0].metricas["like"] == 3
    assert pedidos == [None, "2026-12-06T09:00:00Z", "2026-12-06T08:00:00Z"]


def test_bluesky_sin_cuenta_respeta_limite(anon):
    rutas = lambda *a: Resp({"posts": [_post_bsky(i) for i in range(50)]})
    col = ColectorBluesky(anon, http=http(rutas), handle="", app_password="")
    assert len(list(col.recolectar("ine", HACE_7D, limite=7))) == 7


def test_bluesky_con_cuenta_se_autentica_y_pagina(anon):
    def rutas(m, url, params, c):
        if url.endswith("createSession"):
            assert c == {"identifier": "yo.bsky.social", "password": "app-pass"}
            return Resp({"accessJwt": "JWT"})
        assert url.startswith("https://bsky.social/")
        if params.get("cursor") == "c2":
            return Resp({"posts": [_post_bsky(3)]})
        return Resp({"posts": [_post_bsky(1), _post_bsky(2)], "cursor": "c2"})
    sesion = SesionFalsa(rutas)
    col = ColectorBluesky(anon, http=ClienteHTTP(sesion=sesion), handle="yo.bsky.social", app_password="app-pass")
    assert len(list(col.recolectar("ine", HACE_7D))) == 3
    assert sesion.llamadas[-1]["headers"]["Authorization"] == "Bearer JWT"


# ---------------------------------------------------------------- Meta
def test_threads_sigue_la_paginacion(anon):
    def rutas(m, url, params, c):
        if url == "https://siguiente":
            return Resp({"data": [{"id": "t2", "text": "dos", "timestamp": "2026-12-06T00:00:00+0000"}]})
        assert params["q"] == "reforma" and params["search_type"] == "RECENT"
        return Resp({"data": [{"id": "t1", "text": "uno", "timestamp": "2026-12-06T00:00:00+0000",
                               "username": "alguien"}], "paging": {"next": "https://siguiente"}})
    pubs = list(ColectorThreads(anon, http=http(rutas), token="T").recolectar("reforma", HACE_7D))
    assert [p.id_externo for p in pubs] == ["t1", "t2"]
    assert pubs[0].autor_hash == anon.autor("threads", "alguien")


def test_facebook_trae_publicaciones_y_comentarios_de_la_pagina(anon):
    def rutas(m, url, params, c):
        if url.endswith("/123/posts"):
            return Resp({"data": [{"id": "123_1", "message": "Comunicado", "from": {"name": "Diputada X"},
                                   "created_time": "2026-12-05T00:00:00+0000"}]})
        if url.endswith("/123_1/comments"):
            return Resp({"data": [
                {"id": "k1", "message": "de acuerdo", "created_time": "2026-12-05T01:00:00+0000",
                 "from": {"id": "999"}, "like_count": 4},
                {"id": "k2", "message": "no", "created_time": "2026-12-05T02:00:00+0000",
                 "parent": {"id": "k1"}}]})
        raise AssertionError(url)
    pubs = list(ColectorPaginaFacebook(anon, http=http(rutas), token="T").recolectar("123", HACE_7D))
    post, k1, k2 = pubs
    assert post.fuente == "Diputada X" and post.tipo == "publicacion"
    assert k1.tipo == "comentario" and k1.padre_id == "123_1" and k1.metricas["likes"] == 4
    assert k2.tipo == "respuesta" and k2.padre_id == "k1" and k2.autor_hash == "anonimo"


# ---------------------------------------------------------------- archivo
def test_importador_csv_con_mapeo(anon, tmp_path):
    ruta = tmp_path / "tiktok.csv"
    ruta.write_text("comment_id,comment,created,user\n"
                    "1,que buen video,2026-12-06T00:00:00Z,@ana\n"
                    "2,viejo,2026-01-01T00:00:00Z,@beto\n", encoding="utf-8")
    imp = ImportadorArchivo(anon, "tiktok", mapeo={"id": "comment_id", "texto": "comment",
                                                   "fecha": "created", "autor": "user"})
    pubs = list(imp.recolectar(str(ruta), HACE_7D))
    assert len(pubs) == 1 and pubs[0].plataforma == "tiktok"
    assert pubs[0].autor_hash == anon.autor("tiktok", "@ana")


def test_importador_reporta_fila_invalida(anon, tmp_path):
    ruta = tmp_path / "malo.jsonl"
    ruta.write_text('{"id": "1", "texto": "x"}\n', encoding="utf-8")
    with pytest.raises(ErrorColector, match="fila 1"):
        list(ImportadorArchivo(anon, "tiktok").recolectar(str(ruta), HACE_7D))


# ---------------------------------------------------------------- almacén
def _pub(id_, likes=0):
    return Publicacion(plataforma="youtube", id_externo=id_, texto="t", fecha=AHORA,
                       autor_hash="h", metricas={"likes": likes})


def test_almacen_es_idempotente_y_actualiza_metricas(tmp_path):
    a = Almacen(str(tmp_path / "r.db"))
    corrida = a.iniciar_corrida("youtube", "x")
    assert a.guardar([_pub("1"), _pub("2")], corrida) == (2, 2)
    assert a.guardar([_pub("1", likes=9), _pub("3")], corrida) == (2, 1)
    a.cerrar_corrida(corrida, 4, 3)
    (fila,) = a.resumen()
    assert fila["n"] == 3
    likes = a.con.execute("SELECT metricas FROM publicaciones WHERE id_externo='1'").fetchone()[0]
    assert json.loads(likes) == {"likes": 9}
    assert a.corridas()[0]["nuevas"] == 3


def test_publicacion_exige_zona_horaria():
    with pytest.raises(ValueError):
        Publicacion(plataforma="x", id_externo="1", texto="", fecha=datetime(2026, 1, 1), autor_hash="h")
