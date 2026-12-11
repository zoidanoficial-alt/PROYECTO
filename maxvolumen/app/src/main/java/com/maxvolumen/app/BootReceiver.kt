package com.maxvolumen.app

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent

/** Vuelve a encender el potenciador al reiniciar el teléfono o al actualizar la app. */
class BootReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        val p = Prefs(context)
        if (p.enabled && p.startOnBoot) {
            try {
                BoostService.start(context)
            } catch (_: Throwable) {
                // Si el sistema no deja arrancar, se encenderá al abrir la app.
            }
        }
    }
}
