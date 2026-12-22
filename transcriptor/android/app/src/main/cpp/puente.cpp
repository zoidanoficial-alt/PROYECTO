// Puente JNI con whisper.cpp.
#include <jni.h>
#include <atomic>
#include <cstring>
#include <string>

#include "ggml-backend.h"
#include "whisper.h"

static std::atomic<bool> g_cancelar{false};

struct Escucha {
    JNIEnv *env;
    jobject objeto;
    jmethodID progreso;
};

static std::string texto(JNIEnv *env, jstring s) {
    const char *c = env->GetStringUTFChars(s, nullptr);
    std::string r(c);
    env->ReleaseStringUTFChars(s, c);
    return r;
}

extern "C" JNIEXPORT jlong JNICALL
Java_mx_zoidan_transcriptor_Whisper_cargar(JNIEnv *env, jobject, jstring libs, jstring modelo) {
    static bool listo = false;
    if (!listo) {
        ggml_backend_load_all_from_path(texto(env, libs).c_str());
        listo = true;
    }
    if (ggml_backend_dev_count() == 0) return 0;
    whisper_context_params p = whisper_context_default_params();
    p.use_gpu = false;
    return reinterpret_cast<jlong>(whisper_init_from_file_with_params(texto(env, modelo).c_str(), p));
}

extern "C" JNIEXPORT void JNICALL
Java_mx_zoidan_transcriptor_Whisper_liberar(JNIEnv *, jobject, jlong ctx) {
    whisper_free(reinterpret_cast<whisper_context *>(ctx));
}

extern "C" JNIEXPORT void JNICALL
Java_mx_zoidan_transcriptor_Whisper_cancelar(JNIEnv *, jobject, jboolean valor) {
    g_cancelar = valor;
}

// Devuelve el idioma detectado, o null si falló o se canceló.
extern "C" JNIEXPORT jstring JNICALL
Java_mx_zoidan_transcriptor_Whisper_transcribir(JNIEnv *env, jobject, jlong ptr, jfloatArray audio, jstring idioma,
                                                jstring vad, jint hilos, jobject escucha) {
    auto *ctx = reinterpret_cast<whisper_context *>(ptr);
    const std::string rutaVad = texto(env, vad);
    const std::string leng = idioma ? texto(env, idioma) : "auto";
    jclass clase = env->GetObjectClass(escucha);
    Escucha e{env, escucha, env->GetMethodID(clase, "progreso", "(I)V")};
    // El texto viaja como bytes: NewStringUTF no acepta emojis en UTF-8 normal.
    jmethodID segmento = env->GetMethodID(clase, "segmento", "(JJ[B)V");

    whisper_full_params p = whisper_full_default_params(WHISPER_SAMPLING_GREEDY);
    p.n_threads = hilos;
    p.language = leng.c_str();
    p.no_context = true;
    p.suppress_nst = true;
    p.print_progress = p.print_realtime = p.print_special = p.print_timestamps = false;
    p.vad = true;
    p.vad_model_path = rutaVad.c_str();
    p.vad_params.speech_pad_ms = 200;
    p.progress_callback = [](whisper_context *, whisper_state *, int n, void *d) {
        auto *x = static_cast<Escucha *>(d);
        x->env->CallVoidMethod(x->objeto, x->progreso, n);
    };
    p.progress_callback_user_data = &e;
    p.abort_callback = [](void *) { return g_cancelar.load(); };

    jfloat *datos = env->GetFloatArrayElements(audio, nullptr);
    const int r = whisper_full(ctx, p, datos, env->GetArrayLength(audio));
    env->ReleaseFloatArrayElements(audio, datos, JNI_ABORT);
    if (r != 0 || g_cancelar) return nullptr;

    const int n = whisper_full_n_segments(ctx);
    for (int i = 0; i < n; i++) {
        const char *t = whisper_full_get_segment_text(ctx, i);
        const auto largo = static_cast<jsize>(strlen(t));
        jbyteArray bytes = env->NewByteArray(largo);
        env->SetByteArrayRegion(bytes, 0, largo, reinterpret_cast<const jbyte *>(t));
        env->CallVoidMethod(escucha, segmento, static_cast<jlong>(whisper_full_get_segment_t0(ctx, i)),
                            static_cast<jlong>(whisper_full_get_segment_t1(ctx, i)), bytes);
        env->DeleteLocalRef(bytes);
    }
    const char *l = n > 0 ? whisper_lang_str(whisper_full_lang_id(ctx)) : nullptr;
    return env->NewStringUTF(l ? l : "");
}
