package com.midinero.app

import android.Manifest
import android.annotation.SuppressLint
import android.app.Activity
import android.app.AlertDialog
import android.content.ActivityNotFoundException
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.text.InputType
import android.view.Gravity
import android.view.View
import android.webkit.JavascriptInterface
import android.webkit.WebResourceError
import android.webkit.WebResourceRequest
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.Button
import android.widget.EditText
import android.widget.FrameLayout
import android.widget.LinearLayout
import android.widget.TextView
import android.widget.Toast

/** Muestra la misma página de la libreta, ya conectada. */
class MainActivity : Activity() {
    private lateinit var marco: FrameLayout
    private var web: WebView? = null
    private var porGuardar: String? = null
    private val ajustes by lazy { Ajustes(this) }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        marco = FrameLayout(this).apply {
            fitsSystemWindows = true
            setBackgroundColor(getColor(R.color.fondo))
        }
        setContentView(marco)
        mostrar()
        if (savedInstanceState == null) atender(intent)
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        atender(intent)
    }

    private fun atender(intent: Intent?) {
        if (intent?.action == Intent.ACTION_VIEW) intent.dataString?.let(::vincular)
    }

    override fun onDestroy() {
        web?.destroy()
        super.onDestroy()
    }

    private fun mostrar() {
        web?.let { marco.removeView(it); it.destroy() }
        web = null
        marco.removeAllViews()
        RevisarPagos.programar(this)
        val v = ajustes.vinculo ?: return pedirEnlace()
        pagina(v)
        if (Build.VERSION.SDK_INT >= 33 &&
            checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED
        ) {
            requestPermissions(arrayOf(Manifest.permission.POST_NOTIFICATIONS), 1)
        }
    }

    // --- Página ---------------------------------------------------------------

    @SuppressLint("SetJavaScriptEnabled")
    private fun pagina(v: Vinculo) {
        web = WebView(this).apply {
            setBackgroundColor(getColor(R.color.fondo))
            settings.javaScriptEnabled = true
            settings.domStorageEnabled = true
            // Con la letra del sistema muy grande no cabían las cifras; se respeta hasta cierto punto.
            settings.textZoom = settings.textZoom.coerceAtMost(LETRA_MAX)
            settings.allowFileAccess = false
            settings.allowContentAccess = false
            addJavascriptInterface(Puente(), "Android")
            webViewClient = object : WebViewClient() {
                // El puente solo existe para la libreta: nada más se abre aquí dentro.
                override fun shouldOverrideUrlLoading(vista: WebView, r: WebResourceRequest): Boolean {
                    if (r.url.toString().startsWith("${v.base}/")) return false
                    if (r.url.scheme == "https") abrir(Intent(Intent.ACTION_VIEW, r.url))
                    return true
                }

                override fun onReceivedError(vista: WebView, r: WebResourceRequest, e: WebResourceError) {
                    if (r.isForMainFrame) vista.post { sinConexion() }
                }
            }
            loadUrl("${v.base}/#${v.clave}")
        }
        marco.addView(web)
    }

    private inner class Puente {
        @JavascriptInterface
        fun guardar(nombre: String, texto: String) = runOnUiThread {
            porGuardar = texto
            try {
                @Suppress("DEPRECATION")
                startActivityForResult(
                    Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("text/csv")
                        .putExtra(Intent.EXTRA_TITLE, nombre),
                    GUARDAR,
                )
            } catch (_: ActivityNotFoundException) {
                decir("Este teléfono no tiene dónde guardarlo")
            }
        }

        @JavascriptInterface
        fun olvidar() = runOnUiThread {
            ajustes.vinculo = null
            mostrar()
        }
    }

    @Deprecated("Sin androidx no hay otra forma")
    override fun onActivityResult(pedido: Int, resultado: Int, datos: Intent?) {
        val texto = porGuardar
        porGuardar = null
        val destino = datos?.data
        if (pedido != GUARDAR || resultado != RESULT_OK || destino == null || texto == null) return
        try {
            contentResolver.openOutputStream(destino)!!.use { it.write(texto.toByteArray()) }
            decir("Guardado")
        } catch (_: Exception) {
            decir("No se pudo guardar")
        }
    }

    /** Atrás cierra primero la ventana abierta en la página. */
    @Deprecated("El gesto nuevo está apagado en el manifiesto")
    override fun onBackPressed() {
        val w = web ?: return finish()
        w.evaluateJavascript("(d => d && d.open ? (d.close(), true) : false)(document.getElementById('dialogo'))") {
            if (it != "true") moveTaskToBack(true)
        }
    }

    // --- Pantallas propias ------------------------------------------------------

    private fun columna(vararg vistas: View) {
        val margen = (24 * resources.displayMetrics.density).toInt()
        marco.removeAllViews()
        marco.addView(LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            gravity = Gravity.CENTER_VERTICAL
            setPadding(margen, margen, margen, margen)
            vistas.forEach {
                addView(it, LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT).apply { bottomMargin = margen / 2 })
            }
        })
    }

    private fun texto(t: String, sp: Float) = TextView(this).apply { text = t; textSize = sp }
    private fun boton(t: String, f: () -> Unit) = Button(this).apply { text = t; isAllCaps = false; setOnClickListener { f() } }

    private fun pedirEnlace() {
        val campo = EditText(this).apply {
            hint = "https://…"
            contentDescription = "Enlace de tu libreta"
            inputType = InputType.TYPE_CLASS_TEXT or InputType.TYPE_TEXT_VARIATION_URI
        }
        columna(
            texto("Conecta tu libreta", 26f),
            texto(
                "1. En tu computadora abre tu página de finanzas.\n" +
                    "2. Entra a Ajustes y toca Conectar otro aparato.\n" +
                    "3. Escanea el código con la cámara de este teléfono y abre el enlace.\n" +
                    "4. Toca Abrir en la app.",
                17f,
            ),
            texto("También puedes pegar aquí el enlace:", 15f),
            campo,
            boton("Conectar") { vincular(campo.text.toString()) },
        )
    }

    private fun sinConexion() {
        web?.destroy()
        web = null
        columna(texto("Sin conexión", 26f), texto("Revisa tu internet e inténtalo otra vez.", 17f), boton("Reintentar") { mostrar() })
    }

    /** Siempre confirma: cualquier página podría abrir la app con un enlace ajeno. */
    private fun vincular(enlace: String) {
        val v = Vinculo.leer(enlace) ?: return decir("Ese enlace no es válido")
        if (v == ajustes.vinculo) return
        AlertDialog.Builder(this)
            .setTitle("¿Conectar con esta libreta?")
            .setMessage("${v.servidor}\n\nAhí se guardará lo que anotes. Acepta solo si es la tuya.")
            .setPositiveButton("Conectar") { _, _ ->
                ajustes.vinculo = v
                mostrar()
            }
            .setNegativeButton("Cancelar", null)
            .show()
    }

    private fun abrir(i: Intent) = try {
        startActivity(i)
    } catch (_: ActivityNotFoundException) {
        decir("No hay con qué abrirlo")
    }

    private fun decir(t: String) = Toast.makeText(this, t, Toast.LENGTH_LONG).show()

    private companion object {
        const val GUARDAR = 2
        const val LETRA_MAX = 110
    }
}
