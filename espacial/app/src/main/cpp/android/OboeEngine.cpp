#include "OboeEngine.h"

#include <android/log.h>
#include <fcntl.h>
#include <sys/mman.h>
#include <sys/stat.h>
#include <unistd.h>

#include <algorithm>
#include <cstdio>
#include <thread>

#define LOG_TAG "Orbita"
#define LOGW(...) __android_log_print(ANDROID_LOG_WARN, LOG_TAG, __VA_ARGS__)

namespace orbita {

OboeEngine::~OboeEngine() { release(); }

void OboeEngine::release() {
    std::lock_guard<std::mutex> g(lock_);
    closeStream();
    renderer_.reset();
    unmapTracks();
}

void OboeEngine::unmapTracks() {
    for (auto& t : tracks_)
        if (t.data) munmap(const_cast<int16_t*>(t.data), t.bytes);
    tracks_.clear();
}

std::string OboeEngine::load(const std::vector<std::string>& pcmPaths, int sampleRate,
                             const std::string& hrtfPath) {
    std::lock_guard<std::mutex> g(lock_);
    closeStream();
    renderer_.reset();
    unmapTracks();

    // Las pistas decodificadas se mapean en memoria: no ocupan RAM de la app y
    // el sistema las va leyendo del almacenamiento según se necesitan.
    std::vector<TrackView> views;
    for (const auto& p : pcmPaths) {
        const int fd = open(p.c_str(), O_RDONLY);
        if (fd < 0) return "No se pudo abrir " + p;
        struct stat st {};
        fstat(fd, &st);
        MappedTrack t;
        t.bytes = static_cast<size_t>(st.st_size);
        if (t.bytes >= 4) {
            void* m = mmap(nullptr, t.bytes, PROT_READ, MAP_PRIVATE, fd, 0);
            if (m == MAP_FAILED) {
                close(fd);
                return "No se pudo mapear la pista";
            }
            madvise(m, t.bytes, MADV_SEQUENTIAL);
            t.data = static_cast<const int16_t*>(m);
            t.frames = static_cast<int64_t>(t.bytes / 4);
        }
        close(fd);
        tracks_.push_back(t);
        views.push_back(TrackView{t.data, t.frames});
    }

    sampleRate_ = sampleRate;
    renderer_ = std::make_unique<SpatialRenderer>(static_cast<float>(sampleRate));
    hrtfPath_ = hrtfPath;
    std::string err = renderer_->loadHrtf(hrtfPath);
    if (!err.empty()) return err;
    renderer_->setTracks(views);
    if (!openStream()) return "No se pudo abrir la salida de audio";
    return "";
}

std::string OboeEngine::loadHrtf(const std::string& hrtfPath) {
    std::lock_guard<std::mutex> g(lock_);
    if (!renderer_) return "Primero importa una canción";
    const bool wasPlaying = renderer_->isPlaying();
    closeStream();
    std::string err = renderer_->loadHrtf(hrtfPath);
    if (err.empty()) hrtfPath_ = hrtfPath;
    else renderer_->loadHrtf(hrtfPath_);  // regresa a la anterior
    openStream();
    if (wasPlaying) renderer_->play();
    return err;
}

bool OboeEngine::openStream() {
    oboe::AudioStreamBuilder b;
    b.setDirection(oboe::Direction::Output)
        ->setPerformanceMode(oboe::PerformanceMode::LowLatency)
        ->setSharingMode(oboe::SharingMode::Shared)
        ->setFormat(oboe::AudioFormat::Float)
        ->setChannelCount(oboe::ChannelCount::Stereo)
        ->setSampleRate(sampleRate_)
        ->setSampleRateConversionQuality(oboe::SampleRateConversionQuality::Medium)
        ->setUsage(oboe::Usage::Media)
        ->setContentType(oboe::ContentType::Music)
        ->setDataCallback(this)
        ->setErrorCallback(this);
    oboe::Result r = b.openStream(stream_);
    if (r != oboe::Result::OK) {
        LOGW("openStream: %s", oboe::convertToText(r));
        stream_.reset();
        return false;
    }
    fifoPos_ = SpatialRenderer::kBlock;
    r = stream_->requestStart();
    if (r != oboe::Result::OK) LOGW("requestStart: %s", oboe::convertToText(r));
    return r == oboe::Result::OK;
}

void OboeEngine::closeStream() {
    if (stream_) {
        stream_->stop();
        stream_->close();
        stream_.reset();
    }
}

oboe::DataCallbackResult OboeEngine::onAudioReady(oboe::AudioStream*, void* audioData,
                                                  int32_t numFrames) {
    auto* out = static_cast<float*>(audioData);
    SpatialRenderer* r = renderer_.get();
    for (int i = 0; i < numFrames; ++i) {
        if (fifoPos_ >= SpatialRenderer::kBlock) {
            if (r) {
                r->renderBlock(fifoL_, fifoR_);
            } else {
                std::fill(fifoL_, fifoL_ + SpatialRenderer::kBlock, 0.f);
                std::fill(fifoR_, fifoR_ + SpatialRenderer::kBlock, 0.f);
            }
            fifoPos_ = 0;
        }
        out[2 * i] = fifoL_[fifoPos_];
        out[2 * i + 1] = fifoR_[fifoPos_];
        ++fifoPos_;
    }
    return oboe::DataCallbackResult::Continue;
}

// Se llama cuando cambia la salida (conectar/desconectar audífonos o Bluetooth):
// reabrimos el stream para seguir sonando por el dispositivo nuevo.
void OboeEngine::onErrorAfterClose(oboe::AudioStream*, oboe::Result error) {
    if (error != oboe::Result::ErrorDisconnected) return;
    // Reabrimos en otro hilo para no retener el hilo interno de Oboe.
    std::thread([this] {
        std::lock_guard<std::mutex> g(lock_);
        if (!renderer_) return;
        stream_.reset();
        ++restarts_;
        openStream();
    }).detach();
}

std::string OboeEngine::status() {
    std::lock_guard<std::mutex> g(lock_);
    if (!renderer_) return "Sin audio cargado";
    char buf[256];
    double latency = -1;
    int burst = 0;
    int deviceRate = 0;
    if (stream_) {
        auto l = stream_->calculateLatencyMillis();
        if (l) latency = l.value();
        burst = stream_->getFramesPerBurst();
        deviceRate = stream_->getSampleRate();
    }
    const auto& h = renderer_->hrtf();
    std::snprintf(buf, sizeof(buf),
                  "HRTF %s · %d mediciones · %d muestras\n%d Hz · ráfaga %d · latencia %s · CPU %.0f%%",
                  h.name().c_str(), h.measurements(), h.filterLength(), deviceRate, burst,
                  latency >= 0 ? (std::to_string(static_cast<int>(latency)) + " ms").c_str() : "?",
                  renderer_->cpuLoad() * 100.f);
    return buf;
}

}  // namespace orbita
