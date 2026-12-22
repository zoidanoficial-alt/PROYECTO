cmake_minimum_required(VERSION 3.22)
project(transcriptor CXX C)

include(FetchContent)
set(BUILD_SHARED_LIBS ON)
set(WHISPER_BUILD_TESTS OFF CACHE BOOL "" FORCE)
set(WHISPER_BUILD_EXAMPLES OFF CACHE BOOL "" FORCE)
set(WHISPER_BUILD_SERVER OFF CACHE BOOL "" FORCE)
# Una variante por generación de procesador; en el celular se carga la mejor que soporte.
set(GGML_NATIVE OFF CACHE BOOL "" FORCE)
set(GGML_BACKEND_DL ON CACHE BOOL "" FORCE)
set(GGML_CPU_ALL_VARIANTS ON CACHE BOOL "" FORCE)
set(GGML_OPENMP OFF CACHE BOOL "" FORCE)
set(GGML_LLAMAFILE OFF CACHE BOOL "" FORCE)
add_link_options(-Wl,-z,max-page-size=16384)

FetchContent_Declare(whisper
    GIT_REPOSITORY https://github.com/ggml-org/whisper.cpp
    GIT_TAG v1.9.6
    GIT_SHALLOW TRUE)
FetchContent_MakeAvailable(whisper)

add_library(puente SHARED puente.cpp)
target_link_libraries(puente PRIVATE whisper ggml)
if(ANDROID)
    target_link_libraries(puente PRIVATE log)
endif()
