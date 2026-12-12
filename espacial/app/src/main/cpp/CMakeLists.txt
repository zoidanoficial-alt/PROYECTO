cmake_minimum_required(VERSION 3.22.1)
project(orbita C CXX)
set(CMAKE_CXX_STANDARD 17)
set(CMAKE_CXX_STANDARD_REQUIRED ON)

include(${CMAKE_CURRENT_SOURCE_DIR}/engine_sources.cmake)
find_package(oboe REQUIRED CONFIG)

add_library(orbita SHARED
  ${ORBITA_ENGINE_SOURCES}
  ${MYSOFA_SOURCES}
  android/OboeEngine.cpp
  android/jni_bridge.cpp)
target_include_directories(orbita PRIVATE ${ORBITA_INCLUDE_DIRS})
target_compile_options(orbita PRIVATE $<$<COMPILE_LANGUAGE:C,CXX>:-O2>)
set_source_files_properties(${MYSOFA_SOURCES} PROPERTIES COMPILE_OPTIONS "-Wno-everything")
target_link_libraries(orbita PRIVATE oboe::oboe z log android)
