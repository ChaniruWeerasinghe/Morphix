import { useState } from 'react';
import { open } from '@tauri-apps/plugin-shell';

interface AboutModalProps {
  open: boolean;
  onClose: () => void;
}

const SOCIAL_LINKS = [
  {
    name: 'LinkedIn',
    url: 'https://www.linkedin.com/in/chaniru-weerasinghe-36aa2a326/',
  },
  {
    name: 'Instagram',
    url: 'https://www.instagram.com/chaniruweerasinghe',
  },
  {
    name: 'Facebook',
    url: 'https://web.facebook.com/Chanii2003/',
  },
];

const FEATURES = [
  {
    tag: 'Feature 1 of 7',
    title: 'Video Conversion',
    summary: 'Convert between MP4, MKV, WEBM, MOV, AVI, and GIF.',
    detail:
      'Turn any video into a format that works on your TV, phone, or browser. You can also turn short video clips into animated GIFs.',
  },
  {
    tag: 'Feature 2 of 7',
    title: 'Audio & Sound Extraction',
    summary: 'Convert MP3, WAV, AAC, FLAC, M4A, and OGG.',
    detail:
      'Change audio file types easily, or drop in any video file and pull out only the audio track as an MP3 or AAC file.',
  },
  {
    tag: 'Feature 3 of 7',
    title: 'Image Conversion & Resize',
    summary: 'Convert PNG, JPG, WEBP, ICO, AVIF, and BMP.',
    detail:
      'Switch image formats, change the width in pixels, and adjust image quality (1–100) to make large photos smaller for sharing.',
  },
  {
    tag: 'Feature 4 of 7',
    title: 'Subtitles & Track Attaching',
    summary: 'Convert VTT, SRT, and ASS—or attach them to videos.',
    detail:
      'Convert subtitle files between formats, or attach an external audio or subtitle file directly into your video in one step.',
  },
  {
    tag: 'Feature 5 of 7',
    title: 'One-Click Device Presets',
    summary: 'Smart TV (LG/Samsung 4K), Phone, WhatsApp, and Web.',
    detail:
      'Not sure which codec to pick? Choose a device preset and Morphix picks the safest video and audio settings automatically.',
  },
  {
    tag: 'Feature 6 of 7',
    title: 'Fast Remux (Zero Quality Loss)',
    summary: 'Change the file wrapper in seconds without re-encoding.',
    detail:
      'When your video is already good (like 4K WEBM), Fast Remux copies the video stream directly into MKV or MP4 in seconds.',
  },
  {
    tag: 'Feature 7 of 7',
    title: 'Trim Clips & Safety Checks',
    summary: 'Cut by timestamp and prevent broken conversions.',
    detail:
      'Enter a start and end time (HH:MM:SS) to cut out a clip. Morphix also warns you before running any incompatible format.',
  },
];

export function AboutModal({ open: isOpen, onClose }: AboutModalProps) {
  const [featureIdx, setFeatureIdx] = useState(0);

  if (!isOpen) return null;

  const feature = FEATURES[featureIdx];

  const openUrl = async (url: string) => {
    try {
      await open(url);
    } catch {
      window.open(url, '_blank');
    }
  };

  return (
    <div className="fullscreen-page" role="dialog" aria-modal="true">
      <div className="fullscreen-header">
        <div>
          <span className="welcome-badge">About Morphix</span>
          <h2 className="fullscreen-title">Universal Media & Image Converter</h2>
        </div>
        <button
          type="button"
          className="fullscreen-close"
          onClick={onClose}
          aria-label="Close About"
        >
          ×
        </button>
      </div>

      <div className="fullscreen-body about-grid">
        <div className="about-col">
          <div className="about-section">
            <h3 className="about-heading">
              <span className="about-dot" />
              What Morphix Does
            </h3>
            <p className="about-text">
              Morphix is a lightweight, offline Windows tool powered by FFmpeg. It turns
              videos, audio, images, and subtitles into formats that play smoothly on your
              TV, phone, or PC—without uploading your files anywhere.
            </p>
          </div>

          <div className="about-section about-dev-section">
            <p className="about-credit-label">Engineered By</p>
            <p className="about-credit-name">Chaniru Weerasinghe</p>

            <div className="social-row">
              <div className="github-hover-wrap">
                <button type="button" className="social-pill">
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                    <path d="M12 0C5.37 0 0 5.37 0 12c0 5.3 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577v-2.234c-3.338.726-4.033-1.416-4.033-1.416-.546-1.387-1.333-1.756-1.333-1.756-1.089-.745.083-.729.083-.729 1.205.084 1.839 1.237 1.839 1.237 1.07 1.834 2.807 1.304 3.492.997.107-.775.418-1.305.762-1.604-2.665-.305-5.467-1.334-5.467-5.931 0-1.311.469-2.381 1.236-3.221-.124-.303-.535-1.524.117-3.176 0 0 1.008-.322 3.301 1.23A11.51 11.51 0 0 1 12 5.803c1.02.005 2.047.138 3.006.404 2.291-1.552 3.297-1.23 3.297-1.23.653 1.653.242 2.874.118 3.176.77.84 1.235 1.911 1.235 3.221 0 4.609-2.807 5.624-5.479 5.921.43.372.823 1.102.823 2.222v3.293c0 .319.192.694.801.576C20.566 21.797 24 17.3 24 12c0-6.63-5.37-12-12-12z" />
                  </svg>
                  <span>GitHub</span>
                </button>
                <div className="github-dropdown">
                  <button
                    type="button"
                    className="github-option"
                    onClick={() => openUrl('https://github.com/ChaniruWeerasinghe')}
                  >
                    <span className="github-opt-title">Latest Profile</span>
                    <span className="github-opt-sub">@ChaniruWeerasinghe</span>
                  </button>
                  <button
                    type="button"
                    className="github-option"
                    onClick={() => openUrl('https://github.com/Chanii2024')}
                  >
                    <span className="github-opt-title">Legacy Profile</span>
                    <span className="github-opt-sub">@Chanii2024</span>
                  </button>
                </div>
              </div>

              {SOCIAL_LINKS.map((s) => (
                <button
                  key={s.name}
                  type="button"
                  className="social-pill"
                  onClick={() => openUrl(s.url)}
                >
                  <span>{s.name}</span>
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="about-col">
          <div className="about-feature-stage">
            <div className="about-feature-top">
              <h3 className="about-heading">
                <span className="about-dot" />
                Features Guide
              </h3>
              <span className="about-feature-count">{feature.tag}</span>
            </div>

            <div className="about-feature-body">
              <h4 className="about-feature-title">{feature.title}</h4>
              <p className="about-feature-summary">{feature.summary}</p>
              <p className="about-text">{feature.detail}</p>
            </div>

            <div className="about-feature-footer">
              <div className="welcome-dots" aria-label="Feature progress">
                {FEATURES.map((_, idx) => (
                  <button
                    key={idx}
                    type="button"
                    className={`welcome-dot ${idx === featureIdx ? 'active' : ''}`}
                    onClick={() => setFeatureIdx(idx)}
                    aria-label={`Feature ${idx + 1}`}
                  />
                ))}
              </div>

              <div className="welcome-actions">
                <button
                  type="button"
                  className="btn btn-ghost"
                  disabled={featureIdx === 0}
                  onClick={() => setFeatureIdx((i) => Math.max(0, i - 1))}
                >
                  Back
                </button>
                <button
                  type="button"
                  className="btn btn-primary tour-next-btn"
                  onClick={() =>
                    setFeatureIdx((i) => (i === FEATURES.length - 1 ? 0 : i + 1))
                  }
                >
                  {featureIdx === FEATURES.length - 1 ? 'Start Over' : 'Next'}
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
