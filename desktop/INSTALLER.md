# BearTactix offline setup

For regular use download the **Windows x64 Setup EXE** from [GitHub Releases](https://github.com/becomeadevloper/BearTactix/releases). Run it and click **Install**. The desktop app opens automatically. The full map dataset and the Evergreen WebView2 offline installer are included.

## Build your own installer

Use a clean checkout on Windows x64 with .NET Framework 4.8 or later. Install Inno Setup 6.7.3 and make ISCC.exe available on PATH, or supply its location as shown below. From PowerShell at the repository root:

```powershell
./desktop/Build-Installer.ps1 -Compiler 'C:\Program Files (x86)\Inno Setup 6\ISCC.exe'
```

The script runs the desktop build, checks the signature of the Microsoft x64 standalone runtime and packages the viewer. Keep the viewer folder free of extra files, as its complete contents are included. Output goes in `desktop/.build` with a SHA-256 file. These builds are unsigned. The Evergreen download changes over time, so independent builds can differ.

To build without internet access, cache the [desktop SDK package](BUILD.md) and Microsoft's [WebView2 x64 standalone installer](https://go.microsoft.com/fwlink/p/?LinkId=2124701) as `desktop/.build/MicrosoftEdgeWebView2RuntimeInstallerX64.exe` before running the script.

Setup installs under the current user's local Programs folder and registers an uninstaller. Use Windows Settings to uninstall. It leaves the WebView2 runtime and your local strategy profile intact. The profile is separate from the installation directory.
