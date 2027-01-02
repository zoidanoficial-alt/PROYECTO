#!/usr/bin/env python3
"""Arma la versión HTML de FIERRO: un solo archivo que se abre con doble clic, sin internet ni servidor.

Uso:  python3 tools/html.py      ->  dist/FIERRO-<versión>.html

Un HTML abierto como archivo no puede leer otros archivos, así que todo va adentro: CSS y JS en línea,
y lo demás (fotos, fuente, lectores, modelo de comida) en base64, que __A() convierte en una URL al usarse.
Lleva la carpeta personal/ igual que el APK: es para el dueño, no para publicarla.
Con --tuya agrega las fotos de máquinas y las ilustraciones (personal/ex, sin licencia para repartir) -> dist/FIERRO-<versión>-TUYA.html
"""
import base64, gzip, json, mimetypes, re, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
WWW = ROOT / 'assets/www'
VER = re.search(r"const APP_VERSION = '([^']+)'", (WWW / 'app.js').read_text('utf-8')).group(1)
MIME = {'.mjs': 'text/javascript', '.js': 'text/javascript', '.wasm': 'application/wasm', '.woff2': 'font/woff2', '.tflite': 'application/octet-stream', '.mp3': 'audio/mpeg'}
GZ = {'.mjs', '.js', '.wasm', '.tflite', '.json', '.mp3'}          # las fotos ya vienen comprimidas
TUYA = '--tuya' in sys.argv and (WWW / 'personal/ex/fotos.js').exists()
used = set()


def mime(p):
    return MIME.get(p.suffix) or mimetypes.guess_type(p.name)[0] or 'application/octet-stream'


def b64(p):
    return base64.b64encode(p.read_bytes()).decode()


def css(path):
    def url(m):
        u = m.group(1)
        if u.startswith(('data:', '#')):
            return m.group(0)
        f = (WWW / path).parent / u
        return f'url("data:{mime(f)};base64,{b64(f)}")'
    return re.sub(r'url\(["\']?([^"\')]+)["\']?\)', url, (WWW / path).read_text('utf-8'))


def js(path):
    s = (WWW / path).read_text('utf-8')
    # `…img/ex/${id}-0.jpg…` dentro de plantillas
    s = re.sub(r"img/ex/\$\{([^{}]+)\}-([01])\.webp", r"${__A('img/ex/' + (\1) + '-\2.webp')}", s)
    s = s.replace("img/${girly() ? 'logo-rosa' : 'logo'}.png", "${__A(girly() ? 'img/logo-rosa.png' : 'img/logo.png')}")
    s = s.replace("girly() ? 'img/logo-rosa.png' : 'img/logo.png'; })", "__A(girly() ? 'img/logo-rosa.png' : 'img/logo.png'); })")
    s = re.sub(r'src="(personal/[\w-]+\.png)"', r"""src="' + __A('\1') + '" """.rstrip(), s)
    s = re.sub(r"(s\.src = |loadScript\()'(vendor/[^']+)'", r"\1await __Z('\2')", s) if path == 'export.js' else s
    if path == 'barcode.js':
        s = s.replace("s.src = 'vendor/zxing-0.21.3.min.js';", "__Z('vendor/zxing-0.21.3.min.js').then(u => { s.src = u; }, ko);")
    if path == 'foto.js':
        s = s.replace("import('./vendor/mp/vision_bundle.mjs')", "import(await __Z('vendor/mp/vision_bundle.mjs'))")
        s = re.sub(r"(wasmLoaderPath|wasmBinaryPath|modelAssetPath): '([^']+)'", r"\1: await __Z('\2')", s)
    if path == 'personal/ex/fotos.js':
        return s   # arma sus rutas al vuelo, con __A
    if path == 'aparatos.js':
        return s   # aquí no se activa: su modelo no va en el HTML (pesaría el triple)
    left = re.findall(r"""["'`(](?:\./)?(?:img|vendor|personal)/[\w./${}-]+""", re.sub(r"__[AZ]\((?:girly\(\))?[^)]*\)+", '', s))
    if left:
        sys.exit(f'{path}: rutas sin empaquetar {left}')
    if re.search(r'</script|<!--', s, re.I):
        sys.exit(f'{path}: contiene </script o <!--')
    return s


SHIM = r"""
'use strict';
/* Versión HTML: archivos empaquetados. __A = imagen (inmediata) · __Z = comprimido (promesa). */
const __F = {}, __U = {};
function __raw(k) { const e = document.getElementById('f:' + k); if (!e) return null; const s = atob(e.textContent), a = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) a[i] = s.charCodeAt(i); return [a, e.dataset.m]; }
function __A(k) { if (!__U[k]) { const r = __raw(k); if (!r) return k; __U[k] = URL.createObjectURL(new Blob([r[0]], { type: r[1] })); } return __U[k]; }
function __blob(k) { const r = __raw(k); if (!r) return Promise.reject(new Error('falta ' + k)); return new Response(new Blob([r[0]]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer().then(b => new Blob([b], { type: r[1] })); }
function __Z(k) { return __F[k] || (__F[k] = __blob(k).then(b => URL.createObjectURL(b))); }
(function () {
  const net = window.fetch.bind(window);
  window.fetch = (u, o) => typeof u === 'string' && u.startsWith('data/') ? (document.getElementById('f:' + u) ? __blob(u).then(b => new Response(b)) : Promise.resolve(new Response('', { status: 404 }))) : net(u, o);
  let ok = false; try { localStorage.setItem('__t', '1'); localStorage.removeItem('__t'); ok = true; } catch (e) {}
  if (ok) return;
  // El navegador no deja guardar: que funcione, pero avisando
  const m = new Map(), L = { getItem: k => m.has(String(k)) ? m.get(String(k)) : null, setItem: (k, v) => { m.set(String(k), String(v)); }, removeItem: k => { m.delete(String(k)); }, clear: () => m.clear(), key: i => [...m.keys()][i] || null, get length() { return m.size; } };
  Object.defineProperty(window, 'localStorage', { value: L, configurable: true });
  window.addEventListener('load', () => document.body.insertAdjacentHTML('afterbegin', '<div id="web-nosave" style="background:#f5c542;color:#1a1400;padding:10px 16px;font-size:13px;font-weight:700">Este navegador no deja guardar datos en este archivo: lo que registres se borra al cerrar. Ábrelo con Chrome o Edge en una computadora, o usa la app.</div>'));
})();
"""

html = (WWW / 'index.html').read_text('utf-8')
if not TUYA:
    html = re.sub(r'<script src="personal/ex/fotos\.js"></script>\n', '', html)   # ilustraciones sin licencia: nunca aquí
html = re.sub(r'<link rel="stylesheet" href="([^"]+)">', lambda m: f'<style>\n{css(m.group(1))}\n</style>', html)
html = re.sub(r'<script src="([^"]+)"></script>', lambda m: f'<script>\n{js(m.group(1))}\n</script>', html)
html = html.replace('src="img/logo.png"', f'src="data:image/png;base64,{b64(WWW / "img/logo.png")}"', 1)

files = sorted(p for d in ('img', 'data', 'personal', 'vendor') for p in (WWW / d).rglob('*')
               if p.is_file() and p.suffix in {'.jpg', '.png', '.json', '.js', '.mjs', '.wasm', '.tflite', '.mp3', '.webp'}
               and p.name != 'personal.js' and p.name != 'fotos.js' and (TUYA or 'personal/ex' not in p.as_posix()) and 'vendor/mac' not in p.as_posix())
tags = []
for p in files:
    raw = p.read_bytes()
    if p.suffix in GZ:
        raw = gzip.compress(raw, 9, mtime=0)
    tags.append(f'<script type="text/plain" id="f:{p.relative_to(WWW).as_posix()}" data-m="{mime(p)}">{base64.b64encode(raw).decode()}</script>')
first = html.index('<script>\n', html.index('id="toast"'))
html = html[:first] + '\n'.join(tags) + f'\n<script>{SHIM}</script>\n' + html[first:]

out = ROOT / f'dist/FIERRO-{VER}{"-TUYA" if TUYA else ""}.html'
out.write_text(html, 'utf-8')
print(f'{out.relative_to(ROOT)} · {out.stat().st_size / 1e6:.1f} MB · {len(files)} archivos adentro')
