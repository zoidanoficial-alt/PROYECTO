package mx.zoidan.transcriptor

import android.media.AudioFormat
import android.media.MediaCodec
import android.media.MediaExtractor
import android.media.MediaFormat
import java.io.BufferedOutputStream
import java.io.File
import java.io.RandomAccessFile
import java.nio.ByteBuffer
import java.nio.ByteOrder
import kotlin.math.abs

const val HZ = 16000

/** Baja cualquier frecuencia y número de canales a 16 kHz mono promediando por área. */
class Remuestreador(private val salida: (Short) -> Unit) {
    var hz = HZ
        set(v) { field = v; suma = 0.0; lleno = 0.0 }
    private var suma = 0.0
    private var lleno = 0.0

    fun muestra(v: Double) {
        val porSalida = hz.toDouble() / HZ // muestras de entrada que caben en una de salida
        var queda = 1.0
        while (lleno + queda >= porSalida) {
            val uso = porSalida - lleno
            suma += v * uso
            queda -= uso
            salida((suma / porSalida).toInt().coerceIn(-32768, 32767).toShort())
            suma = 0.0
            lleno = 0.0
        }
        suma += v * queda
        lleno += queda
    }
}

object Audio {
    /** Decodifica el audio con los códecs del teléfono a PCM de 16 bits, 16 kHz, mono. */
    fun aPcm(preparar: (MediaExtractor) -> Unit, destino: File, avance: (Float?) -> Unit) {
        val ex = MediaExtractor()
        var codec: MediaCodec? = null
        try {
            try {
                preparar(ex)
            } catch (e: Exception) {
                throw ErrorClaro("No pude abrir el archivo. ¿Seguro que es un video o audio?")
            }
            val pista = (0 until ex.trackCount).firstOrNull {
                ex.getTrackFormat(it).getString(MediaFormat.KEY_MIME)?.startsWith("audio/") == true
            } ?: throw ErrorClaro("El video no tiene audio.")
            ex.selectTrack(pista)
            val formato = ex.getTrackFormat(pista)
            val duracion = if (formato.containsKey(MediaFormat.KEY_DURATION)) formato.getLong(MediaFormat.KEY_DURATION) else 0
            codec = MediaCodec.createDecoderByType(formato.getString(MediaFormat.KEY_MIME)!!)
            codec.configure(formato, null, null, 0)
            codec.start()

            BufferedOutputStream(destino.outputStream(), 1 shl 16).use { out ->
                val rem = Remuestreador { out.write(it.toInt() and 0xff); out.write(it.toInt() shr 8) }
                var canales = formato.getInteger(MediaFormat.KEY_CHANNEL_COUNT)
                var flotante = false
                rem.hz = formato.getInteger(MediaFormat.KEY_SAMPLE_RATE)
                val info = MediaCodec.BufferInfo()
                var entradaLista = false
                while (true) {
                    if (!entradaLista) {
                        val i = codec.dequeueInputBuffer(10_000)
                        if (i >= 0) {
                            val n = ex.readSampleData(codec.getInputBuffer(i)!!, 0)
                            if (n < 0) {
                                codec.queueInputBuffer(i, 0, 0, 0, MediaCodec.BUFFER_FLAG_END_OF_STREAM)
                                entradaLista = true
                            } else {
                                codec.queueInputBuffer(i, 0, n, ex.sampleTime, 0)
                                ex.advance()
                            }
                        }
                    }
                    val o = codec.dequeueOutputBuffer(info, 10_000)
                    if (o == MediaCodec.INFO_OUTPUT_FORMAT_CHANGED) {
                        val f = codec.outputFormat // HE-AAC anuncia aquí su frecuencia real
                        canales = f.getInteger(MediaFormat.KEY_CHANNEL_COUNT)
                        rem.hz = f.getInteger(MediaFormat.KEY_SAMPLE_RATE)
                        flotante = f.containsKey(MediaFormat.KEY_PCM_ENCODING) &&
                            f.getInteger(MediaFormat.KEY_PCM_ENCODING) == AudioFormat.ENCODING_PCM_FLOAT
                    } else if (o >= 0) {
                        val b = codec.getOutputBuffer(o)!!
                        b.position(info.offset).limit(info.offset + info.size)
                        mezclar(b.order(ByteOrder.nativeOrder()), canales, flotante, rem)
                        codec.releaseOutputBuffer(o, false)
                        avance(if (duracion > 0) (info.presentationTimeUs.toFloat() / duracion).coerceIn(0f, 1f) else null)
                        if (info.flags and MediaCodec.BUFFER_FLAG_END_OF_STREAM != 0) break
                    }
                }
            }
        } finally {
            codec?.release()
            ex.release()
        }
    }

    private fun mezclar(b: ByteBuffer, canales: Int, flotante: Boolean, rem: Remuestreador) {
        val cuadro = canales * if (flotante) 4 else 2
        while (b.remaining() >= cuadro) {
            var s = 0.0
            repeat(canales) { s += if (flotante) b.float * 32767.0 else b.short.toDouble() }
            rem.muestra(s / canales)
        }
    }

    fun leer(pcm: RandomAccessFile, desde: Long, cuantas: Int): FloatArray {
        val bytes = ByteArray(cuantas * 2)
        pcm.seek(desde * 2)
        pcm.readFully(bytes)
        val s = ByteBuffer.wrap(bytes).order(ByteOrder.LITTLE_ENDIAN).asShortBuffer()
        return FloatArray(cuantas) { s.get(it) / 32768f }
    }

    /** Punto más silencioso de los últimos 15 s, para no partir una palabra entre dos tramos. */
    fun corte(a: FloatArray): Int {
        val ventana = HZ / 5
        var mejor = a.size
        var menor = Float.MAX_VALUE
        var i = (a.size - 15 * HZ).coerceAtLeast(ventana)
        while (i + ventana <= a.size) {
            var e = 0f
            for (j in i until i + ventana) e += abs(a[j])
            if (e < menor) { menor = e; mejor = i + ventana / 2 }
            i += ventana / 2
        }
        return mejor
    }
}
