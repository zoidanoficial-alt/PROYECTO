"""Índice invertido con BM25 y TF-IDF.

Un índice invertido mapea término -> {doc_id: frecuencia}. Para responder una
consulta solo se recorren las listas de los términos de la consulta, no todo el
corpus: el costo es proporcional a los documentos que contienen esos términos.

BM25 (Robertson & Zaragoza):
    score(q, d) = Σ_t  w_q(t) · idf(t) · tf·(k1+1) / (tf + k1·(1 − b + b·|d|/avgdl))
    idf(t)      = ln(1 + (N − df + 0.5) / (df + 0.5))

  - k1 controla la saturación: repetir un término 50 veces casi no suma más que
    repetirlo 5 (defensa natural contra el keyword stuffing).
  - b normaliza por longitud: un documento largo no gana solo por ser largo.

Usamos una variante "BM25F simplificada": la frecuencia de un término en el
título cuenta `peso_titulo` veces más que en el cuerpo.
"""
from __future__ import annotations

import math
from collections import Counter, defaultdict


class IndiceInvertido:
    def __init__(self, k1: float = 1.2, b: float = 0.75, pesos_campo: dict[str, float] | None = None):
        self.k1, self.b = k1, b
        self.pesos_campo = pesos_campo or {"titulo": 2.5, "cuerpo": 1.0}
        self.postings: dict[str, dict[str, float]] = defaultdict(dict)
        self.campos_doc: dict[str, dict[str, Counter]] = {}
        self.long_doc: dict[str, float] = {}
        self._suma_long = 0.0
        self._normas_cache: dict[str, float] | None = None

    # ------------------------------------------------------------ escritura
    def agregar(self, doc_id: str, campos: dict[str, list[str]]) -> None:
        if doc_id in self.campos_doc:
            self.eliminar(doc_id)
        conteos = {c: Counter(terms) for c, terms in campos.items()}
        tf_pond: Counter = Counter()
        for campo, cnt in conteos.items():
            peso = self.pesos_campo.get(campo, 1.0)
            for t, f in cnt.items():
                tf_pond[t] += peso * f
        for t, f in tf_pond.items():
            self.postings[t][doc_id] = f
        self.campos_doc[doc_id] = conteos
        self.long_doc[doc_id] = sum(tf_pond.values())
        self._suma_long += self.long_doc[doc_id]
        self._normas_cache = None

    def eliminar(self, doc_id: str) -> None:
        conteos = self.campos_doc.pop(doc_id, None)
        if conteos is None:
            return
        terminos = set().union(*conteos.values()) if conteos else set()
        for t in terminos:
            self.postings[t].pop(doc_id, None)
            if not self.postings[t]:
                del self.postings[t]
        self._suma_long -= self.long_doc.pop(doc_id)
        self._normas_cache = None

    # ------------------------------------------------------------ estadística
    @property
    def n_docs(self) -> int:
        return len(self.campos_doc)

    @property
    def long_promedio(self) -> float:
        return self._suma_long / self.n_docs if self.n_docs else 0.0

    def df(self, t: str) -> int:
        return len(self.postings.get(t, ()))

    def idf_bm25(self, t: str) -> float:
        df = self.df(t)
        return math.log(1 + (self.n_docs - df + 0.5) / (df + 0.5))

    def idf(self, t: str) -> float:
        df = self.df(t)
        return math.log(self.n_docs / df) if df else 0.0

    # ------------------------------------------------------------ consulta
    def bm25(self, consulta: dict[str, float]) -> dict[str, float]:
        """`consulta` es término -> peso (1.0 originales, <1 expansiones)."""
        puntajes: dict[str, float] = defaultdict(float)
        avgdl = self.long_promedio or 1.0
        for t, w_q in consulta.items():
            lista = self.postings.get(t)
            if not lista:
                continue
            idf = self.idf_bm25(t)
            for doc_id, tf in lista.items():
                norm = self.k1 * (1 - self.b + self.b * self.long_doc[doc_id] / avgdl)
                puntajes[doc_id] += w_q * idf * tf * (self.k1 + 1) / (tf + norm)
        return dict(puntajes)

    def _peso_tfidf(self, tf: float, t: str) -> float:
        return (1 + math.log(tf)) * self.idf(t) if tf > 0 else 0.0

    def _normas(self) -> dict[str, float]:
        if self._normas_cache is None:
            acum: dict[str, float] = defaultdict(float)
            for t, lista in self.postings.items():
                for doc_id, tf in lista.items():
                    acum[doc_id] += self._peso_tfidf(tf, t) ** 2
            self._normas_cache = {d: math.sqrt(v) for d, v in acum.items()}
        return self._normas_cache

    def tfidf_coseno(self, consulta: dict[str, float]) -> dict[str, float]:
        """Similitud coseno entre el vector TF-IDF de la consulta y cada documento."""
        q = {t: w * self.idf(t) for t, w in consulta.items() if self.df(t)}
        norma_q = math.sqrt(sum(v * v for v in q.values()))
        if not norma_q:
            return {}
        normas = self._normas()
        puntajes: dict[str, float] = defaultdict(float)
        for t, wq in q.items():
            for doc_id, tf in self.postings[t].items():
                puntajes[doc_id] += wq * self._peso_tfidf(tf, t)
        return {d: s / (norma_q * normas[d]) for d, s in puntajes.items() if normas.get(d)}
