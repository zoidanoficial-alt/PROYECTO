"""Postura hacia un actor: a_favor / en_contra / neutral.

Postura ≠ sentimiento. "Qué asco lo que le hicieron a Claudia" es negativo,
pero A FAVOR de Claudia. Por eso cada señal se atribuye a un actor concreto.

Dos clasificadores con la misma interfaz:

1. `ClasificadorLexico` (línea base, sin datos de entrenamiento): listas de
   expresiones de apoyo y de ataque del español mexicano. Cada expresión se
   atribuye al actor mencionado a ≤3 palabras; si no hay ninguno tan cerca, se
   atribuye al actor del contexto (el del video o post padre). No entiende
   sarcasmo: su precisión es limitada y hay que medirla, no suponerla.

2. `ClasificadorEntrenado`: regresión logística sobre n-gramas de palabras y
   de caracteres (robusto a faltas de ortografía), entrenada con TUS
   etiquetas (`python -m radar etiquetar`). Reporta precisión con validación
   cruzada. Con ~300 ejemplos por actor suele superar ampliamente al léxico.
"""
from __future__ import annotations

import pickle
import re
from dataclasses import dataclass
from pathlib import Path

from buscador.texto import normalizar, tokenizar

from .actores import CatalogoActores

POSTURAS = ("a_favor", "en_contra", "neutral")

_FAVOR = r"""gracias apoy\w* yo_con estamos_con siempre_con cuente_con nuestra_presidenta la_mejor
el_mejor orgull\w* viva dios_(?:la|lo|los)_bendiga bendicion\w* adelante bien_hecho excelente
felicidades felicit\w* fuerza honor inteligente\w* valiente\w* admir\w* bravo tiene_razon buen_trabajo
gran_(?:presidenta|presidente|mujer|hombre|trabajo|administracion|lider) presidentaza la_queremos
lo_queremos te_queremos exito\w* esclaudia
me_encanta\w* encanta\w* recomiend\w* lo_mejor genial maravill\w* buenisim\w* vale_la_pena""".split()
_CONTRA = r"""narco\w* fuera dictad\w* mentiros\w* miente mentira\w* corrupt\w* renuncia\w* ratas? rater\w*
ladron\w* cinic\w* loca loco ignorante\w* payas\w* traidor\w* vendepatria\w* basura asco ridicul\w*
verguenza incompetente\w* inutil\w* pesim\w* terrible destru\w* hipocrit\w* callate plaga burr\w*
pendej\w* estupid\w* idiota\w* imbecil\w* parasit\w* chacal\w* piruja\w* arrastrad\w* comunist\w*
zurd\w* peor fraude\w* desafuero carcel bote ya_no_(?:la|lo)_queremos juicio_politico
no_sirve estafa\w* malisim\w* lo_peor horrible abus\w* no_lo_recomiendo""".split()
_NEGACION = {"no", "nunca", "ni", "jamas", "nada"}
# Agradecimientos y elogios genéricos casi siempre van al youtuber o al medio,
# no al político: solo cuentan si están pegados a la mención de un actor.
_SOLO_CERCA = re.compile(r"^(?:gracias|felicidades|felicit\w*|excelente|bravo|buen trabajo|bendicion\w*)$")


def _compilar(patrones: list[str]) -> re.Pattern:
    # En las listas, "_" separa palabras de una expresión ("yo_con" = "yo con")
    return re.compile(r"(?<![a-z0-9])(?:" + "|".join(p.replace("_", " ") for p in patrones) + r")(?![a-z0-9])")


_RE_FAVOR, _RE_CONTRA = _compilar(_FAVOR), _compilar(_CONTRA)


@dataclass
class Postura:
    actor: str
    postura: str
    confianza: float
    metodo: str


def _token_en(norm: str, pos: int) -> int:
    return len(tokenizar(norm[:pos]))


class ClasificadorLexico:
    metodo = "lexico"

    def __init__(self, catalogo: CatalogoActores, distancia: int = 3):
        self.catalogo, self.distancia = catalogo, distancia

    def clasificar(self, texto: str, explicitos: list[str], contexto: list[str]) -> list[Postura]:
        norm = " ".join(tokenizar(texto))
        toks = norm.split()
        menciones = [(_token_en(norm, p), clave) for clave in explicitos
                     for p in self.catalogo[clave].posiciones(norm)]
        conteo = {a: [0.0, 0.0] for a in [*explicitos, *[c for c in contexto if c not in explicitos]]}
        # Una señal sin actor cercano solo se atribuye si hay UN único candidato:
        # el actor que el comentario menciona, o si no menciona ninguno, el
        # único actor del contexto. Con varios candidatos es ambigua y se descarta.
        if len(explicitos) == 1:
            destinos_libres = explicitos
        elif not explicitos and len(contexto) == 1:
            destinos_libres = contexto
        else:
            destinos_libres = []
        for regex, idx in ((_RE_FAVOR, 0), (_RE_CONTRA, 1)):
            for m in regex.finditer(norm):
                t = _token_en(norm, m.start())
                negado = any(w in _NEGACION for w in toks[max(0, t - 2):t])
                lado = 1 - idx if (negado and idx == 0) else idx
                # "no es corrupta" o "mujer inteligente, no burros como...": la negación de un
                # ataque es ambigua (defensa o contraste); por prudencia no cuenta.
                peso = 0.0 if (negado and idx == 1) else 1.0
                cercanos = [(abs(t - tm), clave) for tm, clave in menciones if abs(t - tm) <= self.distancia]
                if cercanos:
                    destinos = [min(cercanos)[1]]
                elif _SOLO_CERCA.match(m.group(0)):
                    continue
                else:
                    destinos = destinos_libres
                for d in destinos:
                    conteo[d][lado] += peso
        resultado = []
        for actor, (fav, con) in conteo.items():
            if fav == con:
                resultado.append(Postura(actor, "neutral", 0.0 if fav == 0 else 0.3, self.metodo))
            else:
                postura = "a_favor" if fav > con else "en_contra"
                resultado.append(Postura(actor, postura, round(abs(fav - con) / (fav + con + 1), 2), self.metodo))
        return resultado


def texto_para_modelo(texto: str, actor: str) -> str:
    """El actor va como token especial: permite aprender que 'chairos' ataca a la 4T."""
    return f"objetivo_{actor} " + normalizar(texto)


class ClasificadorEntrenado:
    metodo = "modelo"

    def __init__(self, modelo):
        self.modelo = modelo

    @staticmethod
    def construir():
        from sklearn.feature_extraction.text import TfidfVectorizer
        from sklearn.linear_model import LogisticRegression
        from sklearn.pipeline import FeatureUnion, Pipeline
        return Pipeline([
            ("rasgos", FeatureUnion([
                ("palabras", TfidfVectorizer(ngram_range=(1, 2), min_df=1, sublinear_tf=True)),
                ("letras", TfidfVectorizer(analyzer="char_wb", ngram_range=(2, 5), min_df=2, sublinear_tf=True)),
            ])),
            ("clf", LogisticRegression(max_iter=3000, class_weight="balanced", C=3.0)),
        ])

    @classmethod
    def entrenar(cls, ejemplos: list[tuple[str, str, str]]) -> tuple["ClasificadorEntrenado", dict]:
        """`ejemplos`: (texto, actor, postura). Devuelve el modelo y sus métricas."""
        from sklearn.model_selection import StratifiedKFold, cross_val_predict
        from sklearn.metrics import accuracy_score, classification_report, f1_score
        X = [texto_para_modelo(t, a) for t, a, _ in ejemplos]
        y = [p for _, _, p in ejemplos]
        conteo = {p: y.count(p) for p in sorted(set(y))}
        metricas: dict = {"n": len(y), "por_clase": conteo}
        if len(conteo) >= 2 and min(conteo.values()) >= 5:
            folds = min(5, min(conteo.values()))
            pred = cross_val_predict(cls.construir(), X, y, cv=StratifiedKFold(folds, shuffle=True, random_state=0))
            metricas.update(exactitud=round(accuracy_score(y, pred), 3),
                            f1_macro=round(f1_score(y, pred, average="macro"), 3),
                            detalle=classification_report(y, pred, zero_division=0))
        else:
            metricas["aviso"] = "Muy pocos ejemplos para validar: necesitas ≥5 por clase (ideal ≥100)."
        modelo = cls.construir().fit(X, y)
        return cls(modelo), metricas

    def clasificar(self, texto: str, explicitos: list[str], contexto: list[str]) -> list[Postura]:
        actores = list(dict.fromkeys([*explicitos, *contexto]))
        if not actores:
            return []
        probas = self.modelo.predict_proba([texto_para_modelo(texto, a) for a in actores])
        clases = list(self.modelo.classes_)
        return [Postura(a, clases[int(p.argmax())], round(float(p.max()), 2), self.metodo)
                for a, p in zip(actores, probas)]

    def incertidumbre(self, texto: str, actor: str) -> float:
        return 1.0 - float(self.modelo.predict_proba([texto_para_modelo(texto, actor)])[0].max())

    def guardar(self, ruta: str | Path) -> None:
        Path(ruta).write_bytes(pickle.dumps(self.modelo))

    @classmethod
    def cargar(cls, ruta: str | Path) -> "ClasificadorEntrenado | None":
        # Solo cargar modelos que tú mismo entrenaste: pickle ejecuta código.
        ruta = Path(ruta)
        return cls(pickle.loads(ruta.read_bytes())) if ruta.exists() else None
