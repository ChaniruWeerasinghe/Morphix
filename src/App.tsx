import { useCallback, useEffect, useState } from 'react';
import { invoke } from '@tauri-apps/api/core';
import { listen } from '@tauri-apps/api/event';
import { getCurrentWebview } from '@tauri-apps/api/webview';
import { open } from '@tauri-apps/plugin-dialog';
import { AboutModal } from './components/AboutModal';
import { CustomSelect } from './components/CustomSelect';
import { SettingsModal } from './components/SettingsModal';
import { SpotlightTour, type TourStep } from './components/SpotlightTour';
import { TitleBar } from './components/TitleBar';
import { Toast, type ToastMessage } from './components/Toast';
import { WelcomeModal } from './components/WelcomeModal';
import {
  AUDIO_FORMATS,
  DEVICE_PRESETS,
  IMAGE_FORMATS,
  SUBTITLE_FORMATS,
  VIDEO_FORMATS,
  buildFfmpegArgs,
  buildOutputPath,
  detectCategory,
} from './lib/ffmpegBuilder';
import {
  TIMESTAMP_REGEX,
  parseTimestampToSeconds,
  safeGetStorage,
  safeSetStorage,
  validateCompatibility,
} from './lib/validators';
import type {
  DevicePresetId,
  FfmpegProgress,
  MediaCategory,
  MediaInfo,
  QueueItem,
} from './types/media';
import './App.css';

type FilterTab = 'all' | MediaCategory;
type DockTab = 'presets' | 'format' | 'edit';

export function App() {
  const [ffmpegReady, setFfmpegReady] = useState<boolean | null>(null);
  const [downloadingFfmpeg, setDownloadingFfmpeg] = useState<boolean>(false);
  const [queue, setQueue] = useState<QueueItem[]>([]);
  const [dragActive, setDragActive] = useState<boolean>(false);
  const [filterTab, setFilterTab] = useState<FilterTab>('all');
  const [dockTab, setDockTab] = useState<DockTab>('presets');
  const [preset, setPreset] = useState<DevicePresetId>('smart-tv');
  const [targetFormat, setTargetFormat] = useState<string>('mp4');
  const [remuxOnly, setRemuxOnly] = useState<boolean>(false);
  const [outputDir, setOutputDir] = useState<string>(() => {
    return safeGetStorage('morphix_output_dir') ?? '';
  });
  const [settingsOpen, setSettingsOpen] = useState<boolean>(false);
  const [aboutOpen, setAboutOpen] = useState<boolean>(false);
  const [trimStart, setTrimStart] = useState<string>('');
  const [trimEnd, setTrimEnd] = useState<string>('');
  const [imgWidth, setImgWidth] = useState<string>('');
  const [imgQuality, setImgQuality] = useState<string>('85');
  const [attachAudioPath, setAttachAudioPath] = useState<string>('');
  const [attachSubtitlePath, setAttachSubtitlePath] = useState<string>('');
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const [isRunning, setIsRunning] = useState<boolean>(false);
  const [welcomeOpen, setWelcomeOpen] = useState<boolean>(() => {
    return safeGetStorage('morphix_tour_seen') !== '1';
  });
  const [tourOpen, setTourOpen] = useState<boolean>(false);

  const showToast = useCallback((type: ToastMessage['type'], text: string) => {
    setToast({ id: String(Date.now()), type, text });
  }, []);

  const handleChangeOutputDir = (dir: string) => {
    setOutputDir(dir);
    safeSetStorage('morphix_output_dir', dir);
  };

  const closeOnboarding = () => {
    safeSetStorage('morphix_tour_seen', '1');
    setWelcomeOpen(false);
    setSettingsOpen(false);
    setTourOpen(false);
  };

  const addFilesByPaths = useCallback(
    async (paths: string[]) => {
      const existingPaths = new Set(queue.map((q) => q.inputPath));
      const newItems: QueueItem[] = [];
      let duplicateCount = 0;

      for (const filePath of paths) {
        if (existingPaths.has(filePath)) {
          duplicateCount += 1;
          continue;
        }
        existingPaths.add(filePath);

        const fileName = filePath.split(/[\\/]/).pop() ?? filePath;
        const category = detectCategory(fileName);
        let info: MediaInfo | undefined;
        try {
          info = await invoke<MediaInfo>('probe_media', { path: filePath });
        } catch {
          // Optional for plain subtitle or image files
        }

        const effectiveExt =
          preset === 'smart-tv' ? 'mkv' : preset !== 'none' ? 'mp4' : targetFormat;

        newItems.push({
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          fileName,
          inputPath: filePath,
          outputPath: buildOutputPath(filePath, effectiveExt, outputDir),
          category,
          info,
          status: 'pending',
          progress: 0,
        });
      }

      if (newItems.length > 0) {
        setQueue((prev) => [...prev, ...newItems]);
      }
      if (duplicateCount > 0) {
        showToast('info', `Skipped ${duplicateCount} duplicate file(s) already in queue.`);
      }
    },
    [queue, preset, targetFormat, outputDir, showToast]
  );

  useEffect(() => {
    invoke<{ ffmpeg: string | null; ffprobe: string | null }>('locate_ffmpeg')
      .then((res) => setFfmpegReady(Boolean(res.ffmpeg && res.ffprobe)))
      .catch(() => setFfmpegReady(false));

    const unlistenProgress = listen<FfmpegProgress>('ffmpeg-progress', (event) => {
      const p = event.payload;
      setQueue((prev) =>
        prev.map((item) =>
          item.id === p.job_id
            ? { ...item, progress: p.percent, speed: p.speed }
            : item
        )
      );
    });

    const unlistenDrop = getCurrentWebview().onDragDropEvent((event) => {
      if (event.payload.type === 'enter' || event.payload.type === 'over') {
        setDragActive(true);
      } else if (event.payload.type === 'leave') {
        setDragActive(false);
      } else if (event.payload.type === 'drop') {
        setDragActive(false);
        if (event.payload.paths.length > 0) {
          addFilesByPaths(event.payload.paths);
        }
      }
    });

    return () => {
      unlistenProgress.then((u) => u());
      unlistenDrop.then((u) => u());
    };
  }, [addFilesByPaths]);

  const handleDownloadFfmpeg = async () => {
    setDownloadingFfmpeg(true);
    showToast('info', 'Downloading FFmpeg... this may take a minute.');
    try {
      const res = await invoke<{ ffmpeg: string | null; ffprobe: string | null }>(
        'download_ffmpeg'
      );
      const ready = Boolean(res.ffmpeg && res.ffprobe);
      setFfmpegReady(ready);
      if (ready) {
        showToast('success', 'FFmpeg installed and ready!');
      } else {
        showToast('error', 'Download finished, but binaries were not found.');
      }
    } catch (err) {
      showToast('error', `Could not download FFmpeg: ${String(err)}`);
    } finally {
      setDownloadingFfmpeg(false);
    }
  };

  const trimStartError =
    trimStart.trim() && !TIMESTAMP_REGEX.test(trimStart.trim())
      ? 'Use HH:MM:SS or MM:SS'
      : '';
  const trimEndError =
    trimEnd.trim() && !TIMESTAMP_REGEX.test(trimEnd.trim())
      ? 'Use HH:MM:SS or MM:SS'
      : '';

  let trimRangeError = '';
  if (!trimStartError && !trimEndError && trimStart.trim() && trimEnd.trim()) {
    const startSec = parseTimestampToSeconds(trimStart);
    const endSec = parseTimestampToSeconds(trimEnd);
    if (startSec !== null && endSec !== null && endSec <= startSec) {
      trimRangeError = 'Trim End must be after Trim Start';
    }
  }

  const widthError =
    imgWidth.trim() && (!/^\d+$/.test(imgWidth.trim()) || Number(imgWidth) <= 0)
      ? 'Enter a positive number'
      : '';
  const qualityError =
    imgQuality.trim() &&
    (!/^\d+$/.test(imgQuality.trim()) || Number(imgQuality) < 1 || Number(imgQuality) > 100)
      ? 'Must be 1 to 100'
      : '';

  const effectiveExt =
    preset === 'smart-tv' ? 'mkv' : preset !== 'none' ? 'mp4' : targetFormat;

  const compatibilityIssue = queue
    .filter((q) => q.status !== 'done')
    .map((q) => validateCompatibility(q.category, effectiveExt, preset, remuxOnly))
    .find((msg) => msg !== null) ?? null;

  const hasValidationError = Boolean(
    trimStartError || trimEndError || trimRangeError || widthError || qualityError
  );

  const handlePickFiles = async () => {
    try {
      const selected = await open({
        multiple: true,
        title: 'Select Media, Image, or Subtitle Files',
      });
      if (!selected) return;
      const paths = Array.isArray(selected) ? selected : [selected];
      await addFilesByPaths(paths);
    } catch (err) {
      showToast('error', `Could not open files: ${String(err)}`);
    }
  };

  const handlePickAttach = async (kind: 'audio' | 'subtitle') => {
    try {
      const file = await open({
        multiple: false,
        title: kind === 'audio' ? 'Pick Audio File to Attach' : 'Pick Subtitle File to Attach',
      });
      if (typeof file === 'string') {
        if (kind === 'audio') setAttachAudioPath(file);
        else setAttachSubtitlePath(file);
      }
    } catch (err) {
      showToast('error', `Could not pick file: ${String(err)}`);
    }
  };

  const handleOpenFolder = async (path: string) => {
    try {
      await invoke('open_in_folder', { path });
    } catch (err) {
      showToast('error', String(err));
    }
  };

  const handleRunQueue = async () => {
    if (hasValidationError || compatibilityIssue || queue.length === 0) return;
    setIsRunning(true);

    let overwriteNotified = false;

    for (const item of queue) {
      if (item.status === 'done') continue;

      try {
        const sourceExists = await invoke<boolean>('check_file_exists', {
          path: item.inputPath,
        });
        if (!sourceExists) {
          setQueue((prev) =>
            prev.map((q) =>
              q.id === item.id
                ? { ...q, status: 'error', error: 'Source file was moved or deleted.' }
                : q
            )
          );
          continue;
        }
      } catch {
        // Proceed if check unavailable
      }

      const startSec = parseTimestampToSeconds(trimStart);
      if (
        startSec !== null &&
        item.info?.duration_secs &&
        startSec >= item.info.duration_secs
      ) {
        setQueue((prev) =>
          prev.map((q) =>
            q.id === item.id
              ? { ...q, status: 'error', error: 'Trim Start is longer than the file length.' }
              : q
          )
        );
        continue;
      }

      const outPath = buildOutputPath(item.inputPath, effectiveExt, outputDir);

      try {
        const outExists = await invoke<boolean>('check_file_exists', { path: outPath });
        if (outExists && !overwriteNotified) {
          overwriteNotified = true;
          showToast('info', 'Existing _morphix file(s) will be updated.');
        }
      } catch {
        // Ignore
      }

      setQueue((prev) =>
        prev.map((q) =>
          q.id === item.id
            ? { ...q, status: 'running', outputPath: outPath, progress: 0, error: undefined }
            : q
        )
      );

      try {
        const args = buildFfmpegArgs({
          inputPath: item.inputPath,
          outputPath: outPath,
          targetFormat: effectiveExt,
          preset,
          remuxOnly,
          trimStart,
          trimEnd,
          width: imgWidth ? Number(imgWidth) : undefined,
          quality: imgQuality ? Number(imgQuality) : undefined,
          attachAudioPath: attachAudioPath || undefined,
          attachSubtitlePath: attachSubtitlePath || undefined,
        });

        await invoke('run_ffmpeg', {
          jobId: item.id,
          args,
          durationSecs: item.info?.duration_secs ?? 0,
        });

        setQueue((prev) =>
          prev.map((q) => (q.id === item.id ? { ...q, status: 'done', progress: 100 } : q))
        );
      } catch (err) {
        setQueue((prev) =>
          prev.map((q) =>
            q.id === item.id ? { ...q, status: 'error', error: String(err) } : q
          )
        );
      }
    }

    setIsRunning(false);
    showToast('success', 'Conversion queue finished.');
  };

  const handleCancelJob = async (jobId: string) => {
    try {
      await invoke('cancel_ffmpeg', { jobId });
      setQueue((prev) =>
        prev.map((q) => (q.id === jobId ? { ...q, status: 'cancelled' } : q))
      );
    } catch {
      // Ignore if already finished
    }
  };

  const handleRemoveItem = (id: string) => {
    setQueue((prev) => prev.filter((q) => q.id !== id));
  };

  const tourSteps: TourStep[] = [
    {
      target: 'titlebar-engine',
      title: 'Converter Engine Status',
      description:
        'Shows if FFmpeg is ready on your PC. Green means you can start converting files right away.',
    },
    {
      target: 'left-rail',
      title: 'File Filter & Summary',
      description:
        'Filter your list by Video, Audio, Images, or Subtitles. You can also see the total file count and size here.',
    },
    {
      target: 'drop-stage',
      title: 'Add Your Files',
      description:
        'Click here or drop files from Windows Explorer. Morphix reads the file details like size, length, and quality automatically.',
    },
    {
      target: 'queue-area',
      title: 'File List & Progress',
      description:
        'See all added files here. While converting, you can watch the progress bar, cancel a job, or open the finished folder.',
    },
    {
      target: 'dock-presets-grid',
      title: 'Quick Device Presets',
      description:
        'Pick a device like Smart TV, Phone, or WhatsApp. Morphix will choose the best settings so the file plays smoothly.',
      onEnter: () => setDockTab('presets'),
    },
    {
      target: 'format-select',
      title: 'Target Format',
      description:
        'Pick any Video, Audio, Image, or Subtitle format you want to convert your files into.',
      onEnter: () => setDockTab('format'),
    },
    {
      target: 'format-remux',
      title: 'Fast Remux (Copy Streams)',
      description:
        'Turn this on to change the file type (like WEBM to MKV) in seconds without losing any quality.',
      onEnter: () => setDockTab('format'),
    },
    {
      target: 'edit-trim',
      title: 'Trim Start & End',
      description:
        'Enter a start and end time (HH:MM:SS) to cut out only the part of the video or audio you want.',
      onEnter: () => setDockTab('edit'),
    },
    {
      target: 'edit-image',
      title: 'Image Width & Quality',
      description:
        'Set a custom width in pixels and adjust image quality (1–100) to shrink photo sizes.',
      onEnter: () => setDockTab('edit'),
    },
    {
      target: 'edit-audio',
      title: 'Attach Extra Audio',
      description:
        'Pick an audio file here to add or merge it into your video during conversion.',
      onEnter: () => setDockTab('edit'),
    },
    {
      target: 'edit-subtitle',
      title: 'Attach Subtitle File',
      description:
        'Pick a .vtt, .srt, or .ass subtitle file to embed directly into your output video.',
      onEnter: () => setDockTab('edit'),
    },
    {
      target: 'dock-start',
      title: 'Start Converting',
      description:
        'Click Start Conversion to convert all files in your list. Morphix checks for incompatible formats before running.',
      onEnter: () => setDockTab('presets'),
    },
    {
      target: 'replay-tour',
      title: 'Watch This Guide Again',
      description:
        'Click ? Tour at the top anytime if you want to see this guide again.',
    },
    {
      target: 'about-btn',
      title: 'About & Supported Formats',
      description:
        'Click About to see all supported formats, features, and developer info.',
    },
    {
      target: 'settings-btn',
      title: 'Settings & App Updates',
      description:
        'Click Settings to open app settings. Let us look inside.',
      onEnter: () => setSettingsOpen(false),
    },
    {
      target: 'settings-output',
      title: 'Default Output Folder',
      description:
        'Choose one folder where all converted files will be saved automatically.',
      onEnter: () => setSettingsOpen(true),
    },
    {
      target: 'settings-updates',
      title: 'Software Updates',
      description:
        'Check for new versions of Morphix and install updates right inside the app.',
      onEnter: () => setSettingsOpen(true),
    },
  ];

  const filteredQueue =
    filterTab === 'all' ? queue : queue.filter((q) => q.category === filterTab);

  const totalMB = queue.reduce((acc, q) => acc + (q.info?.size_bytes ?? 0) / (1024 * 1024), 0);

  const allFormats = [
    ...VIDEO_FORMATS.map((f) => ({ value: f, label: `.${f.toUpperCase()}`, description: 'Video Container' })),
    ...AUDIO_FORMATS.map((f) => ({ value: f, label: `.${f.toUpperCase()}`, description: 'Audio Format' })),
    ...IMAGE_FORMATS.map((f) => ({ value: f, label: `.${f.toUpperCase()}`, description: 'Image Format' })),
    ...SUBTITLE_FORMATS.map((f) => ({ value: f, label: `.${f.toUpperCase()}`, description: 'Subtitle Track' })),
  ];

  const categories: { id: FilterTab; label: string }[] = [
    { id: 'all', label: 'All Files' },
    { id: 'video', label: 'Video' },
    { id: 'audio', label: 'Audio' },
    { id: 'image', label: 'Images' },
    { id: 'subtitle', label: 'Subtitles' },
  ];

  return (
    <div className="studio-shell">
      <TitleBar
        ffmpegReady={ffmpegReady}
        downloadingFfmpeg={downloadingFfmpeg}
        onDownloadFfmpeg={handleDownloadFfmpeg}
        onStartTour={() => {
          setAboutOpen(false);
          setSettingsOpen(false);
          setTourOpen(true);
        }}
        onOpenAbout={() => {
          setSettingsOpen(false);
          setAboutOpen((prev) => !prev);
        }}
        onOpenSettings={() => {
          setAboutOpen(false);
          setSettingsOpen((prev) => !prev);
        }}
      />

      <div className="studio-body">
        <aside className="left-rail" data-tour="left-rail">
          <div>
            <div className="rail-section-label">Workspace</div>
            <nav className="rail-nav">
              {categories.map((cat) => {
                const count =
                  cat.id === 'all'
                    ? queue.length
                    : queue.filter((q) => q.category === cat.id).length;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    className={`rail-item ${filterTab === cat.id ? 'active' : ''}`}
                    onClick={() => setFilterTab(cat.id)}
                  >
                    <span>{cat.label}</span>
                    <span className="rail-count">{count}</span>
                  </button>
                );
              })}
            </nav>
          </div>

          <div className="rail-stats">
            <div className="rail-stats-row">
              <span>Queued</span>
              <strong>{queue.length}</strong>
            </div>
            <div className="rail-stats-row">
              <span>Total Size</span>
              <strong>{totalMB.toFixed(1)} MB</strong>
            </div>
          </div>
        </aside>

        <main className="center-stage">
          <div className="stage-header">
            <h2 className="stage-title">Conversion Queue</h2>
            <div className="stage-actions">
              <button
                type="button"
                className="btn btn-ghost"
                onClick={() => setQueue([])}
                disabled={isRunning || queue.length === 0}
              >
                Clear All
              </button>
            </div>
          </div>

          <div
            className={`drop-stage ${dragActive ? 'drag-active' : ''}`}
            data-tour="drop-stage"
            onClick={handlePickFiles}
          >
            <div className="drop-stage-text">
              <h3>Add Video, Audio, Images, or Subtitles</h3>
              <p>Drag & drop files here, or click to pick files from your PC</p>
            </div>
            <button type="button" className="btn btn-ghost">
              Pick Files
            </button>
          </div>

          {filteredQueue.length === 0 ? (
            <div className="empty-state" data-tour="queue-area">
              <span>No files added yet — drop files or click above to pick</span>
            </div>
          ) : (
            <div className="queue-scroll" data-tour="queue-area">
              {filteredQueue.map((item) => (
                <div key={item.id} className="media-card">
                  <div className="media-card-top">
                    <span className="media-name">{item.fileName}</span>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      {item.status === 'done' && (
                        <button
                          type="button"
                          className="btn btn-ghost"
                          onClick={() => handleOpenFolder(item.outputPath)}
                        >
                          Open Folder
                        </button>
                      )}
                      {item.status === 'running' ? (
                        <button
                          type="button"
                          className="btn btn-danger"
                          onClick={() => handleCancelJob(item.id)}
                        >
                          Cancel
                        </button>
                      ) : (
                        <>
                          <span className={`status-tag ${item.status}`}>{item.status}</span>
                          <button
                            type="button"
                            className="remove-btn"
                            onClick={() => handleRemoveItem(item.id)}
                            aria-label="Remove file"
                          >
                            ×
                          </button>
                        </>
                      )}
                    </div>
                  </div>

                  {item.info && (
                    <div className="stream-pills">
                      <span className="stream-pill">{item.category}</span>
                      {item.info.streams
                        .filter((s) => s.codec_type === 'video' || s.codec_type === 'audio')
                        .slice(0, 2)
                        .map((s) => (
                          <span key={s.index} className="stream-pill">
                            {s.codec_name}
                            {s.width && s.height ? ` ${s.width}x${s.height}` : ''}
                          </span>
                        ))}
                      {item.info.duration_secs > 0 && (
                        <span className="stream-pill">
                          {Math.round(item.info.duration_secs)}s
                        </span>
                      )}
                      {item.speed && <span className="stream-pill">{item.speed}</span>}
                    </div>
                  )}

                  <div className="progress-bar">
                    <div className="progress-fill" style={{ width: `${item.progress}%` }} />
                  </div>
                  {item.error && <span className="field-error">{item.error}</span>}
                </div>
              ))}
            </div>
          )}
        </main>

        <aside className="right-dock" data-tour="dock-panel">
          <div className="dock-tabs">
            <button
              type="button"
              className={`dock-tab ${dockTab === 'presets' ? 'active' : ''}`}
              onClick={() => setDockTab('presets')}
            >
              Presets
            </button>
            <button
              type="button"
              className={`dock-tab ${dockTab === 'format' ? 'active' : ''}`}
              onClick={() => setDockTab('format')}
            >
              Format
            </button>
            <button
              type="button"
              className={`dock-tab ${dockTab === 'edit' ? 'active' : ''}`}
              onClick={() => setDockTab('edit')}
            >
              Trim & Size
            </button>
          </div>

          <div className="dock-content">
            {dockTab === 'presets' && (
              <div className="preset-grid" data-tour="dock-presets-grid">
                {DEVICE_PRESETS.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    className={`preset-card ${preset === p.id ? 'active' : ''}`}
                    onClick={() => setPreset(p.id)}
                  >
                    <div className="preset-title">{p.label}</div>
                    <div className="preset-desc">{p.description}</div>
                  </button>
                ))}
              </div>
            )}

            {dockTab === 'format' && (
              <>
                <div data-tour="format-select">
                  <CustomSelect
                    label="Target Format"
                    value={targetFormat}
                    options={allFormats}
                    onChange={(val) => {
                      setTargetFormat(val);
                      setPreset('none');
                    }}
                  />
                </div>

                <div
                  className="switch-row"
                  data-tour="format-remux"
                  onClick={() => {
                    setRemuxOnly((prev) => !prev);
                    setPreset('none');
                  }}
                >
                  <span className="switch-label">Fast Remux (Copy Streams)</span>
                  <div className={`switch-track ${remuxOnly ? 'on' : ''}`}>
                    <div className="switch-thumb" />
                  </div>
                </div>
              </>
            )}

            {dockTab === 'edit' && (
              <>
                <div className="row-2" data-tour="edit-trim">
                  <div className="field-group">
                    <label className="field-label">Trim Start</label>
                    <input
                      className="text-input"
                      placeholder="00:00:10"
                      value={trimStart}
                      onChange={(e) => setTrimStart(e.target.value)}
                    />
                    {trimStartError && <span className="field-error">{trimStartError}</span>}
                  </div>
                  <div className="field-group">
                    <label className="field-label">Trim End</label>
                    <input
                      className="text-input"
                      placeholder="00:01:30"
                      value={trimEnd}
                      onChange={(e) => setTrimEnd(e.target.value)}
                    />
                    {trimEndError && <span className="field-error">{trimEndError}</span>}
                  </div>
                </div>
                {trimRangeError && <span className="field-error">{trimRangeError}</span>}

                <div className="row-2" data-tour="edit-image">
                  <div className="field-group">
                    <label className="field-label">Image Width (px)</label>
                    <input
                      className="text-input"
                      placeholder="Auto"
                      value={imgWidth}
                      onChange={(e) => setImgWidth(e.target.value)}
                    />
                    {widthError && <span className="field-error">{widthError}</span>}
                  </div>
                  <div className="field-group">
                    <label className="field-label">Image Quality</label>
                    <input
                      className="text-input"
                      value={imgQuality}
                      onChange={(e) => setImgQuality(e.target.value)}
                    />
                    {qualityError && <span className="field-error">{qualityError}</span>}
                  </div>
                </div>

                <div className="attach-box" data-tour="edit-audio">
                  <span className="field-label">Attach Extra Audio (optional)</span>
                  <div className="attach-row">
                    <span className="attach-name">
                      {attachAudioPath
                        ? attachAudioPath.split(/[\\/]/).pop()
                        : 'None selected'}
                    </span>
                    <div style={{ display: 'flex', gap: 6 }}>
                      {attachAudioPath && (
                        <button
                          type="button"
                          className="btn btn-ghost"
                          onClick={() => setAttachAudioPath('')}
                        >
                          Clear
                        </button>
                      )}
                      <button
                        type="button"
                        className="btn btn-ghost"
                        onClick={() => handlePickAttach('audio')}
                      >
                        Pick
                      </button>
                    </div>
                  </div>
                </div>

                <div className="attach-box" data-tour="edit-subtitle">
                  <span className="field-label">Attach Subtitle File (optional)</span>
                  <div className="attach-row">
                    <span className="attach-name">
                      {attachSubtitlePath
                        ? attachSubtitlePath.split(/[\\/]/).pop()
                        : 'None selected'}
                    </span>
                    <div style={{ display: 'flex', gap: 6 }}>
                      {attachSubtitlePath && (
                        <button
                          type="button"
                          className="btn btn-ghost"
                          onClick={() => setAttachSubtitlePath('')}
                        >
                          Clear
                        </button>
                      )}
                      <button
                        type="button"
                        className="btn btn-ghost"
                        onClick={() => handlePickAttach('subtitle')}
                      >
                        Pick
                      </button>
                    </div>
                  </div>
                </div>
              </>
            )}

            {compatibilityIssue && (
              <div className="warning-banner">{compatibilityIssue}</div>
            )}
          </div>

          <div className="dock-footer" data-tour="dock-start">
            <button
              type="button"
              className="btn btn-primary"
              disabled={
                isRunning ||
                queue.length === 0 ||
                hasValidationError ||
                Boolean(compatibilityIssue) ||
                !ffmpegReady
              }
              onClick={handleRunQueue}
            >
              {isRunning ? 'Converting...' : 'Start Conversion'}
            </button>
          </div>
        </aside>
      </div>

      <Toast toast={toast} onClose={() => setToast(null)} />
      <AboutModal open={aboutOpen} onClose={() => setAboutOpen(false)} />
      <WelcomeModal
        open={welcomeOpen}
        onStartTour={() => {
          setWelcomeOpen(false);
          setTourOpen(true);
        }}
        onSkip={closeOnboarding}
      />
      <SettingsModal
        open={settingsOpen}
        outputDir={outputDir}
        onChangeOutputDir={handleChangeOutputDir}
        onClose={() => setSettingsOpen(false)}
        onNotify={showToast}
      />
      <SpotlightTour steps={tourSteps} active={tourOpen} onClose={closeOnboarding} />
    </div>
  );
}

export default App;
