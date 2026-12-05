package com.zoidan.cantaconmigo;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.nio.ByteBuffer;
import java.nio.charset.CharacterCodingException;
import java.nio.charset.Charset;
import java.nio.charset.CodingErrorAction;
import java.util.ArrayList;
import java.util.Collections;
import java.util.Comparator;
import java.util.List;
import java.util.Locale;

/**
 * Lector/escritor de archivos MIDI estándar (.mid) y de karaoke (.kar). Sin dependencias de Android.
 * Permite encontrar la pista de la voz, extraer su melodía con la letra y reescribir el archivo
 * sin la melodía o transportado para usarlo como acompañamiento.
 */
final class MidiFile {
    static final class Ev {
        long tick;
        int status;   // 0x80-0xEF mensajes de canal, 0xFF meta, 0xF0/0xF7 sysex
        int d1;
        int d2;
        int metaType;
        byte[] data;
    }

    static final class Note {
        long on;
        long off;
        int key;
        int vel;
        int ch;
        int track;
    }

    /** Una "parte" = notas de un canal dentro de una pista. */
    static final class Part {
        int track;
        int ch;
        String name;
        final ArrayList<Note> notes = new ArrayList<Note>();
        float score;
        int medianKey;
    }

    /** Melodía lista para cantar: tiempos en segundos. */
    static final class Melody {
        int[] keys;
        double[] starts;
        double[] durs;
        String[] lyrics;
    }

    int format;
    int division;
    final ArrayList<ArrayList<Ev>> tracks = new ArrayList<ArrayList<Ev>>();
    final ArrayList<String> trackNames = new ArrayList<String>();
    private long[] tempoTicks = {0};
    private int[] tempoUs = {500000};
    final ArrayList<Object[]> lyrics = new ArrayList<Object[]>(); // {Long tick, String texto}
    String title;
    String artist;

    // ------------------------------------------------------------------ lectura

    static MidiFile parse(byte[] b) throws IOException {
        MidiFile m = new MidiFile();
        int p = 0;
        if (b.length < 14 || b[0] != 'M' || b[1] != 'T' || b[2] != 'h' || b[3] != 'd') {
            // Algunos archivos RIFF-MIDI (.rmi) envuelven el MIDI: buscar "MThd".
            int idx = indexOf(b, new byte[]{'M', 'T', 'h', 'd'});
            if (idx < 0) {
                throw new IOException("No es un archivo MIDI");
            }
            p = idx;
        }
        int hlen = be32(b, p + 4);
        m.format = be16(b, p + 8);
        int ntrks = be16(b, p + 10);
        m.division = be16(b, p + 12);
        p += 8 + hlen;
        ArrayList<long[]> tempos = new ArrayList<long[]>();
        ArrayList<Object[]> texts = new ArrayList<Object[]>();
        ArrayList<Object[]> lyr = new ArrayList<Object[]>();
        boolean kar = false;
        for (int t = 0; t < ntrks && p + 8 <= b.length; ) {
            int clen = be32(b, p + 4);
            boolean isTrack = b[p] == 'M' && b[p + 1] == 'T' && b[p + 2] == 'r' && b[p + 3] == 'k';
            int start = p + 8;
            int end = Math.min(b.length, start + Math.max(0, clen));
            p = end;
            if (!isTrack) {
                continue;
            }
            ArrayList<Ev> evs = new ArrayList<Ev>();
            String name = null;
            int q = start;
            long tick = 0;
            int running = 0;
            while (q < end) {
                long[] vl = varlen(b, q);
                tick += vl[0];
                q = (int) vl[1];
                if (q >= end) {
                    break;
                }
                int st = b[q] & 0xFF;
                Ev e = new Ev();
                e.tick = tick;
                if (st == 0xFF) {
                    if (q + 2 > end) {
                        break;
                    }
                    e.status = 0xFF;
                    e.metaType = b[q + 1] & 0xFF;
                    long[] l = varlen(b, q + 2);
                    int ds = (int) l[1];
                    int de = (int) Math.min(end, ds + l[0]);
                    e.data = slice(b, ds, de);
                    q = de;
                    if (e.metaType == 0x51 && e.data.length >= 3) {
                        tempos.add(new long[]{tick, ((e.data[0] & 0xFF) << 16) | ((e.data[1] & 0xFF) << 8) | (e.data[2] & 0xFF)});
                    } else if (e.metaType == 0x03 && name == null) {
                        name = text(e.data).trim();
                    } else if (e.metaType == 0x05) {
                        lyr.add(new Object[]{tick, text(e.data)});
                    } else if (e.metaType == 0x01) {
                        String s = text(e.data);
                        if (s.startsWith("@KMIDI")) {
                            kar = true;
                        }
                        texts.add(new Object[]{tick, s});
                    }
                    if (e.metaType == 0x2F) {
                        evs.add(e);
                        break;
                    }
                } else if (st == 0xF0 || st == 0xF7) {
                    e.status = st;
                    long[] l = varlen(b, q + 1);
                    int ds = (int) l[1];
                    int de = (int) Math.min(end, ds + l[0]);
                    e.data = slice(b, ds, de);
                    q = de;
                } else {
                    if (st >= 0x80) {
                        running = st;
                        q++;
                    } else if (running == 0) {
                        q++; // byte de datos sin estado: ignorar
                        continue;
                    }
                    e.status = running;
                    int type = running & 0xF0;
                    int n = (type == 0xC0 || type == 0xD0) ? 1 : 2;
                    if (q + n > end) {
                        break;
                    }
                    e.d1 = b[q] & 0x7F;
                    e.d2 = n == 2 ? b[q + 1] & 0x7F : 0;
                    q += n;
                }
                evs.add(e);
            }
            m.tracks.add(evs);
            m.trackNames.add(name == null ? "" : name);
            t++;
        }
        if (m.tracks.isEmpty()) {
            throw new IOException("El archivo MIDI no tiene pistas");
        }
        Collections.sort(tempos, new Comparator<long[]>() {
            @Override
            public int compare(long[] a, long[] c) {
                return Long.compare(a[0], c[0]);
            }
        });
        if (!tempos.isEmpty()) {
            m.tempoTicks = new long[tempos.size() + 1];
            m.tempoUs = new int[tempos.size() + 1];
            m.tempoTicks[0] = 0;
            m.tempoUs[0] = 500000;
            for (int i = 0; i < tempos.size(); i++) {
                m.tempoTicks[i + 1] = tempos.get(i)[0];
                m.tempoUs[i + 1] = (int) tempos.get(i)[1];
            }
        }
        // Letra: eventos de letra (FF 05) o, en archivos .kar, texto (FF 01) sin las líneas "@".
        int tCount = 0;
        for (Object[] o : texts) {
            String s = (String) o[1];
            if (s.startsWith("@T")) {
                if (tCount == 0) {
                    m.title = s.substring(2).trim();
                } else if (tCount == 1) {
                    m.artist = s.substring(2).trim();
                }
                tCount++;
            }
        }
        if (kar || lyr.size() < 10) {
            ArrayList<Object[]> fromText = new ArrayList<Object[]>();
            for (Object[] o : texts) {
                String s = (String) o[1];
                if (!s.startsWith("@")) {
                    fromText.add(o);
                }
            }
            if (kar || fromText.size() > lyr.size() * 2 && fromText.size() > 20) {
                lyr = fromText;
            }
        }
        for (Object[] o : lyr) {
            String s = ((String) o[1]).replace('\r', ' ').replace('\n', ' ');
            if (s.startsWith("/") || s.startsWith("\\")) {
                s = " " + s.substring(1);
            }
            if (s.trim().length() > 0) {
                m.lyrics.add(new Object[]{o[0], s});
            }
        }
        Collections.sort(m.lyrics, new Comparator<Object[]>() {
            @Override
            public int compare(Object[] a, Object[] c) {
                return Long.compare((Long) a[0], (Long) c[0]);
            }
        });
        return m;
    }

    double seconds(long tick) {
        if ((division & 0x8000) != 0) {
            int fps = -((byte) (division >> 8));
            int tpf = division & 0xFF;
            return tick / (double) (Math.max(1, fps) * Math.max(1, tpf));
        }
        double sec = 0;
        for (int i = 0; i < tempoTicks.length; i++) {
            long segStart = tempoTicks[i];
            if (tick <= segStart) {
                break;
            }
            long segEnd = i + 1 < tempoTicks.length ? Math.min(tick, tempoTicks[i + 1]) : tick;
            sec += (segEnd - segStart) * (tempoUs[i] / 1e6) / Math.max(1, division);
        }
        return sec;
    }

    // ------------------------------------------------------------------ partes y melodía

    List<Part> parts() {
        ArrayList<Part> out = new ArrayList<Part>();
        for (int t = 0; t < tracks.size(); t++) {
            Part[] byCh = new Part[16];
            ArrayList<Note>[] open = newOpen();
            for (Ev e : tracks.get(t)) {
                int type = e.status & 0xF0;
                if (e.status >= 0xF0 || (type != 0x80 && type != 0x90)) {
                    continue;
                }
                int ch = e.status & 0x0F;
                int slot = ch * 128 + e.d1;
                if (type == 0x90 && e.d2 > 0) {
                    Note n = new Note();
                    n.on = e.tick;
                    n.off = -1;
                    n.key = e.d1;
                    n.vel = e.d2;
                    n.ch = ch;
                    n.track = t;
                    open[slot % open.length].add(n);
                    if (byCh[ch] == null) {
                        byCh[ch] = new Part();
                        byCh[ch].track = t;
                        byCh[ch].ch = ch;
                    }
                    byCh[ch].notes.add(n);
                } else {
                    ArrayList<Note> l = open[slot % open.length];
                    for (int i = 0; i < l.size(); i++) {
                        Note n = l.get(i);
                        if (n.key == e.d1 && n.ch == ch) {
                            n.off = e.tick;
                            l.remove(i);
                            break;
                        }
                    }
                }
            }
            int channels = 0;
            for (Part pt : byCh) {
                if (pt != null) {
                    channels++;
                }
            }
            for (Part pt : byCh) {
                if (pt == null || pt.ch == 9) {
                    continue; // canal 10 = batería
                }
                for (Note n : pt.notes) {
                    if (n.off < 0) {
                        n.off = n.on + division / 2;
                    }
                }
                String tn = trackNames.get(t);
                pt.name = (tn.length() > 0 ? tn : "Pista " + (t + 1)) + (channels > 1 || tn.length() == 0 ? " · canal " + (pt.ch + 1) : "");
                out.add(pt);
            }
        }
        for (Part pt : out) {
            score(pt);
        }
        Collections.sort(out, new Comparator<Part>() {
            @Override
            public int compare(Part a, Part c) {
                return Float.compare(c.score, a.score);
            }
        });
        return out;
    }

    @SuppressWarnings("unchecked")
    private static ArrayList<Note>[] newOpen() {
        ArrayList<Note>[] a = new ArrayList[256];
        for (int i = 0; i < a.length; i++) {
            a[i] = new ArrayList<Note>();
        }
        return a;
    }

    private void score(Part pt) {
        List<Note> ns = pt.notes;
        int n = ns.size();
        if (n == 0) {
            pt.score = -10;
            return;
        }
        ArrayList<Integer> keys = new ArrayList<Integer>();
        int overlaps = 0;
        long tol = Math.max(1, division / 16);
        for (int i = 0; i < n; i++) {
            keys.add(ns.get(i).key);
            if (i > 0 && ns.get(i).on < ns.get(i - 1).off - tol) {
                overlaps++;
            }
        }
        Collections.sort(keys);
        pt.medianKey = keys.get(n / 2);
        float mono = 1f - overlaps / (float) n;
        float s = mono * 3f;
        if (pt.medianKey >= 50 && pt.medianKey <= 80) {
            s += 1f;
        }
        s += Math.min(1f, n / 200f) * 0.5f;
        if (n < 6) {
            s -= 2f;
        }
        String nm = pt.name.toLowerCase(Locale.ROOT);
        String[] kw = {"vocal", "voice", "voz", "melod", "lead", "canto", "sing", "vox", "letra"};
        for (String k : kw) {
            if (nm.contains(k)) {
                s += 2f;
                break;
            }
        }
        if (!lyrics.isEmpty()) {
            // Recall: sílabas con una nota que empieza a la vez. Precisión: notas (ataques distintos) con sílaba.
            long win = Math.max(1, division / 8);
            ArrayList<Long> onsets = new ArrayList<Long>();
            for (Note x : ns) {
                if (onsets.isEmpty() || x.on - onsets.get(onsets.size() - 1) > win) {
                    onsets.add(x.on);
                }
            }
            ArrayList<Long> lt = new ArrayList<Long>();
            for (Object[] l : lyrics) {
                lt.add((Long) l[0]);
            }
            float recall = nearFraction(lt, onsets, win);
            float precision = nearFraction(onsets, lt, win);
            float f1 = recall + precision == 0 ? 0 : 2 * recall * precision / (recall + precision);
            s += 4f * f1;
        }
        pt.score = s;
    }

    /** Fracción de tiempos de 'a' que tienen algún tiempo de 'b' a menos de 'win' ticks (listas ordenadas). */
    private static float nearFraction(List<Long> a, List<Long> b, long win) {
        if (a.isEmpty() || b.isEmpty()) {
            return 0f;
        }
        int hits = 0;
        int j = 0;
        for (long x : a) {
            while (j < b.size() - 1 && b.get(j) < x - win) {
                j++;
            }
            if (Math.abs(b.get(j) - x) <= win) {
                hits++;
            }
        }
        return hits / (float) a.size();
    }

    /** Reduce una parte a una línea melódica (una nota cada vez) con la letra asignada. */
    Melody melody(Part pt) {
        ArrayList<Note> ns = new ArrayList<Note>(pt.notes);
        Collections.sort(ns, new Comparator<Note>() {
            @Override
            public int compare(Note a, Note c) {
                return a.on != c.on ? Long.compare(a.on, c.on) : c.key - a.key;
            }
        });
        ArrayList<long[]> kept = new ArrayList<long[]>(); // {on, off, key}
        for (Note n : ns) {
            if (!kept.isEmpty()) {
                long[] last = kept.get(kept.size() - 1);
                if (n.on == last[0]) {
                    continue; // acorde: nos quedamos con la nota más aguda
                }
                if (n.on < last[1]) {
                    last[1] = n.on;
                }
            }
            kept.add(new long[]{n.on, n.off, n.key});
        }
        ArrayList<double[]> notes = new ArrayList<double[]>(); // {start, dur, key}
        for (long[] k : kept) {
            double s = seconds(k[0]);
            double d = seconds(k[1]) - s;
            if (d >= 0.06) {
                notes.add(new double[]{s, d, k[2]});
            }
        }
        Melody m = new Melody();
        int c = notes.size();
        m.keys = new int[c];
        m.starts = new double[c];
        m.durs = new double[c];
        m.lyrics = new String[c];
        for (int i = 0; i < c; i++) {
            m.starts[i] = notes.get(i)[0];
            m.durs[i] = notes.get(i)[1];
            m.keys[i] = (int) notes.get(i)[2];
        }
        int j = 0;
        for (Object[] l : lyrics) {
            double lt = seconds((Long) l[0]);
            while (j < c - 1 && m.starts[j + 1] <= lt + 0.12) {
                j++;
            }
            if (c > 0 && Math.abs(m.starts[j] - lt) <= 0.25) {
                m.lyrics[j] = m.lyrics[j] == null ? (String) l[1] : m.lyrics[j] + l[1];
            }
        }
        return m;
    }

    // ------------------------------------------------------------------ escritura

    /**
     * Reescribe el MIDI (formato 1). Si removeMelody no es null, quita sus notas (para cantar tú esa parte).
     * transpose desplaza todas las notas salvo la batería.
     */
    byte[] write(Part removeMelody, int transpose) throws IOException {
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        out.write(new byte[]{'M', 'T', 'h', 'd', 0, 0, 0, 6});
        writeBe16(out, 1);
        writeBe16(out, tracks.size());
        writeBe16(out, division);
        for (int t = 0; t < tracks.size(); t++) {
            ByteArrayOutputStream tr = new ByteArrayOutputStream();
            long last = 0;
            boolean hasEnd = false;
            long maxTick = 0;
            for (Ev e : tracks.get(t)) {
                maxTick = Math.max(maxTick, e.tick);
                int type = e.status & 0xF0;
                int ch = e.status & 0x0F;
                boolean isNote = e.status < 0xF0 && (type == 0x80 || type == 0x90 || type == 0xA0);
                if (isNote && removeMelody != null && t == removeMelody.track && ch == removeMelody.ch) {
                    continue;
                }
                if (e.status == 0xFF && e.metaType == 0x2F) {
                    hasEnd = true;
                }
                writeVar(tr, e.tick - last);
                last = e.tick;
                if (e.status == 0xFF) {
                    tr.write(0xFF);
                    tr.write(e.metaType);
                    writeVar(tr, e.data.length);
                    tr.write(e.data);
                } else if (e.status == 0xF0 || e.status == 0xF7) {
                    tr.write(e.status);
                    writeVar(tr, e.data.length);
                    tr.write(e.data);
                } else {
                    int d1 = e.d1;
                    if (isNote && ch != 9 && transpose != 0) {
                        d1 = Math.max(0, Math.min(127, d1 + transpose));
                    }
                    tr.write(e.status);
                    tr.write(d1);
                    if (type != 0xC0 && type != 0xD0) {
                        tr.write(e.d2);
                    }
                }
            }
            if (!hasEnd) {
                writeVar(tr, Math.max(0, maxTick - last));
                tr.write(new byte[]{(byte) 0xFF, 0x2F, 0});
            }
            byte[] tb = tr.toByteArray();
            out.write(new byte[]{'M', 'T', 'r', 'k'});
            writeBe32(out, tb.length);
            out.write(tb);
        }
        return out.toByteArray();
    }

    // ------------------------------------------------------------------ utilidades

    private static int be16(byte[] b, int p) {
        return ((b[p] & 0xFF) << 8) | (b[p + 1] & 0xFF);
    }

    private static int be32(byte[] b, int p) {
        return ((b[p] & 0xFF) << 24) | ((b[p + 1] & 0xFF) << 16) | ((b[p + 2] & 0xFF) << 8) | (b[p + 3] & 0xFF);
    }

    /** Devuelve {valor, posición siguiente}. */
    private static long[] varlen(byte[] b, int p) {
        long v = 0;
        for (int i = 0; i < 4 && p < b.length; i++) {
            int c = b[p++] & 0xFF;
            v = (v << 7) | (c & 0x7F);
            if ((c & 0x80) == 0) {
                break;
            }
        }
        return new long[]{v, p};
    }

    private static byte[] slice(byte[] b, int s, int e) {
        byte[] r = new byte[Math.max(0, e - s)];
        System.arraycopy(b, s, r, 0, r.length);
        return r;
    }

    private static int indexOf(byte[] b, byte[] pat) {
        outer:
        for (int i = 0; i + pat.length <= b.length; i++) {
            for (int j = 0; j < pat.length; j++) {
                if (b[i + j] != pat[j]) {
                    continue outer;
                }
            }
            return i;
        }
        return -1;
    }

    /** UTF-8 si es válido; si no, Latin-1 (lo habitual en archivos .kar en español). */
    static String text(byte[] d) {
        try {
            return Charset.forName("UTF-8").newDecoder()
                    .onMalformedInput(CodingErrorAction.REPORT)
                    .onUnmappableCharacter(CodingErrorAction.REPORT)
                    .decode(ByteBuffer.wrap(d)).toString();
        } catch (CharacterCodingException e) {
            return new String(d, Charset.forName("ISO-8859-1"));
        }
    }

    private static void writeVar(ByteArrayOutputStream o, long v) {
        int[] buf = new int[5];
        int n = 0;
        buf[n++] = (int) (v & 0x7F);
        v >>= 7;
        while (v > 0) {
            buf[n++] = (int) ((v & 0x7F) | 0x80);
            v >>= 7;
        }
        for (int i = n - 1; i >= 0; i--) {
            o.write(buf[i]);
        }
    }

    private static void writeBe16(ByteArrayOutputStream o, int v) {
        o.write((v >> 8) & 0xFF);
        o.write(v & 0xFF);
    }

    private static void writeBe32(ByteArrayOutputStream o, int v) {
        o.write((v >> 24) & 0xFF);
        o.write((v >> 16) & 0xFF);
        o.write((v >> 8) & 0xFF);
        o.write(v & 0xFF);
    }
}
