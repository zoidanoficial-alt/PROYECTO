package com.queonda.bateria;

import java.util.List;
import java.util.Locale;

/** Resultado guardado de una medición. Se guarda como una línea de texto. */
final class Medicion {
    final long fecha, duracionMs, pantallaMs;
    final boolean cargando, continua;
    final int desde, hasta, puntos, caidas;
    final double mAh, porHora;

    Medicion(long fecha, Medidor m) {
        this(fecha, m.cargando, m.nivelInicial(), m.nivel(), m.puntos(), m.mAh(), m.puntosPorHora(),
                m.duracionMs(), m.pantallaMs(), m.caidas(), m.continua());
    }

    private Medicion(long fecha, boolean cargando, int desde, int hasta, int puntos, double mAh,
            double porHora, long duracionMs, long pantallaMs, int caidas, boolean continua) {
        this.fecha = fecha; this.cargando = cargando; this.desde = desde; this.hasta = hasta;
        this.puntos = puntos; this.mAh = mAh; this.porHora = porHora; this.duracionMs = duracionMs;
        this.pantallaMs = pantallaMs; this.caidas = caidas; this.continua = continua;
    }

    String aTexto() {
        return String.format(Locale.US, "%d;%b;%d;%d;%d;%.2f;%.3f;%d;%d;%d;%b", fecha, cargando, desde,
                hasta, puntos, mAh, porHora, duracionMs, pantallaMs, caidas, continua);
    }

    static Medicion deTexto(String s) {
        try {
            String[] p = s.split(";");
            return new Medicion(Long.parseLong(p[0]), Boolean.parseBoolean(p[1]), Integer.parseInt(p[2]),
                    Integer.parseInt(p[3]), Integer.parseInt(p[4]), Double.parseDouble(p[5]),
                    Double.parseDouble(p[6]), Long.parseLong(p[7]), Long.parseLong(p[8]),
                    Integer.parseInt(p[9]), Boolean.parseBoolean(p[10]));
        } catch (RuntimeException e) {
            return null;
        }
    }

    double capacidad() { return mAh / puntos * 100; }

    /** Sirve para calcular salud: tramo suficiente, sin huecos y con un resultado físicamente creíble. */
    boolean sirve(int fabrica) {
        return puntos >= Medidor.MIN_PUNTOS && continua
                && capacidad() >= fabrica * 0.30 && capacidad() <= fabrica * 1.15;
    }

    /** Promedio ponderado: una medición de 70 puntos pesa más que una de 20. NaN si no hay ninguna útil. */
    static double promedio(List<Medicion> lista, int fabrica) {
        double mAh = 0; int puntos = 0;
        for (Medicion m : lista) if (m.sirve(fabrica)) { mAh += m.mAh; puntos += m.puntos; }
        return puntos == 0 ? Double.NaN : mAh / puntos * 100;
    }

    static int utiles(List<Medicion> lista, int fabrica) {
        int n = 0;
        for (Medicion m : lista) if (m.sirve(fabrica)) n++;
        return n;
    }

    static String veredicto(double salud) {
        if (salud >= 90) return "Muy bien";
        if (salud >= 80) return "Desgaste normal";
        if (salud >= 70) return "Ya se nota el desgaste: ve pensando en cambiarla";
        return "Muy desgastada: conviene cambiarla";
    }
}
