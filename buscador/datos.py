"""Ingeniería de datos: del registro crudo al documento indexable.

Etapas del pipeline (cada una deja rastro en la procedencia del documento):
    1. validar    -> campos obligatorios y tipos; lo inválido se rechaza con motivo
    2. limpiar    -> HTML fuera, espacios normalizados, fecha parseada
    3. enriquecer -> autoridad desde una tabla de fuentes CONFIABLE (no la que el
                     documento dice de sí mismo: eso sería manipulable)
    4. deduplicar -> huella SHA-256 del contenido normalizado
"""
from __future__ import annotations

import hashlib
import json
from dataclasses import dataclass, field
from datetime import date, datetime, timezone
from pathlib import Path
from typing import Iterable

from .texto import limpiar_html, normalizar

CAMPOS_OBLIGATORIOS = ("id", "titulo", "cuerpo")
AUTORIDAD_DESCONOCIDA = 0.3


@dataclass
class Procedencia:
    fuente: str
    huella: str
    ingestado_en: str
    transformaciones: list[str] = field(default_factory=list)


@dataclass
class Documento:
    id: str
    titulo: str
    cuerpo: str
    url: str = ""
    fuente: str = "desconocida"
    fecha: date | None = None
    tipo: str = "general"
    autoridad: float = AUTORIDAD_DESCONOCIDA
    procedencia: Procedencia | None = None


@dataclass
class ReporteIngesta:
    recibidos: int = 0
    aceptados: int = 0
    rechazados: list[tuple[str, str]] = field(default_factory=list)
    duplicados: list[tuple[str, str]] = field(default_factory=list)  # (id, id original)

    def resumen(self) -> str:
        return (
            f"recibidos={self.recibidos} aceptados={self.aceptados} "
            f"rechazados={len(self.rechazados)} duplicados={len(self.duplicados)}"
        )


def validar(registro: dict) -> list[str]:
    errores = []
    for campo in CAMPOS_OBLIGATORIOS:
        valor = registro.get(campo)
        if not isinstance(valor, str) or not valor.strip():
            errores.append(f"campo '{campo}' vacío o ausente")
    if "fecha" in registro and registro["fecha"]:
        try:
            date.fromisoformat(str(registro["fecha"]))
        except ValueError:
            errores.append(f"fecha inválida: {registro['fecha']!r}")
    return errores


def huella(titulo: str, cuerpo: str) -> str:
    contenido = " ".join(normalizar(titulo + " " + cuerpo).split())
    return hashlib.sha256(contenido.encode()).hexdigest()


class PipelineIngesta:
    def __init__(self, autoridad_fuentes: dict[str, float] | None = None):
        self.autoridad_fuentes = autoridad_fuentes or {}
        self._huellas: dict[str, str] = {}  # huella -> id del primer documento

    def procesar(self, registros: Iterable[dict]) -> tuple[list[Documento], ReporteIngesta]:
        reporte = ReporteIngesta()
        documentos = []
        for reg in registros:
            reporte.recibidos += 1
            doc_id = str(reg.get("id", f"<sin-id-{reporte.recibidos}>"))
            errores = validar(reg)
            if errores:
                reporte.rechazados.append((doc_id, "; ".join(errores)))
                continue
            doc = self._transformar(reg)
            original = self._huellas.get(doc.procedencia.huella)
            if original is not None:
                reporte.duplicados.append((doc.id, original))
                continue
            self._huellas[doc.procedencia.huella] = doc.id
            documentos.append(doc)
            reporte.aceptados += 1
        return documentos, reporte

    def _transformar(self, reg: dict) -> Documento:
        pasos = []
        titulo, cuerpo = limpiar_html(reg["titulo"]), limpiar_html(reg["cuerpo"])
        if (titulo, cuerpo) != (reg["titulo"].strip(), reg["cuerpo"].strip()):
            pasos.append("limpiar_html")
        fuente = str(reg.get("fuente", "desconocida")).lower()
        autoridad = self.autoridad_fuentes.get(fuente, AUTORIDAD_DESCONOCIDA)
        pasos.append(f"autoridad[{fuente}]={autoridad}")
        fecha = date.fromisoformat(reg["fecha"]) if reg.get("fecha") else None
        return Documento(
            id=str(reg["id"]),
            titulo=titulo,
            cuerpo=cuerpo,
            url=reg.get("url", ""),
            fuente=fuente,
            fecha=fecha,
            tipo=reg.get("tipo", "general"),
            autoridad=min(max(autoridad, 0.0), 1.0),
            procedencia=Procedencia(
                fuente=fuente,
                huella=huella(titulo, cuerpo),
                ingestado_en=datetime.now(timezone.utc).isoformat(timespec="seconds"),
                transformaciones=pasos,
            ),
        )


def leer_jsonl(ruta: str | Path) -> Iterable[dict]:
    with open(ruta, encoding="utf-8") as f:
        for linea in f:
            if linea.strip():
                yield json.loads(linea)
