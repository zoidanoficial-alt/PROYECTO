package com.zoidan.cantaconmigo;

import android.content.Context;
import android.graphics.Canvas;
import android.graphics.Paint;
import android.graphics.RectF;
import android.os.SystemClock;
import android.view.View;

/** Afinador: nota actual, medidor de cents e historial del tono cantado. */
final class TunerView extends View {
    private static final int HISTORY = 260;

    private final Paint paint = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final float[] history = new float[HISTORY];
    private int histPos;
    private float midi = Float.NaN;
    private float hz = -1f;
    private long lastVoiced;
    private float viewCenter = 60f;
    private float level;

    TunerView(Context c) {
        super(c);
        for (int i = 0; i < HISTORY; i++) {
            history[i] = Float.NaN;
        }
    }

    void push(float newHz, float lvl) {
        level = lvl;
        if (newHz > 0) {
            hz = newHz;
            midi = (float) Notes.freqToMidi(newHz);
            lastVoiced = SystemClock.uptimeMillis();
            history[histPos % HISTORY] = midi;
        } else {
            history[histPos % HISTORY] = Float.NaN;
        }
        histPos++;
        invalidate();
    }

    private boolean voiced() {
        return !Float.isNaN(midi) && SystemClock.uptimeMillis() - lastVoiced < 450;
    }

    @Override
    protected void onDraw(Canvas c) {
        float w = getWidth();
        float h = getHeight();
        float top = h * 0.42f;
        boolean on = voiced();
        int nearest = on ? Math.round(midi) : 0;
        float cents = on ? (midi - nearest) * 100f : 0f;
        int color = !on ? Ui.SUB : Math.abs(cents) < 10 ? Ui.GREEN : Math.abs(cents) < 25 ? Ui.ORANGE : Ui.RED;

        paint.setTextAlign(Paint.Align.CENTER);
        paint.setStyle(Paint.Style.FILL);
        paint.setColor(color);
        paint.setFakeBoldText(true);
        paint.setTextSize(Ui.dp(76));
        c.drawText(on ? Notes.nameNoOctave(nearest) : "—", w / 2, top * 0.42f, paint);
        paint.setFakeBoldText(false);
        paint.setTextSize(Ui.dp(18));
        paint.setColor(Ui.SUB);
        String sub = on ? String.format(java.util.Locale.US, "%s  ·  %.1f Hz  ·  %+d cents", Notes.name(nearest), hz, Math.round(cents))
                : "Canta una nota «aaa»…";
        c.drawText(sub, w / 2, top * 0.42f + Ui.dp(32), paint);

        // Medidor de cents
        float mx = Ui.dp(28);
        float my = top * 0.80f;
        float mw = w - 2 * mx;
        paint.setColor(Ui.CARD2);
        c.drawRoundRect(new RectF(mx, my - Ui.dp(6), mx + mw, my + Ui.dp(6)), Ui.dp(6), Ui.dp(6), paint);
        paint.setColor(0x553DDC97);
        c.drawRoundRect(new RectF(mx + mw * 0.4f, my - Ui.dp(6), mx + mw * 0.6f, my + Ui.dp(6)), Ui.dp(6), Ui.dp(6), paint);
        paint.setColor(Ui.SUB);
        paint.setTextSize(Ui.dp(12));
        c.drawText("♭ grave", mx + Ui.dp(26), my + Ui.dp(26), paint);
        c.drawText("afinado", w / 2, my + Ui.dp(26), paint);
        c.drawText("agudo ♯", mx + mw - Ui.dp(26), my + Ui.dp(26), paint);
        if (on) {
            float nx = mx + mw * (0.5f + Math.max(-50f, Math.min(50f, cents)) / 100f);
            paint.setColor(color);
            c.drawCircle(nx, my, Ui.dp(13), paint);
        }
        // nivel de entrada
        paint.setColor(Ui.ACCENT);
        float lw = Math.min(1f, level * 8f) * mw;
        c.drawRect(mx, my + Ui.dp(38), mx + lw, my + Ui.dp(41), paint);

        // Historial
        float gTop = top + Ui.dp(16);
        float gBot = h - Ui.dp(12);
        float gH = gBot - gTop;
        paint.setColor(Ui.CARD);
        c.drawRoundRect(new RectF(Ui.dp(12), gTop, w - Ui.dp(12), gBot), Ui.dp(18), Ui.dp(18), paint);
        if (on) {
            viewCenter += (nearest - viewCenter) * 0.08f;
        }
        float span = 14f;
        float lo = viewCenter - span / 2;
        float left = Ui.dp(64);
        float right = w - Ui.dp(24);
        paint.setTextAlign(Paint.Align.RIGHT);
        paint.setTextSize(Ui.dp(12));
        for (int m = (int) Math.floor(lo); m <= (int) Math.ceil(lo + span); m++) {
            float y = gBot - (m - lo) / span * gH;
            if (y < gTop + Ui.dp(6) || y > gBot - Ui.dp(6)) {
                continue;
            }
            boolean nat = Notes.isNatural(m);
            paint.setColor(nat ? 0x33FFFFFF : 0x14FFFFFF);
            paint.setStrokeWidth(Ui.dp(1));
            c.drawLine(left, y, right, y, paint);
            if (nat) {
                paint.setColor(Ui.SUB);
                c.drawText(Notes.name(m), left - Ui.dp(8), y + Ui.dp(4), paint);
            }
        }
        float step = (right - left) / (HISTORY - 1);
        paint.setStrokeWidth(Ui.dp(4));
        paint.setStrokeCap(Paint.Cap.ROUND);
        float px = Float.NaN, py = Float.NaN;
        for (int i = 0; i < HISTORY; i++) {
            int idx = (histPos + i) % HISTORY;
            float v = history[idx];
            float x = left + i * step;
            if (Float.isNaN(v)) {
                px = Float.NaN;
                continue;
            }
            float y = gBot - (v - lo) / span * gH;
            y = Math.max(gTop + Ui.dp(4), Math.min(gBot - Ui.dp(4), y));
            float dev = Math.abs(v - Math.round(v)) * 100f;
            paint.setColor(dev < 10 ? Ui.GREEN : dev < 25 ? Ui.ORANGE : Ui.RED);
            if (!Float.isNaN(px)) {
                c.drawLine(px, py, x, y, paint);
            } else {
                c.drawPoint(x, y, paint);
            }
            px = x;
            py = y;
        }
    }
}
