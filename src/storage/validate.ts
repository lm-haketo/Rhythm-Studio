// Validate & làm sạch dữ liệu từ bên ngoài (JSON import/backup). Cách làm: DỰNG LẠI đối tượng từ các trường
// đã biết, ép kiểu & giới hạn — không bao giờ sao chép nguyên đối tượng thô → chặn Prototype Pollution / trường lạ.
import { LIMITS } from '../shared/limits';
import { createDefaultBeatGrid, clampBpm } from '../shared/timing';
import { nfc } from '../shared/unicode';
import { SCHEMA_VERSION } from '../shared/types/project';
import type {
  AudioManifestEntry,
  FullBackupFile,
  KeyVariantPreset,
  ProjectExportFile,
  ProjectRecord,
  PublicProjectRecord,
  StemRole,
  StemTrackMeta,
  VersionSnapshot,
} from '../shared/types/project';
import type { AdlibCategory, AdlibEntry, AdlibTemplate } from '../shared/types/adlib';
import type { Dialect, LexiconEntry, RhymeBankGroup, RhymeType } from '../shared/types/phonology';
import type {
  AudioAssetMeta,
  BeatGridConfig,
  FlowRest,
  FlowSession,
  FlowToken,
  FlowVariation,
  Subdivision,
} from '../shared/types/flow';
import type { LyricLine, LyricSection, SectionType, StoryBeat, StoryBeatType } from '../shared/types/story';
import { sanitizePrefs } from './prefs';

export class ImportError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ImportError';
  }
}

const BAD_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

/** Parse JSON với reviver loại bỏ key nguy hiểm + giới hạn kích thước. */
export function parseJsonSafe(text: string): unknown {
  if (text.length > LIMITS.JSON_IMPORT_MAX_BYTES) {
    throw new ImportError(`Tệp quá lớn (tối đa ${LIMITS.JSON_IMPORT_MAX_BYTES / 1024 / 1024} MB).`);
  }
  try {
    return JSON.parse(text, (key, value) => (BAD_KEYS.has(key) ? undefined : value));
  } catch {
    throw new ImportError('Tệp không phải JSON hợp lệ.');
  }
}

// ───────────── helpers ép kiểu ─────────────
type Rec = Record<string, unknown>;
const isRec = (v: unknown): v is Rec => typeof v === 'object' && v !== null && !Array.isArray(v);
const str = (v: unknown, max: number = LIMITS.MAX_STRING, fb = ''): string =>
  typeof v === 'string' ? nfc(v).slice(0, max) : fb;
export function safeHttpsUrl(v: unknown): string | undefined {
  if (typeof v !== 'string') return undefined;
  const trimmed = v.trim();
  if (!trimmed || trimmed.length > 300) return undefined;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:') return undefined;
    const normalized = parsed.toString();
    return normalized.length <= 300 ? normalized : undefined;
  } catch {
    return undefined;
  }
}
const num = (v: unknown, min: number, max: number, fb: number): number =>
  typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : fb;
const int = (v: unknown, min: number, max: number, fb: number): number => Math.round(num(v, min, max, fb));
const bool = (v: unknown, fb = false): boolean => (typeof v === 'boolean' ? v : fb);
const oneOf = <T extends string>(v: unknown, allowed: readonly T[], fb: T): T =>
  typeof v === 'string' && (allowed as readonly string[]).includes(v) ? (v as T) : fb;
const arr = (v: unknown, max: number): unknown[] => (Array.isArray(v) ? v.slice(0, max) : []);
const SAFE_ID_RE = /^[A-Za-z0-9_-]{1,120}$/;
const id = (v: unknown): string => {
  const s = str(v, 120);
  if (!s || !SAFE_ID_RE.test(s)) {
    throw new ImportError('Mã định danh (id) không hợp lệ trong dữ liệu.');
  }
  return s;
};
const TICK_MAX = 384 * 5000;

const DIALECTS = ['north', 'central', 'south'] as const;
const SECTION_TYPES = ['intro', 'verse', 'pre_hook', 'hook', 'bridge', 'outro', 'skit'] as const;
const BEAT_TYPES = ['opening', 'character', 'context', 'conflict', 'development', 'turning_point', 'climax', 'resolution', 'custom'] as const;
const ADLIB_CATS = ['hype', 'echo', 'response', 'emphasis', 'background', 'atmospheric', 'breath_pause'] as const;
const SUBS = ['1/4', '1/8', '1/16', '1/8T'] as const;
const RHYME_TYPES = ['perfect', 'near', 'slant', 'assonance', 'consonance', 'end', 'internal', 'chain', 'multisyllabic'] as const;
const STEM_ROLES = ['beat', 'drums', 'bass', 'melody', 'vocal', 'fx', 'other'] as const;

export function parseBeatGrid(raw: unknown): BeatGridConfig {
  const d = createDefaultBeatGrid();
  if (!isRec(raw)) return d;
  const ts = isRec(raw.timeSignature) ? raw.timeSignature : {};
  const numerator = oneOf(String(ts.numerator), ['2', '3', '4', '6'] as const, '4');
  const denominator = oneOf(String(ts.denominator), ['4', '8'] as const, '4');
  return {
    bpm: clampBpm(num(raw.bpm, 60, 200, d.bpm)),
    bpmBasis: oneOf(raw.bpmBasis, ['quarter', 'dotted-quarter'] as const, 'quarter'),
    timeSignature: { numerator: Number(numerator) as 2 | 3 | 4 | 6, denominator: Number(denominator) as 4 | 8 },
    subdivision: oneOf<Subdivision>(raw.subdivision, SUBS, '1/8'),
    beatOffsetSec: num(raw.beatOffsetSec, -30, 120, 0),
    playbackRate: num(raw.playbackRate, 0.5, 2, 1),
    preservePitch: bool(raw.preservePitch, true),
    loopEnabled: bool(raw.loopEnabled),
    loopStartTick: int(raw.loopStartTick, 0, TICK_MAX, 0),
    loopEndTick: int(raw.loopEndTick, 0, TICK_MAX, 0),
  };
}

function parseLine(raw: unknown): LyricLine {
  const r = isRec(raw) ? raw : {};
  return {
    id: id(r.id),
    text: str(r.text, LIMITS.MAX_LINE_CHARS),
    barStart: num(r.barStart, 0, 5000, 0),
    barSpan: num(r.barSpan, 0.25, 64, 1),
    notes: str(r.notes, 2000),
    isPinned: r.isPinned === true ? true : undefined,
    isPausedAfter: r.isPausedAfter === true ? true : undefined,
  };
}

function parseSection(raw: unknown, i: number): LyricSection {
  const r = isRec(raw) ? raw : {};
  return {
    id: id(r.id),
    type: oneOf<SectionType>(r.type, SECTION_TYPES, 'verse'),
    title: str(r.title, 120, `Phần ${i + 1}`),
    order: int(r.order, 0, 10000, i),
    notes: str(r.notes, 4000),
    takeLabel: r.takeLabel ? str(r.takeLabel, 120) : undefined,
    activeTakeId: r.activeTakeId ? str(r.activeTakeId, 120) : undefined,
    isCollapsed: r.isCollapsed === true ? true : undefined,
    lines: arr(r.lines, LIMITS.MAX_LINES_PER_SECTION).map(parseLine),
  };
}

function parseBeat(raw: unknown, i: number): StoryBeat {
  const r = isRec(raw) ? raw : {};
  return {
    id: id(r.id),
    type: oneOf<StoryBeatType>(r.type, BEAT_TYPES, 'custom'),
    label: str(r.label, 120, `Phần ${i + 1}`),
    description: str(r.description, 500),
    enabled: bool(r.enabled, true),
    order: int(r.order, 0, 1000, i),
    promptNote: str(r.promptNote, 4000),
    moodTag: r.moodTag ? str(r.moodTag, 60) : undefined,
    linkedSectionIds: arr(r.linkedSectionIds, 200).map((x) => str(x, 120)).filter(Boolean),
  };
}

function parseAdlib(raw: unknown, projectId: string): AdlibEntry {
  const r = isRec(raw) ? raw : {};
  const now = Date.now();
  return {
    id: id(r.id),
    projectId,
    sectionId: str(r.sectionId, 120),
    lineId: str(r.lineId, 120),
    text: str(r.text, 200),
    category: oneOf<AdlibCategory>(r.category, ADLIB_CATS, 'hype'),
    relativePosition: oneOf(r.relativePosition, ['before', 'inside', 'after'] as const, 'after'),
    anchorSyllableIndex: typeof r.anchorSyllableIndex === 'number' ? int(r.anchorSyllableIndex, 0, 200, 0) : undefined,
    startTick: int(r.startTick, 0, TICK_MAX, 0),
    durationTicks: int(r.durationTicks, 1, 384 * 64, 48),
    followLine: bool(r.followLine, true),
    intensity: int(r.intensity, 1, 3, 2) as 1 | 2 | 3,
    note: r.note ? str(r.note, 1000) : undefined,
    source: oneOf(r.source, ['manual', 'suggestion', 'library'] as const, 'manual'),
    createdAt: num(r.createdAt, 0, 8.64e15, now),
    updatedAt: num(r.updatedAt, 0, 8.64e15, now),
  };
}

function parseToken(raw: unknown): FlowToken {
  const r = isRec(raw) ? raw : {};
  return {
    id: id(r.id),
    syllable: str(r.syllable, 60),
    sourceLineId: r.sourceLineId ? str(r.sourceLineId, 120) : undefined,
    sourceTokenIndex: typeof r.sourceTokenIndex === 'number' ? int(r.sourceTokenIndex, 0, 1000, 0) : undefined,
    startTick: int(r.startTick, 0, TICK_MAX, 0),
    durationTicks: int(r.durationTicks, 1, 384 * 64, 48),
    stress: (int(r.stress, 0, 2, 0) as 0 | 1 | 2),
    isAutoPlaced: bool(r.isAutoPlaced),
    rhymeGroupId: r.rhymeGroupId ? str(r.rhymeGroupId, 120) : undefined,
    note: r.note ? str(r.note, 500) : undefined,
  };
}

function parseRest(raw: unknown): FlowRest {
  const r = isRec(raw) ? raw : {};
  return {
    id: id(r.id),
    startTick: int(r.startTick, 0, TICK_MAX, 0),
    durationTicks: int(r.durationTicks, 1, 384 * 64, 48),
    kind: oneOf(r.kind, ['breath', 'pause', 'beat-drop'] as const, 'pause'),
  };
}

function parseVariation(raw: unknown): FlowVariation {
  const r = isRec(raw) ? raw : {};
  return {
    id: id(r.id),
    name: str(r.name, 120, 'Take'),
    patternId: r.patternId ? oneOf(r.patternId, ['straight', 'double-time', 'half-time', 'syncopated', 'triplet', 'pause-break'] as const, 'straight') : undefined,
    sourceLineIds: arr(r.sourceLineIds, 500).map((x) => str(x, 120)).filter(Boolean),
    tokens: arr(r.tokens, 4000).map(parseToken),
    rests: arr(r.rests, 2000).map(parseRest),
    lyricsOutOfSync: r.lyricsOutOfSync === true ? true : undefined,
    updatedAt: num(r.updatedAt, 0, 8.64e15, Date.now()),
  };
}

function parseFlowSession(raw: unknown, projectId: string): FlowSession {
  const r = isRec(raw) ? raw : {};
  return {
    id: id(r.id),
    projectId,
    sectionId: r.sectionId ? str(r.sectionId, 120) : undefined,
    grid: isRec(r.grid) ? parseBeatGrid(r.grid) : undefined,
    activeVariationId: str(r.activeVariationId, 120),
    variations: arr(r.variations, 50).map(parseVariation),
    audioAssetId: r.audioAssetId ? str(r.audioAssetId, 120) : undefined,
    updatedAt: num(r.updatedAt, 0, 8.64e15, Date.now()),
  };
}

function parseStemTrack(raw: unknown): StemTrackMeta {
  const r = isRec(raw) ? raw : {};
  return {
    id: id(r.id),
    label: str(r.label, 60, 'Stem') || 'Stem',
    role: oneOf<StemRole>(r.role, STEM_ROLES, 'other'),
    audioBlobId: id(r.audioBlobId),
    sha256: str(r.sha256, 128),
    fileName: str(r.fileName, 300),
    durationSec: num(r.durationSec, 0, LIMITS.AUDIO_MAX_DECODE_SEC, 0),
    volume: num(r.volume, 0, 1, 1),
    muted: bool(r.muted, false),
    solo: bool(r.solo, false),
    offsetMs: num(r.offsetMs, -30000, 120000, 0),
  };
}

function parseKeyVariant(raw: unknown): KeyVariantPreset {
  const r = isRec(raw) ? raw : {};
  return {
    id: id(r.id),
    label: str(r.label, 60, 'Biến thể') || 'Biến thể',
    key: str(r.key, LIMITS.MAX_KEY_CHARS),
    note: r.note ? str(r.note, 200) : undefined,
  };
}

export function parseProject(raw: unknown): ProjectRecord {
  if (!isRec(raw)) throw new ImportError('Dự án không hợp lệ.');
  const pid = id(raw.id);
  const now = Date.now();
  return {
    id: pid,
    schemaVersion: SCHEMA_VERSION,
    title: str(raw.title, 200, 'Bài chưa đặt tên') || 'Bài chưa đặt tên',
    theme: str(raw.theme, 500),
    mood: str(raw.mood, 60),
    dialect: oneOf<Dialect>(raw.dialect, DIALECTS, 'north'),
    createdAt: int(raw.createdAt, 0, 8.64e15, now),
    updatedAt: int(raw.updatedAt, 0, 8.64e15, now),
    beatGrid: parseBeatGrid(raw.beatGrid),
    audioAssetId: raw.audioAssetId ? str(raw.audioAssetId, 120) : undefined,
    musicalKey: raw.musicalKey ? str(raw.musicalKey, LIMITS.MAX_KEY_CHARS) || undefined : undefined,
    stems: Array.isArray(raw.stems)
      ? arr(raw.stems, LIMITS.MAX_STEMS_PER_PROJECT).map(parseStemTrack)
      : undefined,
    keyVariants: Array.isArray(raw.keyVariants)
      ? arr(raw.keyVariants, LIMITS.MAX_KEY_VARIANTS).map(parseKeyVariant)
      : undefined,
    isPublic: Boolean(raw.isPublic),
    demoUrl: safeHttpsUrl(raw.demoUrl),
    storyEnabled: bool(raw.storyEnabled, true),
    storyBeats: arr(raw.storyBeats, 40).map(parseBeat),
    sections: arr(raw.sections, LIMITS.MAX_SECTIONS).map(parseSection),
    flowSessions: arr(raw.flowSessions, LIMITS.MAX_FLOW_SESSIONS).map((x) => parseFlowSession(x, pid)),
    adlibs: arr(raw.adlibs, LIMITS.MAX_ADLIBS).map((x) => parseAdlib(x, pid)),
    notes: str(raw.notes, 20000),
  };
}

export function parsePublicProject(raw: unknown): PublicProjectRecord {
  if (!isRec(raw)) throw new ImportError('Dự án công khai không hợp lệ.');
  const pid = id(raw.id);
  const ownerUid = str(raw.ownerUid, 128);
  if (!ownerUid) {
    throw new ImportError('Thiếu ownerUid trong dự án công khai.');
  }
  const now = Date.now();
  const updatedAt = int(raw.updatedAt, 0, 8.64e15, now);
  return {
    id: pid,
    ownerUid,
    ownerName: str(raw.ownerName, 120, 'Nghệ sĩ') || 'Nghệ sĩ',
    title: str(raw.title, 200, 'Bài chưa đặt tên') || 'Bài chưa đặt tên',
    theme: str(raw.theme, 500),
    mood: str(raw.mood, 60),
    dialect: oneOf<Dialect>(raw.dialect, DIALECTS, 'north'),
    musicalKey: raw.musicalKey ? str(raw.musicalKey, LIMITS.MAX_KEY_CHARS) || undefined : undefined,
    demoUrl: safeHttpsUrl(raw.demoUrl),
    beatGrid: parseBeatGrid(raw.beatGrid),
    sections: arr(raw.sections, LIMITS.MAX_SECTIONS).map(parseSection),
    adlibs: arr(raw.adlibs, LIMITS.MAX_ADLIBS).map((x) => parseAdlib(x, pid)),
    notes: str(raw.notes, 20000),
    updatedAt,
    publishedAt: int(raw.publishedAt, 0, 8.64e15, updatedAt),
  };
}

export function parseVersion(raw: unknown): VersionSnapshot {
  if (!isRec(raw)) throw new ImportError('Phiên bản không hợp lệ.');
  const pid = id(raw.projectId);
  const p = isRec(raw.payload) ? raw.payload : {};
  const sections = arr(p.sections, LIMITS.MAX_SECTIONS).map(parseSection);
  const storyBeats = arr(p.storyBeats, 40).map(parseBeat);
  const adlibs = arr(p.adlibs, LIMITS.MAX_ADLIBS).map((x) => parseAdlib(x, pid));
  const lineCount = sections.reduce((n, s) => n + s.lines.length, 0);
  const charCount = sections.reduce((n, s) => n + s.lines.reduce((m, l) => m + l.text.length, 0), 0);
  return {
    id: id(raw.id),
    projectId: pid,
    kind: oneOf(raw.kind, ['manual', 'auto', 'pre_restore'] as const, 'manual'),
    label: str(raw.label, 200, 'Phiên bản'),
    note: raw.note ? str(raw.note, 2000) : undefined,
    branchLabel: raw.branchLabel ? str(raw.branchLabel, 120) : undefined,
    createdAt: num(raw.createdAt, 0, 8.64e15, Date.now()),
    payload: { sections, storyBeats, adlibs },
    stats: { lineCount, sectionCount: sections.length, adlibCount: adlibs.length, charCount },
  };
}

export function parseRhymeGroup(raw: unknown): RhymeBankGroup {
  const r = isRec(raw) ? raw : {};
  return {
    id: id(r.id),
    projectId: r.projectId === null || r.projectId === undefined ? null : str(r.projectId, 120),
    title: str(r.title, 200, 'Nhóm vần'),
    anchorWord: str(r.anchorWord, 200),
    dialect: oneOf<Dialect>(r.dialect, DIALECTS, 'north'),
    items: arr(r.items, 2000).map((it) => {
      const x = isRec(it) ? it : {};
      return {
        id: id(x.id),
        text: str(x.text, 200),
        rhymeTypes: arr(x.rhymeTypes, 9).map((t) => oneOf<RhymeType>(t, RHYME_TYPES, 'near')),
        phoneticScore: num(x.phoneticScore, 0, 100, 0),
        note: x.note ? str(x.note, 1000) : undefined,
        linkedLineId: x.linkedLineId ? str(x.linkedLineId, 120) : undefined,
        addedAt: num(x.addedAt, 0, 8.64e15, Date.now()),
      };
    }),
    updatedAt: int(r.updatedAt, 0, 8.64e15, Date.now()),
  };
}

export function parseLexicon(raw: unknown): LexiconEntry {
  const r = isRec(raw) ? raw : {};
  const text = str(r.text, 200);
  return {
    id: id(r.id),
    text,
    normalizedText: str(r.normalizedText, 200, text.toLowerCase()),
    syllableCount: int(r.syllableCount, 1, 12, Math.max(1, text.split(/\s+/).length)),
    pos: r.pos ? str(r.pos, 40) : undefined,
    meaning: r.meaning ? str(r.meaning, 1000) : undefined,
    usageHint: r.usageHint ? str(r.usageHint, 1000) : undefined,
    domains: arr(r.domains, 20).map((x) => str(x, 60)).filter(Boolean),
    moods: arr(r.moods, 20).map((x) => str(x, 60)).filter(Boolean),
    synonyms: Array.isArray(r.synonyms) ? arr(r.synonyms, 50).map((x) => str(x, 100)).filter(Boolean) : undefined,
    frequencyRank: int(r.frequencyRank, 1, 5, 3) as 1 | 2 | 3 | 4 | 5,
    source: 'user',
    createdAt: num(r.createdAt, 0, 8.64e15, Date.now()),
  };
}

export function parseAdlibTemplate(raw: unknown): AdlibTemplate {
  const r = isRec(raw) ? raw : {};
  return {
    id: id(r.id),
    text: str(r.text, 200),
    category: oneOf<AdlibCategory>(r.category, ADLIB_CATS, 'hype'),
    language: oneOf(r.language, ['vi', 'en', 'symbol'] as const, 'vi'),
    defaultPosition: oneOf(r.defaultPosition, ['before', 'inside', 'after'] as const, 'after'),
    tags: arr(r.tags, 20).map((x) => str(x, 40)).filter(Boolean),
    notes: r.notes ? str(r.notes, 1000) : undefined,
    isBuiltIn: false,
    usageCount: int(r.usageCount, 0, 1e7, 0),
    createdAt: num(r.createdAt, 0, 8.64e15, Date.now()),
  };
}

function parseAudioMeta(raw: unknown): AudioAssetMeta {
  const r = isRec(raw) ? raw : {};
  return {
    id: id(r.id),
    name: str(r.name, 300),
    mimeType: str(r.mimeType, 100),
    sizeBytes: num(r.sizeBytes, 0, 1e10, 0),
    durationSec: num(r.durationSec, 0, 1e5, 0),
    sha256: str(r.sha256, 128),
    createdAt: num(r.createdAt, 0, 8.64e15, Date.now()),
  };
}

function parseManifest(raw: unknown): AudioManifestEntry[] {
  return arr(raw, 1000).map((x) => ({
    meta: parseAudioMeta(isRec(x) ? x.meta : {}),
    embedded: false as const,
  }));
}

function checkEnvelope(raw: unknown, kind: 'project' | 'backup'): Rec {
  if (!isRec(raw)) throw new ImportError('Tệp không đúng định dạng Rhythm Studio.');
  if (raw.app !== 'rhythm-studio') throw new ImportError('Đây không phải tệp của Rhythm Studio.');
  if (raw.kind !== kind) {
    throw new ImportError(kind === 'project' ? 'Đây không phải tệp dự án (.rs-project.json).' : 'Đây không phải tệp sao lưu đầy đủ (.rs-backup.json).');
  }
  const v = typeof raw.schemaVersion === 'number' ? raw.schemaVersion : 0;
  if (v < 1 || v > SCHEMA_VERSION) {
    throw new ImportError(`Phiên bản dữ liệu ${v || '?'} chưa được hỗ trợ (hỗ trợ đến ${SCHEMA_VERSION}).`);
  }
  return raw;
}

export function parseProjectExport(raw: unknown): ProjectExportFile {
  const r = checkEnvelope(raw, 'project');
  const project = parseProject(r.project);
  return {
    app: 'rhythm-studio',
    kind: 'project',
    schemaVersion: SCHEMA_VERSION,
    exportedAt: num(r.exportedAt, 0, 8.64e15, Date.now()),
    project,
    rhymeBanks: arr(r.rhymeBanks, 500).map(parseRhymeGroup),
    versions: arr(r.versions, 500).map(parseVersion).filter((v) => v.projectId === project.id),
    audioManifest: parseManifest(r.audioManifest),
  };
}

export function parseFullBackup(raw: unknown): FullBackupFile {
  const r = checkEnvelope(raw, 'backup');
  return {
    app: 'rhythm-studio',
    kind: 'backup',
    schemaVersion: SCHEMA_VERSION,
    exportedAt: num(r.exportedAt, 0, 8.64e15, Date.now()),
    projects: arr(r.projects, LIMITS.MAX_PROJECTS).map(parseProject),
    customLexicon: arr(r.customLexicon, 50000).map(parseLexicon),
    rhymeBanks: arr(r.rhymeBanks, 5000).map(parseRhymeGroup),
    adlibLibrary: arr(r.adlibLibrary, 5000).map(parseAdlibTemplate),
    versions: arr(r.versions, 20000).map(parseVersion),
    prefs: sanitizePrefs(r.prefs),
    audioManifest: parseManifest(r.audioManifest),
  };
}
