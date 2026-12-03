import { useState } from 'react';
import { check } from '@tauri-apps/plugin-updater';
import { open } from '@tauri-apps/plugin-dialog';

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
        setUpdateStatus(`New version available: v${update.version}`);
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
    try {
      const update = await check();
      if (!update) {
        setUpdateStatus('You are already on the latest version.');
        return;
      }
      setUpdateStatus(`Downloading v${update.version}...`);
      await update.downloadAndInstall();
      setUpdateStatus('Update installed! Please restart Morphix.');
      onNotify('success', 'Update installed! Restart Morphix to apply.');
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
                  {installingUpdate ? 'Installing...' : `Install v${availableVersion}`}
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
        </div>
      </div>
    </div>
  );
}
