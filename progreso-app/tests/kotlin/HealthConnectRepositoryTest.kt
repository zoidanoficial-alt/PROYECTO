import androidx.health.connect.client.HealthConnectClient
import androidx.health.connect.client.records.*
import androidx.health.connect.client.records.metadata.DataOrigin
import androidx.health.connect.client.records.metadata.Device
import androidx.health.connect.client.records.metadata.Metadata
import androidx.health.connect.client.testing.FakeHealthConnectClient
import androidx.health.connect.client.time.TimeRangeFilter
import com.zoidan.progreso.connect.HealthConnectRepository
import com.zoidan.progreso.connect.WearablePermissionManager
import kotlinx.coroutines.runBlocking
import org.json.JSONObject
import org.junit.Assert.*
import org.junit.Test
import java.time.*

/** 79.0 · El lector real contra el Health Connect falso que publica Google (connect-testing). No sustituye probar con un reloj. */
class HealthConnectRepositoryTest {
    private val zone = ZoneId.of("America/Mexico_City")
    private val off = ZoneOffset.ofHours(-6)
    private val client = FakeHealthConnectClient()
    private val repo = HealthConnectRepository(client, zone)
    private val all = WearablePermissionManager.TYPES.keys.associateWith { true } - "steps" - "kcal" - "akcal"
    private fun today() = LocalDate.now(Clock.system(zone))
    private fun at(daysAgo: Long, h: Int, m: Int = 0) = today().minusDays(daysAgo).atTime(h, m).atZone(zone).toInstant()
    private val watch = Device(type = Device.TYPE_WATCH, manufacturer = "Xiaomi", model = "Mi Watch")
    private val meta get() = Metadata.autoRecorded(watch)
    private fun ms(i: Instant) = i.toEpochMilli()
    private fun read(from: Long = 2, token: String? = null, g: Map<String, Boolean> = all): JSONObject = runBlocking { repo.read(g, ms(at(from, 15)), ms(at(0, 23, 59)), ms(at(from, 15)), token) }

    @Test fun diasCompletosAunquePidaDesdeLaTarde() {
        val r = read(2)
        assertEquals(today().minusDays(2).toString(), r.getString("fromDay"))
        assertEquals(ms(at(2, 0)), r.getLong("from"))
    }

    @Test fun traeTodasLasPaginas() {
        runBlocking { client.insertRecords((0 until 2500).map { i -> val t = at(1, 1).plusSeconds(i * 20L); HeartRateRecord(t, off, t.plusSeconds(5), off, listOf(HeartRateRecord.Sample(t, 60L + i % 60)), meta) }) }
        assertEquals(2500, read().getJSONArray("hr").length())
    }

    @Test fun suenoConFasesFuenteYReloj() {
        runBlocking { client.insertRecords(listOf(SleepSessionRecord(at(1, 23), off, at(0, 7), off, meta, "Noche", null, listOf(SleepSessionRecord.Stage(at(1, 23), at(0, 3), SleepSessionRecord.STAGE_TYPE_DEEP))))) }
        val r = read(); val s = r.getJSONArray("sleep").getJSONArray(0)
        assertEquals(8 * 3600000L, s.getLong(1) - s.getLong(0)); assertEquals(1, s.getJSONArray(2).length()); assertEquals(-21600, s.getInt(4))
        val o = s.getString(3); assertEquals("Xiaomi", r.getJSONObject("devices").getJSONArray(o).getJSONObject(0).getString("man"))
    }

    @Test fun sinPermisoNoLee() {
        runBlocking { client.insertRecords(listOf(RestingHeartRateRecord(at(1, 8), off, 55, meta))) }
        val r = read(g = mapOf("rhr" to false, "hrv" to true)); assertFalse(r.has("rhr")); assertTrue(r.has("hrv"))
    }

    @Test fun unBorradoVuelveALeerTreintaDias() {
        val ids = runBlocking { client.insertRecords(listOf(RestingHeartRateRecord(at(9, 8), off, 55, meta))).recordIdsList }
        val t = read().getJSONObject("changes").getString("token")
        runBlocking { client.deleteRecords(RestingHeartRateRecord::class, ids, emptyList()) }
        val r = read(1, t)
        assertEquals(1, r.getJSONObject("changes").getInt("deleted")); assertEquals(today().minusDays(29).toString(), r.getString("fromDay")); assertEquals(0, r.getJSONArray("rhr").length())
    }

    @Test fun unDatoQueLlegaTardeAmpliaLaLectura() {
        val t = read().getJSONObject("changes").getString("token")
        runBlocking { client.insertRecords(listOf(RestingHeartRateRecord(at(6, 8), off, 58, meta))) }
        val r = read(1, t); assertEquals(today().minusDays(6).toString(), r.getString("fromDay")); assertEquals(58, r.getJSONArray("rhr").getJSONArray(0).getInt(1))
    }

    @Test fun unErrorNoTiraLoDemas() {
        runBlocking { client.insertRecords(listOf(RestingHeartRateRecord(at(1, 8), off, 55, meta))) }
        // El cliente falso no sabe sumar por día sin un resultado preparado: sirve para simular que falla un tipo
        val r = read(g = all + ("steps" to true)); assertTrue(r.has("rhr")); assertTrue(r.has("steps") || r.getJSONObject("errors").has("steps"))
    }

    @Test fun entrenoConVueltasEId() {
        runBlocking { client.insertRecords(listOf(ExerciseSessionRecord(at(1, 18), off, at(1, 19), off, meta, ExerciseSessionRecord.EXERCISE_TYPE_RUNNING, "Carrera", null, emptyList(), listOf(ExerciseLap(at(1, 18), at(1, 18, 30)))))) }
        val x = read().getJSONArray("ex").getJSONArray(0); assertEquals(56, x.getInt(2)); assertEquals(1, x.getJSONArray(5).length()); assertTrue(x.getString(8).isNotEmpty())
    }
}
