// Giá trị mặc định & factory dùng chung (thuần hàm).
import { createDefaultBeatGrid } from './timing';
import { uid } from './unicode';
import type { Dialect } from './types/phonology';
import type { LyricLine, LyricSection, SectionType, StoryBeat } from './types/story';
import type { ProjectRecord, UserPrefs, VersionSnapshot } from './types/project';
import { SCHEMA_VERSION } from './types/project';

export const MOODS = [
  'Tự sự',
  'Phản ánh',
  'Chữa lành',
  'Hoài niệm',
  'Chiến đấu',
  'Tình yêu',
  'Hy vọng',
  'Tự do',
] as const;

export const DIALECT_LABEL: Record<Dialect, string> = {
  north: 'Miền Bắc',
  central: 'Miền Trung',
  south: 'Miền Nam',
};

export const SECTION_LABEL: Record<SectionType, string> = {
  intro: 'Intro',
  verse: 'Verse',
  pre_hook: 'Pre-hook',
  hook: 'Hook',
  bridge: 'Bridge',
  outro: 'Outro',
  skit: 'Skit',
};

export const DEFAULT_PREFS: UserPrefs = {
  theme: 'dark',
  sidebarCollapsed: false,
  rightPanelCollapsed: true,
  activeRightTab: 'rhyme-suggestions',
  defaultDialect: 'north',
  metronomeEnabled: false,
  metronomeVolume: 0.7,
  metronomeSubdivisionClick: false,
  adlibDensityPreset: 'balanced',
  editorFontSize: 17,
  rhymeOverlayMode: 'all',
  lastProjectId: null,
  reduceMotion: false,
};

const STORY_BEAT_DEFS: Array<[StoryBeat['type'], string, string]> = [
  ['opening', 'Mở đầu', 'Móc câu, khung cảnh đầu tiên.'],
  ['character', 'Nhân vật', 'Giới thiệu cái tôi / đối tượng của câu chuyện.'],
  ['context', 'Bối cảnh', 'Thời gian, không gian, đời sống xung quanh.'],
  ['conflict', 'Xung đột', 'Mâu thuẫn, biến cố, nỗi đau.'],
  ['development', 'Phát triển', 'Hệ quả, đào sâu nội tâm.'],
  ['turning_point', 'Bước ngoặt', 'Nhận thức mới, điểm rẽ.'],
  ['climax', 'Cao trào', 'Đỉnh cảm xúc, thông điệp mạnh nhất.'],
  ['resolution', 'Kết / Giải tỏa', 'Dư âm, câu hỏi mở hoặc bài học.'],
];

/** Bộ khung 8 phần tham khảo — người dùng có thể tắt/đổi tên/đổi thứ tự/xóa. */
export function createDefaultStoryBeats(): StoryBeat[] {
  return STORY_BEAT_DEFS.map(([type, label, description], i) => ({
    id: uid('beat'),
    type,
    label,
    description,
    enabled: true,
    order: i,
    promptNote: '',
    linkedSectionIds: [],
  }));
}

export function createLine(text = '', barStart = 0): LyricLine {
  return { id: uid('line'), text, barStart, barSpan: 1, notes: '' };
}

export function createSection(type: SectionType, order: number, title?: string): LyricSection {
  return {
    id: uid('sec'),
    type,
    title: title ?? SECTION_LABEL[type],
    order,
    notes: '',
    lines: [createLine('', 0)],
  };
}

export interface NewProjectInput {
  title: string;
  theme?: string;
  mood?: string;
  dialect: Dialect;
  bpm?: number;
  numerator?: 2 | 3 | 4 | 6;
  denominator?: 4 | 8;
  storyEnabled?: boolean;
}

export function createProjectRecord(input: NewProjectInput): ProjectRecord {
  const now = Date.now();
  const grid = createDefaultBeatGrid();
  if (input.bpm) grid.bpm = input.bpm;
  if (input.numerator && input.denominator) {
    grid.timeSignature = { numerator: input.numerator, denominator: input.denominator };
    if (input.numerator === 6 && input.denominator === 8) grid.bpmBasis = 'dotted-quarter';
  }
  const storyEnabled = input.storyEnabled ?? true;
  return {
    id: uid('prj'),
    schemaVersion: SCHEMA_VERSION,
    title: input.title.trim() || 'Bài chưa đặt tên',
    theme: input.theme?.trim() ?? '',
    mood: input.mood ?? '',
    dialect: input.dialect,
    createdAt: now,
    updatedAt: now,
    beatGrid: grid,
    storyEnabled,
    storyBeats: storyEnabled ? createDefaultStoryBeats() : [],
    sections: [createSection('verse', 0, 'Verse 1'), createSection('hook', 1, 'Hook')],
    flowSessions: [],
    adlibs: [],
    notes: '',
  };
}

export function computeSnapshotStats(payload: VersionSnapshot['payload']): VersionSnapshot['stats'] {
  let lineCount = 0;
  let charCount = 0;
  for (const s of payload.sections) {
    lineCount += s.lines.length;
    for (const l of s.lines) charCount += l.text.length;
  }
  return {
    lineCount,
    sectionCount: payload.sections.length,
    adlibCount: payload.adlibs.length,
    charCount,
  };
}
