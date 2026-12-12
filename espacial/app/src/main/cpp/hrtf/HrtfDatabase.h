// Carga HRTFs reales desde archivos SOFA (libmysofa) y entrega, para cualquier
// dirección, el par de respuestas al impulso (izq./der.) ya interpoladas y
// remuestreadas, con el retardo interaural (ITD) separado.
//
// Solo se usa desde el hilo de control (no es seguro entre hilos ni de tiempo real).
#pragma once

#include <string>
#include <vector>

struct MYSOFA_EASY;
struct MYSOFA_HRTF;

namespace orbita {

class HrtfDatabase {
public:
    HrtfDatabase() = default;
    ~HrtfDatabase();
    HrtfDatabase(const HrtfDatabase&) = delete;
    HrtfDatabase& operator=(const HrtfDatabase&) = delete;

    // Devuelve "" si todo bien, o un mensaje de error.
    std::string load(const std::string& path, float sampleRate);

    bool loaded() const { return easy_ != nullptr; }
    int filterLength() const { return filterLength_; }
    int measurements() const { return measurements_; }
    const std::string& name() const { return name_; }

    // Dirección en coordenadas SOFA (x adelante, y izquierda, z arriba).
    // irL/irR deben tener filterLength() muestras. Retardos en muestras.
    void getFilter(float x, float y, float z, float* irL, float* irR, float& delayL,
                   float& delayR);

private:
    void alignOnsets(MYSOFA_HRTF* h);

    MYSOFA_EASY* easy_ = nullptr;
    float sampleRateHint_ = 48000.f;
    int filterLength_ = 0;
    int measurements_ = 0;
    float sampleRate_ = 48000.f;
    std::string name_;
};

}  // namespace orbita
