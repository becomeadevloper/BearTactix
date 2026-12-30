# Windows x64 build

Run `./desktop/Build.ps1` from the checkout using Windows PowerShell 5.1
or later with .NET Framework 4.8 installed. The script uses the system C#
compiler and caches the Microsoft.Web.WebView2 1.0.2903.40 SDK in
`desktop/.build`. For an offline build, supply the matching NuGet package
as `desktop/.build/WebView2.zip`. Its SHA-256 is checked before extraction.

The output is `BearTactix.exe` in the repository root. Keep it with the
three WebView2 DLLs, both WebView2 notice files and the entire `viewer`
folder. Install the x64 WebView2 Runtime on the destination machine if
absent. No Node.js installation is needed to run the app.

The desktop browser profile lives under `%LOCALAPPDATA%\BearTactix\Profile`.
Export any saved strategies before clearing it.
