package com.zoidan.cantaconmigo;

import android.content.Context;
import android.content.res.ColorStateList;
import android.graphics.Typeface;
import android.graphics.drawable.Drawable;
import android.graphics.drawable.GradientDrawable;
import android.graphics.drawable.RippleDrawable;
import android.view.Gravity;
import android.view.View;
import android.widget.LinearLayout;
import android.widget.TextView;

/** Colores y constructores de vistas (la interfaz se crea por código). */
final class Ui {
    static final int BG = 0xFF12121C;
    static final int CARD = 0xFF1E1E2E;
    static final int CARD2 = 0xFF2A2A40;
    static final int ACCENT = 0xFF7C5CFF;
    static final int ACCENT2 = 0xFF4FC3F7;
    static final int GREEN = 0xFF3DDC97;
    static final int ORANGE = 0xFFFFB347;
    static final int RED = 0xFFFF5C7A;
    static final int TEXT = 0xFFEDEDF5;
    static final int SUB = 0xFFA0A0B8;

    static float density = 1f;

    private Ui() {}

    static int dp(float v) {
        return Math.round(v * density);
    }

    static GradientDrawable round(int color, float radiusDp) {
        GradientDrawable g = new GradientDrawable();
        g.setColor(color);
        g.setCornerRadius(dp(radiusDp));
        return g;
    }

    static Drawable pressable(int color, float radiusDp) {
        return new RippleDrawable(ColorStateList.valueOf(0x40FFFFFF), round(color, radiusDp), round(0xFFFFFFFF, radiusDp));
    }

    static TextView text(Context c, String s, float sp, int color, boolean bold) {
        TextView t = new TextView(c);
        t.setText(s);
        t.setTextSize(sp);
        t.setTextColor(color);
        t.setLineSpacing(0, 1.15f);
        if (bold) {
            t.setTypeface(Typeface.DEFAULT_BOLD);
        }
        return t;
    }

    static TextView button(Context c, String s, int color, View.OnClickListener l) {
        TextView b = text(c, s, 16, 0xFFFFFFFF, true);
        b.setGravity(Gravity.CENTER);
        b.setPadding(dp(16), dp(14), dp(16), dp(14));
        b.setBackground(pressable(color, 14));
        b.setClickable(true);
        b.setOnClickListener(l);
        return b;
    }

    static LinearLayout card(Context c, String emoji, String title, String subtitle, View.OnClickListener l) {
        LinearLayout row = new LinearLayout(c);
        row.setOrientation(LinearLayout.HORIZONTAL);
        row.setGravity(Gravity.CENTER_VERTICAL);
        row.setPadding(dp(16), dp(16), dp(16), dp(16));
        row.setBackground(pressable(CARD, 18));
        row.setClickable(true);
        row.setOnClickListener(l);
        TextView icon = text(c, emoji, 28, TEXT, false);
        icon.setGravity(Gravity.CENTER);
        icon.setBackground(round(CARD2, 14));
        row.addView(icon, new LinearLayout.LayoutParams(dp(56), dp(56)));
        LinearLayout col = new LinearLayout(c);
        col.setOrientation(LinearLayout.VERTICAL);
        col.setPadding(dp(14), 0, 0, 0);
        col.addView(text(c, title, 17, TEXT, true));
        if (subtitle != null) {
            col.addView(text(c, subtitle, 13.5f, SUB, false));
        }
        row.addView(col, new LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f));
        row.addView(text(c, "›", 26, SUB, false));
        return row;
    }

    static LinearLayout.LayoutParams matchWrap(float topMarginDp) {
        LinearLayout.LayoutParams p = new LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT,
                LinearLayout.LayoutParams.WRAP_CONTENT);
        p.topMargin = dp(topMarginDp);
        return p;
    }

    static LinearLayout.LayoutParams weight(float w, float sideMarginDp) {
        LinearLayout.LayoutParams p = new LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, w);
        p.leftMargin = dp(sideMarginDp);
        p.rightMargin = dp(sideMarginDp);
        return p;
    }

    static String stars(int n) {
        StringBuilder sb = new StringBuilder();
        for (int i = 0; i < 3; i++) {
            sb.append(i < n ? "★" : "☆");
        }
        return sb.toString();
    }
}
