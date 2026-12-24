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
  experienceMode: 'beginner',
  sidebarCollapsed: false,
  rightPanelCollapsed: true,
  activeRightTab: 'rhyme-suggestions',
  defaultDialect: 'north',
  metronomeEnabled: false,
  metronomeVolume: 0.7,
  metronomeSubdivisionClick: false,
  adlibDensityPreset: 'balanced',
  editorFontSize: 17,
  stageFontSize: 24,
  stageSplitColumn: true,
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
  templateId?: string;
}

export interface StarterTemplate {
  id: string;
  name: string;
  styleTag: string;
  description: string;
  bpm: number;
  dialect: Dialect;
  mood: string;
  theme: string;
  sections: Array<{
    type: SectionType;
    title: string;
    lines: string[];
  }>;
}

export const STARTER_TEMPLATES: StarterTemplate[] = [
  {
    id: 'boom-bap',
    name: 'Boom Bap Oldschool',
    styleTag: '90 BPM · Cổ điển',
    description: 'Nhịp trống chắc, khoảng thở rộng cho câu từ tự sự và vần đôi.',
    bpm: 90,
    dialect: 'north',
    mood: 'Hoài niệm',
    theme: 'Ký ức phố cũ và những đêm viết lời dưới ánh đèn vàng.',
    sections: [
      {
        type: 'verse',
        title: 'Verse 1',
        lines: [
          'Đèn đường hắt bóng qua ô cửa sổ đêm nay,',
          'Trang giấy trắng vẫn nằm im chờ mực chảy đầy tay.',
          'Từ những ngày đầu tập viết từng câu rap còn ngây,',
          'Giờ nhìn lại chặng đường dài vẫn giữ lửa chẳng đổi thay.',
        ],
      },
      {
        type: 'hook',
        title: 'Hook',
        lines: [
          'Nhịp trống vẫn vang lên giữa lòng thành phố ngủ yên,',
          'Giữ chất riêng trong từng vần, không để mình bị lãng quên.',
        ],
      },
    ],
  },
  {
    id: 'trap-modern',
    name: 'Trap Hiện đại',
    styleTag: '140 BPM · Năng lượng',
    description: 'Hi-hat dồn dập, phù hợp flow biến tốc, triplet và adlib dày.',
    bpm: 140,
    dialect: 'south',
    mood: 'Chiến đấu',
    theme: 'Vượt giới hạn bản thân, bứt phá từ con số không.',
    sections: [
      {
        type: 'verse',
        title: 'Verse 1',
        lines: [
          'Bước vào phòng thu khi thành phố vừa lên đèn,',
          'Không cần nói nhiều, để âm nhạc tự chứng minh tên.',
          'Từng nhịp 808 rung chuyển cả không gian đêm,',
          'Chạy hết tốc lực, không một giây nào bước chậm thêm.',
        ],
      },
      {
        type: 'hook',
        title: 'Hook',
        lines: [
          'Lên nhịp thật căng, giữ vững phong độ trên từng bar,',
          'Từ góc phố nhỏ vươn mình đi ra thật xa.',
        ],
      },
    ],
  },
  {
    id: 'melodic-lofi',
    name: 'Melodic / Lo-fi Storytelling',
    styleTag: '82 BPM · Tự sự',
    description: 'Tiết tấu chậm rãi, giàu cảm xúc, dễ lồng ghép câu chuyện 8 phần.',
    bpm: 82,
    dialect: 'north',
    mood: 'Chữa lành',
    theme: 'Những cuộc gọi muộn và bình yên sau giông bão.',
    sections: [
      {
        type: 'verse',
        title: 'Verse 1',
        lines: [
          'Mưa rơi nhẹ bên hiên nhà làm dịu đi những âu lo,',
          'Mở lại cuốn sổ cũ thấy bao điều mình từng đắn đo.',
          'Có những ngày mệt nhoài chỉ muốn tắt hết chuông reo,',
          'Nghe một đoạn beat êm để lòng mình nhẹ tênh theo.',
        ],
      },
      {
        type: 'hook',
        title: 'Hook',
        lines: [
          'Chậm lại một nhịp thôi, nghe tim mình đang nói gì,',
          'Mọi vết xước rồi sẽ qua, cứ bước tiếp đừng nghĩ suy.',
        ],
      },
    ],
  },
  {
    id: 'drill-energy',
    name: 'Drill Năng lượng',
    styleTag: '142 BPM · Sắc bén',
    description: 'Bass trượt đặc trưng, nhấn nhá câu chữ dứt khoát và uy lực.',
    bpm: 142,
    dialect: 'south',
    mood: 'Chiến đấu',
    theme: 'Bản lĩnh đường phố và sự tập trung tuyệt đối.',
    sections: [
      {
        type: 'verse',
        title: 'Verse 1',
        lines: [
          'Ánh mắt sắc lạnh nhìn thẳng vào mục tiêu phía trước,',
          'Mỗi bước chân đi qua đều tính toán từng nước.',
          'Không có chỗ cho do dự khi tiếng bass vừa cất lên,',
          'Ghim chặt từng vần, đánh dấu rõ ràng một cái tên.',
        ],
      },
      {
        type: 'hook',
        title: 'Hook',
        lines: [
          'Giữ chắc tay lái giữa những khúc cua gắt nhất,',
          'Lời nói đi đôi với làm, từng câu chữ đều là thật.',
        ],
      },
    ],
  },
  {
    id: 'freestyle-cypher',
    name: 'Freestyle / Battle Cypher',
    styleTag: '95 BPM · Cypher',
    description: 'Nhịp vừa vặn để luyện punchline, đảo vần và ứng biến trực tiếp.',
    bpm: 95,
    dialect: 'central',
    mood: 'Tự do',
    theme: 'Vòng tròn cypher, chơi chữ và năng lượng sân khấu.',
    sections: [
      {
        type: 'verse',
        title: 'Verse 1',
        lines: [
          'Cầm mic bước vào vòng tròn không cần kịch bản sẵn,',
          'Nghe tiếng trống đập là đầu óc tự động bắt vần.',
          'Câu chữ bay ra như pháo hoa giữa đêm hội,',
          'Chơi chữ đa nghĩa khiến cả khán phòng phải ồ lên vội.',
        ],
      },
      {
        type: 'hook',
        title: 'Hook',
        lines: [
          'Chuyền mic qua tay, giữ vòng cypher luôn cháy,',
          'Ai cũng có câu chuyện riêng để kể ngay lúc này.',
        ],
      },
    ],
  },
];

export function createProjectRecord(input: NewProjectInput): ProjectRecord {
  const now = Date.now();
  const template = input.templateId
    ? STARTER_TEMPLATES.find((t) => t.id === input.templateId)
    : undefined;
  const grid = createDefaultBeatGrid();
  const bpm = input.bpm ?? template?.bpm;
  if (bpm) grid.bpm = bpm;
  if (input.numerator && input.denominator) {
    grid.timeSignature = { numerator: input.numerator, denominator: input.denominator };
    if (input.numerator === 6 && input.denominator === 8) grid.bpmBasis = 'dotted-quarter';
  }
  const storyEnabled = input.storyEnabled ?? true;
  const sections: LyricSection[] = template
    ? template.sections.map((sec, idx) => ({
        id: uid('sec'),
        type: sec.type,
        title: sec.title,
        order: idx,
        notes: '',
        lines: sec.lines.map((lineText, lineIdx) => createLine(lineText, lineIdx)),
      }))
    : [createSection('verse', 0, 'Verse 1'), createSection('hook', 1, 'Hook')];

  return {
    id: uid('prj'),
    schemaVersion: SCHEMA_VERSION,
    title: input.title.trim() || template?.name || 'Bài chưa đặt tên',
    theme: input.theme?.trim() ?? template?.theme ?? '',
    mood: input.mood ?? template?.mood ?? '',
    dialect: input.dialect ?? template?.dialect ?? 'north',
    createdAt: now,
    updatedAt: now,
    beatGrid: grid,
    storyEnabled,
    storyBeats: storyEnabled ? createDefaultStoryBeats() : [],
    sections,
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
