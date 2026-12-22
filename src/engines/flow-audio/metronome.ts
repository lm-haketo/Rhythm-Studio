import {
  getTicksPerBar,
  getTicksPerBeat,
  subdivisionTicks,
  ticksToSeconds,
} from '../../shared/timing';
import type { BeatGridConfig } from '../../shared/types/flow';

const LOOKAHEAD_MS = 25;
const SCHEDULE_AHEAD_SEC = 0.1;

export interface MetronomeOptions {
  volume: number;
  subdivisionClick: boolean;
}

/**
 * Chris Wilson Lookahead Scheduler cho Metronome Web Audio API:
 * - setInterval chỉ đánh thức mỗi 25ms.
 * - Lên lịch trước 100ms trên đồng hồ phần cứng AudioContext.currentTime.
 * - Không bao giờ trôi nhịp (zero drift).
 */
export class LookaheadMetronome {
  private timerId: number | null = null;
  private nextStepTick = 0;
  private nextStepAudioTime = 0;
  private enabled = false;
  private options: MetronomeOptions = { volume: 0.7, subdivisionClick: false };

  private getAudioContext: () => AudioContext | null;
  private getGrid: () => BeatGridConfig;
  private onLoopWrap?: (loopStartTick: number, wrapAudioTime: number) => void;

  constructor(params: {
    getAudioContext: () => AudioContext | null;
    getGrid: () => BeatGridConfig;
    onLoopWrap?: (loopStartTick: number, wrapAudioTime: number) => void;
  }) {
    this.getAudioContext = params.getAudioContext;
    this.getGrid = params.getGrid;
    this.onLoopWrap = params.onLoopWrap;
  }

  setEnabled(enabled: boolean, opts?: Partial<MetronomeOptions>): void {
    this.enabled = enabled;
    if (opts) {
      this.options = {
        volume: opts.volume ?? this.options.volume,
        subdivisionClick: opts.subdivisionClick ?? this.options.subdivisionClick,
      };
    }
  }

  isEnabled(): boolean {
    return this.enabled;
  }

  start(startTick: number, startAudioTime: number): void {
    this.stop();
    const grid = this.getGrid();
    const stepTicks = this.getStepTicks(grid);
    // Căn lên step kế tiếp >= startTick
    const alignedTick = Math.ceil(startTick / stepTicks) * stepTicks;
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

  /** Chống burst click khi người dùng chuyển từ tab nền quay lại. */
  resyncAfterVisibilityRestore(currentTick: number, nowAudioTime: number): void {
    if (this.timerId === null) return;
    const grid = this.getGrid();
    const stepTicks = this.getStepTicks(grid);
    if (this.nextStepAudioTime < nowAudioTime - 0.15) {
      const aligned = Math.ceil(currentTick / stepTicks) * stepTicks;
      this.nextStepTick = aligned;
      this.nextStepAudioTime =
        nowAudioTime + ticksToSeconds(aligned - currentTick, grid);
    }
  }

  private getStepTicks(grid: BeatGridConfig): number {
    if (this.options.subdivisionClick) {
      return subdivisionTicks(grid.subdivision);
    }
    return getTicksPerBeat(grid.timeSignature);
  }

  private schedulerTick(): void {
    const ctx = this.getAudioContext();
    if (!ctx) return;

    const grid = this.getGrid();
    const stepTicks = this.getStepTicks(grid);
    const stepSec = ticksToSeconds(stepTicks, grid);

    // Chặn vòng lặp vô hạn nếu stepSec quá nhỏ
    if (stepSec <= 0.01) return;

    while (this.nextStepAudioTime < ctx.currentTime + SCHEDULE_AHEAD_SEC) {
      if (
        grid.loopEnabled &&
        grid.loopEndTick > grid.loopStartTick &&
        this.nextStepTick >= grid.loopEndTick
      ) {
        const loopLen = grid.loopEndTick - grid.loopStartTick;
        this.nextStepTick =
          grid.loopStartTick + ((this.nextStepTick - grid.loopStartTick) % loopLen);
        this.onLoopWrap?.(this.nextStepTick, this.nextStepAudioTime);
      }

      if (this.enabled) {
        this.scheduleClick(ctx, this.nextStepTick, this.nextStepAudioTime, grid);
      }

      this.nextStepTick += stepTicks;
      this.nextStepAudioTime += stepSec;
    }
  }

  private scheduleClick(
    ctx: AudioContext,
    tick: number,
    time: number,
    grid: BeatGridConfig,
  ): void {
    const perBar = getTicksPerBar(grid.timeSignature);
    const perBeat = getTicksPerBeat(grid.timeSignature);
    const tickInBar = ((tick % perBar) + perBar) % perBar;
    const isBeat = tickInBar % perBeat === 0;
    const isDownbeat = tickInBar === 0;
    const isSecondaryStrong =
      (grid.timeSignature.numerator === 4 && tickInBar === perBeat * 2) ||
      (grid.timeSignature.numerator === 6 && tickInBar === perBeat * 3);

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    let freq = 1350;
    let peakGain = 0.18;
    let decaySec = 0.022;

    if (isDownbeat) {
      freq = 1050;
      peakGain = 0.85;
      decaySec = 0.055;
      osc.type = 'triangle';
    } else if (isSecondaryStrong) {
      freq = 820;
      peakGain = 0.55;
      decaySec = 0.045;
      osc.type = 'sine';
    } else if (isBeat) {
      freq = 660;
      peakGain = 0.4;
      decaySec = 0.04;
      osc.type = 'sine';
    } else {
      osc.type = 'sine';
    }

    const masterVol = Math.max(0, Math.min(1, this.options.volume));
    const finalPeak = Math.max(0.0001, peakGain * masterVol);

    osc.frequency.setValueAtTime(freq, time);
    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.linearRampToValueAtTime(finalPeak, time + 0.003);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + decaySec);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(time);
    osc.stop(time + decaySec + 0.01);
  }
}
