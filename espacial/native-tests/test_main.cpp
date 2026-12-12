// Pruebas del motor binaural en escritorio. Verifican con números, no de oído:
// FFT, que la convolución sea exacta, ILD/ITD con la HRTF real, estabilidad al
// mover fuentes, reverb y costo de CPU.
#include <chrono>
#include <cmath>
#include <cstdio>
#include <cstdlib>
#include <random>
#include <vector>

#include "dsp/DspUtil.h"
#include "dsp/Fft.h"
#include "engine/SpatialRenderer.h"
#include "hrtf/HrtfDatabase.h"

using namespace orbita;

static int failures = 0;
#define CHECK(cond, ...)                                  \
    do {                                                  \
        if (cond) {                                       \
            std::printf("  ok    ");                      \
        } else {                                          \
            std::printf("  FALLA ");                      \
            ++failures;                                   \
        }                                                 \
        std::printf(__VA_ARGS__);                         \
        std::printf("\n");                                \
    } while (0)

constexpr float kSr = 44100.f;
constexpr int B = SpatialRenderer::kBlock;

static std::vector<int16_t> noiseTrack(int frames, float amp, unsigned seed, bool stereoSame) {
    std::mt19937 rng(seed);
    std::normal_distribution<float> nd(0.f, amp);
    std::vector<int16_t> d(frames * 2);
    for (int i = 0; i < frames; ++i) {
        float l = std::clamp(nd(rng), -1.f, 1.f);
        float r = stereoSame ? l : std::clamp(nd(rng), -1.f, 1.f);
        d[2 * i] = static_cast<int16_t>(l * 32767.f);
        d[2 * i + 1] = static_cast<int16_t>(r * 32767.f);
    }
    return d;
}

struct Out {
    std::vector<float> l, r;
};

static Out render(SpatialRenderer& R, int blocks) {
    Out o;
    o.l.resize(blocks * B);
    o.r.resize(blocks * B);
    for (int b = 0; b < blocks; ++b) R.renderBlock(o.l.data() + b * B, o.r.data() + b * B);
    return o;
}

static double energy(const std::vector<float>& v, size_t from = 0) {
    double e = 0;
    for (size_t i = from; i < v.size(); ++i) e += double(v[i]) * v[i];
    return e;
}

// Retraso (en muestras) de b respecto de a según la correlación cruzada.
static int xcorrLag(const std::vector<float>& a, const std::vector<float>& b, int maxLag) {
    int best = 0;
    double bestV = -1e30;
    for (int lag = -maxLag; lag <= maxLag; ++lag) {
        double s = 0;
        for (size_t i = maxLag; i + maxLag < a.size(); ++i) s += double(a[i]) * b[i + lag];
        if (s > bestV) {
            bestV = s;
            best = lag;
        }
    }
    return best;
}

static SourceSettings at(float azDeg, float elDeg, float dist) {
    SourceSettings s;
    s.active = true;
    s.track = 0;
    s.cL = 1.f;
    s.cR = 0.f;
    const float az = azDeg * float(M_PI) / 180.f, el = elDeg * float(M_PI) / 180.f;
    s.x = std::sin(az) * std::cos(el) * dist;
    s.y = std::sin(el) * dist;
    s.z = std::cos(az) * std::cos(el) * dist;
    s.gain = 1.f;
    s.reverbSend = 0.f;
    return s;
}

static void testFft() {
    std::printf("FFT\n");
    const int n = 512;
    Fft f(n);
    std::mt19937 rng(1);
    std::uniform_real_distribution<float> u(-1, 1);
    std::vector<Cpx> x(n), X(n);
    for (auto& c : x) c = {u(rng), u(rng)};
    X = x;
    f.forward(X.data());
    double maxErr = 0;
    for (int k = 0; k < n; ++k) {
        double re = 0, im = 0;
        for (int t = 0; t < n; ++t) {
            const double a = -2 * M_PI * k * t / n;
            re += x[t].re * std::cos(a) - x[t].im * std::sin(a);
            im += x[t].re * std::sin(a) + x[t].im * std::cos(a);
        }
        maxErr = std::max(maxErr, std::hypot(re - X[k].re, im - X[k].im));
    }
    CHECK(maxErr < 1e-3, "directa vs DFT: error max %.2e", maxErr);
    f.inverse(X.data());
    double e2 = 0;
    for (int t = 0; t < n; ++t) e2 = std::max<double>(e2, std::hypot(X[t].re - x[t].re, X[t].im - x[t].im));
    CHECK(e2 < 1e-5, "ida y vuelta: error max %.2e", e2);
}

static void testHrtf(HrtfDatabase& db) {
    std::printf("HRTF SOFA (MIT KEMAR)\n");
    std::string err = db.load(KEMAR_SOFA, kSr);
    CHECK(err.empty(), "carga: %s", err.empty() ? "bien" : err.c_str());
    if (!err.empty()) std::exit(1);
    std::printf("        %d mediciones, filtro de %d muestras a %.0f Hz\n", db.measurements(),
                db.filterLength(), kSr);
    std::vector<float> l(db.filterLength()), r(db.filterLength());
    float dl, dr;
    db.getFilter(0, -1, 0, l.data(), r.data(), dl, dr);  // derecha (SOFA y = izquierda)
    const float itdMs = (dl - dr) / kSr * 1000.f;
    std::printf("        a la derecha: retardo izq %.1f, der %.1f muestras (ITD %.2f ms)\n", dl,
                dr, itdMs);
    CHECK(itdMs > 0.4f && itdMs < 1.0f, "ITD a 90° es fisiológico (0.4–1.0 ms): %.2f ms", itdMs);
}

static void testExactConvolution(const std::vector<int16_t>& track) {
    std::printf("Convolución particionada vs. convolución directa\n");
    SpatialRenderer R(kSr);
    R.loadHrtf(KEMAR_SOFA);
    R.setTracks({TrackView{track.data(), int64_t(track.size() / 2)}});
    R.setLevelMatch(false);
    R.setRoom(0.f);
    R.setSource(0, at(50.f, 20.f, 1.f));
    R.play();
    const int blocks = 40;
    Out o = render(R, blocks);

    HrtfDatabase db;
    db.load(KEMAR_SOFA, kSr);
    SourceSettings s = at(50.f, 20.f, 1.f);
    const float d = std::sqrt(s.x * s.x + s.y * s.y + s.z * s.z);
    std::vector<float> hl(db.filterLength()), hr(db.filterLength());
    float dl, dr;
    db.getFilter(s.z / d, -s.x / d, s.y / d, hl.data(), hr.data(), dl, dr);
    FractionalDelay fl(512), fr(512);
    double maxErr = 0, peak = 0;
    for (int n = 0; n < blocks * B; ++n) {
        double yl = 0, yr = 0;
        for (int k = 0; k < (int)hl.size() && k <= n; ++k) {
            const float x = track[2 * (n - k)] / 32768.f;
            yl += hl[k] * x;
            yr += hr[k] * x;
        }
        const float rl = fl.process(float(yl), dl + 1.f);
        const float rr = fr.process(float(yr), dr + 1.f);
        if (n < B) continue;  // el primer bloque es el fade-in intencional al activar la fuente
        maxErr = std::max({maxErr, double(std::fabs(rl - o.l[n])), double(std::fabs(rr - o.r[n]))});
        peak = std::max({peak, std::fabs(double(rl)), std::fabs(double(rr))});
    }
    CHECK(maxErr < 1e-4 * std::max(1.0, peak * 10), "error max %.2e (pico %.3f)", maxErr, peak);
}

static void testLocalization(const std::vector<int16_t>& track) {
    std::printf("Localización (ILD / ITD medidos en la salida)\n");
    struct Case {
        float az, el;
        const char* name;
    } cases[] = {{0, 0, "frente"}, {90, 0, "derecha"}, {-90, 0, "izquierda"},
                 {180, 0, "atrás"},  {0, 60, "arriba"}};
    for (const auto& c : cases) {
        SpatialRenderer R(kSr);
        R.loadHrtf(KEMAR_SOFA);
        R.setTracks({TrackView{track.data(), int64_t(track.size() / 2)}});
        R.setLevelMatch(false);
        R.setRoom(0.f);
        R.setSource(0, at(c.az, c.el, 1.5f));
        R.play();
        Out o = render(R, 80);
        const double ild = 10 * std::log10(energy(o.r, 2048) / energy(o.l, 2048));
        const int lag = xcorrLag(o.l, o.r, 60);  // >0: el derecho va atrasado
        std::printf("        %-9s ILD(der-izq) %+6.1f dB, retraso del der. %+3d muestras\n", c.name,
                    ild, lag);
        if (c.az == 90) CHECK(ild > 6 && lag < -15, "derecha: más fuerte y antes en el oído derecho");
        if (c.az == -90) CHECK(ild < -6 && lag > 15, "izquierda: más fuerte y antes en el oído izquierdo");
        if (c.az == 0 && c.el == 0) CHECK(std::fabs(ild) < 1.5 && std::abs(lag) <= 2, "frente: centrado");
        if (c.az == 180) CHECK(std::fabs(ild) < 2 && std::abs(lag) <= 2, "atrás: centrado");
    }
}

static void testMotionAndReverb(const std::vector<int16_t>& track) {
    std::printf("Fuentes en movimiento + reverb + varias fuentes\n");
    SpatialRenderer R(kSr);
    R.loadHrtf(KEMAR_SOFA);
    R.setTracks({TrackView{track.data(), int64_t(track.size() / 2)}});
    R.setRoom(0.5f);
    for (int i = 0; i < 4; ++i) {
        SourceSettings s = at(i * 90.f, 0, 2.f);
        s.reverbSend = 1.f;
        s.cL = s.cR = 0.5f;
        R.setSource(i, s);
    }
    R.play();
    const int blocks = 300;
    std::vector<float> l(blocks * B), r(blocks * B);
    for (int b = 0; b < blocks; ++b) {
        for (int i = 0; i < 4; ++i) {
            SourceSettings s = at(i * 90.f + b * 4.f, std::sin(b * 0.05f) * 30.f, 1.f + (b % 50) * 0.1f);
            s.reverbSend = 1.f;
            s.cL = s.cR = 0.5f;
            R.setSource(i, s);
        }
        R.renderBlock(l.data() + b * B, r.data() + b * B);
    }
    bool finite = true;
    float peak = 0, maxStep = 0;
    for (size_t i = 1; i < l.size(); ++i) {
        finite &= std::isfinite(l[i]) && std::isfinite(r[i]);
        peak = std::max({peak, std::fabs(l[i]), std::fabs(r[i])});
        maxStep = std::max({maxStep, std::fabs(l[i] - l[i - 1]), std::fabs(r[i] - r[i - 1])});
    }
    CHECK(finite, "sin NaN/infinitos");
    CHECK(peak <= 1.f, "sin saturar (pico %.3f)", peak);
    std::printf("        salto max entre muestras %.3f\n", maxStep);

    // Cola de reverb al pausar.
    R.pause();
    Out tail = render(R, 20);
    CHECK(energy(tail.l) > 1e-4, "al pausar queda cola de reverb (energía %.2e)", energy(tail.l));
    Out later = render(R, 600);
    double lateE = 0;
    for (int i = (int)later.l.size() - 4096; i < (int)later.l.size(); ++i) lateE += later.l[i] * later.l[i];
    CHECK(lateE < 1e-6, "la reverb se apaga sola (energía final %.2e)", lateE);
}

static void testAbLevelMatch(const std::vector<int16_t>& track) {
    std::printf("A/B con volumen igualado\n");
    SpatialRenderer R(kSr);
    R.loadHrtf(KEMAR_SOFA);
    R.setTracks({TrackView{track.data(), int64_t(track.size() / 2)}});
    SourceSettings a = at(-30, 0, 2), b = at(30, 0, 2);
    a.cL = 1, a.cR = 0;
    b.cL = 0, b.cR = 1;
    R.setSource(0, a);
    R.setSource(1, b);
    R.play();
    Out sp = render(R, 1200);  // ~7 s para que la igualación converja
    R.setSpatial(false);
    Out orig = render(R, 200);
    const size_t n = 200 * B;
    double es = 0, eo = 0;
    for (size_t i = sp.l.size() - n; i < sp.l.size(); ++i) es += sp.l[i] * sp.l[i] + sp.r[i] * sp.r[i];
    for (size_t i = 20 * B; i < n; ++i) eo += orig.l[i] * orig.l[i] + orig.r[i] * orig.r[i];
    eo *= double(n) / (n - 20 * B);
    const double diffDb = 10 * std::log10(es / eo);
    CHECK(std::fabs(diffDb) < 1.0, "espacial vs original: %+.2f dB", diffDb);
}

static void testCpu(const std::vector<int16_t>& track) {
    std::printf("Costo de CPU\n");
    SpatialRenderer R(kSr);
    R.loadHrtf(KEMAR_SOFA);
    R.setTracks({TrackView{track.data(), int64_t(track.size() / 2)}});
    for (int i = 0; i < SpatialRenderer::kMaxSources; ++i) {
        SourceSettings s = at(i * 22.5f, 0, 2);
        s.cL = s.cR = 0.5f;
        R.setSource(i, s);
    }
    R.play();
    const int blocks = int(10 * kSr / B);
    std::vector<float> l(B), r(B);
    const auto t0 = std::chrono::steady_clock::now();
    for (int b = 0; b < blocks; ++b) R.renderBlock(l.data(), r.data());
    const double sec = std::chrono::duration<double>(std::chrono::steady_clock::now() - t0).count();
    std::printf("        16 fuentes, 10 s de audio en %.3f s (%.1f%% de un núcleo de esta PC)\n", sec,
                sec / 10 * 100);
}

int main() {
    const int frames = int(kSr * 12);
    auto track = noiseTrack(frames, 0.1f, 42, false);
    HrtfDatabase db;
    testFft();
    testHrtf(db);
    testExactConvolution(track);
    testLocalization(track);
    testMotionAndReverb(track);
    testAbLevelMatch(track);
    testCpu(track);
    std::printf(failures ? "\n%d FALLAS\n" : "\nTodo bien\n", failures);
    return failures ? 1 : 0;
}
