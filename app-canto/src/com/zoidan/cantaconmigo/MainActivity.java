package com.zoidan.cantaconmigo;

import android.Manifest;
import android.app.Activity;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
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

import java.util.ArrayList;
import java.util.Calendar;
import java.util.Random;

public class MainActivity extends Activity {
    private static final int REQ_MIC = 7;

    static final String[] VOICE_NAMES = {"Bajo", "Barítono", "Tenor", "Contralto", "Mezzosoprano", "Soprano"};
    static final int[] VOICE_TONIC = {45, 48, 52, 55, 57, 62};
    static final int[] VOICE_MID = {52, 57, 60, 63, 66, 69};
    static final String[] VOICE_RANGE = {"Mi2 – Mi4", "La2 – La4", "Do3 – Do5", "Fa3 – Fa5", "La3 – La5", "Do4 – Do6"};

    private final Handler handler = new Handler(Looper.getMainLooper());
    private final MicEngine mic = new MicEngine();
    private final Synth synth = new Synth();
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
        activeListener = null;
        handler.removeCallbacksAndMessages(null);
        root.removeAllViews();
    }

    @Override
    protected void onPause() {
        super.onPause();
        mic.stop();
        synth.stop();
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
        c.addView(Ui.card(this, "🎼", "Ejercicios de voz", "Escalas, arpegios y melodías con puntuación", nav(new Runnable() {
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

        c.addView(section("Conocer tu voz"), Ui.matchWrap(22));
        c.addView(Ui.card(this, "📏", "Prueba de rango vocal", "Descubre tu nota más grave y más aguda", nav(new Runnable() {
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
        LinearLayout c = page("Ejercicios de voz", true, true);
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

    // ---------------------------------------------------------------- rango vocal

    private int candNote;
    private long candSince;

    private void showRangeTest() {
        LinearLayout c = page("Prueba de rango", false, true);
        c.addView(Ui.text(this, "Desliza tu voz con «uuu» desde lo más grave hasta lo más agudo, como una sirena. "
                + "Mantén cada extremo un segundo. Sin forzar.", 14, Ui.SUB, false), Ui.matchWrap(6));
        final RangeView rv = new RangeView(this);
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, 0, 1f);
        lp.topMargin = Ui.dp(10);
        c.addView(rv, lp);
        LinearLayout buttons = new LinearLayout(this);
        buttons.addView(Ui.button(this, "↺  Reiniciar", Ui.CARD2, new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                rv.lowest = -1;
                rv.highest = -1;
                rv.invalidate();
            }
        }), Ui.weight(1, 4));
        buttons.addView(Ui.button(this, "✓  Guardar", Ui.ACCENT, new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                saveRange(rv);
            }
        }), Ui.weight(1, 4));
        LinearLayout.LayoutParams bp = Ui.matchWrap(10);
        bp.leftMargin = -Ui.dp(4);
        bp.rightMargin = -Ui.dp(4);
        c.addView(buttons, bp);

        candNote = -100;
        withMic(new Runnable() {
            @Override
            public void run() {
                listen(new PitchListener(MainActivity.this) {
                    @Override
                    public void onPitch(float hz, float level) {
                        long now = SystemClock.uptimeMillis();
                        if (hz <= 0) {
                            rv.current = Float.NaN;
                            candNote = -100;
                            rv.invalidate();
                            return;
                        }
                        float m = (float) Notes.freqToMidi(hz);
                        rv.current = m;
                        if (Math.abs(m - candNote) > 0.6f) {
                            candNote = Math.round(m);
                            candSince = now;
                        } else if (now - candSince > 500) {
                            if (rv.lowest < 0 || candNote < rv.lowest) {
                                rv.lowest = candNote;
                            }
                            if (rv.highest < 0 || candNote > rv.highest) {
                                rv.highest = candNote;
                            }
                        }
                        rv.invalidate();
                    }
                });
            }
        });
    }

    private void saveRange(RangeView rv) {
        if (rv.lowest < 0 || rv.highest - rv.lowest < 5) {
            Toast.makeText(this, "Aún no tengo suficiente rango. Desliza la voz de grave a agudo.", Toast.LENGTH_LONG).show();
            return;
        }
        int mid = (rv.lowest + rv.highest) / 2;
        int best = 0;
        for (int i = 1; i < VOICE_MID.length; i++) {
            if (Math.abs(VOICE_MID[i] - mid) < Math.abs(VOICE_MID[best] - mid)) {
                best = i;
            }
        }
        int tonic = Math.max(40, Math.min(67, rv.lowest + 4));
        prefs.edit().putInt("voice", best).putInt("tonic", tonic)
                .putInt("rangeLow", rv.lowest).putInt("rangeHigh", rv.highest).apply();
        markPractice();
        Toast.makeText(this, "Rango " + Notes.name(rv.lowest) + " – " + Notes.name(rv.highest)
                + ". Voz aproximada: " + VOICE_NAMES[best] + ". Ejercicios ajustados a " + Notes.name(tonic) + ".",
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
        for (int i = 0; i < VOICE_NAMES.length; i++) {
            final int idx = i;
            boolean sel = idx == voice();
            LinearLayout card = Ui.card(this, sel ? "✅" : "🎙️", VOICE_NAMES[i],
                    "Rango típico " + VOICE_RANGE[i] + " · tónica " + Notes.name(VOICE_TONIC[i]),
                    new View.OnClickListener() {
                        @Override
                        public void onClick(View v) {
                            prefs.edit().putInt("voice", idx).putInt("tonic", VOICE_TONIC[idx]).apply();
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
}
