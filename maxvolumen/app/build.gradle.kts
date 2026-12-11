plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

// En GitHub Actions cada compilación sube el número de versión para que
// el APK nuevo se instale encima del anterior sin desinstalar.
val buildNumber = System.getenv("GITHUB_RUN_NUMBER")?.toIntOrNull() ?: 1

android {
    namespace = "com.maxvolumen.app"
    compileSdk = 35

    defaultConfig {
        applicationId = "com.maxvolumen.app"
        minSdk = 26
        targetSdk = 35
        versionCode = buildNumber
        versionName = "1.0.$buildNumber"
    }

    // Llave fija: así todas las versiones se pueden actualizar una sobre otra.
    signingConfigs {
        create("fixed") {
            storeFile = file("maxvolumen.keystore")
            storePassword = "maxvolumen"
            keyAlias = "maxvolumen"
            keyPassword = "maxvolumen"
        }
    }

    buildTypes {
        release {
            isMinifyEnabled = false
            signingConfig = signingConfigs.getByName("fixed")
        }
        debug {
            signingConfig = signingConfigs.getByName("fixed")
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    kotlinOptions {
        jvmTarget = "17"
    }
    lint {
        abortOnError = false
        checkReleaseBuilds = false
    }
}
