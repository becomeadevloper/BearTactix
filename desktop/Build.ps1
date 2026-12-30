$ErrorActionPreference = 'Stop'
Push-Location $PSScriptRoot
try {
    $compiler = "$env:WINDIR\Microsoft.NET\Framework64\v4.0.30319\csc.exe"
    if (!(Test-Path $compiler)) { throw 'Install .NET Framework 4.8 for Windows x64.' }
    if (!(Test-Path '../viewer/map.js')) { throw 'The bundled viewer is missing.' }
    $version = '1.0.2903.40'
    $hash = 'EF128016DD1E51C59178C827ED5B8AA3322C57AFA8675D930F8109505542AD74'
    $zip = '.build/WebView2.zip'
    $sdk = '.build/sdk'
    New-Item -ItemType Directory -Force .build | Out-Null
    if (!(Test-Path $zip)) {
        $url = "https://api.nuget.org/v3-flatcontainer/microsoft.web.webview2/$version/microsoft.web.webview2.$version.nupkg"
        Invoke-WebRequest -UseBasicParsing -Uri $url -OutFile "$zip.part"
        Move-Item -LiteralPath "$zip.part" -Destination $zip
    }
    if ((Get-FileHash $zip -Algorithm SHA256).Hash -ne $hash) {
        throw 'SDK checksum mismatch. Check desktop/.build/WebView2.zip before retrying.'
    }
    Expand-Archive -Path $zip -DestinationPath $sdk -Force
    $core = "$sdk/lib/net462/Microsoft.Web.WebView2.Core.dll"
    $forms = "$sdk/lib/net462/Microsoft.Web.WebView2.WinForms.dll"
    $options = @('/nologo','/codepage:65001','/optimize+','/platform:x64','/target:winexe',
        '/win32manifest:BearTactix.manifest','/win32icon:BearTactix.ico',
        '/r:System.Drawing.dll','/r:System.Windows.Forms.dll',"/r:$core","/r:$forms",
        '/out:../BearTactix.exe','BearTactix.cs')
    & $compiler @options
    if ($LASTEXITCODE -ne 0) { throw 'BearTactix compilation failed.' }
    Copy-Item -Path $core,$forms,"$sdk/runtimes/win-x64/native/WebView2Loader.dll" -Destination ..
    foreach ($file in 'LICENSE.txt','NOTICE.txt') {
        Copy-Item -LiteralPath "$sdk/$file" -Destination "../WebView2-$file"
    }
    Write-Host 'Built BearTactix.exe in the repository root.'
} finally {
    Pop-Location
}
