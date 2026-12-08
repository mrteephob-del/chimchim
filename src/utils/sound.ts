const LS_SOUND_KEY = 'chimchim_sound_v1';

let audioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;
  if (!audioCtx) {
    audioCtx = new Ctx();
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

export function loadSoundEnabled(): boolean {
  try {
    if (typeof localStorage === 'undefined') return true;
    const raw = localStorage.getItem(LS_SOUND_KEY);
    return raw === null ? true : raw === '1';
  } catch {
    return true;
  }
}

export function saveSoundEnabled(enabled: boolean): void {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(LS_SOUND_KEY, enabled ? '1' : '0');
    }
  } catch {
    // Ignore storage errors
  }
}

let soundEnabled = loadSoundEnabled();

export function setSoundEnabled(enabled: boolean): void {
  soundEnabled = enabled;
  saveSoundEnabled(enabled);
}

export function isSoundEnabled(): boolean {
  return soundEnabled;
}

function playTone(
  freqStart: number,
  freqEnd: number,
  durationSec: number,
  volume = 0.08,
  type: OscillatorType = 'sine',
  delaySec = 0
): void {
  if (!soundEnabled) return;
  try {
    const ctx = getAudioContext();
    if (!ctx) return;

    const now = ctx.currentTime + delaySec;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, now);
    if (freqEnd !== freqStart) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), now + durationSec);
    }

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(volume, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    osc.stop(now + durationSec + 0.02);
  } catch {
    // Ignore audio errors on restricted devices
  }
}

export function playTap(): void {
  playTone(540, 680, 0.045, 0.055, 'sine');
}

export function playBuy(): void {
  playTone(784, 784, 0.09, 0.08, 'triangle', 0);
  playTone(1046.5, 1174.6, 0.14, 0.085, 'sine', 0.065);
}

export function playNoBuy(): void {
  playTone(300, 210, 0.11, 0.065, 'triangle', 0);
}

export function playSave(): void {
  playTone(587.3, 587.3, 0.08, 0.075, 'sine', 0);
  playTone(880, 987.7, 0.15, 0.09, 'triangle', 0.065);
}

export function playFanfare(): void {
  const notes = [523.25, 659.25, 783.99, 1046.5];
  notes.forEach((n, idx) => {
    playTone(n, n, idx === notes.length - 1 ? 0.28 : 0.11, 0.085, 'triangle', idx * 0.075);
  });
}

export function playDelete(): void {
  playTone(420, 240, 0.09, 0.055, 'sine', 0);
}

export function playScoreTone(score: number): void {
  // Ascending pentatonic scale from 1 to 5
  const freqs: Record<number, number> = {
    1: 329.63, // E4
    2: 392.0,  // G4
    3: 493.88, // B4
    4: 587.33, // D5
    5: 783.99, // G5
  };
  const freq = freqs[score] ?? 523.25;
  playTone(freq, freq * 1.04, 0.09, 0.075, 'triangle', 0);
}

export function playCardFlip(): void {
  playTone(480, 760, 0.12, 0.075, 'sine', 0);
}
