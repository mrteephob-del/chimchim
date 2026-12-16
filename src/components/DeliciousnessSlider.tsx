import { useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from 'react';
import { playScoreTone, playTap } from '../utils/sound';

interface DeliciousnessLevel {
  score: number;
  emoji: string;
  label: string;
  color: string;
  glow: string;
  bg: string;
}

const LEVELS: DeliciousnessLevel[] = [
  {
    score: 1,
    emoji: '😖',
    label: 'ไม่อร่อยเลย',
    color: '#e11d48',
    glow: 'rgba(225, 29, 72, 0.28)',
    bg: 'rgba(244, 63, 94, 0.1)',
  },
  {
    score: 2,
    emoji: '😕',
    label: 'เฉยๆ ยังไม่โดน',
    color: '#ea580c',
    glow: 'rgba(234, 88, 12, 0.26)',
    bg: 'rgba(249, 115, 22, 0.11)',
  },
  {
    score: 3,
    emoji: '🙂',
    label: 'พอใช้ได้',
    color: '#d97706',
    glow: 'rgba(217, 119, 6, 0.26)',
    bg: 'rgba(245, 158, 11, 0.12)',
  },
  {
    score: 4,
    emoji: '😋',
    label: 'อร่อยเลย!',
    color: '#059669',
    glow: 'rgba(5, 150, 105, 0.28)',
    bg: 'rgba(16, 185, 129, 0.13)',
  },
  {
    score: 5,
    emoji: '🤩',
    label: 'อร่อยมากกก!',
    color: '#10b981',
    glow: 'rgba(16, 185, 129, 0.34)',
    bg: 'rgba(16, 185, 129, 0.18)',
  },
];

interface DeliciousnessSliderProps {
  value: number; // 0 = unset, 1..5
  onChange: (score: number) => void;
  size?: 'compact' | 'large';
  allowClear?: boolean;
}

export function DeliciousnessSlider({
  value,
  onChange,
  size = 'compact',
  allowClear = true,
}: DeliciousnessSliderProps) {
  const railRef = useRef<HTMLDivElement>(null);
  const lastSpokenScoreRef = useRef<number>(value);
  const [dragPct, setDragPct] = useState<number | null>(null);
  const isDragging = dragPct !== null;

  const activeLevel = LEVELS.find((l) => l.score === value) ?? null;
  const snappedPct = value >= 1 ? ((value - 1) / 4) * 100 : 0;
  const thumbPct = dragPct !== null ? dragPct : value >= 1 ? snappedPct : 50;
  const fillPct = dragPct !== null ? dragPct : snappedPct;

  const handleSelect = (score: number) => {
    if (allowClear && value === score) {
      playTap();
      onChange(0);
      return;
    }
    playScoreTone(score);
    onChange(score);
  };

  const updateFromClientX = (clientX: number) => {
    const rail = railRef.current;
    if (!rail) return;
    const rect = rail.getBoundingClientRect();
    if (rect.width <= 0) return;
    const rawPct = ((clientX - rect.left) / rect.width) * 100;
    const clampedPct = Math.max(0, Math.min(100, rawPct));
    setDragPct(clampedPct);

    const nearestScore = Math.max(1, Math.min(5, Math.round((clampedPct / 100) * 4) + 1));
    if (nearestScore !== lastSpokenScoreRef.current) {
      lastSpokenScoreRef.current = nearestScore;
      playScoreTone(nearestScore);
      onChange(nearestScore);
    }
  };

  const handlePointerDown = (e: PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    lastSpokenScoreRef.current = value;
    updateFromClientX(e.clientX);
  };

  const handlePointerMove = (e: PointerEvent<HTMLDivElement>) => {
    if (!isDragging) return;
    updateFromClientX(e.clientX);
  };

  const handlePointerEnd = (e: PointerEvent<HTMLDivElement>) => {
    if (!isDragging) return;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    setDragPct(null);
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'ArrowRight' || e.key === 'ArrowUp') {
      e.preventDefault();
      const next = Math.min(5, (value || 0) + 1);
      playScoreTone(next);
      onChange(next);
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') {
      e.preventDefault();
      const next = Math.max(1, (value || 2) - 1);
      playScoreTone(next);
      onChange(next);
    }
  };

  return (
    <div
      className={`taste-slider-box ${size === 'large' ? 'large' : ''} ${
        activeLevel ? 'has-value' : ''
      } ${isDragging ? 'dragging' : ''}`}
      style={
        activeLevel
          ? ({
              '--slider-accent': activeLevel.color,
              '--slider-glow': activeLevel.glow,
              '--slider-bg': activeLevel.bg,
            } as CSSProperties)
          : ({
              '--slider-accent': '#f472b6',
              '--slider-glow': 'rgba(244, 114, 182, 0.24)',
              '--slider-bg': 'transparent',
            } as CSSProperties)
      }
    >
      <div className="taste-slider-head">
        <div className="taste-slider-mood">
          <span key={value} className="taste-slider-emoji">
            {activeLevel ? activeLevel.emoji : '🍽️'}
          </span>
          <div key={`lbl-${value}`} className="taste-slider-text">
            <div className="taste-slider-title">
              {activeLevel ? activeLevel.label : 'ระดับความอร่อย (1–5)'}
            </div>
            <div className="taste-slider-sub">
              {activeLevel ? `คะแนนความอร่อย ${value} / 5` : 'เลื่อนหรือแตะอีโมจิเพื่อให้คะแนน'}
            </div>
          </div>
        </div>
        {allowClear && value > 0 && (
          <button
            type="button"
            className="toggle-small-btn"
            onClick={() => {
              playTap();
              onChange(0);
            }}
          >
            ล้าง
          </button>
        )}
      </div>

      <div
        className="taste-track-hit"
        role="slider"
        tabIndex={0}
        aria-label="ระดับความอร่อย 1 ถึง 5"
        aria-valuemin={1}
        aria-valuemax={5}
        aria-valuenow={value || undefined}
        aria-valuetext={activeLevel ? `${value} คะแนน: ${activeLevel.label}` : 'ยังไม่ได้ให้คะแนน'}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerEnd}
        onPointerCancel={handlePointerEnd}
        onKeyDown={handleKeyDown}
      >
        <div ref={railRef} className="taste-track-rail">
          <div
            className={`taste-track-fill ${value === 0 && !isDragging ? 'idle' : ''}`}
            style={{ width: `${fillPct}%` }}
          />
          {LEVELS.map((lvl, idx) => {
            const dotPct = (idx / 4) * 100;
            const passed = fillPct >= dotPct - 1 && (value > 0 || isDragging);
            return (
              <span
                key={lvl.score}
                className={`taste-track-dot ${passed ? 'passed' : ''}`}
                style={{ left: `${dotPct}%` }}
                aria-hidden="true"
              />
            );
          })}
          <div
            className={`taste-track-thumb ${value === 0 && !isDragging ? 'idle' : ''}`}
            style={{ left: `${thumbPct}%` }}
            aria-hidden="true"
          />
        </div>
      </div>

      <div className="taste-steps-row">
        <div
          className={`taste-step-glider ${activeLevel ? 'visible' : ''}`}
          style={{
            transform: `translate3d(calc(${Math.max(0, value - 1)} * (100% + 6px)), 0, 0)`,
          }}
          aria-hidden="true"
        />
        {LEVELS.map((lvl) => {
          const isCurrent = value === lvl.score;
          return (
            <button
              key={lvl.score}
              type="button"
              className={`taste-step-pill ${isCurrent ? 'active' : ''}`}
              onClick={() => handleSelect(lvl.score)}
              aria-label={`${lvl.score} คะแนน: ${lvl.label}`}
            >
              <span className="taste-step-emoji">{lvl.emoji}</span>
              <span className="taste-step-num">{lvl.score}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
