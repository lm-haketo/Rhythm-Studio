// Schema dữ liệu thống nhất: IndexedDB, localStorage, backup/export.
import type { AudioAssetMeta, BeatGridConfig, FlowSession } from './flow';
import type { AdlibEntry, AdlibDensityPreset } from './adlib';
import type { Dialect, LexiconEntry, RhymeBankGroup } from './phonology';
import type { LyricSection, StoryBeat } from './story';

export const SCHEMA_VERSION = 1;
export const DB_NAME = 'RhythmStudioDB';
export const DB_VERSION = 1;

export type StemRole = 'beat' | 'drums' | 'bass' | 'melody' | 'vocal' | 'fx' | 'other';

export interface StemTrackMeta {
  id: string;
  label: string;
  role: StemRole;
  audioBlobId: string;
  sha256: string;
  fileName: string;
  durationSec: number;
  volume: number;
  muted: boolean;
  solo: boolean;
  offsetMs: number;
}

export interface KeyVariantPreset {
  id: string;
  label: string;
  key: string;
  note?: string;
}

export interface ProjectRecord {
  id: string;
  schemaVersion: number;
  title: string;
  theme: string;
  mood: string;
  dialect: Dialect;
  createdAt: number;
  updatedAt: number;
  /** Nguồn sự thật DUY NHẤT của BPM / nhịp / offset / loop. */
  beatGrid: BeatGridConfig;
  /** Nguồn sự thật DUY NHẤT của beat đang gắn với project (id trong store audioBlobs). */
  audioAssetId?: string;
  musicalKey?: string;
  stems?: StemTrackMeta[];
  keyVariants?: KeyVariantPreset[];
  /** Trạng thái công khai trên Cộng đồng (không bao gồm Audio Blob). */
  isPublic?: boolean;
  /** Liên kết bản demo công khai (chỉ chấp nhận https://). */
  demoUrl?: string;
  storyEnabled: boolean;
  storyBeats: StoryBeat[];
  sections: LyricSection[];
  flowSessions: FlowSession[];
  adlibs: AdlibEntry[];
  notes: string;
}

export interface PublicProjectRecord {
  id: string;
  ownerUid: string;
  ownerName: string;
  title: string;
  theme: string;
  mood: string;
  dialect: Dialect;
  musicalKey?: string;
  demoUrl?: string;
  beatGrid: BeatGridConfig;
  sections: LyricSection[];
  adlibs: AdlibEntry[];
  notes: string;
  updatedAt: number;
  publishedAt: number;
}

export interface AudioBlobRecord {
  id: string;
  meta: AudioAssetMeta;
  blob: Blob;
}

export type VersionKind = 'manual' | 'auto' | 'pre_restore';

export interface VersionSnapshot {
  id: string;
  projectId: string;
  kind: VersionKind;
  label: string;
  note?: string;
  branchLabel?: string;
  createdAt: number;
  payload: {
    sections: LyricSection[];
    storyBeats: StoryBeat[];
    adlibs: AdlibEntry[];
    // Tuyệt đối KHÔNG chứa Audio Blob.
  };
  stats: {
    lineCount: number;
    sectionCount: number;
    adlibCount: number;
    charCount: number;
  };
}

export type AppView =
  | 'dashboard'
  | 'projects'
  | 'workspace'
  | 'chord-studio'
  | 'rhyme-finder'
  | 'flow-lab'
  | 'adlib-studio'
  | 'community'
  | 'profile'
  | 'settings';

export type RightPanelTab = 'rhyme-suggestions' | 'word-analysis' | 'rhyme-bank' | 'contextual';
export type RhymeOverlayMode = 'all' | 'end' | 'multi' | 'off';
export type ThemeMode = 'dark' | 'light';
export type ExperienceMode = 'beginner' | 'pro';

/** localStorage key `rs_prefs_v1`. */
export interface UserPrefs {
  theme: ThemeMode;
  experienceMode?: ExperienceMode;
  sidebarCollapsed: boolean;
  rightPanelCollapsed: boolean;
  activeRightTab: RightPanelTab;
  defaultDialect: Dialect;
  metronomeEnabled: boolean;
  metronomeVolume: number;
  metronomeSubdivisionClick: boolean;
  adlibDensityPreset: AdlibDensityPreset;
  editorFontSize: number;
  stageFontSize?: number;
  stageSplitColumn?: boolean;
  rhymeOverlayMode: RhymeOverlayMode;
  lastProjectId: string | null;
  reduceMotion: boolean;
}

export interface BackupFileBase {
  app: 'rhythm-studio';
  schemaVersion: number;
  exportedAt: number;
}

export interface AudioManifestEntry {
  meta: AudioAssetMeta;
  /** Backup không nhúng audio — người dùng chọn lại file khớp sha256. */
  embedded: false;
}

export interface ProjectExportFile extends BackupFileBase {
  kind: 'project';
  project: ProjectRecord;
  rhymeBanks: RhymeBankGroup[];
  versions: VersionSnapshot[];
  audioManifest: AudioManifestEntry[];
}

export interface FullBackupFile extends BackupFileBase {
  kind: 'backup';
  projects: ProjectRecord[];
  customLexicon: LexiconEntry[];
  rhymeBanks: RhymeBankGroup[];
  adlibLibrary: import('./adlib').AdlibTemplate[];
  versions: VersionSnapshot[];
  prefs: UserPrefs;
  audioManifest: AudioManifestEntry[];
}

export interface LyricsTxtOptions {
  includeSectionHeaders: boolean;
  includeBarNumbers: boolean;
  includeNotes: boolean;
  includeAdlibs: boolean;
}
