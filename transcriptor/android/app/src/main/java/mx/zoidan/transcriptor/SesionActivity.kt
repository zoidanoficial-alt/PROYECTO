package mx.zoidan.transcriptor

import android.annotation.SuppressLint
import android.app.Activity
import android.os.Bundle
import android.webkit.CookieManager
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.Toast

/** Abre la página oficial para iniciar sesión. La contraseña va al sitio; la app solo usa la sesión. */
class SesionActivity : Activity() {
    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(estado: Bundle?) {
        super.onCreate(estado)
        val (sitio, entrada) = when (intent.getStringExtra("sitio")) {
            "tiktok" -> "https://www.tiktok.com/" to "https://www.tiktok.com/login"
            else -> "https://www.instagram.com/" to "https://www.instagram.com/accounts/login/"
        }
        val galletas = CookieManager.getInstance()
        fun dentro() = galletas.getCookie(sitio)?.contains("sessionid=") == true
        if (dentro()) {
            Toast.makeText(this, "Ya tienes la sesión iniciada", Toast.LENGTH_SHORT).show()
            finish()
            return
        }
        val web = WebView(this)
        web.settings.javaScriptEnabled = true
        web.settings.domStorageEnabled = true
        web.webViewClient = object : WebViewClient() {
            override fun doUpdateVisitedHistory(v: WebView, url: String, recarga: Boolean) {
                if (dentro() && !isFinishing) {
                    galletas.flush()
                    Toast.makeText(this@SesionActivity, "Sesión lista", Toast.LENGTH_SHORT).show()
                    finish()
                }
            }
        }
        setContentView(web)
        web.loadUrl(entrada)
    }
}
