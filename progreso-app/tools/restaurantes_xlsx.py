#!/usr/bin/env python3
"""docs/Restaurantes-Cuadro-nutrimental.xlsx -> assets/www/restmx.js  (requiere openpyxl)

Entra solo lo que trae calorías, proteína, carbohidratos y grasa y NO está marcado en "A revisar".
Subway, Panda Express y Carl's Jr. se saltan: ya vienen de su tabla oficial en restaurantes.js.
Los valores se guardan por porción, tal como vienen en el Excel; la app calcula el resto.
"""
import json, re, unicodedata
from collections import Counter
from pathlib import Path
import openpyxl

ROOT = Path(__file__).resolve().parent.parent
SKIP = {'Subway', 'Panda Express', "Carl's Jr."}
PRE = {"McDonald's": 'xmcd', "Domino's": 'xdom', 'Dairy Queen': 'xdqn', 'Tim Hortons': 'xtim', 'Little Caesars': 'xlit', 'Sushi Roll': 'xsur',
       'Casa de Toño': 'xton', 'La BTK': 'xbtk', 'Mr. Sushi': 'xmrs', 'Cassava Roots': 'xcas', 'Burger King': 'xbur'}
KIND = {'Oficial México': 0, 'Oficial otro país': 1, 'Estimado': 2}
DRINK = re.compile(r'bebida|cervez|licor|coctel|café|\bté|slush', re.I)
num = lambda v: isinstance(v, (int, float))
slug = lambda s: re.sub(r'[^a-z0-9]+', '_', unicodedata.normalize('NFD', s.lower()).encode('ascii', 'ignore').decode()).strip('_')


def clean(n):
    n = re.sub(r'[®™]', '', n).replace('´', "'").replace('Coca Sin Azucar', 'Coca-Cola sin azúcar')
    return re.sub(r'\s+', ' ', n).strip()


def units(ch, cat, name, por, g):
    """Unidades con sus gramos. g None = el restaurante no publica peso: la porción vale 100 "partes"."""
    base, por = g or 100, re.sub(r'\s*aprox\.?$', '', str(por).strip())
    m = re.match(r'McNuggets\s*(\d+)', name)
    if ch == "McDonald's" and m:
        por = m[1] + ' piezas'
    m = re.match(r'(\d+)\s+(piezas?|tiras|porciones)$', por)
    if m and m[1] != '1':
        n, one = int(m[1]), {'piezas': 'pieza', 'tiras': 'tira', 'porciones': 'porción'}[m[2]]
        mixed = re.search(r'papas|combo|ensalada|orden de', name + ' ' + cat, re.I)   # trae guarnición: no se puede dividir por pieza
        return [[f'orden de {n}', base]] + ([] if mixed else [[one, round(base / n, 3)]])
    m = re.match(r'(\d+)\s*(ml|g)$', por)
    if m:
        return [[('bebida' if m[2] == 'ml' and DRINK.search(cat) else 'porción') + f' de {m[1]} {m[2]}', base]]
    if name.startswith('2 Hamburguesas'):
        return [['paquete', base]]
    u = re.sub(r'^1\s+', '', por).replace('piezas', 'pieza').replace(' (1/8)', '').lower()
    return [[u, base]]


ws = openpyxl.load_workbook(ROOT / 'docs/Restaurantes-Cuadro-nutrimental.xlsx', data_only=True)['Todos']
H = [c.value for c in ws[1]]
rows = [dict(zip(H, r)) for r in ws.iter_rows(min_row=2, values_only=True)]
M = ['Calorías (kcal)', 'Proteína (g)', 'Carbohidratos (g)', 'Grasa (g)']
rows = [r for r in rows if r['Restaurante'] not in SKIP and all(num(r[k]) for k in M) and not r['A revisar']]
rep = Counter((r['Restaurante'], clean(r['Producto'])) for r in rows)
notes, ids, out = [], set(), {}
for r in rows:
    ch, name, cat, tag = r['Restaurante'], clean(r['Producto']), r['Categoría'], ''
    if ch == "Domino's" and cat.startswith('Pizza '):
        tag = cat[6:]
        cat = tag[0].upper() + tag[1:]
        name = 'Pizza ' + name[0].lower() + name[1:] if not name.lower().startswith('pizza') else name
    elif ', ' in cat:
        cat, tag = cat.split(', ', 1)
    elif rep[(ch, name)] > 1:
        tag = cat
    g, por = r['Peso (g o ml)'], str(r['Porción'])
    g = g if num(g) and g > 0 and not (g < 50 and por == '1 vaso') else None   # 20 g en un vaso de café es solo el polvo
    ml = bool(g and (por.strip().endswith('ml') or (DRINK.search(cat) and not por.strip().endswith(' g'))) and not re.search(r'pan y café', cat, re.I))
    note = (r['Nota'] or '').strip()
    if ch == "McDonald's" and name.startswith('Fanta'):
        note = "McDonald's publica 0 kcal para Fanta. Si la tuya no es sin azúcar, usa la Coca-Cola del mismo tamaño como referencia."
    if note and note not in notes:
        notes.append(note)
    i = f'{PRE[ch]}_{slug(name + " " + tag)}'[:46]
    while i in ids:
        i += '_2'
    ids.add(i)
    fb = r['Fibra (g)']
    na = r['Sodio (mg)']
    out.setdefault(ch, []).append([i, name, tag, cat, units(ch, r['Categoría'], name, por, g), 0 if g is None else 2 if ml else 1,
                                   *[r[k] for k in M], KIND[r['Tipo de dato']], na if num(na) else None, fb if num(fb) else None, notes.index(note) if note else -1])
js = ["'use strict';", '/* Generado por tools/restaurantes_xlsx.py desde docs/Restaurantes-Cuadro-nutrimental.xlsx (consultado el 30 dic 2026). No editar a mano.',
      ' * [id, nombre, detalle, sección, [[unidad, gramos]…], peso: 0 no publicado · 1 g · 2 ml, kcal, P, C, G por porción, tipo: 0 oficial México · 1 oficial otro país · 2 aproximado, sodio, fibra, nota] */',
      'const RSX_NOTES = ' + json.dumps(notes, ensure_ascii=False) + ';', 'const RSX = {']
for ch, L in out.items():
    js += [' ' + json.dumps(ch, ensure_ascii=False) + ': ['] + ['  ' + json.dumps(x, ensure_ascii=False, separators=(',', ':')) + ',' for x in L] + [' ],']
js.append('};')
(ROOT / 'assets/www/restmx.js').write_text('\n'.join(js) + '\n', 'utf-8')
print(sum(map(len, out.values())), {k: len(v) for k, v in out.items()}, 'notas', len(notes), 'KB', (ROOT / 'assets/www/restmx.js').stat().st_size // 1024)
