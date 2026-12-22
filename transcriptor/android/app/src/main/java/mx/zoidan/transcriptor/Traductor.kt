package mx.zoidan.transcriptor

import com.google.android.gms.tasks.Tasks
import com.google.mlkit.nl.translate.TranslateLanguage
import com.google.mlkit.nl.translate.Translation
import com.google.mlkit.nl.translate.TranslatorOptions
import java.util.concurrent.ExecutionException
import java.util.concurrent.TimeUnit
import java.util.concurrent.TimeoutException

/** Mensaje para mostrarse tal cual; la transcripción original se conserva. */
class SinTraduccion(mensaje: String) : Exception(mensaje)

/** Traduce al español dentro del teléfono con ML Kit. Solo usa internet para bajar cada idioma. */
object Traductor {
    fun traducir(segmentos: List<Segmento>, idioma: String?, avisar: (String, Float?) -> Unit): List<Segmento> {
        val codigo = when (val c = idioma.orEmpty().substringBefore("-")) {
            "iw" -> "he"
            "fil" -> "tl"
            "nb", "nn" -> "no"
            else -> c
        }
        val origen = TranslateLanguage.fromLanguageTag(codigo)
            ?: throw SinTraduccion("Todavía no sé traducir ese idioma. Te dejo el texto original.")
        val cliente = Translation.getClient(
            TranslatorOptions.Builder().setSourceLanguage(origen).setTargetLanguage(TranslateLanguage.SPANISH).build(),
        )
        try {
            avisar("Preparando el traductor (la primera vez se descarga)", null)
            try {
                Tasks.await(cliente.downloadModelIfNeeded(), 5, TimeUnit.MINUTES)
            } catch (e: ExecutionException) {
                throw SinTraduccion("No pude descargar el traductor. Revisa tu internet y toca Traducir al español.")
            } catch (e: TimeoutException) {
                throw SinTraduccion("El traductor tardó demasiado en descargarse. Toca Traducir al español para reintentar.")
            }
            val grupos = Texto.oraciones(segmentos)
            return grupos.flatMapIndexed { i, g ->
                avisar("Traduciendo al español", i.toFloat() / grupos.size)
                val frases = Texto.partir(g.joinToString(" ") { it.texto })
                Texto.repartir(frases.joinToString(" ") { Tasks.await(cliente.translate(it), 1, TimeUnit.MINUTES) }, g)
            }.ifEmpty { throw SinTraduccion("No se pudo traducir. Te dejo el texto original.") }
        } finally {
            cliente.close()
        }
    }
}
