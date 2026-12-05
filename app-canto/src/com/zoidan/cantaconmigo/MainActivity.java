package com.zoidan.cantaconmigo;

import android.Manifest;
import android.app.Activity;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.database.Cursor;
import android.media.MediaPlayer;
import android.net.Uri;
import android.provider.OpenableColumns;
import android.media.AudioManager;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.view.Window;
import android.view.WindowManager;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;
import android.widget.Toast;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.util.ArrayList;
import java.util.Calendar;
import java.util.List;
import java.util.Random;

public class MainActivity extends Activity {
    private static final int REQ_MIC = 7;

    static final String[] VOICE_NAMES = {"Bajo", "Barítono", "Tenor", "Contralto", "Mezzosoprano", "Soprano"};
    static final int[] VOICE_TONIC = {45, 48, 52, 55, 57, 62};
    static final int[] VOICE_MID = {52, 57, 60, 63, 66, 69};
    static final int[][] VOICE_TESS = {{41, 60}, {45, 64}, {48, 67}, {53, 72}, {57, 76}, {60, 79}};
    static final String[] VOICE_RANGE = {"Mi2 – Mi4", "La2 – La4", "Do3 – Do5", "Fa3 – Fa5", "La3 – La5", "Do4 – Do6"};

    private final Handler handler = new Handler(Looper.getMainLooper());
    private final MicEngine mic = new MicEngine();
    private final Synth synth = new Synth();
    private final HarmonyEngine harmony = new HarmonyEngine();
    private final ArrayList<Runnable> stack = new ArrayList<Runnable>();
    private final Random random = new Random();
    private FrameLayout root;
    private SharedPreferences prefs;
    private Runnable afterPermission;
    private MicEngine.Listener activeListener;

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        requestWindowFeature(Window.FEATURE_NO_TITLE);
        Ui.density = getResources().getDisplayMetrics().density;
        getWindow().setStatusBarColor(Ui.BG);
        getWindow().setNavigationBarColor(Ui.BG);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        setVolumeControlStream(AudioManager.STREAM_MUSIC);
        prefs = getSharedPreferences("canta", MODE_PRIVATE);
        root = new FrameLayout(this);
        root.setBackgroundColor(Ui.BG);
        setContentView(root);
        go(new Runnable() {
            @Override
            public void run() {
                showHome();
            }
        });
    }

    // ---------------------------------------------------------------- navegación

    private void go(Runnable screen) {
        stack.add(screen);
        cleanup();
        screen.run();
    }

    private void back() {
        if (stack.size() <= 1) {
            finish();
            return;
        }
        stack.remove(stack.size() - 1);
        cleanup();
        stack.get(stack.size() - 1).run();
    }

    @Override
    public void onBackPressed() {
        back();
    }

    private void cleanup() {
        mic.stop();
        synth.stop();
        harmony.stop();
        releasePlayer();
        activeListener = null;
        handler.removeCallbacksAndMessages(null);
        root.removeAllViews();
    }

    @Override
    protected void onPause() {
        super.onPause();
        mic.stop();
        synth.stop();
        harmony.set(new float[0], 0, false);
        releasePlayer();
    }

    @Override
    protected void onResume() {
        super.onResume();
        if (activeListener != null && hasMic()) {
            mic.start(activeListener);
        }
    }

    // ---------------------------------------------------------------- micrófono

    private boolean hasMic() {
        return checkSelfPermission(Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED;
    }

    private void withMic(Runnable r) {
        if (hasMic()) {
            r.run();
        } else {
            afterPermission = r;
            requestPermissions(new String[]{Manifest.permission.RECORD_AUDIO}, REQ_MIC);
        }
    }

    @Override
    public void onRequestPermissionsResult(int code, String[] perms, int[] results) {
        if (code != REQ_MIC) {
            return;
        }
        Runnable r = afterPermission;
        afterPermission = null;
        if (results.length > 0 && results[0] == PackageManager.PERMISSION_GRANTED) {
            if (r != null) {
                r.run();
            }
        } else {
            Toast.makeText(this, "Necesito el micrófono para escuchar cómo cantas.", Toast.LENGTH_LONG).show();
        }
    }

    private void listen(MicEngine.Listener l) {
        activeListener = l;
        mic.start(l);
    }

    private void stopListening() {
        activeListener = null;
        mic.stop();
    }

    private abstract static class PitchListener implements MicEngine.Listener {
        private final Activity a;

        PitchListener(Activity a) {
            this.a = a;
        }

        @Override
        public void onMicError(String message) {
            Toast.makeText(a, message, Toast.LENGTH_LONG).show();
        }
    }

    // ---------------------------------------------------------------- datos

    private int voice() {
        return prefs.getInt("voice", 2);
    }

    private int tonic() {
        return prefs.getInt("tonic", VOICE_TONIC[voice()]);
    }

    private static int today() {
        Calendar c = Calendar.getInstance();
        return c.get(Calendar.YEAR) * 10000 + (c.get(Calendar.MONTH) + 1) * 100 + c.get(Calendar.DAY_OF_MONTH);
    }

    private static int yesterday() {
        Calendar c = Calendar.getInstance();
        c.add(Calendar.DAY_OF_YEAR, -1);
        return c.get(Calendar.YEAR) * 10000 + (c.get(Calendar.MONTH) + 1) * 100 + c.get(Calendar.DAY_OF_MONTH);
    }

    private void markPractice() {
        int last = prefs.getInt("lastDay", 0);
        int streak = prefs.getInt("streak", 0);
        if (last == today()) {
            return;
        }
        streak = last == yesterday() ? streak + 1 : 1;
        prefs.edit().putInt("lastDay", today()).putInt("streak", streak).apply();
    }

    private int streak() {
        int last = prefs.getInt("lastDay", 0);
        return (last == today() || last == yesterday()) ? prefs.getInt("streak", 0) : 0;
    }

    // ---------------------------------------------------------------- estructura de pantalla

    /** Crea una página con cabecera; devuelve el contenedor vertical del contenido. */
    private LinearLayout page(String title, boolean scroll, boolean showBack) {
        LinearLayout outer = new LinearLayout(this);
        outer.setOrientation(LinearLayout.VERTICAL);
        outer.setPadding(Ui.dp(18), Ui.dp(14), Ui.dp(18), Ui.dp(14));

        LinearLayout header = new LinearLayout(this);
        header.setGravity(Gravity.CENTER_VERTICAL);
        if (showBack) {
            TextView b = Ui.text(this, "←", 24, Ui.TEXT, true);
            b.setGravity(Gravity.CENTER);
            b.setBackground(Ui.pressable(Ui.CARD, 22));
            b.setOnClickListener(new View.OnClickListener() {
                @Override
                public void onClick(View v) {
                    back();
                }
            });
            header.addView(b, new LinearLayout.LayoutParams(Ui.dp(44), Ui.dp(44)));
        }
        TextView t = Ui.text(this, title, 22, Ui.TEXT, true);
        t.setPadding(showBack ? Ui.dp(14) : 0, 0, 0, 0);
        header.addView(t);
        outer.addView(header);

        LinearLayout content = new LinearLayout(this);
        content.setOrientation(LinearLayout.VERTICAL);
        if (scroll) {
            ScrollView sv = new ScrollView(this);
            sv.setFillViewport(true);
            sv.addView(content, new ViewGroup.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT,
                    ViewGroup.LayoutParams.WRAP_CONTENT));
            outer.addView(sv, new LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, 0, 1f));
            content.setPadding(0, 0, 0, Ui.dp(24));
        } else {
            outer.addView(content, new LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, 0, 1f));
        }
        root.addView(outer, new FrameLayout.LayoutParams(FrameLayout.LayoutParams.MATCH_PARENT,
                FrameLayout.LayoutParams.MATCH_PARENT));
        return content;
    }

    private View.OnClickListener nav(final Runnable screen) {
        return new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                go(screen);
            }
        };
    }

    // ---------------------------------------------------------------- inicio

    private void showHome() {
        LinearLayout c = page("Canta Conmigo 🎤", true, false);
        TextView hello = Ui.text(this, "Tu entrenador vocal de bolsillo. Practica un poco cada día.", 15, Ui.SUB, false);
        c.addView(hello, Ui.matchWrap(4));

        LinearLayout stats = new LinearLayout(this);
        stats.setOrientation(LinearLayout.HORIZONTAL);
        stats.addView(stat("🔥 " + streak(), streak() == 1 ? "día seguido" : "días seguidos"), Ui.weight(1, 4));
        stats.addView(stat(VOICE_NAMES[voice()], "Tónica " + Notes.name(tonic())), Ui.weight(1, 4));
        LinearLayout.LayoutParams sp = Ui.matchWrap(16);
        sp.leftMargin = -Ui.dp(4);
        sp.rightMargin = -Ui.dp(4);
        c.addView(stats, sp);

        c.addView(section("Practicar"), Ui.matchWrap(22));
        c.addView(Ui.card(this, "🎚️", "Afinador", "Mira en tiempo real qué nota cantas", nav(new Runnable() {
            @Override
            public void run() {
                showTuner();
            }
        })), Ui.matchWrap(10));
        c.addView(Ui.card(this, "🎤", "Canciones", "Importa karaokes y canta tus canciones estilo Guitar Hero", nav(new Runnable() {
            @Override
            public void run() {
                showSongs();
            }
        })), Ui.matchWrap(10));
        c.addView(Ui.card(this, "🎮", "Reto en vivo", "Tu voz es el instrumento: puntos, combos y vibrato", nav(new Runnable() {
            @Override
            public void run() {
                showLiveList();
            }
        })), Ui.matchWrap(10));
        c.addView(Ui.card(this, "🎼", "Monitor de afinación", "Tu curva de voz frente a la melodía objetivo", nav(new Runnable() {
            @Override
            public void run() {
                showExerciseList();
            }
        })), Ui.matchWrap(10));
        c.addView(Ui.card(this, "👂", "Imita la nota", "Entrena tu oído: escucha y repite", nav(new Runnable() {
            @Override
            public void run() {
                showEarGame();
            }
        })), Ui.matchWrap(10));
        c.addView(Ui.card(this, "🎶", "Armonizador", "Escucha terceras, quintas y acordes mientras cantas", nav(new Runnable() {
            @Override
            public void run() {
                showHarmonizer();
            }
        })), Ui.matchWrap(10));

        c.addView(section("Conocer tu voz"), Ui.matchWrap(22));
        c.addView(Ui.card(this, "⭐", "Perfil vocal", "Tu voz comparada con cantantes conocidos", nav(new Runnable() {
            @Override
            public void run() {
                showProfile();
            }
        })), Ui.matchWrap(10));
        c.addView(Ui.card(this, "📏", "Detector de rango vocal", "Rango, tesitura cómoda y estabilidad", nav(new Runnable() {
            @Override
            public void run() {
                showRangeTest();
            }
        })), Ui.matchWrap(10));
        c.addView(Ui.card(this, "🎭", "Tipo de voz", VOICE_NAMES[voice()] + " · cambia la altura de los ejercicios", nav(new Runnable() {
            @Override
            public void run() {
                showVoicePicker();
            }
        })), Ui.matchWrap(10));
        c.addView(Ui.card(this, "📚", "Lecciones y consejos", "Respiración, postura, resonancia y más", nav(new Runnable() {
            @Override
            public void run() {
                showLessons();
            }
        })), Ui.matchWrap(10));

        TextView tip = Ui.text(this, "Consejo: usa auriculares para que el micrófono no confunda la música con tu voz.", 13, Ui.SUB, false);
        tip.setGravity(Gravity.CENTER);
        c.addView(tip, Ui.matchWrap(22));
    }

    private View stat(String big, String small) {
        LinearLayout box = new LinearLayout(this);
        box.setOrientation(LinearLayout.VERTICAL);
        box.setPadding(Ui.dp(16), Ui.dp(14), Ui.dp(16), Ui.dp(14));
        box.setBackground(Ui.round(Ui.CARD2, 16));
        box.addView(Ui.text(this, big, 20, Ui.TEXT, true));
        box.addView(Ui.text(this, small, 13, Ui.SUB, false));
        return box;
    }

    private TextView section(String s) {
        return Ui.text(this, s.toUpperCase(), 13, Ui.ACCENT2, true);
    }

    // ---------------------------------------------------------------- afinador

    private void showTuner() {
        LinearLayout c = page("Afinador", false, true);
        c.addView(Ui.text(this, "Canta una vocal larga. Verde = afinado.", 14, Ui.SUB, false), Ui.matchWrap(6));
        final TunerView tv = new TunerView(this);
        c.addView(tv, new LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, 0, 1f));
        withMic(new Runnable() {
            @Override
            public void run() {
                listen(new PitchListener(MainActivity.this) {
                    @Override
                    public void onPitch(float hz, float level) {
                        tv.push(hz, level);
                    }
                });
            }
        });
    }

    // ---------------------------------------------------------------- ejercicios

    private void showExerciseList() {
        LinearLayout c = page("Monitor de afinación", true, true);
        c.addView(Ui.text(this, "Tónica actual: " + Notes.name(tonic()) + " (" + VOICE_NAMES[voice()]
                + "). Puedes cantar en cualquier octava.", 14, Ui.SUB, false), Ui.matchWrap(6));
        for (final Exercise e : Exercise.ALL) {
            int best = prefs.getInt("best_" + e.id, -1);
            String sub = best < 0 ? "Sin intentar" : Ui.stars(starsFor(best)) + "  Mejor: " + best + "%";
            c.addView(Ui.card(this, "🎵", e.title, sub, nav(new Runnable() {
                @Override
                public void run() {
                    showExercise(e);
                }
            })), Ui.matchWrap(10));
        }
    }

    private static int starsFor(int score) {
        return score >= 85 ? 3 : score >= 65 ? 2 : score >= 40 ? 1 : 0;
    }

    private boolean guideOn() {
        return prefs.getBoolean("guide", false);
    }

    private void showExercise(final Exercise e) {
        LinearLayout c = page(e.title, false, true);
        c.addView(Ui.text(this, e.description, 14.5f, Ui.SUB, false), Ui.matchWrap(6));
        final ExerciseView ev = new ExerciseView(this);
        ev.setExercise(e, tonic());
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, 0, 1f);
        lp.topMargin = Ui.dp(12);
        c.addView(ev, lp);

        final TextView status = Ui.text(this, "", 16, Ui.TEXT, true);
        status.setGravity(Gravity.CENTER);
        c.addView(status, Ui.matchWrap(10));

        final TextView guide = Ui.text(this, "", 14, Ui.SUB, false);
        guide.setGravity(Gravity.CENTER);
        guide.setPadding(0, Ui.dp(8), 0, Ui.dp(8));
        guide.setText(guideOn() ? "☑ Piano guía mientras cantas (usa auriculares)" : "☐ Piano guía mientras cantas (usa auriculares)");
        guide.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                prefs.edit().putBoolean("guide", !guideOn()).apply();
                guide.setText(guideOn() ? "☑ Piano guía mientras cantas (usa auriculares)" : "☐ Piano guía mientras cantas (usa auriculares)");
            }
        });
        c.addView(guide, Ui.matchWrap(2));

        LinearLayout buttons = new LinearLayout(this);
        final int tonic = tonic();
        buttons.addView(Ui.button(this, "▶  Escuchar", Ui.CARD2, new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                stopListening();
                handler.removeCallbacksAndMessages(null);
                ArrayList<Synth.Event> evs = new ArrayList<Synth.Event>();
                for (int i = 0; i < e.steps.length; i++) {
                    evs.add(new Synth.Event(tonic + e.steps[i], e.startOf(i), e.durOf(i), 0.8f));
                }
                synth.play(Synth.render(evs, e.totalSeconds()));
                ev.startListen();
                status.setText("Escucha la melodía…");
                handler.postDelayed(new Runnable() {
                    @Override
                    public void run() {
                        ev.stopPlayback();
                        status.setText("Ahora pulsa «Cantar»");
                    }
                }, (long) (e.totalSeconds() * 1000) + 200);
            }
        }), Ui.weight(1, 4));
        buttons.addView(Ui.button(this, "🎤  Cantar", Ui.ACCENT, new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                withMic(new Runnable() {
                    @Override
                    public void run() {
                        startSinging(e, ev, status, tonic);
                    }
                });
            }
        }), Ui.weight(1, 4));
        LinearLayout.LayoutParams bp = Ui.matchWrap(6);
        bp.leftMargin = -Ui.dp(4);
        bp.rightMargin = -Ui.dp(4);
        c.addView(buttons, bp);
    }

    private void startSinging(final Exercise e, final ExerciseView ev, final TextView status, int tonic) {
        handler.removeCallbacksAndMessages(null);
        stopListening();
        final double countIn = 4 * e.secPerBeat;
        ArrayList<Synth.Event> evs = new ArrayList<Synth.Event>();
        evs.add(new Synth.Event(tonic + e.steps[0], 0, Math.min(countIn - 0.15, 1.6), 0.55f));
        for (int i = 0; i < 4; i++) {
            evs.add(new Synth.Event(i == 0 ? Synth.CLICK_ACCENT : Synth.CLICK, i * e.secPerBeat, 0.05, 0.5f));
        }
        if (guideOn()) {
            for (int i = 0; i < e.steps.length; i++) {
                evs.add(new Synth.Event(tonic + e.steps[i], countIn + e.startOf(i), e.durOf(i), 0.45f));
            }
        }
        synth.play(Synth.render(evs, countIn + (guideOn() ? e.totalSeconds() : 0)));
        ev.startSing(countIn);
        status.setText("Prepárate… empieza en la primera nota");
        listen(new PitchListener(this) {
            @Override
            public void onPitch(float hz, float level) {
                ev.addPitch(hz);
                if (ev.state() == ExerciseView.SING && status.getText().length() > 0
                        && status.getText().charAt(0) == 'P') {
                    status.setText("¡Canta!");
                }
            }
        });
        handler.postDelayed(new Runnable() {
            @Override
            public void run() {
                stopListening();
                synth.stop();
                int score = ev.finish();
                int stars = starsFor(score);
                int best = prefs.getInt("best_" + e.id, -1);
                if (score > best) {
                    prefs.edit().putInt("best_" + e.id, score).apply();
                }
                markPractice();
                String msg = score >= 85 ? "¡Excelente!" : score >= 65 ? "¡Muy bien!" : score >= 40 ? "¡Vas mejorando!" : "Sigue practicando";
                status.setText(Ui.stars(stars) + "   " + score + "%  ·  " + msg + (score > best && best >= 0 ? "  (¡récord!)" : ""));
            }
        }, (long) ((countIn + e.totalSeconds()) * 1000) + 250);
    }

    // ---------------------------------------------------------------- juego de oído

    private int earRound;
    private int earHits;
    private int earTarget;
    private float earHold;
    private long earLastTick;
    private boolean earSolved;

    private void showEarGame() {
        LinearLayout c = page("Imita la nota", false, true);
        c.addView(Ui.text(this, "Escucha la nota y cántala. Mantenla afinada hasta llenar el círculo.", 14, Ui.SUB, false), Ui.matchWrap(6));
        final MatchView mv = new MatchView(this);
        c.addView(mv, new LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, 0, 1f));
        LinearLayout buttons = new LinearLayout(this);
        buttons.addView(Ui.button(this, "🔊  Repetir", Ui.CARD2, new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                synth.play(Synth.note(earTarget, 1.4));
            }
        }), Ui.weight(1, 4));
        buttons.addView(Ui.button(this, "⏭  Siguiente", Ui.ACCENT, new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                nextEarNote(mv);
            }
        }), Ui.weight(1, 4));
        LinearLayout.LayoutParams bp = Ui.matchWrap(10);
        bp.leftMargin = -Ui.dp(4);
        bp.rightMargin = -Ui.dp(4);
        c.addView(buttons, bp);

        earRound = 0;
        earHits = 0;
        withMic(new Runnable() {
            @Override
            public void run() {
                nextEarNote(mv);
                listen(new PitchListener(MainActivity.this) {
                    @Override
                    public void onPitch(float hz, float level) {
                        onEarPitch(mv, hz);
                    }
                });
            }
        });
    }

    private void nextEarNote(final MatchView mv) {
        handler.removeCallbacksAndMessages(null);
        if (earRound >= 10) {
            earRound = 0;
            earHits = 0;
        }
        earRound++;
        int prev = earTarget;
        do {
            earTarget = tonic() + random.nextInt(13);
        } while (earTarget == prev);
        earHold = 0;
        earSolved = false;
        earLastTick = 0;
        mv.target = earTarget;
        mv.revealed = false;
        mv.progress = 0;
        mv.sungFolded = Float.NaN;
        mv.message = "Ronda " + earRound + "/10  ·  Aciertos " + earHits;
        mv.invalidate();
        synth.play(Synth.note(earTarget, 1.4));
    }

    private void onEarPitch(final MatchView mv, float hz) {
        long now = SystemClock.uptimeMillis();
        float dt = earLastTick == 0 ? 0 : Math.min(0.1f, (now - earLastTick) / 1000f);
        earLastTick = now;
        if (earSolved) {
            return;
        }
        if (hz > 0) {
            mv.sungFolded = Notes.foldToOctave((float) Notes.freqToMidi(hz), earTarget);
            if (Math.abs(mv.sungFolded - earTarget) <= 0.35f) {
                earHold += dt;
            } else {
                earHold = Math.max(0, earHold - dt * 0.5f);
            }
        } else {
            mv.sungFolded = Float.NaN;
        }
        mv.progress = earHold / 1.0f;
        if (earHold >= 1.0f) {
            earSolved = true;
            earHits++;
            markPractice();
            mv.revealed = true;
            mv.progress = 1f;
            if (earRound >= 10) {
                mv.message = "Fin: " + earHits + "/10 aciertos. ¡Pulsa Siguiente para otra partida!";
            } else {
                mv.message = "¡Correcto! Era " + Notes.name(earTarget) + "  ·  Aciertos " + earHits;
                handler.postDelayed(new Runnable() {
                    @Override
                    public void run() {
                        nextEarNote(mv);
                    }
                }, 1600);
            }
        }
        mv.invalidate();
    }

    // ---------------------------------------------------------------- detector de rango

    private int holdNote = -100;
    private double holdStart;
    private final ArrayList<float[]> holdSamples = new ArrayList<float[]>();
    private double stabSum;
    private int stabN;

    private void showRangeTest() {
        LinearLayout c = page("Detector de rango", false, true);
        c.addView(Ui.text(this, "1) Haz una sirena con «uuu» de lo más grave a lo más agudo. "
                + "2) Canta notas sueltas (grave, media, aguda) y sostén cada una 1 segundo. "
                + "Las notas que mantienes estables forman tu tesitura (verde). Sin forzar.", 13.5f, Ui.SUB, false), Ui.matchWrap(6));
        final RangeView rv = new RangeView(this);
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, 0, 1f);
        lp.topMargin = Ui.dp(10);
        c.addView(rv, lp);
        LinearLayout buttons = new LinearLayout(this);
        buttons.addView(Ui.button(this, "↺  Reiniciar", Ui.CARD2, new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                rv.reset();
                holdNote = -100;
                stabSum = 0;
                stabN = 0;
            }
        }), Ui.weight(1, 4));
        buttons.addView(Ui.button(this, "✓  Guardar", Ui.ACCENT, new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                endHold(rv, SystemClock.uptimeMillis() / 1000.0);
                saveRange(rv);
            }
        }), Ui.weight(1, 4));
        LinearLayout.LayoutParams bp = Ui.matchWrap(10);
        bp.leftMargin = -Ui.dp(4);
        bp.rightMargin = -Ui.dp(4);
        c.addView(buttons, bp);

        holdNote = -100;
        stabSum = 0;
        stabN = 0;
        withMic(new Runnable() {
            @Override
            public void run() {
                listen(new PitchListener(MainActivity.this) {
                    @Override
                    public void onPitch(float hz, float level) {
                        onRangePitch(rv, hz);
                    }
                });
            }
        });
    }

    private void onRangePitch(RangeView rv, float hz) {
        double now = SystemClock.uptimeMillis() / 1000.0;
        if (hz <= 0) {
            endHold(rv, now);
            rv.current = Float.NaN;
            rv.holdProgress = 0;
            rv.invalidate();
            return;
        }
        float m = (float) Notes.freqToMidi(hz);
        rv.current = m;
        if (holdNote < 0 || Math.abs(m - holdNote) > 0.6f) {
            endHold(rv, now);
            holdNote = Math.round(m);
            holdStart = now;
        }
        holdSamples.add(new float[]{(float) (now - holdStart), (m - holdNote) * 100f});
        double dur = now - holdStart;
        rv.holdProgress = (float) Math.min(1.0, dur / 0.8);
        if (dur > 0.3) {
            if (rv.lowest < 0 || holdNote < rv.lowest) {
                rv.lowest = holdNote;
            }
            if (rv.highest < 0 || holdNote > rv.highest) {
                rv.highest = holdNote;
            }
        }
        if (dur > 0.8) {
            float sd = VoiceStats.std(holdSamples, dur - 0.6, dur);
            if (!Float.isNaN(sd) && sd < 18f) {
                if (rv.tessLow < 0 || holdNote < rv.tessLow) {
                    rv.tessLow = holdNote;
                }
                if (rv.tessHigh < 0 || holdNote > rv.tessHigh) {
                    rv.tessHigh = holdNote;
                }
            }
        }
        rv.invalidate();
    }

    /** Cierra la nota sostenida actual y suma su estabilidad a la media. */
    private void endHold(RangeView rv, double now) {
        if (holdNote >= 0 && now - holdStart >= 0.8) {
            double dur = now - holdStart;
            float sd = VoiceStats.std(holdSamples, 0.2, dur);
            if (!Float.isNaN(sd)) {
                stabSum += Math.max(0.0, Math.min(1.0, 1.0 - sd / 35.0));
                stabN++;
                rv.stability = (int) Math.round(100 * stabSum / stabN);
            }
        }
        holdNote = -100;
        holdSamples.clear();
    }

    private void saveRange(RangeView rv) {
        if (rv.lowest < 0 || rv.highest - rv.lowest < 5) {
            Toast.makeText(this, "Aún no tengo suficiente rango. Desliza la voz de grave a agudo.", Toast.LENGTH_LONG).show();
            return;
        }
        int tl = rv.tessLow;
        int th = rv.tessHigh;
        if (tl < 0 || th - tl < 4) {
            tl = rv.lowest + 3;
            th = Math.max(tl + 4, rv.highest - 3);
        }
        int mid = (tl + th) / 2;
        int best = 0;
        for (int i = 1; i < VOICE_MID.length; i++) {
            if (Math.abs(VOICE_MID[i] - mid) < Math.abs(VOICE_MID[best] - mid)) {
                best = i;
            }
        }
        int tonic = Math.max(40, Math.min(67, tl + 1));
        prefs.edit().putInt("voice", best).putInt("tonic", tonic)
                .putInt("rangeLow", rv.lowest).putInt("rangeHigh", rv.highest)
                .putInt("tessLow", tl).putInt("tessHigh", th)
                .putInt("stability", rv.stability).apply();
        markPractice();
        Toast.makeText(this, "Tesitura " + Notes.name(tl) + " – " + Notes.name(th)
                + ". Clasificación aproximada: " + VOICE_NAMES[best] + ". Mira tu Perfil vocal.",
                Toast.LENGTH_LONG).show();
        back();
    }

    // ---------------------------------------------------------------- tipo de voz

    private void showVoicePicker() {
        LinearLayout c = page("Tipo de voz", true, true);
        c.addView(Ui.text(this, "Elige tu tipo de voz para que los ejercicios queden en una altura cómoda. "
                + "Si no lo sabes, haz la prueba de rango.", 14, Ui.SUB, false), Ui.matchWrap(6));
        int low = prefs.getInt("rangeLow", -1);
        if (low > 0) {
            c.addView(Ui.text(this, "Tu último rango medido: " + Notes.name(low) + " – "
                    + Notes.name(prefs.getInt("rangeHigh", low)), 14, Ui.ACCENT2, true), Ui.matchWrap(8));
        }
        c.addView(Ui.card(this, "✏️", "Ajustar mi rango a mano", "Elige tus notas grave, aguda y tu zona cómoda", nav(new Runnable() {
            @Override
            public void run() {
                showRangeEditor();
            }
        })), Ui.matchWrap(12));
        c.addView(section("O elige un tipo de voz"), Ui.matchWrap(18));
        for (int i = 0; i < VOICE_NAMES.length; i++) {
            final int idx = i;
            boolean sel = idx == voice();
            LinearLayout card = Ui.card(this, sel ? "✅" : "🎙️", VOICE_NAMES[i],
                    "Rango típico " + VOICE_RANGE[i] + " · tónica " + Notes.name(VOICE_TONIC[i]),
                    new View.OnClickListener() {
                        @Override
                        public void onClick(View v) {
                            prefs.edit().putInt("voice", idx).putInt("tonic", VOICE_TONIC[idx])
                                    .putInt("tessLow", VOICE_TESS[idx][0]).putInt("tessHigh", VOICE_TESS[idx][1]).apply();
                            Toast.makeText(MainActivity.this, "Tipo de voz: " + VOICE_NAMES[idx], Toast.LENGTH_SHORT).show();
                            synth.play(Synth.note(VOICE_TONIC[idx], 1.0));
                            back();
                        }
                    });
            c.addView(card, Ui.matchWrap(10));
        }
    }

    // ---------------------------------------------------------------- lecciones

    private void showLessons() {
        LinearLayout c = page("Lecciones", true, true);
        for (final String[] l : Lessons.ALL) {
            c.addView(Ui.card(this, l[0], l[1], l[2], nav(new Runnable() {
                @Override
                public void run() {
                    showLesson(l);
                }
            })), Ui.matchWrap(10));
        }
    }

    private void showLesson(String[] l) {
        LinearLayout c = page(l[1], true, true);
        TextView icon = Ui.text(this, l[0], 54, Ui.TEXT, false);
        icon.setGravity(Gravity.CENTER);
        c.addView(icon, Ui.matchWrap(14));
        TextView body = Ui.text(this, l[3], 16.5f, Ui.TEXT, false);
        body.setPadding(Ui.dp(18), Ui.dp(18), Ui.dp(18), Ui.dp(18));
        body.setBackground(Ui.round(Ui.CARD, 18));
        c.addView(body, Ui.matchWrap(14));
    }

    // ---------------------------------------------------------------- reto en vivo

    private void showLiveList() {
        LinearLayout c = page("Reto en vivo", true, true);
        c.addView(Ui.text(this, "Como Guitar Hero, pero aquí el instrumento eres tú. Mantén la nota estable para sumar puntos y combos; "
                + "el vibrato bien hecho da puntos extra y la app avisa si te quedas sin aire.", 14, Ui.SUB, false), Ui.matchWrap(6));
        c.addView(section("Notas sostenidas"), Ui.matchWrap(18));
        addLiveCards(c, Exercise.SUSTAIN);
        c.addView(section("Escalas y melodías"), Ui.matchWrap(18));
        addLiveCards(c, Exercise.ALL);
    }

    private void addLiveCards(LinearLayout c, Exercise[] list) {
        for (final Exercise e : list) {
            int best = prefs.getInt("live_" + e.id, -1);
            String sub = e.steps.length == 1 ? "Objetivo: " + Notes.full(tonic() + e.steps[0]) : e.steps.length + " notas";
            sub += best < 0 ? "  ·  sin jugar" : "  ·  récord " + best + " pts";
            c.addView(Ui.card(this, "🎯", e.title, sub, nav(new Runnable() {
                @Override
                public void run() {
                    showLive(e);
                }
            })), Ui.matchWrap(10));
        }
    }

    private void showLive(final Exercise e) {
        LinearLayout c = page(e.title, false, true);
        final LiveView lv = new LiveView(this);
        lv.setExercise(e, tonic());
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, 0, 1f);
        lp.topMargin = Ui.dp(10);
        c.addView(lv, lp);
        final TextView guide = Ui.text(this, "", 14, Ui.SUB, false);
        guide.setGravity(Gravity.CENTER);
        guide.setPadding(0, Ui.dp(8), 0, Ui.dp(4));
        guide.setText((guideOn() ? "☑" : "☐") + " Piano guía mientras cantas (usa auriculares)");
        guide.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                prefs.edit().putBoolean("guide", !guideOn()).apply();
                guide.setText((guideOn() ? "☑" : "☐") + " Piano guía mientras cantas (usa auriculares)");
            }
        });
        c.addView(guide, Ui.matchWrap(2));
        final TextView start = Ui.button(this, "🎤  Empezar", Ui.ACCENT, null);
        start.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                withMic(new Runnable() {
                    @Override
                    public void run() {
                        startLive(e, lv, start);
                    }
                });
            }
        });
        c.addView(start, Ui.matchWrap(6));
    }

    /** Cuenta atrás con clics y nota de referencia; con guía activada suena también la melodía. */
    private short[] countInAudio(Exercise e, int tonic, double countIn) {
        ArrayList<Synth.Event> evs = new ArrayList<Synth.Event>();
        evs.add(new Synth.Event(tonic + e.steps[0], 0, Math.min(countIn - 0.15, 1.6), 0.55f));
        for (int i = 0; i < 4; i++) {
            evs.add(new Synth.Event(i == 0 ? Synth.CLICK_ACCENT : Synth.CLICK, i * countIn / 4, 0.05, 0.5f));
        }
        if (guideOn()) {
            for (int i = 0; i < e.steps.length; i++) {
                evs.add(new Synth.Event(tonic + e.steps[i], countIn + e.startOf(i), e.durOf(i), 0.45f));
            }
        }
        return Synth.render(evs, countIn + (guideOn() ? e.totalSeconds() : 0));
    }

    private void startLive(final Exercise e, final LiveView lv, final TextView start) {
        handler.removeCallbacksAndMessages(null);
        stopListening();
        final int tonic = tonic();
        lv.setExercise(e, tonic);
        final double countIn = Math.min(4.0, 4 * e.secPerBeat);
        synth.play(countInAudio(e, tonic, countIn));
        lv.start(countIn);
        start.setText("↺  Reiniciar");
        listen(new PitchListener(this) {
            @Override
            public void onPitch(float hz, float level) {
                lv.onPitch(hz, level);
            }
        });
        handler.postDelayed(new Runnable() {
            @Override
            public void run() {
                stopListening();
                synth.stop();
                LiveView.Result r = lv.finish();
                int best = prefs.getInt("live_" + e.id, -1);
                if (r.points > best) {
                    prefs.edit().putInt("live_" + e.id, r.points).apply();
                    if (best >= 0) {
                        Toast.makeText(MainActivity.this, "¡Nuevo récord! " + r.points + " puntos", Toast.LENGTH_SHORT).show();
                    }
                }
                markPractice();
                start.setText("↺  Otra vez");
            }
        }, (long) ((countIn + e.totalSeconds()) * 1000) + 300);
    }

    // ---------------------------------------------------------------- armonizador

    static final String[] HARMONY_NAMES = {"3ª arriba", "5ª arriba", "3ª abajo", "6ª abajo", "Acorde (3ª + 5ª)",
        "Coro (3ª abajo y arriba)", "Octava abajo"};
    static final int[][] HARMONY_STEPS = {{2}, {4}, {-2}, {-5}, {2, 4}, {-2, 2}, {-7}};

    private int lastDegree = Integer.MIN_VALUE;
    private long lastVoicedMs;
    private boolean harmonyOn;

    private void showHarmonizer() {
        LinearLayout c = page("Armonizador", true, true);
        c.addView(Ui.text(this, "Canta una melodía y la app añade una segunda voz afinada en la tonalidad elegida. "
                + "Usa auriculares: si la armonía sale por el altavoz, el micrófono la confunde con tu voz.", 14, Ui.SUB, false), Ui.matchWrap(6));

        LinearLayout box = new LinearLayout(this);
        box.setOrientation(LinearLayout.VERTICAL);
        box.setGravity(Gravity.CENTER_HORIZONTAL);
        box.setPadding(Ui.dp(16), Ui.dp(20), Ui.dp(16), Ui.dp(20));
        box.setBackground(Ui.round(Ui.CARD, 18));
        box.addView(Ui.text(this, "TÚ", 13, Ui.SUB, true));
        final TextView you = Ui.text(this, "—", 40, Ui.TEXT, true);
        box.addView(you);
        box.addView(Ui.text(this, "ARMONÍA", 13, Ui.SUB, true), Ui.matchWrap(14));
        final TextView harm = Ui.text(this, "—", 34, Ui.GREEN, true);
        harm.setGravity(Gravity.CENTER);
        box.addView(harm);
        you.setGravity(Gravity.CENTER);
        c.addView(box, Ui.matchWrap(14));

        final TextView keyBtn = Ui.button(this, "", Ui.CARD2, null);
        final TextView modeBtn = Ui.button(this, "", Ui.CARD2, null);
        final Runnable refresh = new Runnable() {
            @Override
            public void run() {
                keyBtn.setText("Tonalidad: " + Notes.SOLFEO[prefs.getInt("hkey", Notes.pitchClass(tonic()))] + " mayor  ▸");
                modeBtn.setText("Armonía: " + HARMONY_NAMES[prefs.getInt("hmode", 0)] + "  ▸");
            }
        };
        refresh.run();
        keyBtn.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                prefs.edit().putInt("hkey", (prefs.getInt("hkey", Notes.pitchClass(tonic())) + 1) % 12).apply();
                lastDegree = Integer.MIN_VALUE;
                refresh.run();
            }
        });
        modeBtn.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                prefs.edit().putInt("hmode", (prefs.getInt("hmode", 0) + 1) % HARMONY_NAMES.length).apply();
                lastDegree = Integer.MIN_VALUE;
                refresh.run();
            }
        });
        c.addView(keyBtn, Ui.matchWrap(12));
        c.addView(modeBtn, Ui.matchWrap(8));

        final TextView toggle = Ui.button(this, "▶  Empezar", Ui.ACCENT, null);
        toggle.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                if (harmonyOn) {
                    harmonyOn = false;
                    stopListening();
                    harmony.stop();
                    toggle.setText("▶  Empezar");
                    you.setText("—");
                    harm.setText("—");
                    return;
                }
                withMic(new Runnable() {
                    @Override
                    public void run() {
                        harmonyOn = true;
                        lastDegree = Integer.MIN_VALUE;
                        harmony.start();
                        toggle.setText("■  Parar");
                        listen(new PitchListener(MainActivity.this) {
                            @Override
                            public void onPitch(float hz, float level) {
                                onHarmonyPitch(hz, you, harm);
                            }
                        });
                    }
                });
            }
        });
        c.addView(toggle, Ui.matchWrap(16));
        harmonyOn = false;

        TextView tips = Ui.text(this, "Cómo practicar:\n"
                + "• Empieza con «3ª arriba» cantando la escala Do-Re-Mi-Fa-Sol despacio.\n"
                + "• Luego cambia los papeles: pon «Coro» y escucha cómo encaja tu voz en el acorde.\n"
                + "• Cuando te sientas seguro, canta tú la armonía en el Reto en vivo mientras escuchas la melodía con la guía.",
                14, Ui.SUB, false);
        tips.setPadding(Ui.dp(16), Ui.dp(16), Ui.dp(16), Ui.dp(16));
        tips.setBackground(Ui.round(Ui.CARD, 18));
        c.addView(tips, Ui.matchWrap(16));
    }

    private void onHarmonyPitch(float hz, TextView you, TextView harm) {
        long now = SystemClock.uptimeMillis();
        int key = prefs.getInt("hkey", Notes.pitchClass(tonic()));
        int[] steps = HARMONY_STEPS[prefs.getInt("hmode", 0)];
        if (hz > 0) {
            lastVoicedMs = now;
            float m = (float) Notes.freqToMidi(hz);
            if (lastDegree == Integer.MIN_VALUE || Math.abs(m - HarmonyEngine.degreeToMidi(lastDegree, key)) > 0.7f) {
                lastDegree = HarmonyEngine.snapDegree(m, key);
            }
            float[] f = new float[steps.length];
            StringBuilder names = new StringBuilder();
            for (int i = 0; i < steps.length; i++) {
                int hm = HarmonyEngine.degreeToMidi(lastDegree + steps[i], key);
                f[i] = (float) Notes.midiToFreq(hm);
                if (i > 0) {
                    names.append(" + ");
                }
                names.append(Notes.name(hm));
            }
            harmony.set(f, f.length, true);
            you.setText(Notes.name(Math.round(m)));
            harm.setText(names.toString());
        } else if (now - lastVoicedMs > 150) {
            harmony.set(new float[0], 0, false);
            you.setText("—");
        }
    }

    // ---------------------------------------------------------------- perfil vocal

    private void showProfile() {
        LinearLayout c = page("Perfil vocal", true, true);
        int tl = prefs.getInt("tessLow", -1);
        int th = prefs.getInt("tessHigh", -1);
        int rl = prefs.getInt("rangeLow", -1);
        int rh = prefs.getInt("rangeHigh", -1);
        int stab = prefs.getInt("stability", -1);
        boolean measured = tl > 0;
        if (!measured) {
            tl = tonic();
            th = tonic() + 15;
        }

        LinearLayout me = new LinearLayout(this);
        me.setOrientation(LinearLayout.VERTICAL);
        me.setPadding(Ui.dp(18), Ui.dp(18), Ui.dp(18), Ui.dp(18));
        me.setBackground(Ui.round(Ui.CARD, 18));
        me.addView(Ui.text(this, "TU VOZ", 13, Ui.ACCENT2, true));
        me.addView(Ui.text(this, VOICE_NAMES[voice()] + (measured ? " (aprox.)" : ""), 26, Ui.TEXT, true));
        me.addView(Ui.text(this, "Tesitura: " + Notes.full(tl) + " – " + Notes.full(th), 15, Ui.GREEN, true), Ui.matchWrap(8));
        if (rl > 0) {
            me.addView(Ui.text(this, "Rango: " + Notes.name(rl) + " – " + Notes.name(rh) + "  (" + (rh - rl) + " semitonos)", 14.5f, Ui.TEXT, false), Ui.matchWrap(4));
        }
        if (stab >= 0) {
            me.addView(Ui.text(this, "Estabilidad: " + stab + "%", 14.5f, Ui.TEXT, false), Ui.matchWrap(4));
        }
        if (!measured) {
            me.addView(Ui.text(this, "Estimado según el tipo de voz elegido. Haz el Detector de rango para un perfil real.", 13.5f, Ui.ORANGE, false), Ui.matchWrap(8));
        }
        me.addView(Ui.text(this, "Ojo: el rango por sí solo no determina tu clasificación vocal. También importa dónde cantas "
                + "cómodamente (tu tesitura), el color de tu voz y cómo produces las notas. Tómalo como una orientación.",
                13, Ui.SUB, false), Ui.matchWrap(10));
        c.addView(me, Ui.matchWrap(8));
        c.addView(Ui.button(this, "✏️  Cambiar mi rango o tipo de voz", Ui.CARD2, nav(new Runnable() {
            @Override
            public void run() {
                showVoicePicker();
            }
        })), Ui.matchWrap(10));

        c.addView(section("Cantantes con una tesitura parecida"), Ui.matchWrap(20));
        final int ftl = tl;
        final int fth = th;
        Singers.Singer[] list = Singers.ALL.clone();
        java.util.Arrays.sort(list, new java.util.Comparator<Singers.Singer>() {
            @Override
            public int compare(Singers.Singer a, Singers.Singer b) {
                return Float.compare(Singers.match(b, ftl, fth)[0], Singers.match(a, ftl, fth)[0]);
            }
        });
        for (Singers.Singer s : list) {
            c.addView(singerCard(s, Singers.match(s, tl, th)), Ui.matchWrap(10));
        }
        TextView note = Ui.text(this, "Clasificaciones y tesituras aproximadas, basadas en descripciones habituales de su repertorio; "
                + "no son mediciones oficiales. Canta siempre en tu tono: si una canción te queda alta o baja, cámbiale la tonalidad.",
                12.5f, Ui.SUB, false);
        c.addView(note, Ui.matchWrap(16));
    }

    private View singerCard(Singers.Singer s, float[] m) {
        LinearLayout box = new LinearLayout(this);
        box.setOrientation(LinearLayout.VERTICAL);
        box.setPadding(Ui.dp(16), Ui.dp(14), Ui.dp(16), Ui.dp(14));
        box.setBackground(Ui.round(Ui.CARD, 18));
        LinearLayout row = new LinearLayout(this);
        row.setGravity(Gravity.CENTER_VERTICAL);
        LinearLayout col = new LinearLayout(this);
        col.setOrientation(LinearLayout.VERTICAL);
        col.addView(Ui.text(this, s.name, 18, Ui.TEXT, true));
        col.addView(Ui.text(this, s.voice + " · zona cómoda aprox. " + Notes.name(s.tessLow) + " – " + Notes.name(s.tessHigh), 13, Ui.SUB, false));
        row.addView(col, new LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f));
        int pct = Math.round(m[0] * 100);
        row.addView(Ui.text(this, pct + "%", 22, pct >= 70 ? Ui.GREEN : pct >= 40 ? Ui.ORANGE : Ui.SUB, true));
        box.addView(row);
        if (m[1] != 0) {
            box.addView(Ui.text(this, m[1] < 0 ? "↓ Te queda mejor una octava más abajo" : "↑ Te queda mejor una octava más arriba",
                    13, Ui.ACCENT2, false), Ui.matchWrap(6));
        }
        box.addView(Ui.text(this, "Rango citado: " + s.range, 13, Ui.SUB, false), Ui.matchWrap(6));
        box.addView(Ui.text(this, "Técnicas características: " + s.techniques, 14, Ui.TEXT, false), Ui.matchWrap(8));
        box.addView(Ui.text(this, "Para practicar: " + s.songs, 14, Ui.SUB, false), Ui.matchWrap(6));
        return box;
    }

    // ---------------------------------------------------------------- canciones (MIDI / KAR)

    private static final int REQ_IMPORT = 11;

    /** Canción importada; las notas se leen del archivo MIDI guardado en la app. */
    private static final class SongInfo {
        String id;
        String name;
        String artist;
        int track = -1;
        int ch = -1;
        int transpose;
        boolean guide = true;
        boolean backing = true;
    }

    private MediaPlayer player;

    private ArrayList<SongInfo> loadSongs() {
        ArrayList<SongInfo> list = new ArrayList<SongInfo>();
        try {
            JSONArray a = new JSONArray(prefs.getString("songs", "[]"));
            for (int i = 0; i < a.length(); i++) {
                JSONObject o = a.getJSONObject(i);
                SongInfo s = new SongInfo();
                s.id = o.getString("id");
                s.name = o.optString("name", "Canción");
                s.artist = o.optString("artist", "");
                s.track = o.optInt("track", -1);
                s.ch = o.optInt("ch", -1);
                s.transpose = o.optInt("transpose", 0);
                s.guide = o.optBoolean("guide", true);
                s.backing = o.optBoolean("backing", true);
                list.add(s);
            }
        } catch (JSONException ignored) {
            // lista vacía
        }
        return list;
    }

    private void saveSong(SongInfo song, boolean delete) {
        ArrayList<SongInfo> list = loadSongs();
        JSONArray a = new JSONArray();
        boolean found = false;
        try {
            for (SongInfo s : list) {
                if (s.id.equals(song.id)) {
                    found = true;
                    if (delete) {
                        continue;
                    }
                    s = song;
                }
                a.put(songJson(s));
            }
            if (!found && !delete) {
                a.put(songJson(song));
            }
        } catch (JSONException ignored) {
            return;
        }
        prefs.edit().putString("songs", a.toString()).apply();
    }

    private static JSONObject songJson(SongInfo s) throws JSONException {
        JSONObject o = new JSONObject();
        o.put("id", s.id);
        o.put("name", s.name);
        o.put("artist", s.artist);
        o.put("track", s.track);
        o.put("ch", s.ch);
        o.put("transpose", s.transpose);
        o.put("guide", s.guide);
        o.put("backing", s.backing);
        return o;
    }

    private File songFile(SongInfo s) {
        File dir = new File(getFilesDir(), "songs");
        dir.mkdirs();
        return new File(dir, s.id + ".mid");
    }

    private static byte[] readAll(InputStream in, int max) throws IOException {
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        byte[] buf = new byte[8192];
        int n;
        while ((n = in.read(buf)) > 0) {
            out.write(buf, 0, n);
            if (out.size() > max) {
                throw new IOException("Archivo demasiado grande");
            }
        }
        return out.toByteArray();
    }

    private MidiFile loadMidi(SongInfo s) {
        try {
            FileInputStream in = new FileInputStream(songFile(s));
            try {
                return MidiFile.parse(readAll(in, 4 << 20));
            } finally {
                in.close();
            }
        } catch (IOException e) {
            return null;
        }
    }

    private static MidiFile.Part findPart(List<MidiFile.Part> parts, SongInfo s) {
        for (MidiFile.Part p : parts) {
            if (p.track == s.track && p.ch == s.ch) {
                return p;
            }
        }
        return parts.isEmpty() ? null : parts.get(0);
    }

    private void showSongs() {
        LinearLayout c = page("Canciones", true, true);
        c.addView(Ui.text(this, "Importa canciones en formato MIDI o karaoke (.kar). La app encuentra la pista de la voz, "
                + "muestra la letra y te pone a cantar estilo Guitar Hero con el acompañamiento.", 14, Ui.SUB, false), Ui.matchWrap(6));
        c.addView(Ui.button(this, "＋  Importar canción (MIDI / KAR)", Ui.ACCENT, new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                Intent i = new Intent(Intent.ACTION_OPEN_DOCUMENT);
                i.addCategory(Intent.CATEGORY_OPENABLE);
                i.setType("*/*");
                try {
                    startActivityForResult(i, REQ_IMPORT);
                } catch (Exception e) {
                    Toast.makeText(MainActivity.this, "No encontré un selector de archivos.", Toast.LENGTH_LONG).show();
                }
            }
        }), Ui.matchWrap(14));

        ArrayList<SongInfo> songs = loadSongs();
        if (!songs.isEmpty()) {
            c.addView(section("Tus canciones"), Ui.matchWrap(20));
        }
        for (final SongInfo s : songs) {
            int best = prefs.getInt("live_song_" + s.id, -1);
            String sub = (s.artist.length() > 0 ? s.artist + "  ·  " : "") + (best < 0 ? "sin jugar" : "récord " + best + " pts");
            c.addView(Ui.card(this, "🎤", s.name, sub, nav(new Runnable() {
                @Override
                public void run() {
                    showSong(s.id);
                }
            })), Ui.matchWrap(10));
        }

        c.addView(section("¿De dónde saco las canciones?"), Ui.matchWrap(22));
        TextView how = Ui.text(this, "Busca el archivo de karaoke de la canción («nombre de la canción + artista + kar» o «+ midi»), "
                + "o usa los que tengas de un programa o tienda de karaoke. Los .kar son los mejores porque traen la letra. "
                + "Descárgalo al teléfono y pulsa «Importar». Solo se guarda dentro de la app.", 14, Ui.TEXT, false);
        how.setPadding(Ui.dp(16), Ui.dp(14), Ui.dp(16), Ui.dp(14));
        how.setBackground(Ui.round(Ui.CARD, 18));
        c.addView(how, Ui.matchWrap(10));

        c.addView(section("Ideas de tus artistas"), Ui.matchWrap(22));
        String[] wanted = {"Luis Miguel", "Michael Jackson", "Justin Bieber", "Reik (Jesús Navarro)", "George Michael", "Janet Jackson"};
        for (String w : wanted) {
            for (Singers.Singer sg : Singers.ALL) {
                if (sg.name.equals(w)) {
                    TextView t = Ui.text(this, sg.name + "\n" + sg.songs, 14, Ui.SUB, false);
                    t.setPadding(Ui.dp(16), Ui.dp(12), Ui.dp(16), Ui.dp(12));
                    t.setBackground(Ui.round(Ui.CARD, 16));
                    c.addView(t, Ui.matchWrap(8));
                }
            }
        }
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode, resultCode, data);
        if (requestCode != REQ_IMPORT || resultCode != RESULT_OK || data == null || data.getData() == null) {
            return;
        }
        Uri uri = data.getData();
        try {
            InputStream in = getContentResolver().openInputStream(uri);
            if (in == null) {
                throw new IOException("No se pudo abrir");
            }
            byte[] bytes;
            try {
                bytes = readAll(in, 4 << 20);
            } finally {
                in.close();
            }
            MidiFile m = MidiFile.parse(bytes);
            List<MidiFile.Part> parts = m.parts();
            if (parts.isEmpty()) {
                throw new IOException("El archivo no tiene notas");
            }
            SongInfo s = new SongInfo();
            s.id = Long.toString(System.currentTimeMillis(), 36);
            String display = displayName(uri);
            s.name = m.title != null && m.title.length() > 0 ? m.title : display;
            s.artist = m.artist != null ? m.artist : "";
            s.track = parts.get(0).track;
            s.ch = parts.get(0).ch;
            FileOutputStream out = new FileOutputStream(songFile(s));
            try {
                out.write(bytes);
            } finally {
                out.close();
            }
            MidiFile.Melody mel = m.melody(parts.get(0));
            s.transpose = suggestTranspose(mel)[0];
            saveSong(s, false);
            final String id = s.id;
            go(new Runnable() {
                @Override
                public void run() {
                    showSong(id);
                }
            });
        } catch (IOException e) {
            Toast.makeText(this, "No pude leer la canción: " + e.getMessage()
                    + ". Debe ser un archivo MIDI (.mid) o karaoke (.kar).", Toast.LENGTH_LONG).show();
        }
    }

    private String displayName(Uri uri) {
        String name = "Canción";
        Cursor cur = null;
        try {
            cur = getContentResolver().query(uri, new String[]{OpenableColumns.DISPLAY_NAME}, null, null, null);
            if (cur != null && cur.moveToFirst()) {
                name = cur.getString(0);
            }
        } catch (Exception ignored) {
            // nombre por defecto
        } finally {
            if (cur != null) {
                cur.close();
            }
        }
        int dot = name.lastIndexOf('.');
        return dot > 0 ? name.substring(0, dot) : name;
    }

    private int[] userTessitura() {
        int tl = prefs.getInt("tessLow", -1);
        int th = prefs.getInt("tessHigh", -1);
        if (tl < 0 || th <= tl) {
            tl = tonic();
            th = tonic() + 15;
        }
        return new int[]{tl, th};
    }

    /**
     * Tono sugerido: {semitonos (-6..6), octava (-12, 0, 12), % de notas dentro de tu tesitura}.
     * La octava solo cambia dónde se dibuja; la puntuación acepta cualquier octava.
     */
    private int[] suggestTranspose(MidiFile.Melody mel) {
        int[] t = userTessitura();
        int[] best = {0, 0, -1};
        float bestScore = -1;
        for (int semi = -6; semi <= 6; semi++) {
            for (int oct = -12; oct <= 12; oct += 12) {
                int in = 0;
                for (int k : mel.keys) {
                    int m = k + semi + oct;
                    if (m >= t[0] && m <= t[1]) {
                        in++;
                    }
                }
                float frac = mel.keys.length == 0 ? 0 : in / (float) mel.keys.length;
                float score = frac - Math.abs(semi) * 0.012f - (oct != 0 ? 0.005f : 0);
                if (score > bestScore) {
                    bestScore = score;
                    best = new int[]{semi, oct, Math.round(frac * 100)};
                }
            }
        }
        return best;
    }

    private static int[] minMax(int[] keys) {
        int lo = 127, hi = 0;
        for (int k : keys) {
            lo = Math.min(lo, k);
            hi = Math.max(hi, k);
        }
        return new int[]{lo, hi};
    }

    private SongInfo findSong(String id) {
        for (SongInfo s : loadSongs()) {
            if (s.id.equals(id)) {
                return s;
            }
        }
        return null;
    }

    private void showSong(final String id) {
        final SongInfo s = findSong(id);
        if (s == null) {
            back();
            return;
        }
        final MidiFile m = loadMidi(s);
        LinearLayout c = page(s.name, true, true);
        if (m == null) {
            c.addView(Ui.text(this, "No pude abrir el archivo de esta canción.", 15, Ui.RED, false), Ui.matchWrap(10));
            return;
        }
        final List<MidiFile.Part> parts = m.parts();
        MidiFile.Part part = findPart(parts, s);
        if (part == null) {
            c.addView(Ui.text(this, "Esta canción no tiene notas que cantar.", 15, Ui.RED, false), Ui.matchWrap(10));
            return;
        }
        MidiFile.Melody mel = m.melody(part);
        int[] mm = minMax(mel.keys);
        int[] tess = userTessitura();
        int[] sug = suggestTranspose(mel);
        int inRange = 0;
        int oct = suggestOctave(mel, s.transpose);
        for (int k : mel.keys) {
            int x = k + s.transpose + oct;
            if (x >= tess[0] && x <= tess[1]) {
                inRange++;
            }
        }
        int pct = mel.keys.length == 0 ? 0 : Math.round(100f * inRange / mel.keys.length);

        LinearLayout info = new LinearLayout(this);
        info.setOrientation(LinearLayout.VERTICAL);
        info.setPadding(Ui.dp(16), Ui.dp(16), Ui.dp(16), Ui.dp(16));
        info.setBackground(Ui.round(Ui.CARD, 18));
        if (s.artist.length() > 0) {
            info.addView(Ui.text(this, s.artist, 15, Ui.ACCENT2, true));
        }
        info.addView(Ui.text(this, "Melodía original: " + Notes.full(mm[0]) + " – " + Notes.full(mm[1])
                + "  ·  " + mel.keys.length + " notas" + (m.lyrics.isEmpty() ? "" : "  ·  con letra"), 14, Ui.TEXT, false), Ui.matchWrap(6));
        info.addView(Ui.text(this, "Tu tesitura: " + Notes.name(tess[0]) + " – " + Notes.name(tess[1]), 14, Ui.TEXT, false), Ui.matchWrap(4));
        info.addView(Ui.text(this, "Con el tono actual, " + pct + "% de las notas caen en tu zona cómoda"
                + (oct < 0 ? " (cantándola una octava abajo)" : oct > 0 ? " (cantándola una octava arriba)" : "") + ".",
                14, pct >= 80 ? Ui.GREEN : pct >= 55 ? Ui.ORANGE : Ui.RED, true), Ui.matchWrap(6));
        info.addView(Ui.text(this, "Tono sugerido para ti: " + (sug[0] > 0 ? "+" : "") + sug[0] + " semitonos (" + sug[2] + "% en tu zona).",
                13.5f, Ui.SUB, false), Ui.matchWrap(4));
        c.addView(info, Ui.matchWrap(10));

        final int idx = parts.indexOf(part);
        c.addView(Ui.button(this, "Pista de voz: " + part.name + " (" + part.notes.size() + " notas)  ▸", Ui.CARD2, new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                MidiFile.Part next = parts.get((idx + 1) % parts.size());
                s.track = next.track;
                s.ch = next.ch;
                saveSong(s, false);
                refreshSong(id);
            }
        }), Ui.matchWrap(12));

        LinearLayout row = new LinearLayout(this);
        row.addView(Ui.button(this, "♭ −1", Ui.CARD2, new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                s.transpose = Math.max(-12, s.transpose - 1);
                saveSong(s, false);
                refreshSong(id);
            }
        }), Ui.weight(1, 4));
        TextView tone = Ui.text(this, "Tono " + (s.transpose > 0 ? "+" : "") + s.transpose, 17, Ui.TEXT, true);
        tone.setGravity(Gravity.CENTER);
        row.addView(tone, Ui.weight(1.2f, 4));
        row.addView(Ui.button(this, "♯ +1", Ui.CARD2, new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                s.transpose = Math.min(12, s.transpose + 1);
                saveSong(s, false);
                refreshSong(id);
            }
        }), Ui.weight(1, 4));
        row.setGravity(Gravity.CENTER_VERTICAL);
        LinearLayout.LayoutParams rp = Ui.matchWrap(8);
        rp.leftMargin = -Ui.dp(4);
        rp.rightMargin = -Ui.dp(4);
        c.addView(row, rp);
        final int sugSemi = sug[0];
        c.addView(Ui.button(this, "Usar tono sugerido (" + (sugSemi > 0 ? "+" : "") + sugSemi + ")", Ui.CARD2, new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                s.transpose = sugSemi;
                saveSong(s, false);
                refreshSong(id);
            }
        }), Ui.matchWrap(8));

        c.addView(toggleRow("Acompañamiento (música del MIDI)", s.backing, new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                s.backing = !s.backing;
                saveSong(s, false);
                refreshSong(id);
            }
        }), Ui.matchWrap(12));
        c.addView(toggleRow("Melodía guía dentro del acompañamiento", s.guide, new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                s.guide = !s.guide;
                saveSong(s, false);
                refreshSong(id);
            }
        }), Ui.matchWrap(4));

        c.addView(Ui.button(this, "🎮  Jugar", Ui.ACCENT, nav(new Runnable() {
            @Override
            public void run() {
                showSongPlay(id);
            }
        })), Ui.matchWrap(16));
        c.addView(Ui.button(this, "🗑  Borrar canción", 0xFF3A2030, new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                saveSong(s, true);
                songFile(s).delete();
                back();
            }
        }), Ui.matchWrap(24));
    }

    /** Octava (-12, 0, +12) en la que conviene dibujar la melodía para tu voz. */
    private int suggestOctave(MidiFile.Melody mel, int transpose) {
        int[] t = userTessitura();
        int bestOct = 0;
        int bestIn = -1;
        for (int oct = -12; oct <= 12; oct += 12) {
            int in = 0;
            for (int k : mel.keys) {
                int x = k + transpose + oct;
                if (x >= t[0] && x <= t[1]) {
                    in++;
                }
            }
            if (in > bestIn || (in == bestIn && oct == 0)) {
                bestIn = in;
                bestOct = oct;
            }
        }
        return bestOct;
    }

    private void refreshSong(final String id) {
        cleanup();
        stack.get(stack.size() - 1).run();
    }

    private TextView toggleRow(String label, boolean on, View.OnClickListener l) {
        TextView t = Ui.text(this, (on ? "☑  " : "☐  ") + label, 15, on ? Ui.TEXT : Ui.SUB, false);
        t.setPadding(Ui.dp(14), Ui.dp(12), Ui.dp(14), Ui.dp(12));
        t.setBackground(Ui.pressable(Ui.CARD, 14));
        t.setOnClickListener(l);
        return t;
    }

    private void releasePlayer() {
        if (player != null) {
            try {
                player.stop();
            } catch (Exception ignored) {
                // no estaba sonando
            }
            player.release();
            player = null;
        }
    }

    private void showSongPlay(final String id) {
        final SongInfo s = findSong(id);
        final MidiFile m = s == null ? null : loadMidi(s);
        if (m == null) {
            back();
            return;
        }
        final MidiFile.Part part = findPart(m.parts(), s);
        if (part == null) {
            back();
            return;
        }
        MidiFile.Melody mel = m.melody(part);
        int oct = suggestOctave(mel, s.transpose);
        int[] keys = new int[mel.keys.length];
        for (int i = 0; i < keys.length; i++) {
            keys[i] = mel.keys[i] + s.transpose + oct;
        }
        final Exercise ex = new Exercise("song_" + s.id, s.name, keys, mel.starts, mel.durs,
                m.lyrics.isEmpty() ? null : mel.lyrics);

        LinearLayout c = page(s.name, false, true);
        final LiveView lv = new LiveView(this);
        lv.setExercise(ex, 0);
        c.addView(lv, new LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, 0, 1f));
        final TextView btn = Ui.button(this, "🎤  Empezar", Ui.ACCENT, null);
        btn.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                if (lv.isRunning()) {
                    finishSong(lv, ex, btn);
                    return;
                }
                withMic(new Runnable() {
                    @Override
                    public void run() {
                        startSong(s, m, part, ex, lv, btn);
                    }
                });
            }
        });
        c.addView(btn, Ui.matchWrap(10));
    }

    private void startSong(SongInfo s, MidiFile m, MidiFile.Part part, final Exercise ex, final LiveView lv, final TextView btn) {
        handler.removeCallbacksAndMessages(null);
        stopListening();
        releasePlayer();
        if (s.backing) {
            try {
                File f = new File(getCacheDir(), "play.mid");
                FileOutputStream out = new FileOutputStream(f);
                try {
                    out.write(m.write(s.guide ? null : part, s.transpose));
                } finally {
                    out.close();
                }
                player = new MediaPlayer();
                player.setAudioStreamType(AudioManager.STREAM_MUSIC);
                player.setDataSource(f.getAbsolutePath());
                player.prepare();
            } catch (Exception e) {
                releasePlayer();
                Toast.makeText(this, "Este teléfono no pudo reproducir el MIDI; juegas sin acompañamiento.", Toast.LENGTH_LONG).show();
            }
        }
        final double countIn = 3.0;
        final long startAt = SystemClock.uptimeMillis() + (long) (countIn * 1000);
        final boolean[] started = {false};
        ArrayList<Synth.Event> evs = new ArrayList<Synth.Event>();
        if (ex.steps.length > 0) {
            evs.add(new Synth.Event(ex.steps[0], 0, 1.2, 0.5f));
        }
        for (int i = 0; i < 3; i++) {
            evs.add(new Synth.Event(i == 0 ? Synth.CLICK_ACCENT : Synth.CLICK, i, 0.05, 0.5f));
        }
        synth.play(Synth.render(evs, countIn));
        lv.setClock(new LiveView.Clock() {
            @Override
            public double seconds() {
                if (started[0] && player != null) {
                    try {
                        return player.getCurrentPosition() / 1000.0;
                    } catch (Exception e) {
                        return (SystemClock.uptimeMillis() - startAt) / 1000.0;
                    }
                }
                return (SystemClock.uptimeMillis() - startAt) / 1000.0;
            }
        });
        lv.start(countIn);
        btn.setText("■  Terminar");
        listen(new PitchListener(this) {
            @Override
            public void onPitch(float hz, float level) {
                lv.onPitch(hz, level);
            }
        });
        handler.postDelayed(new Runnable() {
            @Override
            public void run() {
                synth.stop();
                if (player != null) {
                    try {
                        player.start();
                        started[0] = true;
                    } catch (Exception e) {
                        releasePlayer();
                    }
                }
                pollSongEnd(lv, ex, btn);
            }
        }, (long) (countIn * 1000));
    }

    private void pollSongEnd(final LiveView lv, final Exercise ex, final TextView btn) {
        handler.postDelayed(new Runnable() {
            @Override
            public void run() {
                if (!lv.isRunning()) {
                    return;
                }
                boolean playerDone = player != null && !player.isPlaying() && lv.now() > 1;
                if (lv.now() > ex.totalSeconds() + 1.5 || playerDone) {
                    finishSong(lv, ex, btn);
                } else {
                    pollSongEnd(lv, ex, btn);
                }
            }
        }, 400);
    }

    private void finishSong(LiveView lv, Exercise ex, TextView btn) {
        handler.removeCallbacksAndMessages(null);
        stopListening();
        synth.stop();
        releasePlayer();
        LiveView.Result r = lv.finish();
        String key = "live_" + ex.id;
        int best = prefs.getInt(key, -1);
        if (r.points > best) {
            prefs.edit().putInt(key, r.points).apply();
            if (best >= 0) {
                Toast.makeText(this, "¡Nuevo récord! " + r.points + " puntos", Toast.LENGTH_SHORT).show();
            }
        }
        markPractice();
        btn.setText("↺  Otra vez");
    }

    // ---------------------------------------------------------------- rango manual

    private void showRangeEditor() {
        LinearLayout c = page("Mi rango a mano", true, true);
        c.addView(Ui.text(this, "Si ya conoces tu rango (o el detector no te convence), ajústalo aquí. "
                + "Pulsa 🔊 para escuchar cada nota y comprobar que te sale cómoda.", 14, Ui.SUB, false), Ui.matchWrap(6));
        int[] t = userTessitura();
        final int[] vals = {
            prefs.getInt("rangeLow", t[0] - 4),
            t[0],
            t[1],
            prefs.getInt("rangeHigh", t[1] + 5),
        };
        String[] labels = {"Nota más grave que alcanzas", "Tesitura cómoda: desde", "Tesitura cómoda: hasta", "Nota más aguda que alcanzas"};
        for (int i = 0; i < 4; i++) {
            final int k = i;
            c.addView(Ui.text(this, labels[i], 14, Ui.ACCENT2, true), Ui.matchWrap(16));
            LinearLayout row = new LinearLayout(this);
            row.setGravity(Gravity.CENTER_VERTICAL);
            final TextView val = Ui.text(this, Notes.full(vals[k]), 20, Ui.TEXT, true);
            val.setGravity(Gravity.CENTER);
            row.addView(Ui.button(this, "−", Ui.CARD2, new View.OnClickListener() {
                @Override
                public void onClick(View v) {
                    vals[k] = Math.max(28, vals[k] - 1);
                    val.setText(Notes.full(vals[k]));
                }
            }), Ui.weight(0.8f, 3));
            row.addView(val, Ui.weight(2f, 3));
            row.addView(Ui.button(this, "+", Ui.CARD2, new View.OnClickListener() {
                @Override
                public void onClick(View v) {
                    vals[k] = Math.min(96, vals[k] + 1);
                    val.setText(Notes.full(vals[k]));
                }
            }), Ui.weight(0.8f, 3));
            row.addView(Ui.button(this, "🔊", Ui.CARD2, new View.OnClickListener() {
                @Override
                public void onClick(View v) {
                    synth.play(Synth.note(vals[k], 1.2));
                }
            }), Ui.weight(0.8f, 3));
            LinearLayout.LayoutParams rp = Ui.matchWrap(6);
            rp.leftMargin = -Ui.dp(3);
            rp.rightMargin = -Ui.dp(3);
            c.addView(row, rp);
        }
        c.addView(Ui.button(this, "✓  Guardar mi rango", Ui.ACCENT, new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                int[] s = vals.clone();
                java.util.Arrays.sort(s);
                if (s[2] - s[1] < 4) {
                    Toast.makeText(MainActivity.this, "La tesitura debe abarcar al menos 4 semitonos.", Toast.LENGTH_LONG).show();
                    return;
                }
                int mid = (s[1] + s[2]) / 2;
                int best = 0;
                for (int i = 1; i < VOICE_MID.length; i++) {
                    if (Math.abs(VOICE_MID[i] - mid) < Math.abs(VOICE_MID[best] - mid)) {
                        best = i;
                    }
                }
                prefs.edit().putInt("rangeLow", s[0]).putInt("tessLow", s[1]).putInt("tessHigh", s[2])
                        .putInt("rangeHigh", s[3]).putInt("voice", best)
                        .putInt("tonic", Math.max(40, Math.min(67, s[1] + 1))).apply();
                Toast.makeText(MainActivity.this, "Guardado. Tesitura " + Notes.name(s[1]) + " – " + Notes.name(s[2])
                        + " (≈ " + VOICE_NAMES[best] + ").", Toast.LENGTH_LONG).show();
                back();
            }
        }), Ui.matchWrap(24));
    }
}
