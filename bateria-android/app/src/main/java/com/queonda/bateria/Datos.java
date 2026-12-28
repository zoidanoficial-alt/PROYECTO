package com.queonda.bateria;

import android.content.Context;
import android.content.SharedPreferences;
import java.util.ArrayList;
import java.util.List;

/** Guarda las mediciones en el teléfono. */
final class Datos {
    private final SharedPreferences p;

    Datos(Context c) { p = c.getSharedPreferences("bateria", Context.MODE_PRIVATE); }

    int fabrica() { return p.getInt("fabrica", 5000); }
    void fabrica(int mAh) { p.edit().putInt("fabrica", mAh).apply(); }

    List<Medicion> historial() {
        List<Medicion> r = new ArrayList<>();
        for (String s : p.getString("historial", "").split("\n")) {
            Medicion m = Medicion.deTexto(s);
            if (m != null) r.add(m);
        }
        return r;
    }

    void agregar(Medicion m) {
        String h = p.getString("historial", "");
        p.edit().putString("historial", m.aTexto() + (h.isEmpty() ? "" : "\n" + h)).remove("curso").apply();
    }

    void borrar() { p.edit().remove("historial").apply(); }

    /** Respaldo por si Xiaomi cierra la app a media medición. */
    void enCurso(Medicion m) { p.edit().putString("curso", m.aTexto()).apply(); }
    void sinCurso() { p.edit().remove("curso").apply(); }

    void rescatar() {
        Medicion m = Medicion.deTexto(p.getString("curso", ""));
        if (m != null && m.puntos >= 1) agregar(m); else sinCurso();
    }
}
