import { describe, expect, it } from 'vitest';
import {
  PPQ,
  coordinateToTick,
  createDefaultBeatGrid,
  formatPosition,
  getTicksPerBar,
  secondsToTicks,
  snapTick,
  tickToCoordinate,
  tickToMusicalPosition,
  ticksToSeconds,
} from '../../src/shared/timing';
import {
  DRUM_PRESETS,
  FLOW_PATTERN_PRESETS,
  TapTempoTracker,
  analyzeLineDensity,
  applyFlowPattern,
  tokenizeVietnameseLine,
  validateAudioFile,
} from '../../src/engines/flow-audio';
import type { FlowToken } from '../../src/shared/types/flow';

describe('Canonical Timing Math (PPQ = 96)', () => {
  it('tính đúng số tick/bar cho 4/4, 3/4, 2/4, 6/8', () => {
    expect(PPQ).toBe(96);
    expect(getTicksPerBar({ numerator: 4, denominator: 4 })).toBe(384);
    expect(getTicksPerBar({ numerator: 3, denominator: 4 })).toBe(288);
    expect(getTicksPerBar({ numerator: 2, denominator: 4 })).toBe(192);
    expect(getTicksPerBar({ numerator: 6, denominator: 8 })).toBe(288);
  });

  it('quy đổi hai chiều ticks <-> seconds chính xác với BPM, dotted-quarter và playbackRate', () => {
    const grid120 = { bpm: 120, bpmBasis: 'quarter' as const, playbackRate: 1 };
    expect(ticksToSeconds(96, grid120)).toBeCloseTo(0.5, 5);
    expect(secondsToTicks(2.0, grid120)).toBe(384);

    const fast = { bpm: 120, bpmBasis: 'quarter' as const, playbackRate: 1.25 };
    expect(ticksToSeconds(96, fast)).toBeCloseTo(0.4, 5);
    expect(secondsToTicks(0.4, fast)).toBe(96);

    const compound = { bpm: 60, bpmBasis: 'dotted-quarter' as const, playbackRate: 1 };
    // 1 dotted-quarter = 144 ticks = 1.0s at 60 BPM -> 96 ticks = 2/3s
    expect(ticksToSeconds(144, compound)).toBeCloseTo(1.0, 5);
  });

  it('tách bạch 0-based storage coordinate và 1-based UI display', () => {
    const sig = { numerator: 4 as const, denominator: 4 as const };
    const coord = tickToCoordinate(384 + 96 + 24, sig);
    expect(coord).toEqual({ bar: 1, beat: 1, tickInBeat: 24 });
    expect(coordinateToTick(coord, sig)).toBe(384 + 96 + 24);

    const uiPos = tickToMusicalPosition(384 + 96 + 24, sig);
    expect(uiPos).toEqual({ bar: 2, beat: 2, tickInBeat: 24, totalTicks: 504 });
    expect(formatPosition(504, sig)).toBe('2.2.24');
    expect(snapTick(50, 48)).toBe(48);
  });
});

describe('Flow Lab Engine — Density, 6 Patterns, Tap Tempo & Audio Validation', () => {
  it('tách âm tiết tiếng Việt NFC, giữ offset và hỗ trợ bỏ qua adlib trong ngoặc', () => {
    const text = 'Đêm nay phố vắng (yeah!)';
    const withAdlib = tokenizeVietnameseLine(text, false);
    const withoutAdlib = tokenizeVietnameseLine(text, true);
    expect(withoutAdlib.map((t) => t.text)).toEqual(['Đêm', 'nay', 'phố', 'vắng']);
    expect(withAdlib.length).toBeGreaterThan(withoutAdlib.length);
    for (const tok of withoutAdlib) {
      expect(text.slice(tok.startChar, tok.endChar)).toBe(tok.text);
    }
  });

  it('tính mật độ âm tiết/s và bật cảnh báo hơi thở khi chuỗi dài không có rest', () => {
    const grid = { ...createDefaultBeatGrid(), bpm: 120 }; // 1 bar 4/4 = 2.0s
    const denseLine =
      'một hai ba bốn năm sáu bảy tám chín mười mười một mười hai mười ba mười bốn mười lăm mười sáu mười bảy mười tám';
    const report = analyzeLineDensity('l1', denseLine, 1, grid, []);
    expect(report.syllableCount).toBeGreaterThan(16);
    expect(report.level).toBe('overloaded');
    expect(report.hasBreathWarning).toBe(true);
  });

  it('áp dụng đầy đủ 6 kiểu flow preset mà không làm mất âm tiết', () => {
    const presets = Object.values(FLOW_PATTERN_PRESETS);
    expect(presets).toHaveLength(6);
    const sig = { numerator: 4 as const, denominator: 4 as const };
    const tokens: FlowToken[] = ['Đêm', 'nay', 'phố', 'vắng', 'lòng', 'chợt', 'buồn', 'tênh'].map((s, idx) => ({
      id: `t${idx}`,
      syllable: s,
      startTick: idx * 48,
      durationTicks: 48,
      stress: 0,
      isAutoPlaced: true,
    }));

    for (const preset of presets) {
      const result = applyFlowPattern(tokens, preset.id, sig, 0);
      expect(result.tokens).toHaveLength(tokens.length);
      expect(result.tokens.map((t) => t.syllable)).toEqual(tokens.map((t) => t.syllable));
      if (preset.id === 'pause-break') {
        expect(result.rests.length).toBeGreaterThan(0);
      }
    }
  });

  it('TapTempoTracker ước lượng BPM chính xác theo khoảng thời gian đều', () => {
    const tracker = new TapTempoTracker();
    expect(tracker.recordTap(0)).toBeNull();
    // 120 BPM = 500ms interval
    tracker.recordTap(500);
    tracker.recordTap(1000);
    const res = tracker.recordTap(1500);
    expect(res).not.toBeNull();
    expect(res!.bpm).toBeCloseTo(120, 0);
  });

  it('validateAudioFile chặn file sai định dạng, rỗng hoặc > 50MB và cảnh báo > 25MB', () => {
    expect(validateAudioFile({ name: 'beat.exe', type: 'application/x-msdownload', size: 1024 }).ok).toBe(false);
    expect(validateAudioFile({ name: 'empty.mp3', type: 'audio/mpeg', size: 0 }).ok).toBe(false);
    expect(validateAudioFile({ name: 'huge.wav', type: 'audio/wav', size: 55 * 1024 * 1024 }).ok).toBe(false);

    const soft = validateAudioFile({ name: 'big.wav', type: 'audio/wav', size: 30 * 1024 * 1024 });
    expect(soft.ok).toBe(true);
    expect(soft.warning).toBeTruthy();

    const ok = validateAudioFile({ name: 'beat.mp3', type: 'audio/mpeg', size: 5 * 1024 * 1024 });
    expect(ok.ok).toBe(true);
    expect(ok.warning).toBeUndefined();
  });

  it('DRUM_PRESETS có đủ 6 preset hợp lệ với 16 bước cho mỗi nhạc cụ', () => {
    const presets = Object.values(DRUM_PRESETS);
    expect(presets).toHaveLength(6);
    expect(DRUM_PRESETS['boom-bap'].bpm).toBe(90);
    expect(DRUM_PRESETS.trap.bpm).toBe(140);
    expect(DRUM_PRESETS.drill.bpm).toBe(142);
    expect(DRUM_PRESETS.lofi.bpm).toBe(82);
    expect(DRUM_PRESETS.oldschool.bpm).toBe(95);
    for (const p of presets) {
      expect(p.steps.kick).toHaveLength(16);
      expect(p.steps.sub808).toHaveLength(16);
      expect(p.steps.snare).toHaveLength(16);
      expect(p.steps.clap).toHaveLength(16);
      expect(p.steps.closedHat).toHaveLength(16);
      expect(p.steps.openHat).toHaveLength(16);
    }
  });
});
