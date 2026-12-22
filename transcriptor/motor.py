"""Descarga el audio (yt-dlp) y lo transcribe en esta computadora (Whisper)."""

import json
import os
import re
import tempfile
from pathlib import Path

import texto

MODELOS = ("base", "small", "medium", "large-v3-turbo")
IDIOMAS = ("es", "en", "pt", "fr", "it", "de", "ja", "ko", "zh")
NAVEGADORES = ("firefox", "chrome", "edge", "safari", "brave")

_cargado = (None, None)  # (nombre, modelo): solo se conserva uno en memoria


class ErrorClaro(Exception):
    """Error con un mensaje pensado para mostrarse tal cual."""


class Cancelado(Exception):
    pass


def explicar_error_descarga(mensaje):
    m = mensaje.lower()
    if "unsupported url" in m:
        return "Ese link no lleva a un video compatible. Copia el link del video, no el del perfil."
    if "could not find" in m and "cookies" in m or "decrypt" in m or "cookie database" in m:
        return ("No pude leer la sesión de ese navegador. Ciérralo e intenta otra vez, "
                "o usa Firefox: es el que mejor funciona.")
    if any(x in m for x in ("login", "log in", "sign in", "private", "cookies", "empty media response")):
        return ("El sitio pide iniciar sesión para ver este video. Entra a tu cuenta en el navegador "
                "y elígelo en Opciones → Usar mi sesión de.")
    if any(x in m for x in ("timed out", "resolve", "connection", "network")):
        return "No pude conectarme al sitio. Revisa tu internet e intenta de nuevo."
    if any(x in m for x in ("unavailable", "removed", "404", "not available")):
        return "El video no está disponible: pudo borrarse o estar bloqueado en tu país."
    return ("No pude descargar el video. Si le pasa a todos los links, cierra la app y vuelve a "
            "abrirla para actualizar el descargador.\n\nDetalle: " + mensaje[:300])


def elegir_subtitulos(info, idioma=None):
    """Subtítulos en el idioma original, nunca una traducción automática. None si no hay."""
    automaticos = info.get("automatic_captions") or {}
    originales = [k[:-5] for k in automaticos if k.endswith("-orig")]
    original = info.get("language") or (originales[0] if originales else None)
    if not original:
        return None
    base = original.split("-")[0]
    if idioma and idioma != base:
        return None
    for grupo, claves in (
        (info.get("subtitles") or {}, (original, base)),
        (automaticos, (f"{original}-orig", f"{base}-orig", original, base)),
    ):
        for clave in claves:
            for formato in grupo.get(clave, []):
                if formato.get("ext") == "json3" and formato.get("url"):
                    return base, formato["url"]
    return None


def procesar_link(trabajo, avisar, revisar):
    """Devuelve (segmentos, idioma, fuente). Va llenando titulo/autor/duracion en el trabajo."""
    import yt_dlp

    op = trabajo["opciones"]

    def progreso(d):
        revisar()
        total = d.get("total_bytes") or d.get("total_bytes_estimate")
        avisar("Descargando audio", d.get("downloaded_bytes", 0) / total if total else None)

    with tempfile.TemporaryDirectory(prefix="transcriptor-") as carpeta:
        ajustes = {
            "format": "bestaudio/best",
            "outtmpl": str(Path(carpeta) / "audio.%(ext)s"),
            "noplaylist": True,
            "playlist_items": "1",
            "quiet": True,
            "no_warnings": True,
            "noprogress": True,
            "color": "never",
            "socket_timeout": 30,
            "progress_hooks": [progreso],
        }
        if op.get("navegador"):
            ajustes["cookiesfrombrowser"] = (op["navegador"],)

        avisar("Buscando el video", None)
        try:
            with yt_dlp.YoutubeDL(ajustes) as ydl:
                info = ydl.extract_info(trabajo["url"], download=False)
                if info and "entries" in info:
                    info = next((e for e in info["entries"] if e), None)
                if not info:
                    raise ErrorClaro("No encontré ningún video en ese link.")
                if info.get("is_live"):
                    raise ErrorClaro("Es una transmisión en vivo. Transcríbela cuando haya terminado.")
                trabajo["titulo"] = info.get("title") or trabajo["url"]
                trabajo["autor"] = info.get("uploader") or info.get("channel") or ""
                trabajo["duracion"] = info.get("duration")
                revisar()

                if op.get("subtitulos"):
                    elegido = elegir_subtitulos(info, op.get("idioma"))
                    if elegido:
                        avisar("Leyendo subtítulos", None)
                        try:
                            crudo = ydl.urlopen(elegido[1]).read()
                            segmentos = texto.de_json3(json.loads(crudo))
                        except Exception:
                            segmentos = []  # sin subtítulos útiles: se transcribe el audio
                        if segmentos:
                            return segmentos, elegido[0], "subtítulos de YouTube"

                revisar()
                avisar("Descargando audio", None)
                info = ydl.process_ie_result(info, download=True)
        except yt_dlp.utils.YoutubeDLError as e:
            mensaje = re.sub(r"\x1b\[[0-9;]*m", "", str(e)).removeprefix("ERROR: ")
            raise ErrorClaro(explicar_error_descarga(mensaje)) from e

        archivos = [p for p in Path(carpeta).iterdir() if p.suffix != ".part"]
        if not archivos:
            raise ErrorClaro("El sitio no entregó ningún audio para ese link.")
        return transcribir(archivos[0], trabajo, avisar, revisar)


def cargar_modelo(nombre, avisar):
    global _cargado
    if _cargado[0] == nombre:
        return _cargado[1]
    from faster_whisper import WhisperModel

    avisar("Preparando el modelo (la primera vez se descarga)", None)
    _cargado = (None, None)
    dispositivo = os.environ.get("TRANSCRIPTOR_DISPOSITIVO", "cpu")
    try:
        modelo = WhisperModel(
            nombre,
            device=dispositivo,
            compute_type="int8" if dispositivo == "cpu" else "default",
        )
    except Exception as e:
        raise ErrorClaro(
            "No pude cargar el modelo de transcripción. La primera vez necesita internet "
            f"y espacio en disco.\n\nDetalle: {str(e)[:300]}"
        ) from e
    _cargado = (nombre, modelo)
    return modelo


def transcribir(archivo, trabajo, avisar, revisar):
    import av

    try:
        with av.open(str(archivo)) as medio:
            if not medio.streams.audio:
                raise ErrorClaro("El video no tiene audio.")
    except av.error.FFmpegError as e:
        raise ErrorClaro("No pude abrir el archivo. ¿Seguro que es un video o audio?") from e

    op = trabajo["opciones"]
    modelo = cargar_modelo(op["modelo"], avisar)
    revisar()
    avisar("Transcribiendo", 0)
    partes, info = modelo.transcribe(
        str(archivo),
        language=op.get("idioma"),
        vad_filter=True,  # salta silencios y música, donde Whisper inventa texto
        condition_on_previous_text=False,  # evita que se quede repitiendo una frase
    )
    trabajo["duracion"] = trabajo.get("duracion") or info.duration
    segmentos = []
    for p in partes:
        revisar()
        if p.text.strip():
            segmentos.append(
                {"inicio": round(p.start, 2), "fin": round(p.end, 2), "texto": p.text.strip()}
            )
        avisar("Transcribiendo", min(p.end / info.duration, 1) if info.duration else None)
    if not segmentos:
        raise ErrorClaro("No detecté voz en el audio. Puede que solo tenga música.")
    return segmentos, info.language, f"Whisper {op['modelo']}"
