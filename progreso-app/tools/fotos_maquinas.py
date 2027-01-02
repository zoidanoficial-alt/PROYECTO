#!/usr/bin/env python3
"""Prepara las 52 fotos de máquinas para la copia del dueño, desde "Maquinas Planet Fitness.zip".

Uso:  python3 tools/fotos_maquinas.py ruta/al.zip      (requiere Pillow)
Escribe assets/www/personal/ex/pf/*.webp y personal/ex/fotos.js. Esa carpeta está en .gitignore: las fotos son de los
fabricantes (Matrix, Life Fitness, SciFit, FitBench, TRX, BOSU) y no hay permiso para repartirlas. Bórrala antes de compilar la
versión de testers:  rm -rf assets/www/personal/ex
"""
import io, json, re, sys, zipfile
from pathlib import Path
from PIL import Image, ImageChops

ID = {'101': 'cinta', '102': 'eliptica', '103': 'remoerg', '104': 'bici', '105': 'recumb', '106': 'escalera', '107': 'recstep', '108': 'arc', '109': 'ube',
      '201': 'prensa', '202': 'prensa45', '203': 'extcuad', '204': 'hack', '205': 'glutedrive', '206': 'peck', '207': 'chest', '208': 'incl', '209': 'magbench',
      '210': 'hombro', '211': 'lateral', '212': 'jalon', '213': 'remo', '214': 'lumbar', '215': 'bic', '216': 'tri', '217': 'curlfem', '218': 'curltumb',
      '219': 'abductor', '220': 'aductor', '221': 'gluteo', '222': 'seatcalf', '223': 'crunch', '301': 'smith', '302': 'torre', '303': 'polea2', '304': 'rack',
      '305': 'bplano', '306': 'bajust', '307': 'bancoabs', '308': 'manc', '309': 'beauty', '310': 'fitbench', '401': 'rig', '402': 'kettle', '403': 'balones',
      '404': 'pelotas', '405': 'estira', '406': 'trineo', '407': 'trx', '408': 'cuerdas', '409': 'bandas', '410': 'bosu'}
BG, N = (238, 240, 235), 480
out = Path(__file__).resolve().parent.parent / 'assets/www/personal/ex'
(out / 'pf').mkdir(parents=True, exist_ok=True)
done = []
with zipfile.ZipFile(sys.argv[1]) as z:
    for n in z.namelist():
        m = re.match(r'(\d) [^/]+/(\d\d) [^/]+\.(?:png|jpg)$', n)
        if not m or m[1] + m[2] not in ID:
            continue
        im = Image.open(io.BytesIO(z.read(n)))
        if im.mode == 'RGBA':
            im = im.crop(im.getchannel('A').point(lambda v: 255 if v > 90 else 0).getbbox())
            flat = Image.new('RGB', im.size, BG); flat.paste(im, (0, 0), im)
        else:
            im = im.convert('RGB')
            im = im.crop(ImageChops.difference(im, Image.new('RGB', im.size, (255, 255, 255))).convert('L').point(lambda v: 255 if v > 14 else 0).getbbox())
            flat = ImageChops.multiply(im, Image.new('RGB', im.size, BG))
        k = N * .88 / max(flat.size)
        flat = flat.resize((max(1, round(flat.width * k)), max(1, round(flat.height * k))), Image.LANCZOS)
        c = Image.new('RGB', (N, N), BG); c.paste(flat, ((N - flat.width) // 2, (N - flat.height) // 2))
        c.save(out / 'pf' / (ID[m[1] + m[2]] + '.webp'), quality=80, method=6); done.append(ID[m[1] + m[2]])
(out / 'fotos.js').write_text("/* Solo en la copia del dueño: fotos de fabricantes, sin permiso para repartir. */\n"
                              f"window.PFM_IMG = {{ dir: 'personal/ex/pf/', ids: {json.dumps(sorted(done))} }};\n", 'utf-8')
print(len(done), 'fotos')
