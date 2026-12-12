// Salida de audio de baja latencia con Oboe (AAudio/OpenSL ES).
// El callback de Oboe pide N muestras; el renderizador trabaja en bloques fijos
// de 256, así que un pequeño FIFO adapta ambos tamaños sin asignar memoria.
#pragma once

#include <oboe/Oboe.h>

#include <memory>
#include <mutex>
#include <string>
#include <vector>

#include "../engine/SpatialRenderer.h"

namespace orbita {

struct MappedTrack {
    const int16_t* data = nullptr;
    size_t bytes = 0;
    int64_t frames = 0;
};

class OboeEngine : public oboe::AudioStreamDataCallback, public oboe::AudioStreamErrorCallback {
public:
    ~OboeEngine() override;

    // Carga las pistas PCM (int16 estéreo) y la HRTF; abre el audio a sampleRate.
    std::string load(const std::vector<std::string>& pcmPaths, int sampleRate,
                     const std::string& hrtfPath);
    std::string loadHrtf(const std::string& hrtfPath);
    void release();

    SpatialRenderer* renderer() { return renderer_.get(); }
    std::string status();

    oboe::DataCallbackResult onAudioReady(oboe::AudioStream* stream, void* audioData,
                                          int32_t numFrames) override;
    void onErrorAfterClose(oboe::AudioStream* stream, oboe::Result error) override;

private:
    bool openStream();
    void closeStream();
    void unmapTracks();

    std::mutex lock_;
    std::shared_ptr<oboe::AudioStream> stream_;
    std::unique_ptr<SpatialRenderer> renderer_;
    std::vector<MappedTrack> tracks_;
    int sampleRate_ = 48000;
    std::string hrtfPath_;
    float fifoL_[SpatialRenderer::kBlock] = {};
    float fifoR_[SpatialRenderer::kBlock] = {};
    int fifoPos_ = SpatialRenderer::kBlock;
    int restarts_ = 0;
};

}  // namespace orbita
