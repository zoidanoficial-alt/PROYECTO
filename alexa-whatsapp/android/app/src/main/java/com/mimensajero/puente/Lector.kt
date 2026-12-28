package com.mimensajero.puente

import android.app.Notification
import android.app.PendingIntent
import android.app.RemoteInput
import android.content.Context
import android.content.Intent
import android.os.Bundle
import android.service.notification.StatusBarNotification
import androidx.core.app.NotificationCompat
import java.security.MessageDigest

data class Mensaje(val id: String, val texto: String)

/** El botón "Responder" de una notificación. */
class Respuesta(private val accion: PendingIntent, private val campos: Array<RemoteInput>) {
    fun enviar(contexto: Context, texto: String) {
        val datos = Bundle()
        campos.filter { it.allowFreeFormInput }.forEach { datos.putCharSequence(it.resultKey, texto) }
        val intent = Intent().addFlags(Intent.FLAG_RECEIVER_FOREGROUND)
        RemoteInput.addResultsToIntent(campos, intent, datos)
        accion.send(contexto, 0, intent)
    }
}

data class Conversacion(
    val chat: String,
    val nombre: String,
    val grupo: Boolean,
    val mensajes: List<Mensaje>,
    val respuesta: Respuesta,
)

/** Convierte una notificación de WhatsApp en mensajes. */
object Lector {
    val PAQUETES = setOf("com.whatsapp", "com.whatsapp.w4b")
    private val CONTADOR = Regex("""\s*\(\d+ [^)]*\)$""")

    /** Identificador opaco: así el número de teléfono no sale del aparato. */
    fun idChat(sbn: StatusBarNotification): String {
        val n = sbn.notification
        return huella(sbn.packageName, n.shortcutId ?: sbn.tag ?: titulo(n))
    }

    /** Si la descarta, cuenta el motivo a [omitir]. */
    fun leer(sbn: StatusBarNotification, omitir: (String) -> Unit = {}): Conversacion? {
        if (sbn.packageName !in PAQUETES) return null
        val n = sbn.notification
        if (n.flags and Notification.FLAG_GROUP_SUMMARY != 0) return null
        // Sin botón de responder es una llamada, una copia de seguridad, etc.
        val respuesta = respuestaDe(n)
        if (respuesta == null) {
            omitir("sin botón Responder (${n.actions?.size ?: 0} botones)")
            return null
        }
        val chat = idChat(sbn)

        val estilo = NotificationCompat.MessagingStyle.extractMessagingStyleFromNotification(n)
        if (estilo == null || estilo.messages.isEmpty()) {
            val texto = n.extras.getCharSequence(Notification.EXTRA_TEXT)?.toString()?.trim()
            if (texto.isNullOrEmpty()) {
                omitir("sin texto")
                return null
            }
            val id = huella(chat, sbn.postTime.toString(), texto)
            return Conversacion(chat, titulo(n), false, listOf(Mensaje(id, texto)), respuesta)
        }

        val yo = estilo.user
        // Lo que tú respondiste aparece sin autor o con tu propia ficha.
        val conTexto = estilo.messages.filter { !it.text.isNullOrBlank() }
        var ajenos = conTexto.filter { m ->
            val p = m.person
            p != null && !(p.key != null && p.key == yo.key && p.name?.toString() == yo.name?.toString())
        }
        // En un chat directo sin ningún autor, el título dice quién escribe (salvo que seas tú).
        val deOtro = !estilo.isGroupConversation && titulo(n) != yo.name?.toString()
        if (ajenos.isEmpty() && deOtro && conTexto.all { it.person == null }) ajenos = conTexto
        val ultimo = ajenos.lastOrNull()
        if (ultimo == null) {
            omitir("sin mensajes de otra persona (${estilo.messages.size} en total, ${conTexto.size} con texto)")
            return null
        }
        val grupo = estilo.isGroupConversation
        val autor = ultimo.person?.name?.toString()
        val nombre = if (grupo) {
            val nombreGrupo = (estilo.conversationTitle?.toString() ?: titulo(n)).replace(CONTADOR, "")
            "${autor ?: "alguien"} en el grupo $nombreGrupo"
        } else {
            autor ?: titulo(n)
        }
        val mensajes = ajenos.map { m ->
            val texto = m.text.toString().trim()
            Mensaje(huella(chat, m.timestamp.toString(), m.person?.name.toString(), texto), texto)
        }
        return Conversacion(chat, nombre, grupo, mensajes, respuesta)
    }

    private fun titulo(n: Notification) =
        n.extras.getCharSequence(Notification.EXTRA_TITLE)?.toString()?.replace(CONTADOR, "") ?: "alguien"

    private fun respuestaDe(n: Notification): Respuesta? {
        val acciones = n.actions.orEmpty().toList() + Notification.WearableExtender(n).actions
        for (a in acciones) {
            val campos = a.remoteInputs ?: continue
            if (campos.any { it.allowFreeFormInput }) return Respuesta(a.actionIntent ?: continue, campos)
        }
        return null
    }

    private fun huella(vararg partes: String): String =
        MessageDigest.getInstance("SHA-256")
            .digest(partes.joinToString("\u0000").toByteArray())
            .take(16).joinToString("") { "%02x".format(it) }
}
