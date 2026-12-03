import { useState } from 'react';
import { check } from '@tauri-apps/plugin-updater';
import { open } from '@tauri-apps/plugin-dialog';
import { relaunch } from '@tauri-apps/plugin-process';

interface SettingsModalProps {
  open: boolean;
  outputDir: string;
  onChangeOutputDir: (dir: string) => void;
  onClose: () => void;
  onNotify: (type: 'info' | 'success' | 'error', text: string) => void;
}

export function SettingsModal({
  open: isOpen,
  outputDir,
  onChangeOutputDir,
  onClose,
  onNotify,
}: SettingsModalProps) {
  const [checkingUpdate, setCheckingUpdate] = useState(false);
  const [installingUpdate, setInstallingUpdate] = useState(false);
  const [updateStatus, setUpdateStatus] = useState<string>('Current version: v0.1.0');
  const [availableVersion, setAvailableVersion] = useState<string | null>(null);
  const [downloadPercent, setDownloadPercent] = useState<number>(0);
  const [downloadMeta, setDownloadMeta] = useState<string>('');

  if (!isOpen) return null;

  const handleChooseFolder = async () => {
    try {
      const dir = await open({
        directory: true,
        multiple: false,
        title: 'Choose Default Output Folder',
      });
      if (typeof dir === 'string') {
        onChangeOutputDir(dir);
      }
    } catch (err) {
      onNotify('error', `Could not pick folder: ${String(err)}`);
    }
  };

  const handleCheckUpdate = async () => {
    setCheckingUpdate(true);
    setUpdateStatus('Checking for updates...');
    try {
      const update = await check();
      if (update) {
        setAvailableVersion(update.version);
        setUpdateStatus(`New version v${update.version} is ready to download.`);
      } else {
        setAvailableVersion(null);
        setUpdateStatus('You are on the latest version (v0.1.0).');
      }
    } catch {
      setAvailableVersion(null);
      setUpdateStatus('Could not check updates (no release published yet or offline).');
    } finally {
      setCheckingUpdate(false);
    }
  };

  const handleInstallUpdate = async () => {
    setInstallingUpdate(true);
    setDownloadPercent(0);
    setDownloadMeta('');
    try {
      const update = await check();
      if (!update) {
        setUpdateStatus('You are already on the latest version.');
        return;
      }

      setUpdateStatus(`Downloading v${update.version}...`);
      let totalBytes = 0;
      let downloadedBytes = 0;
      const startTime = Date.now();

      await update.downloadAndInstall((event) => {
        if (event.event === 'Started') {
          totalBytes = event.data.contentLength ?? 0;
        } else if (event.event === 'Progress') {
          downloadedBytes += event.data.chunkLength;
          const elapsedSecs = Math.max(0.1, (Date.now() - startTime) / 1000);
          const mbDone = (downloadedBytes / (1024 * 1024)).toFixed(1);
          const mbTotal = totalBytes > 0 ? (totalBytes / (1024 * 1024)).toFixed(1) : '?';
          const speedMBs = (downloadedBytes / (1024 * 1024) / elapsedSecs).toFixed(1);
          const pct = totalBytes > 0 ? Math.min(100, (downloadedBytes / totalBytes) * 100) : 0;
          setDownloadPercent(pct);
          setDownloadMeta(`${mbDone} MB / ${mbTotal} MB • ${speedMBs} MB/s`);
        } else if (event.event === 'Finished') {
          setDownloadPercent(100);
          setUpdateStatus('Update installed! Restarting Morphix...');
        }
      });

      await relaunch();
    } catch (err) {
      setUpdateStatus(`Update failed: ${String(err)}`);
      onNotify('error', `Update failed: ${String(err)}`);
    } finally {
      setInstallingUpdate(false);
    }
  };

  return (
    <div className="fullscreen-page" role="dialog" aria-modal="true">
      <div className="fullscreen-header">
        <div>
          <span className="welcome-badge">Settings</span>
          <h2 className="fullscreen-title">App Settings & Updates</h2>
        </div>
        <button
          type="button"
          className="fullscreen-close"
          onClick={onClose}
          aria-label="Close Settings"
        >
          ×
        </button>
      </div>

      <div className="fullscreen-body settings-stack">
        <div className="attach-box" data-tour="settings-output">
          <span className="field-label">Default Output Folder</span>
          <div className="attach-row">
            <span className="attach-name">
              {outputDir ? outputDir : 'Same folder as original file'}
            </span>
            <div style={{ display: 'flex', gap: 6 }}>
              {outputDir && (
                <button
                  type="button"
                  className="btn btn-ghost"
                  onClick={() => onChangeOutputDir('')}
                >
                  Reset
                </button>
              )}
              <button type="button" className="btn btn-ghost" onClick={handleChooseFolder}>
                Choose
              </button>
            </div>
          </div>
        </div>

        <div className="attach-box" data-tour="settings-updates">
          <span className="field-label">Software Updates</span>
          <div className="attach-row">
            <span className="attach-name">{updateStatus}</span>
            <div style={{ display: 'flex', gap: 6 }}>
              {availableVersion && (
                <button
                  type="button"
                  className="btn btn-primary tour-next-btn"
                  disabled={installingUpdate}
                  onClick={handleInstallUpdate}
                >
                  {installingUpdate ? 'Updating...' : `Download & Install v${availableVersion}`}
                </button>
              )}
              <button
                type="button"
                className="btn btn-ghost"
                disabled={checkingUpdate || installingUpdate}
                onClick={handleCheckUpdate}
              >
                {checkingUpdate ? 'Checking...' : 'Check Updates'}
              </button>
            </div>
          </div>

          {installingUpdate && (
            <div style={{ marginTop: 8, display: 'flex', flexDirection: 'column', gap: 6 }}>
              <div className="progress-bar">
                <div className="progress-fill" style={{ width: `${downloadPercent}%` }} />
              </div>
              {downloadMeta && <span className="attach-name">{downloadMeta}</span>}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
