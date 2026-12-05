package com.zoidan.cantaconmigo;

import android.media.AudioFormat;
import android.media.AudioManager;
import android.media.AudioTrack;

/** Sintetizador sencillo (tono tipo piano suave) para notas guía y metrónomo. */
final class Synth {
    static final int SR = 44100;
    static final int CLICK = -1000;
    static final int CLICK_ACCENT = -1001;

    private AudioTrack track;

    /** Un evento: nota MIDI (o CLICK), inicio y duración en segundos. */
    static final class Event {
        final int midi;
        final double start;
        final double dur;
        final float gain;

        Event(int midi, double start, double dur, float gain) {
            this.midi = midi;
            this.start = start;
            this.dur = dur;
            this.gain = gain;
        }
    }

    static short[] render(java.util.List<Event> events, double totalSec) {
        int total = (int) (totalSec * SR) + SR / 4;
        float[] mix = new float[total];
        for (Event e : events) {
            int s0 = (int) (e.start * SR);
            if (e.midi == CLICK || e.midi == CLICK_ACCENT) {
                double f = e.midi == CLICK_ACCENT ? 1600 : 1100;
                int len = (int) (0.035 * SR);
                for (int i = 0; i < len && s0 + i < total; i++) {
                    double env = Math.exp(-i / (0.008 * SR));
                    mix[s0 + i] += (float) (e.gain * env * Math.sin(2 * Math.PI * f * i / SR));
                }
                continue;
            }
            double f = Notes.midiToFreq(e.midi);
            int len = (int) (e.dur * SR);
            int attack = (int) (0.012 * SR);
            int release = (int) (0.09 * SR);
            int sounding = Math.max(attack + 1, len - (int) (0.04 * SR));
            for (int i = 0; i < sounding + release && s0 + i < total; i++) {
                double t = (double) i / SR;
                double env;
                if (i < attack) {
                    env = (double) i / attack;
                } else {
                    env = 0.55 + 0.45 * Math.exp(-(t - 0.012) / 0.35);
                }
                if (i >= sounding) {
                    env *= 1.0 - (double) (i - sounding) / release;
                }
                double w = 2 * Math.PI * f * t;
                double v = Math.sin(w) + 0.45 * Math.sin(2 * w) * Math.exp(-t / 0.6)
                        + 0.22 * Math.sin(3 * w) * Math.exp(-t / 0.4) + 0.08 * Math.sin(4 * w) * Math.exp(-t / 0.3);
                mix[s0 + i] += (float) (e.gain * env * v / 1.75);
            }
        }
        float peak = 0f;
        for (float v : mix) {
            peak = Math.max(peak, Math.abs(v));
        }
        float norm = peak > 0.9f ? 0.9f / peak : 1f;
        short[] pcm = new short[total];
        for (int i = 0; i < total; i++) {
            pcm[i] = (short) (mix[i] * norm * 32767f);
        }
        return pcm;
    }

    static short[] note(int midi, double seconds) {
        java.util.ArrayList<Event> ev = new java.util.ArrayList<Event>();
        ev.add(new Event(midi, 0, seconds, 0.8f));
        return render(ev, seconds);
    }

    @SuppressWarnings("deprecation")
    void play(short[] pcm) {
        stop();
        try {
            track = new AudioTrack(AudioManager.STREAM_MUSIC, SR, AudioFormat.CHANNEL_OUT_MONO,
                    AudioFormat.ENCODING_PCM_16BIT, pcm.length * 2, AudioTrack.MODE_STATIC);
            track.write(pcm, 0, pcm.length);
            track.play();
        } catch (Exception e) {
            stop();
        }
    }

    void stop() {
        if (track != null) {
            try {
                track.stop();
            } catch (Exception ignored) {
                // no estaba sonando
            }
            track.release();
            track = null;
        }
    }
}
