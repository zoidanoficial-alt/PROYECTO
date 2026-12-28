package com.queonda.bateria;

import static org.junit.Assert.*;
import java.util.Arrays;
import java.util.Collections;
import org.junit.Test;

public class MedidorTest {
    /** Simula una batería de capacidad conocida, leída cada 5 s. unidad: 1000 = µA, 1 = mA. */
    static Medidor simular(double capacidad, double desde, double hasta, double mA, double unidad) {
        boolean carga = hasta > desde;
        Medidor m = new Medidor(carga);
        double pct = desde;
        for (long t = 0; carga ? pct < hasta : pct > hasta; t += 5_000) {
            double i = mA * (1 + 0.3 * Math.sin(t / 60_000.0));
            m.muestra(t, (int) pct, (carga ? 1 : -1) * i * unidad, false);
            pct += (carga ? 1 : -1) * i * 5 / 3600 / capacidad * 100;
        }
        return m;
    }

    @Test public void recuperaLaCapacidadAlCargar() {
        assertEquals(4000, simular(4000, 20.7, 95.4, 3000, 1000).capacidad(), 40);
    }
    @Test public void recuperaLaCapacidadAlDescargar() {
        assertEquals(3500, simular(3500, 93.2, 50.1, 500, 1000).capacidad(), 35);
    }
    @Test public void aceptaTelefonosQueReportanMiliamperes() {
        assertEquals(4000, simular(4000, 20.7, 95.4, 3000, 1).capacidad(), 40);
    }
    @Test public void tramoCortoNoDaCapacidad() {
        assertTrue(Double.isNaN(simular(4000, 80, 92, 3000, 1000).capacidad()));
    }
    @Test public void sinCorrienteNoInventaNada() {
        Medidor m = new Medidor(true);
        for (int i = 0; i < 60; i++) m.muestra(i * 5_000L, 20 + i, Double.NaN, true);
        assertTrue(Double.isNaN(m.capacidad()));
        Medicion r = new Medicion(1, m);
        assertFalse(r.sirve(5000));
        assertTrue(Double.isNaN(Medicion.promedio(Collections.singletonList(r), 5000)));
    }
    @Test public void huecosLargosInvalidan() {
        Medidor m = new Medidor(true);
        for (int i = 0; i < 60; i++) m.muestra(i * 120_000L, 20 + i, 1_500_000, false);
        assertFalse(m.continua());
        assertFalse(new Medicion(1, m).sirve(5000));
    }
    @Test public void detectaCaidasBruscas() {
        Medidor m = new Medidor(false);
        m.muestra(0, 30, -500_000, true);
        m.muestra(5_000, 22, -500_000, true);
        assertEquals(1, m.caidas());
    }
    @Test public void gastoPorHora() {
        assertEquals(12.5, simular(4000, 90, 40, 500, 1000).puntosPorHora(), 0.6);
    }
    @Test public void guardaYPondera() {
        Medicion a = new Medicion(1, simular(4000, 20, 90, 3000, 1000));
        Medicion b = Medicion.deTexto(a.aTexto());
        assertEquals(a.aTexto(), b.aTexto());
        assertEquals(4000, Medicion.promedio(Arrays.asList(a, b), 5000), 40);
        assertNull(Medicion.deTexto("basura"));
    }
}
