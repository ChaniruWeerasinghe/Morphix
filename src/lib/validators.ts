import {
  IMAGE_FORMATS,
  SUBTITLE_FORMATS,
  VIDEO_FORMATS,
} from './ffmpegBuilder';
import type { DevicePresetId, MediaCategory } from '../types/media';

export const TIMESTAMP_REGEX = /^(\d{1,2}:)?\d{1,2}:\d{2}(\.\d+)?$/;

export function parseTimestampToSeconds(ts: string): number | null {
  const trimmed = ts.trim();
  if (!trimmed || !TIMESTAMP_REGEX.test(trimmed)) return null;

  const parts = trimmed.split(':').map(Number);
  if (parts.some(Number.isNaN)) return null;

  if (parts.length === 2) {
    return parts[0] * 60 + parts[1];
  }
  if (parts.length === 3) {
    return parts[0] * 3600 + parts[1] * 60 + parts[2];
  }
  return null;
}

export function validateCompatibility(
  category: MediaCategory,
  targetExt: string,
  preset: DevicePresetId,
  remuxOnly: boolean
): string | null {
  const fmt = targetExt.toLowerCase();
  const isVideoTarget = (VIDEO_FORMATS as readonly string[]).includes(fmt);
  const isImageTarget = (IMAGE_FORMATS as readonly string[]).includes(fmt);
  const isSubTarget = (SUBTITLE_FORMATS as readonly string[]).includes(fmt);

  if (category === 'image') {
    if (preset !== 'none') {
      return 'Images cannot use Video Device Presets. Switch to Custom Format.';
    }
    if (!isImageTarget) {
      return `Cannot convert an image to .${fmt.toUpperCase()}. Pick an image format (PNG, JPG, WEBP, etc.).`;
    }
    if (remuxOnly) {
      return 'Fast Remux only works for video/audio, not images.';
    }
  }

  if (category === 'audio') {
    if (preset !== 'none') {
      return 'Audio files cannot use Video Device Presets. Switch to Custom Format.';
    }
    if (isVideoTarget || isImageTarget || isSubTarget) {
      return `Cannot convert audio to .${fmt.toUpperCase()}. Pick an audio format (MP3, AAC, WAV, etc.).`;
    }
  }

  if (category === 'subtitle') {
    if (preset !== 'none') {
      return 'Subtitle files cannot use Video Device Presets. Switch to Custom Format.';
    }
    if (!isSubTarget) {
      return `Cannot convert subtitle to .${fmt.toUpperCase()}. Pick VTT, SRT, or ASS.`;
    }
    if (remuxOnly) {
      return 'Fast Remux does not apply to subtitle files.';
    }
  }

  if (category === 'video' && remuxOnly && fmt === 'gif') {
    return 'Fast Remux cannot be used when converting to GIF.';
  }

  return null;
}

export function safeGetStorage(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

export function safeSetStorage(key: string, value: string): void {
  try {
    localStorage.setItem(key, value);
  } catch {
    // Ignore storage errors in restricted environments
  }
}
