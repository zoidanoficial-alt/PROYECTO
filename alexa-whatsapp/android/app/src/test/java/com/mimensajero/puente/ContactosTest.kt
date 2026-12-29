package com.mimensajero.puente

import android.Manifest
import android.app.Application
import android.app.NotificationManager
import android.content.ContentProvider
import android.content.ContentValues
import android.content.pm.PackageInfo
import android.database.MatrixCursor
import android.net.Uri
import android.provider.ContactsContract
import org.junit.Assert.*
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.Robolectric
import org.robolectric.RobolectricTestRunner
import org.robolectric.RuntimeEnvironment
import org.robolectric.Shadows.shadowOf
import org.robolectric.annotation.Config

@RunWith(RobolectricTestRunner::class)
@Config(sdk = [28, 35], application = App::class)
class ContactosTest {
    private val app: Application = RuntimeEnvironment.getApplication()

    class Agenda : ContentProvider() {
        var whatsapp = listOf<Array<String?>>()
        var telefonos = listOf<Array<String?>>()
        override fun onCreate() = true
        override fun query(uri: Uri, p: Array<String>?, s: String?, a: Array<String>?, o: String?) =
            MatrixCursor(p!!).also { c -> (if ("phones" in uri.path!!) telefonos else whatsapp).forEach(c::addRow) }
        override fun getType(uri: Uri): String? = null
        override fun insert(uri: Uri, v: ContentValues?): Uri? = null
        override fun delete(uri: Uri, s: String?, a: Array<String>?) = 0
        override fun update(uri: Uri, v: ContentValues?, s: String?, a: Array<String>?) = 0
    }

    private val agenda = Robolectric.setupContentProvider(Agenda::class.java, ContactsContract.AUTHORITY)
    private fun permitir() = shadowOf(app).grantPermissions(Manifest.permission.READ_CONTACTS)

    @Test fun `busca por nombre completo, palabra o parecido`() {
        permitir()
        agenda.whatsapp = listOf(
            arrayOf("9", "Amor Gaby de Mi Vida ❤️", "5215512345678@s.whatsapp.net"),
            arrayOf("4", "Dany Hijo", "5215500000000@s.whatsapp.net"),
            arrayOf("5", "Raro", "123@lid"),
        )
        val c = Contactos(app)
        for (d in listOf("amor gaby de mi vida", "Gaby", "Gabi", "a Gaby")) assertEquals(d, listOf("9"), c.buscar(d).map { it.id })
        assertEquals("5215512345678", c.porId("9")!!.numero)
        assertEquals(listOf("4"), c.buscar("Dani").map { it.id })
        assertTrue(c.buscar("mamá").isEmpty() && c.buscar("Raro").isEmpty())
    }

    @Test fun `sin datos de WhatsApp usa el numero con lada del pais`() {
        permitir()
        shadowOf(app.getSystemService(android.telephony.TelephonyManager::class.java)).setSimCountryIso("mx")
        agenda.telefonos = listOf(arrayOf("1", "Ana", null, "55 1234 5678"), arrayOf("2", "Ana", "+525512345678", "x"))
        assertEquals(listOf("525512345678"), Contactos(app).buscar("ana").map { it.numero })
    }

    @Test fun `sin permiso no mira la agenda`() {
        agenda.whatsapp = listOf(arrayOf("9", "Ana", "5215512345678@s.whatsapp.net"))
        assertTrue(Contactos(app).buscar("Ana").isEmpty())
        assertNull(Contactos(app).porId("9"))
    }

    @Test fun `el aviso abre WhatsApp con el texto intacto`() {
        val c = Contacto("9", "Ana", "5215512345678")
        assertEquals("sin_whatsapp", Borrador.avisar(app, c, "x"))
        shadowOf(app.packageManager).installPackage(PackageInfo().apply { packageName = "com.whatsapp" })
        val texto = "¿Vienes? 50% & más #1 + ñ"
        assertNull(Borrador.avisar(app, c, texto))
        val aviso = shadowOf(app.getSystemService(NotificationManager::class.java)).allNotifications.single()
        val i = shadowOf(aviso.contentIntent).savedIntent
        assertEquals("com.whatsapp", i.`package`)
        assertEquals("/5215512345678", i.data!!.path)
        assertEquals(texto, i.data!!.getQueryParameter("text"))
    }
}
