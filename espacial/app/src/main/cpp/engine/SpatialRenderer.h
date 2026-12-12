// Motor de render binaural: toma objetos de audio (cada uno sale de una pista y
// tiene posición 3D) y produce estéreo binaural para audífonos.
//
// Por objeto:  pista → convolución HRTF particionada (HRIR interpolada, con
//              crossfade al moverse) → filtro de aire por distancia →
//              retardo fraccional por oído (ITD) → ganancia por distancia.
// Global:      reverb FDN (envío por objeto) → igualación de volumen para el A/B
//              → mezcla A/B (original ↔ espacial) → limitador.
//
// Hilos:
//  - Control (UI/JNI): setSource, setRoom, play, seek, ...   (nunca bloquea al audio)
//  - Audio (callback de Oboe): renderBlock()                 (sin locks ni malloc)
//  - loadHrtf / setTracks / resetAudioState: solo con el stream de audio detenido.
#pragma once

#include <atomic>
#include <cstdint>
#include <memory>
#include <string>
#include <vector>

#include "../dsp/DspUtil.h"
#include "../dsp/FdnReverb.h"
#include "../dsp/Fft.h"
#include "../hrtf/HrtfDatabase.h"
#include "TripleBuffer.h"

namespace orbita {

// Pista PCM int16 estéreo intercalada (normalmente un archivo mapeado en memoria).
struct TrackView {
    const int16_t* data = nullptr;
    int64_t frames = 0;
};

// Lo que el hilo de control dice de cada objeto.
struct SourceSettings {
    bool active = false;
    int track = 0;
    float cL = 0.5f;  // mezcla de canales de la pista: entrada = cL*L + cR*R
    float cR = 0.5f;
    // Posición relativa a la cabeza (ya con la rotación del head tracking aplicada).
    // X derecha, Y arriba, Z adelante; en metros.
    float x = 0.f;
    float y = 0.f;
    float z = 2.f;
    float gain = 1.f;        // volumen del objeto (lineal)
    float reverbSend = 1.f;  // 0..1
};

class SpatialRenderer {
public:
    static constexpr int kBlock = 256;
    static constexpr int kN = 2 * kBlock;
    static constexpr int kMaxPartitions = 16;  // HRIR de hasta 4096 muestras
    static constexpr int kMaxSources = 16;

    struct SourceParams;  // "foto" de un objeto que el hilo de audio consume

    explicit SpatialRenderer(float sampleRate);
    ~SpatialRenderer();

    float sampleRate() const { return sr_; }

    // ---- Solo con el audio detenido ----
    std::string loadHrtf(const std::string& path);
    void setTracks(const std::vector<TrackView>& tracks);
    void resetAudioState();

    // ---- Hilo de control ----
    void setSource(int index, const SourceSettings& s);
    void setRoom(float amount) { room_.store(amount); }
    void setRoomShape(float rt60, float damping, float size);
    void setSpatial(bool on) { abTarget_.store(on ? 1.f : 0.f); }
    void setLevelMatch(bool on) { levelMatch_.store(on); }
    void play();
    void pause() { playing_.store(false); }
    void seek(int64_t frame) { seekReq_.store(frame < 0 ? 0 : frame); }
    bool isPlaying() const { return playing_.load(); }
    int64_t position() const { return playhead_.load(); }
    int64_t length() const { return length_; }
    const HrtfDatabase& hrtf() const { return hrtf_; }
    float cpuLoad() const { return load_.load(); }

    // ---- Hilo de audio ----
    // Escribe kBlock muestras en outL/outR.
    void renderBlock(float* outL, float* outR);

private:
    struct ControlState;
    struct RtState;

    void publish(int index);
    void computeHrir(ControlState& c, float sx, float sy, float sz);
    void processSource(RtState& rt, const SourceParams& cur, const SourceParams* prev,
                       bool playing, int64_t pos, float* outL, float* outR, float* rev,
                       float room);

    float sr_;
    Fft fft_;
    HrtfDatabase hrtf_;
    uint32_t hrtfVersion_ = 1;
    std::vector<TrackView> tracks_;
    int64_t length_ = 0;

    std::vector<std::unique_ptr<ControlState>> control_;
    std::vector<std::unique_ptr<TripleBuffer<SourceParams>>> mailbox_;
    std::vector<std::unique_ptr<RtState>> rt_;
    std::vector<float> irL_, irR_;
    std::vector<Cpx> ctrlScratch_;

    // Estado del hilo de audio
    FdnReverb reverb_;
    Limiter limiter_;
    std::vector<Cpx> scratchX_, scratchZ_, scratchZ2_;
    std::vector<float> mixL_, mixR_, rev_, origL_, origR_;
    float eOrig_ = 0.f, eSpat_ = 0.f, match_ = 1.f, ab_ = 1.f;

    std::atomic<bool> playing_{false};
    std::atomic<int64_t> playhead_{0};
    std::atomic<int64_t> seekReq_{-1};
    std::atomic<float> room_{0.35f};
    std::atomic<float> abTarget_{1.f};
    std::atomic<bool> levelMatch_{true};
    std::atomic<float> load_{0.f};
    std::atomic<float> rt60_{1.4f}, damping_{0.45f}, size_{1.f};
    std::atomic<bool> roomDirty_{false};
};

}  // namespace orbita
