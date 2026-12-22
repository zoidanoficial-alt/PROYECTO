"""Convierte segmentos {inicio, fin, texto} en párrafos, TXT y SRT."""

import re

PAUSA_LARGA = 2.0  # segundos de silencio que separan párrafos
PARRAFO_LARGO = 450  # a partir de aquí se corta en el siguiente fin de frase
PARRAFO_MAXIMO = 800  # se corta aunque no haya puntuación (subtítulos automáticos)


def parrafos(segmentos):
    salida = []
    fin_anterior = 0
    for s in segmentos:
        actual = salida[-1] if salida else None
        cortar = (
            actual is None
            or s["inicio"] - fin_anterior >= PAUSA_LARGA
            or (len(actual["texto"]) >= PARRAFO_LARGO and actual["texto"][-1] in ".?!…")
            or len(actual["texto"]) >= PARRAFO_MAXIMO
        )
        if cortar:
            salida.append({"inicio": s["inicio"], "texto": s["texto"]})
        else:
            actual["texto"] += " " + s["texto"]
        fin_anterior = s["fin"]
    return salida


def reloj(segundos):
    h, resto = divmod(int(segundos), 3600)
    m, s = divmod(resto, 60)
    return f"{h}:{m:02}:{s:02}" if h else f"{m}:{s:02}"


def a_txt(segmentos, tiempos=False):
    return "\n\n".join(
        (f"[{reloj(p['inicio'])}] " if tiempos else "") + p["texto"]
        for p in parrafos(segmentos)
    ) + "\n"


def _tiempo_srt(segundos):
    ms = round(segundos * 1000)
    h, ms = divmod(ms, 3_600_000)
    m, ms = divmod(ms, 60_000)
    s, ms = divmod(ms, 1000)
    return f"{h:02}:{m:02}:{s:02},{ms:03}"


def a_srt(segmentos):
    return "\n".join(
        f"{i}\n{_tiempo_srt(s['inicio'])} --> {_tiempo_srt(s['fin'])}\n{s['texto']}\n"
        for i, s in enumerate(segmentos, 1)
    )


def de_json3(datos):
    """Lee el formato de subtítulos json3 de YouTube."""
    segmentos = []
    for e in datos.get("events", []):
        texto = " ".join("".join(x.get("utf8", "") for x in e.get("segs", [])).split())
        if not texto:
            continue
        inicio = e.get("tStartMs", 0) / 1000
        # Los subtítulos automáticos se enciman: cada uno termina donde empieza el otro.
        if segmentos and segmentos[-1]["fin"] > inicio:
            segmentos[-1]["fin"] = inicio
        segmentos.append(
            {"inicio": inicio, "fin": inicio + e.get("dDurationMs", 0) / 1000, "texto": texto}
        )
    return segmentos


def oraciones(segmentos):
    """Agrupa segmentos hasta completar una oración: así se traduce con sentido, no a pedazos."""
    grupos = []
    for s in segmentos:
        g = grupos[-1] if grupos else None
        if (
            g is None
            or g[-1]["texto"][-1] in ".?!…。？！"
            or s["inicio"] - g[-1]["fin"] >= PAUSA_LARGA
            or sum(len(x["texto"]) for x in g) >= 200
        ):
            grupos.append([s])
        else:
            g.append(s)
    return grupos


def partir(t):
    return [p for p in re.split(r"(?<=[.?!…])\s+|(?<=[。？！])", t) if p.strip()]


def repartir(traducido, grupo):
    """Reparte la traducción entre los tiempos del grupo, en proporción a su largo original."""
    palabras = traducido.split()
    total = sum(len(s["texto"]) for s in grupo)
    salida, llevan, usadas = [], 0, 0
    for s in grupo:
        llevan += len(s["texto"])
        hasta = round(len(palabras) * llevan / total)
        if hasta > usadas:
            salida.append({"inicio": s["inicio"], "fin": s["fin"], "texto": " ".join(palabras[usadas:hasta])})
            usadas = hasta
        elif salida:
            salida[-1]["fin"] = s["fin"]
    return salida
