package mx.sinspam.app

import android.content.Context
import android.net.Uri
import android.telecom.Call
import android.telecom.CallScreeningService.CallResponse
import android.telecom.Connection
import android.telecom.TelecomManager
import androidx.test.core.app.ApplicationProvider
import org.junit.Assert.*
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.mockito.Mockito.mock
import org.mockito.Mockito.`when`
import org.robolectric.Robolectric
import org.robolectric.RobolectricTestRunner
import org.robolectric.Shadows.shadowOf
import org.robolectric.annotation.Config

/** Entrega llamadas simuladas al servicio real y comprueba qué le responde a Android. */
@RunWith(RobolectricTestRunner::class)
@Config(sdk = [29, 35], qualifiers = "es-rMX")
class ServiceTest {
    private lateinit var store: Store

    @Before fun clean() {
        val c: Context = ApplicationProvider.getApplicationContext()
        c.getSharedPreferences("sinspam", 0).edit().clear().commit()
        Store.resetForTest()
        store = Store.get(c)
    }

    private fun call(
        number: String?,
        presentation: Int = TelecomManager.PRESENTATION_ALLOWED,
        direction: Int = Call.Details.DIRECTION_INCOMING,
    ): CallResponse {
        val d = mock(Call.Details::class.java)
        `when`(d.callDirection).thenReturn(direction)
        `when`(d.handle).thenReturn(number?.let { Uri.fromParts("tel", it, null) })
        `when`(d.handlePresentation).thenReturn(presentation)
        if (android.os.Build.VERSION.SDK_INT >= 30) {
            `when`(d.callerNumberVerificationStatus).thenReturn(Connection.VERIFICATION_STATUS_NOT_VERIFIED)
        }
        val service = Robolectric.setupService(SpamScreeningService::class.java)
        service.onScreenCall(d)
        return shadowOf(service).lastRespondToCallInput.get().callResponse
    }

    @Test fun `numero bloqueado se rechaza y queda en el historial`() {
        store.block(listOf("55 1234 5678"))
        val r = call("+525512345678")
        assertTrue(r.disallowCall && r.rejectCall)
        assertEquals(Reason.BLOCK_LIST, store.history.value.single().reason)
    }

    @Test fun `numero normal suena y queda en el historial`() {
        assertFalse(call("5587654321").disallowCall)
        assertEquals(Reason.NO_MATCH, store.history.value.single().reason)
    }

    @Test fun `oculto se rechaza sin guardar numero`() {
        assertTrue(call(null, TelecomManager.PRESENTATION_RESTRICTED).rejectCall)
        assertNull(store.history.value.single().number)
    }

    @Test fun `modo silenciar no cuelga`() {
        store.update { it.copy(action = Action.SILENCE, blockUnknown = true) }
        val r = call("5587654321")
        assertTrue(r.silenceCall)
        assertFalse(r.disallowCall)
    }

    @Test fun `si insiste suena`() {
        store.update { it.copy(blockUnknown = true) }
        assertTrue(call("5587654321").disallowCall)
        assertFalse(call("5587654321").disallowCall)
    }

    @Test fun `las salientes no se tocan ni se registran`() {
        store.block(listOf("5512345678"))
        assertFalse(call("5512345678", direction = Call.Details.DIRECTION_OUTGOING).disallowCall)
        assertTrue(store.history.value.isEmpty())
    }
}
