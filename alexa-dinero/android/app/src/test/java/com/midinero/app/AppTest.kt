package com.midinero.app

import android.app.NotificationManager
import android.app.job.JobScheduler
import android.content.Intent
import android.net.Uri
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.Robolectric
import org.robolectric.RobolectricTestRunner
import org.robolectric.RuntimeEnvironment
import org.robolectric.Shadows.shadowOf
import org.robolectric.annotation.Config
import org.robolectric.shadows.ShadowAlertDialog
import java.time.LocalDateTime

@RunWith(RobolectricTestRunner::class)
@Config(sdk = [34])
class AppTest {
    private val c = RuntimeEnvironment.getApplication()
    private val clave = "c".repeat(43)
    private val v = Vinculo("https://mi-dinero.x.workers.dev", clave)
    private val avisos = c.getSystemService(NotificationManager::class.java)

    @Test
    fun `lee enlaces buenos y rechaza los demas`() {
        assertEquals(v, Vinculo.leer(" https://mi-dinero.x.workers.dev/#$clave\n"))
        assertEquals(v, Vinculo.leer("midinero://vincular?enlace=" + Uri.encode("https://mi-dinero.x.workers.dev/#$clave")))
        for (malo in listOf("", "https://x.dev/", "http://x.dev/#$clave", "https://x.dev/#corta", "https://a@x.dev/#$clave", "midinero://vincular?x=1")) {
            assertNull(malo, Vinculo.leer(malo))
        }
    }

    @Test
    fun `avisa una vez al dia por pago y no de noche`() {
        Ajustes(c).vinculo = v
        val json = """[{"nombre":"renta","centavos":500000,"dias":1,"vence":"2027-01-01"},{"nombre":"luz","centavos":30050,"dias":-2,"vence":"2026-12-29"}]"""
        fun a(t: String, r: String = json) = RevisarPagos.revisar(c, LocalDateTime.parse(t)) { r }
        a("2026-12-31T03:00")
        assertEquals(0, avisos.activeNotifications.size)
        a("2026-12-31T09:00")
        val titulos = avisos.activeNotifications.map { it.notification.extras.getString("android.title") }.toSet()
        assertEquals(setOf("Renta: vence mañana", "Luz: venció hace 2 días"), titulos)
        assertTrue(avisos.activeNotifications.any { "$300.50" in it.notification.extras.getString("android.text")!! })
        avisos.cancelAll()
        a("2026-12-31T13:00")
        assertEquals(0, avisos.activeNotifications.size)
        a("2027-01-01T08:00", """[{"tipo":"sueldo","nombre":"quincena","centavos":500000,"dias":-1,"vence":"2026-12-31"}]""")
        assertEquals("¿Ya te cayó la quincena?", avisos.activeNotifications.single().notification.extras.getString("android.title"))
        avisos.cancelAll()
        a("2027-01-01T09:00", "[]")
        a("2027-01-02T09:00")
        assertEquals(2, avisos.activeNotifications.size)
    }

    @Test
    fun `un enlace siempre pide confirmar y luego carga la pagina`() {
        val i = Intent(Intent.ACTION_VIEW, Uri.parse("midinero://vincular?enlace=" + Uri.encode("${v.base}/#$clave")))
        val a = Robolectric.buildActivity(MainActivity::class.java, i).setup().get()
        assertNull(Ajustes(c).vinculo)
        ShadowAlertDialog.getLatestAlertDialog().getButton(-1).performClick()
        shadowOf(android.os.Looper.getMainLooper()).idle()
        assertEquals(v, Ajustes(c).vinculo)
        assertNotNull(c.getSystemService(JobScheduler::class.java).getPendingJob(1))
        val web = (a.findViewById<android.view.ViewGroup>(android.R.id.content).getChildAt(0) as android.view.ViewGroup).getChildAt(0)
        assertEquals("${v.base}/#$clave", shadowOf(web as android.webkit.WebView).lastLoadedUrl)
    }
}
