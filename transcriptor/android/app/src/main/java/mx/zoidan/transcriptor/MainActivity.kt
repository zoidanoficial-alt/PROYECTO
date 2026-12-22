package mx.zoidan.transcriptor

import android.Manifest
import android.annotation.SuppressLint
import android.app.Activity
import android.content.ActivityNotFoundException
import android.content.ClipData
import android.content.ClipboardManager
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.provider.OpenableColumns
import android.webkit.JavascriptInterface
import android.webkit.RenderProcessGoneDetail
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.Toast
import org.json.JSONArray
import org.json.JSONObject

private const val ELEGIR = 1
private const val GUARDAR = 2

class MainActivity : Activity() {
    private lateinit var web: WebView
    private var cargada = false
    private val porEjecutar = mutableListOf<String>()
    @Volatile private var clip: Uri? = null
    private var porGuardar: ByteArray? = null

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(estado: Bundle?) {
        super.onCreate(estado)
        Motor.iniciar(this)
        web = WebView(this)
        web.settings.javaScriptEnabled = true
        web.settings.domStorageEnabled = true
        web.webChromeClient = WebChromeClient()
        web.webViewClient = object : WebViewClient() {
            // Solo la pantalla propia vive aquí; los demás links van a su app o al navegador.
            override fun shouldOverrideUrlLoading(v: WebView, r: WebResourceRequest): Boolean {
                abrir(Intent(Intent.ACTION_VIEW, r.url))
                return true
            }

            override fun onPageFinished(v: WebView, url: String) {
                cargada = true
                porEjecutar.forEach { v.evaluateJavascript(it, null) }
                porEjecutar.clear()
            }

            // Con poca memoria Android cierra el proceso que dibuja la página. Sin esto cerraría
            // toda la app, y con ella la transcripción en curso.
            override fun onRenderProcessGone(v: WebView, d: RenderProcessGoneDetail): Boolean {
                recreate()
                return true
            }
        }
        web.addJavascriptInterface(Puente(), "Movil")
        setContentView(web)
        web.loadUrl("file:///android_asset/index.html")
        if (Build.VERSION.SDK_INT >= 33) requestPermissions(arrayOf(Manifest.permission.POST_NOTIFICATIONS), 0)
        // Al volver desde Recientes, Android repite el último "Compartir": no transcribirlo dos veces.
        if (estado == null && intent.flags and Intent.FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY == 0) recibir(intent)
    }

    override fun onNewIntent(i: Intent) {
        super.onNewIntent(i)
        recibir(i)
    }

    override fun onStart() { super.onStart(); visible = true }
    override fun onStop() { visible = false; super.onStop() }

    override fun onDestroy() {
        web.destroy()
        super.onDestroy()
    }

    private fun js(codigo: String) {
        if (cargada) web.evaluateJavascript(codigo, null) else porEjecutar += codigo
    }

    private fun recibir(i: Intent) {
        if (i.action != Intent.ACTION_SEND) return
        @Suppress("DEPRECATION") val uri = i.getParcelableExtra<Uri>(Intent.EXTRA_STREAM)
        val texto = i.getStringExtra(Intent.EXTRA_TEXT)
        if (uri != null) usarClip(uri)
        else if (texto != null) js("recibirLink(${JSONObject.quote(texto)})")
    }

    private fun usarClip(uri: Uri) {
        if (uri.scheme != "content") return
        clip = uri
        js("recibirArchivo()")
    }

    private fun abrir(i: Intent, codigo: Int? = null) {
        try {
            if (codigo == null) startActivity(i) else startActivityForResult(i, codigo)
        } catch (e: ActivityNotFoundException) {
            Toast.makeText(this, "No hay una app para abrir esto", Toast.LENGTH_SHORT).show()
        }
    }

    @Deprecated("Deprecated in Java")
    override fun onActivityResult(codigo: Int, r: Int, d: Intent?) {
        val uri = d?.data ?: return
        if (r != RESULT_OK) return
        if (codigo == ELEGIR) usarClip(uri)
        if (codigo == GUARDAR) {
            val mensaje = try {
                val contenido = porGuardar!! // null si Android reinició la app con el selector abierto
                contentResolver.openOutputStream(uri, "wt")!!.use { it.write(contenido) }
                "Guardado"
            } catch (e: Exception) {
                "No se pudo guardar"
            }
            Toast.makeText(this, mensaje, Toast.LENGTH_SHORT).show()
        }
    }

    private fun nombre(uri: Uri): String = try {
        contentResolver.query(uri, arrayOf(OpenableColumns.DISPLAY_NAME), null, null, null)
            ?.use { if (it.moveToFirst()) it.getString(0) else null }
    } catch (e: Exception) {
        null
    } ?: "Clip"

    /** Lo que la pantalla (web/index.html) puede pedirle al teléfono. */
    private inner class Puente {
        private fun error(m: String) = JSONObject().put("error", m).toString()

        @JavascriptInterface
        fun listar(): String = JSONArray(Motor.todos().map { it.resumen() }).toString()

        @JavascriptInterface
        fun ver(id: String): String {
            val t = Motor.ver(id) ?: return error("Esa transcripción ya no existe.")
            return t.resumen().put("parrafos", Trabajo.lista(Texto.parrafos(t.segmentos)))
                .put("parrafos_es", Trabajo.lista(Texto.parrafos(t.traduccion))).toString()
        }

        @JavascriptInterface
        fun crear(cuerpo: String): String {
            val d = JSONObject(cuerpo)
            if (d.optBoolean("archivo")) {
                val uri = clip ?: return error("Elige un video.")
                clip = null
                val fd = try {
                    contentResolver.openFileDescriptor(uri, "r")
                } catch (e: Exception) {
                    null
                } ?: return error("No pude abrir ese archivo.")
                return Motor.agregar(d, null, fd, nombre(uri)).resumen().toString()
            }
            val url = Texto.buscarLink(d.optString("url"))
                ?: return error("Eso no parece un link. Pega la dirección completa del video.")
            return Motor.agregar(d, url, null, url).resumen().toString()
        }

        @JavascriptInterface
        fun traducir(id: String): String {
            val t = Motor.ver(id) ?: return error("Esa transcripción ya no existe.")
            if (t.estado != "listo") return error("Espera a que termine la transcripción.")
            Motor.traducir(t)
            return t.resumen().toString()
        }

        private fun enEspanol(t: Trabajo, version: String) = version == "es" && t.traduccion.isNotEmpty()

        private fun elegidos(t: Trabajo, version: String) = if (enEspanol(t, version)) t.traduccion else t.segmentos

        @JavascriptInterface
        fun borrar(id: String): String { Motor.borrar(id); return "{}" }

        @JavascriptInterface
        fun elegirArchivo() = runOnUiThread {
            abrir(
                Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("*/*")
                    .putExtra(Intent.EXTRA_MIME_TYPES, arrayOf("video/*", "audio/*")),
                ELEGIR,
            )
        }

        @JavascriptInterface
        fun guardar(id: String, ext: String, tiempos: Boolean, version: String) = runOnUiThread {
            val t = Motor.ver(id) ?: return@runOnUiThread
            val segmentos = elegidos(t, version)
            val es = enEspanol(t, version)
            porGuardar = when (ext) {
                "pdf" -> {
                    val detalle = listOfNotNull(
                        t.autor.ifEmpty { null }, t.duracion?.let { Texto.reloj(it) }, if (es) "Traducido al español" else null,
                    ).joinToString(", ")
                    Pdf.crear(t.titulo, listOfNotNull(detalle.ifEmpty { null }, t.url).joinToString("\n"), segmentos, tiempos)
                }
                "srt" -> Texto.aSrt(segmentos).toByteArray()
                else -> Texto.aTxt(segmentos, tiempos).toByteArray()
            }
            val nombre = t.titulo.replace(Regex("[^\\p{L}\\p{N} ._-]+"), "").trim(' ', '.').take(80).ifEmpty { "transcripcion" } +
                if (es) " (español)" else ""
            abrir(
                Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE)
                    .setType(mapOf("srt" to "application/x-subrip", "pdf" to "application/pdf")[ext] ?: "text/plain")
                    .putExtra(Intent.EXTRA_TITLE, "$nombre.$ext"),
                GUARDAR,
            )
        }

        @JavascriptInterface
        fun compartir(id: String, tiempos: Boolean, version: String) = runOnUiThread {
            val t = Motor.ver(id) ?: return@runOnUiThread
            // Un Intent no aguanta más de ~1 MB; para transcripciones enormes está "Bajar TXT".
            val texto = Texto.aTxt(elegidos(t, version), tiempos)
            if (texto.length > 200_000) {
                Toast.makeText(this@MainActivity, "Es muy largo para compartir: usa Bajar TXT", Toast.LENGTH_LONG).show()
                return@runOnUiThread
            }
            abrir(Intent.createChooser(Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT, texto), null))
        }

        @JavascriptInterface
        fun copiar(texto: String) = runOnUiThread {
            getSystemService(ClipboardManager::class.java).setPrimaryClip(ClipData.newPlainText("Transcripción", texto))
        }

        @JavascriptInterface
        fun iniciarSesion(sitio: String) = runOnUiThread {
            abrir(Intent(this@MainActivity, SesionActivity::class.java).putExtra("sitio", sitio))
        }
    }

    companion object {
        @Volatile var visible = false
    }
}
