package com.midinero.app

import android.content.Context
import android.net.Uri

/** Dirección de la libreta y su clave. */
data class Vinculo(val base: String, val clave: String) {
    val servidor get() = base.removePrefix("https://")

    companion object {
        private val ENLACE = Regex("""(https://[A-Za-z0-9.-]+(?::\d{1,5})?)/?#([A-Za-z0-9_-]{32,64})""")

        /** Acepta el enlace de la página, o el que abre la app con ese enlace dentro. */
        fun leer(texto: String): Vinculo? {
            val limpio = texto.trim()
            val enlace = if (limpio.startsWith("midinero://vincular?")) Uri.parse(limpio).getQueryParameter("enlace") else limpio
            return enlace?.let(ENLACE::matchEntire)?.destructured?.let { (base, clave) -> Vinculo(base.lowercase(), clave) }
        }
    }
}

class Ajustes(contexto: Context) {
    private val caja = contexto.getSharedPreferences("ajustes", Context.MODE_PRIVATE)

    var vinculo: Vinculo?
        get() = caja.getString("base", null)?.let { b -> caja.getString("clave", null)?.let { Vinculo(b, it) } }
        set(v) = caja.edit().putString("base", v?.base).putString("clave", v?.clave).apply()

    /** Día en que se avisó por última vez de cada pago. */
    fun avisado(pago: String): String? = caja.getString("aviso:$pago", null)

    fun marcarAvisados(pagos: List<String>, dia: String) {
        val e = caja.edit()
        caja.all.keys.filter { it.startsWith("aviso:") && it.removePrefix("aviso:") !in pagos }.forEach(e::remove)
        pagos.forEach { e.putString("aviso:$it", dia) }
        e.apply()
    }
}
