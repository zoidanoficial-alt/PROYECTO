package com.zoidan.cantaconmigo;

import android.media.AudioFormat;
import android.media.AudioRecord;
import android.media.MediaRecorder;
import android.os.Handler;
import android.os.Looper;

/** Captura el micrófono en un hilo propio y entrega el tono detectado en el hilo principal. */
final class MicEngine {
    interface Listener {
        /** @param hz frecuencia detectada o -1 si no hay voz/tono. */
        void onPitch(float hz, float level);

        void onMicError(String message);
    }

    static final int SAMPLE_RATE = 44100;
    private static final int WINDOW = 2048;
    private static final int HOP = 512; // ~86 lecturas/s: suficiente para ver el vibrato

    private final Handler main = new Handler(Looper.getMainLooper());
    private volatile boolean running;
    private volatile Listener listener;
    private Thread thread;

    boolean isRunning() {
        return running;
    }

    void start(Listener l) {
        listener = l;
        if (running) {
            return;
        }
        running = true;
        thread = new Thread(new Runnable() {
            @Override
            public void run() {
                loop();
            }
        }, "mic");
        thread.start();
    }

    void stop() {
        running = false;
        listener = null;
        Thread t = thread;
        thread = null;
        if (t != null) {
            try {
                t.join(600);
            } catch (InterruptedException ignored) {
                Thread.currentThread().interrupt();
            }
        }
    }

    private void fail(final String msg) {
        running = false;
        main.post(new Runnable() {
            @Override
            public void run() {
                Listener l = listener;
                if (l != null) {
                    l.onMicError(msg);
                }
            }
        });
    }

    private void loop() {
        int minBuf = AudioRecord.getMinBufferSize(SAMPLE_RATE, AudioFormat.CHANNEL_IN_MONO,
                AudioFormat.ENCODING_PCM_16BIT);
        AudioRecord rec;
        try {
            rec = new AudioRecord(MediaRecorder.AudioSource.MIC, SAMPLE_RATE, AudioFormat.CHANNEL_IN_MONO,
                    AudioFormat.ENCODING_PCM_16BIT, Math.max(minBuf, HOP * 8));
        } catch (Exception e) {
            fail("No se pudo abrir el micrófono.");
            return;
        }
        if (rec.getState() != AudioRecord.STATE_INITIALIZED) {
            rec.release();
            fail("No se pudo abrir el micrófono.");
            return;
        }
        PitchDetector detector = new PitchDetector(SAMPLE_RATE, WINDOW);
        short[] hop = new short[HOP];
        float[] window = new float[WINDOW];
        float[] recent = new float[3];
        int recentCount = 0;
        try {
            rec.startRecording();
            while (running) {
                int n = rec.read(hop, 0, HOP);
                if (n <= 0) {
                    continue;
                }
                System.arraycopy(window, n, window, 0, WINDOW - n);
                double sumSq = 0;
                for (int i = 0; i < n; i++) {
                    float s = hop[i] / 32768f;
                    window[WINDOW - n + i] = s;
                    sumSq += s * s;
                }
                float rms = (float) Math.sqrt(sumSq / n);
                float hz = -1f;
                if (rms > 0.006f) {
                    hz = detector.detect(window);
                    if (hz < 60f || hz > 1300f) {
                        hz = -1f;
                    }
                }
                float out;
                if (hz > 0) {
                    recent[recentCount % 3] = hz;
                    recentCount++;
                    out = recentCount >= 3 ? median(recent[0], recent[1], recent[2]) : hz;
                } else {
                    recentCount = 0;
                    out = -1f;
                }
                deliver(out, rms);
            }
        } catch (Exception e) {
            fail("Error leyendo el micrófono.");
        } finally {
            try {
                rec.stop();
            } catch (Exception ignored) {
                // ya detenido
            }
            rec.release();
        }
    }

    private void deliver(final float hz, final float level) {
        main.post(new Runnable() {
            @Override
            public void run() {
                Listener l = listener;
                if (running && l != null) {
                    l.onPitch(hz, level);
                }
            }
        });
    }

    private static float median(float a, float b, float c) {
        return Math.max(Math.min(a, b), Math.min(Math.max(a, b), c));
    }
}
