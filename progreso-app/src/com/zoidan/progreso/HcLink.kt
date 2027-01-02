package com.zoidan.progreso

import android.app.Activity
import android.content.ActivityNotFoundException
import android.content.Intent
import android.net.Uri
import androidx.health.connect.client.HealthConnectClient
import androidx.health.connect.client.PermissionController
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import org.json.JSONArray
import org.json.JSONObject
import android.os.Build
import com.zoidan.progreso.connect.HealthConnectRepository
import com.zoidan.progreso.connect.WearablePermissionManager

/**
 * Health Connect con la librería oficial de Jetpack: Android 9–13 (app Health Connect de Google Play)
 * y Android 14+ (integrado al sistema). Mi Fitness escribe ahí los datos del reloj; FIERRO solo lee.
 *
 * Estados que ve la página: unavailable · install (falta instalar/actualizar Health Connect) ·
 * checking · none · partial · granted.
 */
class HcLink(private val act: Activity, private val out: Out) {

    fun interface Out { fun js(code: String) }

    companion object {
        const val PROVIDER = "com.google.android.apps.healthdata"
    }

    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.Main)
    @Volatile private var cached = "checking"
    private val perms = WearablePermissionManager()
    @Volatile private var typesOk: Map<String, Boolean> = emptyMap()

    /** 79.0 · Estado completo: permisos por tipo, teléfono y versión. */
    fun state(): String {
        val p = JSONObject(); typesOk.forEach { (k, v) -> p.put(k, v) }
        return JSONObject().put("st", status()).put("perms", p).put("android", Build.VERSION.RELEASE).put("sdk", Build.VERSION.SDK_INT)
            .put("man", Build.MANUFACTURER).put("mod", Build.MODEL).toString()
    }

    /** Pide solo los tipos elegidos (separados por coma). */
    fun requestTypes(requestCode: Int, csv: String) {
        if (sdk() != HealthConnectClient.SDK_AVAILABLE) { install(); return }
        val want = WearablePermissionManager.permissions(csv.split(','))
        if (want.isEmpty()) return
        try { act.startActivityForResult(PermissionController.createRequestPermissionResultContract(PROVIDER).createIntent(act, want), requestCode) } catch (e: ActivityNotFoundException) { install() }
    }

    fun revoke() {
        if (sdk() != HealthConnectClient.SDK_AVAILABLE) return
        scope.launch { try { perms.revokeAll(HealthConnectClient.getOrCreate(act, PROVIDER)) } catch (e: Exception) { }; refresh(false) }
    }

    /** Lectura 79.0: opts = {from, to, hrFrom, token}. Responde a window.onHcData(reqId, data). */
    fun sync(reqId: String, opts: String) {
        if (sdk() != HealthConnectClient.SDK_AVAILABLE) { done(reqId, "{\"error\":\"unavailable\"}"); return }
        scope.launch {
            val json = withContext(Dispatchers.Default) {
                try {
                    val o = JSONObject(opts); val client = HealthConnectClient.getOrCreate(act, PROVIDER)
                    val g = perms.granted(client); typesOk = g
                    val res = HealthConnectRepository(client).read(g, o.getLong("from"), o.getLong("to"), o.getLong("hrFrom"), if (o.isNull("token")) null else o.optString("token"))
                    res.put("perms", JSONObject(g)).put("apps", apps(res.getJSONArray("origins"))).toString()
                } catch (e: Exception) { JSONObject().put("error", if (e is SecurityException) "permission" else e.message ?: "error").toString() }
            }
            done(reqId, json)
        }
    }

    /** Nombre y versión de cada app que dejó datos. */
    private fun apps(o: JSONArray): JSONObject {
        val out = JSONObject()
        for (i in 0 until o.length()) try {
            val p = o.getString(i); val info = act.packageManager.getPackageInfo(p, 0)
            out.put(p, JSONObject().put("n", info.applicationInfo?.loadLabel(act.packageManager)?.toString() ?: p).put("v", info.versionName ?: ""))
        } catch (e: Exception) { }
        return out
    }

    private fun sdk(): Int = HealthConnectClient.getSdkStatus(act, PROVIDER)

    /** Estado conocido (síncrono para el puente); refresh() lo actualiza y avisa a la página. */
    fun status(): String {
        when (sdk()) {
            HealthConnectClient.SDK_UNAVAILABLE -> return "unavailable"
            HealthConnectClient.SDK_UNAVAILABLE_PROVIDER_UPDATE_REQUIRED -> return "install"
        }
        if (cached == "checking") refresh(false)
        return cached
    }

    fun refresh(fromRequest: Boolean) {
        val s = sdk()
        if (s != HealthConnectClient.SDK_AVAILABLE) {
            cached = if (s == HealthConnectClient.SDK_UNAVAILABLE) "unavailable" else "install"
            out.js("window.onHcStatus && window.onHcStatus(${JSONObject.quote(cached)},$fromRequest)")
            return
        }
        scope.launch {
            cached = try {
                val granted = HealthConnectClient.getOrCreate(act, PROVIDER).permissionController.getGrantedPermissions()
                typesOk = WearablePermissionManager.TYPES.keys.associateWith { WearablePermissionManager.permission(it) in granted }
                val n = typesOk.values.count { it }
                if (n == 0) "none" else if (n == typesOk.size) "granted" else "partial"
            } catch (e: Exception) { "none" }
            out.js("window.onHcStatus && window.onHcStatus(${JSONObject.quote(cached)},$fromRequest)")
        }
    }

    /** Google Play en la ficha de Health Connect (con el onboarding de Health Connect). */
    fun install() {
        val uri = Uri.parse("market://details?id=$PROVIDER&url=healthconnect%3A%2F%2Fonboarding")
        try {
            act.startActivity(Intent(Intent.ACTION_VIEW, uri).setPackage("com.android.vending"))
        } catch (e: ActivityNotFoundException) {
            act.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse("https://play.google.com/store/apps/details?id=$PROVIDER")))
        }
    }

    private fun done(reqId: String, json: String) = out.js("window.onHcData && window.onHcData(${JSONObject.quote(reqId)},$json)")
}
