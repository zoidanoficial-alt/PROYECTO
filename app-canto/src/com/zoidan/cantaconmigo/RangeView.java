package com.zoidan.cantaconmigo;

import android.content.Context;
import android.graphics.Canvas;
import android.graphics.Paint;
import android.graphics.RectF;
import android.view.View;

/** Teclado vertical con rango extremo (morado), tesitura cómoda (verde) y estabilidad de la voz. */
final class RangeView extends View {
    static final int LOW = 36;  // Do2
    static final int HIGH = 86; // Re6

    private final Paint paint = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final RectF rect = new RectF();
    int lowest = -1;
    int highest = -1;
    int tessLow = -1;
    int tessHigh = -1;
    int stability = -1; // 0-100
    float current = Float.NaN;
    float holdProgress; // 0-1, cuánto llevas sosteniendo la nota actual

    RangeView(Context c) {
        super(c);
    }

    void reset() {
        lowest = highest = tessLow = tessHigh = stability = -1;
        current = Float.NaN;
        holdProgress = 0;
        invalidate();
    }

    @Override
    protected void onDraw(Canvas c) {
        float w = getWidth();
        float h = getHeight();
        paint.setColor(Ui.CARD);
        rect.set(0, 0, w, h);
        c.drawRoundRect(rect, Ui.dp(18), Ui.dp(18), paint);
        float top = Ui.dp(14);
        float bot = h - Ui.dp(14);
        float keyH = (bot - top) / (HIGH - LOW + 1);
        float kx = Ui.dp(58);
        float kw = Ui.dp(54);
        paint.setTextAlign(Paint.Align.RIGHT);
        paint.setTextSize(Math.min(Ui.dp(12), keyH * 1.8f));
        for (int m = LOW; m <= HIGH; m++) {
            float y1 = bot - (m - LOW) * keyH;
            float y0 = y1 - keyH;
            boolean inRange = lowest > 0 && m >= lowest && m <= highest;
            boolean inTess = tessLow > 0 && m >= tessLow && m <= tessHigh;
            boolean nat = Notes.isNatural(m);
            int col;
            if (inTess) {
                col = nat ? 0xFF5FE3AE : 0xFF2A9D6E;
            } else if (inRange) {
                col = nat ? 0xFF9C84FF : 0xFF5A3FD0;
            } else {
                col = nat ? 0xFFDADAE6 : 0xFF3A3A50;
            }
            paint.setColor(col);
            rect.set(kx, y0 + 0.5f, kx + (nat ? kw : kw * 0.62f), y1 - 0.5f);
            c.drawRect(rect, paint);
            if (Notes.pitchClass(m) == 0) {
                paint.setColor(Ui.SUB);
                c.drawText(Notes.name(m), kx - Ui.dp(6), y1 - keyH * 0.1f, paint);
            }
        }
        if (!Float.isNaN(current)) {
            float y = bot - (current - LOW + 0.5f) * keyH;
            y = Math.max(top, Math.min(bot, y));
            paint.setColor(Ui.ORANGE);
            paint.setStrokeWidth(Ui.dp(2));
            c.drawLine(kx, y, kx + kw + Ui.dp(10), y, paint);
            c.drawCircle(kx + kw + Ui.dp(18), y, Ui.dp(8) + Ui.dp(5) * holdProgress, paint);
        }

        float tx = kx + kw + Ui.dp(42);
        float lineH = (h - Ui.dp(20)) / 5f;
        float y = Ui.dp(10) + lineH * 0.42f;
        label(c, "Ahora", Float.isNaN(current) ? "—" : Notes.full(Math.round(current)), Ui.ORANGE, tx, y);
        y += lineH;
        label(c, "Rango (extremos)", lowest > 0 ? Notes.name(lowest) + " – " + Notes.name(highest) : "—", 0xFF9C84FF, tx, y);
        y += lineH;
        label(c, "Tesitura (cómoda)", tessLow > 0 ? Notes.name(tessLow) + " – " + Notes.name(tessHigh) : "—", Ui.GREEN, tx, y);
        y += lineH;
        label(c, "Estabilidad", stability >= 0 ? stability + "%" : "—", Ui.ACCENT2, tx, y);
        y += lineH;
        if (lowest > 0 && highest > lowest) {
            label(c, "Amplitud", (highest - lowest) + " semitonos", Ui.TEXT, tx, y);
        }
    }

    private void label(Canvas c, String title, String value, int color, float x, float y) {
        paint.setTextAlign(Paint.Align.LEFT);
        paint.setColor(Ui.SUB);
        paint.setTextSize(Ui.dp(13));
        c.drawText(title, x, y, paint);
        paint.setColor(color);
        paint.setFakeBoldText(true);
        paint.setTextSize(Ui.dp(value.length() > 9 ? 19 : 26));
        c.drawText(value, x, y + Ui.dp(30), paint);
        paint.setFakeBoldText(false);
    }
}
