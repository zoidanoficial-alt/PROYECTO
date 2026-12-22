package mx.sinspam.app

import com.google.i18n.phonenumbers.NumberParseException
import com.google.i18n.phonenumbers.PhoneNumberUtil

/** Un número reducido a una forma comparable, venga como "55 1234 5678" o "+52 1 55 1234 5678". */
data class PhoneId(
    /** Dígitos con lada de país si se reconoció; si no, los dígitos tal cual (p. ej. "*111" o "030"). */
    val key: String,
    val national: String,
    val isForeign: Boolean,
) {
    companion object {
        private val util: PhoneNumberUtil by lazy { PhoneNumberUtil.getInstance() }

        fun parse(raw: String?, region: String): PhoneId? {
            val text = raw?.trim().orEmpty()
            val digits = text.filter { it in '0'..'9' }
            if (digits.isEmpty()) return null
            // Los códigos cortos no llevan lada de país.
            if (digits.length <= 6) return PhoneId(digits, digits, false)
            return try {
                val n = util.parse(text, region)
                var national = util.getNationalSignificantNumber(n)
                // México quitó en 2019 el "1" de móviles, pero algunas redes aún lo envían.
                if (n.countryCode == 52 && national.length == 11 && national.startsWith("1")) {
                    national = national.drop(1)
                }
                PhoneId(
                    key = "${n.countryCode}$national",
                    national = national,
                    isForeign = n.countryCode != util.getCountryCodeForRegion(region),
                )
            } catch (_: NumberParseException) {
                PhoneId(digits, digits, false)
            }
        }
    }
}
