package com.zoidan.cantaconmigo;

/** Detector de tono basado en el algoritmo YIN (de Cheveigné y Kawahara, 2002). */
final class PitchDetector {
    private static final float THRESHOLD = 0.15f;

    private final int sampleRate;
    private final int integration;
    private final int tauMin;
    private final int tauMax;
    private final float[] d;
    private float confidence;

    /** @param windowSize tamaño del búfer que se pasará a {@link #detect}. */
    PitchDetector(int sampleRate, int windowSize) {
        this.sampleRate = sampleRate;
        this.integration = windowSize / 2;
        this.tauMax = Math.min(windowSize - integration - 1, sampleRate / 65);
        this.tauMin = Math.max(2, sampleRate / 1300);
        this.d = new float[tauMax + 2];
    }

    float confidence() {
        return confidence;
    }

    /** Devuelve la frecuencia fundamental en Hz o -1 si no hay tono claro. */
    float detect(float[] buf) {
        final int w = integration;
        for (int tau = 1; tau <= tauMax; tau++) {
            float sum = 0f;
            for (int j = 0; j < w; j++) {
                float diff = buf[j] - buf[j + tau];
                sum += diff * diff;
            }
            d[tau] = sum;
        }
        d[0] = 1f;
        float running = 0f;
        for (int tau = 1; tau <= tauMax; tau++) {
            running += d[tau];
            d[tau] = running == 0f ? 1f : d[tau] * tau / running;
        }
        int found = -1;
        for (int tau = tauMin; tau < tauMax; tau++) {
            if (d[tau] < THRESHOLD) {
                while (tau + 1 < tauMax && d[tau + 1] < d[tau]) {
                    tau++;
                }
                found = tau;
                break;
            }
        }
        if (found < 0) {
            confidence = 0f;
            return -1f;
        }
        float better = found;
        if (found > 1 && found < tauMax) {
            float s0 = d[found - 1], s1 = d[found], s2 = d[found + 1];
            float den = s0 - 2f * s1 + s2;
            if (den != 0f) {
                float shift = (s0 - s2) / (2f * den);
                if (Math.abs(shift) < 1f) {
                    better = found + shift;
                }
            }
        }
        confidence = 1f - d[found];
        return sampleRate / better;
    }
}
