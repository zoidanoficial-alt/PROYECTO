package com.orbita.espacial.scene

import kotlin.math.cos
import kotlin.math.sin
import kotlin.math.sqrt

/**
 * Orientación de la cabeza. Ejes de la app: X derecha, Y arriba, Z adelante.
 * Rota vectores de "cabeza" a "mundo"; con [conjugate] se pasa del mundo a la cabeza,
 * que es lo que hace la compensación del head tracking.
 */
data class Quaternion(val w: Float, val x: Float, val y: Float, val z: Float) {

    operator fun times(o: Quaternion) = Quaternion(
        w * o.w - x * o.x - y * o.y - z * o.z,
        w * o.x + x * o.w + y * o.z - z * o.y,
        w * o.y - x * o.z + y * o.w + z * o.x,
        w * o.z + x * o.y - y * o.x + z * o.w,
    )

    fun conjugate() = Quaternion(w, -x, -y, -z)

    fun normalized(): Quaternion {
        val n = sqrt(w * w + x * x + y * y + z * z)
        return if (n < 1e-9f) IDENTITY else Quaternion(w / n, x / n, y / n, z / n)
    }

    /** Rota el vector v (3 componentes). */
    fun rotate(v: FloatArray): FloatArray {
        // v' = q · v · q*
        val ix = w * v[0] + y * v[2] - z * v[1]
        val iy = w * v[1] + z * v[0] - x * v[2]
        val iz = w * v[2] + x * v[1] - y * v[0]
        val iw = -x * v[0] - y * v[1] - z * v[2]
        return floatArrayOf(
            ix * w + iw * -x + iy * -z - iz * -y,
            iy * w + iw * -y + iz * -x - ix * -z,
            iz * w + iw * -z + ix * -y - iy * -x,
        )
    }

    companion object {
        val IDENTITY = Quaternion(1f, 0f, 0f, 0f)

        fun axisAngle(ax: Float, ay: Float, az: Float, radians: Float): Quaternion {
            val s = sin(radians / 2)
            return Quaternion(cos(radians / 2), ax * s, ay * s, az * s).normalized()
        }

        /** yaw: girar a la derecha (+); pitch: mirar arriba (+); roll: inclinar a la derecha (+). En grados. */
        fun fromYawPitchRoll(yawDeg: Float, pitchDeg: Float = 0f, rollDeg: Float = 0f): Quaternion {
            val d = Math.PI.toFloat() / 180f
            val yaw = axisAngle(0f, 1f, 0f, yawDeg * d)
            val pitch = axisAngle(1f, 0f, 0f, -pitchDeg * d)
            val roll = axisAngle(0f, 0f, 1f, -rollDeg * d)
            return (yaw * pitch * roll).normalized()
        }
    }
}
