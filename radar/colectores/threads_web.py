"""Threads sin cuenta ni API: lee la página pública de búsqueda.

Cómo funciona: abre https://www.threads.com/search?q=... en un navegador sin
interfaz (Playwright), y extrae los posts del JSON que la propia página trae
incrustado (`thread_items`). No inicia sesión, no evade bloqueos, y hace una
pausa entre búsquedas.

Límites que impone Threads a visitantes sin sesión (medidos en dic. 2026):
  * ~20-25 posts por búsqueda, los "destacados" (fechas mezcladas); el filtro
    de "recientes" se ignora sin sesión. Por eso conviene buscar varias
    variantes de cada tema y correrlo a diario: la base deduplica.
  * Las respuestas de un post no se ven sin sesión; solo llegan las cadenas
    cortas que la búsqueda incluye.

Requiere: pip install playwright && playwright install chromium
"""
from __future__ import annotations

import json
import re
import time
import urllib.parse
from datetime import datetime, timezone
from typing import Callable, Iterator

from ..modelo import Anonimizador, Publicacion
from .base import Colector, ErrorColector

BUSQUEDA = "https://www.threads.com/search?q={q}&serp_type=default"
_RE_JSON = re.compile(r'<script[^>]*type="application/json"[^>]*>(.*?)</script>', re.S)


def renderizar_con_playwright(url: str, espera_ms: int = 2000) -> str:
    try:
        from playwright.sync_api import sync_playwright
    except ImportError as e:
        raise ErrorColector("falta Playwright: pip install playwright && playwright install chromium") from e
    with sync_playwright() as p:
        navegador = p.chromium.launch()
        try:
            pagina = navegador.new_page(locale="es-MX")
            pagina.goto(url, wait_until="networkidle", timeout=60_000)
            pagina.wait_for_timeout(espera_ms)
            return pagina.content()
        finally:
            navegador.close()


def extraer_grupos(html: str) -> list[list[dict]]:
    """Devuelve los hilos de la página: cada uno es una lista de `post`s,
    donde el primero es el post y los siguientes, respuestas en cadena."""
    grupos: list[list[dict]] = []

    def recorrer(o):
        if isinstance(o, dict):
            if isinstance(o.get("thread_items"), list):
                posts = [i["post"] for i in o["thread_items"] if isinstance(i, dict) and i.get("post")]
                if posts:
                    grupos.append(posts)
                return
            for v in o.values():
                recorrer(v)
        elif isinstance(o, list):
            for v in o:
                recorrer(v)

    for bloque in _RE_JSON.findall(html):
        if "thread_items" in bloque:
            try:
                recorrer(json.loads(bloque))
            except json.JSONDecodeError:
                continue
    return grupos


class ColectorThreadsWeb(Colector):
    plataforma = "threads"

    def __init__(self, anonimizador: Anonimizador, pausa: float = 5.0,
                 renderizar: Callable[[str], str] = renderizar_con_playwright,
                 dormir: Callable[[float], None] = time.sleep):
        super().__init__(anonimizador, http=None)
        self.pausa, self.renderizar, self.dormir = pausa, renderizar, dormir
        self._busquedas = 0

    def recolectar(self, consulta: str, desde: datetime, limite: int = 1000) -> Iterator[Publicacion]:
        if self._busquedas:
            self.dormir(self.pausa)  # cortesía entre búsquedas consecutivas
        self._busquedas += 1
        html = self.renderizar(BUSQUEDA.format(q=urllib.parse.quote(consulta)))
        grupos = extraer_grupos(html)
        if not grupos and "thread_items" not in html:
            raise ErrorColector("Threads no devolvió resultados legibles (¿cambió la página o pidió iniciar sesión?)")
        vistos, total = set(), 0
        for grupo in grupos:
            anterior = None
            for post in grupo:
                pub = self._a_publicacion(post, anterior, consulta)
                anterior = post
                if pub is None or pub.id_externo in vistos or pub.fecha < desde:
                    continue
                if total >= limite:
                    return
                vistos.add(pub.id_externo)
                total += 1
                yield pub

    def _a_publicacion(self, post: dict, anterior: dict | None, consulta: str) -> Publicacion | None:
        pk, ts = post.get("pk"), post.get("taken_at")
        if not pk or not ts:
            return None
        info = post.get("text_post_app_info") or {}
        usuario = post.get("user") or {}
        es_respuesta = bool(info.get("reply_to_author")) and anterior is not None
        codigo = post.get("code", "")
        return Publicacion(
            plataforma=self.plataforma, id_externo=str(pk),
            tipo="respuesta" if es_respuesta else "publicacion",
            texto=self.anon.texto((post.get("caption") or {}).get("text") or ""),
            fecha=datetime.fromtimestamp(ts, tz=timezone.utc),
            autor_hash=self.anon.autor(self.plataforma, usuario.get("pk") or usuario.get("username")),
            padre_id=str(anterior["pk"]) if es_respuesta else None,
            url=f"https://www.threads.com/@{usuario.get('username', '_')}/post/{codigo}" if codigo else "",
            consulta=consulta,
            metricas={"likes": post.get("like_count") or 0,
                      "respuestas": info.get("direct_reply_count") or 0,
                      "reposts": info.get("repost_count") or 0,
                      "citas": info.get("quote_count") or 0},
        )
