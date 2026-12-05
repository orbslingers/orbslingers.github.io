# PyInstaller spec — OrbSlingers Workshop Launcher (onefile, windowed).
# Build:  pyinstaller orbslingers.spec --distpath dist --workpath build
# Requires orbslingers_core.dll next to this file (copy from desktop/core build)
# or set env ORBSLINGERS_CORE_DLL to its path.
import os

block_cipher = None
# __file__ may be undefined when PyInstaller execs the spec — fall back to cwd.
HERE = os.path.dirname(os.path.abspath(__file__)) if "__file__" in globals() else os.getcwd()
CORE_DLL = os.environ.get(
    "ORBSLINGERS_CORE_DLL",
    os.path.join(HERE, "orbslingers_core.dll"),
)

a = Analysis(
    [os.path.join(HERE, "main.py")],
    pathex=[HERE],
    binaries=[(CORE_DLL, ".")] if os.path.isfile(CORE_DLL) else [],
    datas=[
        (os.path.join(HERE, "i18n"), "i18n"),
        (os.path.join(HERE, "config.json"), "."),
    ],
    hiddenimports=[],
    hookspath=[],
    hooksconfig={},
    runtime_hooks=[],
    excludes=[],
    win_no_prefer_redirects=False,
    win_private_assemblies=False,
    cipher=block_cipher,
    noarchive=False,
)
pyz = PYZ(a.pure, a.zipped_data, cipher=block_cipher)

exe = EXE(
    pyz,
    a.scripts,
    a.binaries,
    a.zipfiles,
    a.datas,
    [],
    name="OrbSlingersLauncher",
    debug=False,
    bootloader_ignore_signals=False,
    strip=False,
    upx=False,
    upx_exclude=[],
    runtime_tmpdir=None,
    console=False,
    disable_windowed_traceback=False,
    argv_emulation=False,
    target_arch=None,
    codesign_identity=None,
    entitlements_file=None,
)
