package com.zoidan.cantaconmigo;

import android.content.Context;
import android.graphics.Canvas;
import android.graphics.Paint;
import android.graphics.RectF;
import android.view.View;

/** Juego de oído: anillo de progreso que se llena mientras cantas la nota objetivo afinada. */
final class MatchView extends View {
    private final Paint paint = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final RectF rect = new RectF();
    int target = 60;
    boolean revealed;
    float progress;
    float sungFolded = Float.NaN;
    String message = "";

    MatchView(Context c) {
        super(c);
    }

    @Override
    protected void onDraw(Canvas c) {
        float w = getWidth();
        float h = getHeight();
        float cx = w / 2;
        float cy = h * 0.42f;
        float r = Math.min(w, h) * 0.32f;
        paint.setStyle(Paint.Style.STROKE);
        paint.setStrokeWidth(Ui.dp(14));
        paint.setStrokeCap(Paint.Cap.ROUND);
        paint.setColor(Ui.CARD2);
        rect.set(cx - r, cy - r, cx + r, cy + r);
        c.drawOval(rect, paint);
        paint.setColor(progress >= 1f ? Ui.GREEN : Ui.ACCENT);
        c.drawArc(rect, -90, 360 * Math.min(1f, progress), false, paint);

        paint.setStyle(Paint.Style.FILL);
        paint.setTextAlign(Paint.Align.CENTER);
        paint.setFakeBoldText(true);
        paint.setTextSize(Ui.dp(58));
        paint.setColor(revealed ? Ui.GREEN : Ui.TEXT);
        c.drawText(revealed ? Notes.nameNoOctave(target) : "?", cx, cy + Ui.dp(8), paint);
        paint.setFakeBoldText(false);

        boolean has = !Float.isNaN(sungFolded);
        float diff = has ? (sungFolded - target) * 100f : 0f;
        paint.setTextSize(Ui.dp(16));
        paint.setColor(Ui.SUB);
        String hint;
        if (!has) {
            hint = "Escucha y canta la nota";
        } else if (Math.abs(diff) <= 35) {
            hint = "¡Ahí! Mantén…";
        } else if (diff < 0) {
            hint = "Sube ↑ (" + Math.round(-diff) + " cents)";
        } else {
            hint = "Baja ↓ (" + Math.round(diff) + " cents)";
        }
        c.drawText(hint, cx, cy + Ui.dp(40), paint);

        // indicador vertical de dirección
        float mx = w - Ui.dp(36);
        float top = cy - r;
        float bot = cy + r;
        paint.setColor(Ui.CARD2);
        rect.set(mx - Ui.dp(5), top, mx + Ui.dp(5), bot);
        c.drawRoundRect(rect, Ui.dp(5), Ui.dp(5), paint);
        paint.setColor(0x553DDC97);
        float band = (bot - top) * 0.35f / 6f;
        rect.set(mx - Ui.dp(5), (top + bot) / 2 - band, mx + Ui.dp(5), (top + bot) / 2 + band);
        c.drawRect(rect, paint);
        if (has) {
            float clamped = Math.max(-300f, Math.min(300f, diff));
            float y = (top + bot) / 2 - clamped / 300f * (bot - top) / 2;
            paint.setColor(Math.abs(diff) <= 35 ? Ui.GREEN : Ui.ORANGE);
            c.drawCircle(mx, y, Ui.dp(11), paint);
        }

        paint.setColor(Ui.TEXT);
        paint.setTextSize(Ui.dp(18));
        c.drawText(message, cx, h - Ui.dp(16), paint);
    }
}
