# Pruebas del motor de audio en escritorio (Linux/macOS), sin Android.
#   cmake -S native-tests -B build-tests && cmake --build build-tests && ./build-tests/engine_tests
cmake_minimum_required(VERSION 3.16)
project(orbita_engine_tests C CXX)
set(CMAKE_CXX_STANDARD 17)
set(CMAKE_CXX_STANDARD_REQUIRED ON)
if(NOT CMAKE_BUILD_TYPE)
  set(CMAKE_BUILD_TYPE Release)
endif()

set(CPP ${CMAKE_CURRENT_SOURCE_DIR}/../app/src/main/cpp)
include(${CPP}/engine_sources.cmake)

find_package(ZLIB REQUIRED)
add_executable(engine_tests test_main.cpp ${ORBITA_ENGINE_SOURCES} ${MYSOFA_SOURCES})
target_include_directories(engine_tests PRIVATE ${ORBITA_INCLUDE_DIRS})
target_compile_definitions(engine_tests PRIVATE
  KEMAR_SOFA="${CMAKE_CURRENT_SOURCE_DIR}/../app/src/main/assets/hrtf/MIT_KEMAR_normal_pinna.sofa")
target_link_libraries(engine_tests PRIVATE ZLIB::ZLIB m)
