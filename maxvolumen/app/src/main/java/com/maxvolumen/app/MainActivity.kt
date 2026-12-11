package com.maxvolumen.app

import android.Manifest
import android.annotation.SuppressLint
import android.app.Activity
import android.content.ComponentName
import android.content.Intent
import android.content.pm.PackageManager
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

    private val quickButtons = mutableListOf<Pair<Int, TextView>>()
    private val presetButtons = mutableListOf<Pair<String, TextView>>()
    private val bandSeeks = arrayOfNulls<SeekBar>(Prefs.BAND_HZ.size)
    private val bandValues = arrayOfNulls<TextView>(Prefs.BAND_HZ.size)
    private var applyingPreset = false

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

        setupMaster()
        setupBoost()
        setupTurbo()
        setupEffects()
        setupEqualizer()
        setupKeepAlive()
        askNotificationPermission()
    }

    override fun onResume() {
        super.onResume()
        // Si estaba encendido pero el sistema lo cerró, lo revivimos al abrir la app.
        if (prefs.enabled && !BoostService.running) startBoost()
        syncFromPrefs()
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
                if (fromUser) prefs.bass = progress * 10
            }
        })
        virtSeek.setOnSeekBarChangeListener(object : SimpleSeek() {
            override fun onProgressChanged(sb: SeekBar, progress: Int, fromUser: Boolean) {
                virtValue.text = "$progress%"
                if (fromUser) prefs.virtualizer = progress * 10
            }
        })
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
            val header = LinearLayout(this).apply {
                orientation = LinearLayout.HORIZONTAL
                setPadding(0, dp(10), 0, 0)
            }
            val label = TextView(this).apply {
                text = Prefs.BAND_LABELS[i]
                setTextColor(getColor(R.color.text))
                textSize = 14f
                layoutParams = LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f)
            }
            val value = TextView(this).apply {
                setTextColor(getColor(R.color.text_dim))
                textSize = 14f
            }
            header.addView(label)
            header.addView(value)

            val seek = SeekBar(this).apply {
                max = Prefs.EQ_MAX_DB * 2
                setPadding(dp(16), dp(8), dp(16), dp(8))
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
                        }
                    }
                })
            }
            container.addView(header)
            container.addView(seek)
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
        boostSeek.progress = prefs.boostPercent - Prefs.MIN_BOOST
        boostValue.text = "${prefs.boostPercent}%"
        highlightQuick(prefs.boostPercent)
        bassSeek.progress = prefs.bass / 10
        bassValue.text = "${prefs.bass / 10}%"
        virtSeek.progress = prefs.virtualizer / 10
        virtValue.text = "${prefs.virtualizer / 10}%"
        eqSwitch.isChecked = prefs.eqEnabled
        turboSwitch.isChecked = prefs.turbo && Build.VERSION.SDK_INT >= 28
        bootSwitch.isChecked = prefs.startOnBoot
        applyingPreset = true
        for (i in Prefs.BAND_HZ.indices) bandSeeks[i]?.progress = prefs.band(i) + Prefs.EQ_MAX_DB
        applyingPreset = false
        highlightPreset()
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
