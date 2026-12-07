"""Señales de desinformación (indicios, no veredictos).

Ninguna herramienta automática puede decidir si algo es falso sin verificarlo
contra los hechos. Lo que sí se puede medir son los patrones que la
investigación asocia con campañas de desinformación y rumores:

  * rumor: lenguaje típico de los rumores virales: urgencia, "compártelo antes
    de que lo borren", "los medios no te lo dicen", fuentes vagas ("dicen que",
    "me llegó por WhatsApp").
  * disputada: publicaciones cuyas respuestas la contradicen en bloque ("es
    falso", "fuente?", "fake"). La corrección por la propia audiencia es una
    señal útil (Micallef et al., 2020), aunque también se usa para atacar
    hechos ciertos.
  * verificacion: alguien cita a un verificador (Verificado MX, El Sabueso,
    AFP Factual, Maldita...). Señal fuerte de que el tema ya fue verificado.
  * coordinada: el mismo texto empujado por varias cuentas (sale de
    coordinacion.py).
  * conspiracion: marcos conspirativos ("plandemia", "nuevo orden mundial",
    "agenda 2030", "despierten").

Uso correcto: priorizar qué revisar a mano, no etiquetar personas o hechos.
"""
from __future__ import annotations

import re
from collections import defaultdict

from buscador.texto import tokenizar


def _re(listado: str) -> re.Pattern:
    partes = [p.replace("_", " ") for p in listado.split()]
    return re.compile(r"(?<![a-z0-9])(?:" + "|".join(partes) + r")(?![a-z0-9])")


RUMOR = _re("""antes_de_que_lo_borren antes_de_que_lo_quiten compartan_antes difundan_antes
    los_medios_no lo_que_los_medios no_lo_van_a_pasar no_quieren_que_sepas lo_que_no_te_dicen
    me_llego_por_whatsapp me_llego_este me_pasaron_este dicen_que se_dice_que se_rumora
    urgente ultima_hora ultimo_minuto confirmado 100_real no_es_broma filtrad[oa]s? exclusiva
    nadie_habla_de que_no_te_enganen informacion_privilegiada fuentes_cercanas""")
CONSPIRACION = _re("""plandemia nuevo_orden_mundial agenda_2030 globalistas? reptilian\\w* chemtrails? illuminati
    despierten abran_los_ojos borregos_despierten nos_quieren_controlar control_mental microchips?
    5g_mata nos_estan_envenenando la_verdad_oculta""")
DESMENTIDO = _re("""es_falso eso_es_falso falso fake fake_news mentira\\w* no_es_cierto no_es_verdad bulo
    desinformacion desinformando fuente fuentes cual_fuente sin_fuente pruebas sin_pruebas
    ya_lo_desmintieron desmentid[oa] editad[oa] montaje inventad[oa]""")
VERIFICADORES = re.compile(
    r"verificado\.com\.mx|animalpolitico\.com/(?:sabueso|verificacion)|elsabueso|factual\.afp\.com|"
    r"maldita\.es|newtral\.es|chequeado\.com|colombiacheck|verifica\.efe\.com|efeverifica|"
    r"politifact\.com|snopes\.com|fullfact\.org|factcheck\.org|aosfatos|lupa\.uol|mexicocomovamos/verifica",
    re.I)

ETIQUETAS = {"rumor": "Lenguaje de rumor", "disputada": "Disputada por la audiencia",
             "verificacion": "Cita a un verificador", "coordinada": "Empujada por cuentas coordinadas",
             "conspiracion": "Marco conspirativo"}


def senales_texto(texto: str) -> set[str]:
    norm = " ".join(tokenizar(texto))
    s = set()
    if RUMOR.search(norm):
        s.add("rumor")
    if CONSPIRACION.search(norm):
        s.add("conspiracion")
    if VERIFICADORES.search(texto):
        s.add("verificacion")
    return s


def desmiente(texto: str) -> bool:
    return bool(DESMENTIDO.search(" ".join(tokenizar(texto))))


def evaluar(filas, en_grupo: set, min_respuestas: int = 3, proporcion: float = 0.3) -> dict:
    """filas: objetos con .clave, .plataforma, .padre, .texto, .tipo.
    Devuelve {clave: (señales, desmentidos, respuestas)}."""
    hijos = defaultdict(list)
    for f in filas:
        if f.padre:
            hijos[(f.plataforma, f.padre)].append(f)
    salida = {}
    for f in filas:
        s = senales_texto(f.texto)
        if f.clave in en_grupo:
            s.add("coordinada")
        resp = hijos.get(f.clave, [])
        contra = sum(desmiente(h.texto) for h in resp)
        # En YouTube el "padre" es el video de un medio: ahí "es falso" suele ir
        # contra el gobierno o el canal, no contra un dato. Igual se reporta,
        # pero el dashboard lo separa por plataforma.
        if len(resp) >= min_respuestas and contra / len(resp) >= proporcion:
            s.add("disputada")
        if s or contra:
            salida[f.clave] = (sorted(s), contra, len(resp))
    return salida
