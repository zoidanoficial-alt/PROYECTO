package mx.sinspam.app

import android.content.Context
import android.content.SharedPreferences
import android.telephony.TelephonyManager
import androidx.core.content.edit
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import org.json.JSONArray
import org.json.JSONObject
import java.util.Locale

data class CallRecord(val number: String?, val time: Long, val reason: Reason)

/** Ajustes e historial, guardados solo en el teléfono. */
class Store private constructor(context: Context) {
    private val prefs: SharedPreferences = context.getSharedPreferences("sinspam", Context.MODE_PRIVATE)
    private val telephony = context.getSystemService(TelephonyManager::class.java)

    private val _settings = MutableStateFlow(loadSettings())
    val settings: StateFlow<Settings> = _settings.asStateFlow()

    private val _history = MutableStateFlow(loadHistory())
    val history: StateFlow<List<CallRecord>> = _history.asStateFlow()

    /** País de la SIM, para entender los números escritos sin lada internacional. */
    val region: String
        get() = listOf(telephony?.simCountryIso, telephony?.networkCountryIso, Locale.getDefault().country)
            .firstOrNull { it?.length == 2 }?.uppercase(Locale.ROOT) ?: "MX"

    @Synchronized
    fun update(change: (Settings) -> Settings) {
        val s = change(_settings.value)
        _settings.value = s
        prefs.edit {
            putString("settings", JSONObject().apply {
                put("enabled", s.enabled)
                put("action", s.action.name)
                put("blockHidden", s.blockHidden)
                put("blockFailedVerification", s.blockFailedVerification)
                put("blockForeign", s.blockForeign)
                put("blockUnknown", s.blockUnknown)
                put("allowRepeat", s.allowRepeat)
                put("blocked", JSONArray(s.blocked))
                put("allowed", JSONArray(s.allowed))
                put("prefixes", JSONArray(s.prefixes))
            }.toString())
        }
    }

    /** Un número está en una sola lista: al bloquearlo deja de estar permitido, y al revés. */
    fun block(numbers: List<String>) = update {
        it.copy(blocked = it.blocked.plusNew(numbers), allowed = it.allowed.without(numbers))
    }

    fun allow(numbers: List<String>) = update {
        it.copy(allowed = it.allowed.plusNew(numbers), blocked = it.blocked.without(numbers))
    }

    private fun keyOf(number: String) = PhoneId.parse(number, region)?.key

    private fun List<String>.plusNew(numbers: List<String>) =
        (this + numbers).filter { keyOf(it) != null }.distinctBy { keyOf(it) }

    private fun List<String>.without(numbers: List<String>): List<String> {
        val keys = numbers.map { keyOf(it) }.toSet()
        return filterNot { keyOf(it) in keys }
    }

    fun decide(number: String?, failedVerification: Boolean, now: Long): Reason {
        val key = number?.let { keyOf(it) }
        val recent = key != null && _history.value.any {
            it.reason in setOf(Reason.UNKNOWN, Reason.FOREIGN) &&
                now - it.time in 0..REPEAT_WINDOW_MS &&
                it.number?.let(::keyOf) == key
        }
        return decide(IncomingCall(number, failedVerification, recent), _settings.value, region)
    }

    @Synchronized
    fun record(entry: CallRecord) = saveHistory((listOf(entry) + _history.value).take(MAX_HISTORY))

    @Synchronized
    fun clearHistory() = saveHistory(emptyList())

    private fun saveHistory(list: List<CallRecord>) {
        _history.value = list
        val json = JSONArray()
        list.forEach {
            json.put(JSONObject().put("n", it.number ?: JSONObject.NULL).put("t", it.time).put("r", it.reason.name))
        }
        prefs.edit { putString("history", json.toString()) }
    }

    private fun loadSettings(): Settings = runCatching {
        val d = Settings()
        val j = JSONObject(prefs.getString("settings", null) ?: return d)
        Settings(
            enabled = j.optBoolean("enabled", d.enabled),
            action = Action.entries.find { it.name == j.optString("action") } ?: d.action,
            blockHidden = j.optBoolean("blockHidden", d.blockHidden),
            blockFailedVerification = j.optBoolean("blockFailedVerification", d.blockFailedVerification),
            blockForeign = j.optBoolean("blockForeign", d.blockForeign),
            blockUnknown = j.optBoolean("blockUnknown", d.blockUnknown),
            allowRepeat = j.optBoolean("allowRepeat", d.allowRepeat),
            blocked = j.strings("blocked"),
            allowed = j.strings("allowed"),
            prefixes = j.strings("prefixes"),
        )
    }.getOrDefault(Settings())

    private fun loadHistory(): List<CallRecord> = runCatching {
        val a = JSONArray(prefs.getString("history", null) ?: return emptyList())
        (0 until a.length()).mapNotNull { i ->
            val o = a.getJSONObject(i)
            val reason = Reason.entries.find { it.name == o.getString("r") } ?: return@mapNotNull null
            CallRecord(if (o.isNull("n")) null else o.getString("n"), o.getLong("t"), reason)
        }
    }.getOrDefault(emptyList())

    private fun JSONObject.strings(name: String): List<String> =
        optJSONArray(name)?.let { a -> (0 until a.length()).map(a::getString) } ?: emptyList()

    companion object {
        const val REPEAT_WINDOW_MS = 3 * 60_000L
        private const val MAX_HISTORY = 200

        @Volatile private var instance: Store? = null

        fun get(context: Context): Store = instance ?: synchronized(this) {
            instance ?: Store(context.applicationContext).also { instance = it }
        }

        internal fun resetForTest() { instance = null }
    }
}
