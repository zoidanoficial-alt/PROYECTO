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

    /** Compresor multibanda ("cuerpo") 0..100. */
    var compressor: Int
        get() = sp.getInt(KEY_COMP, 0).coerceIn(0, 100)
        set(v) = sp.edit().putInt(KEY_COMP, v.coerceIn(0, 100)).apply()

    /** Envolvente en modo binaural (para audífonos). */
    var binaural: Boolean
        get() = sp.getBoolean(KEY_BINAURAL, false)
        set(v) = sp.edit().putBoolean(KEY_BINAURAL, v).apply()

    var styleName: String
        get() = sp.getString(KEY_STYLE, "") ?: ""
        set(v) = sp.edit().putString(KEY_STYLE, v).apply()

    /** Audífonos con corrección (clave de [Headphones.PROFILES]) o "" para ninguno. */
    var headphone: String
        get() = (sp.getString(KEY_HP, "") ?: "").takeIf { Headphones.PROFILES.containsKey(it) } ?: ""
        set(v) = sp.edit().putString(KEY_HP, v).apply()

    val headphoneProfile: Headphones.Profile? get() = Headphones.get(headphone)

    /** Nivel de la banda [i] (de 10) en dB, de -12 a +12. */
    fun band(i: Int): Int = sp.getInt("eq10_$i", 0).coerceIn(-EQ_MAX_DB, EQ_MAX_DB)

    fun setBands(values: IntArray) {
        val e = sp.edit()
        values.forEachIndexed { i, v -> e.putInt("eq10_$i", v.coerceIn(-EQ_MAX_DB, EQ_MAX_DB)) }
        e.apply()
    }

    fun setBand(i: Int, db: Int) = sp.edit().putInt("eq10_$i", db.coerceIn(-EQ_MAX_DB, EQ_MAX_DB)).apply()

    /** Aplica un estilo completo (EQ, graves, 3D, compresor) de una sola vez. */
    fun applyStyle(name: String) {
        val st = STYLES[name] ?: return
        val e = sp.edit()
        st.eq.forEachIndexed { i, v -> e.putInt("eq10_$i", v) }
        e.putBoolean(KEY_EQ_ON, st.eq.any { it != 0 })
        e.putString(KEY_PRESET, if (st.eq.any { it != 0 }) "Personalizado" else "Plano")
        e.putInt(KEY_BASS, st.bass)
        e.putInt(KEY_VIRT, st.virtualizer)
        e.putBoolean(KEY_BINAURAL, st.binaural)
        e.putInt(KEY_COMP, st.compressor)
        e.putString(KEY_STYLE, name)
        // Hi-Fi: sin la segunda etapa de amplificación, que aprieta el sonido.
        if (name == HIFI) e.putBoolean(KEY_TURBO, false)
        e.apply()
    }

    class Style(
        val eq: IntArray,
        val bass: Int,
        val virtualizer: Int,
        val binaural: Boolean,
        val compressor: Int,
    )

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
        const val KEY_COMP = "comp"
        const val KEY_BINAURAL = "binaural"
        const val KEY_STYLE = "style"
        const val KEY_HP = "hp"
        const val HIFI = "Hi-Fi"

        const val MIN_BOOST = 100
        const val MAX_BOOST = 500
        const val EQ_MAX_DB = 12

        /** Ecualizador gráfico de 10 bandas (octavas). */
        val BAND_HZ = intArrayOf(31, 62, 125, 250, 500, 1000, 2000, 4000, 8000, 16000)
        val BAND_LABELS = arrayOf("31", "62", "125", "250", "500", "1k", "2k", "4k", "8k", "16k")

        val PRESETS: LinkedHashMap<String, IntArray> = linkedMapOf(
            "Plano" to intArrayOf(0, 0, 0, 0, 0, 0, 0, 0, 0, 0),
            "Graves" to intArrayOf(7, 6, 5, 2, 0, 0, 0, 0, 1, 1),
            "Fiesta" to intArrayOf(6, 5, 3, 0, -1, 0, 2, 3, 4, 4),
            "Voz" to intArrayOf(-3, -2, -1, 0, 2, 3, 4, 3, 1, 0),
            "Rock" to intArrayOf(5, 4, 2, 0, -1, -1, 1, 3, 4, 5),
            "Pop" to intArrayOf(-1, 0, 2, 3, 4, 3, 1, 0, -1, -1),
            "Agudos" to intArrayOf(0, 0, 0, 0, 0, 1, 2, 4, 5, 6),
            "Cine" to intArrayOf(5, 4, 2, 0, -1, 0, 1, 2, 3, 3),
        )

        /** Estilos de sonido: combinan EQ, graves, 3D y compresor. */
        val STYLES: LinkedHashMap<String, Style> = linkedMapOf(
            "Natural" to Style(IntArray(10), 0, 0, false, 0),
            HIFI to Style(IntArray(10), 0, 0, false, 0),
            "Cine 3D" to Style(intArrayOf(5, 4, 2, 0, -1, 0, 1, 2, 3, 3), 300, 750, true, 50),
            "Concierto" to Style(intArrayOf(3, 2, 1, 0, 0, 1, 2, 2, 3, 2), 200, 900, true, 30),
            "Fiesta" to Style(intArrayOf(6, 5, 3, 0, -1, 0, 2, 3, 4, 4), 500, 300, false, 60),
            "Voz clara" to Style(intArrayOf(-3, -2, -1, 0, 2, 3, 4, 3, 1, 0), 0, 0, false, 40),
            "Graves" to Style(intArrayOf(7, 6, 5, 2, 0, 0, 0, 0, 1, 1), 700, 0, false, 30),
        )
    }
}
