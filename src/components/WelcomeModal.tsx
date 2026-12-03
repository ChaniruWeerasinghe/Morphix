import { useState } from 'react';

interface WelcomeModalProps {
  open: boolean;
  onStartTour: () => void;
  onSkip: () => void;
}

const SLIDES = [
  {
    badge: 'Welcome',
    title: 'Meet Morphix',
    description:
      'Morphix is your all-in-one media converter for Windows. It helps you turn videos, audio, images, and subtitles into formats that work smoothly on any screen.',
    points: [
      'Lightweight & fast — runs natively on Windows without slowing your PC',
      'Works offline using FFmpeg on your computer',
      'Built-in safety checks so you never pick a broken format',
    ],
  },
  {
    badge: 'All Formats',
    title: 'Convert Anything to Anything',
    description:
      'Whether you downloaded a video for your TV or need a smaller image for the web, Morphix handles all major file types in one place.',
    points: [
      'Video: MP4, MKV, WEBM, MOV, AVI, and GIF',
      'Audio: MP3, WAV, AAC, FLAC, M4A, and OGG (or pull audio from video)',
      'Images: PNG, JPG, WEBP, ICO, AVIF, and BMP',
      'Subtitles: VTT, SRT, and ASS',
    ],
  },
  {
    badge: 'Easy Presets',
    title: 'Made for Your Devices',
    description:
      'Not sure which format your TV or phone supports? Pick a device preset and Morphix will choose the safest settings for you automatically.',
    points: [
      'Smart TV (LG / Samsung 4K): Keeps 4K video and converts audio to AAC',
      'Phone (iPhone / Android): Universal MP4 that plays everywhere',
      'WhatsApp & Discord: Compresses large videos so they send fast',
    ],
  },
  {
    badge: 'Built-In Tools',
    title: 'Fast Copy, Trim & Resize',
    description:
      'Save time with simple tools built right into the converter—no extra software needed.',
    points: [
      'Fast Remux: Changes the file wrapper in seconds with zero quality loss',
      'Trim: Enter a start and end time to cut out the exact clip you want',
      'Image Resize & Quality: Shrink image dimensions and file size cleanly',
    ],
  },
  {
    badge: 'Get Started',
    title: 'Take a Quick Screen Tour?',
    description:
      'Before you begin, we can highlight each section of Morphix so you know where every button is. Or you can skip and start converting right away.',
    points: [
      'Takes under 1 minute — just 9 short steps',
      'Shows you where to drop files, pick presets, and edit',
      'You can replay this guide anytime from ? Tour at the top',
    ],
  },
];

export function WelcomeModal({ open, onStartTour, onSkip }: WelcomeModalProps) {
  const [slideIndex, setSlideIndex] = useState(0);

  if (!open) return null;

  const slide = SLIDES[slideIndex];
  const isLast = slideIndex === SLIDES.length - 1;

  return (
    <div className="welcome-backdrop" role="dialog" aria-modal="true">
      <div className="welcome-card">
        <div className="welcome-top">
          <span className="welcome-badge">{slide.badge}</span>
          <button type="button" className="tour-skip" onClick={onSkip}>
            Skip
          </button>
        </div>

        <h2 className="welcome-title">{slide.title}</h2>
        <p className="welcome-desc">{slide.description}</p>
        {slide.points.length > 0 && (
          <ul className="welcome-points">
            {slide.points.map((pt, i) => (
              <li key={i}>{pt}</li>
            ))}
          </ul>
        )}

        <div className="welcome-footer">
          <div className="welcome-dots" aria-label="Slide progress">
            {SLIDES.map((_, idx) => (
              <button
                key={idx}
                type="button"
                className={`welcome-dot ${idx === slideIndex ? 'active' : ''}`}
                onClick={() => setSlideIndex(idx)}
                aria-label={`Slide ${idx + 1}`}
              />
            ))}
          </div>

          <div className="welcome-actions">
            {slideIndex > 0 && (
              <button
                type="button"
                className="btn btn-ghost"
                onClick={() => setSlideIndex((i) => i - 1)}
              >
                Back
              </button>
            )}
            {!isLast ? (
              <button
                type="button"
                className="btn btn-primary tour-next-btn"
                onClick={() => setSlideIndex((i) => i + 1)}
              >
                Next
              </button>
            ) : (
              <button
                type="button"
                className="btn btn-primary tour-next-btn"
                onClick={() => {
                  setSlideIndex(0);
                  onStartTour();
                }}
              >
                Start Tour
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
