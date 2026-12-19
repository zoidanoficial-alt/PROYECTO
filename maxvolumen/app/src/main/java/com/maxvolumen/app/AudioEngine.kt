package com.maxvolumen.app

import android.media.AudioFormat
import android.media.audiofx.AudioEffect
import android.media.audiofx.BassBoost
import android.media.audiofx.DynamicsProcessing
import android.media.audiofx.Equalizer
import android.media.audiofx.LoudnessEnhancer
import android.media.audiofx.Virtualizer
import android.os.Build
import kotlin.math.abs
import kotlin.math.ln

/**
 * Efectos de audio aplicados a la mezcla global del teléfono (sesión 0),
 * es decir, a todo lo que suena: YouTube, Spotify, TikTok, etc.
 *
 * Cadena:
 *  - LoudnessEnhancer: el potenciador principal.
 *  - DynamicsProcessing (Android 9+): ecualizador de 10 bandas, compresor
 *    multibanda ("cuerpo"), corrección de audífonos (20 bandas), Turbo
 *    (ganancia extra) y limitador final.
 *    Si el teléfono no lo soporta, se usa el ecualizador básico de 5 bandas.
 *  - BassBoost y Virtualizer (envolvente 3D, con modo binaural para audífonos).
 *
 * El servicio la revisa cada pocos segundos con [check] y la reconstruye si
 * Android u otra app le quitó el control.
 */
class AudioEngine {

    enum class Health { OK, REAPPLIED, MISSING, LOST_CONTROL, DEAD }

    private var loudness: LoudnessEnhancer? = null
    private var eq: Equalizer? = null
    private var bass: BassBoost? = null
    private var virt: Virtualizer? = null
    private var dp: AudioEffect? = null

    /** true si DynamicsProcessing tiene EQ de 10 bandas y compresor. */
    private var dpFull = false

    /** true si además tiene la etapa de 20 bandas para la corrección de audífonos. */
    private var dpPost = false

    /** Descripción del último problema al crear los efectos, o null. */
    var lastProblem: String? = null
        private set

    val hasAdvancedEq: Boolean get() = dp != null && dpFull
    val hasTurbo: Boolean get() = dp != null
    var binauralSupported = false
        private set
    var binauralActive = false
        private set

    fun build(p: Prefs) {
        release()
        lastProblem = null
        loudness = try {
            createLoudness()
        } catch (t: Throwable) {
            lastProblem = "No se pudo activar el potenciador (${t.javaClass.simpleName})"
            null
        }
        if (Build.VERSION.SDK_INT >= 28) {
            dp = tryCreate { createDp(full = true, post = true) }
            dpPost = dp != null
            if (dp == null) dp = tryCreate { createDp(full = true, post = false) }
            dpFull = dp != null
            if (dp == null) dp = tryCreate { createDp(full = false, post = false) }
        }
        // El ecualizador básico solo hace falta si no hay EQ de 10 bandas.
        eq = if (dpFull) null else tryCreate { Equalizer(PRIORITY, SESSION) }
        bass = tryCreate { BassBoost(PRIORITY, SESSION) }
        virt = tryCreate { Virtualizer(PRIORITY, SESSION) }
        binauralSupported = virt?.let { v ->
            try {
                v.canVirtualize(AudioFormat.CHANNEL_OUT_STEREO, Virtualizer.VIRTUALIZATION_MODE_BINAURAL)
            } catch (_: Throwable) {
                false
            }
        } ?: false
        apply(p)
    }

    /** Aplica los ajustes actuales sin recrear los efectos. */
    fun apply(p: Prefs) {
        loudness?.let { l ->
            safe {
                l.setTargetGain(p.gainMb)
                if (!l.getEnabled()) l.setEnabled(true)
            }
        }
        dp?.let { d -> safe { applyDp(d, p) } }
        eq?.let { e ->
            safe {
                val range = e.bandLevelRange
                val min = range[0].toInt()
                val max = range[1].toInt()
                val hp = p.headphoneProfile
                for (b in 0 until e.numberOfBands.toInt()) {
                    val hz = e.getCenterFreq(b.toShort()) / 1000
                    val i = nearestBand(hz)
                    val user = if (p.eqEnabled) p.band(i) * 100 else 0
                    val corr = if (hp != null) (hp.gains10[i] * 100).toInt() else 0
                    e.setBandLevel(b.toShort(), (user + corr).coerceIn(min, max).toShort())
                }
                e.setEnabled(eqShouldBeOn(p))
            }
        }
        bass?.let { b ->
            safe {
                if (b.strengthSupported) b.setStrength(p.bass.toShort())
                b.setEnabled(p.bass > 0)
            }
        }
        virt?.let { v ->
            safe {
                if (v.strengthSupported) v.setStrength(p.virtualizer.toShort())
                v.setEnabled(p.virtualizer > 0)
                val mode = if (p.binaural && binauralSupported) Virtualizer.VIRTUALIZATION_MODE_BINAURAL
                else Virtualizer.VIRTUALIZATION_MODE_AUTO
                val ok = v.forceVirtualizationMode(mode)
                binauralActive = ok && mode == Virtualizer.VIRTUALIZATION_MODE_BINAURAL && p.virtualizer > 0
            }
        }
    }

    private fun userEqActive(p: Prefs) = p.eqEnabled && Prefs.BAND_HZ.indices.any { p.band(it) != 0 }

    private fun eqShouldBeOn(p: Prefs) = p.eqEnabled || p.headphoneProfile != null

    private fun dpShouldBeOn(p: Prefs): Boolean =
        p.turboDb > 0f || (dpFull && (userEqActive(p) || p.compressor > 0 || p.headphoneProfile != null))

    private fun createDp(full: Boolean, post: Boolean): AudioEffect {
        val cfg = DynamicsProcessing.Config.Builder(
            DynamicsProcessing.VARIANT_FAVOR_FREQUENCY_RESOLUTION,
            2,
            full, if (full) Prefs.BAND_HZ.size else 0,
            full, if (full) MBC_CUTOFFS.size else 0,
            post, if (post) Headphones.CUTOFFS_20.size else 0,
            true,
        ).build()
        return DynamicsProcessing(PRIORITY, SESSION, cfg)
    }

    private fun applyDp(fx: AudioEffect, p: Prefs) {
        if (Build.VERSION.SDK_INT < 28) return
        val d = fx as DynamicsProcessing
        d.setInputGainAllChannelsTo(p.turboDb)
        if (dpFull) {
            val hp = p.headphoneProfile
            for (i in Prefs.BAND_HZ.indices) {
                var gain = if (p.eqEnabled) p.band(i).toFloat() else 0f
                // Sin etapa de 20 bandas, la corrección se suma al EQ de 10.
                if (!dpPost && hp != null) gain += hp.gains10[i]
                d.setPreEqBandAllChannelsTo(i, DynamicsProcessing.EqBand(true, EQ_CUTOFFS[i], gain))
            }
            if (dpPost) {
                // Corrección de audífonos al final, después del compresor, para
                // que lo que llega a tus oídos quede neutral.
                for (i in Headphones.CUTOFFS_20.indices) {
                    val gain = hp?.gains20?.get(i) ?: 0f
                    d.setPostEqBandAllChannelsTo(i, DynamicsProcessing.EqBand(true, Headphones.CUTOFFS_20[i], gain))
                }
            }
            // Compresor multibanda: aprieta cada zona por separado para un
            // sonido más lleno y "en tu cara", tipo cine.
            val a = p.compressor / 100f
            for (i in MBC_CUTOFFS.indices) {
                d.setMbcBandAllChannelsTo(
                    i,
                    DynamicsProcessing.MbcBand(
                        a > 0f, MBC_CUTOFFS[i],
                        5f, 120f,           // ataque, liberación (ms)
                        1f + 3f * a,        // ratio
                        -10f - 20f * a,     // umbral (dB)
                        6f,                 // rodilla (dB)
                        -90f, 1f,           // compuerta de ruido apagada
                        0f, 7f * a,         // ganancia antes / después (dB)
                    ),
                )
            }
        }
        // Limitador rápido al final: deja subir todo sin que truene la bocina.
        d.setLimiterAllChannelsTo(DynamicsProcessing.Limiter(true, true, 0, 1f, 80f, 12f, -1f, 0f))
        d.setEnabled(dpShouldBeOn(p))
    }

    /** Revisa que el potenciador siga vivo, encendido y con el control. */
    fun check(p: Prefs): Health {
        val l = loudness ?: return Health.MISSING
        var reapply = false
        try {
            if (!l.hasControl()) return Health.LOST_CONTROL
            if (!l.getEnabled() || abs(l.targetGain - p.gainMb) > 1f) reapply = true
        } catch (t: Throwable) {
            return Health.DEAD
        }
        for (fx in listOf<AudioEffect?>(eq, bass, virt, dp)) {
            if (fx == null) continue
            try {
                if (!fx.hasControl()) return Health.LOST_CONTROL
            } catch (t: Throwable) {
                return Health.DEAD
            }
        }
        try {
            eq?.let { if (it.getEnabled() != eqShouldBeOn(p)) reapply = true }
            bass?.let { if (it.getEnabled() != (p.bass > 0)) reapply = true }
            virt?.let { if (it.getEnabled() != (p.virtualizer > 0)) reapply = true }
            dp?.let { if (it.getEnabled() != dpShouldBeOn(p)) reapply = true }
        } catch (t: Throwable) {
            return Health.DEAD
        }
        if (reapply) {
            apply(p)
            return Health.REAPPLIED
        }
        return Health.OK
    }

    fun release() {
        for (fx in listOf<AudioEffect?>(loudness, eq, bass, virt, dp)) {
            try {
                fx?.setEnabled(false)
            } catch (_: Throwable) {
            }
            try {
                fx?.release()
            } catch (_: Throwable) {
            }
        }
        loudness = null
        eq = null
        bass = null
        virt = null
        dp = null
        dpFull = false
        dpPost = false
    }

    private fun createLoudness(): LoudnessEnhancer {
        // Intentamos pedir prioridad alta para que otras apps no nos quiten el
        // control; si el sistema no lo permite usamos el constructor normal.
        try {
            val c = LoudnessEnhancer::class.java.getConstructor(
                Int::class.javaPrimitiveType, Int::class.javaPrimitiveType
            )
            return c.newInstance(PRIORITY, SESSION)
        } catch (_: Throwable) {
        }
        return LoudnessEnhancer(SESSION)
    }

    private inline fun <T> tryCreate(f: () -> T): T? = try {
        f()
    } catch (_: Throwable) {
        null
    }

    private inline fun safe(f: () -> Unit) {
        try {
            f()
        } catch (_: Throwable) {
        }
    }

    private fun nearestBand(hz: Int): Int {
        var best = 0
        var bestDist = Double.MAX_VALUE
        for (i in Prefs.BAND_HZ.indices) {
            val d = abs(ln(hz.coerceAtLeast(1).toDouble()) - ln(Prefs.BAND_HZ[i].toDouble()))
            if (d < bestDist) {
                bestDist = d
                best = i
            }
        }
        return best
    }

    companion object {
        /** Sesión 0 = salida global del teléfono. */
        const val SESSION = 0
        const val PRIORITY = 1000

        /** Borde superior de cada banda del EQ (centro × √2); la última llega a 20 kHz. */
        val EQ_CUTOFFS = FloatArray(Prefs.BAND_HZ.size) { i ->
            if (i == Prefs.BAND_HZ.size - 1) 20000f else Prefs.BAND_HZ[i] * 1.4142f
        }

        /** Cortes del compresor: graves, medios, presencia, brillo. */
        val MBC_CUTOFFS = floatArrayOf(150f, 1200f, 6000f, 20000f)
    }
}
