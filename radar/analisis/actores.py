"""Detección de actores políticos en el texto.

Un actor se define en YAML con alias. Se compara contra el texto normalizado
(sin acentos, minúsculas) respetando límites de palabra. Las siglas ambiguas
("PAN", "PRI") van en `siglas` y se buscan respetando MAYÚSCULAS en el texto
original, para no confundir "PAN" con el pan.
"""
from __future__ import annotations

import re
from dataclasses import dataclass, field
from pathlib import Path

import yaml

from buscador.texto import normalizar


@dataclass
class Actor:
    clave: str
    nombre: str
    alias: list[str] = field(default_factory=list)
    siglas: list[str] = field(default_factory=list)
    bloque: str = ""

    def __post_init__(self):
        partes = [re.escape(normalizar(a)) for a in self.alias if a.strip()]
        self._re = re.compile(r"(?<![a-z0-9])(?:" + "|".join(partes) + r")(?![a-z0-9])") if partes else None
        self._re_siglas = (re.compile(r"(?<![A-Za-z0-9])(?:" + "|".join(map(re.escape, self.siglas)) + r")(?![A-Za-z0-9])")
                           if self.siglas else None)

    def posiciones(self, texto: str) -> list[int]:
        """Índices de carácter (en el texto normalizado) donde aparece."""
        pos = [m.start() for m in self._re.finditer(normalizar(texto))] if self._re else []
        if self._re_siglas:
            pos += [m.start() for m in self._re_siglas.finditer(texto)]
        return sorted(pos)


class CatalogoActores:
    def __init__(self, actores: list[Actor]):
        self.actores = {a.clave: a for a in actores}

    @classmethod
    def cargar(cls, ruta: str | Path) -> "CatalogoActores":
        datos = yaml.safe_load(Path(ruta).read_text(encoding="utf-8")) or {}
        return cls([Actor(clave=a["clave"], nombre=a.get("nombre", a["clave"]), alias=a.get("alias", []),
                          siglas=a.get("siglas", []), bloque=a.get("bloque", ""))
                    for a in datos.get("actores", [])])

    def mencionados(self, texto: str) -> list[str]:
        return [clave for clave, a in self.actores.items() if a.posiciones(texto)]

    def __getitem__(self, clave: str) -> Actor:
        return self.actores[clave]
