package mx.sinspam.app

import android.os.Build
import android.telecom.Call
import android.telecom.CallScreeningService
import android.telecom.Connection
import android.telecom.TelecomManager
import android.util.Log

/**
 * Android consulta este servicio antes de que suene el teléfono y espera como máximo 5 segundos.
 * Ante cualquier fallo se deja pasar la llamada: perder una legítima es peor que recibir spam.
 */
class SpamScreeningService : CallScreeningService() {

    override fun onScreenCall(details: Call.Details) {
        if (details.callDirection != Call.Details.DIRECTION_INCOMING) {
            respondToCall(details, CallResponse.Builder().build())
            return
        }
        val store = Store.get(this)
        val number = details.handle?.schemeSpecificPart
            ?.takeIf { details.handlePresentation == TelecomManager.PRESENTATION_ALLOWED }
        val failed = Build.VERSION.SDK_INT >= 30 &&
            details.callerNumberVerificationStatus == Connection.VERIFICATION_STATUS_FAILED
        val now = System.currentTimeMillis()

        val reason = try {
            store.decide(number, failed, now)
        } catch (e: Exception) {
            Log.e("SinSpam", "No se pudo evaluar la llamada", e)
            Reason.NO_MATCH
        }
        respondToCall(details, responseFor(reason, store.settings.value.action))
        if (reason != Reason.OFF) store.record(CallRecord(number, now, reason))
    }

    companion object {
        fun responseFor(reason: Reason, action: Action): CallResponse {
            val b = CallResponse.Builder()
            if (reason.blocks) when (action) {
                // Equivale a pulsar "rechazar": la operadora aplica el buzón o el desvío por ocupado.
                Action.REJECT -> b.setDisallowCall(true).setRejectCall(true).setSkipNotification(true)
                Action.SILENCE -> b.setSilenceCall(true)
            }
            return b.build()
        }
    }
}
