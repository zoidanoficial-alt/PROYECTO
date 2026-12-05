package com.zoidan.cantaconmigo;

/** Utilidades de notas musicales (nomenclatura en solfeo, Do4 = Do central). */
final class Notes {
    static final String[] SOLFEO = {"Do", "Do#", "Re", "Re#", "Mi", "Fa", "Fa#", "Sol", "Sol#", "La", "La#", "Si"};

    static final String[] ENGLISH = {"C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"};

    private Notes() {}

    /** Nombre en inglés con octava: C4, A4… */
    static String english(int midi) {
        return ENGLISH[pitchClass(midi)] + (midi / 12 - 1);
    }

    /** "La4 (A4)" */
    static String full(int midi) {
        return name(midi) + " (" + english(midi) + ")";
    }

    static double midiToFreq(double midi) {
        return 440.0 * Math.pow(2.0, (midi - 69.0) / 12.0);
    }

    static double freqToMidi(double hz) {
        return 69.0 + 12.0 * Math.log(hz / 440.0) / Math.log(2.0);
    }

    static int pitchClass(int midi) {
        return ((midi % 12) + 12) % 12;
    }

    static String name(int midi) {
        return SOLFEO[pitchClass(midi)] + (midi / 12 - 1);
    }

    static String nameNoOctave(int midi) {
        return SOLFEO[pitchClass(midi)];
    }

    static boolean isNatural(int midi) {
        int pc = pitchClass(midi);
        return pc == 0 || pc == 2 || pc == 4 || pc == 5 || pc == 7 || pc == 9 || pc == 11;
    }

    /** Mueve 'sung' a la octava más cercana a 'target' (para no penalizar cantar una octava distinta). */
    static float foldToOctave(float sung, float target) {
        return sung + 12f * Math.round((target - sung) / 12f);
    }
}
