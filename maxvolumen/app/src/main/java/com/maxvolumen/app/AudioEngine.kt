package com.maxvolumen.app

import android.media.audiofx.AudioEffect
import android.media.audiofx.BassBoost
import android.media.audiofx.DynamicsProcessing
import android.os.Build
import android.media.audiofx.Equalizer
import android.media.audiofx.LoudnessEnhancer
import android.media.audiofx.Virtualizer
import kotlin.math.abs

/**
 * Efectos de audio aplicados a la mezcla global del teléfono (sesión 0),
 * es decir, a todo lo que suena: YouTube, Spotify, TikTok, etc.
 *
 * Esta clase no se apaga sola: el servicio la revisa cada pocos segundos con
 * [check] y la reconstruye si Android u otra app le quitó el control.
 */
class AudioEngine {

    enum class Health { OK, REAPPLIED, MISSING, LOST_CONTROL, DEAD }

    private var loudness: LoudnessEnhancer? = null
    private var eq: Equalizer? = null
    private var bass: BassBoost? = null
    private var virt: Virtualizer? = null
    private var turbo: AudioEffect? = null

    /** Descripción del último problema al crear los efectos, o null. */
    var lastProblem: String? = null
        private set

    val hasBass: Boolean get() = bass != null
    val hasVirtualizer: Boolean get() = virt != null

    fun build(p: Prefs) {
        release()
        lastProblem = null
        loudness = try {
            createLoudness()
        } catch (t: Throwable) {
            lastProblem = "No se pudo activar el potenciador (${t.javaClass.simpleName})"
            null
        }
        eq = tryCreate { Equalizer(PRIORITY, SESSION) }
        bass = tryCreate { BassBoost(PRIORITY, SESSION) }
        virt = tryCreate { Virtualizer(PRIORITY, SESSION) }
        turbo = if (Build.VERSION.SDK_INT >= 28) tryCreate { createTurbo() } else null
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
        eq?.let { e ->
            safe {
                val range = e.bandLevelRange
                val min = range[0].toInt()
                val max = range[1].toInt()
                for (b in 0 until e.numberOfBands.toInt()) {
                    val hz = e.getCenterFreq(b.toShort()) / 1000
                    val mb = if (p.eqEnabled) (p.band(nearestBand(hz)) * 100).coerceIn(min, max) else 0
                    e.setBandLevel(b.toShort(), mb.toShort())
                }
                e.setEnabled(p.eqEnabled)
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
            }
        }
        turbo?.let { t -> safe { applyTurbo(t, p) } }
    }

    val hasTurbo: Boolean get() = turbo != null

    private fun createTurbo(): AudioEffect {
        val cfg = DynamicsProcessing.Config.Builder(
            DynamicsProcessing.VARIANT_FAVOR_TIME_RESOLUTION,
            2,
            false, 0,
            false, 0,
            false, 0,
            true,
        ).build()
        return DynamicsProcessing(PRIORITY, SESSION, cfg)
    }

    private fun applyTurbo(fx: AudioEffect, p: Prefs) {
        if (Build.VERSION.SDK_INT < 28) return
        val dp = fx as DynamicsProcessing
        val db = p.turboDb
        dp.setInputGainAllChannelsTo(db)
        // Limitador rápido: deja subir todo sin que truene la bocina.
        dp.setLimiterAllChannelsTo(
            DynamicsProcessing.Limiter(true, true, 0, 1f, 80f, 12f, -1f, 0f)
        )
        dp.setEnabled(db > 0f)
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
        for (fx in listOf<AudioEffect?>(eq, bass, virt, turbo)) {
            if (fx == null) continue
            try {
                if (!fx.hasControl()) return Health.LOST_CONTROL
            } catch (t: Throwable) {
                return Health.DEAD
            }
        }
        try {
            eq?.let { if (it.getEnabled() != p.eqEnabled) reapply = true }
            bass?.let { if (it.getEnabled() != (p.bass > 0)) reapply = true }
            virt?.let { if (it.getEnabled() != (p.virtualizer > 0)) reapply = true }
            turbo?.let { if (it.getEnabled() != (p.turboDb > 0f)) reapply = true }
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
        for (fx in listOf<AudioEffect?>(loudness, eq, bass, virt, turbo)) {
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
        turbo = null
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
            // Distancia en escala logarítmica (como se escucha)
            val d = abs(Math.log(hz.coerceAtLeast(1).toDouble()) - Math.log(Prefs.BAND_HZ[i].toDouble()))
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
    }
}
