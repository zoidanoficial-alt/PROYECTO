#!/usr/bin/env bash
# Mac y Linux. La primera vez instala todo; después solo actualiza el descargador.
set -e
cd "$(dirname "$0")"
if ! python3 -c 'import sys; sys.exit(sys.version_info < (3, 10))' 2>/dev/null; then
  echo "Necesitas Python 3.10 o más nuevo: https://www.python.org/downloads/"
  exit 1
fi
[ -x .venv/bin/python ] || python3 -m venv .venv
echo "Preparando (la primera vez tarda unos minutos)..."
if ! .venv/bin/python -m pip install -q --disable-pip-version-check -U -r requirements.txt; then
  echo "No pude actualizar; intento abrir con lo que ya está instalado."
fi
exec .venv/bin/python app.py "$@"
