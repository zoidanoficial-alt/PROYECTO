"""Procesamiento de texto en español.

Todo lo que entra al índice y toda consulta pasan por la MISMA función
`analizar`: si el índice y la consulta se normalizan distinto, nunca coinciden.
"""
from __future__ import annotations

import html
import re
import unicodedata

STOPWORDS = frozenset(
    """
    a al algo algun alguna algunas alguno algunos ante antes como con contra cual
    cuales cuando de del desde donde dos e el ella ellas ellos en entre era eran es
    esa esas ese eso esos esta estas este esto estos fue fueron ha han hasta hay la
    las le les lo los mas me mi mis muy ni no nos o os otra otras otro otros para
    pero poco por porque que quien se ser si sin sobre son su sus tambien tan te
    tiene tienen todo todos tu tus u un una unas uno unos y ya yo cada sea sean
    """.split()
)

# Sufijos ordenados de más largo a más corto. Es un stemmer ligero: agrupa
# "busqueda/busquedas", "clasificar/clasificacion", "dato/datos". No es perfecto
# (ningún stemmer lo es); su objetivo es aumentar el recall sin destruir precisión.
_SUFIJOS = (
    "amientos", "imientos", "aciones", "iciones", "amiento", "imiento", "adoras",
    "adores", "ancias", "encias", "idades", "mente", "acion", "icion", "adora",
    "ador", "ancia", "encia", "idad", "istas", "ista", "ables", "ibles", "able",
    "ible", "ivos", "ivas", "ando", "iendo", "ados", "idos", "adas", "idas",
    "ivo", "iva", "ado", "ido", "ada", "ida", "ar", "er", "ir", "es", "os", "as",
    "s", "o", "a", "e",
)
_MIN_RAIZ = 3

_RE_TAGS = re.compile(r"<[^>]+>")
_RE_SCRIPTS = re.compile(r"<(script|style)[^>]*>.*?</\1>", re.S | re.I)
_RE_ESPACIOS = re.compile(r"\s+")
_RE_TOKEN = re.compile(r"[a-z0-9]+")


def limpiar_html(texto: str) -> str:
    """Quita scripts, etiquetas y entidades HTML; colapsa espacios."""
    texto = _RE_SCRIPTS.sub(" ", texto)
    texto = _RE_TAGS.sub(" ", texto)
    texto = html.unescape(texto)
    return _RE_ESPACIOS.sub(" ", texto).strip()


def normalizar(texto: str) -> str:
    """Minúsculas y sin acentos (Unicode NFKD): 'Búsqueda' -> 'busqueda'."""
    texto = unicodedata.normalize("NFKD", texto.lower())
    return "".join(c for c in texto if not unicodedata.combining(c))


def tokenizar(texto: str) -> list[str]:
    return _RE_TOKEN.findall(normalizar(texto))


def raiz(token: str) -> str:
    if token.isdigit():
        return token
    for suf in _SUFIJOS:
        if token.endswith(suf) and len(token) - len(suf) >= _MIN_RAIZ:
            return token[: -len(suf)]
    return token


def analizar(texto: str, stemming: bool = True) -> list[str]:
    """Texto crudo -> lista de términos indexables."""
    toks = [t for t in tokenizar(texto) if t not in STOPWORDS]
    return [raiz(t) for t in toks] if stemming else toks
