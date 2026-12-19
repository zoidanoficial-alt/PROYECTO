package com.maxvolumen.app

/**
 * Corrección de audífonos: un EQ medido que quita la "coloración" de fábrica
 * de cada modelo para que suene neutral, como lo grabó el estudio.
 *
 * Curvas de AutoEq (github.com/jaakkopasanen/AutoEq, licencia MIT), hacia el
 * objetivo Harman. ATH-M20x medido por oratory1990; ATH-PRO700 por
 * Headphone.com. Se quitó el preamp (el limitador cuida los picos) y se
 * promediaron en bandas de media octava (20) y de octava (10).
 */
object Headphones {

    class Profile(
        val name: String,
        val source: String,
        /** dB por banda de media octava, centros en [CENTERS_20]. */
        val gains20: FloatArray,
        /** dB por banda de octava, centros en [Prefs.BAND_HZ]. */
        val gains10: FloatArray,
    )

    /** Centros de las 20 bandas: 25 Hz × √2ⁿ, hasta ~18 kHz. */
    val CENTERS_20 = FloatArray(20) { i -> 25f * Math.pow(2.0, i / 2.0).toFloat() }

    /** Borde superior de cada banda de media octava; la última llega a 20 kHz. */
    val CUTOFFS_20 = FloatArray(20) { i ->
        if (i == 19) 20000f else CENTERS_20[i] * 1.18921f // 2^(1/4)
    }

    val PROFILES: LinkedHashMap<String, Profile> = linkedMapOf(
        "ATH-M20x" to Profile(
            "Audio-Technica ATH-M20x",
            "medición de oratory1990",
            floatArrayOf(
                6.6f, 5.0f, 2.0f, -0.2f, -1.5f, -1.7f, 0.6f, 1.7f, 0.6f, -0.3f,
                -1.0f, -1.7f, -2.4f, -2.1f, 2.0f, 6.6f, 3.7f, 1.4f, 0.3f, 0.1f,
            ),
            floatArrayOf(5.5f, 0.6f, -1.6f, 1.3f, 0.0f, -1.4f, -2.1f, 4.8f, 2.1f, 0.2f),
        ),
        "ATH-PRO700" to Profile(
            "Audio-Technica ATH-PRO700",
            "medición de Headphone.com",
            floatArrayOf(
                6.3f, 6.3f, 6.3f, 6.0f, 5.5f, 5.4f, 6.0f, 5.2f, -3.9f, -7.5f,
                -7.9f, -7.3f, -2.4f, 2.5f, 0.6f, 0.1f, 4.9f, 2.0f, -2.1f, -6.3f,
            ),
            floatArrayOf(6.3f, 6.1f, 5.5f, 5.2f, -6.2f, -7.4f, 0.6f, 0.6f, 3.1f, -4.3f),
        ),
    )

    fun get(key: String): Profile? = PROFILES[key]
}
