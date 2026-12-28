package com.queonda.bateria;

import static org.junit.Assert.*;
import static org.robolectric.Shadows.shadowOf;

import android.app.Application;
import android.content.Context;
import android.content.Intent;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.os.BatteryManager;
import android.os.Looper;
import android.view.View;
import android.view.ViewGroup;
import android.widget.TextView;
import java.io.File;
import java.io.FileOutputStream;
import java.time.Duration;
import org.junit.Before;
import org.junit.Test;
import org.junit.runner.RunWith;
import org.robolectric.Robolectric;
import org.robolectric.RobolectricTestRunner;
import org.robolectric.RuntimeEnvironment;
import org.robolectric.android.controller.ServiceController;
import org.robolectric.annotation.Config;
import org.robolectric.annotation.GraphicsMode;

@RunWith(RobolectricTestRunner.class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = 33, qualifiers = "w392dp-h873dp-440dpi")
public class AppTest {
    Application app;
    BatteryManager bm;

    @Before public void preparar() {
        app = RuntimeEnvironment.getApplication();
        bm = app.getSystemService(BatteryManager.class);
        ServicioMedicion.actual = null;
    }

    void bateria(int nivel, boolean cargando, int instantanea, int promedio) {
        app.sendStickyBroadcast(new Intent(Intent.ACTION_BATTERY_CHANGED)
                .putExtra(BatteryManager.EXTRA_LEVEL, nivel).putExtra(BatteryManager.EXTRA_SCALE, 100)
                .putExtra(BatteryManager.EXTRA_PLUGGED, cargando ? 1 : 0)
                .putExtra(BatteryManager.EXTRA_TEMPERATURE, 353).putExtra(BatteryManager.EXTRA_VOLTAGE, 4170));
        shadowOf(bm).setIntProperty(BatteryManager.BATTERY_PROPERTY_CURRENT_NOW, instantanea);
        shadowOf(bm).setIntProperty(BatteryManager.BATTERY_PROPERTY_CURRENT_AVERAGE, promedio);
        shadowOf(bm).setIntProperty(BatteryManager.BATTERY_PROPERTY_CHARGE_COUNTER, 48890 * nivel);
    }

    static String textos(View v) {
        if (v instanceof TextView) return ((TextView) v).getText() + "\n";
        StringBuilder s = new StringBuilder();
        if (v instanceof ViewGroup) for (int i = 0; i < ((ViewGroup) v).getChildCount(); i++)
            s.append(textos(((ViewGroup) v).getChildAt(i)));
        return s.toString();
    }

    static void foto(PantallaPrincipal p, String nombre) throws Exception {
        View c = ((ViewGroup) p.findViewById(android.R.id.content)).getChildAt(0);
        View h = ((ViewGroup) c).getChildAt(0);
        h.measure(View.MeasureSpec.makeMeasureSpec(1078, View.MeasureSpec.EXACTLY), 0);
        h.layout(0, 0, 1078, h.getMeasuredHeight());
        Bitmap b = Bitmap.createBitmap(1078, h.getHeight(), Bitmap.Config.ARGB_8888);
        Canvas k = new Canvas(b);
        k.drawColor(0xFF10151C);
        h.draw(k);
        new File("build/fotos").mkdirs();
        try (FileOutputStream o = new FileOutputStream("build/fotos/" + nombre + ".png")) {
            b.compress(Bitmap.CompressFormat.PNG, 100, o);
        }
    }

    /** Como el Redmi: sin corriente instantánea, con promedio. Batería simulada de 4100 mAh. */
    @Test public void cargaCompletaConLaCorrientePromedio() throws Exception {
        bateria(20, true, Integer.MIN_VALUE, 2_952_000);
        ServiceController<ServicioMedicion> s = Robolectric.buildService(ServicioMedicion.class).create();
        s.get().onStartCommand(new Intent(), 0, 1);
        for (int n = 21; n <= 90; n++) {
            shadowOf(Looper.getMainLooper()).idleFor(Duration.ofSeconds(50));  // 2952 mA × 50 s = 1 %
            bateria(n, true, Integer.MIN_VALUE, 2_952_000);
        }
        shadowOf(Looper.getMainLooper()).idleFor(Duration.ofSeconds(5));
        bateria(90, false, Integer.MIN_VALUE, -400_000);
        shadowOf(Looper.getMainLooper()).idleFor(Duration.ofSeconds(5));
        assertTrue("se detiene al quitar el cargador", shadowOf(s.get()).isStoppedBySelf());
        s.destroy();

        PantallaPrincipal p = Robolectric.buildActivity(PantallaPrincipal.class).setup().get();
        String t = textos(p.getWindow().getDecorView());
        foto(p, "resultado");
        assertTrue(t, t.contains("82 %") && t.contains("Desgaste normal") && t.contains("Resultado preliminar"));
        assertTrue(t, t.contains("Corriente: 400 mA"));
    }

    @Test public void primeraVezNoInventaSalud() throws Exception {
        bateria(89, false, Integer.MIN_VALUE, Integer.MIN_VALUE);
        PantallaPrincipal p = Robolectric.buildActivity(PantallaPrincipal.class).setup().get();
        String t = textos(p.getWindow().getDecorView());
        foto(p, "inicio");
        assertTrue(t, t.contains("Sin medir todavía") && t.contains("Corriente: sin dato"));
        assertFalse(t, t.contains("2147483"));
    }

    @Test public void rescataMedicionInterrumpida() {
        Datos d = new Datos(app);
        d.enCurso(new Medicion(1, MedidorTest.simular(4000, 20, 90, 3000, 1000)));
        d.rescatar();
        d.rescatar();
        assertEquals(1, d.historial().size());
    }
}
