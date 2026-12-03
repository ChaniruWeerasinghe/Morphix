# Morphix Release Guide

This document is the master guide for running Morphix locally, building Windows installers, and publishing updates via GitHub Releases.

## Two-Repository Architecture
1. **Morphix** (`https://github.com/ChaniruWeerasinghe/Morphix`): Holds the Tauri desktop app, React + TypeScript frontend, release scripts (`scripts/`), and docs (`docs/`).
2. **Morphix-PC-Release** (`https://github.com/ChaniruWeerasinghe/Morphix-PC-Release`): Public repository exclusively for hosting Windows installers, `.sig` signatures, and `latest.json` update manifests.

## Folder Structure
- `src/` - React + TypeScript + Vite frontend
- `src-tauri/` - Tauri Rust backend, FFmpeg/FFprobe runner, and app updater
- `scripts/` - Version bump and release helper scripts
- `docs/` - Documentation and release guides

## One-Time Setup
1. **Tauri Signing Key (Required for Auto-Updates):**
   - Generate a signing key pair once:
     ```powershell
     npx tauri signer generate -w "$env:USERPROFILE\.tauri\morphix.key"
     ```
   - Keep `morphix.key` private on your PC.
   - Copy the **public key** into `src-tauri/tauri.conf.json` under `plugins.updater.pubkey`.
3. **GitHub CLI (`gh`):**
   - Ensure `gh auth login` is completed so you can publish releases from the terminal.

## Local Development
```powershell
$env:PATH = "$env:USERPROFILE\.cargo\bin;" + $env:PATH
npm run tauri dev
```

## How to Publish a New Release

### Versioning Standard (SemVer: `MAJOR.MINOR.PATCH`)
- **MAJOR (`X.0.0`):** Breaking changes, major architecture/UI overhauls, or major milestones.
- **MINOR (`0.X.0`):** New features, formats, or presets added without breaking existing functionality.
- **PATCH (`0.0.X`):** Bug fixes, small UI tweaks, or performance improvements.

### 1. Bump Version Numbers
Update `version` in `package.json`, `src-tauri/Cargo.toml`, and `src-tauri/tauri.conf.json` (or run `scripts/bump_version.ps1` once created), then commit and push.

### 2. Build & Sign the Windows Installer (NSIS)
Used for both first-time installation (per-user, no UAC admin prompt) and silent in-app auto-updates:
```powershell
$env:PATH = "$env:USERPROFILE\.cargo\bin;$env:PATH"
$env:TAURI_SIGNING_PRIVATE_KEY = (Get-Content "$env:USERPROFILE\.tauri\morphix.key" -Raw).Trim()
$env:TAURI_SIGNING_PRIVATE_KEY_PASSWORD = ""
npm run tauri build -- --bundles nsis
```

### 3. Generate `latest.json` (No UTF-8 BOM)
Write `latest.json` without a UTF-8 BOM so Tauri's updater parser reads it cleanly:
```json
{
  "version": "X.Y.Z",
  "notes": "Release notes summary.",
  "pub_date": "2026-12-03T00:00:00Z",
  "platforms": {
    "windows-x86_64": {
      "signature": "<contents of .exe.sig>",
      "url": "https://github.com/ChaniruWeerasinghe/Morphix-PC-Release/releases/download/vX.Y.Z/Morphix_X.Y.Z_x64-setup.exe"
    }
  }
}
```

### 4. Publish to GitHub Releases
Upload the installer, `.sig` signature, and `latest.json` to tag `vX.Y.Z`:
```powershell
gh release create vX.Y.Z `
  "src-tauri\target\release\bundle\nsis\Morphix_X.Y.Z_x64-setup.exe" `
  "src-tauri\target\release\bundle\nsis\Morphix_X.Y.Z_x64-setup.exe.sig" `
  "latest.json" `
  --repo ChaniruWeerasinghe/Morphix-PC-Release `
  --title "Morphix vX.Y.Z"
```
