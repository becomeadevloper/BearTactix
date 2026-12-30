# BearTactix

Plan Bermuda rotations with your squad, compare sightlines in 3D and inspect
cover from 50 fixed panoramic viewpoints. The atlas, terrain, visual catalogue
and GRIZZLY BEARS artwork are included. The app works offline after setup.

## Install on Windows x64

**[Download BearTactix v1.0 for Windows (1.12 GB)](https://github.com/becomeadevloper/BearTactix/releases/download/v1.0/BearTactix-v1.0-Windows-x64-Setup.exe)**

Run the EXE and click **Install**. The app opens automatically. The offline
installer includes the atlas and Microsoft WebView2 runtime. Use Windows 11
x64 or Windows 10 22H2 x64 with WebGL 2 support. This installer is unsigned.
See the [release notes and checksum](https://github.com/becomeadevloper/BearTactix/releases/tag/v1.0)
for verification and system requirements.

## Build from source on Windows x64

To create a setup EXE, see the [offline installer build instructions](desktop/INSTALLER.md).
To build only the desktop application, follow the steps below.

1. Download the repository using **Code > Download ZIP** and extract it fully,
   or clone it with Git. Keep the entire `viewer` folder together.
2. Install .NET Framework 4.8 and the [Microsoft Edge WebView2 Runtime](https://developer.microsoft.com/microsoft-edge/webview2/) if missing.
3. From PowerShell in the extracted folder, run `./desktop/Build.ps1`.
   This first build downloads and verifies the pinned WebView2 SDK.
4. Open `BearTactix.exe` in the repository root. Press F11 for full screen.

You can also serve the bundled viewer locally with
`py -m http.server 8000 --bind 127.0.0.1 --directory viewer` if Python 3 is
installed. Open http://127.0.0.1:8000 in a WebGL-capable browser.
Keep the server running while using this mode.

Strategies are stored locally. Use strategy export and import when changing
devices or switching between the browser and desktop app. Street views are
fixed positions. Links between them do not guarantee a walkable route.
Terrain and sightline estimates do not model every wall or interior.

## Development

The bundled viewer is ready to use. To rebuild its JavaScript and fonts,
install Node.js, run `npm ci`, then `npm run build`. See the
[Windows build notes](desktop/BUILD.md) for desktop dependencies.

## Data and licensing

The [MIT license](LICENSE) covers the original application code. It excludes
the GRIZZLY BEARS name and artwork, the atlas, embedded surface data,
panoramas, catalogue imagery and third-party software.

The bundled Bermuda imagery, terrain and panoramas originate from
Craftland Studio / Free Fire. Their underlying rights belong to their
respective owners. The repository owner is responsible for permission
to redistribute these assets. Third-party software licenses are in
viewer/licenses.txt. Microsoft WebView2 components are subject to their
own terms. No license to third-party game assets is granted here.
