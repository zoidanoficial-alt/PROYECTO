package com.queonda.bateria;

/**
 * Cuenta la corriente que entra o sale de la batería y la compara con cuánto cambió el porcentaje.
 * Solo usa el tramo entre el primer y el último CAMBIO de porcentaje: así no se cuentan
 * las fracciones de punto del inicio y del final. No depende de Android.
 */
final class Medidor {
    static final long HUECO_MS = 30_000;
    static final int MIN_PUNTOS = 20;

    final boolean cargando;
    private long inicioMs = -1, ultimoMs = -1, tCorriente = -1;
    private long pantallaMs, huecoMs;
    private double corrienteAnterior, acumulado, maxAbs;
    private int nivelInicial = -1, nivel = -1;
    private int nivelA = -1, nivelB = -1;
    private double acumA, acumB;
    private long tA, tB, huecoA, huecoB;
    private int caidas;

    Medidor(boolean cargando) { this.cargando = cargando; }

    /** @param corriente valor crudo de Android, o NaN si el teléfono no lo entregó. */
    void muestra(long ms, int nivelNuevo, double corriente, boolean pantalla) {
        if (inicioMs < 0) {
            inicioMs = ms;
            nivelInicial = nivelNuevo;
            tCorriente = ms;
        } else if (pantalla) {
            pantallaMs += ms - ultimoMs;
        }
        long dt = ms - ultimoMs;
        if (!Double.isNaN(corriente)) {
            long dc = ms - tCorriente;
            if (maxAbs == 0 && dc > 0) corrienteAnterior = corriente;
            acumulado += (corrienteAnterior + corriente) / 2 * dc / 3_600_000.0;
            if (dc > HUECO_MS) huecoMs += dc;
            corrienteAnterior = corriente;
            maxAbs = Math.max(maxAbs, Math.abs(corriente));
            tCorriente = ms;
        }
        if (nivel >= 0 && nivelNuevo != nivel) {
            if (!cargando && nivel - nivelNuevo >= 3 && dt <= HUECO_MS) caidas++;
            if (nivelA < 0) {
                nivelA = nivelNuevo; acumA = acumulado; tA = ms; huecoA = huecoMs;
            }
            nivelB = nivelNuevo; acumB = acumulado; tB = ms; huecoB = huecoMs;
        }
        nivel = nivelNuevo;
        ultimoMs = ms;
    }

    /** Android pide microamperes, pero algunos teléfonos entregan miliamperes. */
    static double aMiliamperes(double crudo, double maximoVisto) {
        return maximoVisto >= 10_000 ? crudo / 1000 : crudo;
    }

    int puntos() { return nivelA < 0 ? 0 : cargando ? nivelB - nivelA : nivelA - nivelB; }

    double mAh() { return Math.abs(aMiliamperes(acumB - acumA, maxAbs)); }

    /** Capacidad real estimada en mAh, o NaN si todavía no hay datos suficientes. */
    double capacidad() {
        return puntos() < MIN_PUNTOS || maxAbs == 0 ? Double.NaN : mAh() / puntos() * 100;
    }

    /** Falso si el sistema durmió la app durante más del 5 % del tramo medido. */
    boolean continua() { return tB <= tA || (huecoB - huecoA) <= (tB - tA) * 0.05; }

    double puntosPorHora() {
        return tB <= tA ? Double.NaN : puntos() * 3_600_000.0 / (tB - tA);
    }

    long duracionMs() { return inicioMs < 0 ? 0 : ultimoMs - inicioMs; }
    long pantallaMs() { return pantallaMs; }
    int caidas() { return caidas; }
    int nivelInicial() { return nivelInicial; }
    int nivel() { return nivel; }
    boolean hayCorriente() { return maxAbs > 0; }
}
