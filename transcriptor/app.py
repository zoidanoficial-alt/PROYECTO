"""Transcriptor: servidor web local. Ejecuta `python app.py` y se abre en el navegador."""

import argparse
import ipaddress
import json
import logging
import queue
import re
import threading
import time
import traceback
import uuid
import webbrowser
from pathlib import Path
from urllib.parse import quote, urlsplit

from flask import Flask, Response, abort, cli, jsonify, request, send_from_directory

import motor
import pdf
import texto
import traductor

AQUI = Path(__file__).resolve().parent
DATOS = AQUI / "datos"
INTERNOS = ("segmentos", "traduccion", "opciones", "archivo", "cancelar")


class Trabajos:
    """Cola de un solo trabajador; cada transcripción terminada se guarda como JSON."""

    def __init__(self, carpeta):
        self.carpeta = Path(carpeta)
        self.subidas = self.carpeta / "subidas"
        self.subidas.mkdir(parents=True, exist_ok=True)
        for viejo in self.subidas.iterdir():  # restos de un cierre a medias
            viejo.unlink()
        self.todos = {}
        for ruta in self.carpeta.glob("*.json"):
            try:
                t = json.loads(ruta.read_text(encoding="utf-8"))
                self.todos[t["id"]] = t
            except (ValueError, KeyError):
                print(f"Ignoro un archivo dañado: {ruta.name}")
        self.cola = queue.Queue()
        threading.Thread(target=self._trabajar, daemon=True).start()

    def agregar(self, opciones, url=None, archivo=None, titulo=None):
        t = {
            "id": uuid.uuid4().hex[:12],
            "creado": time.time(),
            "estado": "en_cola",
            "paso": "En espera",
            "avance": None,
            "url": url,
            "titulo": titulo or url,
            "autor": "",
            "opciones": opciones,
            "archivo": str(archivo) if archivo else None,
        }
        self.todos[t["id"]] = t
        self.cola.put(t["id"])
        return t

    def borrar(self, id_):
        t = self.todos.pop(id_)
        t["cancelar"] = True
        (self.carpeta / f"{id_}.json").unlink(missing_ok=True)
        if t["estado"] == "en_cola":
            self._borrar_subida(t)

    def traducir(self, t):
        t["opciones"] = {**t.get("opciones", {}), "traducir": True}
        t.update(estado="en_cola", paso="En espera", avance=None, aviso=None, archivo=None)
        self.cola.put(t["id"])

    @staticmethod
    def _traducir(t, avisar, revisar):
        t["aviso"] = None
        try:
            t["traduccion"] = traductor.traducir(t["segmentos"], t["idioma"], avisar, revisar)
        except traductor.SinTraduccion as e:
            t["aviso"] = str(e)
        except motor.Cancelado:
            raise
        except Exception:
            traceback.print_exc()
            t["aviso"] = "Falló la traducción. Te dejo el texto original."

    def _guardar(self, t):
        fuera = ("archivo", "cancelar", "paso", "avance")
        guardar = {k: v for k, v in list(t.items()) if k not in fuera} | {"estado": "listo"}
        (self.carpeta / f"{t['id']}.json").write_text(
            json.dumps(guardar, ensure_ascii=False), encoding="utf-8"
        )

    @staticmethod
    def _borrar_subida(t):
        if t.get("archivo"):
            Path(t["archivo"]).unlink(missing_ok=True)

    def _trabajar(self):
        while True:
            t = self.todos.get(self.cola.get())
            if t:
                self._procesar(t)

    def _procesar(self, t):
        def avisar(paso, avance):
            t["paso"], t["avance"] = paso, avance

        def revisar():
            if t.get("cancelar"):
                raise motor.Cancelado

        t["estado"] = "en_proceso"
        try:
            if not t.get("segmentos"):
                if t["archivo"]:
                    resultado = motor.transcribir(t["archivo"], t, avisar, revisar)
                else:
                    resultado = motor.procesar_link(t, avisar, revisar)
                t["segmentos"], t["idioma"], t["fuente"] = resultado
                revisar()
                self._guardar(t)  # antes de traducir: si se cierra la app, no se pierde
            if t["opciones"].get("traducir") and t["idioma"] != "es":
                self._traducir(t, avisar, revisar)
                self._guardar(t)
            t["estado"] = "listo"
            if t.get("cancelar"):  # se borró justo mientras se guardaba
                (self.carpeta / f"{t['id']}.json").unlink(missing_ok=True)
        except motor.Cancelado:
            pass
        except motor.ErrorClaro as e:
            t["error"], t["estado"] = str(e), "error"
        except Exception as e:
            traceback.print_exc()
            t["error"], t["estado"] = f"Algo falló: {e}", "error"
        finally:
            self._borrar_subida(t)


def leer_opciones(d):
    def una_de(clave, validas, defecto=None):
        return d.get(clave) if d.get(clave) in validas else defecto

    return {
        "modelo": una_de("modelo", motor.MODELOS, "small"),
        "idioma": una_de("idioma", motor.IDIOMAS),
        "navegador": una_de("navegador", motor.NAVEGADORES),
        "subtitulos": d.get("subtitulos") in (True, "true"),
        "traducir": d.get("traducir") in (True, "true"),
    }


def buscar_link(crudo):
    """Acepta el texto que copian TikTok e Instagram al compartir, con el link en medio."""
    m = re.search(r"https?://\S+", crudo)
    if m:
        return m.group()
    crudo = crudo.strip()
    if re.fullmatch(r"[\w-]+(\.[\w-]+)+/\S*", crudo):
        return "https://" + crudo
    return None


def host_local(host):
    nombre = urlsplit("//" + host).hostname or ""
    if nombre == "localhost":
        return True
    try:
        ipaddress.ip_address(nombre)
        return True
    except ValueError:
        return False


def crear_app(carpeta=DATOS):
    app = Flask(__name__, static_folder=None)
    trabajos = Trabajos(carpeta)
    app.trabajos = trabajos

    @app.before_request
    def solo_esta_app():
        # Impide que otra página web abierta en el navegador use este servidor.
        if not host_local(request.host):
            abort(403)
        origen = request.headers.get("Origin")
        if request.method != "GET" and origen and urlsplit(origen).netloc != request.host:
            abort(403)

    def buscar(id_):
        return trabajos.todos.get(id_) or abort(404)

    def resumen(t):
        r = {k: v for k, v in list(t.items()) if k not in INTERNOS}
        return r | {"con_texto": bool(t.get("segmentos"))}

    @app.get("/")
    def inicio():
        return send_from_directory(AQUI / "web", "index.html")

    @app.get("/api/trabajos")
    def listar():
        orden = sorted(list(trabajos.todos.values()), key=lambda t: -t["creado"])
        return jsonify([resumen(t) for t in orden])

    @app.post("/api/trabajos")
    def crear():
        if request.files:
            subido = request.files.get("archivo")
            if not subido or not subido.filename:
                return jsonify(error="Elige un archivo de video o audio."), 400
            destino = trabajos.subidas / uuid.uuid4().hex
            subido.save(destino)
            t = trabajos.agregar(
                leer_opciones(request.form), archivo=destino, titulo=subido.filename
            )
        else:
            d = request.get_json(silent=True)
            d = d if isinstance(d, dict) else {}
            url = buscar_link(str(d.get("url", "")))
            if not url:
                return jsonify(error="Eso no parece un link. Pega la dirección completa del video."), 400
            t = trabajos.agregar(leer_opciones(d), url=url)
        return jsonify(resumen(t)), 201

    @app.get("/api/trabajos/<id_>")
    def ver(id_):
        t = buscar(id_)
        return jsonify(resumen(t) | {
            "parrafos": texto.parrafos(t.get("segmentos") or []),
            "parrafos_es": texto.parrafos(t.get("traduccion") or []),
        })

    @app.post("/api/trabajos/<id_>/traducir")
    def traducir(id_):
        t = buscar(id_)
        if t["estado"] != "listo":
            return jsonify(error="Espera a que termine la transcripción."), 409
        trabajos.traducir(t)
        return jsonify(resumen(t))

    @app.delete("/api/trabajos/<id_>")
    def borrar(id_):
        buscar(id_)
        trabajos.borrar(id_)
        return "", 204

    @app.get("/api/trabajos/<id_>/descargar.<ext>")
    def descargar(id_, ext):
        t = buscar(id_)
        if t["estado"] != "listo" or ext not in ("txt", "srt", "pdf"):
            abort(404)
        en_espanol = request.args.get("version") == "es" and bool(t.get("traduccion"))
        segmentos = t["traduccion"] if en_espanol else t["segmentos"]
        tiempos = request.args.get("tiempos") == "1"
        tipo = "text/plain"
        if ext == "srt":
            cuerpo = texto.a_srt(segmentos)
        elif ext == "txt":
            cuerpo = texto.a_txt(segmentos, tiempos)
        else:
            detalle = [t.get("autor"), texto.reloj(t["duracion"]) if t.get("duracion") else None,
                       "Traducido al español" if en_espanol else None]
            datos = [", ".join(d for d in detalle if d), t.get("url")]
            cuerpo, tipo = pdf.crear(t["titulo"], datos, segmentos, tiempos), "application/pdf"
        nombre = re.sub(r"[^\w .-]+", "", t["titulo"]).strip(" .")[:80] or "transcripcion"
        if en_espanol:
            nombre += " (español)"
        r = Response(cuerpo, mimetype=tipo)
        r.headers["Content-Disposition"] = f"attachment; filename*=UTF-8''{quote(f'{nombre}.{ext}')}"
        return r

    return app


def main():
    p = argparse.ArgumentParser(description="Transcriptor de videos local")
    p.add_argument("--puerto", type=int, default=8765)
    p.add_argument("--red", action="store_true", help="permite entrar desde tu celular en el mismo WiFi")
    p.add_argument("--sin-navegador", action="store_true", help="no abre el navegador")
    a = p.parse_args()
    app = crear_app()
    url = f"http://localhost:{a.puerto}"
    print(f"\n  Transcriptor listo en {url}\n  Para cerrarlo: Ctrl+C\n")
    if a.red:
        print("  Modo red: cualquiera en tu WiFi puede entrar con la IP de esta computadora.\n")
    if not a.sin_navegador:
        threading.Timer(1, webbrowser.open, [url]).start()
    # Sin el registro de cada petición ni el aviso de servidor de desarrollo: es de uso local.
    logging.getLogger("werkzeug").setLevel(logging.ERROR)
    cli.show_server_banner = lambda *_: None
    app.run(host="0.0.0.0" if a.red else "127.0.0.1", port=a.puerto, threaded=True)


if __name__ == "__main__":
    main()
