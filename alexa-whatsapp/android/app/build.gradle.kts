import java.util.Properties

plugins { id("com.android.application") }

// firma.properties (fuera de git): archivo, clave, alias
val firma = rootProject.file("firma.properties").takeIf { it.exists() }
    ?.let { f -> Properties().apply { f.inputStream().use(::load) } }

android {
    namespace = "com.mimensajero.puente"
    compileSdk = 37
    defaultConfig {
        applicationId = "com.mimensajero.puente"
        minSdk = 26
        targetSdk = 36
        versionCode = 2
        versionName = "1.1"
    }
    signingConfigs {
        if (firma != null) create("propia") {
            storeFile = rootProject.file(firma.getProperty("archivo"))
            storePassword = firma.getProperty("clave")
            keyAlias = firma.getProperty("alias")
            keyPassword = firma.getProperty("clave")
        }
    }
    buildTypes {
        release { signingConfig = signingConfigs.findByName("propia") ?: signingConfigs.getByName("debug") }
    }
    testOptions {
        unitTests.isIncludeAndroidResources = true
        unitTests.all { t ->
            // Prueba opcional contra un relevo de verdad.
            listOf("RELEVO_ENLACE").forEach { k -> System.getenv(k)?.let { t.environment(k, it) } }
        }
    }
}

dependencies {
    implementation("androidx.core:core:1.17.0")
    implementation("com.squareup.okhttp3:okhttp:5.5.1")
    testImplementation("junit:junit:4.13.2")
    testImplementation("org.robolectric:robolectric:4.18.1")
    testImplementation("com.squareup.okhttp3:mockwebserver3:5.5.1")
}
