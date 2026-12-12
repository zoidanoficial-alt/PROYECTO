package com.orbita.espacial.stems

import java.io.File

/** Tipos de stem que el editor sabe colocar en el escenario. */
enum class StemKind(val label: String) {
    VOCALS("Voz"),
    BACKING("Coros"),
    DRUMS("Batería"),
    BASS("Bajo"),
    GUITAR("Guitarras"),
    PIANO("Piano"),
    SYNTH("Sintetizadores"),
    OTHER("Otros");

    companion object {
        /** Reconoce el tipo por el nombre del archivo (Demucs, UVR, multitracks…). */
        fun guess(fileName: String): StemKind? {
            val n = fileName.lowercase()
            return when {
                listOf("backing", "coro", "choir", "bgv", "harmony").any { it in n } -> BACKING
                listOf("vocal", "voz", "voice", "lead", "vox").any { it in n } -> VOCALS
                listOf("drum", "bater", "percu", "kick", "snare").any { it in n } -> DRUMS
                listOf("bass", "bajo").any { it in n } -> BASS
                listOf("guitar", "guitarra").any { it in n } -> GUITAR
                listOf("piano", "keys", "teclado").any { it in n } -> PIANO
                listOf("synth", "sinte", "pad").any { it in n } -> SYNTH
                listOf("other", "otro", "instrum", "accomp").any { it in n } -> OTHER
                else -> null
            }
        }
    }
}

data class Stem(val kind: StemKind?, val name: String, val file: File)

/**
 * Punto de conexión para separar una mezcla en stems con IA (Fase 4).
 *
 * Implementaciones previstas:
 *  - Demucs (htdemucs / htdemucs_6s, licencia MIT) en el teléfono vía ONNX Runtime,
 *    en segundo plano (lento: minutos por canción) o en un servidor/PC.
 *  - Modelo extra para separar voz principal de coros.
 *
 * Hoy la app ya acepta stems hechos fuera (por ejemplo con Demucs en una PC):
 * se importan con "Stems" y cada archivo se vuelve un objeto en el espacio.
 */
interface StemSeparator {
    val name: String
    fun separate(input: File, outDir: File, onProgress: (Float) -> Unit): List<Stem>
}
