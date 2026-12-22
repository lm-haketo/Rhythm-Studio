// Gợi ý adlib heuristic chạy hoàn toàn local; chỉ trả đề xuất, không chỉnh lyrics.
import { uid } from '../../shared/unicode';
import type {
  AdlibCategory,
  AdlibDensityPreset,
  AdlibEngineContract,
  AdlibEntry,
  AdlibRelativePosition,
  AdlibSuggestion,
  AdlibSuggestionInput,
} from '../../shared/types/adlib';
import type { LyricLine, LyricSection } from '../../shared/types/story';
import { getBuiltinTemplates } from './templates';

interface LineContext {
  section: LyricSection;
  line: LyricLine;
  beatType?: string;
}

const TRANSITION_WORDS = ['nhưng', 'bỗng', 'chợt', 'rồi', 'cuối cùng', 'lúc đó', 'sự thật'];
const EMOTIONAL_WORDS = ['mất', 'vỡ', 'cháy', 'đau', 'quên', 'thật', 'nhớ', 'sống'];

function categoryForSection(section: LyricSection, beatType?: string): AdlibCategory[] {
  const role = `${section.type} ${beatType ?? ''}`.toLowerCase();
  if (/hook|climax/.test(role)) return ['hype', 'echo', 'emphasis'];
  if (/intro|outro|context/.test(role)) return ['atmospheric', 'breath_pause', 'background'];
  if (/turning|conflict/.test(role)) return ['emphasis', 'response', 'breath_pause'];
  return ['echo', 'breath_pause'];
}

function getPosition(line: LyricLine, relativePosition: AdlibRelativePosition): number {
  const lineStart = Math.max(0, Math.round(line.barStart * 384)); // fallback 4/4 tick estimate
  const lineEnd = lineStart + Math.max(1, Math.round(line.barSpan * 384));
  if (relativePosition === 'before') return lineStart;
  if (relativePosition === 'inside') return lineStart + Math.max(1, Math.floor((lineEnd - lineStart) / 2));
  return lineEnd;
}

function suggestForLine(
  ctx: LineContext,
  input: AdlibSuggestionInput,
  output: AdlibSuggestion[],
  seenByBar: Map<number, Set<AdlibCategory>>,
): void {
  const { section, line, beatType } = ctx;
  const text = line.text.normalize('NFC').trim();
  if (!text) return;

  const existing = input.existingAdlibs.filter((a) => a.lineId === line.id);
  if (existing.length) return; // không đè lên lựa chọn thủ công
  const density = input.lineMetrics?.[line.id]?.densityLevel;
  const categories = categoryForSection(section, beatType);
  const rules: Array<{ match: boolean; category: AdlibCategory; pos: AdlibRelativePosition; text?: string; signal: AdlibSuggestion['triggerSignals'][number]; reason: string }> = [];
  const trimmed = text.trimEnd();
  const lower = text.toLocaleLowerCase('vi');

  rules.push({
    match: /[!?]$/.test(trimmed),
    category: trimmed.endsWith('?') ? 'response' : 'emphasis',
    pos: 'after',
    text: trimmed.endsWith('?') ? 'Thật mà.' : 'Đúng rồi!',
    signal: 'punctuation',
    reason: trimmed.endsWith('?') ? 'Dòng kết bằng dấu hỏi; một tiếng đáp ngắn có thể tạo cảm giác đối thoại.' : 'Dấu chấm than cho thấy điểm nhấn; adlib ngắn có thể củng cố năng lượng.',
  });
  rules.push({
    match: /(?:\.\.\.|—|\[pause\])$/i.test(trimmed) || line.isPausedAfter === true,
    category: 'breath_pause',
    pos: 'after',
    text: '[ngắt nhịp]',
    signal: 'pause',
    reason: 'Dấu lửng, gạch ngang hoặc ghi chú nghỉ báo hiệu khoảng trống có chủ ý; nên để nhịp thở thay vì lấp bằng lời.',
  });
  const transition = TRANSITION_WORDS.find((word) => lower.includes(word));
  rules.push({
    match: Boolean(transition),
    category: 'emphasis',
    pos: 'before',
    text: 'Nghe kỹ!',
    signal: 'keyword',
    reason: transition ? `Từ “${transition}” gợi bước chuyển ý; một nhấn nhẹ trước dòng có thể làm rõ điểm rẽ.` : '',
  });
  const emotion = EMOTIONAL_WORDS.find((word) => new RegExp(`(?:^|\\s)${word}(?:$|\\s|[,.!?])`, 'i').test(lower));
  rules.push({
    match: Boolean(emotion),
    category: 'echo',
    pos: 'after',
    text: text.split(/\s+/).slice(-2).join(' '),
    signal: 'echo_ending',
    reason: emotion ? `Từ “${emotion}” mang sắc thái cảm xúc; lặp lại tối đa hai âm cuối có thể tạo dư âm.` : '',
  });
  rules.push({
    match: density === 'dense' || density === 'overloaded',
    category: 'breath_pause',
    pos: 'after',
    text: '[lấy hơi]',
    signal: 'density',
    reason: 'Mật độ âm tiết của dòng đang cao; khoảng thở giúp giữ độ rõ và tránh chồng lớp adlib.',
  });

  const bar = Math.max(0, Math.floor(line.barStart));
  for (const rule of rules) {
    if (!rule.match || !categories.includes(rule.category)) continue;
    const categorySet = seenByBar.get(bar) ?? new Set<AdlibCategory>();
    const maxPerBar = input.densityPreset === 'energetic' && /hook|climax/i.test(`${section.type} ${beatType ?? ''}`) ? 2 : 1;
    if (categorySet.size >= maxPerBar || (bar > 0 && seenByBar.get(bar - 1)?.has(rule.category))) continue;
    const placementTick = getPosition(line, rule.pos);
    if (input.existingAdlibs.some((a) => Math.abs(a.startTick - placementTick) < 24)) continue;
    const template = rule.category === 'echo' ? undefined : getBuiltinTemplates(rule.category).find((t) => t.text === rule.text);
    if (rule.category !== 'echo' && !template) continue;
    categorySet.add(rule.category);
    seenByBar.set(bar, categorySet);
    output.push({
      id: uid('adlib_suggestion'),
      sectionId: section.id,
      lineId: line.id,
      suggestedText: rule.text ?? template?.text ?? '',
      category: rule.category,
      relativePosition: rule.pos,
      startTick: placementTick,
      durationTicks: rule.category === 'breath_pause' ? 48 : 24,
      reason: rule.reason,
      triggerSignals: [rule.signal],
      confidence: rule.signal === 'density' ? 0.82 : 0.68,
    });
    if (categorySet.size >= maxPerBar) break;
  }
}

export class LocalAdlibEngine implements AdlibEngineContract {
  suggestAdlibs(input: AdlibSuggestionInput): AdlibSuggestion[] {
    const suggestions: AdlibSuggestion[] = [];
    const seenByBar = new Map<number, Set<AdlibCategory>>();
    for (const section of [...input.sections].sort((a, b) => a.order - b.order)) {
      for (const line of section.lines) {
        const beat = input.storyBeats.find((b) => b.enabled && b.linkedSectionIds.includes(section.id));
        suggestForLine({ section, line, beatType: beat?.type }, input, suggestions, seenByBar);
      }
    }
    return suggestions;
  }

  getTemplates(category?: AdlibCategory) {
    return getBuiltinTemplates(category);
  }
}

export const adlibEngine = new LocalAdlibEngine();

// Helper thuần để chuyển suggestion thành entry sau hành động explicit của người dùng.
export function acceptAdlibSuggestion(
  suggestion: AdlibSuggestion,
  projectId: string,
  now = Date.now(),
): AdlibEntry {
  return {
    id: uid('adlib'),
    projectId,
    sectionId: suggestion.sectionId,
    lineId: suggestion.lineId,
    text: suggestion.suggestedText,
    category: suggestion.category,
    relativePosition: suggestion.relativePosition,
    startTick: suggestion.startTick,
    durationTicks: suggestion.durationTicks,
    followLine: true,
    intensity: suggestion.category === 'hype' ? 3 : 1,
    source: 'suggestion',
    createdAt: now,
    updatedAt: now,
  };
}

export type { AdlibDensityPreset, AdlibEntry };
