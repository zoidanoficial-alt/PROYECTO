package com.zoidan.cantaconmigo;

import android.content.Context;
import android.graphics.Canvas;
import android.graphics.Paint;
import android.graphics.RectF;
import android.os.SystemClock;
import android.view.View;

import java.util.ArrayList;
import java.util.Locale;

/**
 * Reto en vivo: las notas avanzan hacia la línea de "ahora" y tu voz es el instrumento.
 * Puntúa precisión, estabilidad, vibrato y detecta cuando te quedas sin aire.
 */
final class LiveView extends View {
    static final class Result {
        int points;
        int precision;
        int perfect;
        int notes;
        int vibratos;
        int breaths;
    }

    /** Reloj externo (posición del acompañamiento) en segundos; negativo durante la cuenta atrás. */
    interface Clock {
        double seconds();
    }

    private static final double PAST = 2.0;
    private static final double FUTURE = 3.5;

    private final Paint paint = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final RectF rect = new RectF();
    private Exercise ex;
    private int tonic;
    private long t0;
    private double countIn;
    private boolean running;
    private Result result;
    private Clock clock;
    private float viewLo = Float.NaN;
    private float viewHi = Float.NaN;

    // estado instantáneo
    private float curHz = -1f;
    private float curFolded = Float.NaN;
    private float curCents;
    private float barAcc;
    private double lastT;

    // acumulados
    private double accSum;
    private int accN;
    private double points;
    private double comboTime;
    private int combo = 1;
    private int perfect;
    private int vibratos;
    private int breaths;

    // nota actual
    private int noteIdx = -1;
    private double noteStart;
    private double noteVoiced;
    private double unvoicedSince = -1;
    private boolean noteBreath;
    private boolean noteVibrato;
    private float notePeak;
    private double noteAccSum;
    private int noteAccN;
    private final ArrayList<float[]> noteCents = new ArrayList<float[]>();
    private String stability = "—";
    private int stabilityColor = Ui.SUB;

    private final ArrayList<float[]> trail = new ArrayList<float[]>(); // {t, midi doblado}
    private final ArrayList<Object[]> events = new ArrayList<Object[]>(); // {texto, color, uptime}

    LiveView(Context c) {
        super(c);
    }

    void setExercise(Exercise e, int tonicMidi) {
        ex = e;
        tonic = tonicMidi;
        running = false;
        result = null;
        invalidate();
    }

    void setClock(Clock c) {
        clock = c;
    }

    void start(double countInSec) {
        countIn = countInSec;
        viewLo = Float.NaN;
        t0 = SystemClock.uptimeMillis();
        running = true;
        result = null;
        accSum = 0;
        accN = 0;
        points = 0;
        comboTime = 0;
        combo = 1;
        perfect = 0;
        vibratos = 0;
        breaths = 0;
        noteIdx = -1;
        lastT = 0;
        trail.clear();
        events.clear();
        curHz = -1f;
        curFolded = Float.NaN;
        barAcc = 0;
        stability = "—";
        stabilityColor = Ui.SUB;
        invalidate();
    }

    double now() {
        if (clock != null) {
            return clock.seconds();
        }
        return (SystemClock.uptimeMillis() - t0) / 1000.0 - countIn;
    }

    boolean isRunning() {
        return running;
    }

    private int indexAt(double t) {
        return ex.indexAt(t);
    }

    /** Nota objetivo relevante: la actual o, si no hay, la próxima (o la última). */
    private int focusIndex(double t) {
        int i = indexAt(t);
        if (i >= 0) {
            return i;
        }
        int k = ex.nextAfter(t);
        return k >= 0 ? k : ex.steps.length - 1;
    }

    private void event(String text, int color) {
        events.add(new Object[]{text, color, SystemClock.uptimeMillis()});
    }

    void onPitch(float hz, float level) {
        if (!running) {
            return;
        }
        double t = now();
        int focus = focusIndex(t);
        float target = tonic + ex.steps[focus];
        curHz = hz;
        if (hz > 0) {
            curFolded = Notes.foldToOctave((float) Notes.freqToMidi(hz), target);
            curCents = (curFolded - target) * 100f;
        } else {
            curFolded = Float.NaN;
        }
        if (t < 0) {
            lastT = 0;
            return;
        }
        double dt = Math.max(0, Math.min(0.1, t - lastT));
        lastT = t;
        trail.add(new float[]{(float) t, curFolded});

        int idx = indexAt(t);
        if (idx != noteIdx) {
            closeNote();
            if (idx >= 0) {
                openNote(idx, t);
            }
        }
        if (idx < 0) {
            barAcc *= 0.9f;
            return;
        }
        double noteEnd = ex.startOf(idx) + ex.durOf(idx);
        if (hz > 0) {
            float acc = Math.max(0f, 1f - Math.abs(curCents) / 50f);
            barAcc += (acc - barAcc) * 0.25f;
            accSum += acc;
            accN++;
            noteAccSum += acc;
            noteAccN++;
            noteVoiced += dt;
            unvoicedSince = -1;
            notePeak = Math.max(notePeak, level);
            noteCents.add(new float[]{(float) t, curCents});

            if (acc > 0.6f) {
                comboTime += dt;
            } else if (acc < 0.3f) {
                comboTime = 0;
            }
            int newCombo = 1 + Math.min(3, (int) (comboTime / 2.0));
            if (newCombo > combo) {
                event("Combo x" + newCombo, Ui.ACCENT2);
            }
            combo = newCombo;
            points += dt * 100 * acc * combo;

            if (!noteVibrato && t - noteStart > 1.2) {
                float[] v = VoiceStats.vibrato(noteCents, t - 1.0, t);
                if (v != null && Math.abs(VoiceStats.std(noteCents, t - 1.0, t)) < 80) {
                    noteVibrato = true;
                    vibratos++;
                    points += 50;
                    event(String.format(Locale.US, "¡Vibrato! +50  (%.1f Hz)", v[0]), Ui.GREEN);
                }
            }
            if (t - noteStart > 0.6) {
                float sd = noteVibrato ? VoiceStats.detrendedStd(noteCents, t - 0.6, t) * 0.5f
                        : VoiceStats.std(noteCents, t - 0.6, t);
                if (!Float.isNaN(sd)) {
                    if (sd < 10) {
                        stability = "Muy estable";
                        stabilityColor = Ui.GREEN;
                    } else if (sd < 22) {
                        stability = "Estable";
                        stabilityColor = Ui.ACCENT2;
                    } else {
                        stability = "Inestable";
                        stabilityColor = Ui.ORANGE;
                    }
                }
            }
            if (!noteBreath && noteVoiced > 0.8 && level < notePeak * 0.3f && noteEnd - t > 0.3) {
                noteBreath = true;
                breaths++;
                event("Se te acaba el aire: respira antes", Ui.ORANGE);
            }
        } else {
            barAcc *= 0.85f;
            comboTime = 0;
            combo = 1;
            if (t - noteStart > 0.3) {
                accN++;
                noteAccN++;
            }
            if (noteVoiced > 0.3 && unvoicedSince < 0) {
                unvoicedSince = t;
            }
            if (!noteBreath && unvoicedSince >= 0 && t - unvoicedSince > 0.25 && noteEnd - t > 0.3) {
                noteBreath = true;
                breaths++;
                stability = "Sin aire";
                stabilityColor = Ui.RED;
                event("¡Sin aire! Sostén hasta el final", Ui.RED);
            }
        }
    }

    private void openNote(int idx, double t) {
        noteIdx = idx;
        noteStart = ex.startOf(idx);
        noteVoiced = 0;
        unvoicedSince = -1;
        noteBreath = false;
        noteVibrato = false;
        notePeak = 0;
        noteAccSum = 0;
        noteAccN = 0;
        noteCents.clear();
    }

    private void closeNote() {
        if (noteIdx >= 0 && noteAccN > 0) {
            double a = noteAccSum / noteAccN;
            if (a > 0.85) {
                perfect++;
                points += 25;
                if (ex.durOf(noteIdx) >= 0.8) {
                    event("¡Nota perfecta! +25", Ui.GREEN);
                }
            }
        }
        noteIdx = -1;
    }

    Result finish() {
        closeNote();
        running = false;
        Result r = new Result();
        r.points = (int) Math.round(points);
        r.precision = accN == 0 ? 0 : (int) Math.round(100 * accSum / accN);
        r.perfect = perfect;
        r.notes = ex.steps.length;
        r.vibratos = vibratos;
        r.breaths = breaths;
        result = r;
        invalidate();
        return r;
    }

    // ------------------------------------------------------------------ dibujo

    private static int accColor(float acc) {
        return acc > 0.8f ? Ui.GREEN : acc > 0.5f ? Ui.ORANGE : Ui.RED;
    }

    private void text(Canvas c, String s, float x, float y, float sizeDp, int color, boolean bold, Paint.Align align) {
        paint.setStyle(Paint.Style.FILL);
        paint.setTextSize(Ui.dp(sizeDp));
        paint.setColor(color);
        paint.setFakeBoldText(bold);
        paint.setTextAlign(align);
        c.drawText(s, x, y, paint);
        paint.setFakeBoldText(false);
    }

    @Override
    protected void onDraw(Canvas c) {
        if (ex == null) {
            return;
        }
        float w = getWidth();
        float h = getHeight();
        double t = running ? now() : (result != null ? ex.totalSeconds() : -1);
        int focus = focusIndex(Math.max(0, t));
        int target = tonic + ex.steps[focus];
        boolean voiced = running && curHz > 0;

        // ---------------- tarjeta superior (HUD)
        float pad = Ui.dp(18);
        float hudH = Math.min(h * 0.55f, Ui.dp(300));
        paint.setColor(Ui.CARD);
        rect.set(0, 0, w, hudH);
        c.drawRoundRect(rect, Ui.dp(18), Ui.dp(18), paint);
        float y = pad + Ui.dp(18);
        text(c, "Alcanza " + Notes.name(target), pad, y, 19, Ui.TEXT, true, Paint.Align.LEFT);
        String badge = result != null ? "Terminado" : !running ? "Listo" : t < 0 ? "Prepárate " + (int) Math.ceil(-t) : "En vivo";
        paint.setTextSize(Ui.dp(14));
        float bw = paint.measureText(badge) + Ui.dp(22);
        paint.setColor(running && t >= 0 ? 0x333DDC97 : 0x337C5CFF);
        rect.set(w - pad - bw, y - Ui.dp(19), w - pad, y + Ui.dp(7));
        c.drawRoundRect(rect, Ui.dp(13), Ui.dp(13), paint);
        text(c, badge, w - pad - bw / 2, y, 14, running && t >= 0 ? Ui.GREEN : Ui.ACCENT2, true, Paint.Align.CENTER);

        y += Ui.dp(50);
        text(c, String.format(Locale.US, "%.0f Hz", Notes.midiToFreq(target)), pad, y, 42, Ui.GREEN, true, Paint.Align.LEFT);
        y += Ui.dp(26);
        text(c, "NOTA OBJETIVO · " + Notes.full(target).toUpperCase(Locale.ROOT), pad, y, 13, Ui.SUB, false, Paint.Align.LEFT);

        y += Ui.dp(18);
        paint.setColor(Ui.CARD2);
        rect.set(pad, y, w - pad, y + Ui.dp(12));
        c.drawRoundRect(rect, Ui.dp(6), Ui.dp(6), paint);
        paint.setColor(accColor(barAcc));
        rect.set(pad, y, pad + (w - 2 * pad) * Math.max(0.02f, barAcc), y + Ui.dp(12));
        c.drawRoundRect(rect, Ui.dp(6), Ui.dp(6), paint);

        y += Ui.dp(36);
        String you = voiced ? String.format(Locale.US, "Tu voz: %.0f Hz · %s", curHz,
                Notes.full(Math.round((float) Notes.freqToMidi(curHz)))) : "Tu voz: —";
        text(c, you, pad, y, 15, Ui.TEXT, false, Paint.Align.LEFT);
        if (voiced) {
            float acc = Math.max(0f, 1f - Math.abs(curCents) / 50f);
            text(c, String.format(Locale.US, "%+d cents", Math.round(curCents)), w - pad, y, 16, accColor(acc), true, Paint.Align.RIGHT);
        }

        y += Ui.dp(40);
        int prec = result != null ? result.precision : accN == 0 ? 0 : (int) Math.round(100 * accSum / accN);
        text(c, "Precisión", pad, y, 20, Ui.TEXT, true, Paint.Align.LEFT);
        text(c, prec + "%", w - pad, y + Ui.dp(4), 34, accColor(prec / 100f), true, Paint.Align.RIGHT);

        y += Ui.dp(30);
        text(c, "Puntos " + (int) Math.round(points) + "   ·   Combo x" + combo, pad, y, 14, Ui.ACCENT2, true, Paint.Align.LEFT);
        text(c, stability, w - pad, y, 14, stabilityColor, true, Paint.Align.RIGHT);

        // ---------------- pista
        float top = hudH + Ui.dp(12);
        float bot = h;
        paint.setColor(Ui.CARD);
        rect.set(0, top, w, bot);
        c.drawRoundRect(rect, Ui.dp(18), Ui.dp(18), paint);
        if (result != null) {
            drawResult(c, w, top, bot);
            return;
        }
        top += Ui.dp(10);
        bot -= Ui.dp(10);
        double tv = running ? t : -countIn;
        // Ventana vertical: notas visibles (mínimo una octava), con transición suave.
        int vmin = Integer.MAX_VALUE, vmax = Integer.MIN_VALUE;
        for (int i = Math.max(0, ex.nextAfter(tv - PAST - 30) - 1); i < ex.steps.length; i++) {
            if (ex.startOf(i) > tv + FUTURE) {
                break;
            }
            if (ex.startOf(i) + ex.durOf(i) < tv - PAST) {
                continue;
            }
            vmin = Math.min(vmin, tonic + ex.steps[i]);
            vmax = Math.max(vmax, tonic + ex.steps[i]);
        }
        if (vmin == Integer.MAX_VALUE) {
            vmin = vmax = target;
        }
        float wantLo = vmin - 2, wantHi = vmax + 2;
        if (wantHi - wantLo < 12) {
            float mid = (wantLo + wantHi) / 2;
            wantLo = mid - 6;
            wantHi = mid + 6;
        }
        if (Float.isNaN(viewLo)) {
            viewLo = wantLo;
            viewHi = wantHi;
        } else {
            viewLo += (wantLo - viewLo) * 0.06f;
            viewHi += (wantHi - viewHi) * 0.06f;
        }
        int lo = (int) Math.floor(viewLo);
        int hi = (int) Math.ceil(viewHi);
        float rowH = (bot - top) / (hi - lo + 1);
        float left = Ui.dp(50);
        float right = w - Ui.dp(8);
        float nowX = left + (right - left) * (float) (PAST / (PAST + FUTURE));
        float pps = (right - left) / (float) (PAST + FUTURE);
        boolean hasLyrics = ex.lyrics != null;
        if (hasLyrics) {
            bot -= Ui.dp(34);
            rowH = (bot - top) / (hi - lo + 1);
        }

        paint.setTextAlign(Paint.Align.RIGHT);
        paint.setTextSize(Math.min(Ui.dp(12), rowH * 0.8f));
        for (int m = lo; m <= hi; m++) {
            float yy = bot - (m - lo + 0.5f) * rowH;
            paint.setColor(Notes.isNatural(m) ? 0x22FFFFFF : 0x0DFFFFFF);
            paint.setStrokeWidth(Ui.dp(1));
            c.drawLine(left, yy, right, yy, paint);
            if (Notes.isNatural(m) && rowH > Ui.dp(7)) {
                paint.setColor(Ui.SUB);
                c.drawText(Notes.name(m), left - Ui.dp(6), yy + paint.getTextSize() * 0.35f, paint);
            }
        }
        c.save();
        c.clipRect(left, top, right, bot);
        for (int i = Math.max(0, ex.nextAfter(tv - PAST - 30) - 1); i < ex.steps.length; i++) {
            if (ex.startOf(i) > tv + FUTURE + 1) {
                break;
            }
            float x0 = nowX + (float) (ex.startOf(i) - tv) * pps;
            float x1 = nowX + (float) (ex.startOf(i) + ex.durOf(i) - tv) * pps;
            if (x1 < left || x0 > right) {
                continue;
            }
            int m = tonic + ex.steps[i];
            float yc = bot - (m - lo + 0.5f) * rowH;
            float bh = Math.max(Ui.dp(12), Math.min(rowH * 1.4f, Ui.dp(32)));
            rect.set(x0 + Ui.dp(2), yc - bh / 2, x1 - Ui.dp(2), yc + bh / 2);
            boolean active = tv >= ex.startOf(i) && tv < ex.startOf(i) + ex.durOf(i);
            paint.setColor(active ? Ui.ACCENT : 0x997C5CFF);
            c.drawRoundRect(rect, bh / 2, bh / 2, paint);
            String label = hasLyrics && ex.lyrics[i] != null ? ex.lyrics[i].trim() : Notes.nameNoOctave(m);
            if (rect.width() > Ui.dp(22) && label.length() > 0) {
                text(c, label, rect.left + Ui.dp(6), yc + Ui.dp(4), 12, 0xFFFFFFFF, true, Paint.Align.LEFT);
            }
        }
        paint.setStrokeWidth(Ui.dp(4));
        paint.setStrokeCap(Paint.Cap.ROUND);
        float px = Float.NaN, py = 0;
        int firstTrail = trail.size();
        while (firstTrail > 0 && trail.get(firstTrail - 1)[0] >= tv - PAST - 0.1) {
            firstTrail--;
        }
        for (int ti = firstTrail; ti < trail.size(); ti++) {
            float[] p = trail.get(ti);
            if (Float.isNaN(p[1])) {
                px = Float.NaN;
                continue;
            }
            float x = nowX + (float) (p[0] - tv) * pps;
            float yy = Math.max(top, Math.min(bot, bot - (p[1] - lo + 0.5f) * rowH));
            int idx = indexAt(p[0]);
            float acc = idx < 0 ? 0 : Math.max(0f, 1f - Math.abs(p[1] - (tonic + ex.steps[idx])) * 2f);
            paint.setColor(idx < 0 ? Ui.SUB : accColor(acc));
            if (!Float.isNaN(px)) {
                c.drawLine(px, py, x, yy, paint);
            }
            px = x;
            py = yy;
        }
        c.restore();
        paint.setColor(0xCCFFFFFF);
        paint.setStrokeWidth(Ui.dp(2));
        c.drawLine(nowX, top, nowX, bot, paint);
        if (voiced && !Float.isNaN(curFolded)) {
            float yy = Math.max(top, Math.min(bot, bot - (curFolded - lo + 0.5f) * rowH));
            paint.setColor(accColor(Math.max(0f, 1f - Math.abs(curCents) / 50f)));
            c.drawCircle(nowX, yy, Ui.dp(9), paint);
        }

        if (hasLyrics) {
            drawLyrics(c, w, bot + Ui.dp(26), tv);
        }

        // mensajes flotantes
        long nowMs = SystemClock.uptimeMillis();
        float ey = top + Ui.dp(26);
        for (int i = events.size() - 1; i >= 0; i--) {
            Object[] e = events.get(i);
            long age = nowMs - (Long) e[2];
            if (age > 1800) {
                events.remove(i);
                continue;
            }
            int alpha = (int) (255 * Math.min(1f, (1800 - age) / 500f));
            int col = ((Integer) e[1] & 0x00FFFFFF) | (alpha << 24);
            text(c, (String) e[0], w / 2, ey - age / 1800f * Ui.dp(14), 17, col, true, Paint.Align.CENTER);
            ey += Ui.dp(26);
        }
        if (running) {
            postInvalidateOnAnimation();
        }
    }

    /** Línea de letra: la sílaba actual resaltada y las siguientes. */
    private void drawLyrics(Canvas c, float w, float y, double tv) {
        int cur = indexAt(tv);
        int first = cur >= 0 ? cur : ex.nextAfter(tv);
        if (first < 0) {
            return;
        }
        // Empezar la línea en la sílaba anterior que inicia frase (espacio inicial), como máximo 6 atrás.
        int startI = first;
        for (int k = first; k >= Math.max(0, first - 6); k--) {
            startI = k;
            if (ex.lyrics[k] != null && ex.lyrics[k].startsWith(" ")) {
                break;
            }
        }
        paint.setTextSize(Ui.dp(18));
        paint.setFakeBoldText(true);
        paint.setTextAlign(Paint.Align.LEFT);
        float x = Ui.dp(14);
        for (int k = startI; k < ex.steps.length && x < w - Ui.dp(10); k++) {
            String s = ex.lyrics[k];
            if (s == null) {
                continue;
            }
            if (k > startI && s.startsWith(" ") && k > first + 2) {
                break;
            }
            if (k == startI) {
                s = s.trim();
            }
            paint.setColor(k == cur ? Ui.GREEN : k < first ? Ui.SUB : Ui.TEXT);
            c.drawText(s, x, y, paint);
            x += paint.measureText(s);
        }
        paint.setFakeBoldText(false);
    }

    private void drawResult(Canvas c, float w, float top, float bot) {
        Result r = result;
        float cx = w / 2;
        float y = top + Ui.dp(44);
        int stars = r.precision >= 85 ? 3 : r.precision >= 65 ? 2 : r.precision >= 40 ? 1 : 0;
        text(c, Ui.stars(stars), cx, y, 34, Ui.ORANGE, true, Paint.Align.CENTER);
        y += Ui.dp(44);
        text(c, r.points + " puntos", cx, y, 28, Ui.TEXT, true, Paint.Align.CENTER);
        y += Ui.dp(34);
        text(c, "Precisión " + r.precision + "%  ·  Notas perfectas " + r.perfect + "/" + r.notes, cx, y, 15, Ui.SUB, false, Paint.Align.CENTER);
        y += Ui.dp(26);
        text(c, "Vibratos " + r.vibratos + "  ·  Pérdidas de aire " + r.breaths, cx, y, 15, Ui.SUB, false, Paint.Align.CENTER);
        y += Ui.dp(34);
        String tip = r.breaths > 0 ? "Consejo: respira antes de cada frase y dosifica el aire."
                : r.precision < 65 ? "Consejo: escucha la nota antes y empieza suave."
                : r.vibratos == 0 && ex.durOf(0) >= 2 ? "Reto extra: añade vibrato al final de las notas largas."
                : "¡Muy bien! Prueba un reto más difícil.";
        text(c, tip, cx, Math.min(y, bot - Ui.dp(14)), 14, Ui.ACCENT2, false, Paint.Align.CENTER);
    }
}
