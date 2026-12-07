"""Corre todas las fuentes configuradas sobre todos los temas en una sola pasada.

Reglas:
  * Una fuente sin credenciales se salta con aviso; no detiene a las demás.
  * Un error en una consulta queda registrado en su corrida y se sigue.
  * Se crea UN colector por plataforma por pasada, así el presupuesto de cuota
    de YouTube se reparte entre todos los temas.
"""
from __future__ import annotations

import os
from dataclasses import dataclass, field
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Callable

import yaml

from .almacen import Almacen
from .colectores.base import Colector, ErrorColector
from .modelo import Anonimizador

PLATAFORMAS_POR_TEMA = ("youtube", "bluesky", "threads")


@dataclass
class Resultado:
    plataforma: str
    consulta: str
    recibidas: int = 0
    nuevas: int = 0
    error: str | None = None


@dataclass
class Config:
    temas: list[str]
    plataformas: list[str] = field(default_factory=lambda: list(PLATAFORMAS_POR_TEMA))
    paginas_facebook: list[str] = field(default_factory=list)
    archivos: list[dict] = field(default_factory=list)
    dias: float = 2
    limite: int = 1000

    @classmethod
    def cargar(cls, ruta: str | Path) -> "Config":
        datos = yaml.safe_load(Path(ruta).read_text(encoding="utf-8")) or {}
        temas = [t for t in datos.get("temas", []) if str(t).strip()]
        if not temas and not datos.get("paginas_facebook") and not datos.get("archivos"):
            raise ValueError(f"{ruta}: define al menos un tema, una página o un archivo")
        desconocidas = set(datos.get("plataformas", [])) - set(PLATAFORMAS_POR_TEMA)
        if desconocidas:
            raise ValueError(f"{ruta}: plataformas no soportadas: {sorted(desconocidas)}")
        return cls(
            temas=[str(t) for t in temas],
            plataformas=datos.get("plataformas") or list(PLATAFORMAS_POR_TEMA),
            paginas_facebook=[str(p) for p in datos.get("paginas_facebook") or []],
            archivos=datos.get("archivos") or [],
            dias=float(datos.get("dias", 2)),
            limite=int(datos.get("limite", 1000)),
        )


def ejecutar(colector: Colector, consulta: str, desde: datetime, limite: int, almacen: Almacen) -> Resultado:
    res = Resultado(colector.plataforma, consulta)
    corrida = almacen.iniciar_corrida(colector.plataforma, consulta)

    def contar(gen):
        for pub in gen:
            res.recibidas += 1
            yield pub

    try:
        almacen.guardar(contar(colector.recolectar(consulta, desde, limite)), corrida)
    except ErrorColector as e:
        res.error = str(e)
    finally:
        res.nuevas = almacen.nuevas_de_corrida(corrida)
        almacen.cerrar_corrida(corrida, res.recibidas, res.nuevas, res.error)
    return res


def fabricar(plataforma: str, anon: Anonimizador, **kw) -> Colector:
    if plataforma == "youtube":
        # Con clave: API oficial (rápida, fechas exactas). Sin clave: yt-dlp.
        if os.environ.get("YOUTUBE_API_KEY"):
            from .colectores.youtube import ColectorYouTube
            return ColectorYouTube(anon)
        from .colectores.youtube_web import ColectorYouTubeWeb
        return ColectorYouTubeWeb(anon)
    if plataforma == "bluesky":
        from .colectores.bluesky import ColectorBluesky
        return ColectorBluesky(anon)
    if plataforma == "threads":
        # Con token aprobado: API oficial. Sin token: página pública vía navegador.
        if os.environ.get("THREADS_ACCESS_TOKEN"):
            from .colectores.meta import ColectorThreads
            return ColectorThreads(anon)
        from .colectores.threads_web import ColectorThreadsWeb
        return ColectorThreadsWeb(anon)
    if plataforma == "facebook":
        from .colectores.meta import ColectorPaginaFacebook
        return ColectorPaginaFacebook(anon)
    if plataforma == "archivo":
        from .colectores.archivo import ImportadorArchivo
        return ImportadorArchivo(anon, plataforma=kw["plataforma_archivo"], mapeo=kw.get("mapeo"))
    raise ValueError(f"plataforma desconocida: {plataforma}")


def recolectar_todo(config: Config, almacen: Almacen, anon: Anonimizador,
                    fabrica: Callable[..., Colector] = fabricar,
                    aviso: Callable[[str], None] = print) -> list[Resultado]:
    desde = datetime.now(timezone.utc) - timedelta(days=config.dias)
    resultados: list[Resultado] = []

    def preparar(plataforma: str, **kw) -> Colector | None:
        try:
            return fabrica(plataforma, anon, **kw)
        except ErrorColector as e:
            aviso(f"[{plataforma}] se omite: {e}")
            return None

    trabajos: list[tuple[Colector | None, list[str]]] = []
    for plataforma in config.plataformas:
        trabajos.append((preparar(plataforma), config.temas))
    if config.paginas_facebook:
        trabajos.append((preparar("facebook"), config.paginas_facebook))
    for arch in config.archivos:
        col = preparar("archivo", plataforma_archivo=arch.get("plataforma", "tiktok"), mapeo=arch.get("mapeo"))
        trabajos.append((col, [arch["ruta"]]))

    for colector, consultas in trabajos:
        if colector is None:
            continue
        for consulta in consultas:
            res = ejecutar(colector, consulta, desde, config.limite, almacen)
            resultados.append(res)
            estado = f"ERROR: {res.error}" if res.error else "ok"
            aviso(f"[{res.plataforma}] '{consulta}': {res.recibidas} recibidas, {res.nuevas} nuevas · {estado}")
    return resultados
