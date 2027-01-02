#!/usr/bin/env python3
"""Prepara las ilustraciones para la copia del dueño, desde "FIERRO - Ejercicios en HD.zip".

Uso:  python3 tools/ilustraciones.py ruta/al.zip      (requiere Pillow y openpyxl; correr DESPUÉS de fotos_maquinas.py)
Escribe assets/www/personal/ex/il/*.webp y agrega window.XIL a personal/ex/fotos.js. Esa carpeta está en .gitignore: las
imágenes son de otros sitios y no hay permiso para repartirlas. No se recortan ni se les quita la marca.
Bórrala antes de compilar la versión de testers:  rm -rf assets/www/personal/ex
"""
import io, json, re, sys, unicodedata, zipfile
from pathlib import Path
import openpyxl
from PIL import Image

out = Path(__file__).resolve().parent.parent / 'assets/www/personal/ex'
(out / 'il').mkdir(parents=True, exist_ok=True)
slug = lambda s: re.sub(r'[^a-z0-9]+', '-', unicodedata.normalize('NFD', s.lower()).encode('ascii', 'ignore').decode()).strip('-')
key = lambda s: re.sub(r'[/\-\s]+', ' ', unicodedata.normalize('NFC', s)).lower().strip()
mp, ap = {}, {}
with zipfile.ZipFile(sys.argv[1]) as z:
    rows = list(openpyxl.load_workbook(io.BytesIO(z.read('Indice de ejercicios.xlsx')), data_only=True)['Ejercicios'].iter_rows(values_only=True))
    H = rows[0]; names = {key(r[1]): dict(zip(H, r)) for r in rows[1:] if r[1]}
    for n in z.namelist():
        m = re.match(r'1 Imagenes HD/[^/]+/\d+ (.+)\.(?:jpg|png)$', n)
        r = m and names.get(key(m[1]))
        if not r:
            continue
        ex = r['Ejercicio']; im = Image.open(io.BytesIO(z.read(n))).convert('RGB'); im.thumbnail((1100, 1100), Image.LANCZOS)
        f = slug(ex)
        while f in mp.values():
            print('nombre repetido:', ex); f += '-2'
        im.save(out / 'il' / (f + '.webp'), quality=78, method=6); mp[ex] = f
        if r['¿Muestra el ejercicio exacto?'] != 'Sí':
            ap[ex] = (r['Nota'] or '').rstrip('.')
p = out / 'fotos.js'
s = re.sub(r'window\.XIL = .*\n', '', p.read_text('utf-8')) if p.exists() else ''
p.write_text(s + f"window.XIL = {json.dumps({'dir': 'personal/ex/il/', 'map': mp, 'ap': ap}, ensure_ascii=False)};\n", 'utf-8')
print(len(mp), 'ilustraciones,', len(ap), 'aproximadas,', len(set(mp.values())), 'archivos')
