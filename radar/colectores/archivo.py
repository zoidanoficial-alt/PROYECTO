"""Importador de archivos CSV/JSONL de proveedores con licencia.

Para plataformas sin API comercial (TikTok, Instagram ajeno), la vía legal es
un proveedor de datos con licencia que entregue exportaciones. Este importador
las normaliza al mismo modelo, con un mapeo de columnas configurable.
"""
from __future__ import annotations

import csv
import json
from datetime import datetime
from pathlib import Path
from typing import Iterator

from ..modelo import Anonimizador, Publicacion, parsear_fecha
from .base import Colector, ErrorColector

MAPEO_DEFECTO = {"id": "id", "texto": "texto", "fecha": "fecha", "autor": "autor",
                 "url": "url", "padre_id": "padre_id", "tipo": "tipo"}


class ImportadorArchivo(Colector):
    """`consulta` es la ruta del archivo; `plataforma` se fija al construirlo."""

    def __init__(self, anonimizador: Anonimizador, plataforma: str, mapeo: dict | None = None,
                 etiqueta: str = ""):
        super().__init__(anonimizador, http=None)
        self.plataforma = plataforma
        self.mapeo = {**MAPEO_DEFECTO, **(mapeo or {})}
        self.etiqueta = etiqueta

    def _filas(self, ruta: Path) -> Iterator[dict]:
        with open(ruta, encoding="utf-8-sig", newline="") as f:
            if ruta.suffix.lower() == ".csv":
                yield from csv.DictReader(f)
            else:
                yield from (json.loads(l) for l in f if l.strip())

    def recolectar(self, consulta: str, desde: datetime, limite: int = 1000) -> Iterator[Publicacion]:
        ruta, m, total = Path(consulta), self.mapeo, 0
        for n, fila in enumerate(self._filas(ruta), start=1):
            try:
                fecha = parsear_fecha(fila[m["fecha"]])
                pub = Publicacion(
                    plataforma=self.plataforma, id_externo=str(fila[m["id"]]),
                    texto=self.anon.texto(fila.get(m["texto"]) or ""), fecha=fecha,
                    autor_hash=self.anon.autor(self.plataforma, fila.get(m["autor"])),
                    tipo=fila.get(m["tipo"]) or "comentario", url=fila.get(m["url"]) or "",
                    padre_id=fila.get(m["padre_id"]) or None, consulta=self.etiqueta or ruta.name,
                )
            except (KeyError, ValueError) as e:
                raise ErrorColector(f"{ruta.name} fila {n}: {e}") from e
            if fecha < desde:
                continue
            if total >= limite:
                return
            total += 1
            yield pub
