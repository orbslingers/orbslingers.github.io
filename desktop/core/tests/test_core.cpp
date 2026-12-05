// Unit tests for orbslingers_core — run with ctest or directly.
#include "orbslingers_core.h"

#include <cstdio>
#include <cstring>
#include <filesystem>
#include <fstream>
#include <string>

namespace fs = std::filesystem;

static int failures = 0;
#define CHECK(cond) do { \
    if (!(cond)) { std::printf("FAIL %s:%d  %s\n", __FILE__, __LINE__, #cond); ++failures; } \
    else { std::printf("ok   %s:%d  %s\n", __FILE__, __LINE__, #cond); } \
} while (0)

static void write_file(const fs::path& p, const std::string& content) {
    fs::create_directories(p.parent_path());
    std::ofstream f(p, std::ios::binary | std::ios::trunc);
    f << content;
}

static std::string read_file(const fs::path& p) {
    std::ifstream f(p, std::ios::binary);
    return std::string((std::istreambuf_iterator<char>(f)), std::istreambuf_iterator<char>());
}

int main() {
    fs::path tmp = fs::temp_directory_path() / "os_core_test";
    fs::remove_all(tmp);
    fs::create_directories(tmp);

    fs::path game = tmp / "game";
    fs::path src  = tmp / "mod_src";
    fs::create_directories(game);
    fs::create_directories(src / "levels");

    // Pre-existing file that the mod will overwrite.
    write_file(game / "config.ini", "original=1\n");
    // Mod payload.
    write_file(src / "mod.dll", "MODDATA");
    write_file(src / "levels" / "1.lvl", "LEVEL1");

    const std::string g = game.u8string();
    const std::string s = src.u8string();
    const char* gid = "test-mod-1";

    // --- write access ---
    CHECK(os_verify_write_access(g.c_str()) == 1);
    CHECK(os_verify_write_access((tmp / "nonexistent").u8string().c_str()) == 0);

    // --- SHA-256 ---
    char hex[80] = {};
    // sha256 of a real file:
    write_file(tmp / "hashme.txt", "abc");
    CHECK(os_sha256_file((tmp / "hashme.txt").u8string().c_str(), hex) == 0);
    CHECK(std::strcmp(hex, "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad") == 0);
    CHECK(os_verify_sha256((tmp / "hashme.txt").u8string().c_str(), "BA7816BF8F01CFEA414140DE5DAE2223B00361A396177A9CB410FF61F20015AD") == 1); // case-insensitive
    CHECK(os_verify_sha256((tmp / "hashme.txt").u8string().c_str(), "0000") == -1);   // bad length
    write_file(tmp / "hashme2.txt", "abd");
    CHECK(os_verify_sha256((tmp / "hashme2.txt").u8string().c_str(), hex) == 0);       // mismatch

    // --- install ---
    CHECK(os_install_dir(s.c_str(), g.c_str(), gid) == 0);
    CHECK(read_file(game / "mod.dll") == "MODDATA");
    CHECK(read_file(game / "levels" / "1.lvl") == "LEVEL1");
    CHECK(read_file(game / "config.ini") == "original=1\n"); // untouched (not part of mod)
    // backup of overwritten file? config.ini wasn't in mod, so nothing backed up.
    // Add a mod file that overwrites an existing game file:
    write_file(src / "config.ini", "mod=1\n");
    CHECK(os_install_dir(s.c_str(), g.c_str(), "test-mod-2") == 0);
    CHECK(read_file(game / "config.ini") == "mod=1\n");
    CHECK(read_file(game / ".orbslingers" / "backup" / "test-mod-2" / "config.ini") == "original=1\n");

    // --- list installed ---
    char* list = os_list_installed(g.c_str());
    CHECK(list != nullptr);
    CHECK(std::string(list).find("test-mod-1") != std::string::npos);
    CHECK(std::string(list).find("test-mod-2") != std::string::npos);
    os_free_string(list);

    // --- restore (keep installed files) ---
    CHECK(os_restore(g.c_str(), "test-mod-2") == 0);
    CHECK(read_file(game / "config.ini") == "original=1\n"); // original restored
    CHECK(read_file(game / "mod.dll") == "MODDATA");          // mod file still there

    // --- uninstall test-mod-2: removes its files, restores backup ---
    CHECK(os_uninstall(g.c_str(), "test-mod-2") == 0);
    CHECK(read_file(game / "config.ini") == "original=1\n");
    CHECK(!fs::exists(game / ".orbslingers" / "backup" / "test-mod-2"));
    CHECK(!fs::exists(game / ".orbslingers" / "mods" / "test-mod-2.manifest"));

    // --- uninstall test-mod-1 ---
    CHECK(os_uninstall(g.c_str(), gid) == 0);
    CHECK(!fs::exists(game / "mod.dll"));
    CHECK(!fs::exists(game / "levels" / "1.lvl"));

    fs::remove_all(tmp);

    std::printf(failures ? "\n%d FAILURES\n" : "\nALL TESTS PASSED\n", failures);
    return failures ? 1 : 0;
}
