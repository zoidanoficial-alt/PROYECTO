import http.client
import json
import threading
from datetime import datetime, timedelta, timezone
from http.server import ThreadingHTTPServer

import pytest

from radar.analisis.desinformacion import evaluar, senales_texto
from radar.app import Servicio, catalogo_para, crear_manejador
from radar.colectores.base import Colector, ErrorColector
from radar.modelo import Anonimizador, Publicacion

AHORA = datetime.now(timezone.utc)


class Falso(Colector):
    def __init__(self, anon, plataforma, textos, falla=False):
        super().__init__(anon)
        self.plataforma, self.textos, self.falla = plataforma, textos, falla

    def recolectar(self, consulta, desde, limite=1000):
        for i, (texto, padre) in enumerate(self.textos):
            yield Publicacion(self.plataforma, f"{consulta}-{i}", texto, AHORA - timedelta(hours=i),
                              f"autor{i}", tipo="respuesta" if padre else "publicacion", padre_id=padre)
        if self.falla:
            raise ErrorColector("se cortó")


TEXTOS = [("Subió otra vez la gasolina en Monterrey, 25 pesos el litro, qué coraje", None),
          ("Urgente: compartan antes de que lo borren, van a cerrar todas las gasolineras de CDMX", None),
          ("Eso es falso, fuente?", "gasolina-1"), ("Fake, ya lo desmintió Profeco", "gasolina-1"),
          ("Mentira, no es cierto", "gasolina-1"),
          ("Me encanta que en Jalisco la gasolina bajó, gracias", None)]


def _servicio(tmp_path, falla=False):
    def fabrica(plataforma, anon, profundidad):
        if plataforma == "threads":
            raise ErrorColector("sin navegador")
        return Falso(anon, plataforma, TEXTOS, falla=falla and plataforma == "youtube")
    return Servicio(tmp_path / "b", anon=Anonimizador("sal"), fabrica=fabrica)


def test_busqueda_completa(tmp_path):
    s = _servicio(tmp_path)
    t = s.iniciar("gasolina", 7, "rapida", ["youtube", "bluesky", "threads"], solo_mexico=False, en_hilo=False)
    assert t.estado == "listo", t.mensaje
    assert t.fuentes["threads"].estado == "omitida" and t.fuentes["bluesky"].n == len(TEXTOS)
    d = json.loads(s.datos_json(t.id))
    assert d["busqueda"]["consulta"] == "gasolina" and "consulta" in d["actores"]
    senales = {x for r in d["registros"] for x in r["de"]}
    assert {"rumor", "disputada"} <= senales
    assert s.historial()[0]["id"] == t.id


def test_error_de_fuente_conserva_lo_recolectado(tmp_path):
    t = _servicio(tmp_path, falla=True).iniciar("gasolina", 7, "rapida", ["youtube"], False, en_hilo=False)
    assert t.estado == "listo" and t.fuentes["youtube"].estado == "error" and t.fuentes["youtube"].n == len(TEXTOS)


def test_validaciones(tmp_path):
    s = _servicio(tmp_path)
    with pytest.raises(ValueError):
        s.iniciar("x", en_hilo=False)
    with pytest.raises(ValueError):
        s.iniciar("gasolina", plataformas=["x"], en_hilo=False)
    assert s.trabajo("../../etc") is None and s.datos_json("../x") is None


def test_catalogo_incluye_la_consulta():
    cat = catalogo_para("gasolina, diésel", None)
    assert cat.mencionados("El diesel subió") == ["consulta"]


def test_senales_de_desinformacion():
    assert "rumor" in senales_texto("URGENTE compartan antes de que lo borren")
    assert "conspiracion" in senales_texto("Despierten, es la agenda 2030")
    assert "verificacion" in senales_texto("Ya lo checó https://verificado.com.mx/nota")
    assert senales_texto("Hoy llovió en Puebla") == set()


def test_disputa_requiere_varias_respuestas():
    class F:
        def __init__(self, c, padre, texto):
            self.clave, self.plataforma, self.padre, self.texto, self.tipo = ("b", c), "b", padre, texto, "x"
    filas = [F("p", None, "dato"), F("r1", "p", "es falso"), F("r2", "p", "fake"), F("r3", "p", "ok")]
    assert "disputada" in evaluar(filas, set())[("b", "p")][0]
    assert ("b", "p") not in evaluar(filas[:3], set()) or "disputada" not in evaluar(filas[:3], set())[("b", "p")][0]


@pytest.fixture
def servidor(tmp_path):
    s = _servicio(tmp_path)
    httpd = ThreadingHTTPServer(("127.0.0.1", 0), None)
    puerto = httpd.server_address[1]
    httpd.RequestHandlerClass = crear_manejador(s, puerto)
    threading.Thread(target=httpd.serve_forever, daemon=True).start()
    yield puerto
    httpd.shutdown()


def _pedir(puerto, metodo, ruta, cuerpo=None, headers=None):
    c = http.client.HTTPConnection("127.0.0.1", puerto)
    c.request(metodo, ruta, body=cuerpo, headers={"Host": f"127.0.0.1:{puerto}", **(headers or {})})
    r = c.getresponse()
    return r.status, r.read().decode()


def test_http_seguridad_y_flujo(servidor):
    assert _pedir(servidor, "GET", "/api/estado", headers={"Host": "malo.com"})[0] == 403
    assert _pedir(servidor, "POST", "/api/buscar", "consulta=x",
                  {"Content-Type": "application/x-www-form-urlencoded"})[0] == 415
    st, html = _pedir(servidor, "GET", "/")
    assert st == 200 and 'const MODO = "app"' in html
    st, cuerpo = _pedir(servidor, "POST", "/api/buscar", json.dumps({"consulta": "gasolina", "plataformas": ["bluesky"],
                        "solo_mexico": False}), {"Content-Type": "application/json"})
    assert st == 202
    ident = json.loads(cuerpo)["id"]
    for _ in range(100):
        st, cuerpo = _pedir(servidor, "GET", f"/api/trabajo/{ident}")
        if json.loads(cuerpo)["estado"] in ("listo", "error"):
            break
        threading.Event().wait(0.05)
    assert json.loads(cuerpo)["estado"] == "listo"
    st, html = _pedir(servidor, "GET", f"/api/trabajo/{ident}/dashboard.html")
    assert st == 200 and 'const MODO = "estatico"' in html and "gasolina" in html


def test_modo_servidor_exige_clave(tmp_path):
    import base64
    s = _servicio(tmp_path)
    httpd = ThreadingHTTPServer(("127.0.0.1", 0), None)
    puerto = httpd.server_address[1]
    httpd.RequestHandlerClass = crear_manejador(s, puerto, clave="clave-larga-segura")
    threading.Thread(target=httpd.serve_forever, daemon=True).start()
    try:
        assert _pedir(puerto, "GET", "/salud", headers={"Host": "radar.ejemplo.com"})[0] == 200
        assert _pedir(puerto, "GET", "/", headers={"Host": "radar.ejemplo.com"})[0] == 401
        mala = "Basic " + base64.b64encode(b"yo:otra").decode()
        assert _pedir(puerto, "GET", "/api/estado", headers={"Authorization": mala})[0] == 401
        buena = "Basic " + base64.b64encode("yo:clave-larga-segura".encode()).decode()
        st, _ = _pedir(puerto, "GET", "/api/estado", headers={"Host": "radar.ejemplo.com", "Authorization": buena})
        assert st == 200
    finally:
        httpd.shutdown()


def test_servidor_sin_clave_no_arranca(tmp_path):
    from radar.app import servir
    with pytest.raises(SystemExit):
        servir(_servicio(tmp_path), 0, abrir=False, servidor=True, clave=None)
