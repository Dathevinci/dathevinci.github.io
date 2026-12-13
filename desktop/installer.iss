; Official Inno Setup 6 Installer Script for Da Vinci Desktop (Windows x64)
; Uses Inno Setup's globally recognized standard installer stub (zero custom dropper heuristics).

#define MyAppName "Da Vinci"
#define MyAppVersion "1.2.0"
#define MyAppPublisher "Da Vinci"
#define MyAppURL "https://www.dathevinci.xyz"
#define MyAppExeName "DaVinci.exe"

[Setup]
AppId={{8D6E4E1B-3C9A-4B2A-9F7E-DA7E11C10001}
AppName={#MyAppName}
AppVersion={#MyAppVersion}
AppVerName={#MyAppName} {#MyAppVersion}
AppPublisher={#MyAppPublisher}
AppPublisherURL={#MyAppURL}
AppSupportURL=https://dathevinci.github.io/
AppUpdatesURL=https://dathevinci.github.io/
DefaultDirName={localappdata}\DaVinci
DisableProgramGroupPage=yes
PrivilegesRequired=lowest
PrivilegesRequiredOverridesAllowed=dialog
OutputDir=dist
OutputBaseFilename=DaVinci-Setup
SetupIconFile=assets\davinci.ico
UninstallDisplayIcon={app}\{#MyAppExeName}
Compression=lzma2/normal
SolidCompression=no
WizardStyle=modern
CloseApplications=yes
RestartApplications=no
ArchitecturesAllowed=x64compatible
ArchitecturesInstallIn64BitMode=x64compatible
VersionInfoVersion=1.2.0.0
VersionInfoCompany=Da Vinci
VersionInfoDescription=Da Vinci Desktop Setup
VersionInfoProductName=Da Vinci
VersionInfoProductVersion=1.2.0.0

[Languages]
Name: "english"; MessagesFile: "compiler:Default.isl"

[Tasks]
Name: "desktopicon"; Description: "{cm:CreateDesktopIcon}"; GroupDescription: "{cm:AdditionalIcons}"

[Files]
Source: "target\x86_64-pc-windows-msvc\release\DaVinci.exe"; DestDir: "{app}"; Flags: ignoreversion
Source: "assets\davinci.ico"; DestDir: "{app}"; Flags: ignoreversion

[Icons]
Name: "{autoprograms}\{#MyAppName}"; Filename: "{app}\{#MyAppExeName}"; IconFilename: "{app}\davinci.ico"
Name: "{autodesktop}\{#MyAppName}"; Filename: "{app}\{#MyAppExeName}"; IconFilename: "{app}\davinci.ico"; Tasks: desktopicon

[Run]
Filename: "{app}\{#MyAppExeName}"; Description: "{cm:LaunchProgram,{#StringChange(MyAppName, '&', '&&')}}"; Flags: nowait postinstall skipifsilent
