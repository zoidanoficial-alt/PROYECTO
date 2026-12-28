package com.mimensajero.puente

import android.app.AlarmManager
import android.app.Notification
import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.net.ConnectivityManager
import android.net.Network
import android.os.SystemClock
import android.service.notification.NotificationListenerService
import android.service.notification.StatusBarNotification

/** Android la mantiene viva mientras tenga permiso para leer notificaciones. */
class Escucha : NotificationListenerService(), Enlace.Telefono {
    private class Activo(val nombre: String, val respuesta: Respuesta)

    private val enlace get() = (application as App).enlace
    private val activos = LinkedHashMap<String, Activo>()
    private val vistos = LinkedHashSet<String>()
    private val respondidos = HashMap<String, Long>()
    private var red: ConnectivityManager.NetworkCallback? = null

    override fun onListenerConnected() {
        activeNotifications.orEmpty().forEach(::procesar)
        enlace.iniciar(this)
        if (red == null) {
            red = object : ConnectivityManager.NetworkCallback() {
                override fun onAvailable(network: Network) { enlace.revisar() }
            }.also { getSystemService(ConnectivityManager::class.java).registerDefaultNetworkCallback(it) }
        }
        Despertador.programar(this)
    }

    override fun onListenerDisconnected() {
        soltar()
        requestRebind(ComponentName(this, Escucha::class.java))
    }

    override fun onDestroy() {
        soltar()
        super.onDestroy()
    }

    private fun soltar() {
        red?.let { getSystemService(ConnectivityManager::class.java).unregisterNetworkCallback(it) }
        red = null
        enlace.detener()
    }

    override fun onNotificationPosted(sbn: StatusBarNotification) = procesar(sbn)

    private fun procesar(sbn: StatusBarNotification) {
        val c = Lector.leer(sbn) ?: return
        if (c.grupo && !Ajustes(this).grupos) return
        val nuevos = synchronized(activos) {
            if (!c.grupo) {
                activos.remove(c.chat)
                activos[c.chat] = Activo(c.nombre, c.respuesta)
                if (activos.size > MAX_CHATS) activos.remove(activos.keys.first())
            }
            // WhatsApp repite los mensajes anteriores en cada notificación.
            c.mensajes.filter { vistos.add(it.id) }.also {
                while (vistos.size > MAX_VISTOS) vistos.remove(vistos.first())
            }
        }
        nuevos.forEach { enlace.mensaje(c, it) }
    }

    override fun onNotificationRemoved(sbn: StatusBarNotification, rankingMap: RankingMap?, reason: Int) {
        if (sbn.packageName !in Lector.PAQUETES) return
        if (sbn.notification.flags and Notification.FLAG_GROUP_SUMMARY != 0) return
        // Que tú la descartes no cuenta como leer; que la retire WhatsApp, sí.
        if (reason != REASON_APP_CANCEL && reason != REASON_APP_CANCEL_ALL && reason != REASON_CLICK) return
        val chat = Lector.idChat(sbn)
        val porAlexa = synchronized(activos) {
            SystemClock.elapsedRealtime() - (respondidos[chat] ?: -MARGEN_MS) < MARGEN_MS
        }
        // Responder por Alexa también la retira, pero puede haber mensajes sin oír.
        if (!porAlexa) enlace.leido(chat)
    }

    override fun chats(): List<ChatActivo> =
        synchronized(activos) { activos.map { (chat, a) -> ChatActivo(chat, a.nombre) } }

    override fun responder(chat: String, texto: String): String? {
        val activo = synchronized(activos) { activos[chat] } ?: return "sin_accion"
        synchronized(activos) { respondidos[chat] = SystemClock.elapsedRealtime() }
        return try {
            activo.respuesta.enviar(this, texto)
            null
        } catch (_: PendingIntent.CanceledException) {
            synchronized(activos) { activos.remove(chat) }
            "accion_cancelada"
        }
    }

    private companion object {
        const val MAX_CHATS = 50
        const val MAX_VISTOS = 1000
        const val MARGEN_MS = 15_000L
    }
}

/** Revisa la conexión cada tanto, incluso con el teléfono en reposo. */
class Despertador : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        (context.applicationContext as App).enlace.revisar()
        programar(context)
    }

    companion object {
        private const val CADA_MS = 10 * 60_000L

        fun programar(contexto: Context) {
            val pi = PendingIntent.getBroadcast(
                contexto, 0, Intent(contexto, Despertador::class.java),
                PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT,
            )
            contexto.getSystemService(AlarmManager::class.java).setAndAllowWhileIdle(
                AlarmManager.ELAPSED_REALTIME_WAKEUP, SystemClock.elapsedRealtime() + CADA_MS, pi,
            )
        }
    }
}
