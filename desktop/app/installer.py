"""Install/uninstall orchestration.

Prefers the native C++ core (orbslingers_core.dll) for file operations.
Falls back to a pure-Python implementation with the SAME on-disk format
(.orbslingers/mods/*.manifest + .orbslingers/backup/<mod_id>/) so mods
installed by either implementation can be removed by the other.
"""
import hashlib
import json
import os
import shutil
import tempfile
import zipfile
from datetime import datetime, timezone

import core_bridge


# ---------------- SHA-256 (always via hashlib — no DLL needed) ----------------

def sha256_file(path: str) -> str:
    h = hashlib.sha256()
    with open(path, "rb") as f:
        for chunk in iter(lambda: f.read(1 << 20), b""):
            h.update(chunk)
    return h.hexdigest()


# ---------------- pure-Python fallback core (same format as C++) ----------------

class _PyCore:
    """Mirror of the C++ manifest/backup format for machines without the DLL."""

    @staticmethod
    def _meta(game): return os.path.join(game, ".orbslingers")
    @staticmethod
    def _mods(game): return os.path.join(_PyCore._meta(game), "mods")
    @staticmethod
    def _backup(game, mid): return os.path.join(_PyCore._meta(game), "backup", mid)
    @staticmethod
    def _manifest(game, mid): return os.path.join(_PyCore._mods(game), mid + ".manifest")

    @staticmethod
    def _safe(mid: str) -> str:
        out = "".join(c if c.isalnum() or c in "-_" else "_" for c in (mid or "mod"))
        return (out or "mod")[:80]

    @staticmethod
    def _rel(p, root):
        return os.path.relpath(p, root).replace(os.sep, "/")

    @classmethod
    def install_dir(cls, src, game, mod_id):
        mid = cls._safe(mod_id)
        bdir = cls._backup(game, mid)
        os.makedirs(bdir, exist_ok=True)
        files, backed = [], []
        for root, _dirs, names in os.walk(src):
            for name in names:
                sp = os.path.join(root, name)
                rel = cls._rel(sp, src)
                if ".." in rel.split("/") or os.path.isabs(rel):
                    return -4
                dp = os.path.join(game, *rel.split("/"))
                os.makedirs(os.path.dirname(dp), exist_ok=True)
                if os.path.exists(dp):
                    bp = os.path.join(bdir, *rel.split("/"))
                    os.makedirs(os.path.dirname(bp), exist_ok=True)
                    shutil.copy2(dp, bp)
                    backed.append(rel)
                shutil.copy2(sp, dp)
                files.append(rel)
        os.makedirs(cls._mods(game), exist_ok=True)
        with open(cls._manifest(game, mid), "w", encoding="utf-8") as f:
            f.write("# OrbSlingers mod manifest v1\n")
            f.write(f"mod_id {mid}\n")
            f.write(f"installed_at {datetime.now(timezone.utc).isoformat()}\n")
            for b in backed: f.write(f"B {b}\n")
            for x in files: f.write(f"F {x}\n")
        return 0

    @classmethod
    def _read_manifest(cls, game, mid):
        files, backed = [], []
        try:
            with open(cls._manifest(game, mid), encoding="utf-8") as f:
                for line in f:
                    line = line.rstrip("\n")
                    if line.startswith("F "): files.append(line[2:])
                    elif line.startswith("B "): backed.append(line[2:])
        except OSError:
            return None
        return files, backed

    @classmethod
    def _restore(cls, game, mid, remove_installed):
        m = cls._read_manifest(game, mid)
        if m is None: return -1
        files, backed = m
        bdir = cls._backup(game, mid)
        if remove_installed:
            for rel in files:
                if ".." in rel.split("/") or rel.startswith("/") or ":" in rel[:2]:
                    continue
                try: os.remove(os.path.join(game, *rel.split("/")))
                except OSError: pass
        for rel in backed:
            if ".." in rel.split("/") or rel.startswith("/") or ":" in rel[:2]:
                continue
            bp = os.path.join(bdir, *rel.split("/"))
            dp = os.path.join(game, *rel.split("/"))
            if os.path.exists(bp):
                os.makedirs(os.path.dirname(dp), exist_ok=True)
                shutil.copy2(bp, dp)
        return 0

    @classmethod
    def uninstall(cls, game, mod_id):
        mid = cls._safe(mod_id)
        rc = cls._restore(game, mid, True)
        if rc: return rc
        try: os.remove(cls._manifest(game, mid))
        except OSError: pass
        shutil.rmtree(cls._backup(game, mid), ignore_errors=True)
        return 0

    @classmethod
    def restore(cls, game, mod_id):
        return cls._restore(game, cls._safe(mod_id), False)

    @classmethod
    def list_installed(cls, game):
        out = []
        md = cls._mods(game)
        if not os.path.isdir(md): return out
        for name in sorted(os.listdir(md)):
            if not name.endswith(".manifest"): continue
            mid = name[:-len(".manifest")]
            m = cls._read_manifest(game, mid)
            files = m[0] if m else []
            out.append({"id": mid, "files": len(files), "installedAt": ""})
        return out


_CORE = None  # resolved lazily: "dll" or "python"


def core_kind() -> str:
    global _CORE
    if _CORE is None:
        _CORE = "dll" if core_bridge.available() else "python"
    return _CORE


def install_dir(src, game, mod_id) -> int:
    if core_kind() == "dll":
        return core_bridge.install_dir(src, game, mod_id)
    return _PyCore.install_dir(src, game, mod_id)


def uninstall(game, mod_id) -> int:
    if core_kind() == "dll":
        return core_bridge.uninstall(game, mod_id)
    return _PyCore.uninstall(game, mod_id)


def restore(game, mod_id) -> int:
    if core_kind() == "dll":
        return core_bridge.restore(game, mod_id)
    return _PyCore.restore(game, mod_id)


def list_installed(game):
    if core_kind() == "dll":
        return core_bridge.list_installed(game)
    return _PyCore.list_installed(game)


def detect_game_dirs():
    if core_kind() == "dll":
        return list(dict.fromkeys(core_bridge.detect_game_dirs()))
    # Python fallback: same candidate roots.
    import glob
    roots = []
    for env in ("ProgramFiles", "ProgramFiles(x86)", "ProgramW6432"):
        v = os.environ.get(env)
        if v: roots.append(v)
    roots += [r"C:\Program Files", r"C:\Program Files (x86)", r"D:\Games", r"C:\Games"]
    pubs = ["PopCap", "PopCap Games", "Electronic Arts", "EA Games"]
    games = ["Zuma Deluxe", "ZumaDeluxe", "Zuma's Revenge", "ZumasRevenge",
             "Luxor", "Luxor 2", "LuxorVI", "Zuma"]
    found = []
    for root in roots:
        for pub in pubs:
            for g in games:
                for cand in (os.path.join(root, pub, g), os.path.join(root, g), os.path.join(root, "PopCap", g)):
                    if os.path.isdir(cand) and glob.glob(os.path.join(cand, "*.exe")):
                        found.append(cand)
    return list(dict.fromkeys(found))


# Script extensions: banned inside mod archives for EVERYONE (admin included).
SCRIPT_EXT = {".bat", ".cmd", ".ps1", ".vbs", ".js", ".jse", ".wsf", ".wsh",
              ".hta", ".reg", ".lnk", ".sct", ".inf", ".cpl", ".msc"}
# Executable extensions: allowed only when the mod doc is flagged
# containsExecutables=true (admin-curated patcher-type mods).
EXEC_EXT = {".exe", ".dll", ".msi", ".scr", ".com", ".pif"}


def _ext(name: str) -> str:
    return os.path.splitext(name)[1].lower()


def _scan_tree(root: str):
    """Yield (relpath, ext) for every file under root."""
    for r, _dirs, names in os.walk(root):
        for n in names:
            p = os.path.join(r, n)
            yield os.path.relpath(p, root), _ext(n)


# ---------------- high-level flow ----------------

def install_mod(mod, game_dir: str, work_root: str, progress_cb=None):
    """Download → verify SHA-256 → extract → install. Returns (ok, message)."""
    os.makedirs(work_root, exist_ok=True)
    fd, zip_path = tempfile.mkstemp(prefix="osmod_", suffix=".zip", dir=work_root)
    os.close(fd)
    try:
        if progress_cb: progress_cb("downloading")
        import api
        api.download_mod(mod, zip_path, progress_cb=lambda p: progress_cb(f"downloading:{p}") if progress_cb else None)

        # SHA-256 verification is MANDATORY — refuse on mismatch OR missing hash.
        if not mod.sha256:
            return False, "no_hash"
        if progress_cb: progress_cb("verifying")
        actual = sha256_file(zip_path)
        if actual.lower() != mod.sha256.lower():
            return False, "hash_mismatch"

        if progress_cb: progress_cb("installing")
        extract_dir = tempfile.mkdtemp(prefix="osex_", dir=work_root)
        try:
            with zipfile.ZipFile(zip_path) as z:
                # Guard against zip-slip (normalize separators first).
                for n in z.namelist():
                    norm = n.replace("\\", "/")
                    if (norm.startswith("/") or norm.startswith("//")
                            or ".." in norm.split("/") or ":" in norm.split("/")[0]):
                        return False, "bad_zip"
                    # Never extract script files — refuse before extraction.
                    if _ext(norm) in SCRIPT_EXT:
                        return False, "dangerous_file"
                z.extractall(extract_dir)
            # If the zip contains a single top-level folder, install its contents.
            entries = [e for e in os.listdir(extract_dir) if not e.startswith("__MACOSX")]
            if len(entries) == 1 and os.path.isdir(os.path.join(extract_dir, entries[0])):
                extract_dir = os.path.join(extract_dir, entries[0])

            # Executables inside the archive require the admin flag on the mod doc.
            if not getattr(mod, "contains_executables", False):
                for _rel, ext in _scan_tree(extract_dir):
                    if ext in EXEC_EXT or ext in SCRIPT_EXT:
                        return False, "dangerous_file"

            rc = install_dir(extract_dir, game_dir, mod.id)
            if rc != 0:
                return False, f"install_rc_{rc}"
            return True, "ok"
        finally:
            shutil.rmtree(extract_dir, ignore_errors=True)
    finally:
        try: os.remove(zip_path)
        except OSError: pass
