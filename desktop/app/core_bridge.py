"""ctypes bridge to orbslingers_core.dll (C++ core)."""
import ctypes
import os
import sys

_HERE = os.path.dirname(os.path.abspath(__file__))

_CANDIDATES = [
    os.environ.get("ORBSLINGERS_CORE_DLL", ""),
    os.path.join(_HERE, "orbslingers_core.dll"),
    os.path.join(_HERE, "core", "orbslingers_core.dll"),
    os.path.join(_HERE, "..", "core", "build", "bin", "orbslingers_core.dll"),
    os.path.join(_HERE, "..", "core", "build", "Release", "orbslingers_core.dll"),
    # PyInstaller bundle layout
    os.path.join(getattr(sys, "_MEIPASS", _HERE), "orbslingers_core.dll"),
]

_lib = None


def _load():
    global _lib
    if _lib is not None:
        return _lib
    for path in _CANDIDATES:
        if path and os.path.isfile(path):
            try:
                lib = ctypes.CDLL(path)
                _bind(lib)
                _lib = lib
                return lib
            except OSError:
                continue
    return None


def available() -> bool:
    return _load() is not None


def _bind(lib):
    lib.os_free_string.argtypes = [ctypes.c_void_p]
    lib.os_free_string.restype = None
    lib.os_sha256_file.argtypes = [ctypes.c_char_p, ctypes.c_char_p]
    lib.os_sha256_file.restype = ctypes.c_int
    lib.os_verify_sha256.argtypes = [ctypes.c_char_p, ctypes.c_char_p]
    lib.os_verify_sha256.restype = ctypes.c_int
    lib.os_verify_write_access.argtypes = [ctypes.c_char_p]
    lib.os_verify_write_access.restype = ctypes.c_int
    lib.os_install_dir.argtypes = [ctypes.c_char_p, ctypes.c_char_p, ctypes.c_char_p]
    lib.os_install_dir.restype = ctypes.c_int
    lib.os_uninstall.argtypes = [ctypes.c_char_p, ctypes.c_char_p]
    lib.os_uninstall.restype = ctypes.c_int
    lib.os_restore.argtypes = [ctypes.c_char_p, ctypes.c_char_p]
    lib.os_restore.restype = ctypes.c_int
    lib.os_list_installed.restype = ctypes.c_void_p
    lib.os_list_installed.argtypes = [ctypes.c_char_p]
    lib.os_detect_game_dirs.restype = ctypes.c_void_p
    lib.os_detect_game_dirs.argtypes = []


def _call_str(fn, *args):
    """Call a core fn returning char*; decode UTF-8 and free."""
    lib = _load()
    ptr = fn(*[a.encode("utf-8") if isinstance(a, str) else a for a in args])
    if not ptr:
        return None
    try:
        return ctypes.cast(ptr, ctypes.c_char_p).value.decode("utf-8")
    finally:
        lib.os_free_string(ctypes.c_void_p(ptr))


def sha256_file(path: str) -> str:
    lib = _load()
    out = ctypes.create_string_buffer(80)
    rc = lib.os_sha256_file(path.encode("utf-8"), out)
    if rc != 0:
        raise OSError(f"sha256 failed rc={rc}")
    return out.value.decode("ascii")


def verify_sha256(path: str, expected_hex: str) -> bool:
    lib = _load()
    return lib.os_verify_sha256(path.encode("utf-8"), expected_hex.encode("utf-8")) == 1


def verify_write_access(d: str) -> bool:
    lib = _load()
    return lib.os_verify_write_access(d.encode("utf-8")) == 1


def install_dir(src: str, game: str, mod_id: str) -> int:
    lib = _load()
    return lib.os_install_dir(src.encode("utf-8"), game.encode("utf-8"), mod_id.encode("utf-8"))


def uninstall(game: str, mod_id: str) -> int:
    lib = _load()
    return lib.os_uninstall(game.encode("utf-8"), mod_id.encode("utf-8"))


def restore(game: str, mod_id: str) -> int:
    lib = _load()
    return lib.os_restore(game.encode("utf-8"), mod_id.encode("utf-8"))


def list_installed(game: str):
    import json
    raw = _call_str(_load().os_list_installed, game)
    if raw is None:
        return []
    try:
        return json.loads(raw)
    except json.JSONDecodeError:
        return []


def detect_game_dirs():
    import json
    raw = _call_str(_load().os_detect_game_dirs)
    if raw is None:
        return []
    try:
        return json.loads(raw)
    except json.JSONDecodeError:
        return []
