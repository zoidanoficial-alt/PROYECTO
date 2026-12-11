package com.maxvolumen.app

import android.app.PendingIntent
import android.content.Intent
import android.os.Build
import android.service.quicksettings.Tile
import android.service.quicksettings.TileService

/** Botón en el panel de ajustes rápidos para prender/apagar sin abrir la app. */
class BoostTileService : TileService() {

    override fun onStartListening() {
        super.onStartListening()
        refresh()
    }

    override fun onClick() {
        super.onClick()
        val p = Prefs(this)
        if (p.enabled) {
            BoostService.stop(this)
        } else {
            p.enabled = true
            try {
                BoostService.start(this)
            } catch (_: Throwable) {
                openApp()
            }
        }
        refresh()
    }

    private fun openApp() {
        val i = Intent(this, MainActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        if (Build.VERSION.SDK_INT >= 34) {
            startActivityAndCollapse(
                PendingIntent.getActivity(this, 0, i, PendingIntent.FLAG_IMMUTABLE)
            )
        } else {
            @Suppress("DEPRECATION")
            startActivityAndCollapse(i)
        }
    }

    private fun refresh() {
        val tile = qsTile ?: return
        val p = Prefs(this)
        tile.state = if (p.enabled) Tile.STATE_ACTIVE else Tile.STATE_INACTIVE
        tile.label = "MaxVolumen"
        if (Build.VERSION.SDK_INT >= 29) {
            tile.subtitle = if (p.enabled) "${p.boostPercent}%" else "Apagado"
        }
        tile.updateTile()
    }
}
