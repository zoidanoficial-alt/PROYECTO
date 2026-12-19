package com.maxvolumen.app

import android.Manifest
import android.annotation.SuppressLint
import android.app.Activity
import android.content.ComponentName
import android.content.Intent
import android.content.pm.PackageManager
import android.media.AudioManager
import android.media.Spatializer
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.os.PowerManager
import android.provider.Settings
import android.view.Gravity
import android.view.View
import android.widget.Button
import android.widget.LinearLayout
import android.widget.SeekBar
import android.widget.Switch
import android.widget.TextView
import android.widget.Toast

@SuppressLint("UseSwitchCompatOrMaterialCode")
class MainActivity : Activity() {

    private lateinit var prefs: Prefs
    private val handler = Handler(Looper.getMainLooper())

    private lateinit var masterSwitch: Switch
    private lateinit var statusText: TextView
    private lateinit var boostValue: TextView
    private lateinit var boostSeek: SeekBar
    private lateinit var bassSeek: SeekBar
    private lateinit var bassValue: TextView
    private lateinit var virtSeek: SeekBar
    private lateinit var virtValue: TextView
    private lateinit var eqSwitch: Switch
    private lateinit var bootSwitch: Switch
    private lateinit var btnBattery: Button
    private lateinit var turboSwitch: Switch
    private lateinit var binauralSwitch: Switch
    private lateinit var compSeek: SeekBar
    private lateinit var compValue: TextView
    private val styleButtons = mutableListOf<Pair<String, TextView>>()
    private val headphoneButtons = mutableListOf<Pair<String, TextView>>()

    private val quickButtons = mutableListOf<Pair<Int, TextView>>()
    private val presetButtons = mutableListOf<Pair<String, TextView>>()
    private val bandSeeks = arrayOfNulls<SeekBar>(Prefs.BAND_HZ.size)
    private val bandValues = arrayOfNulls<TextView>(Prefs.BAND_HZ.size)
    private var applyingPreset = false
    private var syncing = false

    private val statusTick = object : Runnable {
        override fun run() {
            refreshStatus()
            handler.postDelayed(this, 1000)
        }
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContentView(R.layout.activity_main)
        prefs = Prefs(this)

        masterSwitch = findViewById(R.id.masterSwitch)
        statusText = findViewById(R.id.statusText)
        boostValue = findViewById(R.id.boostValue)
        boostSeek = findViewById(R.id.boostSeek)
        bassSeek = findViewById(R.id.bassSeek)
        bassValue = findViewById(R.id.bassValue)
        virtSeek = findViewById(R.id.virtSeek)
        virtValue = findViewById(R.id.virtValue)
        eqSwitch = findViewById(R.id.eqSwitch)
        bootSwitch = findViewById(R.id.bootSwitch)
        btnBattery = findViewById(R.id.btnBattery)
        turboSwitch = findViewById(R.id.turboSwitch)
        binauralSwitch = findViewById(R.id.binauralSwitch)
        compSeek = findViewById(R.id.compSeek)
        compValue = findViewById(R.id.compValue)

        setupMaster()
        setupBoost()
        setupTurbo()
        setupStyles()
        setupHeadphones()
        setupEffects()
        setupSpatial()
        setupEqualizer()
        setupKeepAlive()
        askNotificationPermission()
    }

    override fun onResume() {
        super.onResume()
        // Si estaba encendido pero el sistema lo cerró, lo revivimos al abrir la app.
        if (prefs.enabled && !BoostService.running) startBoost()
        syncFromPrefs()
        refreshSpatial()
        handler.post(statusTick)
    }

    override fun onPause() {
        handler.removeCallbacks(statusTick)
        super.onPause()
    }

    // ---------- Encendido ----------

    private fun setupMaster() {
        masterSwitch.setOnCheckedChangeListener { _, checked ->
            if (checked) {
                prefs.enabled = true
                startBoost()
            } else {
                BoostService.stop(this)
            }
            refreshStatus()
        }
    }

    private fun startBoost() {
        try {
            BoostService.start(this)
        } catch (t: Throwable) {
            Toast.makeText(this, "No se pudo iniciar: ${t.message}", Toast.LENGTH_LONG).show()
        }
    }

    private fun refreshStatus() {
        val on = prefs.enabled
        if (masterSwitch.isChecked != on) {
            masterSwitch.setOnCheckedChangeListener(null)
            masterSwitch.isChecked = on
            setupMaster()
        }
        statusText.text = when {
            !on -> "Apagado. Actívalo para subir el volumen de todo el teléfono."
            !BoostService.running -> "Encendiendo…"
            else -> BoostService.status
        }
        statusText.setTextColor(getColor(if (on && BoostService.running) R.color.ok else R.color.text_dim))
        if (BoostService.status.startsWith("⚠")) statusText.setTextColor(getColor(R.color.accent))
        boostValue.alpha = if (on) 1f else 0.4f
        refreshBatteryButton()
        refreshCapabilities()
    }

    /** Avisa qué partes no soporta este teléfono (se sabe al encender el potenciador). */
    private fun refreshCapabilities() {
        val compHint = findViewById<TextView>(R.id.compHint)
        if (BoostService.advancedEq == false) {
            compSeek.isEnabled = false
            compHint.text = "Tu teléfono no permite el compresor ni el EQ de 10 bandas; el ecualizador se adapta a las 5 bandas básicas."
        } else {
            compSeek.isEnabled = true
            compHint.text = "Aprieta graves, medios y agudos por separado: suena más lleno y con más golpe, tipo cine."
        }
        val binHint = findViewById<TextView>(R.id.binauralHint)
        binHint.text = when (BoostService.binauralSupported) {
            false -> "Tu teléfono no tiene modo binaural; se usa el 3D automático"
            true -> "El 3D se calcula para audífonos, no para bocinas"
            null -> "El 3D se calcula para audífonos, no para bocinas"
        }
    }

    // ---------- Volumen ----------

    private fun setupBoost() {
        boostSeek.setOnSeekBarChangeListener(object : SimpleSeek() {
            override fun onProgressChanged(sb: SeekBar, progress: Int, fromUser: Boolean) {
                val pct = Prefs.MIN_BOOST + progress
                boostValue.text = "$pct%"
                highlightQuick(pct)
                if (fromUser) prefs.boostPercent = pct
            }
        })

        val row = findViewById<LinearLayout>(R.id.quickBoostRow)
        listOf(100, 200, 300, 400, 500).forEachIndexed { i, pct ->
            val b = chip("$pct%")
            val lp = LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f)
            if (i > 0) lp.marginStart = dp(6)
            b.layoutParams = lp
            b.gravity = Gravity.CENTER
            b.setOnClickListener {
                prefs.boostPercent = pct
                boostSeek.progress = pct - Prefs.MIN_BOOST
            }
            row.addView(b)
            quickButtons += pct to b
        }
    }

    private fun setupTurbo() {
        if (Build.VERSION.SDK_INT < 28) {
            turboSwitch.isEnabled = false
            findViewById<TextView>(R.id.turboHint).text = "Requiere Android 9 o superior"
        }
        turboSwitch.setOnCheckedChangeListener { _, checked -> prefs.turbo = checked }
    }

    private fun highlightQuick(pct: Int) {
        quickButtons.forEach { (v, b) -> b.isSelected = v == pct }
    }

    // ---------- Graves / 3D ----------

    private fun setupEffects() {
        bassSeek.setOnSeekBarChangeListener(object : SimpleSeek() {
            override fun onProgressChanged(sb: SeekBar, progress: Int, fromUser: Boolean) {
                bassValue.text = "$progress%"
                if (fromUser) {
                    prefs.bass = progress * 10
                    customStyle()
                }
            }
        })
        virtSeek.setOnSeekBarChangeListener(object : SimpleSeek() {
            override fun onProgressChanged(sb: SeekBar, progress: Int, fromUser: Boolean) {
                virtValue.text = "$progress%"
                if (fromUser) {
                    prefs.virtualizer = progress * 10
                    customStyle()
                }
            }
        })
        compSeek.setOnSeekBarChangeListener(object : SimpleSeek() {
            override fun onProgressChanged(sb: SeekBar, progress: Int, fromUser: Boolean) {
                compValue.text = "$progress%"
                if (fromUser) {
                    prefs.compressor = progress
                    customStyle()
                }
            }
        })
        binauralSwitch.setOnCheckedChangeListener { _, checked ->
            if (syncing) return@setOnCheckedChangeListener
            prefs.binaural = checked
            // El modo binaural vive dentro del envolvente: si estaba en 0, lo prendemos.
            if (checked && prefs.virtualizer == 0) {
                prefs.virtualizer = 700
                virtSeek.progress = 70
            }
            customStyle()
        }
    }

    // ---------- Estilos ----------

    private fun setupStyles() {
        val row = findViewById<LinearLayout>(R.id.styleRow)
        Prefs.STYLES.keys.forEachIndexed { i, name ->
            val b = chip(name)
            val lp = LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.WRAP_CONTENT, LinearLayout.LayoutParams.WRAP_CONTENT
            )
            if (i > 0) lp.marginStart = dp(6)
            b.layoutParams = lp
            b.setOnClickListener {
                prefs.applyStyle(name)
                syncFromPrefs()
            }
            row.addView(b)
            styleButtons += name to b
        }
    }

    private fun customStyle() {
        if (prefs.styleName.isNotEmpty()) {
            prefs.styleName = ""
            highlightStyle()
        }
    }

    private fun highlightStyle() {
        val current = prefs.styleName
        styleButtons.forEach { (n, b) -> b.isSelected = n == current }
    }

    // ---------- Mis audífonos ----------

    private fun setupHeadphones() {
        val row = findViewById<LinearLayout>(R.id.headphoneRow)
        val options = listOf("" to "Ninguno") + Headphones.PROFILES.keys.map { it to it }
        options.forEachIndexed { i, (key, label) ->
            val b = chip(label)
            val lp = LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.WRAP_CONTENT, LinearLayout.LayoutParams.WRAP_CONTENT
            )
            if (i > 0) lp.marginStart = dp(6)
            b.layoutParams = lp
            b.setOnClickListener {
                prefs.headphone = key
                refreshHeadphones()
            }
            row.addView(b)
            headphoneButtons += key to b
        }
        findViewById<Button>(R.id.btnHifi).setOnClickListener {
            prefs.applyStyle(Prefs.HIFI)
            syncFromPrefs()
            Toast.makeText(
                this,
                "Hi-Fi: sin efectos ni Turbo. Para lo más fiel deja el volumen entre 100% y 150%.",
                Toast.LENGTH_LONG,
            ).show()
        }
    }

    private fun refreshHeadphones() {
        val current = prefs.headphone
        headphoneButtons.forEach { (k, b) -> b.isSelected = k == current }
        val hp = prefs.headphoneProfile
        findViewById<TextView>(R.id.headphoneHint).text = if (hp == null) {
            "Sin corrección."
        } else {
            "✓ Corrección para ${hp.name} (${hp.source}, vía AutoEq). Úsalos con cable: así no se pierde calidad por Bluetooth."
        }
    }

    // ---------- Audio espacial del sistema ----------

    private fun setupSpatial() {
        findViewById<Button>(R.id.btnSpatial).setOnClickListener { openSpatialSettings() }
    }

    private fun refreshSpatial() {
        val t = findViewById<TextView>(R.id.spatialStatus)
        if (Build.VERSION.SDK_INT < 32) {
            t.text = "Tu Android no tiene audio espacial del sistema (llegó en Android 12L). Si tu teléfono trae Dolby Atmos, búscalo con el botón."
            return
        }
        val am = getSystemService(AudioManager::class.java)
        val sp = am.spatializer
        if (sp.immersiveAudioLevel == Spatializer.SPATIALIZER_IMMERSIVE_LEVEL_NONE) {
            t.text = "Tu teléfono no trae el audio espacial de Android. Si es Xiaomi, puede tener Dolby Atmos: ábrelo con el botón."
            return
        }
        val head = if (Build.VERSION.SDK_INT >= 33) {
            if (sp.isHeadTrackerAvailable) "sí (tus audífonos tienen sensor)" else "no con estos audífonos"
        } else "—"
        t.text = buildString {
            append("Compatible ✓\n")
            append("Activado: ").append(if (sp.isEnabled) "sí" else "no").append('\n')
            append("Con la salida actual: ").append(if (sp.isAvailable) "disponible" else "no disponible").append('\n')
            append("Sigue tu cabeza: ").append(head)
        }
    }

    private fun openSpatialSettings() {
        val candidates = listOf(
            ComponentName("com.miui.misound", "com.miui.misound.HeadsetSettingsActivity"),
            ComponentName("com.miui.misound", "com.miui.misound.dolby.DolbyEqualizerActivity"),
            ComponentName("com.dolby.daxappui", "com.dolby.daxappui.MainActivity"),
            ComponentName("com.samsung.android.setting.multisound", "com.samsung.android.setting.multisound.SoundQualityAndEffectsActivity"),
        )
        for (c in candidates) {
            try {
                startActivity(Intent().setComponent(c).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
                return
            } catch (_: Throwable) {
            }
        }
        try {
            startActivity(Intent(Settings.ACTION_SOUND_SETTINGS))
            Toast.makeText(this, "Busca «Audio espacial» o «Dolby Atmos»", Toast.LENGTH_LONG).show()
        } catch (_: Throwable) {
        }
    }

    // ---------- Ecualizador ----------

    private fun setupEqualizer() {
        eqSwitch.setOnCheckedChangeListener { _, checked -> prefs.eqEnabled = checked }

        val presetRow = findViewById<LinearLayout>(R.id.presetRow)
        Prefs.PRESETS.keys.forEachIndexed { i, name ->
            val b = chip(name)
            val lp = LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.WRAP_CONTENT, LinearLayout.LayoutParams.WRAP_CONTENT
            )
            if (i > 0) lp.marginStart = dp(6)
            b.layoutParams = lp
            b.setOnClickListener { applyPreset(name) }
            presetRow.addView(b)
            presetButtons += name to b
        }

        val container = findViewById<LinearLayout>(R.id.bandContainer)
        for (i in Prefs.BAND_HZ.indices) {
            // Una fila por banda: frecuencia | control | dB
            val header = LinearLayout(this).apply {
                orientation = LinearLayout.HORIZONTAL
                gravity = Gravity.CENTER_VERTICAL
                setPadding(0, dp(2), 0, dp(2))
            }
            val label = TextView(this).apply {
                text = Prefs.BAND_LABELS[i]
                setTextColor(getColor(R.color.text))
                textSize = 13f
                layoutParams = LinearLayout.LayoutParams(dp(38), LinearLayout.LayoutParams.WRAP_CONTENT)
            }
            val value = TextView(this).apply {
                setTextColor(getColor(R.color.text_dim))
                textSize = 13f
                gravity = Gravity.END
                layoutParams = LinearLayout.LayoutParams(dp(50), LinearLayout.LayoutParams.WRAP_CONTENT)
            }

            val seek = SeekBar(this).apply {
                max = Prefs.EQ_MAX_DB * 2
                layoutParams = LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f)
                setPadding(dp(12), dp(10), dp(12), dp(10))
                setOnSeekBarChangeListener(object : SimpleSeek() {
                    override fun onProgressChanged(sb: SeekBar, progress: Int, fromUser: Boolean) {
                        val db = progress - Prefs.EQ_MAX_DB
                        value.text = (if (db > 0) "+" else "") + "$db dB"
                        if (fromUser && !applyingPreset) {
                            if (!prefs.eqEnabled) {
                                prefs.eqEnabled = true
                                eqSwitch.isChecked = true
                            }
                            prefs.setBand(i, db)
                            prefs.presetName = "Personalizado"
                            highlightPreset()
                            customStyle()
                        }
                    }
                })
            }
            header.addView(label)
            header.addView(seek)
            header.addView(value)
            container.addView(header)
            bandSeeks[i] = seek
            bandValues[i] = value
        }
    }

    private fun applyPreset(name: String) {
        val values = Prefs.PRESETS[name] ?: return
        applyingPreset = true
        prefs.presetName = name
        prefs.setBands(values)
        if (!prefs.eqEnabled) {
            prefs.eqEnabled = true
            eqSwitch.isChecked = true
        }
        values.forEachIndexed { i, db -> bandSeeks[i]?.progress = db + Prefs.EQ_MAX_DB }
        applyingPreset = false
        highlightPreset()
        customStyle()
    }

    private fun highlightPreset() {
        val current = prefs.presetName
        presetButtons.forEach { (n, b) -> b.isSelected = n == current }
    }

    // ---------- Que no se apague ----------

    private fun setupKeepAlive() {
        btnBattery.setOnClickListener {
            if (isIgnoringBattery()) {
                openBatterySettings()
            } else {
                try {
                    @SuppressLint("BatteryLife")
                    val i = Intent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS)
                        .setData(Uri.parse("package:$packageName"))
                    startActivity(i)
                } catch (_: Throwable) {
                    openBatterySettings()
                }
            }
        }
        findViewById<Button>(R.id.btnAutostart).setOnClickListener { openAutostart() }
        findViewById<Button>(R.id.btnAppSettings).setOnClickListener { openAppDetails() }
        bootSwitch.setOnCheckedChangeListener { _, checked -> prefs.startOnBoot = checked }
    }

    private fun isIgnoringBattery(): Boolean {
        val pm = getSystemService(PowerManager::class.java)
        return pm.isIgnoringBatteryOptimizations(packageName)
    }

    private fun refreshBatteryButton() {
        btnBattery.text = if (isIgnoringBattery()) "1. ✓ Ahorro de batería desactivado"
        else "1. Quitar ahorro de batería"
    }

    private fun openBatterySettings() {
        try {
            startActivity(Intent(Settings.ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS))
        } catch (_: Throwable) {
            openAppDetails()
        }
    }

    private fun openAutostart() {
        val candidates = listOf(
            ComponentName("com.miui.securitycenter", "com.miui.permcenter.autostart.AutoStartManagementActivity"),
            ComponentName("com.miui.securitycenter", "com.miui.powercenter.PowerSettings"),
            ComponentName("com.coloros.safecenter", "com.coloros.safecenter.permission.startup.StartupAppListActivity"),
            ComponentName("com.oppo.safe", "com.oppo.safe.permission.startup.StartupAppListActivity"),
            ComponentName("com.vivo.permissionmanager", "com.vivo.permissionmanager.activity.BgStartUpManagerActivity"),
            ComponentName("com.huawei.systemmanager", "com.huawei.systemmanager.startupmgr.ui.StartupNormalAppListActivity"),
            ComponentName("com.samsung.android.lool", "com.samsung.android.sm.battery.ui.BatteryActivity"),
        )
        for (c in candidates) {
            try {
                startActivity(Intent().setComponent(c).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
                Toast.makeText(this, "Busca «MaxVolumen» y actívalo", Toast.LENGTH_LONG).show()
                return
            } catch (_: Throwable) {
            }
        }
        Toast.makeText(this, "Activa «Inicio automático» y batería «Sin restricciones»", Toast.LENGTH_LONG).show()
        openAppDetails()
    }

    private fun openAppDetails() {
        try {
            startActivity(
                Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS).setData(Uri.parse("package:$packageName"))
            )
        } catch (_: Throwable) {
        }
    }

    private fun askNotificationPermission() {
        if (Build.VERSION.SDK_INT >= 33 &&
            checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED
        ) {
            requestPermissions(arrayOf(Manifest.permission.POST_NOTIFICATIONS), 1)
        }
    }

    // ---------- Utilidades ----------

    private fun syncFromPrefs() {
        syncing = true
        boostSeek.progress = prefs.boostPercent - Prefs.MIN_BOOST
        boostValue.text = "${prefs.boostPercent}%"
        highlightQuick(prefs.boostPercent)
        bassSeek.progress = prefs.bass / 10
        bassValue.text = "${prefs.bass / 10}%"
        virtSeek.progress = prefs.virtualizer / 10
        virtValue.text = "${prefs.virtualizer / 10}%"
        eqSwitch.isChecked = prefs.eqEnabled
        turboSwitch.isChecked = prefs.turbo && Build.VERSION.SDK_INT >= 28
        binauralSwitch.isChecked = prefs.binaural
        compSeek.progress = prefs.compressor
        compValue.text = "${prefs.compressor}%"
        bootSwitch.isChecked = prefs.startOnBoot
        applyingPreset = true
        for (i in Prefs.BAND_HZ.indices) bandSeeks[i]?.progress = prefs.band(i) + Prefs.EQ_MAX_DB
        applyingPreset = false
        highlightPreset()
        highlightStyle()
        refreshHeadphones()
        syncing = false
        refreshStatus()
    }

    private fun chip(label: String): TextView = TextView(this).apply {
        text = label
        textSize = 14f
        setTextColor(getColor(R.color.text))
        setBackgroundResource(R.drawable.chip_bg)
        setPadding(dp(14), dp(10), dp(14), dp(10))
        isClickable = true
        isFocusable = true
        textAlignment = View.TEXT_ALIGNMENT_CENTER
    }

    private fun dp(v: Int): Int = (v * resources.displayMetrics.density).toInt()

    private abstract class SimpleSeek : SeekBar.OnSeekBarChangeListener {
        override fun onStartTrackingTouch(sb: SeekBar) {}
        override fun onStopTrackingTouch(sb: SeekBar) {}
    }
}
