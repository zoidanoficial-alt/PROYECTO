package com.orbita.espacial.audio

/**
 * Puente al motor de audio en C++ (Oboe + HRTF binaural).
 * Todas las llamadas se hacen desde el hilo principal; el motor nunca bloquea
 * su hilo de audio por ellas.
 */
object NativeEngine {
    init {
        System.loadLibrary("orbita")
    }

    /** Carga pistas PCM int16 estéreo y la HRTF. Devuelve "" o un error. */
    external fun nativeLoad(pcmPaths: Array<String>, sampleRate: Int, hrtfPath: String): String
    external fun nativeLoadHrtf(path: String): String

    /** Posición relativa a la cabeza: X derecha, Y arriba, Z adelante (metros). */
    external fun nativeSetSource(
        index: Int, active: Boolean, track: Int, cL: Float, cR: Float,
        x: Float, y: Float, z: Float, gain: Float, reverbSend: Float,
    )

    external fun nativePlay()
    external fun nativePause()
    external fun nativeSeek(frame: Long)
    external fun nativeIsPlaying(): Boolean
    external fun nativePosition(): Long
    external fun nativeLength(): Long
    external fun nativeSetSpatial(on: Boolean)
    external fun nativeSetLevelMatch(on: Boolean)
    external fun nativeSetRoom(amount: Float, rt60: Float, damping: Float, size: Float)
    external fun nativeStatus(): String
    external fun nativeRelease()
}
