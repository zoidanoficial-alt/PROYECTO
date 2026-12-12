#include "SpatialRenderer.h"

#include <algorithm>
#include <chrono>
#include <cmath>
#include <cstring>

namespace orbita {

// Lo que el hilo de audio necesita de cada objeto (una "foto" publicada).
struct SpatialRenderer::SourceParams {
    bool active = false;
    int track = 0;
    float cL = 0.f, cR = 0.f;
    float gain = 0.f;    // objeto × distancia
    float send = 0.f;    // envío a reverb (sin atenuar por distancia)
    float lpCoef = 1.f;  // absorción del aire
    float delayL = 0.f, delayR = 0.f;  // ITD en muestras
    int partitions = 0;
    uint32_t hrirVersion = 0;
    // Espectro combinado por partición: G = FFT(hL + j·hR).
    Cpx g[kMaxPartitions * kN];
};

struct SpatialRenderer::ControlState {
    SourceSettings settings;
    bool hasHrir = false;
    uint32_t hrtfVersion = 0;
    float dir[3] = {0.f, 0.f, 0.f};
    uint32_t hrirVersion = 0;
    SourceParams staging;
};

struct SpatialRenderer::RtState {
    SourceParams a, b;
    SourceParams* cur = &a;
    SourceParams* prev = &b;
    bool xfade = false;
    bool started = false;
    bool idle = true;
    std::vector<Cpx> fdl = std::vector<Cpx>(kMaxPartitions * kN);
    int fdlPos = 0;
    float prevIn[kBlock] = {};
    float in[kBlock] = {};
    FractionalDelay dL{512}, dR{512};
    OnePole lpL, lpR;
    float gainCur = 0.f, sendCur = 0.f, delayLCur = 0.f, delayRCur = 0.f;

    void clear() {
        std::fill(fdl.begin(), fdl.end(), Cpx{});
        std::memset(prevIn, 0, sizeof(prevIn));
        dL.reset();
        dR.reset();
        lpL.reset();
        lpR.reset();
        gainCur = sendCur = 0.f;
        xfade = false;
    }
};

namespace {
void copyParams(SpatialRenderer::SourceParams* dst, const SpatialRenderer::SourceParams& src,
                bool spectra);
}

SpatialRenderer::SpatialRenderer(float sampleRate)
    : sr_(sampleRate), fft_(kN), reverb_(sampleRate) {
    limiter_.setSampleRate(sampleRate);
    for (int i = 0; i < kMaxSources; ++i) {
        control_.push_back(std::make_unique<ControlState>());
        mailbox_.push_back(std::make_unique<TripleBuffer<SourceParams>>());
        rt_.push_back(std::make_unique<RtState>());
    }
    ctrlScratch_.resize(kN);
    scratchX_.resize(kN);
    scratchZ_.resize(kN);
    scratchZ2_.resize(kN);
    mixL_.resize(kBlock);
    mixR_.resize(kBlock);
    rev_.resize(kBlock);
    origL_.resize(kBlock);
    origR_.resize(kBlock);
}

SpatialRenderer::~SpatialRenderer() = default;

std::string SpatialRenderer::loadHrtf(const std::string& path) {
    std::string err = hrtf_.load(path, sr_);
    if (!err.empty()) return err;
    irL_.assign(hrtf_.filterLength(), 0.f);
    irR_.assign(hrtf_.filterLength(), 0.f);
    ++hrtfVersion_;
    resetAudioState();
    for (int i = 0; i < kMaxSources; ++i) setSource(i, control_[i]->settings);
    return "";
}

void SpatialRenderer::setTracks(const std::vector<TrackView>& tracks) {
    tracks_ = tracks;
    length_ = 0;
    for (const auto& t : tracks_) length_ = std::max(length_, t.frames);
    playing_.store(false);
    playhead_.store(0);
    seekReq_.store(-1);
    resetAudioState();
}

void SpatialRenderer::resetAudioState() {
    for (auto& rt : rt_) {
        rt->clear();
        rt->started = false;
        rt->idle = true;
        rt->cur->partitions = 0;
        rt->cur->active = false;
    }
    reverb_.reset();
    eOrig_ = eSpat_ = 0.f;
    match_ = 1.f;
}

void SpatialRenderer::setRoomShape(float rt60, float damping, float size) {
    rt60_.store(rt60);
    damping_.store(damping);
    size_.store(size);
    roomDirty_.store(true);
}

void SpatialRenderer::play() {
    if (length_ > 0 && playhead_.load() >= length_ && seekReq_.load() < 0) seekReq_.store(0);
    playing_.store(true);
}

// ------------------------------------------------------------------ control

void SpatialRenderer::computeHrir(ControlState& c, float sx, float sy, float sz) {
    const int len = hrtf_.filterLength();
    float dL = 0.f, dR = 0.f;
    hrtf_.getFilter(sx, sy, sz, irL_.data(), irR_.data(), dL, dR);
    const int parts = std::min((len + kBlock - 1) / kBlock, kMaxPartitions);
    for (int p = 0; p < parts; ++p) {
        Cpx* buf = ctrlScratch_.data();
        for (int n = 0; n < kN; ++n) buf[n] = Cpx{};
        for (int n = 0; n < kBlock; ++n) {
            const int idx = p * kBlock + n;
            if (idx >= len) break;
            buf[n].re = irL_[idx];
            buf[n].im = irR_[idx];
        }
        fft_.forward(buf);
        std::memcpy(c.staging.g + p * kN, buf, sizeof(Cpx) * kN);
    }
    c.staging.partitions = parts;
    c.staging.delayL = dL;
    c.staging.delayR = dR;
    c.staging.hrirVersion = ++c.hrirVersion;
    c.hasHrir = true;
    c.hrtfVersion = hrtfVersion_;
}

void SpatialRenderer::setSource(int index, const SourceSettings& s) {
    if (index < 0 || index >= kMaxSources) return;
    ControlState& c = *control_[index];
    c.settings = s;

    float dist = std::sqrt(s.x * s.x + s.y * s.y + s.z * s.z);
    float ux = 0.f, uy = 0.f, uz = 1.f;
    if (dist > 1e-4f) {
        ux = s.x / dist;
        uy = s.y / dist;
        uz = s.z / dist;
    }
    if (s.active && hrtf_.loaded()) {
        const float dot = ux * c.dir[0] + uy * c.dir[1] + uz * c.dir[2];
        if (!c.hasHrir || c.hrtfVersion != hrtfVersion_ || dot < 0.99999f) {
            // Coordenadas SOFA: x adelante, y izquierda, z arriba.
            computeHrir(c, uz, -ux, uy);
            c.dir[0] = ux;
            c.dir[1] = uy;
            c.dir[2] = uz;
        }
    }

    // Modelo de distancia: ley inversa (ref. 1 m, tope +6 dB) y aire que
    // apaga los agudos al alejarse. La reverb no baja con la distancia, así que
    // la proporción directo/reverb también indica lejanía.
    const float d = std::max(dist, 0.3f);
    const float distGain = std::min(1.f / d, 2.f);
    const float cutoff = d <= 1.f ? 20000.f
                                  : std::clamp(20000.f * std::exp(-0.08f * (d - 1.f)), 4000.f,
                                               20000.f);
    SourceParams& p = c.staging;
    p.active = s.active && c.hasHrir && s.track >= 0;
    p.track = s.track;
    p.cL = s.cL;
    p.cR = s.cR;
    p.gain = s.gain * distGain;
    p.send = s.gain * std::clamp(s.reverbSend, 0.f, 1.f);
    p.lpCoef = cutoff >= 19999.f ? 1.f : OnePole::coefFor(cutoff, sr_);
    publish(index);
}

void SpatialRenderer::publish(int index) {
    ControlState& c = *control_[index];
    SourceParams& slot = mailbox_[index]->writeSlot();
    // Solo copiamos los espectros si el slot no tiene ya esa versión.
    copyParams(&slot, c.staging, slot.hrirVersion != c.staging.hrirVersion);
    mailbox_[index]->publish();
}

namespace {
void copyParams(SpatialRenderer::SourceParams* dst, const SpatialRenderer::SourceParams& src,
                bool spectra) {
    dst->active = src.active;
    dst->track = src.track;
    dst->cL = src.cL;
    dst->cR = src.cR;
    dst->gain = src.gain;
    dst->send = src.send;
    dst->lpCoef = src.lpCoef;
    if (spectra) {
        dst->delayL = src.delayL;
        dst->delayR = src.delayR;
        dst->partitions = src.partitions;
        dst->hrirVersion = src.hrirVersion;
        std::memcpy(dst->g, src.g, sizeof(Cpx) * SpatialRenderer::kN * src.partitions);
    }
}
}  // namespace

// ------------------------------------------------------------------ audio

void SpatialRenderer::renderBlock(float* outL, float* outR) {
    const auto t0 = std::chrono::steady_clock::now();
    constexpr int B = kBlock;

    const int64_t req = seekReq_.exchange(-1);
    if (req >= 0) playhead_.store(std::min(req, length_));
    if (roomDirty_.exchange(false)) reverb_.setParams(rt60_.load(), damping_.load(), size_.load());

    bool playing = playing_.load();
    const int64_t pos = playhead_.load();
    if (playing && pos >= length_) {
        playing = false;
        playing_.store(false);
    }

    std::fill(mixL_.begin(), mixL_.end(), 0.f);
    std::fill(mixR_.begin(), mixR_.end(), 0.f);
    std::fill(rev_.begin(), rev_.end(), 0.f);
    const float room = room_.load();

    for (int i = 0; i < kMaxSources; ++i) {
        RtState& rt = *rt_[i];
        if (mailbox_[i]->update()) {
            const SourceParams& np = mailbox_[i]->read();
            const bool newHrir = np.hrirVersion != rt.cur->hrirVersion;
            if (newHrir && rt.started && rt.cur->partitions == np.partitions) {
                std::swap(rt.cur, rt.prev);
                copyParams(rt.cur, np, true);
                rt.xfade = true;
            } else {
                copyParams(rt.cur, np, newHrir);
                if (newHrir) {
                    rt.delayLCur = np.delayL;
                    rt.delayRCur = np.delayR;
                }
            }
        }
        const SourceParams& cur = *rt.cur;
        if (cur.partitions == 0) continue;
        if (!cur.active && rt.gainCur < 1e-5f) {
            if (!rt.idle) {
                rt.clear();
                rt.idle = true;
            }
            continue;
        }
        if (rt.idle) {
            rt.idle = false;
            rt.delayLCur = cur.delayL;
            rt.delayRCur = cur.delayR;
        }
        processSource(rt, cur, rt.xfade ? rt.prev : nullptr, playing, pos, mixL_.data(),
                      mixR_.data(), rev_.data(), room);
        rt.xfade = false;
        rt.started = true;
    }

    reverb_.process(rev_.data(), mixL_.data(), mixR_.data(), B);

    // Original (A): suma directa de las pistas, sin procesar.
    std::fill(origL_.begin(), origL_.end(), 0.f);
    std::fill(origR_.begin(), origR_.end(), 0.f);
    if (playing) {
        for (const auto& t : tracks_) {
            for (int n = 0; n < B; ++n) {
                const int64_t f = pos + n;
                if (f >= t.frames) break;
                origL_[n] += t.data[2 * f] * (1.f / 32768.f);
                origR_[n] += t.data[2 * f + 1] * (1.f / 32768.f);
            }
        }
    }

    // Igualación de volumen: para que el A/B sea justo (lo más fuerte siempre
    // "parece" mejor), el espacial se ajusta al nivel del original.
    float matchTarget = 1.f;
    if (levelMatch_.load()) {
        if (playing) {
            float eo = 0.f, es = 0.f;
            for (int n = 0; n < B; ++n) {
                eo += origL_[n] * origL_[n] + origR_[n] * origR_[n];
                es += mixL_[n] * mixL_[n] + mixR_[n] * mixR_[n];
            }
            const float a = static_cast<float>(B) / (3.f * sr_);
            eOrig_ += a * (eo / B - eOrig_);
            eSpat_ += a * (es / B - eSpat_);
        }
        if (eOrig_ > 1e-8f && eSpat_ > 1e-10f)
            matchTarget = std::clamp(std::sqrt(eOrig_ / eSpat_), 0.25f, 4.f);
        else
            matchTarget = match_;
    }
    const float matchStart = match_;
    match_ += (matchTarget - match_) * std::min(1.f, static_cast<float>(B) / (0.5f * sr_));

    const float abTarget = abTarget_.load();
    const float abStep = 1.f / (0.03f * sr_);
    for (int n = 0; n < B; ++n) {
        const float m = matchStart + (match_ - matchStart) * (n + 1) / B;
        if (ab_ < abTarget) ab_ = std::min(abTarget, ab_ + abStep);
        else if (ab_ > abTarget) ab_ = std::max(abTarget, ab_ - abStep);
        outL[n] = origL_[n] * (1.f - ab_) + mixL_[n] * m * ab_;
        outR[n] = origR_[n] * (1.f - ab_) + mixR_[n] * m * ab_;
    }
    limiter_.process(outL, outR, B);

    if (playing) playhead_.store(std::min(pos + B, length_));

    const auto t1 = std::chrono::steady_clock::now();
    const float used = std::chrono::duration<float>(t1 - t0).count();
    const float budget = static_cast<float>(B) / sr_;
    load_.store(load_.load() * 0.95f + 0.05f * (used / budget));
}

void SpatialRenderer::processSource(RtState& rt, const SourceParams& cur,
                                    const SourceParams* prev, bool playing, int64_t pos,
                                    float* outL, float* outR, float* rev, float room) {
    constexpr int B = kBlock;
    constexpr int N = kN;

    // 1) Entrada mono del objeto.
    float* x = rt.in;
    std::memset(x, 0, sizeof(rt.in));
    if (playing && cur.track >= 0 && cur.track < static_cast<int>(tracks_.size())) {
        const TrackView& t = tracks_[cur.track];
        const float cl = cur.cL * (1.f / 32768.f);
        const float cr = cur.cR * (1.f / 32768.f);
        for (int n = 0; n < B; ++n) {
            const int64_t f = pos + n;
            if (f >= t.frames) break;
            x[n] = cl * t.data[2 * f] + cr * t.data[2 * f + 1];
        }
    }

    // 2) Overlap-save: [bloque anterior | bloque actual] → espectro → FDL.
    Cpx* X = scratchX_.data();
    for (int n = 0; n < B; ++n) {
        X[n].re = rt.prevIn[n];
        X[n].im = 0.f;
        X[B + n].re = x[n];
        X[B + n].im = 0.f;
    }
    std::memcpy(rt.prevIn, x, sizeof(rt.prevIn));
    fft_.forward(X);
    rt.fdlPos = (rt.fdlPos + 1) % kMaxPartitions;
    std::memcpy(rt.fdl.data() + rt.fdlPos * N, X, sizeof(Cpx) * N);

    // 3) Z = Σ X_p · G_p ; como G = HL + j·HR, la parte real de IFFT(Z) es el
    //    oído izquierdo y la imaginaria el derecho (una sola IFFT para ambos).
    auto convolve = [&](const SourceParams& p, Cpx* Z) {
        for (int k = 0; k < N; ++k) Z[k] = Cpx{};
        for (int part = 0; part < p.partitions; ++part) {
            const Cpx* xs = rt.fdl.data() +
                            ((rt.fdlPos - part + kMaxPartitions) % kMaxPartitions) * N;
            const Cpx* g = p.g + part * N;
            for (int k = 0; k < N; ++k) {
                Z[k].re += xs[k].re * g[k].re - xs[k].im * g[k].im;
                Z[k].im += xs[k].re * g[k].im + xs[k].im * g[k].re;
            }
        }
        fft_.inverse(Z);
    };
    Cpx* Z = scratchZ_.data();
    convolve(cur, Z);
    Cpx* Zo = nullptr;
    if (prev) {
        Zo = scratchZ2_.data();
        convolve(*prev, Zo);
    }

    // 4) Por muestra: crossfade de HRIR, aire, ITD, ganancia y envío a reverb.
    const float gTarget = cur.active ? cur.gain : 0.f;
    const float sTarget = cur.active ? cur.send * room : 0.f;
    const float g0 = rt.gainCur, s0 = rt.sendCur;
    const float dl0 = rt.delayLCur, dr0 = rt.delayRCur;
    rt.lpL.a = rt.lpR.a = cur.lpCoef;
    for (int n = 0; n < B; ++n) {
        const float r = static_cast<float>(n + 1) / B;
        float yl = Z[B + n].re;
        float yr = Z[B + n].im;
        if (Zo) {
            yl = Zo[B + n].re * (1.f - r) + yl * r;
            yr = Zo[B + n].im * (1.f - r) + yr * r;
        }
        const float g = g0 + (gTarget - g0) * r;
        yl = rt.lpL.process(yl);
        yr = rt.lpR.process(yr);
        yl = rt.dL.process(yl, dl0 + (cur.delayL - dl0) * r + 1.f);
        yr = rt.dR.process(yr, dr0 + (cur.delayR - dr0) * r + 1.f);
        outL[n] += yl * g;
        outR[n] += yr * g;
        rev[n] += x[n] * (s0 + (sTarget - s0) * r);
    }
    rt.gainCur = gTarget;
    rt.sendCur = sTarget;
    rt.delayLCur = cur.delayL;
    rt.delayRCur = cur.delayR;
}

}  // namespace orbita
