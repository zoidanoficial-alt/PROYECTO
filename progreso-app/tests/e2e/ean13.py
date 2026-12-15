"""Dibuja un EAN-13 en PNG (para la cámara falsa de la prueba v61). Uso: python3 ean13.py 7501000111206 out.png"""
import sys
from PIL import Image, ImageDraw

L = ['0001101', '0011001', '0010011', '0111101', '0100011', '0110001', '0101111', '0111011', '0110111', '0001011']
G = ['0100111', '0110011', '0011011', '0100001', '0011101', '0111001', '0000101', '0010001', '0001001', '0010111']
R = ['1110010', '1100110', '1101100', '1000010', '1011100', '1001110', '1010000', '1000100', '1001000', '1110100']
P = ['LLLLLL', 'LLGLGG', 'LLGGLG', 'LLGGGL', 'LGLLGG', 'LGGLLG', 'LGGGLL', 'LGLGLG', 'LGLGGL', 'LGGLGL']

code, out = sys.argv[1], sys.argv[2]
d = [int(c) for c in code]
bits = '101'
for i, x in enumerate(d[1:7]):
    bits += (L if P[d[0]][i] == 'L' else G)[x]
bits += '01010'
for x in d[7:]:
    bits += R[x]
bits += '101'
mod, quiet, h = 6, 14, 260
W, H = 1280, 720
img = Image.new('RGB', (W, H), (235, 232, 225))
bw = (len(bits) + 2 * quiet) * mod
x0, y0 = (W - bw) // 2, (H - h) // 2
ImageDraw.Draw(img).rectangle([x0, y0 - 20, x0 + bw, y0 + h + 20], fill=(255, 255, 255))
dr = ImageDraw.Draw(img)
for i, b in enumerate(bits):
    if b == '1':
        x = x0 + (quiet + i) * mod
        dr.rectangle([x, y0, x + mod - 1, y0 + h], fill=(10, 10, 10))
img.save(out)
