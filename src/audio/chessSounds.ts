export type ChessSoundType =
  | 'move'
  | 'move-opponent'
  | 'capture'
  | 'castle'
  | 'check'
  | 'checkmate'
  | 'promote'
  | 'illegal';

export interface MoveSoundFlags {
  isCheckmate?: boolean;
  isCheck?: boolean;
  promotion?: string | null;
  isCastle?: boolean;
  isCapture?: boolean;
  isOpponent?: boolean;
}

type SoundFileKey =
  | 'move'
  | 'move-opponent'
  | 'capture'
  | 'castle'
  | 'check'
  | 'promote'
  | 'game-end'
  | 'illegal';

const SOUND_FILES: Record<SoundFileKey, string> = {
  move: 'sounds/move-self.mp3',
  'move-opponent': 'sounds/move-opponent.mp3',
  capture: 'sounds/capture.mp3',
  castle: 'sounds/castle.mp3',
  check: 'sounds/move-check.mp3',
  promote: 'sounds/promote.mp3',
  'game-end': 'sounds/game-end.mp3',
  illegal: 'sounds/illegal.mp3',
};

let audioCtx: AudioContext | null = null;
let noiseBuffer: AudioBuffer | null = null;
const decodedBuffers = new Map<SoundFileKey, AudioBuffer>();
const pendingLoads = new Map<SoundFileKey, Promise<AudioBuffer | null>>();

function getSoundUrl(key: SoundFileKey): string {
  const base = (typeof import.meta !== 'undefined' && import.meta.env?.BASE_URL) || '/';
  const normalizedBase = base.endsWith('/') ? base : `${base}/`;
  return `${normalizedBase}${SOUND_FILES[key]}`;
}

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

async function loadSoundBuffer(key: SoundFileKey, ctx: AudioContext): Promise<AudioBuffer | null> {
  const cached = decodedBuffers.get(key);
  if (cached) return cached;

  const inflight = pendingLoads.get(key);
  if (inflight) return inflight;

  if (typeof fetch !== 'function') return null;

  const promise = (async () => {
    try {
      const response = await fetch(getSoundUrl(key));
      if (!response.ok) return null;
      const arrayBuffer = await response.arrayBuffer();
      const decoded = await ctx.decodeAudioData(arrayBuffer);
      decodedBuffers.set(key, decoded);
      return decoded;
    } catch {
      return null;
    } finally {
      pendingLoads.delete(key);
    }
  })();

  pendingLoads.set(key, promise);
  return promise;
}

/**
 * Warms the decoded Web Audio buffer cache for zero-latency Chess.com sound playback.
 */
export function preloadChessSounds(): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  (Object.keys(SOUND_FILES) as SoundFileKey[]).forEach((key) => {
    void loadSoundBuffer(key, ctx);
  });
}

function playDecodedBuffer(
  ctx: AudioContext,
  buffer: AudioBuffer,
  delaySeconds = 0,
  volume = 0.85
): void {
  const source = ctx.createBufferSource();
  source.buffer = buffer;

  const gain = ctx.createGain();
  gain.gain.setValueAtTime(volume, ctx.currentTime + delaySeconds);

  source.connect(gain);
  gain.connect(ctx.destination);
  source.start(ctx.currentTime + delaySeconds);
}

function playHtmlAudioFallback(key: SoundFileKey, delayMs = 0, volume = 0.85): boolean {
  if (typeof Audio === 'undefined') return false;
  try {
    const audio = new Audio(getSoundUrl(key));
    audio.volume = volume;
    const trigger = () => {
      void audio.play().catch(() => {
        // Ignore autoplay restrictions
      });
    };
    if (delayMs > 0) {
      window.setTimeout(trigger, delayMs);
    } else {
      trigger();
    }
    return true;
  } catch {
    return false;
  }
}

function getNoiseBuffer(ctx: AudioContext): AudioBuffer {
  if (noiseBuffer && noiseBuffer.sampleRate === ctx.sampleRate) {
    return noiseBuffer;
  }
  const length = Math.floor(ctx.sampleRate * 0.14);
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) {
    data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (ctx.sampleRate * 0.02));
  }
  noiseBuffer = buffer;
  return buffer;
}

function playSynthWoodTap(
  ctx: AudioContext,
  startTime: number,
  opts: { volume: number; pitch: number; brightness: number; decay: number }
): void {
  const { volume, pitch, brightness, decay } = opts;

  const noiseSrc = ctx.createBufferSource();
  noiseSrc.buffer = getNoiseBuffer(ctx);

  const bandpass = ctx.createBiquadFilter();
  bandpass.type = 'bandpass';
  bandpass.frequency.setValueAtTime(brightness, startTime);
  bandpass.Q.setValueAtTime(1.6, startTime);

  const noiseGain = ctx.createGain();
  noiseGain.gain.setValueAtTime(0.0001, startTime);
  noiseGain.gain.linearRampToValueAtTime(volume, startTime + 0.002);
  noiseGain.gain.exponentialRampToValueAtTime(0.0001, startTime + decay * 0.65);

  noiseSrc.connect(bandpass);
  bandpass.connect(noiseGain);
  noiseGain.connect(ctx.destination);

  noiseSrc.start(startTime);
  noiseSrc.stop(startTime + decay + 0.03);

  const osc = ctx.createOscillator();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(pitch * 1.35, startTime);
  osc.frequency.exponentialRampToValueAtTime(Math.max(45, pitch * 0.65), startTime + decay);

  const oscGain = ctx.createGain();
  oscGain.gain.setValueAtTime(0.0001, startTime);
  oscGain.gain.linearRampToValueAtTime(volume * 0.55, startTime + 0.003);
  oscGain.gain.exponentialRampToValueAtTime(0.0001, startTime + decay);

  osc.connect(oscGain);
  oscGain.connect(ctx.destination);

  osc.start(startTime);
  osc.stop(startTime + decay + 0.02);
}

function playSynthesizedFallback(ctx: AudioContext, key: SoundFileKey, delaySeconds = 0): void {
  const start = ctx.currentTime + 0.005 + delaySeconds;
  switch (key) {
    case 'move':
      playSynthWoodTap(ctx, start, { volume: 0.42, pitch: 165, brightness: 1050, decay: 0.055 });
      break;
    case 'move-opponent':
      playSynthWoodTap(ctx, start, { volume: 0.38, pitch: 145, brightness: 920, decay: 0.055 });
      break;
    case 'capture':
      playSynthWoodTap(ctx, start, { volume: 0.38, pitch: 290, brightness: 2100, decay: 0.035 });
      playSynthWoodTap(ctx, start + 0.015, { volume: 0.62, pitch: 138, brightness: 1500, decay: 0.075 });
      break;
    case 'castle':
      playSynthWoodTap(ctx, start, { volume: 0.42, pitch: 160, brightness: 1020, decay: 0.055 });
      playSynthWoodTap(ctx, start + 0.095, { volume: 0.45, pitch: 200, brightness: 1240, decay: 0.055 });
      break;
    case 'check':
      playSynthWoodTap(ctx, start, { volume: 0.58, pitch: 155, brightness: 1750, decay: 0.07 });
      break;
    case 'promote':
      playSynthWoodTap(ctx, start, { volume: 0.48, pitch: 220, brightness: 1500, decay: 0.06 });
      break;
    case 'game-end':
      playSynthWoodTap(ctx, start, { volume: 0.55, pitch: 120, brightness: 1200, decay: 0.1 });
      break;
    case 'illegal':
      playSynthWoodTap(ctx, start, { volume: 0.3, pitch: 110, brightness: 600, decay: 0.045 });
      playSynthWoodTap(ctx, start + 0.07, { volume: 0.25, pitch: 95, brightness: 520, decay: 0.045 });
      break;
  }
}

function playFileKey(key: SoundFileKey, delaySeconds = 0, volume = 0.85): void {
  if (typeof window === 'undefined') return;

  const ctx = getAudioContext();
  if (ctx) {
    const cached = decodedBuffers.get(key);
    if (cached) {
      playDecodedBuffer(ctx, cached, delaySeconds, volume);
      return;
    }

    // Start decoding for all future plays, and use HTMLAudio immediately for zero-wait first play
    void loadSoundBuffer(key, ctx);
    if (!playHtmlAudioFallback(key, Math.round(delaySeconds * 1000), volume)) {
      playSynthesizedFallback(ctx, key, delaySeconds);
    }
    return;
  }

  playHtmlAudioFallback(key, Math.round(delaySeconds * 1000), volume);
}

export function getMoveSoundType(flags?: MoveSoundFlags | null): ChessSoundType {
  if (!flags) return 'move';
  if (flags.isCheckmate) return 'checkmate';
  if (flags.isCheck) return 'check';
  if (flags.promotion) return 'promote';
  if (flags.isCastle) return 'castle';
  if (flags.isCapture) return 'capture';
  if (flags.isOpponent) return 'move-opponent';
  return 'move';
}

export function playChessSound(type: ChessSoundType): void {
  if (typeof window === 'undefined') return;

  switch (type) {
    case 'move':
      playFileKey('move');
      break;
    case 'move-opponent':
      playFileKey('move-opponent');
      break;
    case 'capture':
      playFileKey('capture');
      break;
    case 'castle':
      playFileKey('castle');
      break;
    case 'promote':
      playFileKey('promote');
      break;
    case 'check':
      playFileKey('check');
      break;
    case 'checkmate':
      // Chess.com plays the check impact followed immediately by the game-end sound
      playFileKey('check', 0, 0.8);
      playFileKey('game-end', 0.08, 0.88);
      break;
    case 'illegal':
      playFileKey('illegal', 0, 0.65);
      break;
  }
}
