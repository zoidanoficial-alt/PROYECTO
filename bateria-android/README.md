# Qué Onda Batería

App de Android que mide la capacidad real de la batería: suma la corriente durante una carga
y la compara con cuánto subió el porcentaje. Sin anuncios ni permiso de internet.

- Compilar: `ANDROID_HOME=/ruta/al/sdk gradle assembleDebug` (Gradle 8.9+, JDK 17+, plataforma 34)
- Probar: `gradle testDebugUnitTest`

Límite: el porcentaje lo calcula el propio teléfono, así que el resultado es una estimación.
