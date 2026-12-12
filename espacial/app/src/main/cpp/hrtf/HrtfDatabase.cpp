#include "HrtfDatabase.h"

#include <algorithm>
#include <cmath>
#include <cstdlib>
#include <vector>

#include "mysofa.h"

namespace orbita {

HrtfDatabase::~HrtfDatabase() {
    if (easy_) mysofa_close(easy_);
}

std::string HrtfDatabase::load(const std::string& path, float sampleRate) {
    int len = 0;
    int err = 0;
    // Normaliza el volumen, recorta el inicio de cada respuesta (el retardo se
    // guarda aparte como ITD) y remuestrea a la frecuencia del audio.
    sampleRateHint_ = sampleRate;
    MYSOFA_EASY* e = mysofa_open(path.c_str(), sampleRate, &len, &err);
    if (!e || err != MYSOFA_OK) {
        if (e) mysofa_close(e);
        return "No se pudo leer el archivo SOFA (código " + std::to_string(err) + ")";
    }
    if (e->hrtf->R != 2) {
        mysofa_close(e);
        return "El archivo SOFA no tiene 2 oídos";
    }
    alignOnsets(e->hrtf);
    if (easy_) mysofa_close(easy_);
    easy_ = e;
    filterLength_ = len;
    measurements_ = static_cast<int>(e->hrtf->M);
    sampleRate_ = sampleRate;
    const auto slash = path.find_last_of('/');
    name_ = slash == std::string::npos ? path : path.substr(slash + 1);
    return "";
}

// Separa el ITD de las respuestas: detecta dónde empieza cada HRIR (umbral de
// -20 dB respecto a su pico), la recorre para que todas empiecen igual y guarda
// ese recorrido como retardo por medición y oído. Así libmysofa interpola
// formas de onda alineadas (sin filtro peine) e interpola el ITD aparte, y el
// motor lo aplica con un retardo fraccional suave.
void HrtfDatabase::alignOnsets(MYSOFA_HRTF* h) {
    const int n = static_cast<int>(h->N);
    const int filters = static_cast<int>(h->M * h->R);
    const float sr = h->DataSamplingRate.values ? h->DataSamplingRate.values[0] : sampleRateHint_;
    const bool perFilter = h->DataDelay.elements == static_cast<unsigned>(filters);
    std::vector<float> baseDelay(filters, 0.f);
    for (int i = 0; i < filters; ++i) {
        if (perFilter) baseDelay[i] = h->DataDelay.values[i];
        else if (h->DataDelay.elements >= h->R && h->DataDelay.values)
            baseDelay[i] = h->DataDelay.values[i % h->R];
    }
    constexpr int kLead = 4;  // muestras que se dejan antes del inicio
    std::vector<float> tmp(n);
    auto* delays = static_cast<float*>(std::malloc(sizeof(float) * filters));
    if (!delays) return;
    for (int i = 0; i < filters; ++i) {
        float* ir = h->DataIR.values + static_cast<size_t>(i) * n;
        float peak = 0.f;
        for (int k = 0; k < n; ++k) peak = std::max(peak, std::fabs(ir[k]));
        int onset = 0;
        while (onset < n && std::fabs(ir[onset]) < 0.1f * peak) ++onset;
        const int shift = std::max(0, std::min(onset - kLead, n - 1));
        std::fill(tmp.begin(), tmp.end(), 0.f);
        std::copy(ir + shift, ir + n, tmp.begin());
        std::copy(tmp.begin(), tmp.end(), ir);
        // libmysofa guarda los retardos en segundos (los multiplicamos de vuelta en getFilter).
        delays[i] = baseDelay[i] / sr + static_cast<float>(shift) / sr;
    }
    std::free(h->DataDelay.values);
    h->DataDelay.values = delays;
    h->DataDelay.elements = filters;
}

void HrtfDatabase::getFilter(float x, float y, float z, float* irL, float* irR, float& delayL,
                             float& delayR) {
    float dl = 0.f;
    float dr = 0.f;
    mysofa_getfilter_float(easy_, x, y, z, irL, irR, &dl, &dr);
    // libmysofa entrega los retardos en segundos.
    delayL = dl * sampleRate_;
    delayR = dr * sampleRate_;
    if (!std::isfinite(delayL)) delayL = 0.f;
    if (!std::isfinite(delayR)) delayR = 0.f;
}

}  // namespace orbita
