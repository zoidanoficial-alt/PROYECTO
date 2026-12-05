#!/usr/bin/env bash
# Compila la APK sin Android SDK: javac + dx + manifiesto binario propio + apksig.
# Requiere: JDK 17+, python3, curl, zip. Descarga las herramientas de Maven Central en .tools/
#
# Firma: usa la clave indicada en KEYSTORE / KEYSTORE_PASS. Si no existen, crea una clave
# local en .tools/ (no se sube a git). Guarda esa clave: hace falta para publicar actualizaciones.
set -euo pipefail
cd "$(dirname "$0")"
T=.tools; B=build; M=https://repo1.maven.org/maven2
mkdir -p "$T" dist
get() { [ -s "$T/$1" ] || curl -sSLf -o "$T/$1" "$2"; }
get dx.jar          $M/com/jakewharton/android/repackaged/dalvik-dx/16.0.1/dalvik-dx-16.0.1.jar
get apksig.jar      $M/com/android/tools/build/apksig/2.3.0/apksig-2.3.0.jar
get android-all.jar $M/org/robolectric/android-all/14-robolectric-10818077/android-all-14-robolectric-10818077.jar

KS=${KEYSTORE:-$T/release.p12}
KP=${KEYSTORE_PASS:-}
if [ ! -s "$KS" ]; then
  [ -n "$KP" ] || KP=$(head -c 18 /dev/urandom | base64 | tr -d '/+=')
  keytool -genkeypair -keystore "$KS" -storetype PKCS12 -storepass "$KP" -keypass "$KP" \
    -alias canta -keyalg RSA -keysize 2048 -validity 10000 -dname "CN=Canta Conmigo"
  [ -n "${KEYSTORE_PASS:-}" ] || { umask 077; printf '%s' "$KP" > "$T/release.pass"; }
fi
[ -n "$KP" ] || KP=$(cat "$T/release.pass")

rm -rf "$B"; mkdir -p "$B/classes" "$B/apk" "$B/signer"
javac -nowarn -Xlint:-options --release 8 -encoding UTF-8 -cp "$T/android-all.jar" \
  -d "$B/classes" $(find src -name '*.java')
java -cp "$T/dx.jar" com.android.dx.command.Main --dex --min-sdk-version=24 --output="$B/apk/classes.dex" "$B/classes"
python3 tools/axml.py "$B/apk/AndroidManifest.xml"
(cd "$B/apk" && zip -q -X -9 ../unsigned.apk AndroidManifest.xml classes.dex)

javac -nowarn -cp "$T/apksig.jar" -d "$B/signer" tools/Sign.java
java --add-exports java.base/sun.security.x509=ALL-UNNAMED -cp "$T/apksig.jar:$B/signer" Sign "$KS" "$KP" canta "$B/unsigned.apk" dist/CantaConmigo.apk
ls -la dist/CantaConmigo.apk
