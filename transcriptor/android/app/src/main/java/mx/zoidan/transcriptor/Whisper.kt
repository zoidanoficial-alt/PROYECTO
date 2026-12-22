package mx.zoidan.transcriptor

/** Funciones nativas de cpp/puente.cpp. */
object Whisper {
    init {
        System.loadLibrary("puente")
    }

    interface Escucha {
        fun progreso(porcentaje: Int)
        fun segmento(inicio: Long, fin: Long, texto: ByteArray) // centésimas de segundo
    }

    external fun cargar(carpetaLibs: String, modelo: String): Long
    external fun liberar(ctx: Long)
    external fun cancelar(valor: Boolean)
    external fun transcribir(
        ctx: Long, audio: FloatArray, idioma: String?, vad: String, hilos: Int, escucha: Escucha,
    ): String?
}
