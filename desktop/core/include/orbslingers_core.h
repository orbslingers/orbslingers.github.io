// OrbSlingers Workshop Launcher — native core C API.
// Called from Python via ctypes. All paths are UTF-8.
// The launcher is only allowed to write inside the user-selected game dir
// and its .orbslingers/ metadata folder inside that dir.
#pragma once

#ifdef _WIN32
  #ifdef ORB_SLINGERS_CORE_EXPORTS
    #define OS_API __declspec(dllexport)
  #else
    #define OS_API __declspec(dllimport)
  #endif
#else
  #define OS_API __attribute__((visibility("default")))
#endif

#ifdef __cplusplus
extern "C" {
#endif

// Free a string returned by this library.
OS_API void os_free_string(char* s);

// SHA-256 of a file, lowercase hex (64 chars) written to out_hex (must be >= 65 bytes).
// Returns 0 on success, non-zero on error.
OS_API int os_sha256_file(const char* path_utf8, char* out_hex);

// Verify file SHA-256 against expected lowercase hex. Returns 1 match, 0 mismatch, <0 error.
OS_API int os_verify_sha256(const char* path_utf8, const char* expected_hex);

// Check a directory exists and is writable. Returns 1 ok, 0 not.
OS_API int os_verify_write_access(const char* dir_utf8);

// Install an already-extracted mod directory into the game dir.
//   src_dir_utf8 : folder containing the mod files (relative paths preserved)
//   game_dir_utf8: user-selected game folder (ONLY place we write, plus .orbslingers/ inside it)
//   mod_id       : unique mod id (used for manifest/backup names; sanitized internally)
// Existing files are backed up to <game_dir>/.orbslingers/backup/<mod_id>/ first.
// Manifest written to <game_dir>/.orbslingers/mods/<mod_id>.manifest
// Returns 0 on success, non-zero on error. On error nothing is left half-installed
// for files already processed (best effort rollback of that install call).
OS_API int os_install_dir(const char* src_dir_utf8, const char* game_dir_utf8, const char* mod_id);

// Uninstall a mod: delete installed files, then restore backups. Returns 0 ok.
OS_API int os_uninstall(const char* game_dir_utf8, const char* mod_id);

// Restore original files from backup WITHOUT deleting installed files
// (useful to revert a broken mod while keeping files for debugging).
// Returns 0 ok.
OS_API int os_restore(const char* game_dir_utf8, const char* mod_id);

// List installed mods as a JSON array string: [{"id":"...","files":N,"installedAt":"..."}]
// Caller must free with os_free_string. Returns NULL on error.
OS_API char* os_list_installed(const char* game_dir_utf8);

// Detect well-known Zuma/Luxor install locations on this machine.
// Returns a JSON array of candidate paths (may be empty). Caller frees.
OS_API char* os_detect_game_dirs(void);

#ifdef __cplusplus
}
#endif
