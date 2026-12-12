package com.maxvolumen.app

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.SharedPreferences
import android.content.pm.ServiceInfo
import android.media.AudioDeviceCallback
import android.media.AudioDeviceInfo
import android.media.AudioManager
import android.os.Build
import android.os.Handler
import android.os.IBinder
import android.os.Looper

/**
 * Servicio en primer plano que mantiene el potenciador encendido para siempre:
 * - Sin temporizador: no se apaga a los 5 minutos ni nunca, solo si tú lo apagas.
 * - Vigilante: cada 2 s revisa que el efecto siga activo y lo repara si no.
 * - Al conectar/desconectar audífonos o Bluetooth vuelve a aplicar el efecto.
 * - Sin burbuja flotante: los controles viven en la notificación y en ajustes rápidos.
 */
class BoostService : Service() {

    private lateinit var prefs: Prefs
    private lateinit var audio: AudioManager
    private val engine = AudioEngine()
    private val handler = Handler(Looper.getMainLooper())
    private var engineStarted = false
    private var deviceCallbackRegistered = false
    private var initialDevicesSeen = false
    private var repairs = 0
    private var lastNotifiedPercent = -1

    private val prefListener = SharedPreferences.OnSharedPreferenceChangeListener { _, key ->
        if (!engineStarted || key == Prefs.KEY_ENABLED) return@OnSharedPreferenceChangeListener
        engine.apply(prefs)
        if (prefs.boostPercent != lastNotifiedPercent) updateNotification()
    }

    private val watchdog = object : Runnable {
        override fun run() {
            if (!engineStarted) return
            when (engine.check(prefs)) {
                AudioEngine.Health.OK -> lostControlStreak = 0
                AudioEngine.Health.REAPPLIED -> {
                    repairs++
                    lostControlStreak = 0
                }
                AudioEngine.Health.LOST_CONTROL -> {
                    repairs++
                    lostControlStreak++
                    engine.build(prefs)
                }
                AudioEngine.Health.MISSING, AudioEngine.Health.DEAD -> {
                    repairs++
                    engine.build(prefs)
                }
            }
            updateStatus()
            handler.postDelayed(this, WATCHDOG_MS)
        }
    }
    private var lostControlStreak = 0

    private val rebuild = Runnable {
        if (engineStarted) {
            engine.build(prefs)
            updateStatus()
        }
    }

    private val deviceCallback = object : AudioDeviceCallback() {
        override fun onAudioDevicesAdded(addedDevices: Array<out AudioDeviceInfo>?) {
            // La primera llamada solo informa lo que ya estaba conectado.
            if (!initialDevicesSeen) {
                initialDevicesSeen = true
                return
            }
            scheduleRebuild()
        }

        override fun onAudioDevicesRemoved(removedDevices: Array<out AudioDeviceInfo>?) {
            scheduleRebuild()
        }
    }

    override fun onCreate() {
        super.onCreate()
        prefs = Prefs(this)
        audio = getSystemService(AUDIO_SERVICE) as AudioManager
        createChannel()
    }

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        // Siempre primero ponerse en primer plano (Android lo exige).
        goForeground()

        when (intent?.action) {
            ACTION_STOP -> {
                prefs.enabled = false
                shutdown()
                return START_NOT_STICKY
            }
            ACTION_PLUS -> prefs.boostPercent = prefs.boostPercent + 10
            ACTION_MINUS -> prefs.boostPercent = prefs.boostPercent - 10
            ACTION_START -> prefs.enabled = true
        }

        if (!prefs.enabled) {
            shutdown()
            return START_NOT_STICKY
        }

        if (!engineStarted) startEngine()
        updateNotification()
        return START_STICKY
    }

    private fun startEngine() {
        engineStarted = true
        running = true
        engine.build(prefs)
        prefs.sp.registerOnSharedPreferenceChangeListener(prefListener)
        if (!deviceCallbackRegistered) {
            initialDevicesSeen = false
            audio.registerAudioDeviceCallback(deviceCallback, handler)
            deviceCallbackRegistered = true
        }
        handler.removeCallbacks(watchdog)
        handler.postDelayed(watchdog, WATCHDOG_MS)
        updateStatus()
    }

    private fun scheduleRebuild() {
        handler.removeCallbacks(rebuild)
        handler.postDelayed(rebuild, 700)
    }

    private fun shutdown() {
        stopEngine()
        stopForeground(STOP_FOREGROUND_REMOVE)
        stopSelf()
    }

    private fun stopEngine() {
        engineStarted = false
        running = false
        status = "Apagado"
        handler.removeCallbacksAndMessages(null)
        prefs.sp.unregisterOnSharedPreferenceChangeListener(prefListener)
        if (deviceCallbackRegistered) {
            audio.unregisterAudioDeviceCallback(deviceCallback)
            deviceCallbackRegistered = false
        }
        engine.release()
    }

    override fun onDestroy() {
        if (engineStarted) stopEngine()
        super.onDestroy()
    }

    override fun onBind(intent: Intent?): IBinder? = null

    // ---------- Estado ----------

    private fun updateStatus() {
        advancedEq = engine.hasAdvancedEq
        binauralSupported = engine.binauralSupported
        val device = currentOutputName()
        status = when {
            engine.lastProblem != null -> "⚠ ${engine.lastProblem}. Reintentando…"
            lostControlStreak >= 3 ->
                "⚠ Otra app de audio está peleando el control (p. ej. EQ Blue). Desinstálala o desactívala."
            else -> buildString {
                append("✓ Activo en: ").append(device)
                if (repairs > 0) append("\nReparado automáticamente $repairs ${if (repairs == 1) "vez" else "veces"}")
            }
        }
    }

    private fun currentOutputName(): String {
        val outs = try {
            audio.getDevices(AudioManager.GET_DEVICES_OUTPUTS)
        } catch (_: Throwable) {
            emptyArray()
        }
        val preferred = listOf(
            AudioDeviceInfo.TYPE_BLUETOOTH_A2DP,
            AudioDeviceInfo.TYPE_WIRED_HEADPHONES,
            AudioDeviceInfo.TYPE_WIRED_HEADSET,
            AudioDeviceInfo.TYPE_USB_HEADSET,
        )
        for (t in preferred) {
            val d = outs.firstOrNull { it.type == t } ?: continue
            val name = d.productName?.toString()?.takeIf { it.isNotBlank() }
            return when (t) {
                AudioDeviceInfo.TYPE_BLUETOOTH_A2DP -> "Bluetooth" + (name?.let { " ($it)" } ?: "")
                else -> "Audífonos" + (name?.let { " ($it)" } ?: "")
            }
        }
        return "Bocina del teléfono"
    }

    // ---------- Notificación ----------

    private fun createChannel() {
        val nm = getSystemService(NotificationManager::class.java)
        val ch = NotificationChannel(CHANNEL, "Potenciador activo", NotificationManager.IMPORTANCE_LOW).apply {
            description = "Controles del potenciador (sin burbuja flotante)"
            setShowBadge(false)
            setSound(null, null)
            enableVibration(false)
        }
        nm.createNotificationChannel(ch)
    }

    private fun buildNotification(): Notification {
        val pct = prefs.boostPercent
        lastNotifiedPercent = pct
        val flags = PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        val open = PendingIntent.getActivity(this, 0, Intent(this, MainActivity::class.java), flags)
        fun action(a: String, code: Int) =
            PendingIntent.getService(this, code, Intent(this, BoostService::class.java).setAction(a), flags)

        return Notification.Builder(this, CHANNEL)
            .setSmallIcon(R.drawable.ic_notif)
            .setContentTitle("Volumen al $pct%")
            .setContentText("MaxVolumen activo · toca para ajustar")
            .setContentIntent(open)
            .setOngoing(true)
            .setShowWhen(false)
            .setOnlyAlertOnce(true)
            .setCategory(Notification.CATEGORY_SERVICE)
            .setColor(getColor(R.color.accent))
            .addAction(Notification.Action.Builder(null, "−10%", action(ACTION_MINUS, 1)).build())
            .addAction(Notification.Action.Builder(null, "+10%", action(ACTION_PLUS, 2)).build())
            .addAction(Notification.Action.Builder(null, "Apagar", action(ACTION_STOP, 3)).build())
            .build()
    }

    private fun goForeground() {
        val n = buildNotification()
        if (Build.VERSION.SDK_INT >= 34) {
            startForeground(NOTIF_ID, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE)
        } else {
            startForeground(NOTIF_ID, n)
        }
    }

    private fun updateNotification() {
        if (!engineStarted) return
        getSystemService(NotificationManager::class.java).notify(NOTIF_ID, buildNotification())
    }

    companion object {
        const val ACTION_START = "com.maxvolumen.app.START"
        const val ACTION_STOP = "com.maxvolumen.app.STOP"
        const val ACTION_PLUS = "com.maxvolumen.app.PLUS"
        const val ACTION_MINUS = "com.maxvolumen.app.MINUS"
        private const val CHANNEL = "boost"
        private const val NOTIF_ID = 7
        private const val WATCHDOG_MS = 2000L

        @Volatile
        var running = false
            private set

        @Volatile
        var status: String = "Apagado"
            private set

        /** Lo que el teléfono soporta (null = todavía no se sabe). */
        @Volatile
        var advancedEq: Boolean? = null
            private set

        @Volatile
        var binauralSupported: Boolean? = null
            private set

        fun start(context: Context) {
            context.startForegroundService(
                Intent(context, BoostService::class.java).setAction(ACTION_START)
            )
        }

        fun stop(context: Context) {
            Prefs(context).enabled = false
            context.stopService(Intent(context, BoostService::class.java))
        }
    }
}
