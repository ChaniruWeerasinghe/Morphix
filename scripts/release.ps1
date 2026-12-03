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

# 2. Build & sign NSIS installer
$env:PATH = "$env:USERPROFILE\.cargo\bin;$env:PATH"
$keyFile = "$env:USERPROFILE\.tauri\morphix.key"
if (-not (Test-Path $keyFile)) {
    throw "Signing key not found at $keyFile"
}
$env:TAURI_SIGNING_PRIVATE_KEY = (Get-Content $keyFile -Raw).Trim()
$env:TAURI_SIGNING_PRIVATE_KEY_PASSWORD = ""

npm run tauri build -- --bundles nsis

# 3. Locate installer and signature
$nsisDir = Join-Path $root "src-tauri\target\release\bundle\nsis"
$exePath = Join-Path $nsisDir "Morphix_${Version}_x64-setup.exe"
$sigPath = "${exePath}.sig"

if (-not (Test-Path $exePath) -or -not (Test-Path $sigPath)) {
    throw "Expected NSIS installer or .sig not found in $nsisDir"
}

$sigContent = (Get-Content $sigPath -Raw).Trim()

# 4. Write latest.json without UTF-8 BOM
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
Write-Host "gh release create v$Version `"$exePath`" `"$sigPath`" `"$latestJsonPath`" --repo ChaniruWeerasinghe/Morphix-PC-Release --title `"Morphix v$Version`""
