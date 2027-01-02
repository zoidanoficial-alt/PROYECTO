package com.zoidan.progreso;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.net.wifi.WifiManager;
import android.os.Build;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;
import android.os.PowerManager;

/**
 * 60.0 · Mientras una computadora usa FIERRO, el teléfono contesta aunque la app no esté en pantalla.
 * Solo existe si hay una computadora activa: arranca con su primera señal (con la app a la vista, como pide Android)
 * y termina tras una hora sin noticias. El procesador se mantiene despierto 2 minutos por señal, no todo el tiempo.
 */
public class LinkService extends Service {
    static volatile WebLink link;
    static volatile boolean running;
    private static volatile long last;
    private static PowerManager.WakeLock wake;
    private static final String CHANNEL = "computadora";
    private static final int ID = 7302;
    private static final long IDLE = 60 * 60000L;
    private final Handler h = new Handler(Looper.getMainLooper());
    private WifiManager.WifiLock wifi;

    /** Llegó algo de una computadora con permiso. */
    static void busy(Context c, boolean visible) {
        long now = System.currentTimeMillis(); if (now - last < 15000 && (running || !visible)) return; last = now;
        Context a = c.getApplicationContext();
        try {
            synchronized (LinkService.class) {
                if (wake == null) { wake = ((PowerManager) a.getSystemService(POWER_SERVICE)).newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "fierro:computadora"); wake.setReferenceCounted(false); }
                wake.acquire(120000);
            }
            if (!running && visible) a.startForegroundService(new Intent(a, LinkService.class));
        } catch (RuntimeException ignored) { }   // Android no lo dejó arrancar: sigue funcionando con la app abierta
    }
    static void end(Context c) { try { c.getApplicationContext().stopService(new Intent(c, LinkService.class)); } catch (RuntimeException ignored) { } }

    @Override public IBinder onBind(Intent i) { return null; }

    @Override public void onCreate() {
        super.onCreate();
        NotificationManager nm = (NotificationManager) getSystemService(NOTIFICATION_SERVICE);
        if (nm != null && nm.getNotificationChannel(CHANNEL) == null) {
            NotificationChannel ch = new NotificationChannel(CHANNEL, "FIERRO en tu computadora", NotificationManager.IMPORTANCE_LOW);
            ch.setDescription("Aparece mientras tu computadora usa los datos de este teléfono"); ch.setShowBadge(false); nm.createNotificationChannel(ch);
        }
        int f = PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT;
        Notification n = new Notification.Builder(this, CHANNEL).setSmallIcon(android.R.drawable.stat_sys_upload_done).setContentTitle("Conectado con tu computadora")
                .setContentText("Puedes salir de FIERRO: tu página sigue al día").setOngoing(true).setShowWhen(false)
                .setContentIntent(PendingIntent.getActivity(this, 0, new Intent(this, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP), f))
                .addAction(new Notification.Action.Builder(null, "Desconectar", PendingIntent.getService(this, 1, new Intent(this, LinkService.class).setAction("stop"), f)).build()).build();
        if (Build.VERSION.SDK_INT >= 34) startForeground(ID, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_CONNECTED_DEVICE); else startForeground(ID, n);
        running = true;
        try { wifi = ((WifiManager) getApplicationContext().getSystemService(WIFI_SERVICE)).createWifiLock(WifiManager.WIFI_MODE_FULL_HIGH_PERF, "fierro:computadora"); wifi.acquire(); } catch (RuntimeException ignored) { }
        tick();
    }
    private void tick() {
        final WebLink l = link;
        if (l == null || !l.running() || System.currentTimeMillis() - Math.max(l.seenAt(), last) > IDLE) {
            if (l != null && l.running() && !l.remembers()) new Thread(new Runnable() { @Override public void run() { l.stop(); } }).start();   // computadora prestada: se cierra
            stopSelf(); return;
        }
        h.postDelayed(new Runnable() { @Override public void run() { tick(); } }, 60000);
    }
    @Override public int onStartCommand(Intent i, int flags, int id) {
        if (i != null && "stop".equals(i.getAction())) { final WebLink l = link; if (l != null) new Thread(new Runnable() { @Override public void run() { l.stop(); } }).start(); stopSelf(); }
        return START_NOT_STICKY;
    }
    @Override public void onDestroy() {
        running = false; h.removeCallbacksAndMessages(null);
        try { if (wifi != null && wifi.isHeld()) wifi.release(); synchronized (LinkService.class) { if (wake != null && wake.isHeld()) wake.release(); } } catch (RuntimeException ignored) { }
        super.onDestroy();
    }
}
