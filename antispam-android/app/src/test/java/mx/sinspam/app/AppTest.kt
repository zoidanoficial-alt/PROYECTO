package mx.sinspam.app

import android.content.Context
import android.graphics.Bitmap
import android.view.View
import androidx.compose.ui.test.*
import androidx.compose.ui.test.junit4.createAndroidComposeRule
import androidx.activity.ComponentActivity
import androidx.test.core.app.ApplicationProvider
import org.junit.Assert.*
import org.junit.Before
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode
import java.io.File

/** Recorre la app con Android simulado y guarda capturas en app/build/capturas. */
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [35], qualifiers = "es-rMX-w400dp-h860dp-xhdpi")
class AppTest {
    @get:Rule val ui = createAndroidComposeRule<ComponentActivity>()
    private val context: Context = ApplicationProvider.getApplicationContext()
    private lateinit var store: Store

    @Before fun clean() {
        context.getSharedPreferences("sinspam", 0).edit().clear().commit()
        Store.resetForTest()
        store = Store.get(context)
    }

    private fun shot(name: String) {
        ui.waitForIdle()
        val v: View = ui.activity.window.decorView
        val b = Bitmap.createBitmap(v.width, v.height, Bitmap.Config.ARGB_8888)
        ui.runOnUiThread { v.draw(android.graphics.Canvas(b)) }
        val f = File("build/capturas/$name.png").apply { parentFile!!.mkdirs() }
        f.outputStream().use { b.compress(Bitmap.CompressFormat.PNG, 100, it) }
    }

    @Test fun `rechazar y silenciar producen la respuesta correcta`() {
        val reject = SpamScreeningService.responseFor(Reason.BLOCK_LIST, Action.REJECT)
        assertTrue(reject.disallowCall && reject.rejectCall)
        assertFalse(reject.skipCallLog)
        val silence = SpamScreeningService.responseFor(Reason.BLOCK_LIST, Action.SILENCE)
        assertTrue(silence.silenceCall)
        assertFalse(silence.disallowCall)
        val pass = SpamScreeningService.responseFor(Reason.NO_MATCH, Action.REJECT)
        assertFalse(pass.disallowCall || pass.rejectCall || pass.silenceCall)
    }

    @Test fun `ajustes e historial sobreviven a reiniciar`() {
        store.update { it.copy(action = Action.SILENCE, prefixes = listOf("800")) }
        store.block(listOf("55 1234 5678", "+525512345678"))
        store.record(CallRecord(null, 5L, Reason.HIDDEN))
        val s = store.settings.value
        Store.resetForTest()
        val again = Store.get(context)
        assertEquals(s, again.settings.value)
        assertEquals(listOf("55 1234 5678"), again.settings.value.blocked)
        assertEquals(listOf(CallRecord(null, 5L, Reason.HIDDEN)), again.history.value)
    }

    @Test fun `bloquear y permitir se excluyen`() {
        store.block(listOf("5512345678"))
        store.allow(listOf("+525512345678"))
        assertTrue(store.settings.value.blocked.isEmpty())
        assertEquals(Reason.ALLOW_LIST, store.decide("5512345678", false, 0))
    }

    @Test fun `segunda llamada en tres minutos pasa`() {
        store.update { it.copy(blockUnknown = true) }
        assertEquals(Reason.UNKNOWN, store.decide("5512345678", false, 1000))
        store.record(CallRecord("5512345678", 1000, Reason.UNKNOWN))
        assertEquals(Reason.REPEATED, store.decide("+525512345678", false, 60_000))
        assertEquals(Reason.UNKNOWN, store.decide("5512345678", false, 1001 + Store.REPEAT_WINDOW_MS))
    }

    @Test fun `recorrido por la interfaz`() {
        val now = System.currentTimeMillis()
        store.record(CallRecord("+525598765432", now - 9_000_000, Reason.NO_MATCH))
        store.record(CallRecord(null, now - 3_600_000, Reason.HIDDEN))
        store.block(listOf("800 123 4567"))
        store.record(CallRecord("8001234567", now - 300_000, Reason.BLOCK_LIST))
        var asked = false
        var dialed = ""
        val role = androidx.compose.runtime.mutableStateOf(false)
        ui.setContent { SinSpamTheme { App(store, role.value, { asked = true }, { dialed = it }) } }
        shot("1-sin-activar")
        ui.onNodeWithText("Activar filtro").performClick()
        assertTrue(asked)
        role.value = true
        shot("2-inicio")

        ui.onAllNodesWithText("Bloquear")[0].performClick()
        assertTrue(store.settings.value.blocked.contains("+525598765432"))

        ui.onNodeWithText("Filtros").performClick()
        ui.onNodeWithText("Llamadas del extranjero").performClick()
        assertTrue(store.settings.value.blockForeign)
        shot("3-filtros")
        ui.onNode(hasScrollToIndexAction()).performScrollToNode(hasText("Número de prueba"))
        ui.onNodeWithText("Número de prueba").performTextInput("+1 212 555 0123")
        ui.onNodeWithText("Se filtraría: llamada del extranjero").assertExists()
        shot("4-listas")

        ui.onNodeWithText("Desvío").performClick()
        ui.onNodeWithText("Número de destino").performTextInput("55 1111 2222")
        ui.onNodeWithText("Activar desvío").performClick()
        assertEquals("**67*5511112222#", dialed)
        assertEquals("tel:**67*5511112222%23", Forwarding.dialIntent(dialed).data.toString().replace("%2A", "*"))
        shot("5-desvio")
    }

    @Test @Config(qualifiers = "+night") fun `modo oscuro`() {
        ui.setContent { SinSpamTheme { App(store, true, {}, {}) } }
        shot("6-oscuro")
    }
}
