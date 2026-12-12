// Reverberación tardía con una Feedback Delay Network de 8 líneas
// (matriz de Hadamard, amortiguación por línea y salidas decorrelacionadas L/R).
// Las reflexiones tempranas por método de imágenes llegan en la Fase 2.
#pragma once

#include <array>
#include <vector>

#include "DspUtil.h"

namespace orbita {

class FdnReverb {
public:
    static constexpr int kLines = 8;

    explicit FdnReverb(float sampleRate);

    // rt60 en segundos, damping 0..1 (más = más oscuro), size 0.5..1.5.
    // Seguro de llamar desde el hilo de audio (no asigna memoria).
    void setParams(float rt60, float damping, float size);

    void reset();

    // Mezcla `in` (mono) y SUMA la reverb a outL/outR.
    void process(const float* in, float* outL, float* outR, int n);

private:
    float sr_;
    std::array<std::vector<float>, kLines> lines_;
    std::array<int, kLines> len_{};
    std::array<int, kLines> pos_{};
    std::array<float, kLines> fb_{};
    std::array<OnePole, kLines> damp_{};
    std::vector<float> pre_;
    int preLen_ = 1;
    int prePos_ = 0;
};

}  // namespace orbita
