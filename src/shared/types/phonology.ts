// Module A — Contract do `phonology` đề xuất (#11), chốt bởi ux-architect.
// Mọi offset ký tự là UTF-16 code-unit index trên chuỗi đã chuẩn hóa NFC.

export type Dialect = 'north' | 'central' | 'south';
export type Tone = 'ngang' | 'huyen' | 'sac' | 'hoi' | 'nga' | 'nang';
export type ToneGroup = 'bang' | 'trac';
export type CodaClass = 'open' | 'semivowel' | 'nasal' | 'stop';

export interface SyllableComponents {
  onset: string;
  glide: '' | 'w';
  nucleus: string;
  coda: string;
  codaClass: CodaClass;
  tone: Tone;
  toneGroup: ToneGroup;
  isChecked: boolean;
}

export interface SyllableAnalysis {
  raw: string;
  normalized: string;
  isValidVietnamese: boolean;
  orthographic: SyllableComponents;
  phonemic: Record<Dialect, SyllableComponents>;
  rhymeFamilyId: Record<Dialect, string>;
}

export type PhoneticRhymeType = 'perfect' | 'near' | 'slant' | 'assonance' | 'consonance';
export type StructuralRhymeType = 'end' | 'internal' | 'chain' | 'multisyllabic';
export type RhymeType = PhoneticRhymeType | StructuralRhymeType;

export interface RhymeSearchFilter {
  dialect: Dialect;
  syllableCount?: 1 | 2 | 3 | 4 | 'any';
  toneFilter?: Tone | ToneGroup | 'match_input' | 'match_group' | 'any';
  rhymeTypes?: RhymeType[];
  domains?: string[];
  moods?: string[];
  minScore?: number;
  excludeIdentical?: boolean;
  limit?: number;
}

export interface RhymeMatchResult {
  entryId: string;
  text: string;
  syllableCount: number;
  syllables: SyllableAnalysis[];
  rhymeTypes: RhymeType[];
  primaryType: PhoneticRhymeType;
  phoneticScore: number;
  orthographicScore: number;
  isIdentical: boolean;
  isNaturalPhrase: boolean;
  explanationVi: string;
  meaning?: string;
  usageHint?: string;
  domains: string[];
  moods: string[];
  source: 'builtin' | 'user';
}

export interface TokenSpan {
  lineId: string;
  tokenIndex: number;
  charStart: number;
  charEnd: number;
  text: string;
  analysis: SyllableAnalysis;
}

export interface RhymeCluster {
  clusterId: string;
  /** 0..7 — index vào bảng màu vần (xem shared/tokens.ts). */
  colorSlot: number;
  rhymeFamilyId: string;
  type: StructuralRhymeType;
  quality: PhoneticRhymeType;
  avgScore: number;
  spans: TokenSpan[];
}

export interface LyricsRhymeAnalysis {
  dialect: Dialect;
  clusters: RhymeCluster[];
  lineTokens: Record<string, TokenSpan[]>;
}

export interface LexiconEntry {
  id: string;
  text: string;
  normalizedText: string;
  syllableCount: number;
  pos?: string;
  meaning?: string;
  usageHint?: string;
  domains: string[];
  moods: string[];
  synonyms?: string[];
  frequencyRank: 1 | 2 | 3 | 4 | 5;
  source: 'builtin' | 'user';
  createdAt?: number;
}

export interface LexiconCoverageStats {
  builtinCount: number;
  userCount: number;
  bySyllableCount: Record<number, number>;
  licenseNotice: string;
  schemaVersion: string;
}

export interface RhymeBankItem {
  id: string;
  text: string;
  rhymeTypes: RhymeType[];
  phoneticScore: number;
  note?: string;
  linkedLineId?: string;
  addedAt: number;
}

export interface RhymeBankGroup {
  id: string;
  /** null = kho vần dùng chung (global). */
  projectId: string | null;
  title: string;
  anchorWord: string;
  dialect: Dialect;
  items: RhymeBankItem[];
  updatedAt: number;
}

export interface IPhonologyEngine {
  analyzeSyllable(word: string): SyllableAnalysis;
  analyzePhrase(phrase: string): SyllableAnalysis[];
  compareSyllables(
    a: SyllableAnalysis,
    b: SyllableAnalysis,
    dialect: Dialect,
  ): {
    phoneticScore: number;
    orthographicScore: number;
    primaryType: PhoneticRhymeType;
    explanationVi: string;
    isIdentical: boolean;
  };
}

export interface IRhymeEngine {
  init(dialect: Dialect): Promise<LexiconCoverageStats>;
  findRhymes(input: string, filter: RhymeSearchFilter): Promise<RhymeMatchResult[]>;
  findSynonyms(input: string): Promise<LexiconEntry[]>;
  analyzeLyrics(
    lines: Array<{ id: string; text: string }>,
    dialect: Dialect,
  ): Promise<LyricsRhymeAnalysis>;
  /** Engine tự ghi IndexedDB qua LexiconStorePort. */
  addUserEntry(
    entry: Omit<LexiconEntry, 'id' | 'normalizedText' | 'syllableCount' | 'source'>,
  ): Promise<LexiconEntry>;
  removeUserEntry(id: string): Promise<void>;
  /** Giải phóng Worker. */
  dispose(): void;
}
