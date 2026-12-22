# Transcriptor

Pega el link de un video de YouTube, TikTok o Reel (o sube un clip grabado) y obtén el texto.
Todo se transcribe en tu computadora con Whisper: sin claves de API, sin tokens, sin cuotas.

## Abrirlo

Necesitas [Python 3.10 o más nuevo](https://www.python.org/downloads/).

- **Windows:** doble clic en `Abrir en Windows`
- **Mac:** doble clic en `Abrir en Mac`
- **Linux:** `./iniciar.sh`

La primera vez instala lo necesario. Después se abre solo en <http://localhost:8765>.
La primera transcripción con cada nivel de precisión descarga su modelo (el equilibrado pesa
unos 500 MB); luego ya no hace falta.

## En Android

La carpeta [`android/`](android/README.md) genera una APK que hace todo en el teléfono. En TikTok,
Instagram o YouTube toca Compartir y elige Transcriptor.

## Qué hace

- Si el video de YouTube tiene subtítulos en su idioma original, los usa y tarda segundos.
  Si no, o con "Rehacer con Whisper", descarga el audio y lo transcribe.
- Si el video está en otro idioma, lo traduce al español en tu computadora. La primera vez baja
  el traductor (unos 640 MB). Puedes ver y guardar la versión en español o la original.
- Guarda en PDF, TXT y SRT.
- Puedes mandar varios videos: se procesan en fila.
- El historial se guarda en la carpeta `datos/`, solo en tu computadora.

## Si algo falla

- **Pide iniciar sesión** (pasa con Instagram y videos privados): entra a tu cuenta en el
  navegador y elígelo en Opciones, "Usar mi sesión de". Firefox es el que mejor funciona;
  en Windows, Chrome y Edge suelen bloquear la lectura de la sesión.
- **Dejaron de funcionar todos los links:** cierra y vuelve a abrir. Al iniciar se actualiza
  `yt-dlp`, el descargador, que se adapta cuando los sitios cambian.

## Extras

- `./iniciar.sh --red` (o `"Abrir en Windows.bat" --red`) permite entrar desde otro aparato en tu WiFi con
  `http://IP-de-tu-computadora:8765`. No tiene contraseña: úsalo solo en tu red.
- `TRANSCRIPTOR_DISPOSITIVO=cuda` usa una tarjeta NVIDIA, si tienes CUDA instalado.
- El traductor es NLLB-200, de Meta, con licencia solo para uso no comercial.
- Pruebas: `pip install pytest && python -m pytest tests`
