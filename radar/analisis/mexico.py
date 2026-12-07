"""¿Esta conversación es mexicana?

Clasificador por señales, deliberadamente transparente: cada decisión trae la
lista de señales que la produjeron, para poder auditarla y corregir listas.

  * Señales de México: instituciones, partidos, figuras, estados, modismos.
  * Señales de otros países: sus políticos, instituciones y modismos
    (p. ej. el "vosotros" de España: habéis, tenéis).
  * Texto en inglés: proporción de palabras vacías inglesas.
  * Contexto: un comentario sin señales hereda el país del video/post padre.

No pretende adivinar la nacionalidad de una persona: decide si el contenido
pertenece a la conversación política mexicana.
"""
from __future__ import annotations

import re
from dataclasses import dataclass, field

from buscador.texto import tokenizar

# "_" une palabras de un mismo nombre ("nuevo_leon" = "nuevo leon")
ESTADOS = [e.replace("_", " ") for e in """aguascalientes baja_california campeche chiapas chihuahua coahuila
colima durango guanajuato guerrero hidalgo jalisco michoacan morelos nayarit nuevo_leon oaxaca puebla
queretaro quintana_roo san_luis_potosi sinaloa sonora tabasco tamaulipas tlaxcala veracruz yucatan zacatecas
edomex cdmx monterrey guadalajara tijuana culiacan acapulco cancun""".split()]
# Medios mexicanos: aparecen en enlaces (Bluesky los trunca: "www.milenio.com/opinion/...")
MEDIOS_MX = """milenio jornada aristegui latinus proceso elfinanciero eluniversal excelsior sinembargo
animalpolitico eleconomista elsoldemexico sinlinea mx""".split()

SENALES = {
    "MX": {
        2: {"mexico", "mexicano", "mexicanos", "mexicana", "mexicanas", "cdmx", "edomex", "amlo", "sheinbaum",
            "morena", "morenista", "morenistas", "prian", "prianista", "prianistas", "4t", "ine", "scjn",
            "mananera", "chairo", "chairos", "fifi", "fifis", "pemex", "imss", "obrador", "xochitl",
            "tellez", "alito", "norona", "sedena", "conagua", "guardia", "huachicol", "palacio nacional",
            "mandataria", "senado de la republica", "suprema corte"},
        1: set(ESTADOS) | set(MEDIOS_MX) | {"wey", "guey", "neta", "chido", "chingon", "chingada", "pinche", "cuate", "padrisimo",
                           "ahorita", "orale", "naco", "chamba", "lana", "peje", "senado", "diputados",
                           "pesos", "carro", "celular", "profeco", "chilango", "chilangos", "mexa"},
    },
    "ES": {2: {"espana", "psoe", "vox", "feijoo", "ayuso", "sanchez", "moncloa", "catalunya", "cataluna",
               "euskadi", "podemos", "sumar", "puigdemont"},  # "pp" abajo: sigla corta, peso 1
           1: {"pp", "madrid", "vale", "vosotros", "coño", "gilipollas", "joder", "tio", "chaval", "euros",
               "centimos", "coche", "coches", "movil", "ordenador", "repostar", "mola", "guay"}},
    "AR": {2: {"milei", "kirchner", "kirchnerismo", "peronismo", "peronista", "argentina", "argentinos"},
           1: {"che", "boludo", "laburo", "vos", "macri", "pibe", "pibes", "plata"}},
    "CO": {2: {"petro", "uribe", "colombia", "colombianos"}, 1: set()},
    "PE": {2: {"peru", "peruano", "peruanos", "peruana", "fujimori", "fujimorista", "fujimoristas", "keiko",
               "boluarte", "jeri", "castillo pedro"}, 1: {"lima", "caviares", "caviar", "soles"}},
    "CL": {2: {"chile", "chilenos", "boric", "kast", "pinochet"}, 1: {"weon", "po", "cachai"}},
    "VE": {2: {"maduro", "chavismo", "chavista", "venezuela", "venezolanos"}, 1: set()},
    "US": {2: {"trump", "biden", "republicans", "democrats"}, 1: set()},
    "IL": {2: {"netanyahu", "israel", "knesset", "eisenkot"}, 1: set()},
}
# "Sheinbaum" en un texto español sobre España sigue siendo tema mexicano;
# pero "Sánchez" es apellido común en México: por eso pesa 2 solo para ES si
# aparece junto a otras señales españolas (ver `puntuar`).
_AMBIGUAS = {"sanchez", "guardia", "senado", "diputados", "lana", "vos", "tio", "euros", "plata", "mx", "jornada",
             "pesos", "carro", "celular", "lima", "soles", "coche", "vale", "po"}
_RE_VOSOTROS = re.compile(r"\b\w+(?:áis|éis)\b", re.IGNORECASE)
_EN = {"the", "and", "is", "you", "for", "this", "that", "with", "are", "thank", "your", "of", "to", "in", "it"}


@dataclass
class ResultadoPais:
    pais: str  # MX, ES, AR, ..., EN (inglés), ? (indeterminado)
    puntaje: dict[str, float] = field(default_factory=dict)
    senales: list[str] = field(default_factory=list)
    heredado: bool = False

    @property
    def es_mexico(self) -> bool:
        return self.pais == "MX"


def puntuar(texto: str) -> tuple[dict[str, float], list[str]]:
    toks = tokenizar(texto)
    norm = " " + " ".join(toks) + " "
    puntaje: dict[str, float] = {p: 0.0 for p in SENALES}
    senales = []
    for pais, niveles in SENALES.items():
        for peso, palabras in niveles.items():
            for w in palabras:
                if (" " + w + " ") in norm:
                    p = 0.5 if w in _AMBIGUAS else peso
                    puntaje[pais] += p
                    senales.append(f"{pais}:{w}")
    for m in _RE_VOSOTROS.finditer(texto):
        puntaje["ES"] += 1.5
        senales.append(f"ES:{m.group(0).lower()}")
    return puntaje, senales


_ES = {"de", "la", "que", "el", "en", "y", "a", "los", "se", "del", "las", "un", "por", "con", "no", "una",
       "su", "para", "es", "al", "lo", "como", "mas", "pero", "sus", "le", "ya", "o", "este", "si", "porque",
       "esta", "son", "entre", "cuando", "muy", "sin", "sobre", "tambien", "me", "hay", "donde", "nos", "yo", "te", "mi", "tu", "desde", "hola",
       "saludos", "bien", "aca", "aqui", "todo", "todos", "eso", "esa", "ese", "fue", "ser", "va", "hoy"}


def proporcion_espanol(texto: str) -> float:
    toks = tokenizar(texto)
    return sum(t in _ES for t in toks) / len(toks) if toks else 0.0


def proporcion_ingles(texto: str) -> float:
    toks = tokenizar(texto)
    return sum(t in _EN for t in toks) / len(toks) if len(toks) >= 4 else 0.0


def clasificar(texto: str, contexto: ResultadoPais | None = None, prior_mx: float = 0.0) -> ResultadoPais:
    puntaje, senales = puntuar(texto)
    puntaje["MX"] += prior_mx
    if proporcion_ingles(texto) >= 0.25 and puntaje["MX"] < 2:
        return ResultadoPais("EN", puntaje, senales + ["idioma:en"])
    n_toks, esp = len(tokenizar(texto)), proporcion_espanol(texto)
    # El español normal tiene ~35-45 % de palabras funcionales (de, la, que...)
    if puntaje["MX"] < 1 and ((n_toks >= 6 and esp < 0.05) or (n_toks >= 8 and esp < 0.2)):
        return ResultadoPais("OTRO", puntaje, senales + ["idioma:no_espanol"])
    mx = puntaje["MX"]
    otro, valor_otro = max(((p, v) for p, v in puntaje.items() if p != "MX"), key=lambda x: x[1])
    # Una figura o institución mexicana central (peso 2) hace que el tema sea
    # mexicano aunque hable de otro país ("Sheinbaum opina de las elecciones en
    # España"), salvo que el otro país domine con claridad.
    if (mx >= 2 and mx * 3 >= valor_otro) or (mx >= 1 and mx >= valor_otro):
        return ResultadoPais("MX", puntaje, senales)
    if valor_otro >= 1 and valor_otro > mx:
        return ResultadoPais(otro, puntaje, senales)
    if contexto is not None and contexto.pais != "?":
        return ResultadoPais(contexto.pais, puntaje, senales, heredado=True)
    if mx > 0:
        return ResultadoPais("MX", puntaje, senales)
    return ResultadoPais("?", puntaje, senales)
