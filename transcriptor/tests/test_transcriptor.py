import json
import sys
import time
from pathlib import Path

import pytest

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

import app as servidor  # noqa: E402
import motor  # noqa: E402
import texto  # noqa: E402

SEG = [
    {"inicio": 0, "fin": 1.5, "texto": "Hola a todos."},
    {"inicio": 1.6, "fin": 3, "texto": "Bienvenidos."},
    {"inicio": 3661.0, "fin": 3662.25, "texto": "Adiós."},
]


def test_txt_y_srt():
    assert texto.a_txt(SEG) == "Hola a todos. Bienvenidos.\n\nAdiós.\n"
    assert texto.a_txt(SEG, True).endswith("[1:01:01] Adiós.\n")
    assert "3\n01:01:01,000 --> 01:01:02,250\nAdiós.\n" in texto.a_srt(SEG)


def test_parrafos_sin_puntuacion_no_crecen_sin_limite():
    segs = [{"inicio": i, "fin": i + 1, "texto": "palabra " * 5 + "x"} for i in range(100)]
    assert max(len(p["texto"]) for p in texto.parrafos(segs)) < 900


def test_json3_encimado():
    datos = {"events": [
        {"tStartMs": 0, "dDurationMs": 5000, "segs": [{"utf8": "hola"}, {"utf8": " mundo"}]},
        {"tStartMs": 2000, "segs": [{"utf8": "\n"}]},
        {"tStartMs": 2500, "dDurationMs": 3000, "segs": [{"utf8": "qué\ntal"}]},
    ]}
    assert texto.de_json3(datos) == [
        {"inicio": 0, "fin": 2.5, "texto": "hola mundo"},
        {"inicio": 2.5, "fin": 5.5, "texto": "qué tal"},
    ]


def test_subtitulos_solo_en_idioma_original():
    f = lambda u: [{"ext": "vtt", "url": "x"}, {"ext": "json3", "url": u}]
    auto = {"es": f("traducido"), "en-orig": f("orig"), "en": f("en")}
    assert motor.elegir_subtitulos({"automatic_captions": auto}) == ("en", "orig")
    assert motor.elegir_subtitulos({"automatic_captions": auto}, "es") is None
    assert motor.elegir_subtitulos(
        {"language": "en", "subtitles": {"en": f("manual")}, "automatic_captions": auto}
    ) == ("en", "manual")
    assert motor.elegir_subtitulos({"language": "en", "subtitles": {"es": f("traduccion")}}) is None
    assert motor.elegir_subtitulos({}) is None


@pytest.mark.parametrize("crudo,url", [
    ("https://youtu.be/abc", "https://youtu.be/abc"),
    ("Mira esto https://vm.tiktok.com/ZM/ jaja", "https://vm.tiktok.com/ZM/"),
    ("www.instagram.com/reel/abc/", "https://www.instagram.com/reel/abc/"),
    ("hola", None), ("file:///etc/passwd", None), ("", None),
])
def test_buscar_link(crudo, url):
    assert servidor.buscar_link(crudo) == url


@pytest.fixture
def app(tmp_path):
    return servidor.crear_app(tmp_path)


def esperar(c, id_):
    for _ in range(200):
        t = c.get(f"/api/trabajos/{id_}").json
        if t["estado"] in ("listo", "error"):
            return t
        time.sleep(0.02)
    raise AssertionError("no terminó")


def test_flujo_completo_y_persistencia(app, tmp_path, monkeypatch):
    def falso(t, avisar, revisar):
        t["titulo"] = "Mi vídeo / uno"
        return SEG, "es", "Whisper small"

    monkeypatch.setattr(motor, "procesar_link", falso)
    c = app.test_client()
    r = c.post("/api/trabajos", json={"url": "https://youtu.be/abc"})
    assert r.status_code == 201
    id_ = r.json["id"]
    t = esperar(c, id_)
    assert t["estado"] == "listo" and len(t["parrafos"]) == 2
    assert "Adiós" in c.get(f"/api/trabajos/{id_}/descargar.txt").text
    assert "-->" in c.get(f"/api/trabajos/{id_}/descargar.srt").text
    assert json.loads((tmp_path / f"{id_}.json").read_text("utf-8"))["estado"] == "listo"

    otro = servidor.crear_app(tmp_path).test_client()
    assert [x["id"] for x in otro.get("/api/trabajos").json] == [id_]
    assert otro.delete(f"/api/trabajos/{id_}").status_code == 204
    assert not list(tmp_path.glob("*.json"))


def test_cancelar_en_proceso_no_guarda(app, tmp_path, monkeypatch):
    def lento(t, avisar, revisar):
        while True:
            revisar()
            time.sleep(0.01)

    monkeypatch.setattr(motor, "procesar_link", lento)
    c = app.test_client()
    id_ = c.post("/api/trabajos", json={"url": "https://a.com/v"}).json["id"]
    time.sleep(0.1)
    c.delete(f"/api/trabajos/{id_}")
    monkeypatch.setattr(motor, "procesar_link", lambda *a: (SEG, "es", "x"))
    id2 = c.post("/api/trabajos", json={"url": "https://a.com/v2"}).json["id"]
    assert esperar(c, id2)["estado"] == "listo"  # el trabajador quedó libre
    assert not (tmp_path / f"{id_}.json").exists()


def test_archivo_que_no_es_video(app, tmp_path):
    import io

    c = app.test_client()
    r = c.post("/api/trabajos", data={"archivo": (io.BytesIO(b"no soy video"), "x.mp4")})
    t = esperar(c, r.json["id"])
    assert t["estado"] == "error" and "No pude abrir" in t["error"]


def test_rechaza_otras_paginas(app):
    c = app.test_client()
    assert c.get("/api/trabajos", headers={"Host": "malo.com"}).status_code == 403
    r = c.post("/api/trabajos", json={"url": "https://a.com/v"}, headers={"Origin": "https://malo.com"})
    assert r.status_code == 403
    assert c.post("/api/trabajos", json={"url": "hola"}).status_code == 400
