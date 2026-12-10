; ─────────────────────────────────────────────────────────────
;  Thea – Windows installer (Inno Setup 6)
;  Build:  build_windows.bat   (or GitHub Actions, job «windows»)
;  Needs the PyInstaller output in dist\Thea (Thea.exe + _internal + vlc)
; ─────────────────────────────────────────────────────────────
#ifndef AppVersion
  #define AppVersion "0.0"
#endif

[Setup]
AppId={{ACF99FED-F461-4652-9E9B-6230F936F1C4}
AppName=Thea
AppVersion={#AppVersion}
AppVerName=Thea {#AppVersion}
AppPublisher=Alexandros Tsapournias
AppPublisherURL=https://github.com/alexTsapi/Free-IPTV
AppSupportURL=https://github.com/alexTsapi/Free-IPTV/issues
AppUpdatesURL=https://github.com/alexTsapi/Free-IPTV/releases
DefaultDirName={autopf}\Thea
DefaultGroupName=Thea
DisableProgramGroupPage=yes
OutputDir=..\dist
OutputBaseFilename=Thea-Setup
SetupIconFile=thea.ico
UninstallDisplayIcon={app}\Thea.exe
Compression=lzma2/max
SolidCompression=yes
WizardStyle=modern
ArchitecturesAllowed=x64compatible
ArchitecturesInstallIn64BitMode=x64compatible
PrivilegesRequiredOverridesAllowed=dialog
CloseApplications=yes

[Languages]
Name: "english"; MessagesFile: "compiler:Default.isl"
Name: "german";  MessagesFile: "compiler:Languages\German.isl"

[Tasks]
Name: "desktopicon"; Description: "{cm:CreateDesktopIcon}"; GroupDescription: "{cm:AdditionalIcons}"

[Files]
Source: "..\dist\Thea\*"; DestDir: "{app}"; Flags: ignoreversion recursesubdirs createallsubdirs

[Icons]
Name: "{group}\Thea"; Filename: "{app}\Thea.exe"
Name: "{group}\{cm:UninstallProgram,Thea}"; Filename: "{uninstallexe}"
Name: "{autodesktop}\Thea"; Filename: "{app}\Thea.exe"; Tasks: desktopicon

[Run]
Filename: "{app}\Thea.exe"; Description: "{cm:LaunchProgram,Thea}"; Flags: nowait postinstall skipifsilent
