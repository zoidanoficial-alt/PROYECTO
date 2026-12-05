package com.zoidan.cantaconmigo;

import android.content.Context;
import android.graphics.Canvas;
import android.graphics.Paint;
import android.graphics.RectF;
import android.view.View;

/** Muestra un teclado vertical con el rango vocal detectado (nota más grave y más aguda). */
final class RangeView extends View {
    static final int LOW = 36;  // Do2
    static final int HIGH = 84; // Do6

    private final Paint paint = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final RectF rect = new RectF();
    int lowest = -1;
    int highest = -1;
    float current = Float.NaN;

    RangeView(Context c) {
        super(c);
    }

    @Override
    protected void onDraw(Canvas c) {
        float w = getWidth();
        float h = getHeight();
        float top = Ui.dp(12);
        float bot = h - Ui.dp(12);
        float keyH = (bot - top) / (HIGH - LOW + 1);
        float kx = Ui.dp(70);
        float kw = Ui.dp(60);
        paint.setTextAlign(Paint.Align.RIGHT);
        paint.setTextSize(Math.min(Ui.dp(12), keyH * 1.6f));
        for (int m = LOW; m <= HIGH; m++) {
            float y1 = bot - (m - LOW) * keyH;
            float y0 = y1 - keyH;
            boolean inRange = lowest > 0 && m >= lowest && m <= highest;
            boolean nat = Notes.isNatural(m);
            int col = inRange ? (nat ? 0xFF9C84FF : 0xFF5A3FD0) : (nat ? 0xFFDADAE6 : 0xFF3A3A50);
            paint.setColor(col);
            rect.set(kx, y0 + 0.5f, kx + (nat ? kw : kw * 0.65f), y1 - 0.5f);
            c.drawRect(rect, paint);
            if (Notes.pitchClass(m) == 0) {
                paint.setColor(Ui.SUB);
                c.drawText(Notes.name(m), kx - Ui.dp(8), y1 - keyH * 0.1f, paint);
            }
        }
        if (!Float.isNaN(current)) {
            float y = bot - (current - LOW + 0.5f) * keyH;
            y = Math.max(top, Math.min(bot, y));
            paint.setColor(Ui.GREEN);
            c.drawCircle(kx + kw + Ui.dp(18), y, Ui.dp(9), paint);
            paint.setStrokeWidth(Ui.dp(2));
            c.drawLine(kx, y, kx + kw + Ui.dp(10), y, paint);
        }
        paint.setTextAlign(Paint.Align.LEFT);
        float tx = kx + kw + Ui.dp(44);
        paint.setColor(Ui.SUB);
        paint.setTextSize(Ui.dp(15));
        c.drawText("Ahora", tx, h * 0.18f, paint);
        c.drawText("Más aguda", tx, h * 0.42f, paint);
        c.drawText("Más grave", tx, h * 0.66f, paint);
        paint.setFakeBoldText(true);
        paint.setTextSize(Ui.dp(34));
        paint.setColor(Ui.TEXT);
        c.drawText(Float.isNaN(current) ? "—" : Notes.name(Math.round(current)), tx, h * 0.18f + Ui.dp(40), paint);
        paint.setColor(Ui.ACCENT2);
        c.drawText(highest > 0 ? Notes.name(highest) : "—", tx, h * 0.42f + Ui.dp(40), paint);
        c.drawText(lowest > 0 ? Notes.name(lowest) : "—", tx, h * 0.66f + Ui.dp(40), paint);
        paint.setFakeBoldText(false);
        if (lowest > 0 && highest > lowest) {
            paint.setColor(Ui.SUB);
            paint.setTextSize(Ui.dp(14));
            c.drawText((highest - lowest) + " semitonos", tx, h * 0.86f, paint);
        }
    }
}
