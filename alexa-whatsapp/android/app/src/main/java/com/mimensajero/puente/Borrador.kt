package com.mimensajero.puente

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri

/** Aviso que abre WhatsApp con el mensaje ya escrito; enviarlo lo haces tú. */
object Borrador {
    private const val CANAL = "por_enviar"

    /** Devuelve null si el aviso quedó puesto, o el motivo del fallo. */
    fun avisar(contexto: Context, c: Contacto, texto: String): String? {
        val avisos = contexto.getSystemService(NotificationManager::class.java)
        avisos.createNotificationChannel(
            NotificationChannel(CANAL, "Mensajes por enviar", NotificationManager.IMPORTANCE_HIGH),
        )
        if (!avisos.areNotificationsEnabled()) return "sin_avisos"
        val app = Lector.PAQUETES.firstOrNull { instalada(contexto, it) } ?: return "sin_whatsapp"
        val abrir = PendingIntent.getActivity(
            contexto, c.id.hashCode(), intent(app, c.numero, texto),
            PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT,
        )
        val aviso = Notification.Builder(contexto, CANAL)
            .setSmallIcon(android.R.drawable.ic_menu_send)
            .setContentTitle("Toca para enviar a ${c.nombre}")
            .setContentText(texto)
            .setStyle(Notification.BigTextStyle().bigText(texto))
            .setVisibility(Notification.VISIBILITY_PRIVATE)
            .setContentIntent(abrir)
            .setAutoCancel(true)
            .build()
        avisos.notify(c.id, 1, aviso)
        return null
    }

    fun intent(app: String, numero: String, texto: String): Intent = Intent(
        Intent.ACTION_VIEW,
        Uri.Builder().scheme("https").authority("wa.me").appendPath(numero).appendQueryParameter("text", texto).build(),
    ).setPackage(app).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)

    private fun instalada(contexto: Context, app: String) = try {
        contexto.packageManager.getPackageInfo(app, 0)
        true
    } catch (_: PackageManager.NameNotFoundException) {
        false
    }
}
