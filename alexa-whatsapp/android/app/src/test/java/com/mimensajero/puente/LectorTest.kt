package com.mimensajero.puente

import android.app.Notification
import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.os.Looper
import android.os.Process
import android.service.notification.StatusBarNotification
import androidx.core.app.NotificationCompat
import androidx.core.app.Person
import androidx.core.app.RemoteInput
import org.junit.Assert.*
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.RuntimeEnvironment
import org.robolectric.Shadows.shadowOf
import org.robolectric.annotation.Config

@RunWith(RobolectricTestRunner::class)
@Config(sdk = [28, 35], application = App::class)
class LectorTest {
    private val ctx: Context = RuntimeEnvironment.getApplication()
    private val yo = Person.Builder().setName("Tú").setKey("yo").build()
    private fun persona(n: String) = Person.Builder().setName(n).setKey(n).build()

    private fun sbn(
        n: Notification, paquete: String = "com.whatsapp", tag: String = "tagAna",
    ) = StatusBarNotification(paquete, paquete, 1, tag, 0, 0, 0, n, Process.myUserHandle(), 5000L)

    private fun base(conRespuesta: Boolean = true) = NotificationCompat.Builder(ctx, "c")
        .setSmallIcon(android.R.drawable.ic_dialog_email).setContentTitle("Ana").setContentText("hola").apply {
            if (conRespuesta) {
                val pi = PendingIntent.getBroadcast(
                    ctx, 0, Intent("RESPONDER").setPackage(ctx.packageName), PendingIntent.FLAG_MUTABLE,
                )
                addAction(NotificationCompat.Action.Builder(0, "Leído", pi).build())
                addAction(
                    NotificationCompat.Action.Builder(0, "Responder", pi)
                        .addRemoteInput(RemoteInput.Builder("texto_directo").setLabel("Responder").build()).build(),
                )
            }
        }

    @Test fun `lee un chat y omite lo que escribi yo`() {
        val estilo = NotificationCompat.MessagingStyle(yo)
            .addMessage("hola", 1, persona("Ana")).addMessage("qué tal", 2, null as Person?)
            .addMessage("bien", 3, yo).addMessage("¿vienes?", 4, persona("Ana"))
        val c = Lector.leer(sbn(base().setStyle(estilo).build()))!!
        assertEquals("Ana", c.nombre)
        assertFalse(c.grupo)
        assertEquals(listOf("hola", "¿vienes?"), c.mensajes.map { it.texto })
        // Los identificadores son estables entre notificaciones y no revelan el origen.
        assertEquals(c, c.copy(mensajes = Lector.leer(sbn(base().setStyle(estilo).build()))!!.mensajes))
        assertTrue(c.chat.matches(Regex("[0-9a-f]{32}")))
        assertNotEquals(c.chat, Lector.leer(sbn(base().setStyle(estilo).build(), tag = "otro"))!!.chat)
    }

    @Test fun `sin autores usa el titulo, y explica por que omite`() {
        fun estilo() = NotificationCompat.MessagingStyle(yo).setGroupConversation(false).addMessage("hola", 1, null as Person?)
        // Con mi propio nombre de título, el mensaje es mío.
        assertNull(Lector.leer(sbn(base().setStyle(estilo()).build())))
        val c = Lector.leer(sbn(base().setStyle(estilo().setConversationTitle("Ana")).build()))!!
        assertEquals("Ana", c.nombre)
        assertEquals("hola", c.mensajes.single().texto)
        var motivo = ""
        assertNull(Lector.leer(sbn(base(conRespuesta = false).build())) { motivo = it })
        assertTrue(motivo, "sin botón" in motivo)
    }

    @Test fun `quitar y volver a poner la notificacion no es leerla`() {
        val llegan = java.util.concurrent.LinkedBlockingQueue<org.json.JSONObject>()
        mockwebserver3.MockWebServer().use { s ->
            s.enqueue(mockwebserver3.MockResponse.Builder().webSocketUpgrade(object : okhttp3.WebSocketListener() {
                override fun onMessage(webSocket: okhttp3.WebSocket, text: String) { llegan.add(org.json.JSONObject(text)) }
            }).build())
            s.start()
            Ajustes(ctx).vinculo = Vinculo(s.url("/").toString().trimEnd('/'), "k")
            val servicio = org.robolectric.Robolectric.setupService(Escucha::class.java)
            servicio.onListenerConnected()
            fun tipo() = llegan.poll(10, java.util.concurrent.TimeUnit.SECONDS)?.getString("tipo")
            assertEquals("estado", tipo())
            val estilo = NotificationCompat.MessagingStyle(yo).addMessage("hola", 1, persona("Ana"))
            val n = sbn(base().setStyle(estilo).build())
            val motivo = android.service.notification.NotificationListenerService.REASON_APP_CANCEL
            servicio.onNotificationPosted(n)
            assertEquals("mensaje", tipo())
            val reloj = shadowOf(Looper.getMainLooper())
            servicio.onNotificationRemoved(n, null, motivo)
            reloj.idleFor(1, java.util.concurrent.TimeUnit.SECONDS)
            servicio.onNotificationPosted(n)
            reloj.idleFor(10, java.util.concurrent.TimeUnit.SECONDS)
            assertNull(llegan.poll(300, java.util.concurrent.TimeUnit.MILLISECONDS))
            servicio.onNotificationRemoved(n, null, motivo)
            reloj.idleFor(5, java.util.concurrent.TimeUnit.SECONDS)
            assertEquals("leido", tipo())
            servicio.onDestroy()
        }
    }

    @Test fun `nombra al autor y al grupo`() {
        val estilo = NotificationCompat.MessagingStyle(yo).setGroupConversation(true)
            .setConversationTitle("Fut (3 mensajes)").addMessage("hoy no", 1, persona("Luis"))
        val c = Lector.leer(sbn(base().setStyle(estilo).build()))!!
        assertTrue(c.grupo)
        assertEquals("Luis en el grupo Fut", c.nombre)
    }

    @Test fun `ignora otras apps, resumenes y avisos sin responder`() {
        assertNull(Lector.leer(sbn(base().build(), paquete = "com.otra")))
        assertNull(Lector.leer(sbn(base(conRespuesta = false).build())))
        assertNull(Lector.leer(sbn(base().setGroup("g").setGroupSummary(true).build())))
        assertEquals("hola", Lector.leer(sbn(base().build()))!!.mensajes.single().texto)
    }

    @Test fun `responde por el boton de la notificacion`() {
        var recibido: CharSequence? = null
        ctx.registerReceiver(object : BroadcastReceiver() {
            override fun onReceive(c: Context, i: Intent) {
                recibido = android.app.RemoteInput.getResultsFromIntent(i)?.getCharSequence("texto_directo")
            }
        }, IntentFilter("RESPONDER"), Context.RECEIVER_EXPORTED)
        Lector.leer(sbn(base().build()))!!.respuesta.enviar(ctx, "llego en diez")
        shadowOf(Looper.getMainLooper()).idle()
        assertEquals("llego en diez", recibido.toString())
    }

    @Test fun `solo acepta enlaces https con clave`() {
        val k = "k".repeat(43)
        val bueno = "https://r.x.workers.dev/vincular#$k"
        assertEquals(Vinculo("https://r.x.workers.dev", k), Vinculo.leer(" $bueno "))
        assertEquals(Vinculo("https://r.x.workers.dev", k), Vinculo.leer("mimensajero://vincular?enlace=" + android.net.Uri.encode(bueno)))
        listOf("", "hola", "http://r.dev/vincular#$k", "https://r.dev/vincular", "https://r.dev/otra#$k", "https://a@r.dev/vincular#$k", "mimensajero://vincular")
            .forEach { assertNull(it, Vinculo.leer(it)) }
        assertFalse(k in Vinculo.leer(bueno).toString())
    }

    @Test fun `la pantalla abre y pide confirmar el vinculo`() {
        val k = "k".repeat(43)
        val i = Intent(Intent.ACTION_VIEW, android.net.Uri.parse("mimensajero://vincular?enlace=" + android.net.Uri.encode("https://r.dev/vincular#$k")))
        org.robolectric.Robolectric.buildActivity(MainActivity::class.java, i).use { a ->
            a.setup()
            assertNull(Ajustes(ctx).vinculo)
            val d = org.robolectric.shadows.ShadowAlertDialog.getLatestAlertDialog()
            d.getButton(android.app.AlertDialog.BUTTON_POSITIVE).performClick()
            shadowOf(Looper.getMainLooper()).idle()
            assertEquals("https://r.dev", Ajustes(ctx).vinculo!!.base)
        }
    }
}
