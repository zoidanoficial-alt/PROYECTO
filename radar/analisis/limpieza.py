"""Limpieza de comentarios: separa la opinión real del ruido.

Cada publicación recibe un motivo de descarte o queda como útil:

  vacio       solo emojis, enlaces o menciones
  corto       sin contenido (menos de 2 palabras con significado: "jajaja", "👏")
  spam        publicidad, "suscríbete", cripto, ofertas...
  saludo      relleno sin opinión: "saludos desde Puebla", "primero", "like si..."
  duplicado   el mismo texto ya apareció antes (se conserva la primera vez)
  coordinado  copia dentro de un grupo de coordinación (se conserva una)

Lo descartado NO se borra: queda marcado para que el dashboard muestre
cuánto ruido había y permita verlo si hace falta.
"""
from __future__ import annotations

import re

from buscador.texto import tokenizar

from .narrativas import VACIAS

MOTIVOS = {
    "vacio": "Vacío (solo emojis o enlaces)",
    "idioma": "Otro idioma u otro alfabeto",
    "corto": "Sin contenido (muy corto)",
    "spam": "Spam o publicidad",
    "saludo": "Saludos y relleno",
    "duplicado": "Texto repetido",
    "coordinado": "Copia de campaña coordinada",
}
_URL = re.compile(r"https?://\S+|www\.\S+|@\w+|\b[\w-]+\.(?:com|mx|net|org|es|news|info|ly|co|tv|me)(?:\.mx)?/\S*")


def _re(listado: str) -> re.Pattern:
    return re.compile(r"(?<![a-z0-9])(?:" + "|".join(p.replace("_", " ") for p in listado.split()) + r")(?![a-z0-9])")


_SPAM = _re("""suscrib\\w* suscriban sigueme siguenme link_en_mi_perfil enlace_en_mi_perfil gana_dinero ganar_dinero
    inversion_garantizada criptomoneda\\w* bitcoin forex telegram onlyfans descuento\\w* promocion\\w*
    cupon\\w* en_oferta aprovecha_la_oferta ofertas_exclusivas cyber_?monday cybermonday envio_gratis compra_ya compralo visita_mi_canal checa_mi_canal mira_mi_canal
    pasen_por_mi_canal escribeme_al dm_me ingresos_extra trabajo_desde_casa""")
_SALUDO_INICIO = _re("""saludos? buenos_dias buenas_tardes buenas_noches buen_dia presente primero primera hola
    bendiciones like_si dale_like quien_en quien_lo_ve quien_mas_viendo aqui_viendo desde""")


# Saludos y agradecimientos al creador del video en cualquier parte del texto
_SALUDO = _re("""saludos? hola te_saludamos te_saludo un_saludo te_veo_desde te_vemos_desde los_vemos_desde
    viendote_desde gracias_por_tu_informacion gracias_por_la_informacion grasias_por_tu gracias_por_tu_video
    gracias_por_el_video excelente_video buen_video gracias_por_compartir""")


_PORTUGUES = {"nao", "voce", "tambem", "muito", "entao", "pelos", "pelas", "assinantes", "acredito", "sao", "ate",
              "obrigado", "isso", "essa", "esse", "nossa", "nosso", "agora", "governo", "votara"}


def contenido(texto: str) -> list[str]:
    return [t for t in tokenizar(_URL.sub(" ", texto)) if t not in VACIAS and len(t) > 2 and not t.isdigit()]


def huella(texto: str) -> str:
    return " ".join(tokenizar(_URL.sub(" ", texto)))


def motivo(texto: str) -> str | None:
    sin_url = _URL.sub(" ", texto)
    letras = [c for c in sin_url if c.isalpha()]
    if not re.search(r"[A-Za-zÀ-ÿ]{2,}", sin_url):
        return "idioma" if len(letras) >= 10 else "vacio"
    if sum(c <= "ÿ" for c in letras) < 0.6 * len(letras):
        return "idioma"
    norm = " ".join(tokenizar(sin_url))
    if len(_PORTUGUES & set(norm.split())) >= 2:
        return "idioma"
    if _SPAM.search(norm):
        return "spam"
    util = contenido(texto)
    if len(util) < 2:
        return "corto"
    if (_SALUDO_INICIO.match(norm) and len(util) <= 5) or (_SALUDO.search(norm) and len(util) <= 8):
        return "saludo"
    return None


def limpiar(filas, grupo_de: dict) -> dict:
    """filas: en orden cronológico, con .clave y .texto. grupo_de: clave -> id de
    grupo de coordinación. Devuelve {clave: motivo} solo para lo descartado."""
    descartes, vistos, grupos_vistos = {}, set(), set()
    for f in filas:
        m = motivo(f.texto)
        if not m:
            h = huella(f.texto)
            g = grupo_de.get(f.clave)
            if g and g in grupos_vistos:
                m = "coordinado"
            elif h in vistos:
                m = "duplicado"
            if g:
                grupos_vistos.add(g)
            vistos.add(h)
        if m:
            descartes[f.clave] = m
    return descartes
