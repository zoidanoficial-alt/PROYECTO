# LUMEN STUDIO para Android

El mismo editor de LUMEN STUDIO (luces de estudio + revelado con máscaras), en el teléfono, sin Photoshop
y sin conexión.

**Descarga:** [LUMEN.apk](https://github.com/zoidanoficial-alt/PROYECTO/releases/download/lumen-android/LUMEN.apk)
— ábrela en el móvil y permite «Instalar apps desconocidas» si Android lo pide. Android 8 o posterior.

## Cómo se usa

1. **Elegir foto** (de la galería o de los archivos).
2. **Luces libres:** toca la foto para poner una luz; arrástrala, cambia forma, color y potencia en el panel.
3. **Máscaras:** Cielo, Foto completa, Pincel (pinta con el dedo), Degradado lineal y radial, Rango de
   luminancia y Rango de color, cada una con sus ajustes (exposición, contraste, temperatura, curvas…).
4. **Recortar** (y girar) desde el botón de arriba. **Antes:** mantenlo pulsado para ver la original.
5. **Guardar foto:** se guarda a resolución completa en **Imágenes/LUMEN**. La original no se toca.

Gestos: un dedo edita (igual que el ratón en el plugin). Dos dedos: pellizcar = zoom, arrastrar = mover la
foto (si el primer dedo ya había empezado un trazo o una luz, se deshace). El botón «atrás» cierra el recorte
o el teclado; si hay cambios sin guardar, pregunta antes de salir.

## Diferencias con el plugin de Photoshop

- **No incluye todavía la detección automática de personas**: máscaras de Sujeto, Fondo, Rostro, Piel,
  Ropa, Profundidad, el «Esquema de estudio» y las recetas que dependen de ellas. En el plugin las calcula
  Photoshop; en el teléfono no se ofrecen para no mostrar controles que no funcionen.
- **Nitidez** (máscara de enfoque) es de Photoshop y no aparece.
- Fotos de más de 24 megapíxeles se reducen a 24 MP al abrirlas (memoria del teléfono).

## Cómo está hecho

- `tools/build_web.js` arma `build/www` con el editor del plugin (`lumen-studio/com.fotoneando.lumen/client`)
  más lo propio de Android (`web/`): lo que se arregla en el plugin llega también a la app.
- `web/android-host.js` reemplaza a Photoshop: abre la foto, hace recortes y giros, y compone el resultado
  final (máscaras + luces) para guardarlo. `web/android-touch.js` añade los gestos; `web/android.css` el
  diseño para pantalla táctil (vertical y horizontal).
- `android/` es la app (WebView sin conexión, `WebViewAssetLoader`) con el selector de fotos y el guardado en
  la galería (MediaStore).
- `tests/app.e2e.js` prueba la app entera en un teléfono simulado (Pixel 7): abrir, máscaras, pincel con el
  dedo, pellizcar, luces, recortar/girar, «atrás» y guardar a resolución completa.

```bash
node lumen-android/tools/build_web.js
```

```bash
node lumen-android/tests/app.e2e.js
```

```bash
gradle -p lumen-android/android assembleRelease
```

GitHub Actions (`.github/workflows/lumen-android.yml`) hace las tres cosas y publica `LUMEN.apk`.
La clave de firma (`android/keystore/lumen.jks`) es sólo para instalar por fuera de Google Play.
