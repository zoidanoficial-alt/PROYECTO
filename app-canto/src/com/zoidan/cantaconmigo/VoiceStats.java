package com.zoidan.cantaconmigo;

import java.util.List;

/** Análisis de la voz sin dependencias de Android: estabilidad y vibrato. Muestras = {tiempo s, cents}. */
final class VoiceStats {
    private VoiceStats() {}

    /** Desviación típica (cents) de las muestras con tiempo en [from, to]. */
    static float std(List<float[]> s, double from, double to) {
        double sum = 0, sq = 0;
        int n = 0;
        for (float[] p : s) {
            if (p[0] >= from && p[0] <= to) {
                sum += p[1];
                sq += p[1] * p[1];
                n++;
            }
        }
        if (n < 3) {
            return Float.NaN;
        }
        double mean = sum / n;
        return (float) Math.sqrt(Math.max(0, sq / n - mean * mean));
    }

    /** Desviación típica tras quitar la tendencia lenta (media móvil de ~0,18 s): mide el temblor sin contar deslizamientos. */
    static float detrendedStd(List<float[]> s, double from, double to) {
        float[][] d = detrend(s, from, to);
        if (d == null) {
            return Float.NaN;
        }
        double sq = 0;
        for (float[] p : d) {
            sq += p[1] * p[1];
        }
        return (float) Math.sqrt(sq / d.length);
    }

    /**
     * Detecta vibrato en la última ventana: oscilación de 4–8 Hz con amplitud de 15–120 cents
     * y sin huecos de silencio. Devuelve {frecuencia Hz, amplitud cents} o null.
     */
    static float[] vibrato(List<float[]> s, double from, double to) {
        float[][] d = detrend(s, from, to);
        if (d == null) {
            return null;
        }
        double span = d[d.length - 1][0] - d[0][0];
        if (span < (to - from) * 0.85) {
            return null;
        }
        for (int i = 1; i < d.length; i++) {
            if (d[i][0] - d[i - 1][0] > 0.1f) {
                return null;
            }
        }
        int crossings = 0;
        int sign = 0;
        float min = Float.MAX_VALUE, max = -Float.MAX_VALUE;
        for (float[] p : d) {
            min = Math.min(min, p[1]);
            max = Math.max(max, p[1]);
            if (Math.abs(p[1]) < 3f) {
                continue;
            }
            int sg = p[1] > 0 ? 1 : -1;
            if (sign != 0 && sg != sign) {
                crossings++;
            }
            sign = sg;
        }
        float rate = (float) (crossings / 2.0 / span);
        float extent = (max - min) / 2f;
        if (rate >= 4f && rate <= 8.5f && extent >= 15f && extent <= 120f) {
            return new float[]{rate, extent};
        }
        return null;
    }

    private static float[][] detrend(List<float[]> s, double from, double to) {
        int start = -1, end = -1;
        for (int i = 0; i < s.size(); i++) {
            float t = s.get(i)[0];
            if (t >= from && start < 0) {
                start = i;
            }
            if (t <= to) {
                end = i;
            }
        }
        if (start < 0 || end - start < 12) {
            return null;
        }
        int n = end - start + 1;
        float[][] out = new float[n][2];
        final double half = 0.09;
        for (int i = 0; i < n; i++) {
            float[] p = s.get(start + i);
            double sum = 0;
            int k = 0;
            for (int j = start; j <= end; j++) {
                float[] q = s.get(j);
                if (Math.abs(q[0] - p[0]) <= half) {
                    sum += q[1];
                    k++;
                }
            }
            out[i][0] = p[0];
            out[i][1] = (float) (p[1] - sum / k);
        }
        return out;
    }
}
