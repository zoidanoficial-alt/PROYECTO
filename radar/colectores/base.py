"""Piezas comunes de los colectores: interfaz y cliente HTTP robusto."""
from __future__ import annotations

import time
from abc import ABC, abstractmethod
from datetime import datetime
from typing import Callable, Iterator

import requests

from ..modelo import Anonimizador, Publicacion

USER_AGENT = "radar-colector/0.1"


class ErrorColector(Exception):
    """Error que detiene la recolección de una plataforma (cuota, credenciales...)."""


class ErrorHTTP(ErrorColector):
    def __init__(self, estado: int, cuerpo: str, url: str):
        url = url.split("?")[0]  # nunca exponer tokens que viajen en la query
        super().__init__(f"HTTP {estado} en {url}: {cuerpo[:300]}")
        self.estado, self.cuerpo, self.url = estado, cuerpo, url


class ClienteHTTP:
    """GET/POST JSON con reintentos y backoff exponencial ante 429 y 5xx.

    Respeta `Retry-After`. `dormir` se puede sustituir en pruebas.
    """

    REINTENTABLES = {429, 500, 502, 503, 504}

    def __init__(self, sesion=None, max_reintentos: int = 4, espera_base: float = 2.0,
                 timeout: float = 30.0, dormir: Callable[[float], None] = time.sleep):
        self.sesion = sesion or requests.Session()
        self.max_reintentos, self.espera_base = max_reintentos, espera_base
        self.timeout, self.dormir = timeout, dormir

    def get(self, url: str, params: dict | None = None, headers: dict | None = None) -> dict:
        return self._pedir("GET", url, params=params, headers=headers)

    def post(self, url: str, json: dict, headers: dict | None = None) -> dict:
        return self._pedir("POST", url, json=json, headers=headers)

    def _pedir(self, metodo: str, url: str, headers: dict | None = None, **kwargs) -> dict:
        headers = {"User-Agent": USER_AGENT, "Accept": "application/json", **(headers or {})}
        for intento in range(self.max_reintentos + 1):
            try:
                resp = self.sesion.request(metodo, url, headers=headers, timeout=self.timeout, **kwargs)
            except requests.RequestException as exc:
                if intento == self.max_reintentos:
                    raise ErrorColector(f"red: {exc}") from exc
                self.dormir(self.espera_base * 2**intento)
                continue
            if resp.status_code < 400:
                return resp.json()
            if resp.status_code in self.REINTENTABLES and intento < self.max_reintentos:
                retry_after = resp.headers.get("Retry-After", "")
                espera = float(retry_after) if retry_after.isdigit() else self.espera_base * 2**intento
                self.dormir(espera)
                continue
            raise ErrorHTTP(resp.status_code, resp.text, url)
        raise AssertionError("inalcanzable")


class Colector(ABC):
    """Un colector convierte la API de una plataforma en `Publicacion`es."""

    plataforma: str = ""

    def __init__(self, anonimizador: Anonimizador, http: ClienteHTTP | None = None):
        self.anon = anonimizador
        self.http = http or ClienteHTTP()

    @abstractmethod
    def recolectar(self, consulta: str, desde: datetime, limite: int = 1000) -> Iterator[Publicacion]:
        """Publicaciones sobre `consulta` desde `desde`, máximo `limite`."""
