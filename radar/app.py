"""Aplicación local: escribes un tema y el radar lo investiga en vivo.

    python -m radar app            # abre http://127.0.0.1:8765

Flujo de cada búsqueda (un hilo en segundo plano):
  1. recolecta en paralelo en las fuentes elegidas (YouTube, Bluesky, Threads)
  2. guarda todo en una base propia de esa búsqueda (radar_busquedas/<id>/)
  3. corre el análisis completo: país, actores + el tema buscado, coordinación,
     postura, emociones, técnicas, desinformación y narrativas
  4. deja listos los datos del dashboard

Dos modos:
  * local (por defecto): escucha solo en 127.0.0.1 y exige que el Host sea
    local (evita "DNS rebinding"). Sin contraseña: solo tu máquina llega.
  * servidor (`--servidor`, para publicarla en internet): escucha en 0.0.0.0,
    toma el puerto de $PORT y EXIGE contraseña (variable RADAR_CLAVE) con
    autenticación HTTP Basic. Usar siempre detrás de HTTPS (los servicios de
    hosting lo ponen solos).
En ambos, las peticiones POST deben ser JSON (otra página no puede disparar
búsquedas desde tu navegador) y las llaves de las APIs nunca llegan al navegador.
"""
from __future__ import annotations

import base64
import hmac
import json
import os
import re
import secrets
import threading
import time
import traceback
import unicodedata
from concurrent.futures import ThreadPoolExecutor
from dataclasses import asdict, dataclass, field
from datetime import datetime, timedelta, timezone
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from typing import Callable

from .almacen import Almacen
from .analisis.actores import Actor, CatalogoActores
from .analisis.dashboard import _json_seguro, datos as datos_dashboard, pagina
from .analisis.pipeline import analizar
from .analisis.postura import ClasificadorEntrenado, ClasificadorLexico
from .colectores.base import Colector, ErrorColector
from .modelo import Anonimizador

FUENTES = ("youtube", "bluesky", "threads")
PROFUNDIDAD = {  # límite por fuente, videos de YouTube, comentarios por video
    "rapida": (250, 8, 40),
    "normal": (800, 20, 60),
    "profunda": (2500, 40, 120),
}
_RE_ID = re.compile(r"^[a-z0-9-]{1,80}$")


def describir_fuentes() -> dict:
    yt = "API oficial" if os.environ.get("YOUTUBE_API_KEY") else "web (yt-dlp)"
    th = "API oficial" if os.environ.get("THREADS_ACCESS_TOKEN") else "web pública (navegador)"
    try:
        import playwright  # noqa: F401
        threads_ok = True
    except ImportError:
        threads_ok, th = False, "falta instalar playwright"
    return {"youtube": {"disponible": True, "modo": yt},
            "bluesky": {"disponible": True, "modo": "API pública"},
            "threads": {"disponible": threads_ok, "modo": th}}


def crear_colector(plataforma: str, anon: Anonimizador, profundidad: str) -> Colector:
    _, videos, por_video = PROFUNDIDAD[profundidad]
    if plataforma == "youtube":
        if os.environ.get("YOUTUBE_API_KEY"):
            from .colectores.youtube import ColectorYouTube
            return ColectorYouTube(anon, max_videos=videos, comentarios_por_video=por_video, orden="relevance")
        from .colectores.youtube_web import ColectorYouTubeWeb
        return ColectorYouTubeWeb(anon, max_videos=videos, comentarios_por_video=por_video)
    from .orquestador import fabricar
    return fabricar(plataforma, anon)


def _slug(texto: str) -> str:
    t = unicodedata.normalize("NFKD", texto).encode("ascii", "ignore").decode().lower()
    return re.sub(r"[^a-z0-9]+", "-", t).strip("-")[:40] or "busqueda"


def catalogo_para(consulta: str, base: CatalogoActores | None) -> CatalogoActores:
    """Los actores de siempre + el tema buscado como un actor más, para medir
    postura a favor / en contra de lo que escribiste."""
    actores = list(base.actores.values()) if base else []
    terminos = [t.strip() for t in consulta.split(",") if t.strip()]
    actores.append(Actor("consulta", consulta.strip()[:60], alias=terminos, bloque="busqueda"))
    return CatalogoActores(actores)


@dataclass
class Fuente:
    estado: str = "pendiente"  # pendiente, trabajando, listo, error, omitida
    n: int = 0
    modo: str = ""
    error: str | None = None


@dataclass
class Trabajo:
    id: str
    consulta: str
    dias: int
    profundidad: str
    solo_mexico: bool
    fuentes: dict[str, Fuente]
    estado: str = "recolectando"
    mensaje: str = "Recolectando…"
    inicio: str = field(default_factory=lambda: datetime.now(timezone.utc).isoformat(timespec="seconds"))
    fin: str | None = None
    n: int = 0

    def publico(self) -> dict:
        d = asdict(self)
        d["fuentes"] = {k: asdict(v) for k, v in self.fuentes.items()}
        return d


class Servicio:
    def __init__(self, carpeta: str | Path = "radar_busquedas", actores: str | Path | None = None,
                 anon: Anonimizador | None = None,
                 fabrica: Callable[[str, Anonimizador, str], Colector] = crear_colector,
                 modelo_postura: str | Path | None = None):
        self.carpeta = Path(carpeta)
        self.carpeta.mkdir(parents=True, exist_ok=True)
        self.anon = anon or self._anonimizador()
        self.fabrica = fabrica
        self.base = CatalogoActores.cargar(actores) if actores and Path(actores).exists() else None
        self.modelo_postura = modelo_postura
        self.trabajos: dict[str, Trabajo] = {}
        self.activo: str | None = None
        self._candado = threading.Lock()

    def _anonimizador(self) -> Anonimizador:
        if os.environ.get("RADAR_SAL"):
            return Anonimizador.desde_entorno()
        # Sin RADAR_SAL, una sal aleatoria guardada solo para ti (permisos 600).
        ruta = self.carpeta / ".sal"
        if not ruta.exists():
            ruta.write_text(secrets.token_hex(32))
            ruta.chmod(0o600)
        return Anonimizador(ruta.read_text().strip())

    # ---------- búsquedas ----------
    def iniciar(self, consulta: str, dias: int = 7, profundidad: str = "normal",
                plataformas: list[str] | None = None, solo_mexico: bool = True, en_hilo: bool = True) -> Trabajo:
        consulta = " ".join(str(consulta).split())
        if not 2 <= len(consulta) <= 200:
            raise ValueError("Escribe un tema de 2 a 200 caracteres.")
        if profundidad not in PROFUNDIDAD:
            raise ValueError("Profundidad no válida.")
        dias = max(1, min(int(dias), 30))
        plataformas = [p for p in (plataformas or FUENTES) if p in FUENTES]
        if not plataformas:
            raise ValueError("Elige al menos una fuente.")
        with self._candado:
            if self.activo and self.trabajos[self.activo].estado not in ("listo", "error"):
                raise RuntimeError("Ya hay una búsqueda en curso; espera a que termine.")
            ident = f"{_slug(consulta)}-{datetime.now():%Y%m%d-%H%M%S}"
            t = Trabajo(ident, consulta, dias, profundidad, bool(solo_mexico), {p: Fuente() for p in plataformas})
            self.trabajos[ident], self.activo = t, ident
        if en_hilo:
            threading.Thread(target=self._correr, args=(t,), daemon=True).start()
        else:
            self._correr(t)
        return t

    def _recolectar(self, t: Trabajo, plataforma: str, desde: datetime) -> list:
        f = t.fuentes[plataforma]
        pubs = []
        try:
            colector = self.fabrica(plataforma, self.anon, t.profundidad)
            f.modo = describir_fuentes()[plataforma]["modo"]
        except (ErrorColector, RuntimeError) as e:
            f.estado, f.error = "omitida", str(e)
            return pubs
        f.estado = "trabajando"
        limite = PROFUNDIDAD[t.profundidad][0]
        try:
            for terminos in [x.strip() for x in t.consulta.split(",") if x.strip()]:
                for pub in colector.recolectar(terminos, desde, max(50, limite // max(1, t.consulta.count(",") + 1))):
                    pubs.append(pub)
                    f.n = len(pubs)
            f.estado = "listo"
        except Exception as e:  # lo recolectado antes del error se conserva
            f.estado, f.error = "error", str(e)[:300]
        return pubs

    def _correr(self, t: Trabajo) -> None:
        dir_ = self.carpeta / t.id
        try:
            dir_.mkdir(parents=True, exist_ok=True)
            desde = datetime.now(timezone.utc) - timedelta(days=t.dias)
            with ThreadPoolExecutor(max_workers=len(t.fuentes)) as ex:
                lotes = dict(zip(t.fuentes, ex.map(lambda p: self._recolectar(t, p, desde), t.fuentes)))
            total = sum(len(v) for v in lotes.values())
            if not total:
                errores = "; ".join(f"{p}: {f.error}" for p, f in t.fuentes.items() if f.error)
                raise RuntimeError("No se encontró nada." + (f" Detalles: {errores}" if errores else ""))
            t.estado, t.mensaje = "analizando", f"Analizando {total} publicaciones…"
            alm = Almacen(str(dir_ / "radar.db"))
            for plataforma, pubs in lotes.items():
                corrida = alm.iniciar_corrida(plataforma, t.consulta)
                alm.guardar(pubs, corrida)
                f = t.fuentes[plataforma]
                alm.cerrar_corrida(corrida, len(pubs), alm.nuevas_de_corrida(corrida), f.error)
            catalogo = catalogo_para(t.consulta, self.base)
            modelo = ClasificadorEntrenado.cargar(self.modelo_postura) if self.modelo_postura else None
            analizar(alm.con, catalogo, modelo or ClasificadorLexico(catalogo), aviso=lambda *_: None)
            busqueda = {"consulta": t.consulta, "dias": t.dias, "profundidad": t.profundidad,
                        "fuentes": {k: asdict(v) for k, v in t.fuentes.items()}}
            d = datos_dashboard(alm.con, catalogo, t.solo_mexico, busqueda)
            alm.con.close()
            (dir_ / "datos.json").write_text(_json_seguro(d), encoding="utf-8")
            t.n = len(d["registros"])
            t.estado = "listo"
            t.mensaje = f"Listo: {t.n} publicaciones analizadas de {total} recolectadas."
            if t.solo_mexico and t.n < 0.3 * total:
                t.mensaje += (" La mayoría no se pudo ubicar en México (en Bluesky predomina España);"
                              " desmarca «Solo conversación de México» para verlas todas.")
        except Exception as e:
            t.estado, t.mensaje = "error", f"Error: {e}"
            traceback.print_exc()
        finally:
            t.fin = datetime.now(timezone.utc).isoformat(timespec="seconds")
            if dir_.exists():
                (dir_ / "meta.json").write_text(json.dumps(t.publico(), ensure_ascii=False), encoding="utf-8")

    # ---------- consultas ----------
    def trabajo(self, ident: str) -> dict | None:
        if not _RE_ID.match(ident):
            return None
        if ident in self.trabajos:
            return self.trabajos[ident].publico()
        meta = self.carpeta / ident / "meta.json"
        return json.loads(meta.read_text(encoding="utf-8")) if meta.exists() else None

    def datos_json(self, ident: str) -> str | None:
        if not _RE_ID.match(ident):
            return None
        ruta = self.carpeta / ident / "datos.json"
        return ruta.read_text(encoding="utf-8") if ruta.exists() else None

    def historial(self) -> list[dict]:
        salida = []
        for meta in self.carpeta.glob("*/meta.json"):
            m = json.loads(meta.read_text(encoding="utf-8"))
            if m.get("estado") == "listo":
                salida.append({"id": m["id"], "consulta": m["consulta"], "fecha": m["inicio"], "n": m.get("n", 0)})
        return sorted(salida, key=lambda x: x["fecha"], reverse=True)

    def estado(self) -> dict:
        activo = self.activo if self.activo and self.trabajos[self.activo].estado not in ("listo", "error") else None
        return {"fuentes": describir_fuentes(), "historial": self.historial(), "trabajo_activo": activo}


def crear_manejador(servicio: Servicio, puerto: int, clave: str | None = None):
    """Con `clave`, todo (salvo /salud) exige usuario cualquiera + esa contraseña
    y no se revisa el Host; sin `clave`, solo se aceptan Host locales."""
    hosts = {f"127.0.0.1:{puerto}", f"localhost:{puerto}"}
    esperado = clave.encode("utf-8") if clave else None

    class Manejador(BaseHTTPRequestHandler):
        server_version = "Radar"

        def log_message(self, *a):  # silencioso
            pass

        def _enviar(self, codigo: int, cuerpo: str | bytes, tipo: str = "application/json; charset=utf-8",
                    extra: dict | None = None):
            datos = cuerpo.encode("utf-8") if isinstance(cuerpo, str) else cuerpo
            self.send_response(codigo)
            self.send_header("Content-Type", tipo)
            self.send_header("Content-Length", str(len(datos)))
            self.send_header("Cache-Control", "no-store")
            self.send_header("X-Content-Type-Options", "nosniff")
            self.send_header("X-Frame-Options", "DENY")
            for k, v in (extra or {}).items():
                self.send_header(k, v)
            self.end_headers()
            self.wfile.write(datos)

        def _json(self, codigo: int, obj) -> None:
            self._enviar(codigo, json.dumps(obj, ensure_ascii=False))

        def _autorizado(self) -> bool:
            encabezado = self.headers.get("Authorization") or ""
            if encabezado.startswith("Basic "):
                try:
                    _, _, dada = base64.b64decode(encabezado[6:]).decode("utf-8").partition(":")
                    if hmac.compare_digest(dada.encode("utf-8"), esperado):
                        return True
                except ValueError:
                    pass
                time.sleep(1)  # frena intentos de adivinar la contraseña
            self.send_response(401)
            self.send_header("WWW-Authenticate", 'Basic realm="Radar", charset="UTF-8"')
            self.send_header("Content-Length", "0")
            self.end_headers()
            return False

        def _host_ok(self) -> bool:
            if esperado is not None:
                return self._autorizado()
            if self.headers.get("Host") not in hosts:
                self._json(403, {"error": "host no permitido"})
                return False
            return True

        def do_GET(self):
            ruta = self.path.split("?", 1)[0]
            if ruta == "/salud":  # para el chequeo de vida del hosting; no revela nada
                return self._json(200, {"ok": True})
            if not self._host_ok():
                return
            if ruta == "/":
                return self._enviar(200, pagina(modo="app"), "text/html; charset=utf-8")
            if ruta == "/api/estado":
                return self._json(200, servicio.estado())
            m = re.fullmatch(r"/api/trabajo/([^/]+)(/datos|/dashboard\.html)?", ruta)
            if m:
                ident, sub = m.group(1), m.group(2)
                if not sub:
                    t = servicio.trabajo(ident)
                    return self._json(200, t) if t else self._json(404, {"error": "no existe"})
                d = servicio.datos_json(ident)
                if d is None:
                    return self._json(404, {"error": "sin resultados"})
                if sub == "/datos":
                    return self._enviar(200, d)
                return self._enviar(200, pagina(d), "text/html; charset=utf-8",
                                    {"Content-Disposition": f'attachment; filename="radar-{ident}.html"'})
            self._json(404, {"error": "no encontrado"})

        def do_POST(self):
            if not self._host_ok():
                return
            if self.path != "/api/buscar":
                return self._json(404, {"error": "no encontrado"})
            if not (self.headers.get("Content-Type") or "").startswith("application/json"):
                return self._json(415, {"error": "se espera JSON"})
            largo = min(int(self.headers.get("Content-Length") or 0), 10_000)
            try:
                c = json.loads(self.rfile.read(largo) or b"{}")
                t = servicio.iniciar(c.get("consulta", ""), c.get("dias", 7), c.get("profundidad", "normal"),
                                     c.get("plataformas"), c.get("solo_mexico", True))
            except RuntimeError as e:
                return self._json(409, {"error": str(e)})
            except (ValueError, TypeError) as e:
                return self._json(400, {"error": str(e)})
            self._json(202, {"id": t.id})

    return Manejador


def servir(servicio: Servicio, puerto: int = 8765, abrir: bool = True, servidor: bool = False,
           clave: str | None = None) -> None:
    if servidor and (not clave or len(clave) < 10):
        raise SystemExit("Modo servidor sin contraseña segura: define RADAR_CLAVE (10+ caracteres).")
    direccion = "0.0.0.0" if servidor else "127.0.0.1"
    httpd = ThreadingHTTPServer((direccion, puerto), crear_manejador(servicio, puerto, clave if servidor else None))
    url = f"http://127.0.0.1:{puerto}/"
    print(f"Radar listo en {'el puerto ' + str(puerto) + ' (modo servidor, con contraseña)' if servidor else url}"
          "  (Ctrl+C para salir)", flush=True)
    if abrir and not servidor:
        import webbrowser
        threading.Timer(0.5, webbrowser.open, args=(url,)).start()
    try:
        httpd.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        httpd.server_close()
