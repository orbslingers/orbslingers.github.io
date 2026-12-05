; Inno Setup script — OrbSlingers Workshop Launcher
; Compile: iscc desktop\build\installer.iss
; Produces dist\OrbSlingersLauncher-Setup.exe

#define AppName "OrbSlingers Workshop Launcher"
#define AppVersion "0.9.0"
#define AppPublisher "OrbSlingers"
#define AppExeName "OrbSlingersLauncher.exe"

[Setup]
AppId={{B7E2C1A4-9F3D-4E8A-B5C6-2D1F0A9E8B7C}
AppName={#AppName}
AppVersion={#AppVersion}
AppPublisher={#AppPublisher}
DefaultDirName={localappdata}\Programs\OrbSlingersLauncher
DefaultGroupName={#AppName}
OutputDir=..\dist
OutputBaseFilename=OrbSlingersLauncher-Setup-{#AppVersion}
Compression=lzma2
SolidCompression=yes
WizardStyle=modern
PrivilegesRequired=lowest
UninstallDisplayIcon={app}\{#AppExeName}

[Files]
Source: "..\dist\OrbSlingersLauncher.exe"; DestDir: "{app}"; Flags: ignoreversion
Source: "..\app\orbslingers_core.dll"; DestDir: "{app}"; Flags: ignoreversion skipifsourcedoesntexist
Source: "..\app\config.json"; DestDir: "{app}"; Flags: ignoreversion skipifsourcedoesntexist

[Icons]
Name: "{group}\{#AppName}"; Filename: "{app}\{#AppExeName}"
Name: "{autodesktop}\{#AppName}"; Filename: "{app}\{#AppExeName}"; Tasks: desktopicon

[Tasks]
Name: "desktopicon"; Description: "Create a desktop shortcut"; GroupDescription: "Additional icons:"

[Registry]
; orbslingers:// deep-link protocol handler (per-user, no admin needed)
Root: HKCU; Subkey: "Software\Classes\orbslingers"; ValueType: string; ValueData: "URL:OrbSlingers Protocol"; Flags: uninsdeletekey
Root: HKCU; Subkey: "Software\Classes\orbslingers"; ValueType: string; ValueName: "URL Protocol"; ValueData: ""
Root: HKCU; Subkey: "Software\Classes\orbslingers\shell\open\command"; ValueType: string; ValueData: """{app}\{#AppExeName}"" ""%1"""; Flags: uninsdeletekey
