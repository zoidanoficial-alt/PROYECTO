"""FIERRO · generador del logotipo (símbolo + palabra) en SVG.

Símbolo: hexágono (la mancuerna hexagonal del gym) con una F en cursiva hecha de barras de acero
y una chispa. Palabra: letras geométricas propias en bloques con chaflanes (no usa ninguna fuente).
Uso: python3 fierro_gen.py <carpeta_salida>
"""
import math, sys, os

LIME, INK = '#C6F432', '#0A0A0A'
SK = math.tan(math.radians(12))           # cursiva de 12°


def skew(pts, h=100):
    return [(x + (h - y) * SK, y) for x, y in pts]


def poly(pts, **a):
    d = 'M' + ' L'.join(f'{x:.2f} {y:.2f}' for x, y in pts) + ' Z'
    return d


# ---------- Letras (alto 100, grosor 24) ----------
def letter_F(x0):
    return [[(0, 0), (72, 0), (66, 22), (24, 22), (24, 40), (58, 40), (54, 60), (24, 60), (24, 100), (0, 100)]], 72


def letter_I(x0):
    return [[(0, 0), (24, 0), (24, 100), (0, 100)]], 24


def letter_E(x0):
    return [[(0, 0), (72, 0), (68, 22), (24, 22), (24, 39), (60, 39), (58, 60), (24, 60), (24, 78), (72, 78), (72, 100), (0, 100)]], 72


def letter_R(x0):
    outer = [(0, 0), (62, 0), (80, 18), (80, 44), (66, 58), (82, 100), (56, 100), (42, 62), (24, 62), (24, 100), (0, 100)]
    hole = [(24, 22), (52, 22), (56, 26), (56, 36), (52, 40), (24, 40)]
    return [outer, hole], 82


def letter_O(x0):
    outer = [(16, 0), (66, 0), (82, 16), (82, 84), (66, 100), (16, 100), (0, 84), (0, 16)]
    hole = [(24, 22), (58, 22), (58, 78), (24, 78)]
    return [outer, hole], 82


def word(text='FIERRO', gap=13):
    fns = {'F': letter_F, 'I': letter_I, 'E': letter_E, 'R': letter_R, 'O': letter_O}
    x, paths = 0, []
    for ch in text:
        shapes, w = fns[ch](x)
        for s in shapes:
            paths.append(poly(skew([(px + x, py) for px, py in s])))
        x += w + gap
    return ' '.join(paths), x - gap + 100 * SK


def mark(size=512, bg=True, glow=True):
    """Símbolo: hexágono + F de acero + chispa. viewBox 0..100."""
    cx, cy, R = 50, 50, 40
    hexo = [(cx + R * math.cos(math.radians(a)), cy + R * math.sin(math.radians(a))) for a in range(-90, 270, 60)]
    ri = R - 7.5
    hexi = [(cx + ri * math.cos(math.radians(a)), cy + ri * math.sin(math.radians(a))) for a in range(-90, 270, 60)]
    ring = poly(hexo) + ' ' + poly(hexi)
    # F (alto 40) centrada y en cursiva
    s, ox, oy = 0.40, 36.5, 30
    f = [(0, 0), (72, 0), (66, 22), (24, 22), (24, 40), (58, 40), (54, 60), (24, 60), (24, 100), (0, 100)]
    fpath = poly([(ox + x * s, oy + y * s) for x, y in skew(f)])
    spark = poly([(73, 22), (76, 29), (83, 31), (76, 33), (73, 40), (70, 33), (63, 31), (70, 29)])
    defs = f'''<defs>
  <linearGradient id="st" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#E9FF9C"/><stop offset=".45" stop-color="{LIME}"/><stop offset="1" stop-color="#7FA312"/></linearGradient>
  <linearGradient id="fe" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFFFFF"/><stop offset="1" stop-color="#C9CED6"/></linearGradient>
  <filter id="gl" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="2.4" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
</defs>'''
    body = f'''<g{' filter="url(#gl)"' if glow else ''}><path d="{ring}" fill="url(#st)" fill-rule="evenodd"/></g>
<path d="{fpath}" fill="url(#fe)"/>
<path d="{spark}" fill="{LIME}"/>'''
    back = f'<rect width="100" height="100" fill="{INK}"/>' if bg else ''
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="{size}" height="{size}">{defs}{back}{body}</svg>'


def wordmark(color='#FFFFFF', h=100):
    d, w = word()
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="-2 -2 {w + 4:.1f} 104"><path d="{d}" fill="{color}" fill-rule="evenodd"/></svg>', w


def lockup():
    d, w = word()
    s = 0.42
    mk = mark(bg=False).split('>', 1)[1].rsplit('</svg>', 1)[0]
    W = 120 + w * s + 10
    return f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W:.1f} 100"><rect width="{W:.1f}" height="100" fill="{INK}"/>
<g transform="translate(4 4) scale(.92)">{mk}</g>
<g transform="translate(108 29) scale({s})"><path d="{d}" fill="#FFFFFF" fill-rule="evenodd"/></g></svg>'''


if __name__ == '__main__':
    out = sys.argv[1] if len(sys.argv) > 1 else '.'
    os.makedirs(out, exist_ok=True)
    open(os.path.join(out, 'fierro-mark.svg'), 'w').write(mark(bg=True))
    open(os.path.join(out, 'fierro-mark-transparente.svg'), 'w').write(mark(bg=False))
    open(os.path.join(out, 'fierro-palabra.svg'), 'w').write(wordmark()[0])
    open(os.path.join(out, 'fierro-palabra-limon.svg'), 'w').write(wordmark(LIME)[0])
    open(os.path.join(out, 'fierro-logo.svg'), 'w').write(lockup())
    print('ok', out)
