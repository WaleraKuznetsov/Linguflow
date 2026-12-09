const MUTE_KEY = 'linguflow-sfx-muted';

let audioContext = null;
let muted = false;
let lastStepAt = 0;

try {
  muted = window.localStorage.getItem(MUTE_KEY) === '1';
} catch {
  muted = false;
}

export function isMuted() {
  return muted;
}

export function setMuted(value) {
  muted = Boolean(value);
  try {
    window.localStorage.setItem(MUTE_KEY, muted ? '1' : '0');
  } catch {
    /* ignore */
  }
}

export function toggleMuted() {
  setMuted(!muted);
  return muted;
}

function ensureContext() {
  if (typeof window === 'undefined') return null;
  if (!audioContext) {
    const AudioCtor = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtor) return null;
    try {
      audioContext = new AudioCtor();
    } catch {
      return null;
    }
  }
  if (audioContext.state === 'suspended') {
    audioContext.resume().catch(() => {});
  }
  return audioContext;
}

export function unlockSfx() {
  ensureContext();
}

function tone({ freq, to, type = 'sine', duration = 0.12, gain = 0.05, delay = 0 }) {
  const ctx = ensureContext();
  if (!ctx) return;
  const start = ctx.currentTime + delay;
  const oscillator = ctx.createOscillator();
  const volume = ctx.createGain();
  oscillator.type = type;
  oscillator.frequency.setValueAtTime(freq, start);
  if (to) oscillator.frequency.exponentialRampToValueAtTime(Math.max(1, to), start + duration);
  volume.gain.setValueAtTime(0.0001, start);
  volume.gain.exponentialRampToValueAtTime(gain, start + 0.012);
  volume.gain.exponentialRampToValueAtTime(0.0001, start + duration);
  oscillator.connect(volume).connect(ctx.destination);
  oscillator.start(start);
  oscillator.stop(start + duration + 0.02);
}

function noise({ duration = 0.2, gain = 0.05, filter = 1200, delay = 0 }) {
  const ctx = ensureContext();
  if (!ctx) return;
  const frames = Math.floor(ctx.sampleRate * duration);
  const buffer = ctx.createBuffer(1, frames, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < frames; i += 1) {
    data[i] = (Math.random() * 2 - 1) * (1 - i / frames);
  }
  const start = ctx.currentTime + delay;
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  const biquad = ctx.createBiquadFilter();
  biquad.type = 'lowpass';
  biquad.frequency.value = filter;
  const volume = ctx.createGain();
  volume.gain.setValueAtTime(gain, start);
  volume.gain.exponentialRampToValueAtTime(0.0001, start + duration);
  source.connect(biquad).connect(volume).connect(ctx.destination);
  source.start(start);
}

export function playSfx(name) {
  if (muted) return;
  const ctx = ensureContext();
  if (!ctx) return;

  switch (name) {
    case 'step': {
      const now = performance.now();
      if (now - lastStepAt < 130) return;
      lastStepAt = now;
      noise({ duration: 0.05, gain: 0.02, filter: 500 });
      break;
    }
    case 'jump':
      tone({ freq: 320, to: 640, type: 'sine', duration: 0.18, gain: 0.06 });
      break;
    case 'collect':
      tone({ freq: 660, type: 'triangle', duration: 0.1, gain: 0.05 });
      tone({ freq: 990, type: 'triangle', duration: 0.14, gain: 0.05, delay: 0.08 });
      break;
    case 'crash':
      noise({ duration: 0.22, gain: 0.08, filter: 900 });
      tone({ freq: 140, to: 60, type: 'sawtooth', duration: 0.22, gain: 0.06 });
      break;
    case 'miss':
      tone({ freq: 320, to: 180, type: 'square', duration: 0.2, gain: 0.045 });
      break;
    case 'laser':
      tone({ freq: 1100, to: 220, type: 'sawtooth', duration: 0.16, gain: 0.05 });
      break;
    case 'slice':
      noise({ duration: 0.07, gain: 0.028, filter: 2800 });
      tone({ freq: 1300, to: 320, type: 'sawtooth', duration: 0.09, gain: 0.03 });
      break;
    case 'explosion':
      noise({ duration: 0.4, gain: 0.09, filter: 700 });
      tone({ freq: 90, to: 40, type: 'sine', duration: 0.4, gain: 0.07 });
      break;
    case 'timeout':
      tone({ freq: 260, to: 150, type: 'triangle', duration: 0.28, gain: 0.05 });
      break;
    case 'shuffle':
      tone({ freq: 760, type: 'triangle', duration: 0.05, gain: 0.025 });
      break;
    case 'click':
      tone({ freq: 540, type: 'sine', duration: 0.05, gain: 0.035 });
      break;
    case 'win':
      [523, 659, 784, 1046].forEach((freq, index) => {
        tone({ freq, type: 'triangle', duration: 0.16, gain: 0.05, delay: index * 0.1 });
      });
      break;
    case 'lose':
      [392, 330, 262].forEach((freq, index) => {
        tone({ freq, type: 'triangle', duration: 0.2, gain: 0.045, delay: index * 0.12 });
      });
      break;
    default:
      break;
  }
}

if (typeof window !== 'undefined') {
  const unlock = () => {
    ensureContext();
    window.removeEventListener('pointerdown', unlock);
    window.removeEventListener('keydown', unlock);
  };
  window.addEventListener('pointerdown', unlock, { once: true });
  window.addEventListener('keydown', unlock, { once: true });
}
