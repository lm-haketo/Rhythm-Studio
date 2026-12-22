// Module C — Adlib Studio (#8) với tọa độ tick chuẩn (#9, #10).
import type { DensityLevel, TimeSignature } from './flow';
import type { LyricSection, StoryBeat } from './story';

export type AdlibCategory =
  | 'hype'
  | 'echo'
  | 'response'
  | 'emphasis'
  | 'background'
  | 'atmospheric'
  | 'breath_pause';

export type AdlibRelativePosition = 'before' | 'inside' | 'after';
export type AdlibDensityPreset = 'minimal' | 'balanced' | 'energetic';

export interface AdlibTemplate {
  id: string;
  text: string;
  category: AdlibCategory;
  language: 'vi' | 'en' | 'symbol';
  defaultPosition: AdlibRelativePosition;
  tags: string[];
  notes?: string;
  isBuiltIn: boolean;
  usageCount: number;
  createdAt: number;
}

export interface AdlibEntry {
  id: string;
  projectId: string;
  sectionId: string;
  lineId: string;
  text: string;
  category: AdlibCategory;
  relativePosition: AdlibRelativePosition;
  anchorSyllableIndex?: number;
  /** Tick nguyên, PPQ = 96, 0-based tính từ đầu bài. */
  startTick: number;
  durationTicks: number;
  followLine: boolean;
  intensity: 1 | 2 | 3;
  note?: string;
  source: 'manual' | 'suggestion' | 'library';
  createdAt: number;
  updatedAt: number;
}

export interface AdlibSuggestion {
  id: string;
  sectionId: string;
  lineId: string;
  suggestedText: string;
  category: AdlibCategory;
  relativePosition: AdlibRelativePosition;
  startTick: number;
  durationTicks: number;
  reason: string;
  triggerSignals: Array<'section_role' | 'punctuation' | 'keyword' | 'density' | 'pause' | 'echo_ending'>;
  confidence: number;
}

export interface AdlibSuggestionInput {
  sections: LyricSection[];
  storyBeats: StoryBeat[];
  existingAdlibs: AdlibEntry[];
  densityPreset: AdlibDensityPreset;
  timeSignature: TimeSignature;
  lineMetrics?: Record<string, { syllableCount: number; densityLevel: DensityLevel }>;
}

export interface AdlibEngineContract {
  suggestAdlibs(input: AdlibSuggestionInput): AdlibSuggestion[];
  getTemplates(category?: AdlibCategory): AdlibTemplate[];
}
