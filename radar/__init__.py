"""Radar: inteligencia de conversación política a partir de redes sociales.

Etapa 1 (este paquete por ahora): recolección legal, anonimizada y trazable.

    modelo      -> la unidad de datos `Publicacion` y el `Anonimizador`
    colectores/ -> un adaptador por plataforma (YouTube, Bluesky, Threads,
                   páginas de Meta, archivos de proveedores con licencia)
    almacen     -> SQLite idempotente con registro de cada corrida
"""
