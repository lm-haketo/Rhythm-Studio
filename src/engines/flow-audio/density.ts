import { barDurationSec } from '../../shared/timing';
import type {
  BeatGridConfig,
  DensityLevel,
  FlowRest,
  LineDensityReport,
} from '../../shared/types/flow';
import { nfc } from '../../shared/unicode';
import { isValidChord } from '../chord';

export interface TokenizedSyllable {
  text: string;
  startChar: number;
  endChar: number;
}

/**
 * Tách âm tiết tiếng Việt trên chuỗi đã chuẩn hóa NFC, giữ nguyên offset ký tự gốc.
 * Luôn bỏ qua hợp âm hợp lệ dạng `[Chord]` (thay bằng khoảng trắng cùng độ dài).
 * Nếu `ignoreParentheticalAdlibs = true`, bỏ qua phần ghi chú trong ngoặc đơn `(...)`.
 */
export function tokenizeVietnameseLine(
  text: string,
  ignoreParentheticalAdlibs = false,
): TokenizedSyllable[] {
  const normalized = nfc(text);
  const chordMasked = normalized.replace(/\[[^\]]+\]/g, (m) =>
    isValidChord(m) ? ' '.repeat(m.length) : m,
  );
  const masked = ignoreParentheticalAdlibs
    ? chordMasked.replace(/\([^)]*\)/g, (m) => ' '.repeat(m.length))
    : chordMasked;

  const tokens: TokenizedSyllable[] = [];
  const wordRegex = /[\p{L}\p{N}]+(?:['’][\p{L}\p{N}]+)*/gu;
  let match: RegExpExecArray | null;

  while ((match = wordRegex.exec(masked)) !== null) {
    tokens.push({
      text: match[0],
      startChar: match.index,
      endChar: match.index + match[0].length,
    });
  }

  return tokens;
}

export function classifyDensityLevel(syllablesPerSecond: number): DensityLevel {
  if (syllablesPerSecond < 3.5) return 'sparse';
  if (syllablesPerSecond <= 6.0) return 'balanced';
  if (syllablesPerSecond <= 8.5) return 'dense';
  return 'overloaded';
}

/**
 * Phân tích mật độ âm tiết & cảnh báo lấy hơi cho một câu rap.
 * Lưu ý: Chỉ mang tính tham khảo/cảnh báo mềm, không áp đặt vị trí đọc cứng.
 */
export function analyzeLineDensity(
  lineId: string,
  text: string,
  allocatedBars: number,
  grid: BeatGridConfig,
  rests: FlowRest[] = [],
): LineDensityReport {
  const tokens = tokenizeVietnameseLine(text, true);
  const syllableCount = tokens.length;
  const safeBars = allocatedBars > 0 ? allocatedBars : 1;
  const singleBarSec = Math.max(0.1, barDurationSec(grid));
  const totalSec = safeBars * singleBarSec;

  const syllablesPerBar = Math.round((syllableCount / safeBars) * 100) / 100;
  const syllablesPerSecond = Math.round((syllableCount / totalSec) * 100) / 100;
  const level = classifyDensityLevel(syllablesPerSecond);

  // Tính chuỗi âm tiết liên tục dài nhất không có khoảng nghỉ
  let longestRunWithoutRest = syllableCount;
  if (rests.length > 0 && syllableCount > 0) {
    // Nếu có rests được gán trên FlowTimeline, ước lượng chia đoạn theo số khoảng nghỉ
    const segments = rests.length + 1;
    longestRunWithoutRest = Math.ceil(syllableCount / segments);
  }

  const continuousDurationSec =
    syllablesPerSecond > 0 ? longestRunWithoutRest / syllablesPerSecond : 0;
  const hasBreathWarning =
    longestRunWithoutRest > 16 || continuousDurationSec > 3.5;

  return {
    lineId,
    syllableCount,
    allocatedBars: safeBars,
    syllablesPerBar,
    syllablesPerSecond,
    level,
    hasBreathWarning,
    longestRunWithoutRest,
  };
}
