package com.zoidan.progreso.connect

import androidx.health.connect.client.HealthConnectClient
import androidx.health.connect.client.aggregate.AggregateMetric
import androidx.health.connect.client.aggregate.AggregationResult
import androidx.health.connect.client.changes.DeletionChange
import androidx.health.connect.client.changes.UpsertionChange
import androidx.health.connect.client.records.ActiveCaloriesBurnedRecord
import androidx.health.connect.client.records.BloodPressureRecord
import androidx.health.connect.client.records.ExerciseSessionRecord
import androidx.health.connect.client.records.HeartRateRecord
import androidx.health.connect.client.records.HeartRateVariabilityRmssdRecord
import androidx.health.connect.client.records.OxygenSaturationRecord
import androidx.health.connect.client.records.Record
import androidx.health.connect.client.records.RestingHeartRateRecord
import androidx.health.connect.client.records.SleepSessionRecord
import androidx.health.connect.client.records.StepsRecord
import androidx.health.connect.client.records.TotalCaloriesBurnedRecord
import androidx.health.connect.client.records.metadata.Metadata
import androidx.health.connect.client.request.AggregateGroupByPeriodRequest
import androidx.health.connect.client.request.ChangesTokenRequest
import androidx.health.connect.client.request.ReadRecordsRequest
import androidx.health.connect.client.time.TimeRangeFilter
import org.json.JSONArray
import org.json.JSONObject
import java.time.Instant
import java.time.LocalDate
import java.time.LocalDateTime
import java.time.Period
import java.time.ZoneId
import java.time.ZoneOffset
import kotlin.reflect.KClass

/**
 * 79.0 · Lee Health Connect. Solo lectura. No decide nada: entrega los registros con su fuente, su zona horaria
 * y los errores por tipo. Limpiar, validar y guardar lo hace la página (connect.js).
 *  - Pide todas las páginas, no solo la primera.
 *  - Siempre días completos: antes leía "las últimas 72 horas" y pisaba los pasos del tercer día con una parte.
 *  - Pasos y calorías por día los suma Health Connect, que descarta lo que dos apps contaron a la vez.
 *  - Si algo viejo cambió o se borró, amplía la lectura hasta 30 días.
 */
class HealthConnectRepository(private val client: HealthConnectClient, private val zone: ZoneId = ZoneId.systemDefault()) {

    companion object { const val MAX_PAGES = 60; const val PAGE = 1000; const val MAX_DAYS = 30L }

    private val origins = linkedSetOf<String>()
    private val devices = linkedMapOf<String, LinkedHashSet<String>>()

    private fun see(m: Metadata): String {
        val o = m.dataOrigin.packageName
        origins.add(o)
        m.device?.let { d -> devices.getOrPut(o) { linkedSetOf() }.add(JSONObject().put("man", d.manufacturer ?: "").put("mod", d.model ?: "").put("type", d.type).toString()) }
        return o
    }

    private suspend fun <T : Record> each(type: KClass<T>, from: Instant, to: Instant, f: (T) -> Unit) {
        var token: String? = null
        var n = 0
        do {
            val r = client.readRecords(ReadRecordsRequest(type, TimeRangeFilter.between(from, to), pageSize = PAGE, pageToken = token))
            r.records.forEach(f)
            token = r.pageToken
        } while (!token.isNullOrEmpty() && ++n < MAX_PAGES)
    }

    private fun off(o: ZoneOffset?): Any = o?.totalSeconds ?: JSONObject.NULL

    /** from/to en milisegundos; hrFrom: desde cuándo traer el pulso detallado; token: de la sincronización anterior o null. */
    suspend fun read(granted: Map<String, Boolean>, fromMs: Long, toMs: Long, hrFromMs: Long, token: String?): JSONObject {
        origins.clear(); devices.clear()
        val out = JSONObject().put("v", 2).put("to", toMs)
        val err = JSONObject()
        val keys = WearablePermissionManager.TYPES.keys.filter { granted[it] == true }
        val today = Instant.ofEpochMilli(toMs).atZone(zone).toLocalDate()
        val oldest = today.minusDays(MAX_DAYS - 1)
        var start = Instant.ofEpochMilli(fromMs).atZone(zone).toLocalDate()

        // 1. Cambios y borrados desde la última vez
        val ch = JSONObject()
        if (keys.isNotEmpty()) try {
            var next: String? = null
            if (!token.isNullOrEmpty()) {
                var t: String = token
                var del = 0
                var expired = false
                do {
                    val c = client.getChanges(t)
                    if (c.changesTokenExpired) { expired = true; break }
                    c.changes.forEach { x ->
                        if (x is DeletionChange) del++
                        else if (x is UpsertionChange) dayOf(x.record)?.let { d -> if (d < start) start = d }
                    }
                    t = c.nextChangesToken
                } while (c.hasMore)
                ch.put("deleted", del).put("expired", expired)
                if (del > 0 || expired) start = oldest   // un borrado no dice de cuándo era: se vuelve a leer todo
                if (!expired) next = t
            }
            if (next == null) next = client.getChangesToken(ChangesTokenRequest(keys.map { WearablePermissionManager.TYPES.getValue(it) }.toSet()))
            ch.put("token", next)
        } catch (e: Exception) { ch.put("error", msg(e)); start = minOf(start, today.minusDays(2)) }
        out.put("changes", ch)
        if (start < oldest) start = oldest
        val from = start.atStartOfDay(zone).toInstant()
        val to = Instant.ofEpochMilli(toMs)
        out.put("from", from.toEpochMilli()).put("fromDay", start.toString()).put("toDay", today.toString())
        val hrFrom = maxOf(from, Instant.ofEpochMilli(hrFromMs).atZone(zone).toLocalDate().atStartOfDay(zone).toInstant())
        out.put("hrFrom", hrFrom.toEpochMilli())

        suspend fun grab(key: String, f: suspend (JSONArray) -> Unit) {
            if (key !in keys) return
            val a = JSONArray()
            try { f(a); out.put(key, a) } catch (e: Exception) { err.put(key, msg(e)) }
        }
        suspend fun <T : Any> daily(a: JSONArray, metric: AggregateMetric<T>, v: (T) -> Double) {
            client.aggregateGroupByPeriod(AggregateGroupByPeriodRequest(setOf(metric), TimeRangeFilter.between(start.atStartOfDay(), LocalDateTime.ofInstant(to, zone)), Period.ofDays(1))).forEach { g ->
                val r: AggregationResult = g.result
                val x = r[metric] ?: return@forEach
                val o = JSONArray(); r.dataOrigins.forEach { origins.add(it.packageName); o.put(it.packageName) }
                a.put(JSONArray().put(g.startTime.toLocalDate().toString()).put(Math.round(v(x))).put(o))
            }
        }

        // 2. Lecturas
        grab("steps") { a -> daily(a, StepsRecord.COUNT_TOTAL) { it.toDouble() }
            client.readRecords(ReadRecordsRequest(StepsRecord::class, TimeRangeFilter.between(from, to), ascendingOrder = false, pageSize = 50)).records.forEach { see(it.metadata) } }
        grab("kcal") { a -> daily(a, TotalCaloriesBurnedRecord.ENERGY_TOTAL) { it.inKilocalories } }
        grab("akcal") { a -> daily(a, ActiveCaloriesBurnedRecord.ACTIVE_CALORIES_TOTAL) { it.inKilocalories } }
        // La noche empieza el día anterior
        grab("sleep") { a -> each(SleepSessionRecord::class, from.minusSeconds(86400), to) { r ->
            val st = JSONArray(); r.stages.forEach { st.put(JSONArray().put(it.startTime.toEpochMilli()).put(it.endTime.toEpochMilli()).put(it.stage)) }
            a.put(JSONArray().put(r.startTime.toEpochMilli()).put(r.endTime.toEpochMilli()).put(st).put(see(r.metadata)).put(off(r.endZoneOffset))) } }
        grab("rhr") { a -> each(RestingHeartRateRecord::class, from, to) { r -> a.put(JSONArray().put(r.time.toEpochMilli()).put(r.beatsPerMinute).put(see(r.metadata)).put(off(r.zoneOffset))) } }
        grab("hrv") { a -> each(HeartRateVariabilityRmssdRecord::class, from, to) { r -> a.put(JSONArray().put(r.time.toEpochMilli()).put(r.heartRateVariabilityMillis).put(see(r.metadata)).put(off(r.zoneOffset))) } }
        grab("spo2") { a -> each(OxygenSaturationRecord::class, from, to) { r -> a.put(JSONArray().put(r.time.toEpochMilli()).put(r.percentage.value).put(see(r.metadata)).put(off(r.zoneOffset))) } }
        grab("bp") { a -> each(BloodPressureRecord::class, from, to) { r -> a.put(JSONArray().put(r.time.toEpochMilli()).put(r.systolic.inMillimetersOfMercury).put(r.diastolic.inMillimetersOfMercury).put(see(r.metadata)).put(off(r.zoneOffset))) } }
        grab("hr") { a -> each(HeartRateRecord::class, hrFrom, to) { r -> val o = see(r.metadata); val z = off(r.startZoneOffset); r.samples.forEach { a.put(JSONArray().put(it.time.toEpochMilli()).put(it.beatsPerMinute).put(o).put(z)) } } }
        grab("ex") { a -> each(ExerciseSessionRecord::class, from, to) { r ->
            val laps = JSONArray(); r.laps.forEach { laps.put(JSONArray().put(it.startTime.toEpochMilli()).put(it.endTime.toEpochMilli())) }
            val segs = JSONArray(); r.segments.forEach { segs.put(JSONArray().put(it.startTime.toEpochMilli()).put(it.endTime.toEpochMilli()).put(it.segmentType).put(it.repetitions)) }
            a.put(JSONArray().put(r.startTime.toEpochMilli()).put(r.endTime.toEpochMilli()).put(r.exerciseType).put(r.title ?: "").put(see(r.metadata)).put(laps).put(segs).put(off(r.startZoneOffset)).put(r.metadata.id)) } }

        val dv = JSONObject(); devices.forEach { (k, v) -> dv.put(k, JSONArray(v.map { JSONObject(it) })) }
        return out.put("errors", err).put("origins", JSONArray(origins)).put("devices", dv)
    }

    private fun msg(e: Exception): String = if (e is SecurityException) "permission" else e.message ?: e.javaClass.simpleName

    private fun dayOf(r: Record): LocalDate? {
        val t: Instant? = when (r) {
            is StepsRecord -> r.startTime; is SleepSessionRecord -> r.endTime; is ExerciseSessionRecord -> r.startTime; is HeartRateRecord -> r.startTime
            is RestingHeartRateRecord -> r.time; is HeartRateVariabilityRmssdRecord -> r.time; is OxygenSaturationRecord -> r.time; is BloodPressureRecord -> r.time
            is TotalCaloriesBurnedRecord -> r.startTime; is ActiveCaloriesBurnedRecord -> r.startTime; else -> null
        }
        return t?.atZone(zone)?.toLocalDate()
    }
}
