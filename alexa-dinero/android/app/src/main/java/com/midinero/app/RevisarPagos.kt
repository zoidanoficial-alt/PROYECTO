package com.midinero.app

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.job.JobInfo
import android.app.job.JobParameters
import android.app.job.JobScheduler
import android.app.job.JobService
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import org.json.JSONArray
import java.net.HttpURLConnection
import java.net.URL
import java.text.NumberFormat
import java.time.LocalDateTime
import java.util.Locale

data class Pago(val nombre: String, val centavos: Long, val dias: Int, val vence: String, val sueldo: Boolean = false) {
    val clave get() = "$nombre $vence"

    fun titulo(): String {
        if (sueldo) return "¿Ya te cayó la quincena?"
        val n = nombre.replaceFirstChar { it.uppercase() }
        return when {
            dias < -1 -> "$n: venció hace ${-dias} días"
            dias == -1 -> "$n: venció ayer"
            dias == 0 -> "$n: vence hoy"
            dias == 1 -> "$n: vence mañana"
            else -> "$n: vence en $dias días"
        }
    }

    fun texto(): String {
        val pesos = NumberFormat.getCurrencyInstance(Locale.forLanguageTag("es-MX")).format(centavos / 100.0)
        if (sueldo) return "$pesos. Toca \"Ya me cayó\" o díselo a Alexa."
        return "$pesos. Cuando lo pagues, toca \"Ya pagué\" o díselo a Alexa."
    }

    companion object {
        fun leer(json: String): List<Pago> = JSONArray(json).let { a ->
            (0 until a.length()).map(a::getJSONObject)
                .map { Pago(it.getString("nombre"), it.getLong("centavos"), it.getInt("dias"), it.getString("vence"), it.optString("tipo") == "sueldo") }
        }
    }
}

/** Unas veces al día pregunta a la libreta qué pagos vencen pronto y avisa una vez por día de cada uno. */
class RevisarPagos : JobService() {
    override fun onStartJob(p: JobParameters): Boolean {
        Thread {
            val bien = try {
                revisar(this, LocalDateTime.now())
                true
            } catch (_: Exception) {
                false // sin conexión: Android lo repite después
            }
            jobFinished(p, !bien)
        }.start()
        return true
    }

    override fun onStopJob(p: JobParameters) = true

    companion object {
        private const val TAREA = 1
        private const val CANAL = "pagos"
        private const val CADA_MS = 4 * 60 * 60 * 1000L

        fun programar(c: Context) {
            val tareas = c.getSystemService(JobScheduler::class.java)
            if (Ajustes(c).vinculo == null) return tareas.cancel(TAREA)
            if (tareas.getPendingJob(TAREA) != null) return
            tareas.schedule(
                JobInfo.Builder(TAREA, ComponentName(c, RevisarPagos::class.java))
                    .setPeriodic(CADA_MS)
                    .setRequiredNetworkType(JobInfo.NETWORK_TYPE_ANY)
                    .setPersisted(true)
                    .build(),
            )
        }

        internal fun revisar(c: Context, ahora: LocalDateTime, pedir: (Vinculo) -> String = ::descargar) {
            val ajustes = Ajustes(c)
            val v = ajustes.vinculo ?: return
            if (ahora.hour !in 8..21) return // de noche no
            val hoy = ahora.toLocalDate().toString()
            val pagos = Pago.leer(pedir(v))
            pagos.filter { ajustes.avisado(it.clave) != hoy }.forEach { mostrar(c, it) }
            ajustes.marcarAvisados(pagos.map { it.clave }, hoy)
        }

        private fun descargar(v: Vinculo): String {
            val con = URL("${v.base}/api/avisos?sueldo").openConnection() as HttpURLConnection
            try {
                con.connectTimeout = 15_000
                con.readTimeout = 15_000
                con.instanceFollowRedirects = false // la clave solo va a la libreta
                con.setRequestProperty("Authorization", "Bearer ${v.clave}")
                check(con.responseCode == 200) { "HTTP ${con.responseCode}" }
                return con.inputStream.bufferedReader().use { it.readText() }
            } finally {
                con.disconnect()
            }
        }

        private fun mostrar(c: Context, p: Pago) {
            val avisos = c.getSystemService(NotificationManager::class.java)
            avisos.createNotificationChannel(NotificationChannel(CANAL, "Pagos por vencer", NotificationManager.IMPORTANCE_DEFAULT))
            val abrir = PendingIntent.getActivity(
                c, 0, Intent(c, MainActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK), PendingIntent.FLAG_IMMUTABLE,
            )
            avisos.notify(
                p.nombre, TAREA,
                Notification.Builder(c, CANAL)
                    .setSmallIcon(R.drawable.aviso)
                    .setColor(c.getColor(R.color.ambar))
                    .setContentTitle(p.titulo())
                    .setContentText(p.texto())
                    .setStyle(Notification.BigTextStyle().bigText(p.texto()))
                    .setVisibility(Notification.VISIBILITY_PRIVATE)
                    .setContentIntent(abrir)
                    .setAutoCancel(true)
                    .build(),
            )
        }
    }
}
