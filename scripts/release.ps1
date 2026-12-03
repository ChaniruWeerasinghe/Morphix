param(
    [Parameter(Mandatory = $true)]
    [ValidatePattern('^\d+\.\d+\.\d+$')]
    [string]$Version,

    [string]$Notes = "Release v$Version"
)

$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $PSScriptRoot
Set-Location $root

# 1. Bump version
& (Join-Path $PSScriptRoot "bump_version.ps1") -Version $Version

# 2. Build & sign NSIS updater binary
$env:PATH = "$env:USERPROFILE\.cargo\bin;$env:PATH"
$keyFile = "$env:USERPROFILE\.tauri\morphix.key"
if (-not (Test-Path $keyFile)) {
    throw "Signing key not found at $keyFile"
}
$env:TAURI_SIGNING_PRIVATE_KEY = (Get-Content $keyFile -Raw).Trim()
$env:TAURI_SIGNING_PRIVATE_KEY_PASSWORD = ""

npm run tauri build -- --bundles nsis

# 3. Build custom 5-step installer + append payload.zip & 16-byte MORPHIX! trailer
$appExe = Join-Path $root "src-tauri\target\release\morphix.exe"
if (-not (Test-Path $appExe)) {
    $appExe = Join-Path $root "src-tauri\target\release\app.exe"
}
$installerDir = Join-Path $root "installer"
Push-Location $installerDir
npm run tauri build -- --no-bundle
Pop-Location

$payloadZip = Join-Path $installerDir "payload.zip"
if (Test-Path $payloadZip) { Remove-Item $payloadZip -Force }
$tempPayloadDir = Join-Path $installerDir "_payload_stage"
if (Test-Path $tempPayloadDir) { Remove-Item $tempPayloadDir -Recurse -Force }
New-Item -ItemType Directory -Path $tempPayloadDir -Force | Out-Null
Copy-Item $appExe (Join-Path $tempPayloadDir "morphix.exe") -Force
Compress-Archive -Path "$tempPayloadDir\*" -DestinationPath $payloadZip -Force
Remove-Item $tempPayloadDir -Recurse -Force

$setupStub = Join-Path $installerDir "src-tauri\target\release\morphix-setup.exe"
$customSetupOut = Join-Path $root "Morphix-Setup-v${Version}.exe"
$b1 = [System.IO.File]::ReadAllBytes($setupStub)
$b2 = [System.IO.File]::ReadAllBytes($payloadZip)
$lenBytes = [System.BitConverter]::GetBytes([uint64]$b2.Length)
$magicBytes = [System.Text.Encoding]::ASCII.GetBytes("MORPHIX!")

$fsOut = [System.IO.File]::Create($customSetupOut)
$fsOut.Write($b1, 0, $b1.Length)
$fsOut.Write($b2, 0, $b2.Length)
$fsOut.Write($lenBytes, 0, 8)
$fsOut.Write($magicBytes, 0, 8)
$fsOut.Close()

# 4. Locate NSIS installer and signature
$nsisDir = Join-Path $root "src-tauri\target\release\bundle\nsis"
$exePath = Join-Path $nsisDir "Morphix_${Version}_x64-setup.exe"
$sigPath = "${exePath}.sig"

if (-not (Test-Path $exePath) -or -not (Test-Path $sigPath)) {
    throw "Expected NSIS installer or .sig not found in $nsisDir"
}

$sigContent = (Get-Content $sigPath -Raw).Trim()

# 5. Write latest.json without UTF-8 BOM
$manifest = @{
    version   = $Version
    notes     = $Notes
    pub_date  = (Get-Date).ToUniversalTime().ToString("yyyy-MM-ddTHH:mm:ssZ")
    platforms = @{
        "windows-x86_64" = @{
            signature = $sigContent
            url       = "https://github.com/ChaniruWeerasinghe/Morphix-PC-Release/releases/download/v${Version}/Morphix_${Version}_x64-setup.exe"
        }
    }
} | ConvertTo-Json -Depth 5

$latestJsonPath = Join-Path $root "latest.json"
[System.IO.File]::WriteAllText($latestJsonPath, $manifest, [System.Text.UTF8Encoding]::new($false))

Write-Host ""
Write-Host "Build & latest.json ready! To publish to Morphix-PC-Release, run:"
Write-Host "gh release create v$Version `"$customSetupOut`" `"$exePath`" `"$sigPath`" `"$latestJsonPath`" --repo ChaniruWeerasinghe/Morphix-PC-Release --title `"Morphix v$Version`""
