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

### 1. Run the 1-Command Release Build Script
This automatically bumps versions (UTF-8 without BOM), builds & signs the NSIS updater binary, builds the custom 5-step `Morphix-Setup-vX.Y.Z.exe` installer, and generates `latest.json`:
```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File "scripts\release.ps1" -Version "X.Y.Z" -Notes "- Summary of fixes and improvements"
```

### 2. Publish to `Morphix-PC-Release` (Always Set Title, Changelog & `--latest`)
Upload `Morphix-Setup-vX.Y.Z.exe`, `Morphix_X.Y.Z_x64-setup.exe`, `.sig`, and `latest.json` with a clear title, bulleted changelog, and `--latest` so both the in-app updater and the website **Version Archive** update automatically:
```powershell
gh release create vX.Y.Z `
  "Morphix-Setup-vX.Y.Z.exe" `
  "src-tauri\target\release\bundle\nsis\Morphix_X.Y.Z_x64-setup.exe" `
  "src-tauri\target\release\bundle\nsis\Morphix_X.Y.Z_x64-setup.exe.sig" `
  "latest.json" `
  --repo ChaniruWeerasinghe/Morphix-PC-Release `
  --title "Morphix vX.Y.Z" `
  --notes "- Fixed ...`n- Improved ..." `
  --latest
```

## Website (`docs/index.html`)
- Hosted via GitHub Pages from `main` -> `/docs`.
- Automatically fetches releases from `ChaniruWeerasinghe/Morphix-PC-Release` to populate the **Version Archive** changelog and point all Download buttons to the latest `Morphix-Setup-vX.Y.Z.exe`.
