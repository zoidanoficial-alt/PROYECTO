package com.zoidan.cantaconmigo;

import android.content.Context;
import android.graphics.Canvas;
import android.graphics.Paint;
import android.graphics.RectF;
import android.os.SystemClock;
import android.view.View;

import java.util.ArrayList;

/** Partitura tipo "piano roll": notas objetivo, cursor de tiempo y la línea del tono cantado. */
final class ExerciseView extends View {
    static final int IDLE = 0;
    static final int LISTEN = 1;
    static final int COUNT_IN = 2;
    static final int SING = 3;
    static final int DONE = 4;

    private final Paint paint = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final RectF rect = new RectF();
    private Exercise ex;
    private int tonic;
    private int state = IDLE;
    private long t0;
    private double countIn;
    private final ArrayList<float[]> samples = new ArrayList<float[]>(); // {tiempo, midiDoblado o NaN}
    private float[] noteScores;
    private int score = -1;

    ExerciseView(Context c) {
        super(c);
    }

    void setExercise(Exercise e, int tonicMidi) {
        ex = e;
        tonic = tonicMidi;
        state = IDLE;
        samples.clear();
        invalidate();
    }

    int state() {
        return state;
    }

    void startListen() {
        state = LISTEN;
        t0 = SystemClock.uptimeMillis();
        invalidate();
    }

    void startSing(double countInSec) {
        state = COUNT_IN;
        countIn = countInSec;
        samples.clear();
        score = -1;
        noteScores = null;
        t0 = SystemClock.uptimeMillis();
        invalidate();
    }

    void stopPlayback() {
        if (state == LISTEN || state == COUNT_IN || state == SING) {
            state = score >= 0 ? DONE : IDLE;
        }
        invalidate();
    }

    /** Tiempo (s) dentro del ejercicio; negativo durante la cuenta atrás. */
    double elapsed() {
        double t = (SystemClock.uptimeMillis() - t0) / 1000.0;
        return state == LISTEN ? t : t - countIn;
    }

    private int targetIndexAt(double t) {
        for (int i = 0; i < ex.steps.length; i++) {
            if (t >= ex.startOf(i) && t < ex.startOf(i) + ex.durOf(i)) {
                return i;
            }
        }
        return -1;
    }

    void addPitch(float hz) {
        if (state != COUNT_IN && state != SING) {
            return;
        }
        double t = elapsed();
        if (t < 0) {
            return;
        }
        state = SING;
        int idx = targetIndexAt(t);
        float m = Float.NaN;
        if (hz > 0) {
            m = (float) Notes.freqToMidi(hz);
            if (idx >= 0) {
                m = Notes.foldToOctave(m, tonic + ex.steps[idx]);
            }
        }
        samples.add(new float[]{(float) t, m});
    }

    /** Calcula la puntuación 0-100 y la guarda en la vista. */
    int finish() {
        noteScores = new float[ex.steps.length];
        float total = 0;
        for (int i = 0; i < ex.steps.length; i++) {
            double s = ex.startOf(i) + Math.min(0.18, ex.durOf(i) * 0.3);
            double e = ex.startOf(i) + ex.durOf(i);
            float target = tonic + ex.steps[i];
            int n = 0, hit = 0;
            for (float[] p : samples) {
                if (p[0] >= s && p[0] < e) {
                    n++;
                    if (!Float.isNaN(p[1]) && Math.abs(p[1] - target) <= 0.5f) {
                        hit++;
                    }
                }
            }
            noteScores[i] = n == 0 ? 0 : Math.min(1f, hit / (n * 0.85f));
            total += noteScores[i];
        }
        score = Math.round(100f * total / ex.steps.length);
        state = DONE;
        invalidate();
        return score;
    }

    @Override
    protected void onDraw(Canvas c) {
        if (ex == null) {
            return;
        }
        float w = getWidth();
        float h = getHeight();
        paint.setColor(Ui.CARD);
        rect.set(0, 0, w, h);
        c.drawRoundRect(rect, Ui.dp(18), Ui.dp(18), paint);

        int lo = tonic + ex.minStep() - 2;
        int hi = tonic + ex.maxStep() + 2;
        float left = Ui.dp(56);
        float right = w - Ui.dp(14);
        float top = Ui.dp(16);
        float bot = h - Ui.dp(16);
        float rowH = (bot - top) / (hi - lo + 1);
        double total = ex.totalSeconds();

        // filas
        paint.setTextAlign(Paint.Align.RIGHT);
        paint.setTextSize(Math.min(Ui.dp(13), rowH * 0.8f));
        for (int m = lo; m <= hi; m++) {
            float y = bot - (m - lo + 0.5f) * rowH;
            boolean used = false;
            for (int s : ex.steps) {
                if (tonic + s == m) {
                    used = true;
                }
            }
            paint.setColor(used ? 0x30FFFFFF : 0x10FFFFFF);
            paint.setStrokeWidth(Ui.dp(1));
            c.drawLine(left, y, right, y, paint);
            if (used) {
                paint.setColor(Ui.SUB);
                c.drawText(Notes.name(m), left - Ui.dp(6), y + paint.getTextSize() * 0.35f, paint);
            }
        }

        double t = (state == LISTEN || state == SING || state == COUNT_IN) ? elapsed() : -1;
        int current = t >= 0 ? targetIndexAt(t) : -1;

        // notas objetivo
        paint.setTextAlign(Paint.Align.CENTER);
        for (int i = 0; i < ex.steps.length; i++) {
            int m = tonic + ex.steps[i];
            float x0 = left + (float) (ex.startOf(i) / total) * (right - left);
            float x1 = left + (float) ((ex.startOf(i) + ex.durOf(i)) / total) * (right - left);
            float yc = bot - (m - lo + 0.5f) * rowH;
            float bh = Math.max(Ui.dp(10), Math.min(rowH * 1.6f, Ui.dp(30)));
            rect.set(x0 + Ui.dp(2), yc - bh / 2, x1 - Ui.dp(2), yc + bh / 2);
            int col = Ui.ACCENT;
            if (state == DONE && noteScores != null) {
                float s = noteScores[i];
                col = s >= 0.75f ? Ui.GREEN : s >= 0.4f ? Ui.ORANGE : Ui.RED;
            }
            paint.setColor(i == current ? brighten(col) : (col & 0x00FFFFFF) | 0x99000000);
            c.drawRoundRect(rect, bh / 2, bh / 2, paint);
            if (rect.width() > Ui.dp(26)) {
                paint.setColor(0xFFFFFFFF);
                paint.setTextSize(Math.min(Ui.dp(12), bh * 0.6f));
                c.drawText(Notes.nameNoOctave(m), rect.centerX(), yc + paint.getTextSize() * 0.35f, paint);
            }
        }

        // tono cantado
        paint.setStrokeWidth(Ui.dp(3.5f));
        paint.setStrokeCap(Paint.Cap.ROUND);
        float px = Float.NaN, py = Float.NaN;
        for (float[] p : samples) {
            if (Float.isNaN(p[1])) {
                px = Float.NaN;
                continue;
            }
            float x = left + (float) (p[0] / total) * (right - left);
            float y = bot - (p[1] - lo + 0.5f) * rowH;
            y = Math.max(top, Math.min(bot, y));
            int idx = targetIndexAt(p[0]);
            boolean ok = idx >= 0 && Math.abs(p[1] - (tonic + ex.steps[idx])) <= 0.5f;
            paint.setColor(ok ? Ui.GREEN : Ui.ORANGE);
            if (!Float.isNaN(px) && x - px < Ui.dp(12)) {
                c.drawLine(px, py, x, y, paint);
            } else {
                c.drawPoint(x, y, paint);
            }
            px = x;
            py = y;
        }

        // cursor
        if (t >= 0 && t <= total) {
            float x = left + (float) (t / total) * (right - left);
            paint.setColor(0xCCFFFFFF);
            paint.setStrokeWidth(Ui.dp(2));
            c.drawLine(x, top, x, bot, paint);
        }

        // cuenta atrás / resultado
        paint.setTextAlign(Paint.Align.CENTER);
        if (state == COUNT_IN) {
            double remain = -elapsed();
            if (remain > 0) {
                int n = (int) Math.ceil(remain / ex.secPerBeat);
                paint.setColor(0xDDFFFFFF);
                paint.setTextSize(Ui.dp(72));
                paint.setFakeBoldText(true);
                c.drawText(String.valueOf(n), w / 2, h / 2 + Ui.dp(24), paint);
                paint.setFakeBoldText(false);
            }
        } else if (state == IDLE) {
            paint.setColor(Ui.SUB);
            paint.setTextSize(Ui.dp(14));
            c.drawText("Pulsa «Escuchar» y luego «Cantar»", w / 2, top + Ui.dp(14), paint);
        }

        if (state == LISTEN || state == COUNT_IN || state == SING) {
            postInvalidateOnAnimation();
        }
    }

    private static int brighten(int col) {
        int r = Math.min(255, ((col >> 16) & 0xFF) + 50);
        int g = Math.min(255, ((col >> 8) & 0xFF) + 50);
        int b = Math.min(255, (col & 0xFF) + 50);
        return 0xFF000000 | (r << 16) | (g << 8) | b;
    }
}
