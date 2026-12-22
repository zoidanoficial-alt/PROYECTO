package mx.sinspam.app

enum class Action { REJECT, SILENCE }

data class Settings(
    val enabled: Boolean = true,
    val action: Action = Action.REJECT,
    val blockHidden: Boolean = true,
    val blockFailedVerification: Boolean = true,
    val blockForeign: Boolean = false,
    val blockUnknown: Boolean = false,
    val allowRepeat: Boolean = true,
    val blocked: List<String> = emptyList(),
    val allowed: List<String> = emptyList(),
    val prefixes: List<String> = emptyList(),
)

enum class Reason(val label: String, val blocks: Boolean) {
    OFF("Filtro apagado", false),
    ALLOW_LIST("En tu lista de permitidos", false),
    REPEATED("Insistió en menos de 3 minutos", false),
    NO_MATCH("Ninguna regla coincide", false),
    HIDDEN("Número oculto", true),
    BLOCK_LIST("En tu lista de bloqueados", true),
    PREFIX("Prefijo bloqueado", true),
    FAILED_VERIFICATION("Número falsificado", true),
    FOREIGN("Llamada del extranjero", true),
    UNKNOWN("No está en tus contactos", true),
}

/** Lo que se sabe de una llamada entrante. Los contactos nunca llegan aquí: Android los deja pasar antes. */
data class IncomingCall(
    val number: String?,
    val failedVerification: Boolean = false,
    /** El mismo número fue bloqueado hace poco por una regla general. */
    val blockedMomentsAgo: Boolean = false,
)

/** Decide de lo más específico (tus listas) a lo más general. */
fun decide(call: IncomingCall, s: Settings, region: String): Reason {
    if (!s.enabled) return Reason.OFF
    val id = PhoneId.parse(call.number, region)
        ?: return if (s.blockHidden) Reason.HIDDEN else Reason.NO_MATCH

    fun inList(list: List<String>) = list.any { PhoneId.parse(it, region)?.key == id.key }
    if (inList(s.allowed)) return Reason.ALLOW_LIST
    if (inList(s.blocked)) return Reason.BLOCK_LIST
    if (s.prefixes.any { matchesPrefix(id, it) }) return Reason.PREFIX
    if (s.blockFailedVerification && call.failedVerification) return Reason.FAILED_VERIFICATION

    val general = when {
        s.blockForeign && id.isForeign -> Reason.FOREIGN
        s.blockUnknown -> Reason.UNKNOWN
        else -> return Reason.NO_MATCH
    }
    return if (s.allowRepeat && call.blockedMomentsAgo) Reason.REPEATED else general
}

/** "+1 800" compara con lada de país; "800" solo con números nacionales. */
private fun matchesPrefix(id: PhoneId, prefix: String): Boolean {
    val digits = prefix.filter { it in '0'..'9' }
    if (digits.isEmpty()) return false
    return if (prefix.trim().startsWith("+")) id.key.startsWith(digits)
    else !id.isForeign && id.national.startsWith(digits)
}
