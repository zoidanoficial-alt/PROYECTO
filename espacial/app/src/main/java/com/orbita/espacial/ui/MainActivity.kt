package com.orbita.espacial.ui

import android.annotation.SuppressLint
import android.app.Activity
import android.content.Intent
import android.net.Uri
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.view.View
import android.widget.Button
import android.widget.LinearLayout
import android.widget.SeekBar
import android.widget.Switch
import android.widget.TextView
import android.widget.Toast
import com.orbita.espacial.R
import com.orbita.espacial.audio.AudioDecoder
import com.orbita.espacial.audio.DecodedTrack
import com.orbita.espacial.audio.NativeEngine
import com.orbita.espacial.headtracking.ManualHeadPose
import com.orbita.espacial.scene.AudioObject
import com.orbita.espacial.scene.SceneManager
import com.orbita.espacial.stems.StemKind
import java.io.File
import java.util.concurrent.Executors
import kotlin.math.exp
import kotlin.math.ln

@SuppressLint("UseSwitchCompatOrMaterialCode", "SetTextI18n")
class MainActivity : Activity() {

    private val scene = SceneManager()
    private val headPose = ManualHeadPose()
    private val io = Executors.newSingleThreadExecutor()
    private val ui = Handler(Looper.getMainLooper())

    private lateinit var sceneView: SceneView
    private lateinit var songTitle: TextView
    private lateinit var progressText: TextView
    private lateinit var seek: SeekBar
    private lateinit var timeNow: TextView
    private lateinit var timeTotal: TextView
    private lateinit var btnPlay: Button
    private lateinit var abOriginal: TextView
    private lateinit var abSpatial: TextView
    private lateinit var objName: TextView
    private lateinit var objDist: SeekBar
    private lateinit var objElev: SeekBar
    private lateinit var objGain: SeekBar
    private lateinit var objSend: SeekBar
    private lateinit var btnMute: TextView
    private lateinit var btnSolo: TextView
    private lateinit var statusText: TextView
    private lateinit var presetRow: LinearLayout

    private var sampleRate = 44100
    private var hrtfPath = ""
    private var busy = false
    private var syncingUi = false
    private var userSeeking = false

    private val tick = object : Runnable {
        override fun run() {
            refreshTransport()
            ui.postDelayed(this, 100)
        }
    }
    private val statusTick = object : Runnable {
        override fun run() {
            if (scene.engineReady) statusText.text = NativeEngine.nativeStatus()
            ui.postDelayed(this, 1000)
        }
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContentView(R.layout.activity_main)
        bindViews()
        hrtfPath = installDefaultHrtf().absolutePath
        setupTransport()
        setupObjectPanel()
        setupAcoustics()
        headPose.start { q ->
            scene.head = q
        }
        sceneView.scene = scene
        sceneView.onSelect = { select(it) }
        sceneView.onMove = { o ->
            scene.push(o)
            if (o === sceneView.selected) syncObjectPanel()
        }
        updateObjectPanel()
        statusText.text = "HRTF de fábrica: MIT KEMAR. Importa una canción (MP3, M4A, FLAC, WAV) o varios stems."
    }

    override fun onResume() {
        super.onResume()
        ui.post(tick)
        ui.post(statusTick)
    }

    override fun onPause() {
        ui.removeCallbacks(tick)
        ui.removeCallbacks(statusTick)
        super.onPause()
    }

    override fun onDestroy() {
        if (isFinishing) {
            NativeEngine.nativeRelease()
            io.shutdown()
        }
        super.onDestroy()
    }

    private fun <T : View> v(id: Int): T = findViewById(id)

    private fun bindViews() {
        sceneView = v(R.id.sceneView)
        songTitle = v(R.id.songTitle)
        progressText = v(R.id.progressText)
        seek = v(R.id.seek)
        timeNow = v(R.id.timeNow)
        timeTotal = v(R.id.timeTotal)
        btnPlay = v(R.id.btnPlay)
        abOriginal = v(R.id.abOriginal)
        abSpatial = v(R.id.abSpatial)
        objName = v(R.id.objName)
        objDist = v(R.id.objDist)
        objElev = v(R.id.objElev)
        objGain = v(R.id.objGain)
        objSend = v(R.id.objSend)
        btnMute = v(R.id.btnMute)
        btnSolo = v(R.id.btnSolo)
        statusText = v(R.id.status)
        presetRow = v(R.id.presetRow)

        v<Button>(R.id.btnSong).setOnClickListener { pick(REQ_SONG, multiple = false, mime = "audio/*") }
        v<Button>(R.id.btnStems).setOnClickListener { pick(REQ_STEMS, multiple = true, mime = "audio/*") }
        v<Button>(R.id.btnHrtf).setOnClickListener { pick(REQ_HRTF, multiple = false, mime = "*/*") }
    }

    // ------------------------------------------------------------ importar

    private fun pick(req: Int, multiple: Boolean, mime: String) {
        if (busy) return
        val i = Intent(Intent.ACTION_OPEN_DOCUMENT).apply {
            addCategory(Intent.CATEGORY_OPENABLE)
            type = mime
            putExtra(Intent.EXTRA_ALLOW_MULTIPLE, multiple)
        }
        try {
            startActivityForResult(i, req)
        } catch (e: Exception) {
            toast("No hay selector de archivos: ${e.message}")
        }
    }

    @Deprecated("Deprecated in Java")
    override fun onActivityResult(requestCode: Int, resultCode: Int, data: Intent?) {
        super.onActivityResult(requestCode, resultCode, data)
        if (resultCode != RESULT_OK || data == null) return
        val uris = mutableListOf<Uri>()
        data.clipData?.let { c -> for (k in 0 until c.itemCount) uris += c.getItemAt(k).uri }
        if (uris.isEmpty()) data.data?.let { uris += it }
        if (uris.isEmpty()) return
        when (requestCode) {
            REQ_SONG -> importAudio(uris.take(1), stems = false)
            REQ_STEMS -> importAudio(uris.take(SceneManager.MAX_OBJECTS), stems = true)
            REQ_HRTF -> importHrtf(uris.first())
        }
    }

    private fun importAudio(uris: List<Uri>, stems: Boolean) {
        busy = true
        if (scene.engineReady) NativeEngine.nativePause()
        progressText.visibility = View.VISIBLE
        progressText.text = "Decodificando…"
        io.execute {
            try {
                val dir = File(cacheDir, "pcm").apply { mkdirs() }
                dir.listFiles()?.forEach { it.delete() }
                val stamp = System.currentTimeMillis()
                val tracks = mutableListOf<DecodedTrack>()
                uris.forEachIndexed { i, uri ->
                    val out = File(dir, "t${stamp}_$i.pcm")
                    tracks += AudioDecoder.decode(this, uri, out) { p ->
                        ui.post { progressText.text = "Decodificando ${i + 1}/${uris.size}… ${(p * 100).toInt()}%" }
                    }
                }
                val rate = tracks.first().sampleRate
                if (tracks.any { it.sampleRate != rate }) {
                    throw IllegalStateException("Los stems deben tener la misma frecuencia de muestreo (${tracks.joinToString { "${it.sampleRate}" }})")
                }
                ui.post { onDecoded(tracks, stems) }
            } catch (e: Exception) {
                ui.post {
                    busy = false
                    progressText.text = "Error: ${e.message}"
                }
            }
        }
    }

    private fun onDecoded(tracks: List<DecodedTrack>, stems: Boolean) {
        sampleRate = tracks.first().sampleRate
        val err = NativeEngine.nativeLoad(tracks.map { it.file.absolutePath }.toTypedArray(), sampleRate, hrtfPath)
        busy = false
        if (err.isNotEmpty()) {
            progressText.text = "Error: $err"
            scene.engineReady = false
            return
        }
        progressText.visibility = View.GONE
        scene.engineReady = true
        if (stems) {
            scene.setupStems(tracks.map { it.name to StemKind.guess(it.name) })
            songTitle.text = "${tracks.size} stems · ${tracks.joinToString(" · ") { it.name }}"
        } else {
            scene.setupSong(tracks.first().name)
            songTitle.text = tracks.first().name
        }
        scene.pushAll()
        scene.pushRoom()
        NativeEngine.nativeSetLevelMatch(v<Switch>(R.id.levelMatch).isChecked)
        setAb(spatial = true)
        buildPresets()
        v<View>(R.id.centerGroup).visibility = if (stems) View.GONE else View.VISIBLE
        select(scene.objects.firstOrNull())
        sceneView.invalidate()
        timeTotal.text = fmt(NativeEngine.nativeLength())
        NativeEngine.nativePlay()
    }

    private fun installDefaultHrtf(): File {
        val dir = File(filesDir, "hrtf").apply { mkdirs() }
        val f = File(dir, "MIT_KEMAR_normal_pinna.sofa")
        if (!f.exists() || f.length() == 0L) {
            assets.open("hrtf/MIT_KEMAR_normal_pinna.sofa").use { i -> f.outputStream().use { o -> i.copyTo(o) } }
        }
        return f
    }

    private fun importHrtf(uri: Uri) {
        val name = AudioDecoder.displayName(this, uri).replace(Regex("[^A-Za-z0-9_.-]"), "_")
        val f = File(File(filesDir, "hrtf"), "$name.sofa")
        try {
            contentResolver.openInputStream(uri)!!.use { i -> f.outputStream().use { o -> i.copyTo(o) } }
        } catch (e: Exception) {
            toast("No se pudo copiar: ${e.message}")
            return
        }
        if (!scene.engineReady) {
            hrtfPath = f.absolutePath
            toast("HRTF lista: se usará al importar la canción")
            return
        }
        val err = NativeEngine.nativeLoadHrtf(f.absolutePath)
        if (err.isEmpty()) {
            hrtfPath = f.absolutePath
            scene.pushAll()
            toast("HRTF cargada: $name")
        } else {
            f.delete()
            toast(err)
        }
    }

    // ------------------------------------------------------------ reproducción

    private fun setupTransport() {
        btnPlay.setOnClickListener {
            if (!scene.engineReady) return@setOnClickListener
            if (NativeEngine.nativeIsPlaying()) NativeEngine.nativePause() else NativeEngine.nativePlay()
            refreshTransport()
        }
        v<Button>(R.id.btnRestart).setOnClickListener {
            if (!scene.engineReady) return@setOnClickListener
            NativeEngine.nativeSeek(0)
            NativeEngine.nativePlay()
        }
        abOriginal.setOnClickListener { setAb(false) }
        abSpatial.setOnClickListener { setAb(true) }
        seek.setOnSeekBarChangeListener(object : SeekBar.OnSeekBarChangeListener {
            override fun onProgressChanged(sb: SeekBar, p: Int, fromUser: Boolean) {
                if (fromUser) timeNow.text = fmt(NativeEngine.nativeLength() * p / 1000)
            }

            override fun onStartTrackingTouch(sb: SeekBar) {
                userSeeking = true
            }

            override fun onStopTrackingTouch(sb: SeekBar) {
                userSeeking = false
                if (scene.engineReady) NativeEngine.nativeSeek(NativeEngine.nativeLength() * sb.progress / 1000)
            }
        })
        setAb(true)
    }

    private fun setAb(spatial: Boolean) {
        abOriginal.isSelected = !spatial
        abSpatial.isSelected = spatial
        if (scene.engineReady) NativeEngine.nativeSetSpatial(spatial)
    }

    private fun refreshTransport() {
        if (!scene.engineReady) return
        val len = NativeEngine.nativeLength()
        val pos = NativeEngine.nativePosition()
        btnPlay.text = if (NativeEngine.nativeIsPlaying()) "⏸" else "▶"
        if (!userSeeking && len > 0) {
            seek.progress = (pos * 1000 / len).toInt()
            timeNow.text = fmt(pos)
        }
    }

    private fun fmt(frames: Long): String {
        val s = frames / sampleRate.coerceAtLeast(1)
        return "%d:%02d".format(s / 60, s % 60)
    }

    // ------------------------------------------------------------ objeto seleccionado

    private fun select(o: AudioObject?) {
        sceneView.selected = o
        updateObjectPanel()
    }

    private fun updateObjectPanel() {
        val o = sceneView.selected
        val enabled = o != null
        for (s in listOf(objDist, objElev, objGain, objSend)) s.isEnabled = enabled
        btnMute.isEnabled = enabled
        btnSolo.isEnabled = enabled
        if (o == null) {
            objName.text = "Selecciona un objeto"
            return
        }
        objName.text = o.name
        objName.setTextColor(o.color)
        syncObjectPanel()
    }

    private fun distToProgress(d: Float) = ((ln(d / 0.3f) / ln(10f / 0.3f)) * 1000).toInt().coerceIn(0, 1000)
    private fun progressToDist(p: Int) = 0.3f * exp(p / 1000f * ln(10f / 0.3f))

    private fun syncObjectPanel() {
        val o = sceneView.selected ?: return
        syncingUi = true
        objDist.progress = distToProgress(o.distance)
        objElev.progress = (o.elevation + 40f).toInt()
        objGain.progress = ((o.gainDb + 24f) * 10f).toInt()
        objSend.progress = (o.reverbSend * 100).toInt()
        setLabel(R.id.objDistLabel, "Distancia", "%.1f m".format(o.distance))
        setLabel(R.id.objElevLabel, "Elevación", "${o.elevation.toInt()}°")
        setLabel(R.id.objGainLabel, "Volumen", "%+.1f dB".format(o.gainDb))
        setLabel(R.id.objSendLabel, "Reverb del objeto", "${(o.reverbSend * 100).toInt()}%")
        btnMute.isSelected = o.muted
        btnSolo.isSelected = o.solo
        syncingUi = false
    }

    private fun setLabel(id: Int, name: String, value: String) {
        v<TextView>(id).text = "$name · $value"
    }

    private fun setupObjectPanel() {
        fun bind(sb: SeekBar, apply: (AudioObject, Int) -> Unit) {
            sb.setOnSeekBarChangeListener(object : SeekBar.OnSeekBarChangeListener {
                override fun onProgressChanged(s: SeekBar, p: Int, fromUser: Boolean) {
                    if (syncingUi || !fromUser) return
                    val o = sceneView.selected ?: return
                    apply(o, p)
                    scene.push(o)
                    syncObjectPanel()
                    sceneView.invalidate()
                }

                override fun onStartTrackingTouch(s: SeekBar) {}
                override fun onStopTrackingTouch(s: SeekBar) {}
            })
        }
        bind(objDist) { o, p -> o.distance = progressToDist(p) }
        bind(objElev) { o, p -> o.elevation = (p - 40).toFloat() }
        bind(objGain) { o, p -> o.gainDb = p / 10f - 24f }
        bind(objSend) { o, p -> o.reverbSend = p / 100f }
        btnMute.setOnClickListener {
            val o = sceneView.selected ?: return@setOnClickListener
            o.muted = !o.muted
            scene.pushAll()
            syncObjectPanel()
            sceneView.invalidate()
        }
        btnSolo.setOnClickListener {
            val o = sceneView.selected ?: return@setOnClickListener
            o.solo = !o.solo
            scene.pushAll()
            syncObjectPanel()
            sceneView.invalidate()
        }
    }

    private fun buildPresets() {
        presetRow.removeAllViews()
        val d = resources.displayMetrics.density
        scene.presets().forEachIndexed { i, p ->
            val chip = TextView(this).apply {
                text = p.name
                setTextColor(getColor(R.color.text))
                textSize = 13f
                setBackgroundResource(R.drawable.chip_bg)
                setPadding((14 * d).toInt(), (9 * d).toInt(), (14 * d).toInt(), (9 * d).toInt())
                isClickable = true
                setOnClickListener {
                    p.apply(scene)
                    scene.pushAll()
                    sceneView.invalidate()
                    syncObjectPanel()
                }
            }
            val lp = LinearLayout.LayoutParams(LinearLayout.LayoutParams.WRAP_CONTENT, LinearLayout.LayoutParams.WRAP_CONTENT)
            if (i > 0) lp.marginStart = (8 * d).toInt()
            lp.topMargin = (6 * d).toInt()
            presetRow.addView(chip, lp)
        }
    }

    // ------------------------------------------------------------ acústica

    private fun setupAcoustics() {
        fun bind(id: Int, labelId: Int, name: String, initial: Int, apply: (Int) -> String) {
            val sb = v<SeekBar>(id)
            sb.progress = initial
            setLabel(labelId, name, apply(initial))
            sb.setOnSeekBarChangeListener(object : SeekBar.OnSeekBarChangeListener {
                override fun onProgressChanged(s: SeekBar, p: Int, fromUser: Boolean) {
                    setLabel(labelId, name, apply(p))
                }

                override fun onStartTrackingTouch(s: SeekBar) {}
                override fun onStopTrackingTouch(s: SeekBar) {}
            })
        }
        bind(R.id.room, R.id.roomLabel, "Sala", 35) { p ->
            scene.room = p / 100f
            scene.pushRoom()
            "$p%"
        }
        bind(R.id.rt60, R.id.rt60Label, "Duración de la reverb", 30) { p ->
            scene.rt60 = 0.3f + p / 100f * 3.7f
            scene.pushRoom()
            "%.1f s".format(scene.rt60)
        }
        bind(R.id.size, R.id.sizeLabel, "Tamaño del cuarto", 50) { p ->
            scene.roomSize = 0.5f + p / 100f
            scene.pushRoom()
            "%.0f%%".format(scene.roomSize * 100)
        }
        bind(R.id.center, R.id.centerLabel, "Centro", 60) { p ->
            scene.centerAmount = p / 100f
            "$p%"
        }
        bind(R.id.yaw, R.id.yawLabel, "Girar la cabeza", 180) { p ->
            val yaw = (p - 180).toFloat()
            headPose.yawDeg = yaw
            sceneView.headYawDeg = yaw
            when {
                p == 180 -> "al frente"
                p > 180 -> "${p - 180}° a la derecha"
                else -> "${180 - p}° a la izquierda"
            }
        }
        v<Switch>(R.id.levelMatch).setOnCheckedChangeListener { _, on ->
            if (scene.engineReady) NativeEngine.nativeSetLevelMatch(on)
        }
    }

    private fun toast(msg: String) = Toast.makeText(this, msg, Toast.LENGTH_LONG).show()

    companion object {
        private const val REQ_SONG = 1
        private const val REQ_STEMS = 2
        private const val REQ_HRTF = 3
    }
}
