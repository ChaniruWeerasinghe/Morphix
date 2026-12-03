export type MediaCategory = 'video' | 'audio' | 'image' | 'subtitle';

export type DevicePresetId =
  | 'none'
  | 'smart-tv'
  | 'phone'
  | 'whatsapp-discord'
  | 'web';

export interface MediaStreamInfo {
  index: number;
  codec_type: string;
  codec_name: string;
  width?: number;
  height?: number;
  fps?: string;
  sample_rate?: string;
  channels?: number;
  language?: string;
  title?: string;
}

export interface MediaInfo {
  path: string;
  format_name: string;
  duration_secs: number;
  size_bytes: number;
  bit_rate?: string;
  streams: MediaStreamInfo[];
}

export interface FfmpegProgress {
  job_id: string;
  percent: number;
  time_secs: number;
  speed: string;
  status: string;
}

export interface ConversionOptions {
  inputPath: string;
  outputPath: string;
  targetFormat: string;
  preset: DevicePresetId;
  remuxOnly?: boolean;
  trimStart?: string;
  trimEnd?: string;
  width?: number;
  height?: number;
  quality?: number; // 1-100 for images, or CRF-mapped
  attachSubtitlePath?: string;
  attachAudioPath?: string;
}

export interface QueueItem {
  id: string;
  fileName: string;
  inputPath: string;
  outputPath: string;
  category: MediaCategory;
  info?: MediaInfo;
  status: 'pending' | 'running' | 'done' | 'error' | 'cancelled';
  progress: number;
  speed?: string;
  error?: string;
}
