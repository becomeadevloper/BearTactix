param(
    [string]$Compiler = 'ISCC.exe'
)
$ErrorActionPreference = 'Stop'
Push-Location $PSScriptRoot
try {
    & ./Build.ps1
    $runtime = Join-Path $PSScriptRoot '.build\MicrosoftEdgeWebView2RuntimeInstallerX64.exe'
    if (!(Test-Path $runtime)) {
        $ProgressPreference = 'SilentlyContinue'
        Invoke-WebRequest -UseBasicParsing -Uri 'https://go.microsoft.com/fwlink/p/?LinkId=2124701' -OutFile $runtime
    }
    $signature = Get-AuthenticodeSignature $runtime
    if ($signature.Status -ne 'Valid' -or $signature.SignerCertificate.Subject -notlike 'CN=Microsoft Corporation,*') {
        throw 'Invalid Microsoft signature on WebView2 standalone installer.'
    }
    & $Compiler /Qp BearTactix.iss
    if ($LASTEXITCODE) { throw 'Inno Setup compilation failed.' }
    $name = 'BearTactix-v1.0-Windows-x64-Setup.exe'
    $hash = (Get-FileHash ".build\$name" -Algorithm SHA256).Hash.ToLowerInvariant()
    "$hash  $name" | Set-Content .build\SHA256SUMS.txt -Encoding ascii
    Write-Host "Installer and checksum are in desktop\.build"
} finally {
    Pop-Location
}
