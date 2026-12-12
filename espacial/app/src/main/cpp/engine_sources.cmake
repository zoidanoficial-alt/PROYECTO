# Fuentes del motor compartidas entre la app Android y las pruebas de escritorio.
set(_C ${CMAKE_CURRENT_LIST_DIR})
set(MYSOFA_DIR ${_C}/third_party/libmysofa/src)
set(MYSOFA_SOURCES
  ${MYSOFA_DIR}/hrtf/reader.c ${MYSOFA_DIR}/hrtf/check.c ${MYSOFA_DIR}/hrtf/spherical.c
  ${MYSOFA_DIR}/hrtf/lookup.c ${MYSOFA_DIR}/hrtf/tools.c ${MYSOFA_DIR}/hrtf/kdtree.c
  ${MYSOFA_DIR}/hrtf/neighbors.c ${MYSOFA_DIR}/hrtf/interpolate.c ${MYSOFA_DIR}/hrtf/resample.c
  ${MYSOFA_DIR}/hrtf/loudness.c ${MYSOFA_DIR}/hrtf/minphase.c ${MYSOFA_DIR}/hrtf/easy.c
  ${MYSOFA_DIR}/hrtf/cache.c
  ${MYSOFA_DIR}/hdf/superblock.c ${MYSOFA_DIR}/hdf/dataobject.c ${MYSOFA_DIR}/hdf/btree.c
  ${MYSOFA_DIR}/hdf/fractalhead.c ${MYSOFA_DIR}/hdf/gunzip.c ${MYSOFA_DIR}/hdf/gcol.c
  ${MYSOFA_DIR}/resampler/speex_resampler.c)
set(ORBITA_ENGINE_SOURCES
  ${_C}/dsp/Fft.cpp ${_C}/dsp/FdnReverb.cpp ${_C}/hrtf/HrtfDatabase.cpp
  ${_C}/engine/SpatialRenderer.cpp)
set(ORBITA_INCLUDE_DIRS ${_C} ${MYSOFA_DIR} ${MYSOFA_DIR}/hrtf)
