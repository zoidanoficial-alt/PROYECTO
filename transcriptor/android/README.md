# Transcriptor para Android

La misma pantalla que la versión de computadora (`../web/index.html`), pero todo corre en el
teléfono: `yt-dlp` baja el audio y whisper.cpp lo transcribe. ML Kit lo traduce al
español, también sin conexión tras bajar cada idioma. No necesita la computadora encendida.
Requiere Android 8 o más nuevo y procesador de 64 bits.

## Compilar

Necesitas JDK 17+, y del SDK de Android: `platforms;android-35`, `build-tools;35.0.0`,
`ndk;27.2.12479018` y `cmake;3.22.1`.

    ./gradlew assembleRelease testReleaseUnitTest

La APK queda en `app/build/outputs/apk/release/`. Con `-Pabi=x86_64` sale para el emulador.

## Firma

Android solo deja actualizar una app si la versión nueva lleva la misma firma. La llave no está en
el repositorio porque es público. Para usarla, crea aquí `firma.properties`:

    archivo=/ruta/a/transcriptor.jks
    alias=transcriptor
    clave=...

Sin ese archivo se firma con la llave de pruebas de tu computadora. Al publicar una versión nueva,
sube `versionCode` en `app/build.gradle.kts`.
