"""Bluesky (protocolo AT): la alternativa gratuita y legal a X.

Su API de búsqueda es pública y documentada. Dos modos:
  * Sin cuenta: api.bsky.app. Bluesky rechaza (403) el `cursor` sin
    autenticación, así que paginamos por fecha: cada página pide posts
    anteriores (`until`) al más viejo de la página previa.
  * Con cuenta: una "App Password" gratuita (Configuración > Privacidad y
    seguridad > App Passwords). Variables BSKY_HANDLE y BSKY_APP_PASSWORD.
    Recomendado: permite paginar y recolectar volumen.
"""
from __future__ import annotations

import os
from datetime import datetime, timezone
from typing import Iterator

from ..modelo import Anonimizador, Publicacion, parsear_fecha
from .base import ClienteHTTP, Colector

PUBLICO = "https://api.bsky.app/xrpc"
PDS = "https://bsky.social/xrpc"


class ColectorBluesky(Colector):
    plataforma = "bluesky"

    def __init__(self, anonimizador: Anonimizador, http: ClienteHTTP | None = None,
                 handle: str | None = None, app_password: str | None = None, idioma: str = "es"):
        super().__init__(anonimizador, http)
        self.handle = handle if handle is not None else os.environ.get("BSKY_HANDLE", "")
        self.app_password = app_password if app_password is not None else os.environ.get("BSKY_APP_PASSWORD", "")
        self.idioma = idioma
        self._token: str | None = None

    def _autenticar(self) -> None:
        if self._token or not (self.handle and self.app_password):
            return
        sesion = self.http.post(f"{PDS}/com.atproto.server.createSession",
                                json={"identifier": self.handle, "password": self.app_password})
        self._token = sesion["accessJwt"]

    def recolectar(self, consulta: str, desde: datetime, limite: int = 1000) -> Iterator[Publicacion]:
        self._autenticar()
        base, headers = (PDS, {"Authorization": f"Bearer {self._token}"}) if self._token else (PUBLICO, {})
        params = {"q": consulta, "lang": self.idioma, "sort": "latest", "limit": 100,
                  "since": desde.astimezone(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")}
        total, vistos = 0, set()
        while total < limite:
            datos = self.http.get(f"{base}/app.bsky.feed.searchPosts", params=params, headers=headers)
            nuevos = [p for p in datos.get("posts", []) if p["uri"] not in vistos]
            for post in nuevos:
                if total >= limite:
                    return
                vistos.add(post["uri"])
                total += 1
                yield self._a_publicacion(post, consulta)
            if not nuevos:
                return
            if self._token:
                if not datos.get("cursor"):
                    return
                params["cursor"] = datos["cursor"]
            else:
                mas_viejo = min(p.get("record", {}).get("createdAt") or p["indexedAt"] for p in nuevos)
                if params.get("until") == mas_viejo:
                    return  # sin avance: evita un ciclo infinito
                params["until"] = mas_viejo

    def _a_publicacion(self, post: dict, consulta: str) -> Publicacion:
        registro = post.get("record", {})
        did = post["author"]["did"]
        rkey = post["uri"].rsplit("/", 1)[-1]
        padre = registro.get("reply", {}).get("parent", {}).get("uri")
        return Publicacion(
            plataforma=self.plataforma, id_externo=post["uri"],
            tipo="respuesta" if padre else "publicacion",
            texto=self.anon.texto(registro.get("text", "")),
            fecha=parsear_fecha(registro.get("createdAt") or post["indexedAt"]),
            autor_hash=self.anon.autor(self.plataforma, did), padre_id=padre,
            url=f"https://bsky.app/profile/{did}/post/{rkey}", consulta=consulta,
            metricas={k: post.get(f"{k}Count", 0) for k in ("like", "reply", "repost", "quote")},
        )
