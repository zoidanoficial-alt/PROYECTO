package com.mimensajero.puente

import android.content.Context
import android.net.Uri

/** Dirección del relevo y la clave que da acceso a él. */
data class Vinculo(val base: String, val clave: String) {
    val servidor: String get() = base.removePrefix("https://")

    // La clave nunca debe acabar en un registro.
    override fun toString() = "Vinculo($base)"

    companion object {
        private val CLAVE = Regex("[A-Za-z0-9_-]{32,128}")

        /** Acepta https://relevo/vincular#clave o mimensajero://vincular?enlace=... */
        fun leer(texto: String): Vinculo? {
            var uri = Uri.parse(texto.trim())
            if (uri.scheme == "mimensajero") {
                uri = Uri.parse(uri.getQueryParameter("enlace") ?: return null)
            }
            val servidor = uri.host ?: return null
            val clave = uri.fragment ?: return null
            if (uri.scheme != "https" || uri.userInfo != null || uri.path != "/vincular") return null
            if (!CLAVE.matches(clave)) return null
            return Vinculo("https://" + servidor + (if (uri.port > 0) ":${uri.port}" else ""), clave)
        }
    }
}

class Ajustes(contexto: Context) {
    private val prefs = contexto.getSharedPreferences("ajustes", Context.MODE_PRIVATE)

    var vinculo: Vinculo?
        get() {
            val base = prefs.getString("base", null) ?: return null
            return Vinculo(base, prefs.getString("clave", null) ?: return null)
        }
        set(v) = prefs.edit().putString("base", v?.base).putString("clave", v?.clave).apply()

    var grupos: Boolean
        get() = prefs.getBoolean("grupos", false)
        set(v) = prefs.edit().putBoolean("grupos", v).apply()
}
