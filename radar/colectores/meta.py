"""Meta: Threads (búsqueda por palabra clave) y comentarios de páginas de Facebook.

Lo que Meta permite a una empresa (sin ser investigador académico):
  * Threads: endpoint `keyword_search`. Sin el permiso `threads_keyword_search`
    aprobado en App Review, SOLO busca en tus propias publicaciones. Con el
    permiso aprobado, busca publicaciones públicas. -> THREADS_ACCESS_TOKEN
  * Facebook: comentarios de páginas para las que tengas un token de página
    (las tuyas o las de un cliente que te dé acceso). -> META_PAGE_TOKEN
  * NO hay API comercial para leer comentarios de páginas ajenas ni de
    Instagram en general. No hacemos scraping: viola los términos de Meta.
"""
from __future__ import annotations

import os
from datetime import datetime
from typing import Iterator

from ..modelo import Anonimizador, Publicacion, parsear_fecha
from .base import ClienteHTTP, Colector, ErrorColector

THREADS = "https://graph.threads.net/v1.0"
GRAPH_VERSION = os.environ.get("META_GRAPH_VERSION", "v23.0")
GRAPH = f"https://graph.facebook.com/{GRAPH_VERSION}"


def _paginar(http: ClienteHTTP, url: str, params: dict) -> Iterator[dict]:
    """Sigue `paging.next` (que ya trae todos los parámetros) hasta agotar."""
    datos = http.get(url, params=params)
    while True:
        yield from datos.get("data", [])
        siguiente = datos.get("paging", {}).get("next")
        if not siguiente:
            return
        datos = http.get(siguiente)


class ColectorThreads(Colector):
    plataforma = "threads"

    def __init__(self, anonimizador: Anonimizador, http: ClienteHTTP | None = None, token: str | None = None):
        super().__init__(anonimizador, http)
        self.token = token or os.environ.get("THREADS_ACCESS_TOKEN", "")
        if not self.token:
            raise ErrorColector("falta THREADS_ACCESS_TOKEN")

    def recolectar(self, consulta: str, desde: datetime, limite: int = 1000) -> Iterator[Publicacion]:
        params = {"q": consulta, "search_type": "RECENT", "since": int(desde.timestamp()),
                  "fields": "id,text,timestamp,permalink,username", "limit": 100,
                  "access_token": self.token}
        for i, post in enumerate(_paginar(self.http, f"{THREADS}/keyword_search", params)):
            if i >= limite:
                return
            yield Publicacion(
                plataforma=self.plataforma, id_externo=post["id"], tipo="publicacion",
                texto=self.anon.texto(post.get("text", "")), fecha=parsear_fecha(post["timestamp"]),
                autor_hash=self.anon.autor(self.plataforma, post.get("username")),
                url=post.get("permalink", ""), consulta=consulta,
            )


class ColectorPaginaFacebook(Colector):
    """`consulta` es el ID de la página; trae sus publicaciones y comentarios."""

    plataforma = "facebook"

    def __init__(self, anonimizador: Anonimizador, http: ClienteHTTP | None = None, token: str | None = None):
        super().__init__(anonimizador, http)
        self.token = token or os.environ.get("META_PAGE_TOKEN", "")
        if not self.token:
            raise ErrorColector("falta META_PAGE_TOKEN")

    def recolectar(self, consulta: str, desde: datetime, limite: int = 1000) -> Iterator[Publicacion]:
        pagina_id, total = consulta, 0
        posts = _paginar(self.http, f"{GRAPH}/{pagina_id}/posts", {
            "fields": "id,message,created_time,permalink_url,from{name}", "since": int(desde.timestamp()),
            "limit": 100, "access_token": self.token})
        for post in posts:
            yield Publicacion(
                plataforma=self.plataforma, id_externo=post["id"], tipo="publicacion",
                texto=self.anon.texto(post.get("message", "")), fecha=parsear_fecha(post["created_time"]),
                autor_hash=self.anon.autor(self.plataforma, pagina_id),
                fuente=post.get("from", {}).get("name", ""),  # página pública
                url=post.get("permalink_url", ""), consulta=pagina_id,
            )
            comentarios = _paginar(self.http, f"{GRAPH}/{post['id']}/comments", {
                "fields": "id,message,created_time,from,like_count,comment_count,parent{id}",
                "filter": "stream", "limit": 100, "access_token": self.token})
            for com in comentarios:
                if total >= limite:
                    return
                total += 1
                padre = com.get("parent", {}).get("id")
                yield Publicacion(
                    plataforma=self.plataforma, id_externo=com["id"],
                    tipo="respuesta" if padre else "comentario",
                    texto=self.anon.texto(com.get("message", "")), fecha=parsear_fecha(com["created_time"]),
                    # `from` solo llega si el token es de administrador de la página
                    autor_hash=self.anon.autor(self.plataforma, com.get("from", {}).get("id")),
                    padre_id=padre or post["id"], consulta=pagina_id,
                    metricas={"likes": com.get("like_count", 0), "respuestas": com.get("comment_count", 0)},
                )
