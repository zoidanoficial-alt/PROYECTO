# Canta Conmigo 🎤

App Android para aprender a cantar. Funciona sin conexión y no recoge datos: el audio del micrófono
se analiza en el teléfono y no se guarda ni se envía.

**APK lista para instalar:** [`dist/CantaConmigo.apk`](dist/CantaConmigo.apk) (Android 7.0 o superior, unos 32 KB).

## Funciones

| Sección | Qué hace |
|---|---|
| 🎚️ **Afinador** | Muestra en tiempo real la nota que cantas (Do, Re, Mi…), los cents de desviación y una gráfica de tu tono. |
| 🎼 **Ejercicios de voz** | 9 ejercicios progresivos: notas largas, escalas, arpegios, intervalos y melodías de dominio público. Primero escuchas, luego cantas con cuenta atrás y la app puntúa cada nota (0–100 %, estrellas y récord). |
| 👂 **Imita la nota** | Entrenamiento de oído: suena una nota, la cantas y la mantienes afinada 1 segundo. Partidas de 10 rondas. |
| 📏 **Prueba de rango** | Haces una «sirena» de grave a agudo; la app detecta tu nota más grave y más aguda, sugiere tu tipo de voz y ajusta la altura de los ejercicios. |
| 🎭 **Tipo de voz** | Bajo, barítono, tenor, contralto, mezzosoprano o soprano. |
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
- `MicEngine.java`: captura del micrófono a 44,1 kHz en un hilo aparte.
- `Synth.java`: sintetizador de notas guía y metrónomo.
- `ExerciseView`, `TunerView`, `MatchView`, `RangeView`: pantallas dibujadas con Canvas.
- `MainActivity.java`: navegación y lógica de cada sección.
