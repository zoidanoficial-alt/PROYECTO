# Órbita 3D: motor de audio espacial binaural

Prototipo (Fase 1) de un motor de audio 3D para audífonos: importas una canción
o sus stems, colocas cada fuente alrededor de tu cabeza y la escuchas
renderizada con HRTF reales, con comparación A/B contra el original.

## Qué hace hoy (Fase 1)

- **Reproductor:** decodifica MP3/M4A/FLAC/WAV/OGG a PCM y lo reproduce con Oboe (AAudio) en baja latencia.
- **Motor binaural HRTF:** HRTF reales en formato **SOFA** (MIT KEMAR incluida; puedes cargar la tuya).
  - Convolución particionada uniforme en el dominio de la frecuencia (bloques de 256).
  - ITD separado de la HRIR (alineación de inicio) y aplicado con retardo fraccional (Lagrange 3er orden); ILD incluido en la HRTF.
  - Interpolación de HRIR entre mediciones vecinas y crossfade al mover una fuente (sin clics).
  - Distancia: ley inversa, filtro de absorción del aire y relación directo/reverb.
  - Reverb tardía FDN de 8 líneas (Hadamard) con pre-retardo; envío por objeto.
- **Fuentes virtuales:** modo canción = 3 bocinas virtuales (izquierda, derecha, centro por matriz pasiva) o modo stems = un objeto por archivo (reconoce voz, batería, bajo… por el nombre).
- **Editor espacial:** vista desde arriba con tu cabeza al centro; arrastra objetos (dirección y distancia), y ajusta elevación, volumen, reverb, silencio y solo.
- **A/B:** cambio instantáneo original ↔ 3D con volumen igualado automáticamente.
- **Head tracking (arquitectura):** orientación por cuaternión y compensación de rotación; hoy con un control manual de giro.

## Lo que NO hace (todavía) y por qué

- No procesa audio de otras apps (Spotify, YouTube): Android no permite efectos propios sobre otras apps sin root.
- No separa instrumentos de una mezcla estéreo. Para eso es la Fase 4 (IA, Demucs). Hoy puedes importar stems hechos en una PC.
- Coros vs. voz principal y sintetizadores necesitan modelos extra y salen menos limpios.
- El giroscopio del teléfono no mide tu cabeza: el head tracking real necesita audífonos con sensor (Android 13+) o la cámara.

## Arquitectura

```
app/src/main/cpp/
  dsp/        Fft, FdnReverb, retardo fraccional, filtros, limitador   (DSP Processing)
  hrtf/       HrtfDatabase: SOFA vía libmysofa + separación de ITD      (HRTF Renderer)
  engine/     SpatialRenderer (render binaural), TripleBuffer            (Audio Engine)
  android/    OboeEngine (salida de audio), jni_bridge
  third_party/libmysofa (BSD-3)
app/src/main/java/com/orbita/espacial/
  audio/        AudioDecoder, NativeEngine
  scene/        SceneManager, AudioObject, Quaternion                   (Spatial Scene Manager)
  headtracking/ HeadPoseProvider (+ manual)                             (Head Tracking)
  stems/        StemSeparator, StemKind                                 (Stem Separation)
  ui/           MainActivity, SceneView                                 (UI / Visualization)
native-tests/   pruebas del motor en escritorio
```

Tiempo real: el hilo de audio no usa locks ni asigna memoria. Los cambios de la
UI llegan por un triple buffer sin bloqueos; las HRIR se calculan en el hilo de
control y el audio solo las copia y hace crossfade.

## Pruebas

```
cmake -S native-tests -B build-tests && cmake --build build-tests && ./build-tests/engine_tests
```

Verifican la FFT, que la convolución particionada sea idéntica a la directa, el
ILD/ITD medidos en la salida, la estabilidad con fuentes en movimiento, la cola
de la reverb, el A/B igualado y el costo de CPU. GitHub Actions las corre antes
de compilar la APK.

## Créditos

- HRTF MIT KEMAR: Bill Gardner y Keith Martin, MIT Media Lab.
- libmysofa: Symonics GmbH, Christian Hoene (BSD-3).
- Oboe: Google (Apache 2.0).
