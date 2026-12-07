"""Etapa 2: de publicaciones crudas a inteligencia.

    actores      -> quién es mencionado (explícito) y de quién se habla (contexto)
    mexico       -> ¿la conversación es sobre/desde México? (señales transparentes)
    coordinacion -> casi-duplicados entre cuentas (MinHash + LSH) y ráfagas
    postura      -> a favor / en contra / neutral hacia cada actor
    narrativas   -> agrupación temática con etiquetas legibles
    pipeline     -> corre todo y guarda resultados en la base
    reporte      -> resumen en Markdown
"""
