package com.mimensajero.puente

import android.annotation.SuppressLint
import android.app.Activity
import android.app.AlertDialog
import android.content.ActivityNotFoundException
import android.content.Intent
import android.net.Uri
import android.os.Bundle
import android.os.PowerManager
import android.provider.Settings
import android.text.InputType
import android.view.View
import android.widget.Button
import android.widget.EditText
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.Switch
import android.widget.TextView
import android.widget.Toast
import androidx.core.app.NotificationManagerCompat

class MainActivity : Activity() {
    private lateinit var estado: TextView
    private lateinit var permiso: Button
    private lateinit var restringido: Button
    private lateinit var bateria: Button
    private lateinit var diagnostico: TextView
    private lateinit var enlaceTexto: EditText
    private val ajustes by lazy { Ajustes(this) }
    private val enlace get() = (application as App).enlace

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        val margen = (20 * resources.displayMetrics.density).toInt()
        val columna = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(margen, margen, margen, margen)
        }
        fun <V : View> poner(v: V): V {
            columna.addView(
                v,
                LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT)
                    .apply { bottomMargin = margen / 2 },
            )
            return v
        }
        fun texto(t: String, sp: Float = 16f) = poner(TextView(this).apply { text = t; textSize = sp })
        fun boton(t: String, f: () -> Unit) = poner(Button(this).apply { text = t; isAllCaps = false; setOnClickListener { f() } })

        estado = texto("", 20f)
        texto("1. Permiso para leer notificaciones", 18f)
        permiso = boton("") { abrir(Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS)) }
        restringido = boton("¿Sale bloqueado? Abrir información de la app") {
            abrir(Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:$packageName")))
            Toast.makeText(this, "Toca ⋮ y luego \"Permitir ajustes restringidos\"", Toast.LENGTH_LONG).show()
        }
        texto("2. Que Android no la cierre", 18f)
        bateria = boton("") { pedirBateria() }
        texto("3. Vincular con el relevo", 18f)
        enlaceTexto = poner(EditText(this).apply {
            hint = "Escanea el QR o pega aquí el enlace"
            inputType = InputType.TYPE_CLASS_TEXT or InputType.TYPE_TEXT_VARIATION_URI
        })
        boton("Vincular") { vincular(enlaceTexto.text.toString()) }
        texto("Opciones", 18f)
        poner(Switch(this).apply {
            text = "Leer también los grupos"
            textSize = 16f
            isChecked = ajustes.grupos
            setOnCheckedChangeListener { _, v -> ajustes.grupos = v }
        })
        texto("Los mensajes que lleguen a tus notificaciones de WhatsApp se envían a tu relevo, y Alexa los lee cuando se lo pides.", 14f)

        texto("Diagnóstico", 18f)
        diagnostico = texto("", 14f)

        setContentView(ScrollView(this).apply { fitsSystemWindows = true; addView(columna) })
        if (savedInstanceState == null) atender(intent)
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        atender(intent)
    }

    private fun atender(intent: Intent?) {
        if (intent?.action == Intent.ACTION_VIEW) intent.dataString?.let(::vincular)
    }

    override fun onResume() {
        super.onResume()
        enlace.alCambiar = { runOnUiThread(::pintar) }
        Diagnostico.alCambiar = { runOnUiThread(::pintar) }
        enlace.revisar()
        pintar()
    }

    override fun onPause() {
        enlace.alCambiar = null
        Diagnostico.alCambiar = null
        super.onPause()
    }

    private fun conPermiso() = packageName in NotificationManagerCompat.getEnabledListenerPackages(this)

    private fun sinAhorro() = getSystemService(PowerManager::class.java).isIgnoringBatteryOptimizations(packageName)

    private fun pintar() {
        val v = ajustes.vinculo
        estado.text = when {
            v == null -> "Sin vincular"
            !conPermiso() -> "Falta el permiso de notificaciones"
            else -> when (enlace.estado) {
                Enlace.Estado.CONECTADO -> "✅ Conectado a ${v.servidor}"
                Enlace.Estado.CONECTANDO -> "Conectando…"
                Enlace.Estado.RECHAZADO -> "El relevo rechazó la clave. Vincula otra vez."
                else -> "Sin conexión. Reintentando…"
            }
        }
        diagnostico.text = Diagnostico.texto()
        permiso.text = if (conPermiso()) "✅ Permiso concedido" else "Dar permiso"
        restringido.visibility = if (conPermiso()) View.GONE else View.VISIBLE
        bateria.text = if (sinAhorro()) "✅ Sin ahorro de batería" else "Quitar ahorro de batería"
    }

    @SuppressLint("BatteryLife")
    private fun pedirBateria() {
        if (sinAhorro()) return
        abrir(Intent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS, Uri.parse("package:$packageName")))
    }

    private fun abrir(intent: Intent) {
        try {
            startActivity(intent)
        } catch (_: ActivityNotFoundException) {
            Toast.makeText(this, "Búscalo en los ajustes de Android", Toast.LENGTH_LONG).show()
        }
    }

    /** Siempre confirma: cualquier página podría abrir la app con un enlace ajeno. */
    private fun vincular(texto: String) {
        val v = Vinculo.leer(texto)
        if (v == null) {
            Toast.makeText(this, "Ese enlace no es válido", Toast.LENGTH_LONG).show()
            return
        }
        AlertDialog.Builder(this)
            .setTitle("¿Vincular con este relevo?")
            .setMessage("${v.servidor}\n\nRecibirá tus mensajes de WhatsApp y podrá responder por ti. Acepta solo si es el tuyo.")
            .setPositiveButton("Vincular") { _, _ ->
                ajustes.vinculo = v
                enlaceTexto.setText("")
                enlace.reiniciar()
                pintar()
            }
            .setNegativeButton("Cancelar", null)
            .show()
    }
}
