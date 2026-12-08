import type { CSSProperties } from 'react';
import { playScoreTone, playTap } from '../utils/sound';

interface DeliciousnessLevel {
  score: number;
  emoji: string;
  label: string;
  color: string;
  bg: string;
}

const LEVELS: DeliciousnessLevel[] = [
  { score: 1, emoji: '😖', label: 'ไม่อร่อยเลย', color: '#dc2626', bg: 'rgba(220, 38, 38, 0.12)' },
  { score: 2, emoji: '😕', label: 'เฉยๆ ยังไม่โดน', color: '#ea580c', bg: 'rgba(234, 88, 12, 0.12)' },
  { score: 3, emoji: '🙂', label: 'พอใช้ได้', color: '#d97706', bg: 'rgba(217, 119, 6, 0.13)' },
  { score: 4, emoji: '😋', label: 'อร่อยเลย!', color: '#059669', bg: 'rgba(5, 150, 105, 0.14)' },
  { score: 5, emoji: '🤩', label: 'อร่อยมากกก!', color: '#16a34a', bg: 'rgba(22, 163, 74, 0.18)' },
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
  const activeLevel = LEVELS.find((l) => l.score === value) ?? null;
  const fillPct = value >= 1 ? ((value - 1) / 4) * 100 : 0;

  const handleSelect = (score: number) => {
    if (allowClear && value === score) {
      playTap();
      onChange(0);
      return;
    }
    playScoreTone(score);
    onChange(score);
  };

  return (
    <div
      className={`taste-slider-box ${size === 'large' ? 'large' : ''} ${
        activeLevel ? 'has-value' : ''
      }`}
      style={
        activeLevel
          ? ({
              '--slider-accent': activeLevel.color,
              '--slider-bg': activeLevel.bg,
              '--slider-pct': `${fillPct}%`,
            } as CSSProperties)
          : ({
              '--slider-accent': '#94a3b8',
              '--slider-bg': 'transparent',
              '--slider-pct': '0%',
            } as CSSProperties)
      }
    >
      <div className="taste-slider-head">
        <div className="taste-slider-mood">
          <span key={value} className="taste-slider-emoji">
            {activeLevel ? activeLevel.emoji : '🍽️'}
          </span>
          <div>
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

      <div className="taste-range-wrap">
        <input
          type="range"
          min={1}
          max={5}
          step={1}
          value={value || 3}
          onChange={(e) => {
            const next = Number(e.target.value);
            playScoreTone(next);
            onChange(next);
          }}
          className={`taste-range-input ${value === 0 ? 'idle' : ''}`}
          aria-label="ระดับความอร่อย 1 ถึง 5"
        />
      </div>

      <div className="taste-steps-row">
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
