#!/usr/bin/env python3
"""Clips de polea para la copia del dueño (uso personal). Correr DESPUÉS de fotos_maquinas.py e ilustraciones.py.

Uso:  python3 tools/clips_polea.py carpeta/con/webp
Los clips son de BarBend. Sus términos autorizan una sola copia para uso personal, legal y no comercial, con su aviso
de copyright (la ficha lo muestra). No se recortan ni se les quita la marca. personal/ex está en .gitignore: nunca van
al repositorio ni a la versión de testers.
"""
import json, re, sys
from pathlib import Path
from PIL import Image

src, out = Path(sys.argv[1]), Path(__file__).resolve().parent.parent / 'assets/www/personal/ex'
S = '-barbend-movement-gif-masters'
MAP = {   # archivo (sin .animated.webp) -> ejercicios
    'cable-lateral-raise' + S: ['Elevaciones laterales en polea'],
    'single-arm-bent-over-flye' + S: ['Pájaro inclinado a un brazo en polea baja'],
    'face-pull' + S: ['Face pull'],
    'bayesian-cable-curl' + S: ['Curl bayesiano en polea'],
    'standing-cable-curl' + S: ['Curl en polea'],
    'barbend-movement-gif-15B': ['Curl en polea alta a un brazo'],
    'cable-chest-flye' + S: ['Cruces en polea'],
    'cable-press' + S: ['Press cruzado a un brazo en polea'],
    'cable-crunch' + S: ['Crunch en polea'],
    'cable-glute-kickback' + S: ['Patada de glúteo en polea'],
    'cable-overhead-tricep-extension' + S: ['Extensión de tríceps sobre la cabeza en polea'],
    'single-arm-overhead-cable-tricep-extension' + S + '-2': ['Extensión a un brazo desde polea baja'],
    'tricep-press-down' + S + '-1': ['Jalón de tríceps con cuerda'],
    'tricep-cable-kickback' + S: ['Patada de tríceps en polea'],
    'jackhammer-pushdown' + S: ['Jalón de tríceps inclinado (jackhammer)'],
    'cable-cross-body-triceps-extension' + S + '-': ['Extensión cruzada con dos poleas'],
    'single-arm-crossbody-tricep-extension' + S: ['Extensión horizontal a un brazo en polea'],
    'seated-cable-row' + S: ['Remo en polea agarre estrecho'],
    'lat-pulldown' + S: ['Jalón al pecho'],
    'wide-grip-lat-pulldown' + S: ['Jalón agarre abierto'],
    'single-arm-close-grip-pulldown' + S: ['Jalón a un brazo'],
    'straight-arm-pulldown' + S: ['Pullover en polea (brazos rectos)'],
}
(out / 'cl').mkdir(parents=True, exist_ok=True)
mp, tot = {}, 0
for f, exs in MAP.items():
    im = Image.open(src / f'{f}.animated.webp'); fr, du = [], []
    for k in range(im.n_frames):
        im.seek(k); im.load(); t = im.convert('RGB'); t.thumbnail((640, 640), Image.LANCZOS); fr.append(t); du.append(im.info.get('duration') or 80)
    n = re.sub(r'-?barbend-movement-gif-?(masters)?-?', '-', f).strip('-').lower() or f; n = {'15b': 'high-curl'}.get(n, n)
    fr[0].save(out / 'cl' / f'{n}.webp', save_all=True, append_images=fr[1:], duration=du, loop=0, quality=52, method=4)
    p = fr[0].copy(); p.thumbnail((320, 320)); p.save(out / 'cl' / f'{n}-p.webp', quality=74); tot += (out / 'cl' / f'{n}.webp').stat().st_size
    for e in exs: mp[e] = n
j = out / 'fotos.js'; s = re.sub(r'window\.XCL = .*\n', '', j.read_text('utf-8')) if j.exists() else ''
j.write_text(s + f"window.XCL = {json.dumps({'dir': 'personal/ex/cl/', 'map': mp}, ensure_ascii=False)};\n", 'utf-8')
print(len(MAP), 'clips,', round(tot / 1e6, 1), 'MB')
