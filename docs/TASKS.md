# Morphix - Project Plan & Tasks

## Workflow Rule
- Work **phase by phase** when tasks are small, or **one task at a time** when a phase is heavy. Wait for user review and approval before moving to the next step.

## Overview
Morphix is a lightweight, all-in-one Windows desktop media and image converter powered by Tauri, React, TypeScript, and FFmpeg.

## Phase 1: Project Setup & Scaffolding
- [x] Initialize Vite + React + TypeScript frontend in `src/`
- [x] Initialize Tauri v2 backend in `src-tauri/`
- [x] Configure `tauri.conf.json` (app metadata, per-user NSIS installer, `tauri-plugin-updater` pointing to `Morphix-PC-Release`)
- [x] Generate Tauri signing key (`morphix.key`) and add public key to `tauri.conf.json`
- [x] Set up `scripts/bump_version.ps1` for 1-command version updates

## Phase 2: FFmpeg Engine & Media Inspector
- [x] Implement FFmpeg/FFprobe locator (check system `PATH` and `C:\ffmpeg\bin` first; auto-download to app data if missing)
- [x] Implement `ffprobe` inspection command (resolution, fps, duration, video/audio codecs, subtitle tracks)
- [x] Implement `ffmpeg` runner with real-time progress parsing and cancel support

## Phase 3: Core Conversion & Editing Features
- [x] **Video:** Convert and remux between `.mp4`, `.mkv`, `.webm`, `.mov`, `.avi`, `.gif`
- [x] **Audio:** Convert between `.mp3`, `.wav`, `.aac`, `.flac`, `.m4a`, `.ogg`, plus Video-to-Audio extraction
- [x] **Images:** Convert, resize, and compress `.png`, `.jpg`, `.webp`, `.ico`, `.avif`, `.bmp`
- [x] **Subtitles:** Convert `.vtt`, `.srt`, `.ass` and attach/extract subtitle tracks
- [x] **Device Presets:** One-click presets for Smart TV (LG/Samsung), Phone (iOS/Android), WhatsApp/Discord, and Web
- [x] **Quick Tools:** Trim (start/end timestamps) and Merge (video + audio + subtitles)

## Phase 4: UI/UX & Batch Queue
- [x] Build responsive Dark Mode theme (no pure `#000` text)
- [x] Build drag-and-drop batch queue with per-file progress and status
- [x] Build custom dropdowns and unified toast notifications
- [x] Add real-time form validations for custom inputs (timestamps, dimensions, bitrates)

- [x] Build custom frameless titlebar, custom scrollbars, and obsidian studio UI
- [x] Build interactive Spotlight Onboarding Tour (auto on first launch, replayable anytime)

## Phase 4.5: Polish, Safety & Missing Features
- [x] Real OS drag-and-drop (`onDragDropEvent`), remove single item, and Open Output Folder
- [x] Auto-download FFmpeg into app data if missing on user's PC
- [x] Custom Output Folder picker and Attach Audio / Subtitle pickers
- [x] Intelligent checks (incompatible format guard, trim range check, duplicate & overwrite warning)
- [x] Robust error handling (FFmpeg `stderr` capture, `try/catch` on window controls & storage)

## Phase 5: Settings, Auto-Updater & First Release
- [x] Add Settings modal/panel (default output folder, replay tour, check for updates)
- [x] Implement in-app update checker and installer UI using `tauri-plugin-updater`
- [x] Test full NSIS build, signing, `latest.json` generation, and GitHub Release upload to `Morphix-PC-Release`

## Phase 6: Future Improvements
- [ ] Add real-time `%` and `MB/s` progress indicator for FFmpeg auto-download
