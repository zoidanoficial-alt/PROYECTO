#include "Fft.h"

#include <cmath>
#include <stdexcept>
#include <utility>

namespace orbita {

Fft::Fft(int n) : n_(n) {
    if (n < 2 || (n & (n - 1)) != 0) throw std::invalid_argument("FFT size must be a power of two");
    int bits = 0;
    while ((1 << bits) < n) ++bits;
    rev_.resize(n);
    for (int i = 0; i < n; ++i) {
        uint32_t r = 0;
        for (int b = 0; b < bits; ++b)
            if (i & (1 << b)) r |= 1u << (bits - 1 - b);
        rev_[i] = r;
    }
    twiddle_.resize(n / 2);
    for (int k = 0; k < n / 2; ++k) {
        const double a = -2.0 * M_PI * k / n;
        twiddle_[k].re = static_cast<float>(std::cos(a));
        twiddle_[k].im = static_cast<float>(std::sin(a));
    }
}

void Fft::transform(Cpx* a, bool inverse) const {
    const int n = n_;
    for (int i = 0; i < n; ++i) {
        const int j = static_cast<int>(rev_[i]);
        if (i < j) std::swap(a[i], a[j]);
    }
    const float sign = inverse ? -1.f : 1.f;
    for (int len = 2; len <= n; len <<= 1) {
        const int half = len >> 1;
        const int step = n / len;
        for (int i = 0; i < n; i += len) {
            for (int j = 0; j < half; ++j) {
                const Cpx w = twiddle_[j * step];
                const float wr = w.re;
                const float wi = sign * w.im;
                Cpx& u = a[i + j];
                Cpx& v = a[i + j + half];
                const float vr = v.re * wr - v.im * wi;
                const float vi = v.re * wi + v.im * wr;
                v.re = u.re - vr;
                v.im = u.im - vi;
                u.re += vr;
                u.im += vi;
            }
        }
    }
}

void Fft::inverse(Cpx* data) const {
    transform(data, true);
    const float s = 1.f / static_cast<float>(n_);
    for (int i = 0; i < n_; ++i) {
        data[i].re *= s;
        data[i].im *= s;
    }
}

}  // namespace orbita
