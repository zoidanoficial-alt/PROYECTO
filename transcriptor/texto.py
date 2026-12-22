"""Convierte segmentos {inicio, fin, texto} en párrafos, TXT y SRT."""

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
