# Canta Conmigo 🎤

App Android para aprender a cantar. Funciona sin conexión y no recoge datos: el audio del micrófono
se analiza en el teléfono y no se guarda ni se envía.

**APK lista para instalar:** [`dist/CantaConmigo.apk`](dist/CantaConmigo.apk) (Android 7.0 o superior, unos 70 KB). Para probar la importación: [`dist/prueba.kar`](dist/prueba.kar)..

## Funciones

| Sección | Qué hace |
|---|---|
| 🎤 **Canciones** | Importa archivos MIDI o karaoke (.kar) y cántalos estilo Guitar Hero: la app detecta la pista de la voz, muestra la letra, toca el acompañamiento (con o sin melodía guía), sugiere el tono para tu tesitura y guarda tu récord. |
| 🎚️ **Afinador** | Muestra en tiempo real la nota que cantas (Do, Re, Mi…), los cents de desviación y una gráfica de tu tono. |
| 🎮 **Reto en vivo** | Como Guitar Hero, pero el instrumento eres tú. Las notas avanzan hacia la línea de «ahora» y la pantalla muestra la nota objetivo, tu nota, los Hz, el nombre (La4 / A4), los cents, una barra de precisión y la puntuación. Mantener la nota estable suma puntos y combos; un vibrato correcto (4–8 Hz) da +50; si te quedas sin aire o pierdes estabilidad, la app lo avisa. |
| 🎼 **Monitor de afinación** | Dibuja tu curva de voz sobre la melodía objetivo (9 ejercicios: notas largas, escalas, arpegios, intervalos y melodías de dominio público) y puntúa cada nota. |
| 👂 **Imita la nota** | Entrenamiento de oído: suena una nota, la cantas y la mantienes afinada 1 segundo. Partidas de 10 rondas. |
| 🎶 **Armonizador** | Mientras cantas, suena una segunda voz afinada en la tonalidad elegida: 3ª o 5ª arriba, 3ª o 6ª abajo, acorde, coro u octava. Usa auriculares. |
| 📏 **Detector de rango** | Mide tus notas extremas, tu tesitura cómoda (las notas que sostienes estables) y la estabilidad de tu voz. |
| ⭐ **Perfil vocal** | Clasificación aproximada y comparación con cantantes conocidos (Luis Miguel, Justin Bieber, George Michael, Adele, Shakira…): técnicas características y canciones para practicar. Datos orientativos. |
| 🎭 **Tipo de voz / rango a mano** | Bajo, barítono, tenor, contralto, mezzosoprano o soprano, o ajusta tú mismo tus notas grave, aguda y tu zona cómoda. |
| 📚 **Lecciones** | Postura, respiración, apoyo, resonancia, vocales, afinación, calentamiento, salud vocal y plan de práctica. |
| 🔥 **Racha** | Cuenta los días seguidos que practicas. |

Se puede cantar en cualquier octava: los hombres no quedan penalizados por cantar una octava por debajo.

## Instalación

1. Copia `CantaConmigo.apk` al teléfono (o descárgalo desde GitHub).
2. Ábrelo y permite «Instalar apps desconocidas» si Android lo pide.
3. La primera vez que uses el micrófono, acepta el permiso.

## Compilar

No necesita Android Studio ni el Android SDK, solo JDK 17+, Python 3, `curl` y `zip`:

```bash
./build.sh            # genera dist/CantaConmigo.apk
```

El script descarga de Maven Central `dx` (compilador a DEX), `apksig` (firma) y las clases de Android,
genera el `AndroidManifest.xml` binario con `tools/axml.py` y firma con el esquema v2.

**Firma:** si no indicas `KEYSTORE` y `KEYSTORE_PASS`, el script crea una clave nueva en `.tools/`
(no se sube a git). Para instalar actualizaciones encima de una versión anterior, la APK debe estar
firmada con la misma clave: guarda `.tools/release.p12` y `.tools/release.pass`.

## Código

- `PitchDetector.java`: detección de tono con el algoritmo YIN.
- `VoiceStats.java`: estabilidad y detección de vibrato.
- `LiveView.java`: el Reto en vivo.
- `HarmonyEngine.java`: sintetizador en tiempo real del armonizador.
- `Singers.java`: perfiles orientativos de cantantes.
- `MidiFile.java`: lector/escritor MIDI y KAR (detección de la voz, letra, transporte).
- `MicEngine.java`: captura del micrófono a 44,1 kHz en un hilo aparte.
- `Synth.java`: sintetizador de notas guía y metrónomo.
- `ExerciseView`, `TunerView`, `MatchView`, `RangeView`: pantallas dibujadas con Canvas.
- `MainActivity.java`: navegación y lógica de cada sección.
