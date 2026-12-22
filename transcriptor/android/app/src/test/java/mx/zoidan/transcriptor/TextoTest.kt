package mx.zoidan.transcriptor

import org.json.JSONObject
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import kotlin.math.PI
import kotlin.math.sin

class TextoTest {
    private val seg = listOf(
        Segmento(0.0, 1.5, "Hola a todos."), Segmento(1.6, 3.0, "Bienvenidos."), Segmento(3661.0, 3662.25, "Adiós."),
    )

    @Test fun exporta() {
        assertEquals("Hola a todos. Bienvenidos.\n\nAdiós.\n", Texto.aTxt(seg, false))
        assertTrue(Texto.aTxt(seg, true).endsWith("[1:01:01] Adiós.\n"))
        assertTrue("3\n01:01:01,000 --> 01:01:02,250\nAdiós.\n" in Texto.aSrt(seg))
    }

    @Test fun repartoDeTraduccion() {
        val s = listOf(Segmento(0.0, 1.0, "So in college,"), Segmento(1.0, 3.0, "I was major. It was hard."), Segmento(9.0, 10.0, "Bye"))
        val g = Texto.oraciones(s)
        assertEquals(listOf(2, 1), g.map { it.size })
        assertEquals(listOf("So in college, I was major.", "It was hard."), Texto.partir(g[0].joinToString(" ") { it.texto }))
        assertEquals(listOf("寒いです。", "雪。"), Texto.partir("寒いです。雪。"))
        val r = Texto.repartir("uno dos tres cuatro cinco", g[0])
        assertEquals("uno dos tres cuatro cinco", r.joinToString(" ") { it.texto })
        assertEquals(3.0, Texto.repartir("solo", g[0]).last().fin, 0.0)
    }

    @Test fun json3Encimado() {
        val j = JSONObject("""{"events":[{"tStartMs":0,"dDurationMs":5000,"segs":[{"utf8":"hola"},{"utf8":" mundo"}]},
            {"tStartMs":2000,"segs":[{"utf8":"\n"}]},{"tStartMs":2500,"dDurationMs":3000,"segs":[{"utf8":"qué\ntal"}]}]}""")
        assertEquals(listOf(Segmento(0.0, 2.5, "hola mundo"), Segmento(2.5, 5.5, "qué tal")), Texto.deJson3(j))
    }

    @Test fun subtitulosOriginales() {
        val f = { u: String -> """[{"ext":"vtt","url":"x"},{"ext":"json3","url":"$u"}]""" }
        val auto = """{"es":${f("trad")},"en-orig":${f("orig")}}"""
        val sinIdioma = JSONObject("""{"language":null,"automatic_captions":$auto}""")
        assertEquals("en" to "orig", Texto.elegirSubtitulos(sinIdioma, null))
        assertNull(Texto.elegirSubtitulos(sinIdioma, "es"))
        assertNull(Texto.elegirSubtitulos(JSONObject("""{"language":"en","subtitles":{"es":${f("t")}}}"""), null))
    }

    @Test fun links() {
        assertEquals("https://vm.tiktok.com/ZM/", Texto.buscarLink("Mira https://vm.tiktok.com/ZM/ jaja"))
        assertEquals("https://www.instagram.com/reel/a/", Texto.buscarLink("www.instagram.com/reel/a/"))
        assertNull(Texto.buscarLink("hola"))
        assertNull(Texto.buscarLink("file:///etc/passwd"))
    }

    @Test fun remuestreo() {
        for (hz in listOf(8000, 16000, 22050, 44100, 48000)) {
            val out = mutableListOf<Short>()
            val r = Remuestreador { out += it }
            r.hz = hz
            repeat(hz) { r.muestra(10000 * sin(2 * PI * 440 * it / hz)) }
            assertEquals("largo a $hz", 16000.0, out.size.toDouble(), 2.0)
            assertEquals("tono a $hz", 880.0, out.zipWithNext().count { (a, b) -> (a < 0) != (b < 0) }.toDouble(), 3.0)
        }
    }

    @Test fun corteEnSilencio() {
        val a = FloatArray(60 * HZ) { if (it / HZ == 50) 0f else 0.5f }
        assertEquals(50.5, Audio.corte(a).toDouble() / HZ, 0.5)
    }
}
