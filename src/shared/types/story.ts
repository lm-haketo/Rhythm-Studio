// Module D — Storytelling Workspace (#8), đã chỉnh theo chuẩn tick/NFC đã chốt.
export type SectionType =
  | 'intro'
  | 'verse'
  | 'pre_hook'
  | 'hook'
  | 'bridge'
  | 'outro'
  | 'skit';

export type StoryBeatType =
  | 'opening'
  | 'character'
  | 'context'
  | 'conflict'
  | 'development'
  | 'turning_point'
  | 'climax'
  | 'resolution'
  | 'custom';

export interface StoryBeat {
  id: string;
  type: StoryBeatType;
  label: string;
  description: string;
  enabled: boolean;
  order: number;
  promptNote: string;
  moodTag?: string;
  linkedSectionIds: string[];
}

export interface LyricLine {
  id: string;
  text: string;
  /** 0-based. */
  barStart: number;
  /** Mặc định 1; cho phép 0.5 / 2 / N. */
  barSpan: number;
  notes: string;
  isPinned?: boolean;
  isPausedAfter?: boolean;
}

export interface LyricSection {
  id: string;
  type: SectionType;
  title: string;
  order: number;
  notes: string;
  takeLabel?: string;
  activeTakeId?: string;
  isCollapsed?: boolean;
  lines: LyricLine[];
}

/** charStart/charEnd: UTF-16 index trên chuỗi NFC của dòng. */
export interface SelectionContext {
  sectionId: string;
  lineId: string;
  selectedText: string;
  charStart: number;
  charEnd: number;
  storyBeatType?: StoryBeatType;
}

export interface TransitionPrompt {
  id: string;
  fromBeat: StoryBeatType;
  toBeat?: StoryBeatType;
  prompt: string;
  connectorExamples: string[];
}

export interface LineDiffItem {
  status: 'unchanged' | 'added' | 'removed' | 'modified';
  sectionTitle: string;
  oldLine?: string;
  newLine?: string;
  wordDiffs?: Array<{ type: 'same' | 'add' | 'del'; value: string }>;
}
