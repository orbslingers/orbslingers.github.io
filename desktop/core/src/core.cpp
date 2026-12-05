// OrbSlingers Workshop Launcher — native core implementation.
// Windows-first (MSVC + C++17 + std::filesystem). Uses BCrypt for SHA-256.
#include "orbslingers_core.h"

#include <windows.h>
#include <bcrypt.h>

#include <algorithm>
#include <cstdint>
#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <filesystem>
#include <fstream>
#include <sstream>
#include <string>
#include <vector>

#pragma comment(lib, "bcrypt.lib")

namespace fs = std::filesystem;

namespace {

fs::path u8(const char* s) {
    if (!s || !*s) return {};
    int wlen = MultiByteToWideChar(CP_UTF8, 0, s, -1, nullptr, 0);
    if (wlen <= 0) return fs::path(s);
    std::wstring w(wlen - 1, L'\0');
    MultiByteToWideChar(CP_UTF8, 0, s, -1, w.data(), wlen);
    return fs::path(w);
}

std::string narrow(const fs::path& p) {
    std::wstring w = p.wstring();
    if (w.empty()) return {};
    int len = WideCharToMultiByte(CP_UTF8, 0, w.c_str(), -1, nullptr, 0, nullptr, nullptr);
    std::string s(len - 1, '\0');
    WideCharToMultiByte(CP_UTF8, 0, w.c_str(), -1, s.data(), len, nullptr, nullptr);
    return s;
}

std::string json_escape(const std::string& s) {
    std::string out;
    for (char c : s) {
        switch (c) {
            case '"': out += "\\\""; break;
            case '\\': out += "\\\\"; break;
            case '\n': out += "\\n"; break;
            case '\r': out += "\\r"; break;
            case '\t': out += "\\t"; break;
            default: out += c;
        }
    }
    return out;
}

// ---------- SHA-256 (Windows CNG / BCrypt) ----------
int sha256_file(const fs::path& path, std::string& hex_out) {
    HANDLE file = CreateFileW(path.wstring().c_str(), GENERIC_READ,
        FILE_SHARE_READ | FILE_SHARE_WRITE, nullptr, OPEN_EXISTING,
        FILE_ATTRIBUTE_NORMAL, nullptr);
    if (file == INVALID_HANDLE_VALUE) return -1;

    BCRYPT_ALG_HANDLE alg = nullptr;
    BCRYPT_HASH_HANDLE hash = nullptr;
    UCHAR hashObj[1024] = {};
    DWORD hashObjLen = 0, cbHash = 0, cbData = 0;
    int rc = -1;

    if (BCryptOpenAlgorithmProvider(&alg, BCRYPT_SHA256_ALGORITHM, nullptr, 0) != 0) goto done;
    if (BCryptGetProperty(alg, BCRYPT_OBJECT_LENGTH, (PUCHAR)&hashObjLen, sizeof(hashObjLen), &cbData, 0) != 0) goto done;
    if (hashObjLen > sizeof(hashObj)) goto done;
    if (BCryptCreateHash(alg, &hash, hashObj, hashObjLen, nullptr, 0, 0) != 0) goto done;

    {
        UCHAR buf[1 << 16];
        DWORD read = 0;
        while (ReadFile(file, buf, sizeof(buf), &read, nullptr) && read > 0) {
            if (BCryptHashData(hash, buf, read, 0) != 0) goto done;
        }
    }
    {
        UCHAR digest[32];
        if (BCryptFinishHash(hash, digest, sizeof(digest), 0) != 0) goto done;
        static const char* hd = "0123456789abcdef";
        hex_out.clear();
        for (int i = 0; i < 32; i++) { hex_out += hd[digest[i] >> 4]; hex_out += hd[digest[i] & 15]; }
        rc = 0;
    }
done:
    if (hash) BCryptDestroyHash(hash);
    if (alg) BCryptCloseAlgorithmProvider(alg, 0);
    CloseHandle(file);
    return rc;
}

// ---------- filesystem helpers ----------
void copy_one(const fs::path& src, const fs::path& dst) {
    fs::create_directories(dst.parent_path());
    fs::copy_file(src, dst, fs::copy_options::overwrite_existing);
}

void copy_tree(const fs::path& src, const fs::path& dst) {
    for (auto& e : fs::recursive_directory_iterator(src)) {
        if (!e.is_regular_file()) continue;
        fs::path rel = fs::relative(e.path(), src);
        copy_one(e.path(), dst / rel);
    }
}

void remove_tree(const fs::path& p) {
    std::error_code ec;
    fs::remove_all(p, ec);
}

std::string safe_id(const std::string& id) {
    std::string out;
    for (char c : id) {
        if ((c >= 'a' && c <= 'z') || (c >= 'A' && c <= 'Z') || (c >= '0' && c <= '9') || c == '-' || c == '_')
            out += c;
        else
            out += '_';
    }
    if (out.empty()) out = "mod";
    if (out.size() > 80) out.resize(80);
    return out;
}

fs::path meta_dir(const fs::path& game) { return game / ".orbslingers"; }
fs::path mods_dir(const fs::path& game) { return meta_dir(game) / "mods"; }
fs::path backup_dir(const fs::path& game, const std::string& id) { return meta_dir(game) / "backup" / id; }
fs::path manifest_path(const fs::path& game, const std::string& id) { return mods_dir(game) / (id + ".manifest"); }

struct Manifest {
    std::string mod_id;
    std::string installed_at;
    std::vector<std::string> files;  // installed files (relative, '/'-separated)
    std::vector<std::string> backed; // files that had a pre-existing backup
};

std::string now_iso() {
    SYSTEMTIME st;
    GetSystemTime(&st);
    char buf[40];
    snprintf(buf, sizeof(buf), "%04d-%02d-%02dT%02d:%02d:%02dZ",
        st.wYear, st.wMonth, st.wDay, st.wHour, st.wMinute, st.wSecond);
    return buf;
}

bool write_manifest(const fs::path& game, const Manifest& m) {
    fs::create_directories(mods_dir(game));
    std::ofstream f(manifest_path(game, m.mod_id), std::ios::binary | std::ios::trunc);
    if (!f) return false;
    f << "# OrbSlingers mod manifest v1\n";
    f << "mod_id " << m.mod_id << "\n";
    f << "installed_at " << m.installed_at << "\n";
    for (const auto& b : m.backed) f << "B " << b << "\n";
    for (const auto& x : m.files) f << "F " << x << "\n";
    return f.good();
}

bool read_manifest(const fs::path& game, const std::string& id, Manifest& m) {
    std::ifstream f(manifest_path(game, id), std::ios::binary);
    if (!f) return false;
    std::string line;
    while (std::getline(f, line)) {
        if (!line.empty() && line.back() == '\r') line.pop_back();
        if (line.rfind("mod_id ", 0) == 0) m.mod_id = line.substr(7);
        else if (line.rfind("installed_at ", 0) == 0) m.installed_at = line.substr(13);
        else if (line.rfind("B ", 0) == 0) m.backed.push_back(line.substr(2));
        else if (line.rfind("F ", 0) == 0) m.files.push_back(line.substr(2));
    }
    return true;
}

} // namespace

// ============================ public API ============================

void os_free_string(char* s) {
    if (s) {
        // Strings returned by this library are allocated with malloc/new[] via _strdup-style.
        // We allocate them with new char[]; free via delete[]. To keep the ABI simple for
        // ctypes (which uses free()), we allocate with malloc instead — see below.
        free(s);
    }
}

static char* dup_str(const std::string& s) {
    char* p = (char*)malloc(s.size() + 1);
    memcpy(p, s.c_str(), s.size() + 1);
    return p;
}

int os_sha256_file(const char* path_utf8, char* out_hex) {
    std::string hex;
    int rc = sha256_file(u8(path_utf8), hex);
    if (rc != 0 || hex.size() != 64) return rc != 0 ? rc : -2;
    memcpy(out_hex, hex.c_str(), 65);
    return 0;
}

int os_verify_sha256(const char* path_utf8, const char* expected_hex) {
    if (!expected_hex) return -1;
    std::string exp(expected_hex);
    std::transform(exp.begin(), exp.end(), exp.begin(), ::tolower);
    if (exp.size() != 64) return -1;
    std::string hex;
    if (sha256_file(u8(path_utf8), hex) != 0) return -2;
    return hex == exp ? 1 : 0;
}

int os_verify_write_access(const char* dir_utf8) {
    std::error_code ec;
    fs::path d = u8(dir_utf8);
    if (!fs::is_directory(d, ec)) return 0;
    fs::path probe = d / ".orbslingers_write_test";
    {
        std::ofstream f(probe, std::ios::binary | std::ios::trunc);
        if (!f) return 0;
    }
    fs::remove(probe, ec);
    return 1;
}

int os_install_dir(const char* src_dir_utf8, const char* game_dir_utf8, const char* mod_id) {
    fs::path src = u8(src_dir_utf8);
    fs::path game = u8(game_dir_utf8);
    std::string id = safe_id(mod_id ? mod_id : "mod");
    std::error_code ec;

    if (!fs::is_directory(src, ec) || ec) return -1;
    if (!fs::is_directory(game, ec) || ec) return -2;
    if (!os_verify_write_access(game_dir_utf8)) return -3;

    Manifest m;
    m.mod_id = id;
    m.installed_at = now_iso();

    fs::path bdir = backup_dir(game, id);
    fs::create_directories(bdir);

    std::vector<fs::path> files;
    for (auto& e : fs::recursive_directory_iterator(src)) {
        if (e.is_regular_file(ec)) files.push_back(e.path());
    }
    std::sort(files.begin(), files.end());

    for (const auto& f : files) {
        fs::path rel = fs::relative(f, src);
        // Guard: never write outside game dir via ".." or absolute rel paths.
        if (rel.empty() || rel.is_absolute() || rel.string().find("..") != std::string::npos) return -4;
        std::string relu = narrow(rel.generic_string());
        fs::path dst = game / rel;

        if (fs::exists(dst, ec)) {
            fs::path bak = bdir / rel;
            copy_one(dst, bak);
            m.backed.push_back(relu);
        }
        copy_one(f, dst);
        m.files.push_back(relu);
    }

    if (!write_manifest(game, m)) return -5;
    return 0;
}

static int restore_backups(const fs::path& game, const std::string& id, bool remove_installed) {
    Manifest m;
    if (!read_manifest(game, id, m)) return -1;
    fs::path bdir = backup_dir(game, id);

    auto safe_rel = [](const std::string& relu) {
        return !relu.empty() && relu.find("..") == std::string::npos
            && relu.front() != '/' && relu.find(':') == std::string::npos;
    };
    if (remove_installed) {
        for (const auto& relu : m.files) {
            if (!safe_rel(relu)) continue;
            fs::path dst = game / u8(relu.c_str());
            std::error_code ec;
            fs::remove(dst, ec);
        }
    }
    for (const auto& relu : m.backed) {
        if (!safe_rel(relu)) continue;
        fs::path bak = bdir / u8(relu.c_str());
        fs::path dst = game / u8(relu.c_str());
        std::error_code ec;
        if (fs::exists(bak, ec)) {
            fs::create_directories(dst.parent_path());
            fs::copy_file(bak, dst, fs::copy_options::overwrite_existing, ec);
        }
    }
    return 0;
}

int os_uninstall(const char* game_dir_utf8, const char* mod_id) {
    fs::path game = u8(game_dir_utf8);
    std::string id = safe_id(mod_id ? mod_id : "mod");
    int rc = restore_backups(game, id, true);
    if (rc != 0) return rc;
    std::error_code ec;
    fs::remove(manifest_path(game, id), ec);
    remove_tree(backup_dir(game, id));
    return 0;
}

int os_restore(const char* game_dir_utf8, const char* mod_id) {
    fs::path game = u8(game_dir_utf8);
    std::string id = safe_id(mod_id ? mod_id : "mod");
    return restore_backups(game, id, false);
}

char* os_list_installed(const char* game_dir_utf8) {
    fs::path game = u8(game_dir_utf8);
    fs::path md = mods_dir(game);
    std::error_code ec;
    if (!fs::is_directory(md, ec)) return dup_str("[]");

    std::string out = "[";
    bool first = true;
    for (auto& e : fs::directory_iterator(md, ec)) {
        if (e.path().extension() != ".manifest") continue;
        Manifest m;
        std::string id = e.path().stem().string();
        if (!read_manifest(game, id, m)) continue;
        if (!first) out += ",";
        first = false;
        out += "{\"id\":\"" + json_escape(m.mod_id) + "\","
             + "\"files\":" + std::to_string(m.files.size()) + ","
             + "\"installedAt\":\"" + json_escape(m.installed_at) + "\"}";
    }
    out += "]";
    return dup_str(out);
}

char* os_detect_game_dirs(void) {
    // Candidate roots where PopCap-style games are commonly installed.
    std::vector<fs::path> roots;
    const char* envs[] = { "ProgramFiles", "ProgramFiles(x86)", "ProgramW6432" };
    for (const char* e : envs) {
        char buf[MAX_PATH];
        DWORD n = GetEnvironmentVariableA(e, buf, MAX_PATH);
        if (n > 0 && n < MAX_PATH) roots.push_back(fs::path(std::wstring(buf, buf + n)));
    }
    roots.push_back("C:\\Program Files");
    roots.push_back("C:\\Program Files (x86)");
    roots.push_back("D:\\Games");
    roots.push_back("C:\\Games");

    const char* publishers[] = { "PopCap", "PopCap Games", "Electronic Arts", "EA Games" };
    const char* games[] = {
        "Zuma Deluxe", "ZumaDeluxe", "Zuma's Revenge", "ZumasRevenge",
        "Luxor", "Luxor 2", "LuxorVI", "Zuma"
    };

    std::string out = "[";
    bool first = true;
    std::error_code ec;
    for (const auto& root : roots) {
        for (const char* pub : publishers) {
            for (const char* g : games) {
                for (const fs::path& cand : { root / pub / g, root / g, root / "PopCap" / g }) {
                    if (!fs::is_directory(cand, ec)) continue;
                    // Must contain at least one executable to count as a game dir.
                    bool hasExe = false;
                    for (auto& e : fs::directory_iterator(cand, ec)) {
                        if (e.is_regular_file(ec) && e.path().extension() == ".exe") { hasExe = true; break; }
                    }
                    if (!hasExe) continue;
                    if (!first) out += ",";
                    first = false;
                    out += "\"" + json_escape(narrow(cand)) + "\"";
                }
            }
        }
    }
    out += "]";
    return dup_str(out);
}
