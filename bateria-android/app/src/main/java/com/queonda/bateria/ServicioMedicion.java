package com.queonda.bateria;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Intent;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;
import android.os.PowerManager;
import android.os.SystemClock;

/** Toma una lectura cada 5 segundos, también con la pantalla apagada. */
public class ServicioMedicion extends Service {
    static final long CADA_MS = 5_000;
    /** Medición activa, o null. Solo se usa desde el hilo principal. */
    static Medidor actual;

    private final Handler reloj = new Handler(Looper.getMainLooper());
    private final Runnable paso = this::tomar;
    private PowerManager.WakeLock despierto;
    private Datos datos;
    private int nivelAvisado = -1;

    @Override public int onStartCommand(Intent intent, int flags, int id) {
        if (actual != null) return START_NOT_STICKY;
        datos = new Datos(this);
        datos.rescatar();
        actual = new Medidor(new Lectura(this).conectado);
        getSystemService(NotificationManager.class).createNotificationChannel(
                new NotificationChannel("medir", "Medición en curso", NotificationManager.IMPORTANCE_LOW));
        startForeground(1, aviso("Empezando…"));
        despierto = getSystemService(PowerManager.class)
                .newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "bateria:medir");
        despierto.acquire(24 * 3_600_000L);
        tomar();
        return START_NOT_STICKY;
    }

    private void tomar() {
        Lectura l = new Lectura(this);
        // Al conectar o quitar el cargador cambia el sentido de la corriente: termina la medición.
        if (l.conectado != actual.cargando) { stopSelf(); return; }
        actual.muestra(SystemClock.elapsedRealtime(), l.nivel, l.corriente,
                getSystemService(PowerManager.class).isInteractive());
        if (l.nivel != nivelAvisado) {
            nivelAvisado = l.nivel;
            datos.enCurso(new Medicion(System.currentTimeMillis(), actual));
            getSystemService(NotificationManager.class).notify(1,
                    aviso(l.nivel + " % · " + actual.puntos() + " puntos medidos"));
        }
        if (actual.cargando && l.llena) { stopSelf(); return; }
        reloj.postDelayed(paso, CADA_MS);
    }

    private Notification aviso(String texto) {
        PendingIntent abrir = PendingIntent.getActivity(this, 0,
                new Intent(this, PantallaPrincipal.class), PendingIntent.FLAG_IMMUTABLE);
        return new Notification.Builder(this, "medir")
                .setSmallIcon(R.drawable.ic_aviso)
                .setContentTitle(actual.cargando ? "Midiendo la carga" : "Midiendo el consumo")
                .setContentText(texto).setContentIntent(abrir)
                .setOngoing(true).setOnlyAlertOnce(true).build();
    }

    @Override public void onDestroy() {
        reloj.removeCallbacks(paso);
        if (actual != null) {
            if (actual.puntos() >= 1) datos.agregar(new Medicion(System.currentTimeMillis(), actual));
            else datos.sinCurso();
            actual = null;
        }
        if (despierto != null && despierto.isHeld()) despierto.release();
        super.onDestroy();
    }

    @Override public IBinder onBind(Intent i) { return null; }
}
