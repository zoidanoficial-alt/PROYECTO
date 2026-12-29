package com.mimensajero.puente

import android.Manifest
import android.content.Context
import android.content.pm.PackageManager
import android.provider.ContactsContract.CommonDataKinds.Phone
import android.provider.ContactsContract.Data
import android.telephony.PhoneNumberUtils
import android.telephony.TelephonyManager
import java.text.Normalizer
import java.util.Locale

/** [id] es la fila de la agenda: el número nunca sale del teléfono. */
data class Contacto(val id: String, val nombre: String, val numero: String)

class Contactos(private val contexto: Context) {
    fun permitido() =
        contexto.checkSelfPermission(Manifest.permission.READ_CONTACTS) == PackageManager.PERMISSION_GRANTED

    fun buscar(dicho: String): List<Contacto> =
        if (permitido()) Nombres.buscar(todos(), dicho).distinctBy { it.numero }.take(5) else emptyList()

    fun porId(id: String): Contacto? = if (permitido()) todos().find { it.id == id } else null

    /** Los que WhatsApp marcó como suyos o, si no hay, todos los que tienen número. */
    private fun todos(): List<Contacto> = deWhatsApp().ifEmpty { conNumero() }

    private fun deWhatsApp(): List<Contacto> = consultar(
        Data.CONTENT_URI, arrayOf(Data._ID, Data.DISPLAY_NAME, Data.DATA1),
        "${Data.MIMETYPE} IN (?, ?)", TIPOS,
    ) { it[2]?.let(JID::matchEntire)?.groupValues?.get(1) }

    private fun conNumero(): List<Contacto> = consultar(
        Phone.CONTENT_URI, arrayOf(Phone._ID, Phone.DISPLAY_NAME, Phone.NORMALIZED_NUMBER, Phone.NUMBER), null, null,
    ) { (it[2] ?: PhoneNumberUtils.formatNumberToE164(it[3], pais))?.filter(Char::isDigit) }

    private val pais by lazy {
        val t = contexto.getSystemService(TelephonyManager::class.java)
        (t?.simCountryIso?.ifEmpty { null } ?: Locale.getDefault().country).uppercase(Locale.ROOT)
    }

    private fun consultar(
        uri: android.net.Uri, columnas: Array<String>, filtro: String?, valores: Array<String>?,
        numero: (List<String?>) -> String?,
    ): List<Contacto> = buildList {
        contexto.contentResolver.query(uri, columnas, filtro, valores, null)?.use { c ->
            while (c.moveToNext()) {
                val fila = columnas.indices.map(c::getString)
                val n = numero(fila)
                if (!n.isNullOrEmpty() && !fila[1].isNullOrBlank()) add(Contacto(fila[0]!!, fila[1]!!, n))
            }
        }
    }

    private companion object {
        val TIPOS = arrayOf(
            "vnd.android.cursor.item/vnd.com.whatsapp.profile",
            "vnd.android.cursor.item/vnd.com.whatsapp.w4b.profile",
        )
        val JID = Regex("""(\d{8,15})@s\.whatsapp\.net""")
    }
}

/** La misma regla que buscarEn en src/contactos.js: exacto, por palabra o parecido. */
object Nombres {
    private val MARCAS = Regex("\\p{M}+")
    private val SIGNOS = Regex("[^\\p{L}\\p{N}]+")

    fun normalizar(t: String) = Normalizer.normalize(t, Normalizer.Form.NFD)
        .replace(MARCAS, "").lowercase(Locale.ROOT).replace(SIGNOS, " ").trim()

    fun buscar(lista: List<Contacto>, dicho: String): List<Contacto> {
        val q = normalizar(dicho).replace(Regex("^(a|para) "), "").replace(Regex("^mi (?=.)"), "")
        if (q.isEmpty()) return emptyList()
        val claves = lista.map { it to normalizar(it.nombre) }.filter { it.second.isNotEmpty() }
        fun los(cumple: (String) -> Boolean) = claves.filter { cumple(it.second) }.map { it.first }
        return los { it == q }
            .ifEmpty { los { " $it ".contains(" $q ") || " $q ".contains(" $it ") } }
            .ifEmpty { los { suenaIgual(q, it) } }
    }

    private fun sonido(t: String) = t
        .replace("ch", "x").replace("h", "").replace(Regex("ll|y"), "i").replace("qu", "k")
        .replace(Regex("c(?=[ei])|z"), "s").replace("c", "k").replace("v", "b")
        .replace(Regex("g(?=[ei])"), "j").replace(Regex("(.)\\1+"), "$1")

    private fun suenaIgual(dicho: String, clave: String): Boolean {
        val palabras = sonido(clave).split(' ')
        return sonido(dicho).split(' ').all { d ->
            val margen = if (d.length >= 8) 2 else if (d.length >= 5) 1 else 0
            palabras.any { distancia(d, it) <= margen }
        }
    }

    private fun distancia(a: String, b: String): Int {
        var fila = IntArray(b.length + 1) { it }
        for (i in 1..a.length) {
            val nueva = IntArray(b.length + 1)
            nueva[0] = i
            for (j in 1..b.length) {
                nueva[j] = minOf(fila[j] + 1, nueva[j - 1] + 1, fila[j - 1] + if (a[i - 1] == b[j - 1]) 0 else 1)
            }
            fila = nueva
        }
        return fila[b.length]
    }
}
