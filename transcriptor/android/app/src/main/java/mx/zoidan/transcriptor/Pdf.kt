package mx.zoidan.transcriptor

import android.graphics.Color
import android.graphics.Typeface
import android.graphics.pdf.PdfDocument
import android.text.Layout
import android.text.SpannableStringBuilder
import android.text.Spanned
import android.text.StaticLayout
import android.text.TextPaint
import android.text.style.ForegroundColorSpan
import android.text.style.RelativeSizeSpan
import java.io.ByteArrayOutputStream

/** Genera el PDF de una transcripción, tamaño carta. */
object Pdf {
    private const val ANCHO = 612
    private const val ALTO = 792
    private const val MARGEN = 60

    private fun pintura(tam: Float, color: String, tipo: Typeface = Typeface.DEFAULT) = TextPaint().apply {
        isAntiAlias = true
        textSize = tam
        this.color = Color.parseColor(color)
        typeface = tipo
    }

    private fun bloque(t: CharSequence, p: TextPaint) =
        StaticLayout.Builder.obtain(t, 0, t.length, p, ANCHO - 2 * MARGEN)
            .setAlignment(Layout.Alignment.ALIGN_NORMAL).setLineSpacing(0f, 1.25f).build()

    fun crear(titulo: String, datos: String, segmentos: List<Segmento>, tiempos: Boolean): ByteArray {
        val texto = pintura(11f, "#161616")
        val bloques = mutableListOf(
            bloque(titulo, pintura(20f, "#161616", Typeface.DEFAULT_BOLD)) to 6,
            bloque(datos, pintura(9f, "#5d5d58")) to 14,
        )
        Texto.parrafos(segmentos).mapTo(bloques) { p ->
            val t = SpannableStringBuilder()
            if (tiempos) {
                t.append(Texto.reloj(p.inicio))
                t.setSpan(ForegroundColorSpan(Color.parseColor("#5d5d58")), 0, t.length, Spanned.SPAN_EXCLUSIVE_EXCLUSIVE)
                t.setSpan(RelativeSizeSpan(0.82f), 0, t.length, Spanned.SPAN_EXCLUSIVE_EXCLUSIVE)
                t.append("   ")
            }
            bloque(t.append(p.texto), texto) to 9
        }

        val doc = PdfDocument()
        try {
            var n = 0
            var pagina: PdfDocument.Page? = null
            var y = 0
            val fondo = ALTO - MARGEN
            for ((b, despues) in bloques) {
                var linea = 0
                while (linea < b.lineCount) {
                    val alto = b.getLineBottom(linea) - b.getLineTop(linea)
                    if (pagina == null || (y + alto > fondo && y > MARGEN)) {
                        pagina?.let { doc.finishPage(it) }
                        pagina = doc.startPage(PdfDocument.PageInfo.Builder(ANCHO, ALTO, ++n).create())
                        y = MARGEN
                    }
                    // Todas las líneas del bloque que caben en esta página, recortadas.
                    val arriba = b.getLineTop(linea)
                    var ultima = linea
                    while (ultima + 1 < b.lineCount && y + b.getLineBottom(ultima + 1) - arriba <= fondo) ultima++
                    val abajo = b.getLineBottom(ultima)
                    pagina!!.canvas.apply {
                        save()
                        clipRect(0, y, ANCHO, y + abajo - arriba)
                        translate(MARGEN.toFloat(), (y - arriba).toFloat())
                        b.draw(this)
                        restore()
                    }
                    y += abajo - arriba
                    linea = ultima + 1
                }
                y += despues
            }
            pagina?.let { doc.finishPage(it) }
            return ByteArrayOutputStream().also { doc.writeTo(it) }.toByteArray()
        } finally {
            doc.close()
        }
    }
}
