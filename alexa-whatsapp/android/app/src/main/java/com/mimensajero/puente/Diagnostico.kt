package com.mimensajero.puente

import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

/** Últimos sucesos, para ver en pantalla dónde se atora algo. Nunca incluye nombres ni textos. */
object Diagnostico {
    private const val MAX = 12
    private val lineas = ArrayDeque<String>()
    @Volatile var alCambiar: (() -> Unit)? = null

    fun anotar(suceso: String) {
        synchronized(lineas) {
            lineas.addFirst(SimpleDateFormat("HH:mm:ss", Locale.ROOT).format(Date()) + "  " + suceso)
            if (lineas.size > MAX) lineas.removeLast()
        }
        alCambiar?.invoke()
    }

    fun texto(): String = synchronized(lineas) { lineas.joinToString("\n") }.ifEmpty { "Nada todavía" }
}
