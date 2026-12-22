package mx.zoidan.transcriptor

import org.json.JSONArray
import org.json.JSONObject
import java.util.Locale

/** Mismo comportamiento que texto.py y las funciones puras de motor.py. */
data class Segmento(val inicio: Double, val fin: Double, val texto: String)

object Texto {
    fun parrafos(segmentos: List<Segmento>): List<Segmento> {
        val salida = mutableListOf<Segmento>()
        var finAnterior = 0.0
        for (s in segmentos) {
            val a = salida.lastOrNull()
            if (a == null || s.inicio - finAnterior >= 2 ||
                (a.texto.length >= 450 && a.texto.last() in ".?!…") || a.texto.length >= 800
            ) salida += s
            else salida[salida.lastIndex] = a.copy(fin = s.fin, texto = a.texto + " " + s.texto)
            finAnterior = s.fin
        }
        return salida
    }

    /** Agrupa segmentos hasta completar una oración: así se traduce con sentido, no a pedazos. */
    fun oraciones(segmentos: List<Segmento>): List<List<Segmento>> {
        val grupos = mutableListOf<MutableList<Segmento>>()
        for (s in segmentos) {
            val g = grupos.lastOrNull()
            if (g == null || g.last().texto.last() in ".?!…。？！" || s.inicio - g.last().fin >= 2 ||
                g.sumOf { it.texto.length } >= 200
            ) grupos += mutableListOf(s)
            else g += s
        }
        return grupos
    }

    fun partir(t: String) = t.split(Regex("(?<=[.?!…])\\s+|(?<=[。？！])")).filter { it.isNotBlank() }

    /** Reparte la traducción entre los tiempos del grupo, en proporción a su largo original. */
    fun repartir(traducido: String, grupo: List<Segmento>): List<Segmento> {
        val palabras = traducido.split(Regex("\\s+")).filter { it.isNotEmpty() }
        val total = grupo.sumOf { it.texto.length }
        val salida = mutableListOf<Segmento>()
        var llevan = 0
        var usadas = 0
        for (s in grupo) {
            llevan += s.texto.length
            val hasta = Math.round(palabras.size * llevan.toDouble() / total).toInt()
            if (hasta > usadas) {
                salida += s.copy(texto = palabras.subList(usadas, hasta).joinToString(" "))
                usadas = hasta
            } else if (salida.isNotEmpty()) {
                salida[salida.lastIndex] = salida.last().copy(fin = s.fin)
            }
        }
        return salida
    }

    fun reloj(segundos: Double): String {
        val s = segundos.toInt()
        return if (s >= 3600) "%d:%02d:%02d".format(Locale.ROOT, s / 3600, s / 60 % 60, s % 60)
        else "%d:%02d".format(Locale.ROOT, s / 60, s % 60)
    }

    fun aTxt(segmentos: List<Segmento>, tiempos: Boolean) =
        parrafos(segmentos).joinToString("\n\n", postfix = "\n") {
            (if (tiempos) "[${reloj(it.inicio)}] " else "") + it.texto
        }

    private fun tiempoSrt(segundos: Double): String {
        val ms = Math.round(segundos * 1000)
        return "%02d:%02d:%02d,%03d".format(Locale.ROOT, ms / 3600000, ms / 60000 % 60, ms / 1000 % 60, ms % 1000)
    }

    fun aSrt(segmentos: List<Segmento>) = segmentos.withIndex().joinToString("\n") { (i, s) ->
        "${i + 1}\n${tiempoSrt(s.inicio)} --> ${tiempoSrt(s.fin)}\n${s.texto}\n"
    }

    fun deJson3(datos: JSONObject): List<Segmento> {
        val salida = mutableListOf<Segmento>()
        for (e in datos.optJSONArray("events").objetos()) {
            val texto = e.optJSONArray("segs").objetos().joinToString("") { it.optString("utf8") }
                .trim().replace(Regex("\\s+"), " ")
            if (texto.isEmpty()) continue
            val inicio = e.optLong("tStartMs") / 1000.0
            salida.lastOrNull()?.let { if (it.fin > inicio) salida[salida.lastIndex] = it.copy(fin = inicio) }
            salida += Segmento(inicio, inicio + e.optLong("dDurationMs") / 1000.0, texto)
        }
        return salida
    }

    /** (idioma, url) de los subtítulos en el idioma original; nunca una traducción automática. */
    fun elegirSubtitulos(info: JSONObject, idioma: String?): Pair<String, String>? {
        val auto = info.optJSONObject("automatic_captions") ?: JSONObject()
        val original = info.texto("language")
            ?: auto.keys().asSequence().firstOrNull { it.endsWith("-orig") }?.removeSuffix("-orig") ?: return null
        val base = original.substringBefore("-")
        if (idioma != null && idioma != base) return null
        val manual = info.optJSONObject("subtitles") ?: JSONObject()
        val opciones = listOf(original, base).map { manual to it } +
            listOf("$original-orig", "$base-orig", original, base).map { auto to it }
        for ((grupo, clave) in opciones)
            for (f in grupo.optJSONArray(clave).objetos())
                if (f.optString("ext") == "json3") f.texto("url")?.let { return base to it }
        return null
    }

    fun buscarLink(crudo: String): String? {
        Regex("https?://\\S+").find(crudo)?.let { return it.value }
        val t = crudo.trim()
        return if (Regex("[\\w-]+(\\.[\\w-]+)+/\\S*").matches(t)) "https://$t" else null
    }

    fun explicarError(mensaje: String): String {
        val m = mensaje.lowercase()
        fun tiene(vararg x: String) = x.any { it in m }
        return when {
            tiene("unsupported url") ->
                "Ese link no lleva a un video compatible. Copia el link del video, no el del perfil."
            tiene("not a bot") ->
                "YouTube está limitando esta conexión. Espera un rato o cambia entre WiFi y datos."
            tiene("login", "log in", "sign in", "private", "cookies", "empty media response") ->
                "El sitio pide iniciar sesión para ver este video. Entra a tu cuenta desde Opciones e intenta de nuevo."
            tiene("timed out", "resolve", "connection", "network") ->
                "No pude conectarme al sitio. Revisa tu internet e intenta de nuevo."
            tiene("unavailable", "removed", "404", "not available") ->
                "El video no está disponible: pudo borrarse o estar bloqueado en tu país."
            else -> "No pude descargar el video.\n\nDetalle: ${mensaje.takeLast(300)}"
        }
    }
}

fun JSONArray?.objetos(): List<JSONObject> =
    if (this == null) emptyList() else (0 until length()).mapNotNull { optJSONObject(it) }

/** Texto o null; optString devuelve "null" para los nulos de JSON. */
fun JSONObject.texto(clave: String): String? =
    if (isNull(clave)) null else optString(clave).ifEmpty { null }
