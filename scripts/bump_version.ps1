param(
    [Parameter(Mandatory = $true)]
    [ValidatePattern('^\d+\.\d+\.\d+$')]
    [string]$Version
)

$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $PSScriptRoot
$utf8NoBom = [System.Text.UTF8Encoding]::new($false)

# 1. Update package.json (no BOM)
$pkgPath = Join-Path $root "package.json"
$pkg = Get-Content $pkgPath -Raw | ConvertFrom-Json
$pkg.version = $Version
[System.IO.File]::WriteAllText($pkgPath, ($pkg | ConvertTo-Json -Depth 10), $utf8NoBom)

# 2. Update src-tauri/tauri.conf.json (no BOM)
$confPath = Join-Path $root "src-tauri\tauri.conf.json"
$conf = Get-Content $confPath -Raw | ConvertFrom-Json
$conf.version = $Version
[System.IO.File]::WriteAllText($confPath, ($conf | ConvertTo-Json -Depth 10), $utf8NoBom)

# 3. Update src-tauri/Cargo.toml (no BOM)
$cargoPath = Join-Path $root "src-tauri\Cargo.toml"
$cargo = Get-Content $cargoPath -Raw
$cargo = $cargo -replace '(?m)^version\s*=\s*"\d+\.\d+\.\d+"', "version = `"$Version`""
[System.IO.File]::WriteAllText($cargoPath, $cargo, $utf8NoBom)

# 4. Update installer/package.json, installer/src-tauri/tauri.conf.json, installer/src-tauri/Cargo.toml
$instPkgPath = Join-Path $root "installer\package.json"
if (Test-Path $instPkgPath) {
    $instPkg = Get-Content $instPkgPath -Raw | ConvertFrom-Json
    $instPkg.version = $Version
    [System.IO.File]::WriteAllText($instPkgPath, ($instPkg | ConvertTo-Json -Depth 10), $utf8NoBom)
}

$instConfPath = Join-Path $root "installer\src-tauri\tauri.conf.json"
if (Test-Path $instConfPath) {
    $instConf = Get-Content $instConfPath -Raw | ConvertFrom-Json
    $instConf.version = $Version
    [System.IO.File]::WriteAllText($instConfPath, ($instConf | ConvertTo-Json -Depth 10), $utf8NoBom)
}

$instCargoPath = Join-Path $root "installer\src-tauri\Cargo.toml"
if (Test-Path $instCargoPath) {
    $instCargo = Get-Content $instCargoPath -Raw
    $instCargo = $instCargo -replace '(?m)^version\s*=\s*"\d+\.\d+\.\d+"', "version = `"$Version`""
    [System.IO.File]::WriteAllText($instCargoPath, $instCargo, $utf8NoBom)
}

Write-Host "Updated version to $Version (UTF-8 without BOM)"
