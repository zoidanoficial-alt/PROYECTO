package com.queonda.bateria;

import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.os.BatteryManager;
import android.os.Build;

/** Lo que el teléfono reporta en este instante. Los datos que no entrega quedan en NaN o -1. */
final class Lectura {
    final int nivel, ciclos;
    final boolean conectado, llena;
    final double temperatura, voltios, corriente, contadorMah;

    Lectura(Context c) {
        Intent i = c.registerReceiver(null, new IntentFilter(Intent.ACTION_BATTERY_CHANGED));
        if (i == null) i = new Intent();
        int escala = i.getIntExtra(BatteryManager.EXTRA_SCALE, 100);
        nivel = Math.round(i.getIntExtra(BatteryManager.EXTRA_LEVEL, 0) * 100f / Math.max(1, escala));
        conectado = i.getIntExtra(BatteryManager.EXTRA_PLUGGED, 0) != 0;
        llena = i.getIntExtra(BatteryManager.EXTRA_STATUS, 0) == BatteryManager.BATTERY_STATUS_FULL;
        int t = i.getIntExtra(BatteryManager.EXTRA_TEMPERATURE, Integer.MIN_VALUE);
        temperatura = t == Integer.MIN_VALUE ? Double.NaN : t / 10.0;
        int v = i.getIntExtra(BatteryManager.EXTRA_VOLTAGE, 0);
        voltios = v <= 0 ? Double.NaN : v / 1000.0;
        ciclos = Build.VERSION.SDK_INT >= 34 ? i.getIntExtra(BatteryManager.EXTRA_CYCLE_COUNT, -1) : -1;

        BatteryManager b = c.getSystemService(BatteryManager.class);
        double ahora = valor(b, BatteryManager.BATTERY_PROPERTY_CURRENT_NOW);
        // Algunos Xiaomi no entregan la corriente instantánea pero sí la promedio.
        corriente = Double.isNaN(ahora) ? valor(b, BatteryManager.BATTERY_PROPERTY_CURRENT_AVERAGE) : ahora;
        contadorMah = valor(b, BatteryManager.BATTERY_PROPERTY_CHARGE_COUNTER) / 1000;
    }

    /** Android responde MIN_VALUE (el famoso -2147483) o 0 cuando no tiene el dato. */
    private static double valor(BatteryManager b, int propiedad) {
        int v = b.getIntProperty(propiedad);
        return v == Integer.MIN_VALUE || v == 0 ? Double.NaN : v;
    }

    /** Capacidad que el propio teléfono cree tener. No es una medición independiente. */
    double capacidadReportada() { return nivel < 10 ? Double.NaN : contadorMah / nivel * 100; }
}
