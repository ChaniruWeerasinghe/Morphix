import { getCurrentWindow } from '@tauri-apps/api/window';

interface TitleBarProps {
  ffmpegReady: boolean | null;
  downloadingFfmpeg: boolean;
  onDownloadFfmpeg: () => void;
  onStartTour: () => void;
  onOpenAbout: () => void;
  onOpenSettings: () => void;
}

export function TitleBar({
  ffmpegReady,
  downloadingFfmpeg,
  onDownloadFfmpeg,
  onStartTour,
  onOpenAbout,
  onOpenSettings,
}: TitleBarProps) {
  const handleMinimize = async () => {
    try {
      await getCurrentWindow().minimize();
    } catch {
      // Ignore window control error
    }
  };

  const handleToggleMaximize = async () => {
    try {
      await getCurrentWindow().toggleMaximize();
    } catch {
      // Ignore window control error
    }
  };

  const handleClose = async () => {
    try {
      await getCurrentWindow().close();
    } catch {
      // Ignore window control error
    }
  };

  return (
    <header className="titlebar" data-tauri-drag-region>
      <div className="titlebar-left" data-tauri-drag-region>
        <div className="brand-mark" aria-hidden="true">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
            <path d="M4 6L10 12L4 18V6Z" fill="currentColor" />
            <path d="M13 6H20V10H13V6Z" fill="#10b981" />
            <path d="M13 14H20V18H13V14Z" fill="currentColor" opacity="0.55" />
          </svg>
        </div>
        <span className="titlebar-name" data-tauri-drag-region>
          MORPHIX
        </span>
        <span className="titlebar-version">0.1.0</span>
      </div>

      <div className="titlebar-right">
        <button
          type="button"
          className="tour-trigger-btn"
          data-tour="replay-tour"
          onClick={onStartTour}
          title="Replay Screen Tour"
        >
          ? Tour
        </button>

        <button
          type="button"
          className="tour-trigger-btn"
          data-tour="about-btn"
          onClick={onOpenAbout}
          title="About Morphix & Features"
        >
          About
        </button>

        <button
          type="button"
          className="tour-trigger-btn"
          data-tour="settings-btn"
          onClick={onOpenSettings}
          title="Settings & Updates"
        >
          Settings
        </button>

        {ffmpegReady === false ? (
          <button
            type="button"
            className="engine-badge missing clickable"
            data-tour="titlebar-engine"
            onClick={onDownloadFfmpeg}
            disabled={downloadingFfmpeg}
            title="Click to download FFmpeg automatically"
          >
            <span className="engine-dot" />
            <span>{downloadingFfmpeg ? 'Downloading FFmpeg...' : 'Install FFmpeg'}</span>
          </button>
        ) : (
          <div
            className={`engine-badge ${ffmpegReady ? 'ready' : ''}`}
            data-tour="titlebar-engine"
          >
            <span className="engine-dot" />
            <span>{ffmpegReady === null ? 'Checking Engine' : 'FFmpeg Ready'}</span>
          </div>
        )}

        <div className="window-controls">
          <button
            type="button"
            className="win-btn"
            onClick={handleMinimize}
            aria-label="Minimize"
          >
            <svg width="11" height="11" viewBox="0 0 12 12">
              <rect x="1" y="5.5" width="10" height="1" fill="currentColor" />
            </svg>
          </button>
          <button
            type="button"
            className="win-btn"
            onClick={handleToggleMaximize}
            aria-label="Maximize"
          >
            <svg width="11" height="11" viewBox="0 0 12 12">
              <rect
                x="1.5"
                y="1.5"
                width="9"
                height="9"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.2"
              />
            </svg>
          </button>
          <button
            type="button"
            className="win-btn win-close"
            onClick={handleClose}
            aria-label="Close"
          >
            <svg width="11" height="11" viewBox="0 0 12 12">
              <path
                d="M2 2L10 10M10 2L2 10"
                stroke="currentColor"
                strokeWidth="1.3"
                strokeLinecap="round"
              />
            </svg>
          </button>
        </div>
      </div>
    </header>
  );
}
