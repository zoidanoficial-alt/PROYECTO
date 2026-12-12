package com.orbita.espacial.scene

import com.orbita.espacial.audio.NativeEngine
import com.orbita.espacial.stems.StemKind
import kotlin.math.pow

/**
 * Gestor de la escena espacial: objetos, orientación de la cabeza y acústica.
 * Traduce todo a lo que el motor nativo necesita (posición relativa a la cabeza).
 */
class SceneManager {

    enum class Mode { NONE, SONG, STEMS }

    class Preset(val name: String, val apply: (SceneManager) -> Unit)

    val objects = mutableListOf<AudioObject>()
    var mode = Mode.NONE
        private set
    var engineReady = false

    /** Orientación de la cabeza (head tracking). */
    var head: Quaternion = Quaternion.IDENTITY
        set(v) {
            field = v
            pushAll()
        }

    /**
     * Solo en modo canción: cuánto de lo que es común a ambos canales (normalmente
     * la voz y el bajo) se manda a la bocina virtual del centro. NO es separación
     * de instrumentos: es una matriz pasiva L/R/C que conserva la suma original.
     */
    var centerAmount = 0.6f
        set(v) {
            field = v.coerceIn(0f, 1f)
            updateSongMatrix()
            pushAll()
        }

    // Acústica
    var room = 0.35f
    var roomSize = 1f
    var rt60 = 1.4f
    var damping = 0.45f

    fun setupSong(name: String) {
        mode = Mode.SONG
        objects.clear()
        objects += AudioObject(0, "Izquierda", COLORS[0], 0, 1f, 0f, -30f, 0f, 2f, role = AudioObject.Role.LEFT)
        objects += AudioObject(1, "Derecha", COLORS[1], 0, 0f, 1f, 30f, 0f, 2f, role = AudioObject.Role.RIGHT)
        objects += AudioObject(2, "Centro", COLORS[2], 0, 0.5f, 0.5f, 0f, 0f, 2f, role = AudioObject.Role.CENTER)
        updateSongMatrix()
        clearUnused()
    }

    fun setupStems(stems: List<Pair<String, StemKind?>>) {
        mode = Mode.STEMS
        objects.clear()
        stems.take(MAX_OBJECTS).forEachIndexed { i, (name, kind) ->
            val obj = AudioObject(i, kind?.label ?: name, COLORS[i % COLORS.size], i, 0.5f, 0.5f, 0f, 0f, 2f, kind = kind)
            objects += obj
        }
        stagePreset(this)
        clearUnused()
    }

    private fun clearUnused() {
        if (!engineReady) return
        for (i in objects.size until MAX_OBJECTS) {
            NativeEngine.nativeSetSource(i, false, 0, 0f, 0f, 0f, 0f, 1f, 0f, 0f)
        }
    }

    private fun updateSongMatrix() {
        if (mode != Mode.SONG) return
        val w = centerAmount
        // L' = L − (w/2)·M, R' = R − (w/2)·M, C = w·M, con M = (L+R)/2  →  L'+R'+C = L+R
        for (o in objects) when (o.role) {
            AudioObject.Role.LEFT -> { o.cL = 1f - w / 4f; o.cR = -w / 4f }
            AudioObject.Role.RIGHT -> { o.cL = -w / 4f; o.cR = 1f - w / 4f }
            AudioObject.Role.CENTER -> { o.cL = w / 2f; o.cR = w / 2f }
            else -> Unit
        }
    }

    fun push(o: AudioObject) {
        if (!engineReady) return
        val anySolo = objects.any { it.solo }
        val active = !o.muted && (!anySolo || o.solo) &&
            !(o.role == AudioObject.Role.CENTER && centerAmount <= 0.001f)
        val rel = head.conjugate().rotate(o.worldPosition())
        NativeEngine.nativeSetSource(
            o.index, active, o.track, o.cL, o.cR, rel[0], rel[1], rel[2],
            10f.pow(o.gainDb / 20f), o.reverbSend,
        )
    }

    fun pushAll() = objects.forEach { push(it) }

    fun pushRoom() {
        if (engineReady) NativeEngine.nativeSetRoom(room, rt60, damping, roomSize)
    }

    fun presets(): List<Preset> = if (mode == Mode.STEMS) STEM_PRESETS else SONG_PRESETS

    companion object {
        const val MAX_OBJECTS = 16

        val COLORS = intArrayOf(
            0xFF5AC8FA.toInt(), 0xFFFF6B8B.toInt(), 0xFFFFD166.toInt(), 0xFF7BE0AD.toInt(),
            0xFFB28DFF.toInt(), 0xFFFF9F5A.toInt(), 0xFF6EA8FF.toInt(), 0xFFE8E8F0.toInt(),
        )

        private fun song(sm: SceneManager, side: Float, dist: Float, center: Float = 0f) {
            for (o in sm.objects) {
                when (o.role) {
                    AudioObject.Role.LEFT -> o.azimuth = -side
                    AudioObject.Role.RIGHT -> o.azimuth = side
                    else -> o.azimuth = center
                }
                o.elevation = 0f
                o.distance = dist
            }
        }

        val SONG_PRESETS = listOf(
            Preset("Bocinas") { song(it, 30f, 2f) },
            Preset("Amplio") { song(it, 60f, 2.5f) },
            Preset("Envolvente") { song(it, 110f, 1.6f) },
            Preset("Íntimo") { song(it, 20f, 0.8f) },
            Preset("Sala grande") { song(it, 40f, 5f) },
        )

        /** Escenario: cada instrumento donde suele estar en un concierto. */
        val stagePreset: (SceneManager) -> Unit = { sm ->
            val unknown = sm.objects.filter { it.kind == null }
            unknown.forEachIndexed { i, o ->
                o.azimuth = if (unknown.size == 1) 0f else -60f + 120f * i / (unknown.size - 1)
                o.elevation = 0f
                o.distance = 2.5f
            }
            for (o in sm.objects) {
                val (az, el, d) = when (o.kind) {
                    StemKind.VOCALS -> Triple(0f, 0f, 1.5f)
                    StemKind.BACKING -> Triple(0f, 15f, 3f)
                    StemKind.DRUMS -> Triple(0f, 5f, 3.5f)
                    StemKind.BASS -> Triple(-25f, -5f, 2.5f)
                    StemKind.GUITAR -> Triple(45f, 0f, 2.5f)
                    StemKind.PIANO -> Triple(-50f, 0f, 2.5f)
                    StemKind.SYNTH -> Triple(100f, 10f, 3f)
                    StemKind.OTHER -> Triple(30f, 0f, 3f)
                    null -> continue
                }
                o.azimuth = az
                o.elevation = el
                o.distance = d
            }
        }

        val STEM_PRESETS = listOf(
            Preset("Escenario", stagePreset),
            Preset("Dentro de la banda") { sm ->
                val n = sm.objects.size
                sm.objects.forEachIndexed { i, o ->
                    o.azimuth = -180f + 360f * (i + 0.5f) / n
                    o.elevation = 0f
                    o.distance = 1.8f
                }
            },
            Preset("Todo al frente") { sm ->
                val n = sm.objects.size
                sm.objects.forEachIndexed { i, o ->
                    o.azimuth = if (n == 1) 0f else -40f + 80f * i / (n - 1)
                    o.elevation = 0f
                    o.distance = 2.5f
                }
            },
        )
    }
}
