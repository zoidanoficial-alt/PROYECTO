package mx.zoidan.transcriptor

import android.content.Context
import android.os.ParcelFileDescriptor
import android.util.Log
import android.webkit.CookieManager
import com.yausername.youtubedl_android.YoutubeDL
import com.yausername.youtubedl_android.YoutubeDLException
import com.yausername.youtubedl_android.YoutubeDLRequest
import org.json.JSONArray
import org.json.JSONObject
import java.io.File
import java.io.IOException
import java.io.RandomAccessFile
import java.net.HttpURLConnection
import java.net.URL
import java.security.MessageDigest
import java.util.UUID
import java.util.concurrent.ConcurrentHashMap
import java.util.concurrent.LinkedBlockingQueue
import kotlin.concurrent.thread

class ErrorClaro(mensaje: String) : Exception(mensaje)
class Cancelado : Exception()

class Trabajo(val id: String, val creado: Double, val url: String?, @Volatile var titulo: String) {
    @Volatile var estado = "en_cola"
    @Volatile var paso = "En espera"
    @Volatile var avance: Float? = null
    @Volatile var autor = ""
    @Volatile var duracion: Double? = null
    @Volatile var fuente: String? = null
    @Volatile var idioma: String? = null
    @Volatile var error: String? = null
    @Volatile var cancelar = false
    @Volatile var segmentos = emptyList<Segmento>()
    @Volatile var traduccion = emptyList<Segmento>()
    @Volatile var aviso: String? = null
    var opciones = JSONObject()
    var archivo: ParcelFileDescriptor? = null

    fun resumen(): JSONObject = JSONObject()
        .put("id", id).put("creado", creado).put("url", url).put("titulo", titulo).put("estado", estado)
        .put("paso", paso).put("avance", avance?.toDouble()).put("autor", autor).put("duracion", duracion)
        .put("fuente", fuente).put("idioma", idioma).put("error", error)
        .put("aviso", aviso).put("con_texto", segmentos.isNotEmpty())

    companion object {
        fun lista(s: List<Segmento>) = JSONArray(s.map {
            JSONObject().put("inicio", it.inicio).put("fin", it.fin).put("texto", it.texto)
        })

        fun leer(j: JSONObject) =
            Trabajo(j.getString("id"), j.getDouble("creado"), j.texto("url"), j.getString("titulo")).apply {
                estado = "listo"
                autor = j.optString("autor")
                duracion = if (j.isNull("duracion")) null else j.getDouble("duracion")
                fuente = j.texto("fuente") ?: ""
                idioma = j.texto("idioma")
                aviso = j.texto("aviso")
                segmentos = segmentos(j.getJSONArray("segmentos"))
                traduccion = segmentos(j.optJSONArray("traduccion"))
            }

        private fun segmentos(a: JSONArray?) = a.objetos()
            .map { Segmento(it.getDouble("inicio"), it.getDouble("fin"), it.getString("texto")) }
    }
}

/** Cola de un solo trabajador. Vive mientras viva el proceso; Servicio evita que Android lo cierre. */
object Motor {
    private class Modelo(val archivo: String, val sha: String)

    private val MODELOS = mapOf(
        "base" to Modelo("ggml-base-q5_1.bin", "422f1ae452ade6f30a004d7e5c6a43195e4433bc370bf23fac9cc591f01a8898"),
        "small" to Modelo("ggml-small-q5_1.bin", "ae85e4a935d7a567bd102fe55afc16bb595bdb618e11b2fc7591bc08120411bb"),
        "medium" to Modelo("ggml-medium-q5_0.bin", "19fea4b380c3a618ec4723c3eef2eb785ffba0d0538cf43f8f235e7b3b34220f"),
        "large-v3-turbo" to Modelo("ggml-large-v3-turbo-q5_0.bin", "394221709cd5ad1f40c46e6031ca61bce88931e6e088c188294c6d5a55ffa7e2"),
    )
    private const val TRAMO = 5 * 60 * HZ
    private const val DIA = 24 * 3600 * 1000L

    private lateinit var app: Context
    private lateinit var datos: File
    private val trabajos = ConcurrentHashMap<String, Trabajo>()
    private val cola = LinkedBlockingQueue<Trabajo>()
    private var cargado: Pair<String, Long>? = null
    private var ytdlpListo = false

    @Synchronized
    fun iniciar(contexto: Context) {
        if (::app.isInitialized) return
        app = contexto.applicationContext
        datos = File(app.filesDir, "datos").apply { mkdirs() }
        File(app.cacheDir, "trabajo").deleteRecursively()
        datos.listFiles { f -> f.extension == "json" }?.forEach { f ->
            try {
                Trabajo.leer(JSONObject(f.readText())).let { trabajos[it.id] = it }
            } catch (e: Exception) {
                Log.w("Transcriptor", "Ignoro ${f.name}", e)
            }
        }
        thread(name = "transcriptor") { while (true) procesar(cola.take()) }
    }

    fun todos() = trabajos.values.sortedByDescending { it.creado }
    fun ver(id: String) = trabajos[id]
    fun pendientes() = trabajos.values.filter { it.estado == "en_cola" || it.estado == "en_proceso" }

    fun agregar(opciones: JSONObject, url: String?, archivo: ParcelFileDescriptor?, titulo: String): Trabajo {
        val t = Trabajo(UUID.randomUUID().toString().take(8), System.currentTimeMillis() / 1000.0, url, titulo)
        t.opciones = opciones
        t.archivo = archivo
        trabajos[t.id] = t
        cola.put(t)
        Servicio.encender(app)
        return t
    }

    fun traducir(t: Trabajo) {
        t.opciones.put("traducir", true)
        t.aviso = null
        t.paso = "En espera"
        t.avance = null
        t.estado = "en_cola"
        cola.put(t)
        Servicio.encender(app)
    }

    private fun guardar(t: Trabajo) {
        val j = t.resumen().put("estado", "listo").put("segmentos", Trabajo.lista(t.segmentos))
            .put("traduccion", Trabajo.lista(t.traduccion))
        File(datos, "${t.id}.json").writeText(j.toString())
    }

    private fun alEspanol(t: Trabajo) {
        try {
            t.traduccion = Traductor.traducir(t.segmentos, t.idioma) { paso, avance -> avisar(t, paso, avance) }
        } catch (e: Cancelado) {
            throw e
        } catch (e: SinTraduccion) {
            t.aviso = e.message
        } catch (e: Exception) {
            Log.e("Transcriptor", "Traducción", e)
            t.aviso = "Falló la traducción. Te dejo el texto original."
        }
    }

    fun borrar(id: String) {
        val t = trabajos.remove(id) ?: return
        t.cancelar = true
        if (t.estado == "en_proceso") {
            Whisper.cancelar(true)
            YoutubeDL.getInstance().destroyProcessById(id)
        }
        File(datos, "$id.json").delete()
    }

    private fun procesar(t: Trabajo) {
        val carpeta = File(app.cacheDir, "trabajo").apply { deleteRecursively(); mkdirs() }
        try {
            Whisper.cancelar(false)
            t.estado = "en_proceso"
            revisar(t)
            if (t.segmentos.isEmpty()) {
                val fd = t.archivo
                if (fd != null) transcribir(t, carpeta) { it.setDataSource(fd.fileDescriptor) }
                else procesarLink(t, carpeta)
                revisar(t)
                guardar(t) // antes de traducir: si se cierra la app, no se pierde
            }
            if (t.opciones.optBoolean("traducir") && t.idioma != "es") {
                alEspanol(t)
                guardar(t)
            }
            t.estado = "listo"
            if (t.cancelar) File(datos, "${t.id}.json").delete()
        } catch (e: Throwable) {
            if (!t.cancelar) {
                Log.e("Transcriptor", "Falló ${t.id}", e)
                t.error = when (e) {
                    is ErrorClaro -> e.message
                    is OutOfMemoryError -> "Al teléfono no le alcanzó la memoria. Elige una precisión más rápida."
                    else -> "Algo falló: ${e.message ?: e.javaClass.simpleName}"
                }
                t.estado = "error"
            }
        } finally {
            t.archivo?.close()
            carpeta.deleteRecursively()
            if (!t.cancelar) Servicio.avisarFin(app, t)
        }
    }

    private fun revisar(t: Trabajo) {
        if (t.cancelar) throw Cancelado()
    }

    private fun avisar(t: Trabajo, paso: String, avance: Float?) {
        revisar(t)
        t.paso = paso
        t.avance = avance
    }

    // --- Descarga ---

    private fun actualizarDescargador(t: Trabajo, siPasaron: Long): Boolean {
        val prefs = app.getSharedPreferences("motor", Context.MODE_PRIVATE)
        if (System.currentTimeMillis() - prefs.getLong("actualizado", 0) < siPasaron) return false
        avisar(t, "Actualizando el descargador", null)
        return try {
            YoutubeDL.getInstance().updateYoutubeDL(app, YoutubeDL.UpdateChannel._STABLE)
            prefs.edit().putLong("actualizado", System.currentTimeMillis()).apply()
            true
        } catch (e: Exception) {
            Log.w("Transcriptor", "No se actualizó yt-dlp", e)
            false
        }
    }

    private fun ytdlp(t: Trabajo, pedido: YoutubeDLRequest, avance: (Float) -> Unit = {}): String {
        revisar(t)
        pedido.addOption("-f", "bestaudio/best")
        pedido.addOption("--fixup", "never") // corregir el contenedor requiere ffmpeg y no hace falta
        pedido.addOption("--socket-timeout", 30)
        t.url?.let { galletas(it) }?.let { pedido.addOption("--cookies", it.path) }
        return YoutubeDL.getInstance().execute(pedido, t.id) { p, _, _ -> avance(p) }.out
    }

    /** Sesión iniciada desde la app (ver SesionActivity), en el formato que lee yt-dlp. */
    private fun galletas(url: String): File? {
        val sitio = listOf("instagram.com", "tiktok.com").firstOrNull { it in url } ?: return null
        val crudas = CookieManager.getInstance().getCookie("https://www.$sitio/") ?: return null
        if ("sessionid=" !in crudas) return null
        val lineas = crudas.split("; ").filter { "=" in it }.joinToString("\n") {
            ".$sitio\tTRUE\t/\tTRUE\t2147483647\t${it.substringBefore("=")}\t${it.substringAfter("=")}"
        }
        return File(app.cacheDir, "trabajo/galletas.txt").apply {
            writeText("# Netscape HTTP Cookie File\n$lineas\n")
        }
    }

    private fun procesarLink(t: Trabajo, carpeta: File) {
        avisar(t, "Buscando el video", null)
        if (!ytdlpListo) {
            YoutubeDL.getInstance().init(app)
            ytdlpListo = true
        }
        actualizarDescargador(t, DIA)

        fun buscar(): String {
            avisar(t, "Buscando el video", null)
            return ytdlp(t, YoutubeDLRequest(t.url!!).addOption("--no-playlist").addOption("--playlist-items", "1").addOption("-J"))
        }
        try {
            val salida = try {
                buscar()
            } catch (e: YoutubeDLException) {
                // Lo más común es que el sitio haya cambiado: actualizar y probar otra vez.
                if (!actualizarDescargador(t, DIA / 24)) throw e
                buscar()
            }
            var info = JSONObject(salida)
            if (info.has("entries")) info = info.optJSONArray("entries").objetos().firstOrNull()
                ?: throw ErrorClaro("No encontré ningún video en ese link.")
            if (info.optBoolean("is_live")) throw ErrorClaro("Es una transmisión en vivo. Transcríbela cuando haya terminado.")
            t.titulo = info.texto("title") ?: t.titulo
            t.autor = info.texto("uploader") ?: info.texto("channel") ?: ""
            t.duracion = info.optDouble("duration").takeIf { !it.isNaN() }

            if (t.opciones.optBoolean("subtitulos")) {
                Texto.elegirSubtitulos(info, t.opciones.texto("idioma"))?.let { (idioma, url) ->
                    avisar(t, "Leyendo subtítulos", null)
                    val s = try {
                        Texto.deJson3(JSONObject(URL(url).readText()))
                    } catch (e: Exception) {
                        emptyList() // sin subtítulos útiles: se transcribe el audio
                    }
                    if (s.isNotEmpty()) {
                        t.segmentos = s
                        t.idioma = idioma
                        t.fuente = "subtítulos de YouTube"
                        return
                    }
                }
            }

            avisar(t, "Descargando audio", null)
            val ficha = File(carpeta, "info.json").apply { writeText(info.toString()) }
            ytdlp(
                t,
                YoutubeDLRequest(emptyList<String>()).addOption("--load-info-json", ficha.path)
                    .addOption("-o", "${carpeta.path}/audio.%(ext)s"),
            ) { p ->
                if (!t.cancelar) {
                    t.paso = "Descargando audio"
                    t.avance = if (p >= 0) (p / 100).coerceAtMost(1f) else null
                }
            }
        } catch (e: YoutubeDLException) {
            revisar(t)
            Log.w("Transcriptor", "yt-dlp", e)
            val error = (e.message ?: "").lines().lastOrNull { "ERROR" in it } ?: e.message ?: ""
            throw ErrorClaro(Texto.explicarError(error))
        }
        val audio = carpeta.listFiles()?.firstOrNull { it.name.startsWith("audio.") && it.extension != "part" }
            ?: throw ErrorClaro("El sitio no entregó ningún audio para ese link.")
        transcribir(t, carpeta) { it.setDataSource(audio.path) }
    }

    // --- Transcripción ---

    private fun modelo(t: Trabajo, nombre: String): Long {
        cargado?.let { (n, ctx) -> if (n == nombre) return ctx }
        val m = MODELOS.getValue(nombre)
        val destino = File(app.filesDir, "modelos/${m.archivo}")
        if (!destino.exists()) {
            destino.parentFile!!.mkdirs()
            bajarModelo(t, m, destino)
        }
        cargado?.let { Whisper.liberar(it.second) }
        cargado = null
        avisar(t, "Preparando el modelo", null)
        val ctx = Whisper.cargar(app.applicationInfo.nativeLibraryDir, destino.path)
        if (ctx == 0L) throw ErrorClaro("No pude cargar el modelo. Puede faltar memoria: elige una precisión más rápida.")
        cargado = nombre to ctx
        return ctx
    }

    private fun bajarModelo(t: Trabajo, m: Modelo, destino: File) {
        val parcial = File(destino.path + ".part")
        try {
            val c = URL("https://huggingface.co/ggerganov/whisper.cpp/resolve/main/${m.archivo}")
                .openConnection() as HttpURLConnection
            c.connectTimeout = 30_000
            c.readTimeout = 30_000
            val total = c.contentLengthLong
            val hash = MessageDigest.getInstance("SHA-256")
            var van = 0L
            c.inputStream.use { entrada ->
                parcial.outputStream().use { salida ->
                    val b = ByteArray(1 shl 16)
                    while (true) {
                        val n = entrada.read(b)
                        if (n < 0) break
                        salida.write(b, 0, n)
                        hash.update(b, 0, n)
                        van += n
                        avisar(t, "Descargando el modelo (solo la primera vez)", if (total > 0) van.toFloat() / total else null)
                    }
                }
            }
            if (hash.digest().joinToString("") { "%02x".format(it) } != m.sha)
                throw ErrorClaro("El modelo se descargó incompleto. Intenta de nuevo.")
            if (!parcial.renameTo(destino)) throw IOException("no se pudo guardar")
        } catch (e: IOException) {
            throw ErrorClaro("No pude descargar el modelo. Revisa tu internet y el espacio libre.")
        } finally {
            parcial.delete()
        }
    }

    private fun transcribir(t: Trabajo, carpeta: File, preparar: (android.media.MediaExtractor) -> Unit) {
        val pcm = File(carpeta, "audio16k")
        Audio.aPcm(preparar, pcm) { avisar(t, "Preparando el audio", it) }
        val total = pcm.length() / 2
        if (t.duracion == null) t.duracion = total.toDouble() / HZ

        val nombre = t.opciones.optString("modelo").takeIf { it in MODELOS } ?: "small"
        val ctx = modelo(t, nombre)
        val vad = File(app.filesDir, "modelos/silero-vad.bin")
        vad.parentFile!!.mkdirs()
        app.assets.open("silero-vad.bin").use { e -> vad.outputStream().use { e.copyTo(it) } }

        val hilos = Runtime.getRuntime().availableProcessors().coerceIn(1, 4)
        val salida = mutableListOf<Segmento>()
        var idioma = t.opciones.texto("idioma")
        avisar(t, "Transcribiendo", 0f)
        RandomAccessFile(pcm, "r").use { f ->
            var desde = 0L
            while (desde < total) {
                var audio = Audio.leer(f, desde, minOf(TRAMO.toLong(), total - desde).toInt())
                if (desde + audio.size < total) audio = audio.copyOf(Audio.corte(audio))
                val base = desde.toDouble() / HZ
                val detectado = Whisper.transcribir(ctx, audio, idioma, vad.path, hilos, object : Whisper.Escucha {
                    override fun progreso(porcentaje: Int) {
                        t.avance = ((desde + audio.size * (porcentaje / 100.0)) / total).toFloat().coerceIn(0f, 1f)
                    }

                    override fun segmento(inicio: Long, fin: Long, texto: ByteArray) {
                        val limpio = String(texto, Charsets.UTF_8).trim()
                        if (limpio.isNotEmpty()) salida += Segmento(base + inicio / 100.0, base + fin / 100.0, limpio)
                    }
                })
                revisar(t)
                if (detectado == null) throw ErrorClaro("La transcripción falló. Prueba con otra precisión.")
                if (detectado.isNotEmpty()) idioma = detectado
                desde += audio.size
            }
        }
        if (salida.isEmpty()) throw ErrorClaro("No detecté voz en el audio. Puede que solo tenga música.")
        t.segmentos = salida
        t.idioma = idioma
        t.fuente = "Whisper $nombre"
    }
}
