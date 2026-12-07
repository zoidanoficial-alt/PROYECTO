"""Top de pensamientos: qué piensa y qué dice la gente, con sus propias palabras.

A diferencia de las narrativas (temas amplios de toda la conversación), un
"pensamiento" es una idea concreta que repiten varias PERSONAS distintas:
"la reforma judicial va a quitar la independencia de los jueces", "la gasolina
ya pasa de 25 pesos"...

  1. Solo comentarios útiles (ya limpios) de la conversación: sin videos ni
     titulares de medios.
  2. Se quitan los nombres de los actores y el tema buscado antes de agrupar,
     para que los grupos se formen por LO QUE se dice y no por A QUIÉN se
     menciona (si no, todo lo que dice "Sheinbaum" caería junto).
  3. Agrupación jerárquica con umbral de similitud: un grupo solo se forma si
     sus comentarios se parecen de verdad entre sí. Así no hay "cajones de
     sastre" que mezclen ideas (el problema de k-means con textos cortos).
  4. El orden es por número de personas distintas, no de comentarios: una
     cuenta que repite lo mismo 20 veces cuenta como una.
  5. Cada pensamiento se presenta con un comentario REAL que lo representa (el
     más cercano al centro del grupo, con un pequeño premio por "me gusta"),
     no con una frase inventada.
"""
from __future__ import annotations

import math
import re
from dataclasses import dataclass

import numpy as np

from collections import Counter

from buscador.texto import tokenizar

from .narrativas import VACIAS, vectorizar


@dataclass
class Pensamiento:
    id: int
    terminos: list[str]
    indices: list[int]
    representantes: list[int]  # ordenados del más al menos representativo
    autores: int
    cohesion: float
    concreta: bool = True  # comparte 2+ palabras clave entre buena parte de sus comentarios


# Verbos y palabras de relleno que no definen una idea ("dan", "tanto", "palabra")
_RELLENO = set("""da dan dar doy dio dieron tanto tanta tantos tantas palabra palabras dijo dicen decir digo diga
    hace hacen hizo hacer tiene tienen tener tengo sea sean era eran fue fueron son estar estan esta sigue siguen
    vamos quiere quieren puede pueden pued sabe saben creo cree mismo misma mismos cosa cosas parte veces
    ahi aqui asi algo alguien nadie nunca siempre otra otro otros otras cada cual igual mejor peor muy mucho
    mucha muchos muchas poco poca solo sola entonces luego despues antes ahora hoy ayer mañana manana bueno buena
    pasa paso pasar dice decia ver vea vez veo verdad claro""".split())


def _singular(t: str) -> str:
    """Solo quita el plural (corruptos -> corrupto). Una raíz más agresiva
    juntaba palabras distintas ("vives" y "viva")."""
    if len(t) > 5 and t.endswith("es") and t[-3] in "lrndzj":
        return t[:-2]
    return t[:-1] if len(t) > 4 and t.endswith("s") else t


def _preparar(texto: str, excluir: set[str]) -> list[str]:
    texto = re.sub(r"https?://\S+|www\.\S+|@\w+", " ", texto)
    return [_singular(t) for t in tokenizar(texto)
            if t not in VACIAS and t not in _RELLENO and t not in excluir and len(t) > 2 and not t.isdigit()]


def extraer(textos: list[str], autores: list[str], likes: list[int], excluir: set[str] = frozenset(),
            min_textos: int = 20, min_autores: int = 3, umbral: float = 0.5,
            maximo: int = 4000) -> list[Pensamiento]:
    """umbral: distancia coseno máxima promedio dentro de un grupo (más bajo =
    ideas más parecidas entre sí; 0.5 dio grupos coherentes en las pruebas)."""
    tokens = [_preparar(t, excluir) for t in textos]
    # Palabras que aparecen en más del 8 % de los textos ("mexico" en todo) no
    # distinguen una idea de otra: fuera.
    df = Counter(w for ts in tokens for w in set(ts))
    comunes = {w for w, n in df.items() if n > max(0.08 * len(tokens), 15)}
    limpios = [" ".join(w for w in ts if w not in comunes) for ts in tokens]
    validos = [i for i, t in enumerate(limpios) if len(t.split()) >= 3]
    if len(validos) > maximo:  # el agrupamiento jerárquico crece con n²: los de más reacción primero
        validos = sorted(sorted(validos, key=lambda i: -likes[i])[:maximo])
    if len(validos) < min_textos:
        return []
    from sklearn.cluster import AgglomerativeClustering
    from sklearn.feature_extraction.text import CountVectorizer
    V = vectorizar([limpios[i] for i in validos])
    con_datos = np.linalg.norm(V, axis=1) > 0
    validos, V = [v for v, ok in zip(validos, con_datos) if ok], V[con_datos]
    if len(validos) < min_textos:
        return []
    if len(validos) < 300:
        # Muestras chicas (una búsqueda rápida): con 100 comentarios casi ninguna idea
        # la repiten 3 personas; se acepta 2 y un parecido algo menos estricto.
        min_autores, umbral = min(min_autores, 2), max(umbral, 0.6)
    etiquetas = AgglomerativeClustering(n_clusters=None, distance_threshold=umbral, metric="cosine",
                                        linkage="average").fit(V).labels_
    grupos_ids = [g for g, n in Counter(etiquetas).items() if n >= min_autores]
    cv = CountVectorizer(ngram_range=(1, 2), min_df=2)
    textos_v = [" ".join(w for w in tokenizar(textos[i]) if w not in VACIAS and w not in excluir and len(w) > 2)
                for i in validos]
    try:
        conteos = cv.fit_transform(textos_v)
        vocab = np.array(cv.get_feature_names_out())
    except ValueError:
        conteos, vocab = None, np.array([])
    pensamientos = []
    for g in grupos_ids:
        loc = np.where(etiquetas == g)[0]
        idx = [validos[i] for i in loc]
        n_autores = len({autores[i] for i in idx})
        if n_autores < min_autores:
            continue
        centro = V[loc].mean(axis=0)
        centro /= max(np.linalg.norm(centro), 1e-9)
        sim = V[loc] @ centro
        palabras = [len(textos[i].split()) for i in idx]
        puntaje = [s * (1 + 0.15 * math.log1p(likes[i])) * (1.0 if 6 <= p <= 45 else 0.7)
                   for s, i, p in zip(sim, idx, palabras)]
        orden = [idx[j] for j in np.argsort(puntaje)[::-1]]
        terminos = []
        if conteos is not None and len(vocab):
            dentro = np.asarray(conteos[loc].sum(axis=0)).ravel()
            total = np.asarray(conteos.sum(axis=0)).ravel()
            peso = dentro * np.log(1 + len(validos) / np.maximum(total, 1))
            terminos = [str(vocab[j]) for j in np.argsort(-peso)[:6] if dentro[j] > 0]
        pensamientos.append(Pensamiento(0, terminos, idx, orden[:12], n_autores, round(float(sim.mean()), 3)))
    # Una idea concreta comparte al menos dos palabras clave entre buena parte de
    # sus comentarios; si solo comparte una, pesa menos en el ranking.
    tokens_de = {i: set(limpios[i].split()) for i in validos}
    def concreta(p: Pensamiento) -> bool:
        cobertura = Counter(w for i in p.indices for w in tokens_de[i])
        return sum(n >= 0.4 * len(p.indices) for n in cobertura.values()) >= 2
    for p in pensamientos:
        p.concreta = concreta(p)
    pensamientos.sort(key=lambda p: (-p.autores * (1.0 if p.concreta else 0.6), -sum(likes[i] for i in p.indices)))
    for n, p in enumerate(pensamientos, start=1):
        p.id = n
    return pensamientos
