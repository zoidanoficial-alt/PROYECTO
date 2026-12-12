// FFT compleja radix-2 iterativa, sin asignar memoria al transformar.
// Se usa para la convolución particionada (HRTF) en el hilo de audio.
#pragma once

#include <cstdint>
#include <vector>

namespace orbita {

struct Cpx {
    float re = 0.f;
    float im = 0.f;
};

class Fft {
public:
    explicit Fft(int n);

    int size() const { return n_; }

    // Transformada directa in situ (sin escalar).
    void forward(Cpx* data) const { transform(data, false); }

    // Transformada inversa in situ, escalada por 1/N.
    void inverse(Cpx* data) const;

private:
    void transform(Cpx* data, bool inverse) const;

    int n_;
    std::vector<uint32_t> rev_;
    std::vector<Cpx> twiddle_;  // e^{-2πik/N}, k < N/2
};

}  // namespace orbita
