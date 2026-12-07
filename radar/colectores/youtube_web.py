"""YouTube sin clave de API, vía yt-dlp (biblioteca de código abierto).

Hace lo mismo que el navegador: busca videos ordenados por fecha y lee sus
comentarios. No necesita cuenta ni clave, pero:

  * Úsalo desde tu conexión de casa. Desde IPs de servidores en la nube
    YouTube pide "confirmar que no eres un bot"; en ese caso el colector se
    detiene con un mensaje claro. NO intenta evadir esa verificación.
  * La hora de los comentarios es aproximada: YouTube la muestra como
    "hace 3 días" y yt-dlp la convierte en una fecha.
  * Es más lento que la API (una pausa entre videos para no saturar) y puede
    romperse cuando YouTube cambia su sitio: `pip install -U yt-dlp` lo arregla
    casi siempre.

Si defines YOUTUBE_API_KEY, el orquestador usa la API oficial en su lugar.
"""
from __future__ import annotations

import time
import urllib.parse
from datetime import datetime, timezone
from typing import Callable, Iterator

from ..modelo import Anonimizador, Publicacion
from .base import Colector, ErrorColector

ORDEN_POR_FECHA = "CAI%3D"  # parámetro `sp` de YouTube: ordenar por fecha de subida
SENALES_BLOQUEO = ("confirm you", "not a bot", "confirma que no eres")


def _ytdlp_por_defecto(opciones: dict):
    try:
        import yt_dlp
    except ImportError as e:
        raise ErrorColector("falta yt-dlp: pip install -U yt-dlp") from e
    return yt_dlp.YoutubeDL(opciones)


class ColectorYouTubeWeb(Colector):
    plataforma = "youtube"

    def __init__(self, anonimizador: Anonimizador, max_videos: int = 20,
                 comentarios_por_video: int = 300, pausa: float = 2.0,
                 fabrica_ytdlp: Callable[[dict], object] = _ytdlp_por_defecto,
                 dormir: Callable[[float], None] = time.sleep):
        super().__init__(anonimizador, http=None)
        self.max_videos, self.por_video, self.pausa = max_videos, comentarios_por_video, pausa
        self.fabrica, self.dormir = fabrica_ytdlp, dormir

    def _extraer(self, url: str, opciones: dict) -> dict:
        # Las advertencias de yt-dlp también se revisan: con
        # `ignore_no_formats_error` la verificación anti-bot llega como
        # advertencia, y debe detenernos, no pasar desapercibida.
        bitacora = _Bitacora()
        base = {"quiet": True, "skip_download": True, "logger": bitacora}
        try:
            with self.fabrica({**base, **opciones}) as ydl:
                info = ydl.extract_info(url, download=False)
        except ErrorColector:
            raise
        except Exception as e:  # yt-dlp lanza DownloadError y otras
            _revisar_bloqueo(str(e), e)
            raise _ErrorVideo(str(e)) from e
        for mensaje in bitacora.mensajes:
            _revisar_bloqueo(mensaje)
        return info

    def buscar_videos(self, consulta: str) -> list[dict]:
        url = ("https://www.youtube.com/results?search_query="
               f"{urllib.parse.quote(consulta)}&sp={ORDEN_POR_FECHA}")
        info = self._extraer(url, {"extract_flat": True, "playlistend": self.max_videos})
        return [e for e in (info.get("entries") or []) if e.get("id")][: self.max_videos]

    def recolectar(self, consulta: str, desde: datetime, limite: int = 1000) -> Iterator[Publicacion]:
        total = 0
        for i, entrada in enumerate(self.buscar_videos(consulta)):
            if i:
                self.dormir(self.pausa)
            try:
                info = self._extraer(f"https://www.youtube.com/watch?v={entrada['id']}", {
                    "getcomments": True, "ignore_no_formats_error": True,
                    "extractor_args": {"youtube": {"max_comments": [str(self.por_video)],
                                                   "comment_sort": ["new"]}},
                })
            except _ErrorVideo:
                continue  # video privado, borrado o con restricción: seguir con el siguiente
            fecha_video = _fecha(info)
            if fecha_video and fecha_video < desde:
                continue
            yield self._video(info, fecha_video, consulta)
            for com in info.get("comments") or []:
                fecha = _fecha(com)
                if not fecha or fecha < desde:
                    continue
                if total >= limite:
                    return
                total += 1
                yield self._comentario(com, info["id"], fecha, consulta)

    def _video(self, info: dict, fecha: datetime | None, consulta: str) -> Publicacion:
        return Publicacion(
            plataforma=self.plataforma, id_externo=info["id"], tipo="publicacion",
            texto=self.anon.texto(f"{info.get('title', '')}\n{info.get('description') or ''}".strip()),
            fecha=fecha or datetime.now(timezone.utc),
            autor_hash=self.anon.autor(self.plataforma, info.get("channel_id")),
            fuente=info.get("channel") or "", consulta=consulta,
            url=f"https://www.youtube.com/watch?v={info['id']}",
            metricas={"vistas": info.get("view_count") or 0, "likes": info.get("like_count") or 0,
                      "comentarios": info.get("comment_count") or 0},
        )

    def _comentario(self, com: dict, video_id: str, fecha: datetime, consulta: str) -> Publicacion:
        padre = com.get("parent") or "root"
        return Publicacion(
            plataforma=self.plataforma, id_externo=com["id"],
            tipo="comentario" if padre == "root" else "respuesta",
            texto=self.anon.texto(com.get("text") or ""), fecha=fecha,
            autor_hash=self.anon.autor(self.plataforma, com.get("author_id")),
            padre_id=video_id if padre == "root" else padre, consulta=consulta,
            url=f"https://www.youtube.com/watch?v={video_id}&lc={com['id']}",
            metricas={"likes": com.get("like_count") or 0},
        )


class _ErrorVideo(Exception):
    pass


class _Bitacora:
    """Logger para yt-dlp que guarda advertencias y errores."""

    def __init__(self):
        self.mensajes: list[str] = []

    def debug(self, msg):
        pass

    def info(self, msg):
        pass

    def warning(self, msg):
        self.mensajes.append(msg)

    def error(self, msg):
        self.mensajes.append(msg)


def _revisar_bloqueo(mensaje: str, causa: Exception | None = None) -> None:
    if any(s in mensaje.lower() for s in SENALES_BLOQUEO):
        raise ErrorColector(
            "YouTube pidió verificar que no eres un bot. El radar se detiene en lugar de "
            "esquivarlo: corre desde tu conexión de casa, espera unas horas, o usa la API "
            "oficial (YOUTUBE_API_KEY)."
        ) from causa


def _fecha(d: dict) -> datetime | None:
    if d.get("timestamp"):
        return datetime.fromtimestamp(d["timestamp"], tz=timezone.utc)
    if d.get("upload_date"):
        return datetime.strptime(d["upload_date"], "%Y%m%d").replace(tzinfo=timezone.utc)
    return None
