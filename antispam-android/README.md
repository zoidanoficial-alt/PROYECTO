# Sin Spam

App de Android (10 o posterior) que filtra llamadas de spam antes de que suenen.
Usa la API oficial `CallScreeningService`, no pide permisos y no se conecta a Internet:
las listas y el historial se quedan en el teléfono.

## Instalar

1. Copia el APK al teléfono, ábrelo y acepta instalar apps de esa fuente.
2. Abre **Sin Spam**, pulsa **Activar filtro** y elígela como app de identificación de llamadas.

## Qué filtra

En este orden; gana la primera regla que coincide:

1. Números ocultos (activado).
2. Permitidos: siempre suenan.
3. Bloqueados y prefijos.
4. Números falsificados, si la operadora los verifica (activado).
5. Llamadas del extranjero y todo lo que no sea contacto (desactivados). Si el mismo
   número insiste en menos de 3 minutos, suena.

Las llamadas filtradas se **rechazan** (buzón o desvío por ocupado) o se **silencian**.
Los contactos siempre suenan: sin permiso de contactos, Android no consulta a la app por ellos.

La pestaña **Desvío** prepara los códigos GSM `**67*número#`, `##67#` y `*#67#`. El desvío lo
hace la operadora, afecta a toda llamada rechazada u ocupada y puede tener costo.

## Límites

- No incluye una base de números de spam: la lista la formas tú.
- No funciona a la vez que otra app de identificación de llamadas (Truecaller, etc.).

## Compilar

Requiere JDK 17+ y el SDK de Android 36 (`ANDROID_HOME`), o abrir esta carpeta en Android Studio.

```sh
./gradlew testDebugUnitTest   # pruebas; deja capturas en app/build/capturas
./gradlew assembleRelease     # app/build/outputs/apk/release/app-release.apk
```

El APK se firma con la clave de depuración del equipo que compila. Si compilas en otro equipo,
habrá que desinstalar la versión anterior (y se pierden las listas). Para Google Play hace falta
una clave propia.
