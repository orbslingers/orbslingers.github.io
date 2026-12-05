cmake_minimum_required(VERSION 3.20)
project(orbslingers_core VERSION 0.1.0 LANGUAGES CXX)

set(CMAKE_CXX_STANDARD 17)
set(CMAKE_CXX_STANDARD_REQUIRED ON)

add_library(orbslingers_core SHARED
    src/core.cpp
)

target_include_directories(orbslingers_core PUBLIC include)
target_link_libraries(orbslingers_core PUBLIC bcrypt) # Windows CNG SHA-256
set_target_properties(orbslingers_core PROPERTIES
    WINDOWS_EXPORT_ALL_SYMBOLS ON
    OUTPUT_NAME "orbslingers_core"
    RUNTIME_OUTPUT_DIRECTORY "${CMAKE_BINARY_DIR}/bin"
    ARCHIVE_OUTPUT_DIRECTORY "${CMAKE_BINARY_DIR}/lib"
    LIBRARY_OUTPUT_DIRECTORY "${CMAKE_BINARY_DIR}/lib"
)

if(MSVC)
    target_compile_options(orbslingers_core PRIVATE /W4 /utf-8)
endif()

# ---- tests ----
enable_testing()
add_executable(core_tests tests/test_core.cpp)
target_link_libraries(core_tests PRIVATE orbslingers_core)
add_test(NAME core_tests COMMAND core_tests)
