package mx.zoidan.transcriptor

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.os.Handler
import android.os.IBinder
import android.os.Looper
import android.os.PowerManager
import android.util.Log

/** Mantiene vivo el trabajo con la pantalla apagada y muestra el avance. */
class Servicio : Service() {
    private val reloj = Handler(Looper.getMainLooper())
    private var energia: PowerManager.WakeLock? = null

    private val latido = object : Runnable {
        override fun run() {
            val p = Motor.pendientes()
            if (p.isEmpty()) {
                stopForeground(STOP_FOREGROUND_REMOVE)
                stopSelf()
                return
            }
            gestor(this@Servicio).notify(AVANCE, aviso(p))
            reloj.postDelayed(this, 1500)
        }
    }

    override fun onBind(i: Intent?): IBinder? = null

    override fun onStartCommand(i: Intent?, f: Int, id: Int): Int {
        Motor.iniciar(this)
        startForeground(AVANCE, aviso(Motor.pendientes()))
        if (energia == null) {
            energia = getSystemService(PowerManager::class.java)
                .newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "transcriptor:trabajo").apply { acquire(6 * 3600 * 1000L) }
        }
        reloj.removeCallbacks(latido)
        reloj.post(latido)
        return START_NOT_STICKY
    }

    override fun onDestroy() {
        reloj.removeCallbacks(latido)
        energia?.takeIf { it.isHeld }?.release()
        super.onDestroy()
    }

    private fun aviso(p: List<Trabajo>): Notification {
        val t = p.firstOrNull { it.estado == "en_proceso" } ?: p.firstOrNull()
        val avance = t?.avance
        return base(this, "avance").setContentTitle(t?.titulo ?: "Transcriptor").setContentText(t?.paso ?: "")
            .setOngoing(true).setOnlyAlertOnce(true)
            .setProgress(100, ((avance ?: 0f) * 100).toInt(), avance == null).build()
    }

    companion object {
        private const val AVANCE = 1

        private fun gestor(c: Context) = c.getSystemService(NotificationManager::class.java).apply {
            createNotificationChannel(NotificationChannel("avance", "Avance", NotificationManager.IMPORTANCE_LOW))
            createNotificationChannel(NotificationChannel("listo", "Transcripción lista", NotificationManager.IMPORTANCE_DEFAULT))
        }

        private fun base(c: Context, canal: String): Notification.Builder {
            gestor(c)
            val abrir = PendingIntent.getActivity(
                c, 0, Intent(c, MainActivity::class.java), PendingIntent.FLAG_IMMUTABLE,
            )
            return Notification.Builder(c, canal).setSmallIcon(R.drawable.ic_aviso).setContentIntent(abrir)
        }

        fun encender(c: Context) {
            try {
                c.startForegroundService(Intent(c, Servicio::class.java))
            } catch (e: IllegalStateException) {
                Log.w("Transcriptor", "Sin servicio en segundo plano", e) // sigue mientras la app esté abierta
            }
        }

        fun avisarFin(c: Context, t: Trabajo) {
            if (MainActivity.visible) return
            val n = base(c, "listo").setAutoCancel(true).setContentTitle(t.titulo)
                .setContentText(if (t.estado == "listo") "Transcripción lista" else "No se pudo transcribir").build()
            gestor(c).notify(t.id.hashCode(), n)
        }
    }
}
