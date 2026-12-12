package com.orbita.espacial.audio

import android.content.Context
import android.media.AudioFormat
import android.media.MediaCodec
import android.media.MediaExtractor
import android.media.MediaFormat
import android.net.Uri
import android.provider.OpenableColumns
import java.io.BufferedOutputStream
import java.io.File
import java.io.FileOutputStream
import java.io.IOException
import java.nio.ByteOrder

class DecodedTrack(val name: String, val file: File, val sampleRate: Int, val frames: Long)

/**
 * Decodifica cualquier audio que Android soporte (MP3, AAC/M4A, FLAC, WAV, OGG…)
 * a un archivo PCM int16 estéreo intercalado, que el motor mapea en memoria.
 */
object AudioDecoder {

    fun displayName(context: Context, uri: Uri): String {
        var name: String? = null
        try {
            context.contentResolver.query(uri, arrayOf(OpenableColumns.DISPLAY_NAME), null, null, null)
                ?.use { c -> if (c.moveToFirst()) name = c.getString(0) }
        } catch (_: Exception) {
        }
        return (name ?: uri.lastPathSegment ?: "audio").substringBeforeLast('.')
    }

    fun decode(context: Context, uri: Uri, out: File, onProgress: (Float) -> Unit): DecodedTrack {
        val extractor = MediaExtractor()
        extractor.setDataSource(context, uri, null)
        val trackIndex = (0 until extractor.trackCount).firstOrNull {
            extractor.getTrackFormat(it).getString(MediaFormat.KEY_MIME)?.startsWith("audio/") == true
        } ?: throw IOException("El archivo no tiene audio")
        extractor.selectTrack(trackIndex)
        val format = extractor.getTrackFormat(trackIndex)
        val mime = format.getString(MediaFormat.KEY_MIME)!!
        val durationUs = if (format.containsKey(MediaFormat.KEY_DURATION)) format.getLong(MediaFormat.KEY_DURATION) else 0L

        var sampleRate = format.getInteger(MediaFormat.KEY_SAMPLE_RATE)
        var channels = format.getInteger(MediaFormat.KEY_CHANNEL_COUNT)
        var isFloat = false
        var frames = 0L

        val codec = MediaCodec.createDecoderByType(mime)
        try {
            codec.configure(format, null, null, 0)
            codec.start()
            val info = MediaCodec.BufferInfo()
            var inputDone = false
            var outputDone = false
            var chunk = ByteArray(0)
            BufferedOutputStream(FileOutputStream(out), 1 shl 16).use { os ->
                while (!outputDone) {
                    if (!inputDone) {
                        val i = codec.dequeueInputBuffer(10_000)
                        if (i >= 0) {
                            val buf = codec.getInputBuffer(i)!!
                            val n = extractor.readSampleData(buf, 0)
                            if (n < 0) {
                                codec.queueInputBuffer(i, 0, 0, 0, MediaCodec.BUFFER_FLAG_END_OF_STREAM)
                                inputDone = true
                            } else {
                                codec.queueInputBuffer(i, 0, n, extractor.sampleTime, 0)
                                extractor.advance()
                            }
                        }
                    }
                    val o = codec.dequeueOutputBuffer(info, 10_000)
                    if (o == MediaCodec.INFO_OUTPUT_FORMAT_CHANGED) {
                        val f = codec.outputFormat
                        sampleRate = f.getInteger(MediaFormat.KEY_SAMPLE_RATE)
                        channels = f.getInteger(MediaFormat.KEY_CHANNEL_COUNT)
                        isFloat = f.containsKey(MediaFormat.KEY_PCM_ENCODING) &&
                            f.getInteger(MediaFormat.KEY_PCM_ENCODING) == AudioFormat.ENCODING_PCM_FLOAT
                    } else if (o >= 0) {
                        val buf = codec.getOutputBuffer(o)!!
                        buf.position(info.offset)
                        buf.limit(info.offset + info.size)
                        buf.order(ByteOrder.LITTLE_ENDIAN)
                        val bytesPerSample = if (isFloat) 4 else 2
                        val inFrames = info.size / (bytesPerSample * channels)
                        if (chunk.size < inFrames * 4) chunk = ByteArray(inFrames * 4)
                        var w = 0
                        for (f in 0 until inFrames) {
                            var l: Int
                            var r: Int
                            if (isFloat) {
                                val fl = buf.getFloat()
                                val fr = if (channels > 1) buf.getFloat() else fl
                                for (c in 2 until channels) buf.getFloat()
                                l = (fl.coerceIn(-1f, 1f) * 32767f).toInt()
                                r = (fr.coerceIn(-1f, 1f) * 32767f).toInt()
                            } else {
                                l = buf.getShort().toInt()
                                r = if (channels > 1) buf.getShort().toInt() else l
                                for (c in 2 until channels) buf.getShort()
                            }
                            chunk[w++] = (l and 0xff).toByte()
                            chunk[w++] = ((l shr 8) and 0xff).toByte()
                            chunk[w++] = (r and 0xff).toByte()
                            chunk[w++] = ((r shr 8) and 0xff).toByte()
                        }
                        os.write(chunk, 0, w)
                        frames += inFrames
                        codec.releaseOutputBuffer(o, false)
                        if (durationUs > 0) onProgress((info.presentationTimeUs.toFloat() / durationUs).coerceIn(0f, 1f))
                        if (info.flags and MediaCodec.BUFFER_FLAG_END_OF_STREAM != 0) outputDone = true
                    }
                }
            }
        } finally {
            try {
                codec.stop()
            } catch (_: Exception) {
            }
            codec.release()
            extractor.release()
        }
        if (frames == 0L) throw IOException("No se pudo decodificar el audio")
        return DecodedTrack(displayName(context, uri), out, sampleRate, frames)
    }
}
