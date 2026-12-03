import { useEffect, useLayoutEffect, useState } from 'react';

export interface TourStep {
  target: string;
  title: string;
  description: string;
  onEnter?: () => void;
}

interface SpotlightTourProps {
  steps: TourStep[];
  active: boolean;
  onClose: () => void;
}

interface Rect {
  top: number;
  left: number;
  width: number;
  height: number;
}

export function SpotlightTour({ steps, active, onClose }: SpotlightTourProps) {
  const [stepIndex, setStepIndex] = useState(0);
  const [rect, setRect] = useState<Rect | null>(null);

  const currentStep = steps[stepIndex];

  useEffect(() => {
    if (!active) {
      setStepIndex(0);
      return;
    }
    currentStep?.onEnter?.();
  }, [active, stepIndex]);

  useLayoutEffect(() => {
    if (!active || !currentStep) return;

    const measure = () => {
      const el = document.querySelector(`[data-tour="${currentStep.target}"]`);
      if (el) {
        const r = el.getBoundingClientRect();
        setRect({
          top: r.top - 4,
          left: r.left - 4,
          width: r.width + 8,
          height: r.height + 8,
        });
      }
    };

    measure();
    window.addEventListener('resize', measure);
    return () => {
      window.removeEventListener('resize', measure);
    };
  }, [active, stepIndex, currentStep]);

  if (!active || !currentStep || !rect) return null;

  const isLast = stepIndex === steps.length - 1;
  const cardWidth = 300;
  const spaceBelow = window.innerHeight - (rect.top + rect.height);
  const spaceRight = window.innerWidth - (rect.left + rect.width);
  const spaceLeft = rect.left;

  let cardTop: number;
  let cardLeft: number;

  if (spaceBelow > 190) {
    cardTop = rect.top + rect.height + 12;
    cardLeft = Math.min(Math.max(16, rect.left), window.innerWidth - cardWidth - 16);
  } else if (rect.top > 195) {
    cardTop = rect.top - 180;
    cardLeft = Math.min(Math.max(16, rect.left), window.innerWidth - cardWidth - 16);
  } else if (spaceRight > cardWidth + 24) {
    cardTop = Math.max(54, rect.top + 12);
    cardLeft = rect.left + rect.width + 14;
  } else if (spaceLeft > cardWidth + 24) {
    cardTop = Math.max(54, rect.top + 12);
    cardLeft = rect.left - cardWidth - 14;
  } else {
    cardTop = 58;
    cardLeft = Math.min(Math.max(16, rect.left), window.innerWidth - cardWidth - 16);
  }

  return (
    <div className="tour-layer" role="dialog" aria-modal="true">
      <div
        className="tour-spotlight"
        style={{
          top: rect.top,
          left: rect.left,
          width: rect.width,
          height: rect.height,
        }}
      />

      <div
        className="tour-card"
        style={{
          top: cardTop,
          left: cardLeft,
          width: cardWidth,
        }}
      >
        <div className="tour-card-header">
          <span className="tour-step-count">
            Step {stepIndex + 1} of {steps.length}
          </span>
          <button type="button" className="tour-skip" onClick={onClose}>
            Skip
          </button>
        </div>
        <h3 className="tour-title">{currentStep.title}</h3>
        <p className="tour-desc">{currentStep.description}</p>
        <div className="tour-actions">
          <button
            type="button"
            className="btn btn-ghost"
            disabled={stepIndex === 0}
            onClick={() => setStepIndex((i) => Math.max(0, i - 1))}
          >
            Back
          </button>
          <button
            type="button"
            className="btn btn-primary tour-next-btn"
            onClick={() => {
              if (isLast) onClose();
              else setStepIndex((i) => i + 1);
            }}
          >
            {isLast ? 'Finish' : 'Next'}
          </button>
        </div>
      </div>
    </div>
  );
}
