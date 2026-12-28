package com.mimensajero.puente

import android.app.Application

class App : Application() {
    /** Uno por proceso: lo comparten el servicio, la pantalla y el despertador. */
    val enlace by lazy { Enlace { Ajustes(this).vinculo } }
}
