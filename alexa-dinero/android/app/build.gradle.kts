import java.util.Properties

plugins { id("com.android.application") }

// firma.properties (fuera de git): archivo, clave, alias
val firma = rootProject.file("firma.properties").takeIf { it.exists() }
    ?.let { f -> Properties().apply { f.inputStream().use(::load) } }

android {
    namespace = "com.midinero.app"
    compileSdk = 37
    defaultConfig {
        applicationId = "com.midinero.app"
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
    }
}

dependencies {
    testImplementation("junit:junit:4.13.2")
    testImplementation("org.robolectric:robolectric:4.18.1")
}
