# Radar en un servidor: docker build -t radar . && docker run -p 8765:8765 -e RADAR_CLAVE=... radar
# Imagen oficial de Playwright: trae Chromium y todas sus dependencias del sistema
# (la versión debe coincidir con playwright en radar/requirements-app.txt)
FROM mcr.microsoft.com/playwright/python:v1.63.0-noble

ENV PYTHONUNBUFFERED=1 PIP_NO_CACHE_DIR=1
WORKDIR /app

COPY radar/requirements-app.txt /tmp/requisitos.txt
RUN pip install -r /tmp/requisitos.txt

COPY buscador ./buscador
COPY radar ./radar

# Usuario sin privilegios; las búsquedas se guardan en /datos (monta ahí un volumen para conservarlas)
RUN mkdir -p /datos && chown pwuser /datos
USER pwuser

# Variables que pone el hosting:
#   RADAR_CLAVE      contraseña de la app (obligatoria, 10+ caracteres)
#   YOUTUBE_API_KEY  llave de la API de YouTube (muy recomendable en servidores:
#                    sin ella YouTube bloquea las lecturas desde centros de datos)
#   RADAR_SAL        secreto para anonimizar autores (si falta, se genera en /datos)
#   PORT             puerto (lo pone el hosting; por defecto 8765)
ENV PORT=8765
EXPOSE 8765
HEALTHCHECK --interval=60s --timeout=5s CMD python -c "import os,urllib.request; urllib.request.urlopen(f'http://127.0.0.1:{os.environ[\"PORT\"]}/salud')"
CMD ["python", "-m", "radar", "app", "--servidor", "--carpeta", "/datos"]
