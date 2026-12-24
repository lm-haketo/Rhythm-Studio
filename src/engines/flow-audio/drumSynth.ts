import { getTicksPerBar, ticksToSeconds } from '../../shared/timing';
import type { BeatGridConfig } from '../../shared/types/flow';

export type DrumPresetId =
  | 'boom-bap'
  | 'trap'
  | 'drill'
  | 'lofi'
  | 'oldschool'
  | 'metronome';

export interface DrumPreset {
  id: DrumPresetId;
  label: string;
  bpm: number;
  description: string;
  /** 16-step pattern (each step = 1/16 note = 24 ticks at PPQ=96). */
  steps: {
    kick: number[];
    sub808: number[];
    snare: number[];
    clap: number[];
    closedHat: number[];
    openHat: number[];
  };
}

export const DRUM_PRESETS: Record<DrumPresetId, DrumPreset> = {
  'boom-bap': {
    id: 'boom-bap',
    label: 'Boom Bap',
    bpm: 90,
    description: 'Cổ điển, kick-snare chắc nịch (90 BPM)',
    steps: {
      kick: [1, 0, 0, 0, 0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 0],
      sub808: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
      snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
      clap: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
      closedHat: [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0],
      openHat: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0],
    },
  },
  trap: {
    id: 'trap',
    label: 'Trap',
    bpm: 140,
    description: '808 sâu, hi-hat nhanh (140 BPM)',
    steps: {
      kick: [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0],
      sub808: [1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 0, 0],
      snare: [0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0],
      clap: [0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0],
      closedHat: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
      openHat: [0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0],
    },
  },
  drill: {
    id: 'drill',
    label: 'Drill',
    bpm: 142,
    description: 'Nhịp lệch dồn dập, 808 gắt (142 BPM)',
    steps: {
      kick: [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 1, 0, 0],
      sub808: [1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0, 0, 1],
      snare: [0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0],
      clap: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0],
      closedHat: [1, 0, 0, 1, 0, 0, 1, 0, 1, 0, 0, 1, 0, 0, 1, 0],
      openHat: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1],
    },
  },
  lofi: {
    id: 'lofi',
    label: 'Lo-fi Chill',
    bpm: 82,
    description: 'Nhẹ nhàng, thư giãn để tập flow (82 BPM)',
    steps: {
      kick: [1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 0, 0],
      sub808: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
      snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
      clap: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
      closedHat: [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0],
      openHat: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    },
  },
  oldschool: {
    id: 'oldschool',
    label: 'Oldschool',
    bpm: 95,
    description: 'Groove thập niên 90, dễ bắt nhịp (95 BPM)',
    steps: {
      kick: [1, 0, 0, 1, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0, 0],
      sub808: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
      snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 1],
      clap: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
      closedHat: [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0],
      openHat: [0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1],
    },
  },
  metronome: {
    id: 'metronome',
    label: 'Chỉ Metronome',
    bpm: 90,
    description: 'Tắt trống, chỉ dùng tiếng đếm nhịp',
    steps: {
      kick: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
      sub808: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
      snare: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
      clap: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
      closedHat: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
      openHat: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    },
  },
};

const LOOKAHEAD_MS = 25;
const SCHEDULE_AHEAD_SEC = 0.1;
const STEP_TICKS = 24; // 1/16 note at PPQ=96

/**
 * Web Audio Drum Loop Synthesizer (Beat Maker Lite).
 * Chạy trên Chris Wilson Lookahead Scheduler, đồng bộ tuyệt đối với PPQ=96 & AudioContext.currentTime.
 */
export class DrumLoopSynthesizer {
  private timerId: number | null = null;
  private nextStepTick = 0;
  private nextStepAudioTime = 0;
  private presetId: DrumPresetId = 'boom-bap';
  private volume = 0.75;
  private noiseBuffer: AudioBuffer | null = null;

  private getAudioContext: () => AudioContext | null;
  private getGrid: () => BeatGridConfig;

  constructor(params: {
    getAudioContext: () => AudioContext | null;
    getGrid: () => BeatGridConfig;
  }) {
    this.getAudioContext = params.getAudioContext;
    this.getGrid = params.getGrid;
  }

  setPreset(presetId: DrumPresetId): void {
    this.presetId = presetId;
  }

  getPreset(): DrumPresetId {
    return this.presetId;
  }

  setVolume(volume: number): void {
    this.volume = Math.max(0, Math.min(1, volume));
  }

  getVolume(): number {
    return this.volume;
  }

  start(startTick: number, startAudioTime: number): void {
    this.stop();
    if (this.presetId === 'metronome') return;

    const grid = this.getGrid();
    const alignedTick = Math.ceil(startTick / STEP_TICKS) * STEP_TICKS;
    const deltaSec = ticksToSeconds(alignedTick - startTick, grid);

    this.nextStepTick = alignedTick;
    this.nextStepAudioTime = startAudioTime + deltaSec;

    this.timerId = window.setInterval(() => this.schedulerTick(), LOOKAHEAD_MS);
  }

  stop(): void {
    if (this.timerId !== null) {
      window.clearInterval(this.timerId);
      this.timerId = null;
    }
  }

  resyncAfterVisibilityRestore(currentTick: number, nowAudioTime: number): void {
    if (this.timerId === null) return;
    const grid = this.getGrid();
    if (this.nextStepAudioTime < nowAudioTime - 0.15) {
      const aligned = Math.ceil(currentTick / STEP_TICKS) * STEP_TICKS;
      this.nextStepTick = aligned;
      this.nextStepAudioTime =
        nowAudioTime + ticksToSeconds(aligned - currentTick, grid);
    }
  }

  private getNoiseBuffer(ctx: AudioContext): AudioBuffer {
    if (this.noiseBuffer && this.noiseBuffer.sampleRate === ctx.sampleRate) {
      return this.noiseBuffer;
    }
    const length = Math.floor(ctx.sampleRate * 0.4);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    this.noiseBuffer = buffer;
    return buffer;
  }

  private schedulerTick(): void {
    if (this.presetId === 'metronome') return;
    const ctx = this.getAudioContext();
    if (!ctx) return;

    const grid = this.getGrid();
    const stepSec = ticksToSeconds(STEP_TICKS, grid);
    if (stepSec <= 0.01) return;

    const preset = DRUM_PRESETS[this.presetId];
    const ticksPerBar = getTicksPerBar(grid.timeSignature);

    while (this.nextStepAudioTime < ctx.currentTime + SCHEDULE_AHEAD_SEC) {
      if (
        grid.loopEnabled &&
        grid.loopEndTick > grid.loopStartTick &&
        this.nextStepTick >= grid.loopEndTick
      ) {
        const loopLen = grid.loopEndTick - grid.loopStartTick;
        this.nextStepTick =
          grid.loopStartTick + ((this.nextStepTick - grid.loopStartTick) % loopLen);
      }

      const tickInBar = ((this.nextStepTick % ticksPerBar) + ticksPerBar) % ticksPerBar;
      const stepIndex = Math.floor(tickInBar / STEP_TICKS) % 16;
      const t = this.nextStepAudioTime;

      if (preset.steps.kick[stepIndex]) this.triggerKick(ctx, t);
      if (preset.steps.sub808[stepIndex]) this.trigger808(ctx, t);
      if (preset.steps.snare[stepIndex]) this.triggerSnare(ctx, t);
      if (preset.steps.clap[stepIndex]) this.triggerClap(ctx, t);
      if (preset.steps.closedHat[stepIndex]) this.triggerHat(ctx, t, false);
      if (preset.steps.openHat[stepIndex]) this.triggerHat(ctx, t, true);

      this.nextStepTick += STEP_TICKS;
      this.nextStepAudioTime += stepSec;
    }
  }

  private triggerKick(ctx: AudioContext, time: number): void {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(150, time);
    osc.frequency.exponentialRampToValueAtTime(45, time + 0.08);

    const peak = 0.85 * this.volume;
    gain.gain.setValueAtTime(0.001, time);
    gain.gain.linearRampToValueAtTime(peak, time + 0.004);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.22);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(time);
    osc.stop(time + 0.24);
  }

  private trigger808(ctx: AudioContext, time: number): void {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(92, time);
    osc.frequency.exponentialRampToValueAtTime(38, time + 0.14);

    const peak = 0.65 * this.volume;
    gain.gain.setValueAtTime(0.001, time);
    gain.gain.linearRampToValueAtTime(peak, time + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.45);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(time);
    osc.stop(time + 0.46);
  }

  private triggerSnare(ctx: AudioContext, time: number): void {
    // Body
    const osc = ctx.createOscillator();
    const oscGain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(190, time);
    osc.frequency.exponentialRampToValueAtTime(110, time + 0.07);
    oscGain.gain.setValueAtTime(0.35 * this.volume, time);
    oscGain.gain.exponentialRampToValueAtTime(0.001, time + 0.1);
    osc.connect(oscGain);
    oscGain.connect(ctx.destination);
    osc.start(time);
    osc.stop(time + 0.11);

    // Noise snap
    const noise = ctx.createBufferSource();
    noise.buffer = this.getNoiseBuffer(ctx);
    const filter = ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.setValueAtTime(1200, time);
    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.45 * this.volume, time);
    nGain.gain.exponentialRampToValueAtTime(0.001, time + 0.14);

    noise.connect(filter);
    filter.connect(nGain);
    nGain.connect(ctx.destination);
    noise.start(time);
    noise.stop(time + 0.15);
  }

  private triggerClap(ctx: AudioContext, time: number): void {
    const noise = ctx.createBufferSource();
    noise.buffer = this.getNoiseBuffer(ctx);
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1600, time);
    filter.Q.setValueAtTime(1.2, time);

    const gain = ctx.createGain();
    const peak = 0.42 * this.volume;
    gain.gain.setValueAtTime(0.001, time);
    gain.gain.linearRampToValueAtTime(peak, time + 0.005);
    gain.gain.linearRampToValueAtTime(peak * 0.3, time + 0.015);
    gain.gain.linearRampToValueAtTime(peak * 0.85, time + 0.025);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.16);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    noise.start(time);
    noise.stop(time + 0.17);
  }

  private triggerHat(ctx: AudioContext, time: number, open: boolean): void {
    const noise = ctx.createBufferSource();
    noise.buffer = this.getNoiseBuffer(ctx);
    const filter = ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.setValueAtTime(7000, time);

    const gain = ctx.createGain();
    const peak = (open ? 0.24 : 0.18) * this.volume;
    const decay = open ? 0.22 : 0.04;
    gain.gain.setValueAtTime(peak, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + decay);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    noise.start(time);
    noise.stop(time + decay + 0.02);
  }
}
