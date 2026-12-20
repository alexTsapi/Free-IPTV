; ─────────────────────────────────────────────────────────────
;  Theatro – Windows installer (Inno Setup 6)
;  Build:  build_windows.bat   (or GitHub Actions, job «windows»)
;  Needs the PyInstaller output in dist\Theatro (Theatro.exe + _internal + vlc)
; ─────────────────────────────────────────────────────────────
#ifndef AppVersion
  #define AppVersion "0.0"
#endif

[Setup]
AppId={{ACF99FED-F461-4652-9E9B-6230F936F1C4}
AppName=Theatro
AppVersion={#AppVersion}
AppVerName=Theatro {#AppVersion}
AppPublisher=Alexandros Tsapournias
AppPublisherURL=https://github.com/alexTsapi/Free-IPTV
AppSupportURL=https://github.com/alexTsapi/Free-IPTV/issues
AppUpdatesURL=https://github.com/alexTsapi/Free-IPTV/releases
DefaultDirName={autopf}\Theatro
DefaultGroupName=Theatro
DisableProgramGroupPage=yes
OutputDir=..\dist
OutputBaseFilename=Theatro-Setup
SetupIconFile=thea.ico
UninstallDisplayIcon={app}\Theatro.exe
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
Source: "..\dist\Theatro\*"; DestDir: "{app}"; Flags: ignoreversion recursesubdirs createallsubdirs

[InstallDelete]
; 5.2 · the app was called «Thea» before – remove the old program file and shortcuts
Type: files; Name: "{app}\Thea.exe"
Type: files; Name: "{group}\Thea.lnk"
Type: files; Name: "{autodesktop}\Thea.lnk"

[Icons]
Name: "{group}\Theatro"; Filename: "{app}\Theatro.exe"
Name: "{group}\{cm:UninstallProgram,Theatro}"; Filename: "{uninstallexe}"
Name: "{autodesktop}\Theatro"; Filename: "{app}\Theatro.exe"; Tasks: desktopicon

[Run]
Filename: "{app}\Theatro.exe"; Description: "{cm:LaunchProgram,Theatro}"; Flags: nowait postinstall skipifsilent
