package com.queonda.bateria;

import android.Manifest;
import android.app.Activity;
import android.app.AlertDialog;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.Intent;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.provider.Settings;
import android.text.InputType;
import android.view.Gravity;
import android.view.View;
import android.widget.Button;
import android.widget.EditText;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;
import android.widget.Toast;
import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.List;
import java.util.Locale;

public class PantallaPrincipal extends Activity {
    private static final int VERDE = 0xFF4CC38A, AMARILLO = 0xFFF2C14E, ROJO = 0xFFF0716B,
            TEXTO = 0xFFF1F4F8, SUAVE = 0xFFA9B4C2, TARJETA = 0xFF1B232E;

    private final Handler reloj = new Handler(Looper.getMainLooper());
    private final Runnable paso = this::refrescar;
    private Datos datos;
    private double maximo;
    private LinearLayout columna;
    private TextView salud, saludDetalle, ahora, sesion, historial;
    private Button medir;

    @Override protected void onCreate(Bundle b) {
        super.onCreate(b);
        datos = new Datos(this);
        if (ServicioMedicion.actual == null) datos.rescatar();

        ScrollView s = new ScrollView(this);
        columna = new LinearLayout(this);
        columna.setOrientation(LinearLayout.VERTICAL);
        columna.setPadding(dp(16), dp(20), dp(16), dp(32));
        s.addView(columna);
        setContentView(s);

        columna.addView(texto("Qué Onda Batería", 24, TEXTO, true));

        LinearLayout t = tarjeta("Salud medida");
        salud = texto("", 34, TEXTO, true);
        saludDetalle = texto("", 15, SUAVE, false);
        t.addView(salud); t.addView(saludDetalle);

        t = tarjeta("Medición");
        sesion = texto("", 15, TEXTO, false);
        t.addView(sesion);
        medir = boton("", v -> alternar());
        medir.setTextColor(0xFF10151C);
        medir.setBackground(fondo(VERDE));
        t.addView(medir);

        t = tarjeta("Ahora mismo");
        ahora = texto("", 15, TEXTO, false);
        t.addView(ahora);

        t = tarjeta("Historial");
        historial = texto("", 15, TEXTO, false);
        t.addView(historial);

        t = tarjeta("Opciones");
        t.addView(boton("Copiar reporte", v -> copiar()));
        t.addView(boton("Cambiar capacidad de fábrica", v -> pedirFabrica()));
        t.addView(boton("Abrir ajustes de la app (quitar restricción de batería)", v -> startActivity(
                new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS,
                        Uri.fromParts("package", getPackageName(), null)))));
        t.addView(boton("Borrar historial", v -> new AlertDialog.Builder(this)
                .setMessage("¿Borrar todas las mediciones?")
                .setNegativeButton("No", null)
                .setPositiveButton("Borrar", (d, w) -> { datos.borrar(); refrescar(); }).show()));

        if (Build.VERSION.SDK_INT >= 33)
            requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS}, 1);
    }

    @Override protected void onResume() { super.onResume(); refrescar(); }
    @Override protected void onPause() { super.onPause(); reloj.removeCallbacks(paso); }

    private void alternar() {
        Intent i = new Intent(this, ServicioMedicion.class);
        if (ServicioMedicion.actual == null) startForegroundService(i); else stopService(i);
        reloj.removeCallbacks(paso);
        reloj.postDelayed(paso, 300);
    }

    void refrescar() {
        reloj.removeCallbacks(paso);
        Lectura l = new Lectura(this);
        if (!Double.isNaN(l.corriente)) maximo = Math.max(maximo, Math.abs(l.corriente));
        List<Medicion> lista = datos.historial();
        int fab = datos.fabrica();

        double cap = Medicion.promedio(lista, fab);
        if (Double.isNaN(cap)) {
            salud.setText("Sin medir todavía");
            salud.setTextColor(TEXTO);
            saludDetalle.setText("Carga del 20 % a cerca del 100 % con una medición activa. "
                    + "No se muestra ningún número hasta tener datos reales.");
        } else {
            double pct = Math.min(100, cap / fab * 100);
            int n = Medicion.utiles(lista, fab);
            salud.setText(f("%.0f %%", pct));
            salud.setTextColor(pct >= 80 ? VERDE : pct >= 70 ? AMARILLO : ROJO);
            saludDetalle.setText(f("%s\n%.0f de %d mAh, con %d %s.%s", Medicion.veredicto(pct), cap, fab, n,
                    n == 1 ? "medición" : "mediciones",
                    n < 3 ? "\nResultado preliminar: junta al menos 3." : ""));
        }
        sesion.setText(textoSesion());
        medir.setText(ServicioMedicion.actual == null ? "Iniciar medición" : "Terminar y guardar");
        ahora.setText(textoAhora(l));
        historial.setText(textoHistorial(lista, fab));
        reloj.postDelayed(paso, 2_000);
    }

    private String textoSesion() {
        Medidor m = ServicioMedicion.actual;
        if (m == null) return "Conectado al cargador mide cuánta carga le cabe. "
                + "Desconectado mide cuánto gastas por hora. Se detiene sola al conectar o quitar el cargador.";
        StringBuilder s = new StringBuilder(m.cargando ? "Midiendo la carga" : "Midiendo el consumo");
        s.append(f("\n%d %% → %d %% en %s", m.nivelInicial(), m.nivel(), tiempo(m.duracionMs())));
        if (!m.hayCorriente()) s.append("\nTu teléfono todavía no entrega la corriente; sin ella no hay salud.");
        if (m.puntos() < Medidor.MIN_PUNTOS)
            s.append(f("\nLlevas %d de %d puntos mínimos.", m.puntos(), Medidor.MIN_PUNTOS));
        else if (m.hayCorriente()) s.append(f("\nCapacidad hasta ahora: %.0f mAh", m.capacidad()));
        if (!m.cargando && m.puntos() >= 3)
            s.append(f("\nGasto: %.1f puntos por hora", m.puntosPorHora()));
        return s.toString();
    }

    private String textoAhora(Lectura l) {
        StringBuilder s = new StringBuilder(f("Carga: %d %% (%s)", l.nivel,
                l.conectado ? "conectado" : "usando batería"));
        s.append("\nTemperatura: ").append(Double.isNaN(l.temperatura) ? "sin dato"
                : f("%.1f °C, %s", l.temperatura, l.temperatura >= 45 ? "muy caliente, deja de usarlo"
                        : l.temperatura >= 40 ? "algo caliente" : "normal"));
        s.append("\nVoltaje: ").append(Double.isNaN(l.voltios) ? "sin dato" : f("%.2f V", l.voltios));
        s.append("\nCorriente: ").append(Double.isNaN(l.corriente) ? "sin dato"
                : f("%.0f mA", Math.abs(Medidor.aMiliamperes(l.corriente, maximo))));
        double r = l.capacidadReportada();
        s.append("\nCapacidad según el teléfono: ")
                .append(Double.isNaN(r) ? "sin dato" : f("%.0f mAh (sin comprobar)", r));
        s.append("\nCiclos: ").append(l.ciclos > 0 ? "" + l.ciclos : "sin dato (Android los da desde la versión 14)");
        return s.toString();
    }

    private String textoHistorial(List<Medicion> lista, int fab) {
        if (lista.isEmpty()) return "Aquí aparecerán tus mediciones.";
        StringBuilder s = new StringBuilder();
        SimpleDateFormat fecha = new SimpleDateFormat("d MMM, HH:mm", new Locale("es", "MX"));
        for (Medicion m : lista.subList(0, Math.min(20, lista.size()))) {
            if (s.length() > 0) s.append("\n\n");
            s.append(fecha.format(new Date(m.fecha))).append(m.cargando ? " · Carga" : " · Uso");
            s.append(f("\n%d %% → %d %% en %s", m.desde, m.hasta, tiempo(m.duracionMs)));
            if (!m.cargando) {
                if (m.puntos >= 3) s.append(f("\nGasto: %.1f puntos por hora", m.porHora));
                s.append("\nPantalla encendida: ").append(tiempo(m.pantallaMs));
            }
            if (m.sirve(fab)) s.append(f("\nCapacidad: %.0f mAh (%.0f %%)", m.capacidad(), m.capacidad() / fab * 100));
            else if (m.mAh <= 0) s.append("\nNo cuenta para la salud: faltó la corriente");
            else if (m.puntos < Medidor.MIN_PUNTOS) s.append("\nNo cuenta para la salud: tramo muy corto");
            else if (!m.continua) s.append("\nNo cuenta para la salud: el sistema pausó la app");
            else s.append(f("\nNo cuenta para la salud: resultado no creíble (%.0f mAh)", m.capacidad()));
            if (m.caidas > 0) s.append(f("\n⚠ Bajó de golpe %d %s", m.caidas, m.caidas == 1 ? "vez" : "veces"));
        }
        return s.toString();
    }

    private void copiar() {
        String r = "Qué Onda Batería (" + Build.MODEL + ", Android " + Build.VERSION.RELEASE + ")\n\nSALUD\n"
                + salud.getText() + "\n" + saludDetalle.getText() + "\n\nAHORA\n" + ahora.getText()
                + "\n\nHISTORIAL\n" + historial.getText();
        getSystemService(ClipboardManager.class).setPrimaryClip(ClipData.newPlainText("reporte", r));
        Toast.makeText(this, "Reporte copiado", Toast.LENGTH_SHORT).show();
    }

    private void pedirFabrica() {
        EditText e = new EditText(this);
        e.setInputType(InputType.TYPE_CLASS_NUMBER);
        e.setText(String.valueOf(datos.fabrica()));
        new AlertDialog.Builder(this).setTitle("Capacidad de fábrica (mAh)").setView(e)
                .setNegativeButton("Cancelar", null)
                .setPositiveButton("Guardar", (d, w) -> {
                    int v = 0;
                    try { v = Integer.parseInt(e.getText().toString()); } catch (NumberFormatException ignorada) { }
                    if (v >= 500 && v <= 30_000) { datos.fabrica(v); refrescar(); }
                    else Toast.makeText(this, "Escribe un valor entre 500 y 30000", Toast.LENGTH_LONG).show();
                }).show();
    }

    private static String f(String s, Object... a) { return String.format(new Locale("es", "MX"), s, a); }

    private static String tiempo(long ms) {
        long min = ms / 60_000;
        return min < 60 ? min + " min" : min / 60 + " h " + min % 60 + " min";
    }

    private int dp(int v) { return Math.round(v * getResources().getDisplayMetrics().density); }

    private GradientDrawable fondo(int color) {
        GradientDrawable g = new GradientDrawable();
        g.setColor(color);
        g.setCornerRadius(dp(12));
        return g;
    }

    private TextView texto(String s, int sp, int color, boolean negrita) {
        TextView t = new TextView(this);
        t.setText(s); t.setTextSize(sp); t.setTextColor(color); t.setLineSpacing(0, 1.2f);
        if (negrita) t.setTypeface(Typeface.DEFAULT_BOLD);
        return t;
    }

    private LinearLayout tarjeta(String titulo) {
        LinearLayout l = new LinearLayout(this);
        l.setOrientation(LinearLayout.VERTICAL);
        l.setPadding(dp(16), dp(14), dp(16), dp(16));
        l.setBackground(fondo(TARJETA));
        LinearLayout.LayoutParams p = new LinearLayout.LayoutParams(-1, -2);
        p.topMargin = dp(14);
        TextView t = texto(titulo, 16, SUAVE, true);
        t.setPadding(0, 0, 0, dp(6));
        l.addView(t);
        columna.addView(l, p);
        return l;
    }

    private Button boton(String s, View.OnClickListener c) {
        Button b = new Button(this);
        b.setText(s); b.setAllCaps(false); b.setTextSize(16); b.setTextColor(TEXTO);
        b.setGravity(Gravity.CENTER); b.setBackground(fondo(0xFF2A3543));
        b.setPadding(dp(12), dp(12), dp(12), dp(12));
        b.setOnClickListener(c);
        LinearLayout.LayoutParams p = new LinearLayout.LayoutParams(-1, -2);
        p.topMargin = dp(10);
        b.setLayoutParams(p);
        return b;
    }
}
