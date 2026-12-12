package com.orbita.espacial.ui

import android.content.Context
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import android.graphics.Path
import android.graphics.RectF
import android.util.AttributeSet
import android.view.MotionEvent
import android.view.View
import com.orbita.espacial.scene.AudioObject
import com.orbita.espacial.scene.SceneManager
import kotlin.math.atan2
import kotlin.math.cos
import kotlin.math.exp
import kotlin.math.hypot
import kotlin.math.ln
import kotlin.math.min
import kotlin.math.sin

/**
 * Editor espacial visto desde arriba: tu cabeza al centro (la nariz apunta al
 * frente) y los objetos de audio alrededor. Arrastra un objeto para cambiar su
 * dirección y distancia; la elevación se ajusta con el control de abajo.
 * La escala de distancia es logarítmica (0.3 m a 10 m) para poder trabajar
 * igual de fino cerca que lejos.
 */
class SceneView @JvmOverloads constructor(
    context: Context, attrs: AttributeSet? = null,
) : View(context, attrs) {

    var scene: SceneManager? = null
    var selected: AudioObject? = null
        set(v) {
            field = v
            invalidate()
        }
    var headYawDeg = 0f
        set(v) {
            field = v
            invalidate()
        }
    var onSelect: ((AudioObject) -> Unit)? = null
    var onMove: ((AudioObject) -> Unit)? = null

    private val density = resources.displayMetrics.density
    private val ringPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        style = Paint.Style.STROKE
        strokeWidth = 1f * density
        color = 0x33FFFFFF
    }
    private val axisPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        strokeWidth = 1f * density
        color = 0x1FFFFFFF
    }
    private val labelPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        color = 0x80FFFFFF.toInt()
        textSize = 11f * density
        textAlign = Paint.Align.CENTER
    }
    private val headPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply { color = 0xFF2A2A34.toInt() }
    private val headStroke = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        style = Paint.Style.STROKE
        strokeWidth = 2f * density
        color = 0xFFDADAE6.toInt()
    }
    private val objPaint = Paint(Paint.ANTI_ALIAS_FLAG)
    private val glowPaint = Paint(Paint.ANTI_ALIAS_FLAG)
    private val selPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        style = Paint.Style.STROKE
        strokeWidth = 2.5f * density
        color = Color.WHITE
    }
    private val namePaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        color = Color.WHITE
        textSize = 12f * density
        textAlign = Paint.Align.CENTER
        isFakeBoldText = true
    }
    private val linePaint = Paint(Paint.ANTI_ALIAS_FLAG).apply { strokeWidth = 1.5f * density }

    private var dragging: AudioObject? = null

    override fun onMeasure(widthMeasureSpec: Int, heightMeasureSpec: Int) {
        val w = MeasureSpec.getSize(widthMeasureSpec)
        setMeasuredDimension(w, w)
    }

    private val cx get() = width / 2f
    private val cy get() = height / 2f
    private val radius get() = min(width, height) / 2f - 26f * density

    private fun distToR(d: Float) = radius * (ln(1f + d) / ln(1f + MAX_D))
    private fun rToDist(r: Float) = exp(r / radius * ln(1f + MAX_D)) - 1f

    private fun objPos(o: AudioObject): Pair<Float, Float> {
        val r = distToR(o.distance * cos(Math.toRadians(o.elevation.toDouble())).toFloat().coerceAtLeast(0.05f))
        val a = Math.toRadians(o.azimuth.toDouble())
        return Pair(cx + (r * sin(a)).toFloat(), cy - (r * cos(a)).toFloat())
    }

    override fun onDraw(canvas: Canvas) {
        // Anillos de distancia
        for (d in floatArrayOf(0.5f, 1f, 2f, 5f, 10f)) {
            val r = distToR(d)
            canvas.drawCircle(cx, cy, r, ringPaint)
            canvas.drawText(if (d < 1f) "${(d * 100).toInt()} cm" else "${d.toInt()} m", cx + r * 0.7071f + 14f * density, cy - r * 0.7071f, labelPaint)
        }
        canvas.drawLine(cx, cy - radius, cx, cy + radius, axisPaint)
        canvas.drawLine(cx - radius, cy, cx + radius, cy, axisPaint)
        canvas.drawText("FRENTE", cx, cy - radius - 8f * density, labelPaint)
        canvas.drawText("ATRÁS", cx, cy + radius + 18f * density, labelPaint)
        canvas.save()
        canvas.rotate(-90f, cx - radius - 10f * density, cy)
        canvas.drawText("IZQ", cx - radius - 10f * density, cy, labelPaint)
        canvas.restore()
        canvas.save()
        canvas.rotate(90f, cx + radius + 10f * density, cy)
        canvas.drawText("DER", cx + radius + 10f * density, cy, labelPaint)
        canvas.restore()

        drawHead(canvas)

        val sc = scene ?: return
        val anySolo = sc.objects.any { it.solo }
        // Primero los más bajos, para que los elevados queden encima.
        for (o in sc.objects.sortedBy { it.elevation }) {
            val (x, y) = objPos(o)
            val silent = o.muted || (anySolo && !o.solo)
            val alpha = if (silent) 70 else 255
            linePaint.color = (o.color and 0x00FFFFFF) or (0x40 shl 24)
            canvas.drawLine(cx, cy, x, y, linePaint)
            // Más arriba = círculo más grande (se ve "más cerca" desde arriba).
            val size = (15f + o.elevation / 90f * 7f).coerceIn(9f, 24f) * density
            glowPaint.color = (o.color and 0x00FFFFFF) or ((if (silent) 0x10 else 0x35) shl 24)
            canvas.drawCircle(x, y, size * 1.7f, glowPaint)
            objPaint.color = o.color
            objPaint.alpha = alpha
            canvas.drawCircle(x, y, size, objPaint)
            if (o === selected) canvas.drawCircle(x, y, size + 4f * density, selPaint)
            namePaint.alpha = alpha
            canvas.drawText(o.name, x, y + size + 15f * density, namePaint)
            if (o.elevation.toInt() != 0) {
                val tag = (if (o.elevation > 0) "↑" else "↓") + "${kotlin.math.abs(o.elevation.toInt())}°"
                canvas.drawText(tag, x, y + 4f * density, labelPaint.apply { color = 0xCC000000.toInt() })
                labelPaint.color = 0x80FFFFFF.toInt()
            }
        }
    }

    private fun drawHead(canvas: Canvas) {
        val hr = distToR(0.2f).coerceAtLeast(14f * density)
        canvas.save()
        canvas.rotate(headYawDeg, cx, cy)
        // Orejas
        val ear = RectF()
        ear.set(cx - hr - 5f * density, cy - 8f * density, cx - hr + 5f * density, cy + 8f * density)
        canvas.drawOval(ear, headPaint)
        canvas.drawOval(ear, headStroke)
        ear.set(cx + hr - 5f * density, cy - 8f * density, cx + hr + 5f * density, cy + 8f * density)
        canvas.drawOval(ear, headPaint)
        canvas.drawOval(ear, headStroke)
        // Cabeza y nariz
        canvas.drawCircle(cx, cy, hr, headPaint)
        canvas.drawCircle(cx, cy, hr, headStroke)
        val nose = Path().apply {
            moveTo(cx - 6f * density, cy - hr + 2f * density)
            lineTo(cx, cy - hr - 9f * density)
            lineTo(cx + 6f * density, cy - hr + 2f * density)
        }
        canvas.drawPath(nose, headStroke)
        canvas.restore()
    }

    override fun onTouchEvent(e: MotionEvent): Boolean {
        val sc = scene ?: return false
        when (e.actionMasked) {
            MotionEvent.ACTION_DOWN -> {
                var best: AudioObject? = null
                var bestD = 40f * density
                for (o in sc.objects) {
                    val (x, y) = objPos(o)
                    val d = hypot(e.x - x, e.y - y)
                    if (d < bestD) {
                        bestD = d
                        best = o
                    }
                }
                if (best == null) return false
                dragging = best
                selected = best
                onSelect?.invoke(best)
                parent?.requestDisallowInterceptTouchEvent(true)
                return true
            }
            MotionEvent.ACTION_MOVE -> {
                val o = dragging ?: return false
                val dx = e.x - cx
                val dy = e.y - cy
                o.azimuth = Math.toDegrees(atan2(dx, -dy).toDouble()).toFloat()
                val horizontal = rToDist(hypot(dx, dy).coerceAtMost(radius))
                val c = cos(Math.toRadians(o.elevation.toDouble())).toFloat().coerceAtLeast(0.05f)
                o.distance = (horizontal / c).coerceIn(MIN_D, MAX_D)
                onMove?.invoke(o)
                invalidate()
                return true
            }
            MotionEvent.ACTION_UP, MotionEvent.ACTION_CANCEL -> {
                dragging = null
                parent?.requestDisallowInterceptTouchEvent(false)
                return true
            }
        }
        return false
    }

    companion object {
        const val MIN_D = 0.3f
        const val MAX_D = 10f
    }
}
