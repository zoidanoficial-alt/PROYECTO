package com.zoidan.cantaconmigo;

import android.media.AudioFormat;
import android.media.AudioManager;
import android.media.AudioTrack;

/** Sintetizador en tiempo real de hasta 3 voces que sigue las notas de armonía indicadas. */
final class HarmonyEngine {
    private static final int SR = 44100;
    private static final int BLOCK = 256;
    static final int MAX_VOICES = 3;

    private final float[] target = new float[MAX_VOICES];
    private volatile boolean running;
    private volatile boolean gate;
    private volatile int voices;
    private volatile float volume = 0.6f;
    private Thread thread;

    /** Fija las frecuencias de armonía; gate=false hace que el sonido se apague suavemente. */
    void set(float[] hz, int n, boolean on) {
        synchronized (target) {
            for (int i = 0; i < Math.min(n, MAX_VOICES); i++) {
                target[i] = hz[i];
            }
            voices = Math.min(n, MAX_VOICES);
        }
        gate = on;
    }

    void setVolume(float v) {
        volume = v;
    }

    void start() {
        if (running) {
            return;
        }
        running = true;
        thread = new Thread(new Runnable() {
            @Override
            public void run() {
                loop();
            }
        }, "armonia");
        thread.setPriority(Thread.MAX_PRIORITY);
        thread.start();
    }

    void stop() {
        running = false;
        Thread t = thread;
        thread = null;
        if (t != null) {
            try {
                t.join(500);
            } catch (InterruptedException e) {
                Thread.currentThread().interrupt();
            }
        }
    }

    @SuppressWarnings("deprecation")
    private void loop() {
        int min = AudioTrack.getMinBufferSize(SR, AudioFormat.CHANNEL_OUT_MONO, AudioFormat.ENCODING_PCM_16BIT);
        AudioTrack track;
        try {
            track = new AudioTrack(AudioManager.STREAM_MUSIC, SR, AudioFormat.CHANNEL_OUT_MONO,
                    AudioFormat.ENCODING_PCM_16BIT, Math.max(min, BLOCK * 4), AudioTrack.MODE_STREAM);
            track.play();
        } catch (Exception e) {
            running = false;
            return;
        }
        double[] phase = new double[MAX_VOICES];
        double[] freq = new double[MAX_VOICES];
        double[] amp = new double[MAX_VOICES];
        float[] tgt = new float[MAX_VOICES];
        short[] buf = new short[BLOCK];
        try {
            while (running) {
                int n;
                synchronized (target) {
                    n = voices;
                    System.arraycopy(target, 0, tgt, 0, MAX_VOICES);
                }
                boolean on = gate;
                float vol = volume;
                for (int i = 0; i < BLOCK; i++) {
                    double s = 0;
                    for (int v = 0; v < MAX_VOICES; v++) {
                        boolean active = on && v < n && tgt[v] > 0;
                        if (active) {
                            if (freq[v] <= 0 || Math.abs(freq[v] - tgt[v]) > tgt[v] * 0.3) {
                                freq[v] = tgt[v];
                            } else {
                                freq[v] += (tgt[v] - freq[v]) * 0.003;
                            }
                        }
                        double goal = active ? 1.0 : 0.0;
                        amp[v] += (goal - amp[v]) * (active ? 0.0015 : 0.0004);
                        if (amp[v] < 1e-4 && !active) {
                            continue;
                        }
                        phase[v] += 2 * Math.PI * freq[v] / SR;
                        if (phase[v] > 2 * Math.PI) {
                            phase[v] -= 2 * Math.PI;
                        }
                        double p = phase[v];
                        s += amp[v] * (Math.sin(p) + 0.35 * Math.sin(2 * p) + 0.12 * Math.sin(3 * p));
                    }
                    s = s * 0.28 * vol;
                    if (s > 1) {
                        s = 1;
                    } else if (s < -1) {
                        s = -1;
                    }
                    buf[i] = (short) (s * 32767);
                }
                track.write(buf, 0, BLOCK);
            }
        } finally {
            try {
                track.stop();
            } catch (Exception ignored) {
                // ya detenido
            }
            track.release();
        }
    }

    // ------------------------------------------------------------ teoría

    static final int[] MAJOR = {0, 2, 4, 5, 7, 9, 11};

    /** Grado de escala absoluto (octava*7 + grado) más cercano a la nota cantada en la tonalidad 'key' (0-11). */
    static int snapDegree(float midi, int key) {
        int best = 0;
        float bestDist = Float.MAX_VALUE;
        int base = (int) Math.floor((midi - key) / 12f);
        for (int o = base - 1; o <= base + 1; o++) {
            for (int d = 0; d < 7; d++) {
                float m = key + 12 * o + MAJOR[d];
                float dist = Math.abs(m - midi);
                if (dist < bestDist) {
                    bestDist = dist;
                    best = o * 7 + d;
                }
            }
        }
        return best;
    }

    static int degreeToMidi(int degree, int key) {
        int o = Math.floorDiv(degree, 7);
        int d = Math.floorMod(degree, 7);
        return key + 12 * o + MAJOR[d];
    }
}
