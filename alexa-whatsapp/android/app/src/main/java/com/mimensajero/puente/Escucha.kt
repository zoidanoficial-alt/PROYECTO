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
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.os.SystemClock
import android.service.notification.NotificationListenerService
import android.service.notification.StatusBarNotification
import androidx.core.app.NotificationManagerCompat

/** Android la mantiene viva mientras tenga permiso para leer notificaciones. */
class Escucha : NotificationListenerService(), Enlace.Telefono {
    private class Activo(val nombre: String, val respuesta: Respuesta)

    private val enlace get() = (application as App).enlace
    private val activos = LinkedHashMap<String, Activo>()
    private val vistos = LinkedHashSet<String>()
    private val respondidos = HashMap<String, Long>()
    private val leidos = HashMap<String, Runnable>()
    private val principal = Handler(Looper.getMainLooper())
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
        val c = Lector.leer(sbn) { Diagnostico.anotar("omitida: $it") } ?: return
        val ajustes = Ajustes(this)
        if (ajustes.vinculo == null) return // al vincular se vuelve a leer
        if (c.grupo && !ajustes.grupos) return Diagnostico.anotar("omitida: es de un grupo")
        // WhatsApp a veces quita la notificación y la pone otra vez: no estaba leída.
        leidos.remove(c.chat)?.let(principal::removeCallbacks)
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
        if (nuevos.isNotEmpty()) Diagnostico.anotar("mensajes nuevos: ${nuevos.size}")
        nuevos.forEach { enlace.mensaje(c, it) }
    }

    override fun releer() {
        principal.post {
            synchronized(activos) { vistos.clear() }
            try {
                activeNotifications.orEmpty().forEach(::procesar)
            } catch (_: SecurityException) {
                // El servicio se está desconectando; al volver se releen.
            }
        }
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
        if (porAlexa) return
        val aviso = Runnable {
            leidos.remove(chat)
            Diagnostico.anotar("leído en WhatsApp (motivo $reason)")
            enlace.leido(chat)
        }
        leidos.put(chat, aviso)?.let(principal::removeCallbacks)
        principal.postDelayed(aviso, ESPERA_LEIDO_MS)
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

    override fun agenda() = Contactos(this).permitido()

    override fun buscar(dicho: String) = Contactos(this).buscar(dicho)

    override fun preparar(contacto: String, texto: String): String? {
        val c = Contactos(this).porId(contacto) ?: return "sin_contacto"
        return Borrador.avisar(this, c, texto)
    }

    companion object {
        /**
         * Algunos teléfonos no vuelven a encender el servicio tras cerrarlo o
         * actualizar la app. requestRebind solo no basta: Android lo ignora si
         * cree que sigue conectado, así que antes se pide desconectar (Android 14+).
         */
        fun despertar(contexto: Context) {
            if ((contexto.applicationContext as App).enlace.conServicio) return
            if (contexto.packageName !in NotificationManagerCompat.getEnabledListenerPackages(contexto)) return
            val yo = ComponentName(contexto, Escucha::class.java)
            if (Build.VERSION.SDK_INT >= 34) requestUnbind(yo)
            requestRebind(yo)
        }


        private const val MAX_CHATS = 50
        private const val MAX_VISTOS = 1000
        private const val MARGEN_MS = 15_000L
        private const val ESPERA_LEIDO_MS = 4_000L
    }
}

/** Revisa la conexión cada tanto, al encender el teléfono y al actualizar la app. */
class Despertador : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        (context.applicationContext as App).enlace.revisar()
        Escucha.despertar(context)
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
