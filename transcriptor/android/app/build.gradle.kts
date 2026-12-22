import java.util.Properties

plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

// firma.properties y la llave viven fuera del repositorio (ver README).
val firma = Properties().apply {
    rootProject.file("firma.properties").takeIf { it.exists() }?.inputStream()?.use { load(it) }
}

android {
    namespace = "mx.zoidan.transcriptor"
    compileSdk = 35
    ndkVersion = "27.2.12479018"

    defaultConfig {
        applicationId = "mx.zoidan.transcriptor"
        minSdk = 26
        targetSdk = 34
        versionCode = 2
        versionName = "1.1"
        // -Pabi=x86_64 compila para el emulador.
        ndk { abiFilters += (findProperty("abi") as String? ?: "arm64-v8a") }
        externalNativeBuild {
            cmake { arguments += listOf("-DANDROID_STL=c++_shared", "-DCMAKE_BUILD_TYPE=Release") }
        }
    }
    signingConfigs {
        if (!firma.isEmpty) create("propia") {
            storeFile = file(firma.getProperty("archivo"))
            storePassword = firma.getProperty("clave")
            keyAlias = firma.getProperty("alias")
            keyPassword = firma.getProperty("clave")
        }
    }
    buildTypes {
        release { signingConfig = signingConfigs.findByName("propia") ?: signingConfigs["debug"] }
    }
    externalNativeBuild {
        cmake { path = file("src/main/cpp/CMakeLists.txt"); version = "3.22.1" }
    }
    // yt-dlp corre como ejecutable y ggml elige su variante de CPU: ambos necesitan los .so en disco.
    packaging { jniLibs { useLegacyPackaging = true } }
    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    kotlinOptions { jvmTarget = "17" }
}

// La pantalla es la misma que la de la computadora.
val copiarPantalla by tasks.registering(Copy::class) {
    from("../../web/index.html")
    into(layout.buildDirectory.dir("pantalla"))
}
android.sourceSets["main"].assets.srcDir(layout.buildDirectory.dir("pantalla"))
tasks.named("preBuild") { dependsOn(copiarPantalla) }

dependencies {
    implementation("io.github.junkfood02.youtubedl-android:library:0.18.1")
    implementation("com.google.mlkit:translate:17.0.3")
    testImplementation("junit:junit:4.13.2")
    testImplementation("org.json:json:20240303")
}
