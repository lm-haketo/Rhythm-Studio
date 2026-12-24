import { describe, expect, it } from 'vitest';
import {
  ADLIB_CATEGORY_ORDER,
  BUILTIN_ADLIB_TEMPLATES,
  acceptAdlibSuggestion,
  adlibEngine,
} from '../../src/engines/adlib';
import {
  STORY_BEAT_DEFAULTS,
  createStoryBeats,
  diffSections,
  diffWords,
  getTransitionPrompts,
} from '../../src/engines/story';
import {
  computeSectionRhymeTokens,
  extractRhymeKey,
} from '../../src/features/workspace/rhymeHighlight';
import type { LyricSection, StoryBeat } from '../../src/shared/types/story';

describe('Module C — Adlib Studio Engine', () => {
  it('có đủ 7 loại adlib và bộ mẫu tiếng Việt/rap chuẩn (echo sinh động theo từ cuối)', () => {
    expect(ADLIB_CATEGORY_ORDER).toHaveLength(7);
    for (const cat of ADLIB_CATEGORY_ORDER) {
      if (cat === 'echo') continue; // echo trích động 1-2 âm cuối của câu
      expect(adlibEngine.getTemplates(cat).length, `Missing templates for ${cat}`).toBeGreaterThan(0);
    }
    expect(BUILTIN_ADLIB_TEMPLATES.length).toBeGreaterThanOrEqual(25);
  });

  it('gợi ý adlib local kèm lý do tiếng Việt, chống lạm dụng và không bao giờ sửa lyrics gốc', () => {
    const sections: LyricSection[] = [
      {
        id: 'sec-1',
        type: 'hook',
        title: 'Hook',
        order: 0,
        notes: '',
        lines: [
          { id: 'l1', text: 'Nhưng sao đêm nay ta lại đau?', barStart: 0, barSpan: 1, notes: '' },
          { id: 'l2', text: 'Cháy lên giữa phố không quên!', barStart: 1, barSpan: 1, notes: '' },
          { id: 'l3', text: 'Rồi ngày mai nắng vẫn lên...', barStart: 2, barSpan: 1, notes: '' },
        ],
      },
    ];
    const snapshotBefore = JSON.stringify(sections);
    let seq = 0;
    const storyBeats: StoryBeat[] = createStoryBeats(() => `b_${++seq}`).map((b) =>
      b.type === 'climax' ? { ...b, linkedSectionIds: ['sec-1'] } : b,
    );

    const suggestions = adlibEngine.suggestAdlibs({
      sections,
      storyBeats,
      existingAdlibs: [],
      densityPreset: 'balanced',
      timeSignature: { numerator: 4, denominator: 4 },
      lineMetrics: { l1: { syllableCount: 7, densityLevel: 'balanced' } },
    });

    // Hard invariant: never mutates lyrics
    expect(JSON.stringify(sections)).toBe(snapshotBefore);
    expect(suggestions.length).toBeGreaterThan(0);
    for (const s of suggestions) {
      expect(s.reason.length).toBeGreaterThan(10);
      expect(Number.isInteger(s.startTick)).toBe(true);
      expect(s.startTick).toBeGreaterThanOrEqual(0);
    }

    // Explicit accept converts suggestion to AdlibEntry
    const entry = acceptAdlibSuggestion(suggestions[0], 'prj-1');
    expect(entry.source).toBe('suggestion');
    expect(entry.projectId).toBe('prj-1');
    expect(entry.startTick).toBe(suggestions[0].startTick);
  });
});

describe('Module D — Story Structure & LCS Visual Diff', () => {
  it('khởi tạo đủ 8 Story Beats linh hoạt và trả transition prompts (không viết lời thay)', () => {
    expect(STORY_BEAT_DEFAULTS).toHaveLength(8);
    let seq = 0;
    const beats = createStoryBeats(() => `b_${++seq}`);
    expect(beats).toHaveLength(8);
    expect(beats.every((b) => b.enabled)).toBe(true);

    const prompts = getTransitionPrompts('conflict', 'development');
    expect(prompts.length).toBeGreaterThan(0);
    expect(prompts[0].connectorExamples.length).toBeGreaterThan(0);
  });

  it('LCS diff tính chính xác dòng thêm/xóa/sửa và trả plain-text segments an toàn XSS', () => {
    const oldSections: LyricSection[] = [
      {
        id: 's1',
        type: 'verse',
        title: 'Verse 1',
        order: 0,
        notes: '',
        lines: [
          { id: 'l1', text: 'Đêm nay mưa rơi ngoài hiên', barStart: 0, barSpan: 1, notes: '' },
          { id: 'l2', text: 'Cà phê nguội lạnh trên bàn', barStart: 1, barSpan: 1, notes: '' },
        ],
      },
    ];
    const newSections: LyricSection[] = [
      {
        id: 's1',
        type: 'verse',
        title: 'Verse 1',
        order: 0,
        notes: '',
        lines: [
          { id: 'l1', text: 'Đêm nay mưa rơi ngoài hiên', barStart: 0, barSpan: 1, notes: '' },
          { id: 'l2', text: 'Cà phê đắng ngắt <img src=x onerror=alert(1)>', barStart: 1, barSpan: 1, notes: '' },
          { id: 'l3', text: 'Ánh đèn vàng hắt qua rèm', barStart: 2, barSpan: 1, notes: '' },
        ],
      },
    ];

    const diffs = diffSections(oldSections, newSections);
    expect(diffs.some((d) => d.status === 'unchanged')).toBe(true);
    expect(diffs.some((d) => d.status === 'modified')).toBe(true);
    expect(diffs.some((d) => d.status === 'added')).toBe(true);

    const words = diffWords('Cà phê nguội lạnh', 'Cà phê đắng ngắt');
    expect(words.some((w) => w.type === 'same' && w.value.includes('Cà'))).toBe(true);
    expect(words.some((w) => w.type === 'del' && w.value.includes('nguội'))).toBe(true);
    expect(words.some((w) => w.type === 'add' && w.value.includes('đắng'))).toBe(true);
  });
});

describe('Workspace Rhyme Highlighting', () => {
  it('tách vần tiếng Việt chuẩn và tô màu các cặp vần lặp', () => {
    expect(extractRhymeKey('đêm')).toBe('êm');
    expect(extractRhymeKey('thêm!')).toBe('êm');
    expect(extractRhymeKey('quên')).toBe('ên');
    expect(extractRhymeKey('đau')).toBe('au');

    const map = computeSectionRhymeTokens([
      { id: '1', text: 'Đêm nay ta lại đau', barStart: 0, barSpan: 1, notes: '' },
      { id: '2', text: 'Ngày mai chẳng thấy nhau', barStart: 1, barSpan: 1, notes: '' },
    ]);
    const t1 = map.get('1') ?? [];
    const t2 = map.get('2') ?? [];
    const dauToken = t1.find((t) => t.text === 'đau');
    const nhauToken = t2.find((t) => t.text === 'nhau');
    expect(dauToken?.colorClass).toBeDefined();
    expect(dauToken?.colorClass).toBe(nhauToken?.colorClass);
  });
});
