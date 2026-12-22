import { clampBpm } from '../../shared/timing';

/**
 * Bộ đo Tap Tempo dùng sliding window tối đa 8 lần chạm,
 * tự reset nếu khoảng cách > 2.5s và loại bỏ ngoại lai.
 */
export class TapTempoTracker {
  private timestamps: number[] = [];
  private readonly maxTaps = 8;
  private readonly resetGapMs = 2500;

  recordTap(nowMs = performance.now()): { bpm: number; confidence: number } | null {
    const last = this.timestamps[this.timestamps.length - 1];
    if (last !== undefined && nowMs - last > this.resetGapMs) {
      this.timestamps = [];
    }

    this.timestamps.push(nowMs);
    if (this.timestamps.length > this.maxTaps) {
      this.timestamps.shift();
    }

    if (this.timestamps.length < 2) {
      return null;
    }

    const intervals: number[] = [];
    for (let i = 1; i < this.timestamps.length; i++) {
      const diff = this.timestamps[i] - this.timestamps[i - 1];
      if (diff >= 200 && diff <= 1500) {
        intervals.push(diff);
      }
    }

    if (intervals.length === 0) return null;

    const sorted = [...intervals].sort((a, b) => a - b);
    const median = sorted[Math.floor(sorted.length / 2)];
    const filtered = intervals.filter(
      (v) => v >= median * 0.6 && v <= median * 1.6,
    );
    const used = filtered.length > 0 ? filtered : intervals;
    const avgMs = used.reduce((sum, v) => sum + v, 0) / used.length;

    const bpm = clampBpm(60000 / avgMs);
    const variance =
      used.reduce((sum, v) => sum + (v - avgMs) ** 2, 0) / used.length;
    const stdRatio = Math.sqrt(variance) / avgMs;
    const sampleFactor = Math.min(1, used.length / 4);
    const confidence = Math.max(
      0.1,
      Math.min(1, Math.round(sampleFactor * (1 - Math.min(0.8, stdRatio * 2)) * 100) / 100),
    );

    return { bpm, confidence };
  }

  reset(): void {
    this.timestamps = [];
  }
}
