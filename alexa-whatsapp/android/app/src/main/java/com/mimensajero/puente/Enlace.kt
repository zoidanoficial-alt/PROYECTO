package com.mimensajero.puente

import java.util.concurrent.Executors
import java.util.concurrent.ScheduledFuture
import java.util.concurrent.TimeUnit
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.Response
import okhttp3.WebSocket
import okhttp3.WebSocketListener
import org.json.JSONArray
import org.json.JSONObject

data class ChatActivo(val chat: String, val nombre: String)

/**
 * Conexión permanente con el relevo. Guarda los eventos hasta recibir acuse y
 * los reenvía al reconectar. Todo el estado se toca solo desde [hilo].
 */
class Enlace(
    private val ahora: () -> Long = System::currentTimeMillis,
    private val vinculo: () -> Vinculo?,
) {
    enum class Estado { SIN_VINCULAR, CONECTANDO, CONECTADO, SIN_CONEXION, RECHAZADO }

    /** Lo pone el servicio mientras puede leer y responder notificaciones. */
    interface Telefono {
        fun chats(): List<ChatActivo>

        /** Vuelve a mandar lo que siga en pantalla: hay un relevo nuevo. */
        fun releer()

        /** Devuelve null si WhatsApp aceptó la respuesta, o el motivo del fallo. */
        fun responder(chat: String, texto: String): String?
    }

    @Volatile var estado = Estado.SIN_VINCULAR
        private set
    @Volatile var alCambiar: (() -> Unit)? = null

    private val hilo = Executors.newSingleThreadScheduledExecutor { Thread(it, "enlace").apply { isDaemon = true } }
    private val http = OkHttpClient.Builder()
        .pingInterval(50, TimeUnit.SECONDS) // si el relevo no contesta, OkHttp cierra y reconectamos
        .readTimeout(20, TimeUnit.SECONDS)
        .build()

    private var telefono: Telefono? = null
    private var ws: WebSocket? = null
    private var reintento: ScheduledFuture<*>? = null
    private var fallos = 0
    private val pendientes = LinkedHashMap<String, String>()
    private val atendidas = LinkedHashSet<String>()

    fun iniciar(t: Telefono) = hilo.execute { telefono = t; conectar() }

    fun detener() = hilo.execute {
        telefono = null
        cerrar()
        cambiar(Estado.SIN_CONEXION)
    }

    /** Cambió el vínculo: empieza de cero con el nuevo relevo. */
    fun reiniciar() = hilo.execute {
        cerrar()
        pendientes.clear()
        fallos = 0
        conectar()
        telefono?.releer()
    }

    /** Volvió la red o sonó el despertador: no esperes al siguiente reintento. */
    fun revisar() = hilo.execute { if (estado != Estado.CONECTADO) { fallos = 0; conectar() } }

    fun mensaje(c: Conversacion, m: Mensaje) = encolar(
        JSONObject().put("tipo", "mensaje").put("id", m.id).put("chat", c.chat)
            .put("nombre", c.nombre).put("texto", m.texto).put("grupo", c.grupo),
    )

    fun leido(chat: String) = encolar(
        JSONObject().put("tipo", "leido").put("id", "leido-$chat-${ahora()}".take(64)).put("chat", chat),
    )

    private fun encolar(evento: JSONObject) = hilo.execute {
        if (vinculo() == null) return@execute
        val texto = evento.toString()
        pendientes[evento.getString("id")] = texto
        while (pendientes.size > MAX_PENDIENTES) pendientes.remove(pendientes.keys.first())
        if (estado == Estado.CONECTADO) ws?.send(texto)
    }

    private fun conectar() {
        val v = vinculo() ?: return cambiar(Estado.SIN_VINCULAR)
        if (telefono == null || ws != null) return
        reintento?.cancel(false)
        cambiar(Estado.CONECTANDO)
        val peticion = Request.Builder().url("${v.base}/telefono").header("Authorization", "Bearer ${v.clave}").build()
        ws = http.newWebSocket(peticion, object : WebSocketListener() {
            // Ignora avisos de una conexión que ya reemplazamos.
            private fun siVigente(w: WebSocket, f: () -> Unit) = hilo.execute { if (w === ws) f() }

            override fun onOpen(webSocket: WebSocket, response: Response) = siVigente(webSocket) {
                fallos = 0
                cambiar(Estado.CONECTADO)
                val chats = JSONArray()
                telefono?.chats()?.forEach { chats.put(JSONObject().put("chat", it.chat).put("nombre", it.nombre)) }
                webSocket.send(JSONObject().put("tipo", "estado").put("chats", chats).toString())
                pendientes.values.forEach(webSocket::send)
            }

            override fun onMessage(webSocket: WebSocket, text: String) = siVigente(webSocket) { recibir(webSocket, text) }

            override fun onClosing(webSocket: WebSocket, code: Int, reason: String) {
                webSocket.close(1000, null)
                siVigente(webSocket) { caida(null) }
            }

            override fun onFailure(webSocket: WebSocket, t: Throwable, response: Response?) {
                val codigo = response?.code
                siVigente(webSocket) { caida(codigo) }
            }
        })
    }

    private fun recibir(w: WebSocket, texto: String) {
        val m = try { JSONObject(texto) } catch (_: org.json.JSONException) { return }
        when (m.optString("tipo")) {
            "recibido" -> if (pendientes.remove(m.optString("id")) != null) Diagnostico.anotar("el relevo lo recibió")
            "responder" -> {
                val id = m.optString("id")
                if (!atendidas.add(id)) return // nunca enviar dos veces
                if (atendidas.size > 100) atendidas.remove(atendidas.first())
                val error = when {
                    ahora() > m.optLong("vence") -> "vencida"
                    else -> telefono?.responder(m.optString("chat"), m.optString("texto")) ?: if (telefono == null) "sin_servicio" else null
                }
                val r = JSONObject().put("tipo", "resultado").put("id", id).put("ok", error == null)
                if (error != null) r.put("error", error)
                Diagnostico.anotar("respuesta de Alexa: ${error ?: "entregada a WhatsApp"}")
                w.send(r.toString())
            }
        }
    }

    private fun caida(codigo: Int?) {
        ws = null
        val rechazado = codigo == 401
        cambiar(if (rechazado) Estado.RECHAZADO else Estado.SIN_CONEXION)
        val espera = if (rechazado) 300L else minOf(300L, 2L shl minOf(fallos++, 8))
        reintento = hilo.schedule({ conectar() }, espera, TimeUnit.SECONDS)
    }

    private fun cerrar() {
        reintento?.cancel(false)
        val viejo = ws
        ws = null
        viejo?.cancel()
    }

    private fun cambiar(nuevo: Estado) {
        estado = nuevo
        alCambiar?.invoke()
    }

    private companion object { const val MAX_PENDIENTES = 200 }
}
