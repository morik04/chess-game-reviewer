export type ChessSoundType =
  | 'move'
  | 'capture'
  | 'castle'
  | 'check'
  | 'checkmate'
  | 'promote';

export interface MoveSoundFlags {
  isCheckmate?: boolean;
  isCheck?: boolean;
  promotion?: string | null;
  isCastle?: boolean;
  isCapture?: boolean;
}

let audioCtx: AudioContext | null = null;
let noiseBuffer: AudioBuffer | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;

  if (!audioCtx) {
    try {
      audioCtx = new Ctx();
    } catch {
      return null;
    }
  }

  if (audioCtx.state === 'suspended') {
    void audioCtx.resume().catch(() => {
      // Ignore autoplay blocks until user interacts
    });
  }

  return audioCtx;
}

function getNoiseBuffer(ctx: AudioContext): AudioBuffer {
  if (noiseBuffer && noiseBuffer.sampleRate === ctx.sampleRate) {
    return noiseBuffer;
  }
  const length = Math.floor(ctx.sampleRate * 0.16);
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) {
    // Exponentially tapered white noise for crisp wooden transient
    data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (ctx.sampleRate * 0.025));
  }
  noiseBuffer = buffer;
  return buffer;
}

function playWoodTap(
  ctx: AudioContext,
  startTime: number,
  opts: {
    volume: number;
    pitch: number;
    brightness: number;
    decay: number;
  }
): void {
  const { volume, pitch, brightness, decay } = opts;

  // 1. Woody impact transient (filtered noise burst)
  const noiseSrc = ctx.createBufferSource();
  noiseSrc.buffer = getNoiseBuffer(ctx);

  const bandpass = ctx.createBiquadFilter();
  bandpass.type = 'bandpass';
  bandpass.frequency.setValueAtTime(brightness, startTime);
  bandpass.Q.setValueAtTime(1.8, startTime);

  const noiseGain = ctx.createGain();
  noiseGain.gain.setValueAtTime(0.0001, startTime);
  noiseGain.gain.linearRampToValueAtTime(volume * 0.9, startTime + 0.003);
  noiseGain.gain.exponentialRampToValueAtTime(0.0001, startTime + decay * 0.7);

  noiseSrc.connect(bandpass);
  bandpass.connect(noiseGain);
  noiseGain.connect(ctx.destination);

  noiseSrc.start(startTime);
  noiseSrc.stop(startTime + decay + 0.04);

  // 2. Hollow wooden board resonance (pitched thud)
  const osc = ctx.createOscillator();
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(pitch * 1.4, startTime);
  osc.frequency.exponentialRampToValueAtTime(Math.max(40, pitch * 0.68), startTime + decay);

  const lowpass = ctx.createBiquadFilter();
  lowpass.type = 'lowpass';
  lowpass.frequency.setValueAtTime(pitch * 3.2, startTime);

  const oscGain = ctx.createGain();
  oscGain.gain.setValueAtTime(0.0001, startTime);
  oscGain.gain.linearRampToValueAtTime(volume * 0.72, startTime + 0.004);
  oscGain.gain.exponentialRampToValueAtTime(0.0001, startTime + decay);

  osc.connect(lowpass);
  lowpass.connect(oscGain);
  oscGain.connect(ctx.destination);

  osc.start(startTime);
  osc.stop(startTime + decay + 0.02);
}

function playTone(
  ctx: AudioContext,
  startTime: number,
  freq: number,
  duration: number,
  volume: number,
  type: OscillatorType = 'sine'
): void {
  const osc = ctx.createOscillator();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, startTime);

  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.0001, startTime);
  gain.gain.linearRampToValueAtTime(volume, startTime + 0.008);
  gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

  osc.connect(gain);
  gain.connect(ctx.destination);

  osc.start(startTime);
  osc.stop(startTime + duration + 0.02);
}

export function getMoveSoundType(flags?: MoveSoundFlags | null): ChessSoundType {
  if (!flags) return 'move';
  if (flags.isCheckmate) return 'checkmate';
  if (flags.isCheck) return 'check';
  if (flags.promotion) return 'promote';
  if (flags.isCastle) return 'castle';
  if (flags.isCapture) return 'capture';
  return 'move';
}

export function playChessSound(type: ChessSoundType): void {
  const ctx = getAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime + 0.005;

  switch (type) {
    case 'move':
      playWoodTap(ctx, now, {
        volume: 0.45,
        pitch: 185,
        brightness: 1150,
        decay: 0.065,
      });
      break;

    case 'capture':
      // Crisp piece knock followed immediately by firmer board impact
      playWoodTap(ctx, now, {
        volume: 0.36,
        pitch: 310,
        brightness: 2200,
        decay: 0.04,
      });
      playWoodTap(ctx, now + 0.018, {
        volume: 0.62,
        pitch: 148,
        brightness: 1550,
        decay: 0.085,
      });
      break;

    case 'castle':
      // Classic double wooden clack (King then Rook)
      playWoodTap(ctx, now, {
        volume: 0.44,
        pitch: 172,
        brightness: 1100,
        decay: 0.065,
      });
      playWoodTap(ctx, now + 0.105, {
        volume: 0.46,
        pitch: 215,
        brightness: 1320,
        decay: 0.065,
      });
      break;

    case 'promote':
      playWoodTap(ctx, now, {
        volume: 0.46,
        pitch: 200,
        brightness: 1400,
        decay: 0.065,
      });
      playTone(ctx, now + 0.03, 587.33, 0.14, 0.14, 'triangle');
      playTone(ctx, now + 0.1, 880, 0.22, 0.16, 'triangle');
      break;

    case 'check':
      playWoodTap(ctx, now, {
        volume: 0.52,
        pitch: 170,
        brightness: 1650,
        decay: 0.075,
      });
      // Distinct crisp alert overtone
      playTone(ctx, now + 0.015, 523.25, 0.15, 0.13, 'triangle');
      playTone(ctx, now + 0.015, 783.99, 0.18, 0.1, 'sine');
      break;

    case 'checkmate':
      playWoodTap(ctx, now, {
        volume: 0.64,
        pitch: 135,
        brightness: 1700,
        decay: 0.095,
      });
      // Dramatic resolving stinger
      playTone(ctx, now + 0.03, 392.0, 0.35, 0.15, 'triangle');
      playTone(ctx, now + 0.12, 523.25, 0.42, 0.17, 'triangle');
      playTone(ctx, now + 0.12, 261.63, 0.45, 0.14, 'sine');
      break;
  }
}
