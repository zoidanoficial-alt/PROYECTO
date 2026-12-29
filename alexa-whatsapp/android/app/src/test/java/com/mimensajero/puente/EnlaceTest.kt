package com.mimensajero.puente

import java.util.concurrent.LinkedBlockingQueue
import java.util.concurrent.TimeUnit.SECONDS
import mockwebserver3.MockResponse
import mockwebserver3.MockWebServer
import okhttp3.Response
import okhttp3.WebSocket
import okhttp3.WebSocketListener
import org.json.JSONObject
import org.junit.Assert.*
import org.junit.Assume.assumeTrue
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config

@RunWith(RobolectricTestRunner::class)
@Config(sdk = [35], application = App::class)
class EnlaceTest {
    private class Relevo : WebSocketListener() {
        val llegan = LinkedBlockingQueue<JSONObject>()
        val abiertos = LinkedBlockingQueue<WebSocket>()
        override fun onOpen(webSocket: WebSocket, response: Response) { abiertos.add(webSocket) }
        override fun onMessage(webSocket: WebSocket, text: String) { llegan.add(JSONObject(text)) }
        fun espera() = llegan.poll(10, SECONDS) ?: throw AssertionError("no llegó nada")
    }

    private class Falso : Enlace.Telefono {
        val enviados = LinkedBlockingQueue<Pair<String, String>>()
        override fun chats() = listOf(ChatActivo("c1", "Ana"))
        override fun releer() {}
        override fun agenda() = true
        override fun buscar(dicho: String) = Nombres.buscar(listOf(Contacto("9", "Amor Gaby de Mi Vida ❤️", "5215512345678")), dicho)
        override fun preparar(contacto: String, texto: String): String? {
            enviados.add(contacto to texto)
            return null
        }
        override fun responder(chat: String, texto: String): String? {
            if (chat != "c1") return "sin_accion"
            enviados.add(chat to texto)
            return null
        }
    }

    private val respuesta = Respuesta(
        android.app.PendingIntent.getBroadcast(org.robolectric.RuntimeEnvironment.getApplication(), 0, android.content.Intent("x"), android.app.PendingIntent.FLAG_IMMUTABLE),
        emptyArray(),
    )
    private fun conv(chat: String = "c1") = Conversacion(chat, "Ana", false, emptyList(), respuesta)

    @Test fun `reenvia lo pendiente al reconectar y no responde dos veces`() {
        MockWebServer().use { s ->
            val r = Relevo()
            repeat(2) { s.enqueue(MockResponse.Builder().webSocketUpgrade(r).build()) }
            s.start()
            val tel = Falso()
            val e = Enlace { Vinculo(s.url("/").toString().trimEnd('/'), "clave") }
            e.mensaje(conv(), Mensaje("m1", "uno")) // antes de conectar
            e.iniciar(tel)
            val w = r.abiertos.poll(10, SECONDS)!!
            assertEquals("Bearer clave", s.takeRequest().headers["Authorization"])
            assertEquals("Ana", r.espera().getJSONArray("chats").getJSONObject(0).getString("nombre"))
            assertEquals("m1", r.espera().getString("id"))
            e.mensaje(conv(), Mensaje("m2", "dos"))
            assertEquals("m2", r.espera().getString("id"))
            w.send("""{"tipo":"recibido","id":"m1"}""")

            fun pedir(id: String, chat: String, vence: Long) =
                w.send("""{"tipo":"responder","id":"$id","chat":"$chat","texto":"va","vence":$vence}""")
            val luego = System.currentTimeMillis() + 60_000
            pedir("r1", "c1", luego); pedir("r1", "c1", luego)
            pedir("r2", "zz", luego)
            pedir("r3", "c1", 1)
            assertTrue(r.espera().getBoolean("ok"))
            assertEquals("sin_accion", r.espera().getString("error"))
            assertEquals("vencida", r.espera().getString("error"))
            assertEquals(1, tel.enviados.size)

            w.send("""{"tipo":"buscar","id":"b1","dicho":"Gabi"}""")
            val hallado = r.espera()
            assertFalse("el número no debe salir", "5512345678" in hallado.toString())
            assertEquals("9", hallado.getJSONArray("contactos").getJSONObject(0).getString("contacto"))
            w.send("""{"tipo":"preparar","id":"p1","contacto":"9","texto":"hola","vence":$luego}""")
            assertTrue(r.espera().getBoolean("ok"))
            assertEquals("9" to "hola", tel.enviados.last())

            w.close(1001, "adiós")
            assertNotNull(r.abiertos.poll(15, SECONDS))
            assertEquals("estado", r.espera().getString("tipo"))
            assertEquals("m2", r.espera().getString("id")) // m1 ya tenía acuse
            assertNull(r.llegan.poll(300, java.util.concurrent.TimeUnit.MILLISECONDS))
            e.detener()
        }
    }

    @Test fun `clave rechazada`() {
        MockWebServer().use { s ->
            s.enqueue(MockResponse(code = 401))
            s.start()
            val e = Enlace { Vinculo(s.url("/").toString().trimEnd('/'), "mala") }
            e.iniciar(Falso())
            val fin = System.nanoTime() + SECONDS.toNanos(10)
            while (e.estado != Enlace.Estado.RECHAZADO && System.nanoTime() < fin) Thread.sleep(20)
            assertEquals(Enlace.Estado.RECHAZADO, e.estado)
            e.detener()
        }
    }

    /** Con RELEVO_ENLACE=http://127.0.0.1:puerto#clave habla con el relevo real. */
    @Test fun `conversa con el relevo real`() {
        val real = System.getenv("RELEVO_ENLACE")
        assumeTrue(real != null)
        val (base, clave) = real!!.split("#")
        val tel = Falso()
        val e = Enlace { Vinculo(base, clave) }
        e.iniciar(tel)
        e.mensaje(conv(), Mensaje("real-1", "¿ya vienes?"))
        // El guion que lanza la prueba hace de Alexa y responde este chat.
        assertEquals("c1" to "Llego en diez", tel.enviados.poll(40, SECONDS))
        Thread.sleep(500)
        e.detener()
    }
}
