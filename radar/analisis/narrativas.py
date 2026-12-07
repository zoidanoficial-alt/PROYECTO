"""Agrupación de la conversación en narrativas.

Pasos (estilo BERTopic, versión ligera):
  1. Vectorizar cada texto. Por defecto TF-IDF + SVD (análisis semántico
     latente). Si tienes `sentence-transformers` instalado, se usa un modelo
     multilingüe de embeddings, que entiende sinónimos y paráfrasis mucho mejor.
  2. K-means con k elegido por coeficiente de silueta.
  3. Etiquetar cada grupo con c-TF-IDF: las palabras más características del
     grupo frente a los demás, y los textos más cercanos al centro.
"""
from __future__ import annotations

from dataclasses import dataclass

import numpy as np

from buscador.texto import STOPWORDS, normalizar, tokenizar

PALABRAS_VACIAS_EXTRA = {"q", "xq", "pq", "jaja", "jajaja", "jajajaja", "https", "http", "www", "com", "youtube",
                         "watch", "va", "ser", "asi", "hace", "hacer", "solo", "ahora", "bien", "mas", "eso", "esa",
                         "ese", "ver", "dice", "puede", "pues", "aqui", "alla", "ya", "hay", "si", "tan", "como",
                         "todo", "todos", "nada", "mismo", "vez", "cosa", "cosas", "gente", "estan", "esta", "estas"}
VACIAS = STOPWORDS | PALABRAS_VACIAS_EXTRA


@dataclass
class Narrativa:
    id: int
    terminos: list[str]
    tamano: int
    indices: list[int]
    ejemplos: list[int]  # índices de los textos más representativos
    cohesion: float = 1.0  # similitud media al centro (0-1)
    dispersa: bool = False

    @property
    def etiqueta(self) -> str:
        base = " · ".join(self.terminos[:4])
        return f"(grupo disperso, temas mezclados) {base}" if self.dispersa else base


def _limpiar(texto: str) -> str:
    return " ".join(t for t in tokenizar(texto) if t not in VACIAS and len(t) > 2 and not t.isdigit())


def vectorizar(textos: list[str], dimensiones: int = 100) -> np.ndarray:
    try:
        from sentence_transformers import SentenceTransformer
        modelo = SentenceTransformer("paraphrase-multilingual-MiniLM-L12-v2")
        return modelo.encode(textos, normalize_embeddings=True, show_progress_bar=False)
    except Exception:
        pass  # sin modelo de embeddings disponible: LSA
    from sklearn.decomposition import TruncatedSVD
    from sklearn.feature_extraction.text import TfidfVectorizer
    from sklearn.preprocessing import normalize
    X = TfidfVectorizer(preprocessor=_limpiar, ngram_range=(1, 2), min_df=2, sublinear_tf=True).fit_transform(textos)
    k = max(2, min(dimensiones, X.shape[1] - 1, X.shape[0] - 1))
    return normalize(TruncatedSVD(k, random_state=0).fit_transform(X))


def agrupar(textos: list[str], k_min: int = 6, k_max: int = 20, min_textos: int = 30,
            vectores: np.ndarray | None = None) -> list[Narrativa]:
    if len(textos) < min_textos:
        return []
    from sklearn.cluster import KMeans
    from sklearn.feature_extraction.text import CountVectorizer
    from sklearn.metrics import silhouette_score
    V = vectorizar(textos) if vectores is None else vectores
    mejor = None
    muestra = min(len(textos), 2000)
    for k in range(k_min, min(k_max, len(textos) // 5) + 1):
        km = KMeans(k, n_init=5, random_state=0).fit(V)
        s = silhouette_score(V, km.labels_, sample_size=muestra, random_state=0)
        if mejor is None or s > mejor[0]:
            mejor = (s, km)
    if mejor is None:
        return []
    km = mejor[1]
    # c-TF-IDF: cada grupo como un "documento" gigante
    cv = CountVectorizer(preprocessor=_limpiar, min_df=2)
    conteos = cv.fit_transform(textos)
    vocab = np.array(cv.get_feature_names_out())
    por_grupo = np.vstack([np.asarray(conteos[km.labels_ == g].sum(axis=0)).ravel() for g in range(km.n_clusters)])
    tf = por_grupo / np.maximum(por_grupo.sum(axis=1, keepdims=True), 1)
    idf = np.log(1 + por_grupo.sum(axis=1).mean() / np.maximum(por_grupo.sum(axis=0), 1))
    ctfidf = tf * idf
    narrativas = []
    for g in range(km.n_clusters):
        idx = np.where(km.labels_ == g)[0]
        dist = np.linalg.norm(V[idx] - km.cluster_centers_[g], axis=1)
        centro = km.cluster_centers_[g] / max(np.linalg.norm(km.cluster_centers_[g]), 1e-9)
        narrativas.append(Narrativa(
            id=g + 1, terminos=list(vocab[np.argsort(-ctfidf[g])[:8]]), tamano=len(idx),
            indices=idx.tolist(), ejemplos=idx[np.argsort(dist)[:3]].tolist(),
            cohesion=round(float((V[idx] @ centro).mean()), 3)))
    # Un grupo es "disperso" si su cohesión queda muy por debajo de la mediana:
    # suele ser el cajón de sastre que k-means forma con lo que no encaja.
    mediana = float(np.median([n.cohesion for n in narrativas]))
    for n in narrativas:
        n.dispersa = n.cohesion < 0.6 * mediana
    return sorted(narrativas, key=lambda n: (n.dispersa, -n.tamano))
