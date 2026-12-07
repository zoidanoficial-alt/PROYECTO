"""Motor inteligente de búsqueda y clasificación (versión didáctica).

Módulos, en el orden en que fluye una consulta:

    texto       -> normalización, tokenización y stemming en español
    datos       -> pipeline de ingesta: validar, limpiar, deduplicar, trazar
    indice      -> índice invertido + BM25 (BM25F simplificado) + TF-IDF
    semantica   -> embeddings (LSA por defecto, enchufable) + búsqueda vectorial
    intencion   -> análisis de la consulta: intención, actualidad, expansión
    features    -> señales de relevancia por par (consulta, documento)
    ranking     -> motor: candidatos híbridos + reordenamiento
    lambdamart  -> Learning to Rank implementado desde cero
    metricas    -> Precision@K, Recall@K, NDCG@K, MRR
    evaluacion  -> evaluación offline, latencia, consultas problemáticas
    feedback    -> logs de clics, etiquetas implícitas, A/B, interleaving
"""
