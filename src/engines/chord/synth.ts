import { getChordNotes } from './theory';

export interface ProgressionPlayer {
  start: (
    chords: string[],
    bpm: number,
    beatsPerChord?: number,
    onStep?: (index: number, chord: string) => void,
  ) => void;
  stop: () => void;
  isPlaying: () => boolean;
}

type AudioContextCtor = typeof AudioContext;

let sharedAudioContext: AudioContext | null = null;
let sharedAudioContextCtor: AudioContextCtor | null = null;

function getAudioContextCtor(): AudioContextCtor | null {
  if (typeof globalThis === 'undefined') return null;
  const g = globalThis as typeof globalThis & {
    webkitAudioContext?: AudioContextCtor;
  };
  return g.AudioContext ?? g.webkitAudioContext ?? null;
}

function getAudioContext(): AudioContext | null {
  const Ctor = getAudioContextCtor();
  if (!Ctor) return null;

  if (
    !sharedAudioContext ||
    sharedAudioContext.state === 'closed' ||
    sharedAudioContextCtor !== Ctor
  ) {
    try {
      sharedAudioContext = new Ctor();
      sharedAudioContextCtor = Ctor;
    } catch {
      return null;
    }
  }

  if (sharedAudioContext.state === 'suspended') {
    sharedAudioContext.resume().catch(() => {
      // Ignore autoplay policy rejection when not triggered by user gesture
    });
  }

  return sharedAudioContext;
}

function midiToFrequency(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

/**
 * Plays a warm polyphonic chord preview using pure Web Audio API.
 * Completely local and SSR/jsdom-safe (returns `false` without throwing when AudioContext is unavailable).
 */
export function playChordPreview(token: string, durationSec = 1.1): boolean {
  const chord = getChordNotes(token);
  if (!chord || chord.midiNotes.length === 0) return false;

  const ctx = getAudioContext();
  if (!ctx) return false;

  const safeDuration = Math.max(0.15, Math.min(8, durationSec));
  const now = ctx.currentTime;
  const voiceGain = 0.22 / Math.sqrt(chord.midiNotes.length);
  const strumStep = 0.018;

  try {
    const masterGain = ctx.createGain();
    masterGain.gain.setValueAtTime(1, now);
    masterGain.connect(ctx.destination);

    // Optional gentle low-pass filter for warm electric-piano / pad tone
    const targetNode: AudioNode =
      typeof ctx.createBiquadFilter === 'function'
        ? (() => {
            const filter = ctx.createBiquadFilter();
            filter.type = 'lowpass';
            filter.frequency.setValueAtTime(2400, now);
            filter.connect(masterGain);
            return filter;
          })()
        : masterGain;

    chord.midiNotes.forEach((midi, idx) => {
      const startTime = now + idx * strumStep;
      const stopTime = startTime + safeDuration;
      const attackEnd = Math.min(startTime + 0.02, stopTime - 0.05);
      const releaseStart = Math.max(attackEnd, stopTime - 0.25);

      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = idx === 0 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(midiToFrequency(midi), startTime);

      gain.gain.setValueAtTime(0.0001, startTime);
      gain.gain.linearRampToValueAtTime(voiceGain, attackEnd);
      gain.gain.setValueAtTime(voiceGain * 0.78, releaseStart);
      gain.gain.exponentialRampToValueAtTime(0.0001, stopTime);

      osc.connect(gain);
      gain.connect(targetNode);

      osc.start(startTime);
      osc.stop(stopTime + 0.02);
    });

    return true;
  } catch {
    return false;
  }
}

/**
 * Creates a loopable chord progression player driven by `bpm` and `beatsPerChord`.
 * Safe in SSR/jsdom environments even when Web Audio API is absent.
 */
export function createProgressionPlayer(): ProgressionPlayer {
  let timerId: ReturnType<typeof setInterval> | null = null;
  let playing = false;

  const stop = (): void => {
    if (timerId !== null) {
      clearInterval(timerId);
      timerId = null;
    }
    playing = false;
  };

  const start = (
    chords: string[],
    bpm: number,
    beatsPerChord = 4,
    onStep?: (index: number, chord: string) => void,
  ): void => {
    stop();

    if (!Array.isArray(chords) || chords.length === 0) {
      return;
    }

    const safeBpm = Number.isFinite(bpm) ? Math.max(30, Math.min(240, bpm)) : 90;
    const safeBeats = Number.isFinite(beatsPerChord)
      ? Math.max(0.5, Math.min(16, beatsPerChord))
      : 4;

    const stepMs = Math.round(((60 / safeBpm) * safeBeats) * 1000);
    const previewDuration = Math.max(0.2, (stepMs / 1000) * 0.92);

    playing = true;
    let stepIndex = 0;

    const triggerStep = () => {
      if (!playing) return;
      const currentChord = chords[stepIndex];
      playChordPreview(currentChord, previewDuration);
      onStep?.(stepIndex, currentChord);
      stepIndex = (stepIndex + 1) % chords.length;
    };

    triggerStep();
    timerId = setInterval(triggerStep, stepMs);
  };

  const isPlaying = (): boolean => playing;

  return {
    start,
    stop,
    isPlaying,
  };
}
