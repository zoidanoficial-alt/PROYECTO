"""YouTube Data API v3: videos sobre un tema y sus comentarios.

Cuota gratuita: 10,000 unidades/día por proyecto de Google Cloud.
    search.list         = 100 unidades por página (hasta 50 videos)
    commentThreads.list =   1 unidad por página (hasta 100 hilos)
=> Buscar es caro, leer comentarios es barato. Estrategia: pocas búsquedas,
muchos comentarios por video. El colector lleva la cuenta y se detiene antes
de agotar el presupuesto.

La clave se manda en el encabezado `X-Goog-Api-Key` (no en la URL, para que no
quede en logs).
"""
from __future__ import annotations

import os
from datetime import datetime, timezone
from typing import Iterator

from ..modelo import Anonimizador, Publicacion, parsear_fecha
from .base import ClienteHTTP, Colector, ErrorColector, ErrorHTTP

API = "https://www.googleapis.com/youtube/v3"
COSTO = {"search": 100, "commentThreads": 1}


class ColectorYouTube(Colector):
    plataforma = "youtube"

    def __init__(self, anonimizador: Anonimizador, api_key: str | None = None,
                 http: ClienteHTTP | None = None, presupuesto_unidades: int = 9000,
                 max_videos: int = 50, region: str = "MX", idioma: str = "es",
                 comentarios_por_video: int | None = None, orden: str = "date"):
        super().__init__(anonimizador, http)
        self.api_key = api_key or os.environ.get("YOUTUBE_API_KEY", "")
        if not self.api_key:
            raise ErrorColector("falta YOUTUBE_API_KEY")
        self.presupuesto, self.unidades_usadas = presupuesto_unidades, 0
        self.max_videos, self.region, self.idioma = max_videos, region, idioma
        # Tope por video: sin él, un video viral se come todo el límite y la
        # muestra queda con una sola conversación.
        self.por_video = comentarios_por_video
        # "date" sirve para monitoreo continuo (no se pierde nada nuevo); para una
        # búsqueda puntual conviene "relevance": los videos recién subidos aún no
        # tienen comentarios, y la conversación está en los que ya circularon.
        self.orden = orden

    def _llamar(self, recurso: str, params: dict) -> dict:
        costo = COSTO[recurso]
        if self.unidades_usadas + costo > self.presupuesto:
            raise ErrorColector(f"presupuesto de cuota agotado ({self.unidades_usadas} unidades)")
        self.unidades_usadas += costo
        return self.http.get(f"{API}/{recurso}", params=params, headers={"X-Goog-Api-Key": self.api_key})

    def buscar_videos(self, consulta: str, desde: datetime) -> Iterator[dict]:
        params = {
            "part": "snippet", "q": consulta, "type": "video", "order": self.orden,
            "publishedAfter": desde.astimezone(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
            "regionCode": self.region, "relevanceLanguage": self.idioma, "maxResults": 50,
        }
        entregados = 0
        while entregados < self.max_videos:
            datos = self._llamar("search", params)
            for item in datos.get("items", []):
                if entregados >= self.max_videos:
                    return
                entregados += 1
                yield item
            if not datos.get("nextPageToken"):
                return
            params["pageToken"] = datos["nextPageToken"]

    def recolectar(self, consulta: str, desde: datetime, limite: int = 1000) -> Iterator[Publicacion]:
        total = 0
        for video in self.buscar_videos(consulta, desde):
            vid = video["id"]["videoId"]
            sn = video["snippet"]
            yield Publicacion(
                plataforma=self.plataforma, id_externo=vid, tipo="publicacion",
                texto=self.anon.texto(f"{sn.get('title', '')}\n{sn.get('description', '')}".strip()),
                fecha=parsear_fecha(sn["publishedAt"]),
                autor_hash=self.anon.autor(self.plataforma, sn.get("channelId")),
                fuente=sn.get("channelTitle", ""),  # canal público
                url=f"https://www.youtube.com/watch?v={vid}", consulta=consulta,
            )
            for n, com in enumerate(self._comentarios(vid, consulta, desde)):
                if total >= limite:
                    return
                if self.por_video and n >= self.por_video:
                    break
                total += 1
                yield com

    def _comentarios(self, video_id: str, consulta: str, desde: datetime) -> Iterator[Publicacion]:
        params = {"part": "snippet,replies", "videoId": video_id, "maxResults": 100,
                  "order": "time", "textFormat": "plainText"}
        while True:
            try:
                datos = self._llamar("commentThreads", params)
            except ErrorHTTP as e:
                if e.estado in (403, 404) and ("commentsDisabled" in e.cuerpo or "videoNotFound" in e.cuerpo):
                    return
                raise
            for hilo in datos.get("items", []):
                principal = hilo["snippet"]["topLevelComment"]
                pub = self._a_publicacion(principal, "comentario", video_id, consulta,
                                          respuestas=hilo["snippet"].get("totalReplyCount", 0))
                if pub.fecha < desde:
                    return  # orden cronológico inverso: lo demás es más viejo
                yield pub
                for resp in hilo.get("replies", {}).get("comments", []):
                    yield self._a_publicacion(resp, "respuesta", principal["id"], consulta)
            if not datos.get("nextPageToken"):
                return
            params["pageToken"] = datos["nextPageToken"]

    def _a_publicacion(self, com: dict, tipo: str, padre: str, consulta: str, respuestas: int = 0) -> Publicacion:
        sn = com["snippet"]
        video = sn.get("videoId", padre)
        metricas = {"likes": sn.get("likeCount", 0)}
        if tipo == "comentario":
            metricas["respuestas"] = respuestas
        return Publicacion(
            plataforma=self.plataforma, id_externo=com["id"], tipo=tipo,
            texto=self.anon.texto(sn.get("textOriginal") or sn.get("textDisplay", "")),
            fecha=parsear_fecha(sn["publishedAt"]),
            autor_hash=self.anon.autor(self.plataforma, sn.get("authorChannelId", {}).get("value")),
            padre_id=padre, metricas=metricas, consulta=consulta,
            url=f"https://www.youtube.com/watch?v={video}&lc={com['id']}",
        )
