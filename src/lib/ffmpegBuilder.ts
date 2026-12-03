import type { ConversionOptions, DevicePresetId, MediaCategory } from '../types/media';

export const VIDEO_FORMATS = ['mp4', 'mkv', 'webm', 'mov', 'avi', 'gif'] as const;
export const AUDIO_FORMATS = ['mp3', 'wav', 'aac', 'flac', 'm4a', 'ogg'] as const;
export const IMAGE_FORMATS = ['png', 'jpg', 'webp', 'ico', 'avif', 'bmp'] as const;
export const SUBTITLE_FORMATS = ['vtt', 'srt', 'ass'] as const;

export const DEVICE_PRESETS: { id: DevicePresetId; label: string; description: string }[] = [
  { id: 'none', label: 'Custom Format', description: 'Use your selected output format directly' },
  { id: 'smart-tv', label: 'Smart TV (LG / Samsung 4K)', description: 'MKV with copied video + AAC audio' },
  { id: 'phone', label: 'Phone (iPhone / Android)', description: 'MP4 (H.264 + AAC) universal playback' },
  { id: 'whatsapp-discord', label: 'WhatsApp / Discord', description: 'Compressed MP4 (720p max, H.264 + AAC)' },
  { id: 'web', label: 'Web / Social Media', description: 'Fast-start MP4 (H.264 + AAC)' },
];

export function detectCategory(fileName: string): MediaCategory {
  const ext = fileName.split('.').pop()?.toLowerCase() ?? '';
  if ((VIDEO_FORMATS as readonly string[]).includes(ext) || ['ts', 'm4v', 'flv'].includes(ext)) {
    return 'video';
  }
  if ((AUDIO_FORMATS as readonly string[]).includes(ext)) {
    return 'audio';
  }
  if ((IMAGE_FORMATS as readonly string[]).includes(ext) || ['jpeg', 'tiff', 'svg'].includes(ext)) {
    return 'image';
  }
  if ((SUBTITLE_FORMATS as readonly string[]).includes(ext)) {
    return 'subtitle';
  }
  return 'video';
}

export function buildOutputPath(
  inputPath: string,
  targetFormat: string,
  outputDir?: string
): string {
  const fileName = inputPath.split(/[\\/]/).pop() ?? inputPath;
  const lastDot = fileName.lastIndexOf('.');
  const baseName = lastDot > 0 ? fileName.slice(0, lastDot) : fileName;

  if (outputDir && outputDir.trim()) {
    const sep = outputDir.includes('\\') ? '\\' : '/';
    const cleanDir = outputDir.replace(/[\\/]+$/, '');
    return `${cleanDir}${sep}${baseName}_morphix.${targetFormat}`;
  }

  const dirSep = inputPath.lastIndexOf('\\');
  const slashSep = inputPath.lastIndexOf('/');
  const idx = Math.max(dirSep, slashSep);
  const parent = idx >= 0 ? inputPath.slice(0, idx + 1) : '';
  return `${parent}${baseName}_morphix.${targetFormat}`;
}

export function buildFfmpegArgs(opts: ConversionOptions): string[] {
  const args: string[] = [];

  if (opts.trimStart?.trim()) {
    args.push('-ss', opts.trimStart.trim());
  }

  args.push('-i', opts.inputPath);

  if (opts.attachAudioPath?.trim()) {
    args.push('-i', opts.attachAudioPath.trim());
  }
  if (opts.attachSubtitlePath?.trim()) {
    args.push('-i', opts.attachSubtitlePath.trim());
  }

  if (opts.trimEnd?.trim()) {
    args.push('-to', opts.trimEnd.trim());
  }

  const fmt = opts.targetFormat.toLowerCase();

  // Device presets override codec choices for reliability
  if (opts.preset === 'smart-tv') {
    args.push('-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k');
    args.push(opts.outputPath);
    return args;
  }

  if (opts.preset === 'phone') {
    args.push('-c:v', 'libx264', '-preset', 'medium', '-crf', '22', '-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart');
    args.push(opts.outputPath);
    return args;
  }

  if (opts.preset === 'whatsapp-discord') {
    args.push('-vf', 'scale=-2:min(720\\,ih)', '-c:v', 'libx264', '-preset', 'fast', '-crf', '26', '-c:a', 'aac', '-b:a', '128k', '-movflags', '+faststart');
    args.push(opts.outputPath);
    return args;
  }

  if (opts.preset === 'web') {
    args.push('-c:v', 'libx264', '-preset', 'medium', '-crf', '23', '-c:a', 'aac', '-b:a', '160k', '-movflags', '+faststart');
    args.push(opts.outputPath);
    return args;
  }

  // Image conversions
  if ((IMAGE_FORMATS as readonly string[]).includes(fmt)) {
    if (opts.width && opts.height) {
      args.push('-vf', `scale=${opts.width}:${opts.height}`);
    } else if (opts.width) {
      args.push('-vf', `scale=${opts.width}:-1`);
    } else if (opts.height) {
      args.push('-vf', `scale=-1:${opts.height}`);
    }

    if (opts.quality && (fmt === 'jpg' || fmt === 'webp')) {
      const q = Math.max(1, Math.min(100, opts.quality));
      if (fmt === 'webp') {
        args.push('-quality', String(q));
      } else {
        // Map 1-100 to ffmpeg mjpeg 31-2
        const qscale = Math.round(31 - (q / 100) * 29);
        args.push('-q:v', String(qscale));
      }
    }

    args.push(opts.outputPath);
    return args;
  }

  // Audio-only conversions
  if ((AUDIO_FORMATS as readonly string[]).includes(fmt)) {
    args.push('-vn');
    if (fmt === 'mp3') args.push('-c:a', 'libmp3lame', '-b:a', '192k');
    else if (fmt === 'aac' || fmt === 'm4a') args.push('-c:a', 'aac', '-b:a', '192k');
    else if (fmt === 'ogg') args.push('-c:a', 'libvorbis', '-q:a', '5');
    args.push(opts.outputPath);
    return args;
  }

  // Subtitle conversions
  if ((SUBTITLE_FORMATS as readonly string[]).includes(fmt)) {
    args.push(opts.outputPath);
    return args;
  }

  // Video conversions
  if (opts.remuxOnly && fmt !== 'gif') {
    args.push('-c', 'copy');
  } else if (fmt === 'gif') {
    args.push('-vf', 'fps=15,scale=640:-1:flags=lanczos');
  } else if (fmt === 'webm') {
    args.push('-c:v', 'libvpx-vp9', '-crf', '30', '-b:v', '0', '-c:a', 'libopus');
  } else {
    args.push('-c:v', 'libx264', '-preset', 'medium', '-crf', '22', '-c:a', 'aac', '-b:a', '192k');
  }

  args.push(opts.outputPath);
  return args;
}
