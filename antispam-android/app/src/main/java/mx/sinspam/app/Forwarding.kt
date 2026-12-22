package mx.sinspam.app

import android.content.Intent
import android.net.Uri

/** Códigos GSM estándar del "desvío si está ocupado", que es el que se activa al rechazar una llamada. */
object Forwarding {
    const val DISABLE = "##67#"
    const val QUERY = "*#67#"

    fun enable(number: String): String? {
        val clean = number.filterIndexed { i, c -> c in '0'..'9' || (c == '+' && i == 0) }
        return if (clean.count { it != '+' } >= 7) "**67*$clean#" else null
    }

    /** Abre el marcador con el código escrito; es la persona quien pulsa llamar. */
    fun dialIntent(code: String) = Intent(Intent.ACTION_DIAL, Uri.fromParts("tel", code, null))
}
