package com.orbita.espacial.headtracking

import com.orbita.espacial.scene.Quaternion

/**
 * Fuente de orientación de la cabeza. El escenario se rota con el inverso de esta
 * orientación, así los sonidos se quedan fijos en el "mundo" aunque gires la cabeza.
 *
 * Es modular: si no hay sensores, simplemente no hay rotación.
 * Fuentes previstas (Fase 5):
 *  - Audífonos con sensor de cabeza (Android 13+, Sensor.TYPE_HEAD_TRACKER).
 *  - Cámara frontal siguiendo la cara (solo mientras miras la pantalla).
 *  - Giroscopio/acelerómetro del teléfono sujeto a la cabeza (pruebas).
 */
interface HeadPoseProvider {
    val name: String
    fun start(listener: (Quaternion) -> Unit)
    fun stop()
}

/** Orientación manual con un control deslizante: sirve para probar la compensación de rotación. */
class ManualHeadPose : HeadPoseProvider {
    override val name = "Manual"
    private var listener: ((Quaternion) -> Unit)? = null
    var yawDeg = 0f
        set(v) {
            field = v
            listener?.invoke(Quaternion.fromYawPitchRoll(v))
        }

    override fun start(listener: (Quaternion) -> Unit) {
        this.listener = listener
        listener(Quaternion.fromYawPitchRoll(yawDeg))
    }

    override fun stop() {
        listener = null
    }
}
