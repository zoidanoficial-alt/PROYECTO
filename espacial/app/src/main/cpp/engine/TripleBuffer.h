// Triple buffer sin bloqueos: un escritor (hilo de control) publica datos y un
// lector (hilo de audio) toma siempre la versión más reciente, sin esperar nunca.
#pragma once

#include <atomic>

namespace orbita {

template <typename T>
class TripleBuffer {
public:
    // Escritor: llena este slot y luego llama publish().
    T& writeSlot() { return buf_[w_]; }
    void publish() { w_ = mid_.exchange(w_ | kDirty, std::memory_order_acq_rel) & kMask; }

    // Lector: devuelve true si había datos nuevos; luego lee con read().
    bool update() {
        if (!(mid_.load(std::memory_order_acquire) & kDirty)) return false;
        r_ = mid_.exchange(r_, std::memory_order_acq_rel) & kMask;
        return true;
    }
    const T& read() const { return buf_[r_]; }

private:
    static constexpr int kDirty = 4;
    static constexpr int kMask = 3;
    T buf_[3];
    std::atomic<int> mid_{1};
    int w_ = 0;
    int r_ = 2;
};

}  // namespace orbita
