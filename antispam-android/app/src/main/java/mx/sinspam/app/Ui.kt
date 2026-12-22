package mx.sinspam.app

import android.text.format.DateUtils
import androidx.annotation.DrawableRes
import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.selection.selectable
import androidx.compose.foundation.selection.toggleable
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle

private val Light = lightColorScheme(
    primary = Color(0xFF0B5F58), onPrimary = Color.White,
    primaryContainer = Color(0xFFC4E9E3), onPrimaryContainer = Color(0xFF00201D),
    secondary = Color(0xFF0B5F58), secondaryContainer = Color(0xFFD5E6E2), onSecondaryContainer = Color(0xFF0F2623),
    error = Color(0xFFA8381B), errorContainer = Color(0xFFFFDBD0), onErrorContainer = Color(0xFF3A0B00),
    background = Color(0xFFF7FAF9), surface = Color(0xFFF7FAF9), onSurface = Color(0xFF171D1C),
    onSurfaceVariant = Color(0xFF46524F), surfaceContainer = Color(0xFFEAF0EE),
)
private val Dark = darkColorScheme(
    primary = Color(0xFF86D5CA), onPrimary = Color(0xFF003732),
    primaryContainer = Color(0xFF0B4F4A), onPrimaryContainer = Color(0xFFC4E9E3),
    secondary = Color(0xFF86D5CA), secondaryContainer = Color(0xFF2C403D), onSecondaryContainer = Color(0xFFD5E6E2),
    error = Color(0xFFFFB59A), errorContainer = Color(0xFF6E2410), onErrorContainer = Color(0xFFFFDBD0),
    background = Color(0xFF101514), surface = Color(0xFF101514), onSurface = Color(0xFFDFE4E2),
    onSurfaceVariant = Color(0xFFB4C1BE), surfaceContainer = Color(0xFF1C2221),
)

@Composable
fun SinSpamTheme(content: @Composable () -> Unit) =
    MaterialTheme(colorScheme = if (isSystemInDarkTheme()) Dark else Light, content = content)

private enum class Tab(val label: String, @param:DrawableRes val icon: Int) {
    HOME("Inicio", R.drawable.ic_home),
    RULES("Filtros", R.drawable.ic_rules),
    FORWARD("Desvío", R.drawable.ic_forward),
}

@Composable
fun App(store: Store, hasRole: Boolean, onRequestRole: () -> Unit, onDial: (String) -> Unit) {
    var tab by rememberSaveable { mutableStateOf(Tab.HOME) }
    val settings by store.settings.collectAsStateWithLifecycle()
    Scaffold(
        bottomBar = {
            NavigationBar {
                Tab.entries.forEach {
                    NavigationBarItem(
                        selected = tab == it,
                        onClick = { tab = it },
                        icon = { Icon(painterResource(it.icon), null) },
                        label = { Text(it.label) },
                    )
                }
            }
        },
    ) { padding ->
        Box(Modifier.padding(padding).consumeWindowInsets(padding).imePadding()) {
            when (tab) {
                Tab.HOME -> HomeScreen(store, settings, hasRole, onRequestRole)
                Tab.RULES -> RulesScreen(store, settings)
                Tab.FORWARD -> ForwardScreen(settings, onDial)
            }
        }
    }
}

@Composable
private fun Screen(content: androidx.compose.foundation.lazy.LazyListScope.() -> Unit) = LazyColumn(
    Modifier.fillMaxSize(),
    contentPadding = PaddingValues(horizontal = 20.dp, vertical = 24.dp),
    verticalArrangement = Arrangement.spacedBy(12.dp),
    content = content,
)

@Composable
private fun Title(text: String) =
    Text(text, Modifier.semantics { heading() }, style = MaterialTheme.typography.headlineMedium, fontWeight = FontWeight.SemiBold)

@Composable
private fun Section(text: String) = Text(
    text, Modifier.padding(top = 16.dp).semantics { heading() },
    style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.SemiBold,
)

@Composable
private fun Note(text: String, modifier: Modifier = Modifier) = Text(
    text, modifier,
    style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.onSurfaceVariant,
)

// ---------- Inicio ----------

@Composable
private fun HomeScreen(store: Store, s: Settings, hasRole: Boolean, onRequestRole: () -> Unit) {
    val history by store.history.collectAsStateWithLifecycle()
    var confirmClear by remember { mutableStateOf(false) }

    Screen {
        item { Title("Sin Spam") }
        item {
            val on = hasRole && s.enabled
            val colors = MaterialTheme.colorScheme
            Surface(
                color = if (on) colors.primaryContainer else colors.errorContainer,
                contentColor = if (on) colors.onPrimaryContainer else colors.onErrorContainer,
                shape = MaterialTheme.shapes.large,
                modifier = Modifier.fillMaxWidth(),
            ) {
                Column(Modifier.padding(20.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
                    Text(
                        when {
                            !hasRole -> "Falta un paso"
                            s.enabled -> "Filtro activo"
                            else -> "Filtro apagado"
                        },
                        style = MaterialTheme.typography.titleLarge, fontWeight = FontWeight.SemiBold,
                    )
                    Text(
                        when {
                            !hasRole -> "Elige Sin Spam como app de identificación de llamadas para que Android le consulte antes de sonar."
                            s.enabled -> "Filtradas en el historial: ${history.count { it.reason.blocks }}. Tus contactos siempre suenan."
                            else -> "Todas las llamadas suenan con normalidad."
                        },
                    )
                    if (!hasRole) Button(onRequestRole) { Text("Activar filtro") }
                    else Button({ store.update { it.copy(enabled = !it.enabled) } }) {
                        Text(if (s.enabled) "Apagar" else "Encender")
                    }
                }
            }
        }
        item {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Box(Modifier.weight(1f)) { Section("Llamadas recientes") }
                if (history.isNotEmpty()) TextButton({ confirmClear = true }) { Text("Borrar") }
            }
        }
        if (history.isEmpty()) item {
            Note("Aquí aparecerán las llamadas de números que no tienes en contactos. Con un toque podrás bloquearlos o permitirlos.")
        }
        items(history) { HistoryRow(it, s, store) }
    }

    if (confirmClear) AlertDialog(
        onDismissRequest = { confirmClear = false },
        title = { Text("¿Borrar el historial?") },
        text = { Text("Tus listas de bloqueados y permitidos no cambian.") },
        confirmButton = { TextButton({ store.clearHistory(); confirmClear = false }) { Text("Borrar historial") } },
        dismissButton = { TextButton({ confirmClear = false }) { Text("Cancelar") } },
    )
}

@Composable
private fun HistoryRow(r: CallRecord, s: Settings, store: Store) {
    val key = PhoneId.parse(r.number, store.region)?.key
    fun has(list: List<String>) = list.any { PhoneId.parse(it, store.region)?.key == key }
    Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
        Column(Modifier.weight(1f)) {
            Text(r.number ?: "Número oculto", style = MaterialTheme.typography.titleMedium)
            Text(
                if (r.reason.blocks) "Filtrada: ${r.reason.label.lowercase()}" else "Sonó: ${r.reason.label.lowercase()}",
                style = MaterialTheme.typography.bodyMedium,
                color = if (r.reason.blocks) MaterialTheme.colorScheme.error else MaterialTheme.colorScheme.onSurfaceVariant,
            )
            Note(DateUtils.getRelativeTimeSpanString(r.time, System.currentTimeMillis(), DateUtils.MINUTE_IN_MILLIS).toString())
        }
        if (r.number != null && key != null) {
            if (!has(s.blocked)) TextButton({ store.block(listOf(r.number)) }) { Text("Bloquear") }
            if (!has(s.allowed) && (r.reason.blocks || has(s.blocked))) {
                TextButton({ store.allow(listOf(r.number)) }) { Text("Permitir") }
            }
        }
    }
}

// ---------- Filtros ----------

@Composable
private fun RulesScreen(store: Store, s: Settings) = Screen {
    item { Title("Filtros") }
    item { Section("Qué filtrar") }
    item {
        Toggle("Números ocultos", "Llamadas que no muestran su número.", s.blockHidden) { v -> store.update { it.copy(blockHidden = v) } }
    }
    item {
        Toggle("Números falsificados", "Solo si tu operadora verifica el origen (Android 11 o posterior).", s.blockFailedVerification) { v ->
            store.update { it.copy(blockFailedVerification = v) }
        }
    }
    item {
        Toggle("Llamadas del extranjero", "Números con lada de otro país.", s.blockForeign) { v -> store.update { it.copy(blockForeign = v) } }
    }
    item {
        Toggle("Todo lo que no sea contacto", "El más estricto: también filtra repartidores, bancos y hospitales.", s.blockUnknown) { v ->
            store.update { it.copy(blockUnknown = v) }
        }
    }
    if (s.blockForeign || s.blockUnknown) item {
        Toggle("Dejar pasar si insiste", "Si el mismo número vuelve a llamar en 3 minutos, suena.", s.allowRepeat) { v ->
            store.update { it.copy(allowRepeat = v) }
        }
    }

    item { Section("Qué hacer con ellas") }
    item {
        Choice("Rechazar", "Va al buzón o al número de desvío que tengas configurado.", s.action == Action.REJECT) {
            store.update { it.copy(action = Action.REJECT) }
        }
    }
    item {
        Choice("Silenciar", "Entra sin sonar y puedes contestarla si estás viendo la pantalla.", s.action == Action.SILENCE) {
            store.update { it.copy(action = Action.SILENCE) }
        }
    }

    numberList("Bloqueados", "Un número por línea; puedes pegar una lista.", "Números", s.blocked, store::block) { n ->
        store.update { it.copy(blocked = it.blocked - n) }
    }
    numberList("Prefijos bloqueados", "Por ejemplo 800 o +1 900. Filtra todo lo que empiece así.", "Prefijos", s.prefixes, { new ->
        store.update { it.copy(prefixes = (it.prefixes + new).distinct()) }
    }) { n -> store.update { it.copy(prefixes = it.prefixes - n) } }
    numberList("Permitidos", "Siempre suenan, aunque otra regla los filtre.", "Números", s.allowed, store::allow) { n ->
        store.update { it.copy(allowed = it.allowed - n) }
    }

    item { Section("Probar un número") }
    item { TestNumber(store) }
}

private fun androidx.compose.foundation.lazy.LazyListScope.numberList(
    title: String, help: String, label: String, values: List<String>,
    onAdd: (List<String>) -> Unit, onRemove: (String) -> Unit,
) {
    item { Section(title) }
    item {
        var text by rememberSaveable { mutableStateOf("") }
        val entries = text.split('\n', ',', ';').map(String::trim).filter { e -> e.any { it in '0'..'9' } }
        Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
            Note(help)
            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                OutlinedTextField(
                    text, { text = it }, Modifier.weight(1f), label = { Text(label) }, maxLines = 5,
                )
                Button({ onAdd(entries); text = "" }, enabled = entries.isNotEmpty()) { Text("Añadir") }
            }
        }
    }
    items(values) { n ->
        Row(verticalAlignment = Alignment.CenterVertically) {
            Text(n, Modifier.weight(1f), style = MaterialTheme.typography.bodyLarge)
            IconButton({ onRemove(n) }) { Icon(painterResource(R.drawable.ic_close), "Quitar $n") }
        }
    }
}

@Composable
private fun TestNumber(store: Store) {
    var text by rememberSaveable { mutableStateOf("") }
    // Se lee aquí para recalcular el resultado al cambiar cualquier filtro.
    val settings by store.settings.collectAsStateWithLifecycle()
    Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
        Note("Comprueba qué pasaría si te llamara alguien que no es contacto.")
        OutlinedTextField(
            text, { text = it }, Modifier.fillMaxWidth(), label = { Text("Número de prueba") }, singleLine = true,
            keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Phone),
        )
        if (PhoneId.parse(text, store.region) != null) {
            val r = decide(IncomingCall(text), settings, store.region)
            Text(
                (if (r.blocks) "Se filtraría: " else "Sonaría: ") + r.label.lowercase(),
                color = if (r.blocks) MaterialTheme.colorScheme.error else MaterialTheme.colorScheme.primary,
                fontWeight = FontWeight.SemiBold,
            )
        }
    }
}

@Composable
private fun Toggle(title: String, detail: String, value: Boolean, onChange: (Boolean) -> Unit) = Row(
    Modifier.fillMaxWidth().toggleable(value, role = Role.Switch, onValueChange = onChange).padding(vertical = 4.dp),
    verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(16.dp),
) {
    Column(Modifier.weight(1f)) {
        Text(title, style = MaterialTheme.typography.bodyLarge)
        Note(detail)
    }
    Switch(value, null)
}

@Composable
private fun Choice(title: String, detail: String, selected: Boolean, onClick: () -> Unit) = Row(
    Modifier.fillMaxWidth().selectable(selected, role = Role.RadioButton, onClick = onClick).padding(vertical = 4.dp),
    verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(16.dp),
) {
    RadioButton(selected, null)
    Column(Modifier.weight(1f)) {
        Text(title, style = MaterialTheme.typography.bodyLarge)
        Note(detail)
    }
}

// ---------- Desvío ----------

@Composable
private fun ForwardScreen(s: Settings, onDial: (String) -> Unit) {
    var number by rememberSaveable { mutableStateOf("") }
    val code = Forwarding.enable(number)
    Screen {
        item { Title("Desvío") }
        item {
            Text("Las llamadas rechazadas suelen ir a tu buzón. Si prefieres mandarlas a otro número, tu operadora puede desviarlas.")
        }
        if (s.action == Action.SILENCE) item {
            Text(
                "Ahora mismo las llamadas se silencian, no se rechazan. Para desviarlas, elige Rechazar en Filtros.",
                color = MaterialTheme.colorScheme.error,
            )
        }
        item { Section("1. Revisa tu desvío actual") }
        item { Note("Anota el número que aparezca: suele ser tu buzón y lo necesitarás si quieres volver a él.") }
        item { OutlinedButton({ onDial(Forwarding.QUERY) }) { Text("Consultar con ${Forwarding.QUERY}") } }

        item { Section("2. Desvía a otro número") }
        item {
            OutlinedTextField(
                number, { number = it }, Modifier.fillMaxWidth(), label = { Text("Número de destino") }, singleLine = true,
                keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Phone),
            )
        }
        item { Note("Se abrirá el teléfono con el código escrito. Pulsa llamar para confirmarlo.") }
        item { Button({ code?.let(onDial) }, enabled = code != null) { Text("Activar desvío") } }

        item { Section("Quitar el desvío") }
        item { OutlinedButton({ onDial(Forwarding.DISABLE) }) { Text("Desactivar con ${Forwarding.DISABLE}") } }

        item { Section("Antes de activarlo") }
        item {
            Note(
                "El desvío lo hace tu operadora, no la app. Se aplica a toda llamada que rechaces o que entre con la línea ocupada, " +
                    "incluidas las de tus contactos, y puede cobrarte los minutos. No todas las operadoras aceptan estos códigos.",
            )
        }
    }
}
