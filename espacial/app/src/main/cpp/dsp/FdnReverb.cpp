#include "FdnReverb.h"

#include <algorithm>
#include <cmath>

namespace orbita {

namespace {
// Longitudes base (muestras a 48 kHz), primos para evitar resonancias comunes.
constexpr int kBase[FdnReverb::kLines] = {1031, 1327, 1523, 1801, 2053, 2377, 2593, 2939};
constexpr float kMaxSize = 1.5f;
constexpr float kInSign[FdnReverb::kLines] = {1, -1, 1, -1, 1, 1, -1, -1};
constexpr float kOutL[FdnReverb::kLines] = {1, -1, 1, -1, 1, -1, 1, -1};
constexpr float kOutR[FdnReverb::kLines] = {1, 1, -1, -1, 1, 1, -1, -1};

// Hadamard 8x8 rápida, normalizada (matriz ortogonal: la red no explota).
inline void hadamard8(float* x) {
    for (int h = 1; h < 8; h <<= 1) {
        for (int i = 0; i < 8; i += h << 1) {
            for (int j = i; j < i + h; ++j) {
                const float a = x[j];
                const float b = x[j + h];
                x[j] = a + b;
                x[j + h] = a - b;
            }
        }
    }
    const float s = 0.35355339f;  // 1/sqrt(8)
    for (int i = 0; i < 8; ++i) x[i] *= s;
}
}  // namespace

FdnReverb::FdnReverb(float sampleRate) : sr_(sampleRate) {
    const float scale = sampleRate / 48000.f;
    for (int i = 0; i < kLines; ++i) {
        lines_[i].assign(static_cast<size_t>(kBase[i] * scale * kMaxSize) + 4, 0.f);
    }
    pre_.assign(static_cast<size_t>(0.05f * sampleRate) + 4, 0.f);
    preLen_ = static_cast<int>(0.012f * sampleRate);
    setParams(1.4f, 0.45f, 1.f);
}

void FdnReverb::setParams(float rt60, float damping, float size) {
    size = std::clamp(size, 0.5f, kMaxSize);
    rt60 = std::max(rt60, 0.1f);
    const float scale = sr_ / 48000.f;
    for (int i = 0; i < kLines; ++i) {
        len_[i] = std::min(static_cast<int>(kBase[i] * scale * size),
                           static_cast<int>(lines_[i].size()) - 1);
        if (pos_[i] >= len_[i]) pos_[i] = 0;
        // Ganancia de realimentación para que la cola caiga 60 dB en rt60.
        fb_[i] = std::pow(10.f, -3.f * static_cast<float>(len_[i]) / (sr_ * rt60));
        const float cutoff = 16000.f * std::pow(0.08f, std::clamp(damping, 0.f, 1.f));
        damp_[i].a = OnePole::coefFor(cutoff, sr_);
    }
}

void FdnReverb::reset() {
    for (auto& l : lines_) std::fill(l.begin(), l.end(), 0.f);
    std::fill(pre_.begin(), pre_.end(), 0.f);
    for (auto& d : damp_) d.reset();
    pos_.fill(0);
    prePos_ = 0;
}

void FdnReverb::process(const float* in, float* outL, float* outR, int n) {
    float s[kLines];
    const int preSize = static_cast<int>(pre_.size());
    for (int t = 0; t < n; ++t) {
        // Pre-retardo: separa la reverb del sonido directo (mejor externalización).
        pre_[prePos_] = in[t];
        int rd = prePos_ - preLen_;
        if (rd < 0) rd += preSize;
        const float x = pre_[rd];
        prePos_ = (prePos_ + 1) % preSize;

        for (int i = 0; i < kLines; ++i) s[i] = lines_[i][pos_[i]];

        float l = 0.f;
        float r = 0.f;
        for (int i = 0; i < kLines; ++i) {
            l += kOutL[i] * s[i];
            r += kOutR[i] * s[i];
        }
        outL[t] += l * 0.35f;
        outR[t] += r * 0.35f;

        hadamard8(s);
        for (int i = 0; i < kLines; ++i) {
            const float v = damp_[i].process(s[i] * fb_[i]) + kInSign[i] * x;
            lines_[i][pos_[i]] = v;
            if (++pos_[i] >= len_[i]) pos_[i] = 0;
        }
    }
}

}  // namespace orbita
