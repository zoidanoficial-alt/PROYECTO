"""Detección de posible coordinación: casi-duplicados entre cuentas y ráfagas.

Casi-duplicados con MinHash + LSH (Broder, 1997):
  * Cada texto se convierte en su conjunto de "shingles" (trozos de 5 letras).
  * La similitud de Jaccard entre dos conjuntos = |A∩B| / |A∪B|.
  * MinHash resume cada conjunto en 64 números tales que la probabilidad de
    que coincidan en una posición = Jaccard. Comparar firmas es barato.
  * LSH agrupa firmas en "bandas": solo se comparan los pares que coinciden en
    al menos una banda, en vez de todos contra todos (n² -> casi lineal).

Lectura correcta del resultado: "posible coordinación" es una señal para
revisar, no una prueba. Gente real también copia y pega consignas.
"""
from __future__ import annotations

import zlib
from collections import defaultdict
from dataclasses import dataclass, field
from datetime import datetime, timedelta

import numpy as np

from buscador.texto import tokenizar

_PRIMO = (1 << 31) - 1


@dataclass
class Item:
    clave: tuple[str, str]  # (plataforma, id_externo)
    texto: str
    autor: str
    fecha: datetime
    plataforma: str


@dataclass
class Grupo:
    id: int
    tipo: str  # "coordinacion" (varias cuentas) | "repeticion" (una cuenta)
    claves: list[tuple[str, str]]
    autores: int
    plataformas: list[str]
    desde: datetime
    hasta: datetime
    ejemplo: str
    extra: dict = field(default_factory=dict)


def shingles(texto: str, k: int = 5) -> set[int]:
    s = " ".join(tokenizar(texto))
    return {zlib.crc32(s[i:i + k].encode()) for i in range(max(len(s) - k + 1, 0))}


class MinHash:
    def __init__(self, n: int = 64, semilla: int = 7):
        rng = np.random.default_rng(semilla)
        self.a = rng.integers(1, _PRIMO, n, dtype=np.int64)
        self.b = rng.integers(0, _PRIMO, n, dtype=np.int64)

    def firma(self, conjunto: set[int]) -> np.ndarray:
        h = np.fromiter(conjunto, dtype=np.int64)
        return ((np.outer(h, self.a) + self.b) % _PRIMO).min(axis=0)


def jaccard(a: set, b: set) -> float:
    return len(a & b) / len(a | b) if a or b else 0.0


class _UnionFind:
    def __init__(self, n):
        self.p = list(range(n))

    def find(self, x):
        while self.p[x] != x:
            self.p[x] = self.p[self.p[x]]
            x = self.p[x]
        return x

    def union(self, a, b):
        self.p[self.find(a)] = self.find(b)


def casi_duplicados(items: list[Item], umbral: float = 0.8, min_caracteres: int = 30,
                    bandas: int = 16, filas: int = 4, min_grupo: int = 3) -> list[Grupo]:
    validos = [it for it in items if len(it.texto.strip()) >= min_caracteres]
    conjuntos = [shingles(it.texto) for it in validos]
    mh = MinHash(bandas * filas)
    firmas = [mh.firma(c) if c else None for c in conjuntos]
    cubetas: dict[tuple, list[int]] = defaultdict(list)
    for i, f in enumerate(firmas):
        if f is None:
            continue
        for b in range(bandas):
            cubetas[(b, f[b * filas:(b + 1) * filas].tobytes())].append(i)
    uf = _UnionFind(len(validos))
    revisados = set()
    for miembros in cubetas.values():
        for x in range(len(miembros)):
            for y in range(x + 1, len(miembros)):
                i, j = miembros[x], miembros[y]
                if (i, j) in revisados or uf.find(i) == uf.find(j):
                    continue
                revisados.add((i, j))
                if jaccard(conjuntos[i], conjuntos[j]) >= umbral:
                    uf.union(i, j)
    grupos: dict[int, list[int]] = defaultdict(list)
    for i in range(len(validos)):
        grupos[uf.find(i)].append(i)
    resultado = []
    for miembros in grupos.values():
        if len(miembros) < min_grupo:
            continue
        its = [validos[i] for i in miembros]
        autores = {it.autor for it in its}
        resultado.append(Grupo(
            id=len(resultado) + 1, tipo="coordinacion" if len(autores) >= 2 else "repeticion",
            claves=[it.clave for it in its], autores=len(autores),
            plataformas=sorted({it.plataforma for it in its}),
            desde=min(it.fecha for it in its), hasta=max(it.fecha for it in its), ejemplo=its[0].texto[:280]))
    return sorted(resultado, key=lambda g: (-g.autores, -len(g.claves)))


def plantillas(items: list[Item], prefijo: int = 6, minimo: int = 5) -> list[Grupo]:
    """Una cuenta que publica muchas veces con el mismo arranque ("#MexicoNews
    ¿ya te enteraste de esta #noticia? ...") y final variable: típico de
    cuentas automatizadas. Se compara el arranque de `prefijo` palabras."""
    por_clave: dict[tuple, list[Item]] = defaultdict(list)
    for it in items:
        toks = tokenizar(it.texto)
        if len(toks) > prefijo and it.autor != "anonimo":
            por_clave[(it.autor, " ".join(toks[:prefijo]))].append(it)
    resultado = []
    for (autor, inicio), its in por_clave.items():
        if len(its) >= minimo:
            its.sort(key=lambda it: it.fecha)
            resultado.append(Grupo(
                id=len(resultado) + 1, tipo="plantilla", claves=[it.clave for it in its], autores=1,
                plataformas=sorted({it.plataforma for it in its}), desde=its[0].fecha, hasta=its[-1].fecha,
                ejemplo=its[0].texto[:280], extra={"autor": autor, "inicio": inicio}))
    return sorted(resultado, key=lambda g: -len(g.claves))


def rafagas(items: list[Item], minimo: int = 10, ventana: timedelta = timedelta(minutes=10)) -> list[Grupo]:
    """Cuentas que publican `minimo` o más veces dentro de `ventana`. El umbral
    es alto a propósito: en una transmisión en vivo una persona real comenta
    5-6 veces en 10 minutos sin ser bot."""
    por_autor: dict[str, list[Item]] = defaultdict(list)
    for it in items:
        if it.autor != "anonimo":
            por_autor[it.autor].append(it)
    resultado = []
    for autor, its in por_autor.items():
        its.sort(key=lambda it: it.fecha)
        mejor, i = [], 0
        for j in range(len(its)):
            while its[j].fecha - its[i].fecha > ventana:
                i += 1
            if j - i + 1 > len(mejor):
                mejor = its[i:j + 1]
        if len(mejor) >= minimo:
            resultado.append(Grupo(
                id=len(resultado) + 1, tipo="rafaga", claves=[it.clave for it in mejor], autores=1,
                plataformas=sorted({it.plataforma for it in mejor}), desde=mejor[0].fecha,
                hasta=mejor[-1].fecha, ejemplo=mejor[0].texto[:280], extra={"autor": autor}))
    return sorted(resultado, key=lambda g: -len(g.claves))
