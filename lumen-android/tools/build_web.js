#!/usr/bin/env node
// Arma la interfaz web de LUMEN para Android en lumen-android/build/www a partir del editor del plugin
// (lumen-studio/.../client) + lo propio de Android (lumen-android/web). Así las dos versiones comparten
// el mismo motor: lo que se arregla en el plugin llega también a la app.
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..', '..');
const CLIENT = path.join(ROOT, 'lumen-studio', 'com.fotoneando.lumen', 'client');
const OVERLAY = path.join(ROOT, 'lumen-android', 'web');
const OUT = process.argv[2] ? path.resolve(process.argv[2]) : path.join(ROOT, 'lumen-android', 'build', 'www');

fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(path.join(OUT, 'css'), { recursive: true });
fs.mkdirSync(path.join(OUT, 'js'), { recursive: true });
for (const f of ['lumen.css', 'editor.css']) fs.copyFileSync(path.join(CLIENT, 'css', f), path.join(OUT, 'css', f));
for (const f of ['engine.js', 'scheme.js', 'masks.js', 'gpu.js', 'editor.js']) fs.copyFileSync(path.join(CLIENT, 'js', f), path.join(OUT, 'js', f));
for (const f of fs.readdirSync(OVERLAY)) fs.copyFileSync(path.join(OVERLAY, f), path.join(OUT, f));

// textos de ratón/teclado → táctil (sólo en la copia de Android)
const edPath = path.join(OUT, 'js', 'editor.js');
let ed = fs.readFileSync(edPath, 'utf8');
for (const [a, b] of [['Haz clic (o clic y arrastra) sobre la foto', 'Toca (o toca y arrastra) la foto'],
  ['haz clic en algo que deba ser gris o blanco (Esc = salir)', 'toca algo que deba ser gris o blanco'],
  ['Haz clic en la foto sobre el color', 'Toca en la foto el color'], ['Clic en la foto para cambiarlo', 'Toca la foto para cambiarlo']]) {
  if (!ed.includes(a)) throw new Error('editor.js cambió: no encuentro «' + a + '»');
  ed = ed.split(a).join(b);
}
fs.writeFileSync(edPath, ed);

let html = fs.readFileSync(path.join(CLIENT, 'editor.html'), 'utf8');
function put(re, add, where) {
  if (!re.test(html)) throw new Error('editor.html cambió: no encuentro ' + re);
  html = html.replace(re, m => where === 'before' ? add + m : m + add);
}
put(/<meta charset="utf-8">/, '\n  <meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover">', 'after');
html = html.replace(/<title>[^<]*<\/title>/, '<title>LUMEN STUDIO</title>');
put(/Superposición \(H\)/, '', 'after'); html = html.replace('Superposición (H)', 'Superposición').replace('Vista previa (P)', 'Vista previa');
put(/<link rel="stylesheet" href="css\/editor.css">/, '\n  <link rel="stylesheet" href="android.css">', 'after');
put(/<script src="js\/engine.js"><\/script>/, '<script src="android-host.js"></script>\n  ', 'before');
put(/<script src="js\/editor.js"><\/script>/, '\n  <script src="android-touch.js"></script>', 'after');
fs.writeFileSync(path.join(OUT, 'index.html'), html);
console.log('LUMEN Android web →', OUT, fs.readdirSync(OUT).join(' '));
