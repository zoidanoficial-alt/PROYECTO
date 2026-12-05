#!/bin/bash
# LUMEN STUDIO - instalador para macOS (Photoshop CC 2018 o posterior)
set -e
SRC="$(cd "$(dirname "$0")/../com.fotoneando.lumen" && pwd)"
DEST="$HOME/Library/Application Support/Adobe/CEP/extensions/com.fotoneando.lumen"
mkdir -p "$DEST"
cp -R "$SRC/" "$DEST/"
for v in 8 9 10 11 12; do defaults write "com.adobe.CSXS.$v" PlayerDebugMode 1; done
echo "Listo. Reinicia Photoshop y abre: Ventana > Extensiones > LUMEN STUDIO"
