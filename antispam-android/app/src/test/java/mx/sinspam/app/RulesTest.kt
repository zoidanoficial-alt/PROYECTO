package mx.sinspam.app

import org.junit.Assert.*
import org.junit.Test

class RulesTest {
    private val base = Settings()
    private fun run(n: String?, s: Settings = base, failed: Boolean = false, repeat: Boolean = false) =
        decide(IncomingCall(n, failed, repeat), s, "MX")

    @Test fun `formatos equivalentes dan la misma clave`() {
        val forms = listOf("55 1234 5678", "+525512345678", "+52 1 55 1234 5678", "525512345678", "(55) 1234-5678")
        assertEquals(setOf("525512345678"), forms.map { PhoneId.parse(it, "MX")!!.key }.toSet())
    }

    @Test fun `por defecto un desconocido suena`() = assertEquals(Reason.NO_MATCH, run("5512345678"))

    @Test fun `oculto se bloquea segun ajuste`() {
        assertEquals(Reason.HIDDEN, run(null))
        assertEquals(Reason.HIDDEN, run(""))
        assertEquals(Reason.NO_MATCH, run(null, base.copy(blockHidden = false)))
    }

    @Test fun `lista de bloqueados ignora el formato`() =
        assertEquals(Reason.BLOCK_LIST, run("+525512345678", base.copy(blocked = listOf("55 1234 5678"))))

    @Test fun `permitidos gana a todo`() {
        val s = base.copy(allowed = listOf("5512345678"), prefixes = listOf("55"), blockUnknown = true)
        assertEquals(Reason.ALLOW_LIST, run("+525512345678", s, failed = true))
    }

    @Test fun `prefijo nacional no afecta a extranjeros`() {
        val s = base.copy(prefixes = listOf("800"))
        assertEquals(Reason.PREFIX, run("8001234567", s))
        assertEquals(Reason.PREFIX, run("+528001234567", s))
        assertEquals(Reason.NO_MATCH, run("+18002223333", s))
        assertEquals(Reason.PREFIX, run("+18002223333", base.copy(prefixes = listOf("+1 800"))))
    }

    @Test fun `prefijo sin digitos no bloquea nada`() =
        assertEquals(Reason.NO_MATCH, run("5512345678", base.copy(prefixes = listOf("+", " "))))

    @Test fun `extranjero`() {
        val s = base.copy(blockForeign = true)
        assertEquals(Reason.FOREIGN, run("+12125550123", s))
        assertEquals(Reason.NO_MATCH, run("5512345678", s))
    }

    @Test fun `insistir solo salva de reglas generales`() {
        val s = base.copy(blockUnknown = true)
        assertEquals(Reason.UNKNOWN, run("5512345678", s))
        assertEquals(Reason.REPEATED, run("5512345678", s, repeat = true))
        assertEquals(Reason.UNKNOWN, run("5512345678", s.copy(allowRepeat = false), repeat = true))
        assertEquals(Reason.BLOCK_LIST, run("5512345678", s.copy(blocked = listOf("5512345678")), repeat = true))
    }

    @Test fun `verificacion fallida`() = assertEquals(Reason.FAILED_VERIFICATION, run("5512345678", failed = true))

    @Test fun `apagado deja pasar todo`() = assertEquals(Reason.OFF, run(null, base.copy(enabled = false)))

    @Test fun `codigos de desvio`() {
        assertEquals("**67*+525512345678#", Forwarding.enable("+52 55 1234 5678"))
        assertNull(Forwarding.enable("123"))
        assertNull(Forwarding.enable(""))
    }
}
