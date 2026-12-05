package com.zoidan.cantaconmigo;

/** Ejercicio vocal: secuencia de intervalos (semitonos sobre la tónica) con duraciones en pulsos. */
final class Exercise {
    final String id;
    final String title;
    final String description;
    final int[] steps;
    final double[] beats;
    final double secPerBeat;
    final double[] starts;
    final double[] durs;
    final String[] lyrics;

    Exercise(String id, String title, String description, int[] steps, double[] beats, double bpm) {
        this.id = id;
        this.title = title;
        this.description = description;
        this.steps = steps;
        this.beats = beats;
        this.secPerBeat = 60.0 / bpm;
        this.starts = new double[steps.length];
        this.durs = new double[steps.length];
        this.lyrics = null;
        double t = 0;
        for (int i = 0; i < steps.length; i++) {
            starts[i] = t;
            durs[i] = beats[i] * secPerBeat;
            t += durs[i];
        }
    }

    /** Canción: notas MIDI absolutas (usar con tónica 0), tiempos en segundos y letra opcional. */
    Exercise(String id, String title, int[] keys, double[] starts, double[] durs, String[] lyrics) {
        this.id = id;
        this.title = title;
        this.description = "";
        this.steps = keys;
        this.beats = durs;
        this.secPerBeat = 0.5;
        this.starts = starts;
        this.durs = durs;
        this.lyrics = lyrics;
    }

    double totalSeconds() {
        int n = steps.length;
        return n == 0 ? 0 : starts[n - 1] + durs[n - 1];
    }

    double startOf(int i) {
        return starts[i];
    }

    double durOf(int i) {
        return durs[i];
    }

    /** Índice de la nota que suena en t, o -1 (búsqueda binaria). */
    int indexAt(double t) {
        int lo = 0, hi = steps.length - 1, found = -1;
        while (lo <= hi) {
            int mid = (lo + hi) >>> 1;
            if (starts[mid] <= t) {
                found = mid;
                lo = mid + 1;
            } else {
                hi = mid - 1;
            }
        }
        return found >= 0 && t < starts[found] + durs[found] ? found : -1;
    }

    /** Primera nota que empieza después de t, o -1. */
    int nextAfter(double t) {
        int lo = 0, hi = steps.length - 1, found = -1;
        while (lo <= hi) {
            int mid = (lo + hi) >>> 1;
            if (starts[mid] > t) {
                found = mid;
                hi = mid - 1;
            } else {
                lo = mid + 1;
            }
        }
        return found;
    }

    int minStep() {
        int m = Integer.MAX_VALUE;
        for (int s : steps) {
            m = Math.min(m, s);
        }
        return m;
    }

    int maxStep() {
        int m = Integer.MIN_VALUE;
        for (int s : steps) {
            m = Math.max(m, s);
        }
        return m;
    }

    private static double[] ones(int n, double last) {
        double[] b = new double[n];
        for (int i = 0; i < n; i++) {
            b[i] = 1;
        }
        b[n - 1] = last;
        return b;
    }

    static final Exercise[] ALL = {
        new Exercise("larga", "1 · Notas largas",
            "Mantén cada nota estable, sin que suba ni baje. Respira antes de empezar y usa la vocal «a».",
            new int[]{0, 2, 4}, new double[]{4, 4, 4}, 80),
        new Exercise("tres", "2 · Tres notas",
            "Do-Re-Mi-Re-Do. Pasa de una nota a otra con suavidad, como subiendo una escalera pequeña.",
            new int[]{0, 2, 4, 2, 0}, ones(5, 2), 90),
        new Exercise("cinco", "3 · Escala de cinco notas",
            "Sube y baja cinco notas. Mantén el mismo volumen arriba y abajo.",
            new int[]{0, 2, 4, 5, 7, 5, 4, 2, 0}, ones(9, 2), 100),
        new Exercise("arpegio", "4 · Arpegio mayor",
            "Saltos de un acorde mayor (Do-Mi-Sol-Do). Piensa la nota antes de cantarla.",
            new int[]{0, 4, 7, 12, 7, 4, 0}, ones(7, 2), 84),
        new Exercise("menor", "5 · Escala menor",
            "Cinco notas en modo menor: fíjate en la tercera, medio tono más baja.",
            new int[]{0, 2, 3, 5, 7, 5, 3, 2, 0}, ones(9, 2), 100),
        new Exercise("intervalos", "6 · Intervalos desde la tónica",
            "Vuelve siempre a la nota base: tercera, quinta y octava.",
            new int[]{0, 4, 0, 7, 0, 12, 0}, ones(7, 2), 76),
        new Exercise("mayor", "7 · Escala mayor completa",
            "Una octava completa. Respira en el punto más alto si lo necesitas.",
            new int[]{0, 2, 4, 5, 7, 9, 11, 12, 11, 9, 7, 5, 4, 2, 0}, ones(15, 2), 112),
        new Exercise("estrellita", "8 · Melodía: Estrellita",
            "Canción tradicional (dominio público). Une todo lo aprendido.",
            new int[]{0, 0, 7, 7, 9, 9, 7, 5, 5, 4, 4, 2, 2, 0},
            new double[]{1, 1, 1, 1, 1, 1, 2, 1, 1, 1, 1, 1, 1, 2}, 100),
        new Exercise("oda", "9 · Melodía: Himno de la alegría",
            "Beethoven (dominio público). Atención al ritmo del final.",
            new int[]{4, 4, 5, 7, 7, 5, 4, 2, 0, 0, 2, 4, 4, 2, 2},
            new double[]{1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1.5, 0.5, 2}, 104),
    };

    /** Retos de nota sostenida (8 s): estabilidad, vibrato y control del aire. */
    static final Exercise[] SUSTAIN = {
        new Exercise("sost0", "Sostén la tónica",
            "Mantén la nota 8 segundos sin que tiemble. Al final, intenta un vibrato suave.",
            new int[]{0}, new double[]{8}, 60),
        new Exercise("sost7", "Sostén la quinta",
            "Una nota más alta, 8 segundos. Respira profundo antes de empezar.",
            new int[]{7}, new double[]{8}, 60),
        new Exercise("sost12", "Alcanza la octava",
            "La nota más aguda del reto. Sin forzar: si duele, para.",
            new int[]{12}, new double[]{8}, 60),
        new Exercise("escalera", "Escalera sostenida",
            "Cuatro notas de 4 segundos (Do-Mi-Sol-Do). Añade vibrato al final de cada una para ganar puntos extra.",
            new int[]{0, 4, 7, 12}, new double[]{4, 4, 4, 4}, 60),
    };
}
