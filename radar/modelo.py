"""Modelo de datos común a todas las plataformas + anonimización.

Las opiniones políticas son datos personales SENSIBLES (Ley Federal de
Protección de Datos Personales en Posesión de los Particulares). Por diseño:

  * Nunca guardamos nombres de usuario ni IDs reales de personas: solo un
    HMAC-SHA256 con una sal secreta. Sirve para contar autores distintos y
    detectar cuentas coordinadas, pero no para identificar a nadie.
  * Enmascaramos correos y teléfonos que aparezcan dentro del texto.
  * El nombre de la fuente (`fuente`) solo se guarda para cuentas públicas
    institucionales: medios, canales, páginas de políticos.
"""
from __future__ import annotations

import hashlib
import hmac
import os
import re
from dataclasses import dataclass, field
from datetime import datetime, timezone

TIPOS = ("publicacion", "comentario", "respuesta")

_RE_EMAIL = re.compile(r"[\w.+-]+@[\w-]+\.[\w.-]+")
_RE_TELEFONO = re.compile(r"(?<!\w)(?:\+?52[\s.-]?)?(?:\d[\s.-]?){9}\d(?!\w)")


@dataclass
class Publicacion:
    plataforma: str
    id_externo: str
    texto: str
    fecha: datetime
    autor_hash: str
    tipo: str = "comentario"
    url: str = ""
    padre_id: str | None = None
    fuente: str = ""
    metricas: dict = field(default_factory=dict)
    consulta: str = ""

    def __post_init__(self):
        if self.tipo not in TIPOS:
            raise ValueError(f"tipo inválido: {self.tipo}")
        if self.fecha.tzinfo is None:
            raise ValueError("la fecha debe tener zona horaria (usa UTC)")


class Anonimizador:
    def __init__(self, sal: str | bytes):
        if not sal:
            raise ValueError("se requiere una sal secreta no vacía")
        self._sal = sal.encode() if isinstance(sal, str) else sal

    @classmethod
    def desde_entorno(cls, variable: str = "RADAR_SAL") -> "Anonimizador":
        sal = os.environ.get(variable)
        if not sal:
            raise RuntimeError(
                f"Define {variable} con un valor secreto largo y aleatorio, p. ej.:\n"
                f"  export {variable}=$(python3 -c 'import secrets; print(secrets.token_hex(32))')\n"
                "Guárdalo: si cambia, los mismos autores tendrán hashes distintos."
            )
        return cls(sal)

    def autor(self, plataforma: str, id_autor: str | None) -> str:
        if not id_autor:
            return "anonimo"
        msg = f"{plataforma}:{id_autor}".encode()
        return hmac.new(self._sal, msg, hashlib.sha256).hexdigest()[:24]

    @staticmethod
    def texto(texto: str) -> str:
        texto = _RE_EMAIL.sub("[EMAIL]", texto)
        return _RE_TELEFONO.sub("[TEL]", texto)


def parsear_fecha(valor: str | int | float) -> datetime:
    """ISO-8601 (con 'Z' o con offset) o timestamp Unix -> datetime UTC."""
    if isinstance(valor, (int, float)):
        return datetime.fromtimestamp(valor, tz=timezone.utc)
    valor = valor.strip().replace("Z", "+00:00")
    # Meta usa "+0000" sin dos puntos
    valor = re.sub(r"([+-]\d{2})(\d{2})$", r"\1:\2", valor)
    fecha = datetime.fromisoformat(valor)
    if fecha.tzinfo is None:
        fecha = fecha.replace(tzinfo=timezone.utc)
    return fecha.astimezone(timezone.utc)
