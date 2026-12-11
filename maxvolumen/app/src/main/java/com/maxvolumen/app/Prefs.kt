package com.maxvolumen.app

import android.content.Context
import android.content.SharedPreferences

/** Ajustes guardados de la app. */
class Prefs(context: Context) {

    val sp: SharedPreferences =
        context.applicationContext.getSharedPreferences(NAME, Context.MODE_PRIVATE)

    var enabled: Boolean
        get() = sp.getBoolean(KEY_ENABLED, false)
        set(v) = sp.edit().putBoolean(KEY_ENABLED, v).apply()

    /** Volumen total en %, de 100 (normal) a 500. */
    var boostPercent: Int
        get() = sp.getInt(KEY_BOOST, 200).coerceIn(MIN_BOOST, MAX_BOOST)
        set(v) = sp.edit().putInt(KEY_BOOST, v.coerceIn(MIN_BOOST, MAX_BOOST)).apply()

    /** Ganancia para LoudnessEnhancer en milibeles (200 % = +20 dB, 500 % = +80 dB). */
    val gainMb: Int get() = (boostPercent - 100) * 20

    /** Modo Turbo: segunda etapa de amplificación con limitador. */
    var turbo: Boolean
        get() = sp.getBoolean(KEY_TURBO, true)
        set(v) = sp.edit().putBoolean(KEY_TURBO, v).apply()

    /** Ganancia extra del Turbo en dB (crece con el volumen, hasta +14 dB). */
    val turboDb: Float
        get() = if (!turbo) 0f else ((boostPercent - 100) / 400f * 14f).coerceIn(0f, 14f)

    /** Refuerzo de graves 0..1000. */
    var bass: Int
        get() = sp.getInt(KEY_BASS, 0).coerceIn(0, 1000)
        set(v) = sp.edit().putInt(KEY_BASS, v.coerceIn(0, 1000)).apply()

    /** Sonido envolvente 3D 0..1000. */
    var virtualizer: Int
        get() = sp.getInt(KEY_VIRT, 0).coerceIn(0, 1000)
        set(v) = sp.edit().putInt(KEY_VIRT, v.coerceIn(0, 1000)).apply()

    var eqEnabled: Boolean
        get() = sp.getBoolean(KEY_EQ_ON, false)
        set(v) = sp.edit().putBoolean(KEY_EQ_ON, v).apply()

    var startOnBoot: Boolean
        get() = sp.getBoolean(KEY_BOOT, true)
        set(v) = sp.edit().putBoolean(KEY_BOOT, v).apply()

    var presetName: String
        get() = sp.getString(KEY_PRESET, "Plano") ?: "Plano"
        set(v) = sp.edit().putString(KEY_PRESET, v).apply()

    /** Nivel de la banda [i] en dB, de -12 a +12. */
    fun band(i: Int): Int = sp.getInt("band_$i", 0).coerceIn(-EQ_MAX_DB, EQ_MAX_DB)

    fun setBands(values: IntArray) {
        val e = sp.edit()
        values.forEachIndexed { i, v -> e.putInt("band_$i", v.coerceIn(-EQ_MAX_DB, EQ_MAX_DB)) }
        e.apply()
    }

    fun setBand(i: Int, db: Int) = sp.edit().putInt("band_$i", db.coerceIn(-EQ_MAX_DB, EQ_MAX_DB)).apply()

    companion object {
        const val NAME = "maxvolumen"
        const val KEY_ENABLED = "enabled"
        const val KEY_BOOST = "boost"
        const val KEY_BASS = "bass"
        const val KEY_VIRT = "virt"
        const val KEY_EQ_ON = "eq_on"
        const val KEY_BOOT = "boot"
        const val KEY_PRESET = "preset"
        const val KEY_TURBO = "turbo"

        const val MIN_BOOST = 100
        const val MAX_BOOST = 500
        const val EQ_MAX_DB = 12

        /** Frecuencias que muestra la app (las mismas 5 bandas típicas de Android). */
        val BAND_HZ = intArrayOf(60, 230, 910, 3600, 14000)
        val BAND_LABELS = arrayOf("60 Hz", "230 Hz", "910 Hz", "3.6 kHz", "14 kHz")

        val PRESETS: LinkedHashMap<String, IntArray> = linkedMapOf(
            "Plano" to intArrayOf(0, 0, 0, 0, 0),
            "Graves" to intArrayOf(7, 4, 0, 0, 1),
            "Fiesta" to intArrayOf(6, 3, -1, 3, 5),
            "Voz" to intArrayOf(-2, 0, 3, 4, 1),
            "Rock" to intArrayOf(5, 2, -1, 3, 5),
            "Pop" to intArrayOf(-1, 2, 4, 2, -1),
            "Agudos" to intArrayOf(0, 0, 1, 4, 6),
            "Cine" to intArrayOf(4, 1, 0, 2, 4),
        )
    }
}
