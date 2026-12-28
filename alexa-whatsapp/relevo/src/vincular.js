// La clave viaja después de "#", así que el navegador nunca la manda al servidor.
export const PAGINA_VINCULAR = {
  headers: {
    'content-type': 'text/html; charset=utf-8',
    'cache-control': 'no-store',
    'referrer-policy': 'no-referrer',
    'content-security-policy': "default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'",
  },
  html: `<!doctype html>
<html lang="es"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Vincular Mi mensajero</title>
<style>
:root{color-scheme:light dark}
body{font:18px/1.5 system-ui,sans-serif;max-width:32rem;margin:0 auto;padding:2rem 1.25rem}
a{display:block;padding:1rem;border-radius:.5rem;background:#0b6b4f;color:#fff;text-align:center;text-decoration:none;font-weight:600}
</style></head><body>
<h1>Vincular teléfono</h1>
<p id="info">Abre este enlace en el Android donde instalaste el APK.</p>
<a id="abrir" hidden>Abrir en Mi mensajero</a>
<p>Si el botón no hace nada, copia la dirección completa de esta página y pégala en la app.</p>
<script>
const clave = location.hash.slice(1);
const a = document.getElementById('abrir');
if (/^[A-Za-z0-9_-]{32,}$/.test(clave)) {
  a.href = 'mimensajero://vincular?enlace=' + encodeURIComponent(location.origin + '/vincular#' + clave);
  a.hidden = false;
} else {
  document.getElementById('info').textContent = 'A este enlace le falta la clave. Escanea otra vez el QR.';
}
</script></body></html>`,
};
