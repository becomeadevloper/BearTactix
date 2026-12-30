#ifndef Root
  #define Root AddBackslash(SourcePath) + ".."
#endif
#ifndef Dist
  #define Dist AddBackslash(SourcePath) + ".build"
#endif
#define Runtime "MicrosoftEdgeWebView2RuntimeInstallerX64.exe"
[Setup]
AppId=GrizzlyBears.BearTactix
AppName=BearTactix
AppVersion=1.0
AppPublisher=GRIZZLY BEARS
AppPublisherURL=https://github.com/becomeadevloper/BearTactix
VersionInfoVersion=1.0.0.0
VersionInfoProductName=BearTactix
VersionInfoDescription=BearTactix v1.0 Offline Installer
DefaultDirName={localappdata}\Programs\BearTactix
DefaultGroupName=BearTactix
OutputDir={#Dist}
OutputBaseFilename=BearTactix-v1.0-Windows-x64-Setup
SetupIconFile={#Root}\desktop\BearTactix.ico
UninstallDisplayIcon={app}\BearTactix.exe
PrivilegesRequired=lowest
ArchitecturesAllowed=x64
ArchitecturesInstallIn64BitMode=x64
MinVersion=10.0.19045
DisableWelcomePage=yes
DisableDirPage=yes
DisableProgramGroupPage=yes
DisableReadyPage=no
DisableFinishedPage=yes
AllowNoIcons=yes
WizardStyle=modern
Compression=lzma2/fast
SolidCompression=yes
AppMutex=Local\GrizzlyBears.BearTactix.v1
CloseApplications=no
UsePreviousAppDir=yes
ChangesAssociations=no
[Files]
Source: "{#Dist}\{#Runtime}"; Flags: dontcopy nocompression
Source: "{#Root}\BearTactix.exe"; DestDir: "{app}"; Flags: ignoreversion
Source: "{#Root}\Microsoft.Web.WebView2.Core.dll"; DestDir: "{app}"; Flags: ignoreversion
Source: "{#Root}\Microsoft.Web.WebView2.WinForms.dll"; DestDir: "{app}"; Flags: ignoreversion
Source: "{#Root}\WebView2Loader.dll"; DestDir: "{app}"; Flags: ignoreversion
Source: "{#Root}\WebView2-*.txt"; DestDir: "{app}"; Flags: ignoreversion
Source: "{#Root}\LICENSE"; DestDir: "{app}"; Flags: ignoreversion
Source: "{#Root}\README.md"; DestDir: "{app}"; Flags: ignoreversion
Source: "{#Root}\viewer\*"; DestDir: "{app}\viewer"; Flags: ignoreversion recursesubdirs
[Icons]
Name: "{autoprograms}\BearTactix"; Filename: "{app}\BearTactix.exe"; WorkingDir: "{app}"
Name: "{autodesktop}\BearTactix"; Filename: "{app}\BearTactix.exe"; WorkingDir: "{app}"
[Run]
Filename: "{app}\BearTactix.exe"; WorkingDir: "{app}"; Flags: nowait skipifsilent
[Code]
const
  RuntimeKey = 'Software\Microsoft\EdgeUpdate\Clients\{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}';
function HasRuntimeAt(Hive: Integer): Boolean;
var V: String;
begin
  Result := RegQueryStringValue(Hive, RuntimeKey, 'pv', V) and
            (V <> '') and (V <> '0.0.0.0');
end;
function HasRuntime: Boolean;
begin
  Result := HasRuntimeAt(HKLM32) or HasRuntimeAt(HKCU);
end;
function PrepareToInstall(var NeedsRestart: Boolean): String;
var
  ExitCode: Integer;
  Release: Cardinal;
begin
  Result := '';
  if not RegQueryDWordValue(HKLM32, 'SOFTWARE\Microsoft\NET Framework Setup\NDP\v4\Full', 'Release', Release)
     or (Release < 528040) then begin
    Result := 'Windows .NET Framework 4.8 or later is required. Repair the Windows component and run Setup again.';
    Exit;
  end;
  if HasRuntime then begin
    Log('Using existing WebView2 Runtime.');
    Exit;
  end;
  Log('Installing bundled Microsoft WebView2 Runtime.');
  WizardForm.PreparingLabel.Caption := 'Installing the included Microsoft Edge WebView2 Runtime...';
  ExtractTemporaryFile('{#Runtime}');
  if not Exec(ExpandConstant('{tmp}\{#Runtime}'), '/silent /install', '', SW_HIDE,
              ewWaitUntilTerminated, ExitCode) or not HasRuntime then
    Result := 'WebView2 could not be installed. Check free space and Windows installation policies, then retry. Code ' + IntToStr(ExitCode);
end;
