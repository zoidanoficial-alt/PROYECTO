package com.zoidan.cantaconmigo;

/**
 * Perfiles orientativos de cantantes conocidos. Las clasificaciones y tesituras son aproximadas,
 * basadas en descripciones habituales de su repertorio; no son mediciones oficiales.
 */
final class Singers {
    private Singers() {}

    static final class Singer {
        final String name;
        final String voice;
        final int tessLow;
        final int tessHigh;
        final String techniques;
        final String songs;

        Singer(String name, String voice, int tessLow, int tessHigh, String techniques, String songs) {
            this.name = name;
            this.voice = voice;
            this.tessLow = tessLow;
            this.tessHigh = tessHigh;
            this.techniques = techniques;
            this.songs = songs;
        }
    }

    static final Singer[] ALL = {
        new Singer("Luis Miguel", "Tenor ligero", 47, 69,
            "Legato largo en boleros, vibrato controlado al final de frase, agudos brillantes en voz mixta y falsete limpio.",
            "«La incondicional», «Hasta que me olvides», «Contigo en la distancia», «Ahora te puedes marchar»"),
        new Singer("Justin Bieber", "Tenor ligero", 48, 67,
            "Voz mixta ligera, falsete aireado, adornos (riffs) de R&B y fraseo rítmico muy pegado al pulso.",
            "«Love Yourself», «Holy», «Ghost», «Peaches»"),
        new Singer("George Michael", "Barítono lírico", 45, 65,
            "Calidez en la zona media, melismas de soul, gran control dinámico y belting sin perder el color.",
            "«Careless Whisper», «Faith», «Kissing a Fool», «Father Figure»"),
        new Singer("Freddie Mercury", "Barítono con agudos de tenor", 48, 69,
            "Vibrato rápido, belting potente, cambios dinámicos teatrales y articulación muy clara.",
            "«Love of My Life», «Somebody to Love», «Crazy Little Thing Called Love»"),
        new Singer("Alejandro Fernández", "Barítono", 45, 65,
            "Voz de pecho plena, notas largas sostenidas, vibrato ancho de estilo ranchero.",
            "«Como quien pierde una estrella», «Me dediqué a perderte», «Si tú supieras»"),
        new Singer("Juan Gabriel", "Tenor", 50, 69,
            "Expresividad, sostenidos largos con vibrato y contraste entre pasajes suaves y potentes.",
            "«Querida», «Hasta que te conocí», «Abrázame muy fuerte», «Amor eterno»"),
        new Singer("Ed Sheeran", "Tenor", 48, 67,
            "Voz mixta suave, falsete, fraseo casi hablado y afinación precisa en notas largas.",
            "«Perfect», «Thinking Out Loud», «Photograph»"),
        new Singer("Adele", "Mezzosoprano", 53, 74,
            "Belting de pecho, ligero rasgado controlado, vibrato al final de las frases y gran apoyo.",
            "«Someone Like You», «Make You Feel My Love», «Easy on Me», «Hello»"),
        new Singer("Shakira", "Contralto / mezzosoprano", 52, 72,
            "Quiebres de registro (estilo yodel), ornamentos rápidos y voz de pecho con mucho carácter.",
            "«Antología», «Ojos así», «Día de enero», «Inevitable»"),
        new Singer("Céline Dion", "Mezzosoprano", 55, 76,
            "Belting potente, voz mixta, control del crescendo y notas largas muy estables.",
            "«My Heart Will Go On», «The Power of Love», «Because You Loved Me»"),
        new Singer("Billie Eilish", "Mezzosoprano", 53, 72,
            "Voz aireada e íntima, falsete suave, mucho trabajo cerca del micrófono y control del susurro.",
            "«Ocean Eyes», «What Was I Made For?», «Lovely»"),
        new Singer("Natalia Lafourcade", "Soprano ligera", 57, 76,
            "Voz de cabeza dulce, falsete, ornamentos del folclore mexicano y gran dicción.",
            "«Hasta la raíz», «Tú sí sabes quererme», «Mi tierra veracruzana»"),
        new Singer("Ariana Grande", "Soprano ligera", 60, 79,
            "Voz mixta brillante, riffs y melismas, registro de silbido y respiración muy eficiente.",
            "«pov», «Dangerous Woman», «Into You»"),
    };

    /**
     * Qué parte de la tesitura del cantante cubre la tesitura del usuario (0-1), probando también
     * a una octava de distancia. Devuelve {cobertura, desplazamiento en semitonos (0, -12 o +12)}.
     */
    static float[] match(Singer s, int low, int high) {
        float best = -1f;
        int bestShift = 0;
        for (int shift : new int[]{0, -12, 12}) {
            int sl = s.tessLow + shift;
            int sh = s.tessHigh + shift;
            float overlap = Math.max(0, Math.min(high, sh) - Math.max(low, sl));
            float cov = overlap / (float) (sh - sl);
            if (shift != 0) {
                cov *= 0.9f; // preferir la octava original si empata
            }
            if (cov > best) {
                best = cov;
                bestShift = shift;
            }
        }
        return new float[]{best, bestShift};
    }
}
