// Puente JNI entre Kotlin (com.orbita.espacial.audio.NativeEngine) y el motor C++.
#include <jni.h>

#include <memory>
#include <string>
#include <vector>

#include "OboeEngine.h"

using orbita::OboeEngine;
using orbita::SourceSettings;

namespace {
OboeEngine& engine() {
    static OboeEngine e;  // un solo motor por proceso
    return e;
}

std::string str(JNIEnv* env, jstring s) {
    if (!s) return {};
    const char* c = env->GetStringUTFChars(s, nullptr);
    std::string out(c);
    env->ReleaseStringUTFChars(s, c);
    return out;
}

jstring jstr(JNIEnv* env, const std::string& s) { return env->NewStringUTF(s.c_str()); }
}  // namespace

#define FN(ret, name) extern "C" JNIEXPORT ret JNICALL Java_com_orbita_espacial_audio_NativeEngine_##name

FN(jstring, nativeLoad)(JNIEnv* env, jobject, jobjectArray paths, jint sampleRate, jstring hrtf) {
    std::vector<std::string> p;
    const jsize n = env->GetArrayLength(paths);
    for (jsize i = 0; i < n; ++i) {
        auto s = static_cast<jstring>(env->GetObjectArrayElement(paths, i));
        p.push_back(str(env, s));
        env->DeleteLocalRef(s);
    }
    return jstr(env, engine().load(p, sampleRate, str(env, hrtf)));
}

FN(jstring, nativeLoadHrtf)(JNIEnv* env, jobject, jstring path) {
    return jstr(env, engine().loadHrtf(str(env, path)));
}

FN(void, nativeSetSource)(JNIEnv*, jobject, jint index, jboolean active, jint track, jfloat cL,
                          jfloat cR, jfloat x, jfloat y, jfloat z, jfloat gain, jfloat send) {
    auto* r = engine().renderer();
    if (!r) return;
    SourceSettings s;
    s.active = active;
    s.track = track;
    s.cL = cL;
    s.cR = cR;
    s.x = x;
    s.y = y;
    s.z = z;
    s.gain = gain;
    s.reverbSend = send;
    r->setSource(index, s);
}

FN(void, nativePlay)(JNIEnv*, jobject) {
    if (auto* r = engine().renderer()) r->play();
}
FN(void, nativePause)(JNIEnv*, jobject) {
    if (auto* r = engine().renderer()) r->pause();
}
FN(void, nativeSeek)(JNIEnv*, jobject, jlong frame) {
    if (auto* r = engine().renderer()) r->seek(frame);
}
FN(jboolean, nativeIsPlaying)(JNIEnv*, jobject) {
    auto* r = engine().renderer();
    return r && r->isPlaying();
}
FN(jlong, nativePosition)(JNIEnv*, jobject) {
    auto* r = engine().renderer();
    return r ? r->position() : 0;
}
FN(jlong, nativeLength)(JNIEnv*, jobject) {
    auto* r = engine().renderer();
    return r ? r->length() : 0;
}
FN(void, nativeSetSpatial)(JNIEnv*, jobject, jboolean on) {
    if (auto* r = engine().renderer()) r->setSpatial(on);
}
FN(void, nativeSetLevelMatch)(JNIEnv*, jobject, jboolean on) {
    if (auto* r = engine().renderer()) r->setLevelMatch(on);
}
FN(void, nativeSetRoom)(JNIEnv*, jobject, jfloat amount, jfloat rt60, jfloat damping, jfloat size) {
    if (auto* r = engine().renderer()) {
        r->setRoom(amount);
        r->setRoomShape(rt60, damping, size);
    }
}
FN(jstring, nativeStatus)(JNIEnv* env, jobject) { return jstr(env, engine().status()); }
FN(void, nativeRelease)(JNIEnv*, jobject) { engine().release(); }
