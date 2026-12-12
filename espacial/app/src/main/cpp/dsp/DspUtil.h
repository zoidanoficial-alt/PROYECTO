// Bloques DSP pequeños: línea de retardo fraccional, filtro de un polo, limitador.
// Todo se reserva al construir; process() nunca asigna memoria.
#pragma once

#include <algorithm>
#include <cmath>
#include <vector>

namespace orbita {

// Línea de retardo con lectura fraccional (Lagrange de 3er orden).
// Se usa para el ITD (diferencia de tiempo interaural) y, más adelante, Doppler.
class FractionalDelay {
public:
    explicit FractionalDelay(int maxDelay = 1024) {
        int size = 4;
        while (size < maxDelay + 8) size <<= 1;
        buf_.assign(size, 0.f);
        mask_ = size - 1;
    }

    void reset() {
        std::fill(buf_.begin(), buf_.end(), 0.f);
        write_ = 0;
    }

    int maxDelay() const { return static_cast<int>(buf_.size()) - 8; }

    // Escribe x y devuelve la muestra retrasada `delay` muestras (delay >= 1).
    float process(float x, float delay) {
        buf_[write_] = x;
        const float d = std::min(std::max(delay, 1.f), static_cast<float>(maxDelay()));
        const int di = static_cast<int>(d);
        const float f = d - static_cast<float>(di);
        // Puntos x[-1], x[0], x[1], x[2] alrededor de la posición de lectura.
        const float xm1 = buf_[(write_ - di + 1) & mask_];
        const float x0 = buf_[(write_ - di) & mask_];
        const float x1 = buf_[(write_ - di - 1) & mask_];
        const float x2 = buf_[(write_ - di - 2) & mask_];
        write_ = (write_ + 1) & mask_;
        // Lagrange de 3er orden con nodos -1, 0, 1, 2 evaluado en f.
        const float c0 = -f * (f - 1.f) * (f - 2.f) / 6.f;
        const float c1 = (f + 1.f) * (f - 1.f) * (f - 2.f) / 2.f;
        const float c2 = -(f + 1.f) * f * (f - 2.f) / 2.f;
        const float c3 = (f + 1.f) * f * (f - 1.f) / 6.f;
        return c0 * xm1 + c1 * x0 + c2 * x1 + c3 * x2;
    }

private:
    std::vector<float> buf_;
    int mask_ = 0;
    int write_ = 0;
};

// Pasa-bajos de un polo (atenuación del aire con la distancia, amortiguación de reverb).
struct OnePole {
    float a = 1.f;  // 1 = sin filtrar
    float z = 0.f;

    static float coefFor(float cutoffHz, float sampleRate) {
        const float c = std::min(cutoffHz, 0.49f * sampleRate);
        return 1.f - std::exp(-2.f * static_cast<float>(M_PI) * c / sampleRate);
    }
    float process(float x) {
        z += a * (x - z);
        return z;
    }
    void reset() { z = 0.f; }
};

// Limitador de picos estéreo: ataque inmediato y liberación suave.
class Limiter {
public:
    void setSampleRate(float sr) { release_ = 1.f - std::exp(-1.f / (0.12f * sr)); }

    void process(float* l, float* r, int n) {
        for (int i = 0; i < n; ++i) {
            const float peak = std::max(std::fabs(l[i]), std::fabs(r[i]));
            const float target = peak > threshold_ ? threshold_ / peak : 1.f;
            if (target < gain_) gain_ = target;
            else gain_ += (target - gain_) * release_;
            l[i] = std::clamp(l[i] * gain_, -1.f, 1.f);
            r[i] = std::clamp(r[i] * gain_, -1.f, 1.f);
        }
    }
    float gainReduction() const { return gain_; }

private:
    float threshold_ = 0.95f;
    float gain_ = 1.f;
    float release_ = 0.0002f;
};

inline float dbToGain(float db) { return std::pow(10.f, db / 20.f); }

}  // namespace orbita
