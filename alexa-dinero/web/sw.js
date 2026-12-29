// Guarda la página para abrirla sin señal. Los datos (/api) nunca pasan por aquí.
const CAJA = 'dinero-v2';
const ARCHIVOS = ['/', '/app.js', '/graficas.js', '/estilo.css', '/qrcode.mjs', '/icono.svg', '/manifest.webmanifest'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CAJA).then((c) => c.addAll(ARCHIVOS)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CAJA).map((k) => caches.delete(k)))).then(() => self.clients.claim()),
  );
});
self.addEventListener('fetch', (e) => {
  const { pathname, origin } = new URL(e.request.url);
  if (e.request.method !== 'GET' || origin !== location.origin || !ARCHIVOS.includes(pathname)) return;
  // Primero la red, para tener siempre la última versión; si no hay, lo guardado.
  e.respondWith(
    fetch(e.request)
      .then((r) => {
        if (r.ok) {
          const copia = r.clone();
          e.waitUntil(caches.open(CAJA).then((c) => c.put(pathname, copia)));
        }
        return r;
      })
      .catch(() => caches.match(pathname)),
  );
});
