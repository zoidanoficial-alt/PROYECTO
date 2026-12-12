package com.orbita.espacial.scene

import com.orbita.espacial.stems.StemKind
import kotlin.math.cos
import kotlin.math.sin

/** Un objeto de audio colocado en el espacio alrededor de la cabeza. */
class AudioObject(
    val index: Int,
    var name: String,
    val color: Int,
    val track: Int,
    var cL: Float,
    var cR: Float,
    /** Azimut en grados: 0 = frente, + = derecha, ±180 = atrás. */
    var azimuth: Float,
    /** Elevación en grados: + = arriba. */
    var elevation: Float,
    /** Distancia a la cabeza en metros. */
    var distance: Float,
    val kind: StemKind? = null,
    val role: Role = Role.STEM,
) {
    enum class Role { LEFT, RIGHT, CENTER, STEM }

    var gainDb = 0f
    var muted = false
    var solo = false
    var reverbSend = 1f

    /** Posición en el mundo: X derecha, Y arriba, Z adelante (metros). */
    fun worldPosition(): FloatArray {
        val az = Math.toRadians(azimuth.toDouble()).toFloat()
        val el = Math.toRadians(elevation.toDouble()).toFloat()
        return floatArrayOf(
            sin(az) * cos(el) * distance,
            sin(el) * distance,
            cos(az) * cos(el) * distance,
        )
    }
}
