import { DEFAULT_PREFS } from '../shared/defaults';
import type { UserPrefs } from '../shared/types/project';

export const PREFS_KEY = 'rs_prefs_v1';
export const LEXICON_META_KEY = 'rs_lexicon_schema_v1';
/** Mọi key localStorage của app đều bắt đầu bằng tiền tố này (phục vụ xóa sạch). */
export const LS_PREFIX = 'rs_';

function ls(): Storage | null {
  try {
    return typeof localStorage !== 'undefined' ? localStorage : null;
  } catch {
    return null;
  }
}

function clampNum(v: unknown, min: number, max: number, fallback: number): number {
  return typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : fallback;
}

/** Làm sạch dữ liệu prefs đọc từ ngoài (localStorage hoặc file backup). */
export function sanitizePrefs(raw: unknown): UserPrefs {
  const d = DEFAULT_PREFS;
  if (!raw || typeof raw !== 'object') return { ...d };
  const r = raw as Record<string, unknown>;
  const pick = <T extends string>(v: unknown, allowed: readonly T[], fb: T): T =>
    typeof v === 'string' && (allowed as readonly string[]).includes(v) ? (v as T) : fb;
  return {
    theme: pick(r.theme, ['dark', 'light'] as const, d.theme),
    sidebarCollapsed: r.sidebarCollapsed === true,
    rightPanelCollapsed: r.rightPanelCollapsed === true,
    activeRightTab: pick(r.activeRightTab, ['rhyme-suggestions', 'word-analysis', 'rhyme-bank', 'contextual'] as const, d.activeRightTab),
    defaultDialect: pick(r.defaultDialect, ['north', 'central', 'south'] as const, d.defaultDialect),
    metronomeEnabled: r.metronomeEnabled === true,
    metronomeVolume: clampNum(r.metronomeVolume, 0, 1, d.metronomeVolume),
    metronomeSubdivisionClick: r.metronomeSubdivisionClick === true,
    adlibDensityPreset: pick(r.adlibDensityPreset, ['minimal', 'balanced', 'energetic'] as const, d.adlibDensityPreset),
    editorFontSize: clampNum(r.editorFontSize, 13, 26, d.editorFontSize),
    stageFontSize: clampNum(r.stageFontSize, 14, 48, d.stageFontSize ?? 24),
    stageSplitColumn: typeof r.stageSplitColumn === 'boolean' ? r.stageSplitColumn : (d.stageSplitColumn ?? true),
    rhymeOverlayMode: pick(r.rhymeOverlayMode, ['all', 'end', 'multi', 'off'] as const, d.rhymeOverlayMode),
    lastProjectId: typeof r.lastProjectId === 'string' && r.lastProjectId.length < 100 ? r.lastProjectId : null,
    reduceMotion: r.reduceMotion === true,
  };
}

export function loadPrefs(): UserPrefs {
  const s = ls();
  if (!s) return { ...DEFAULT_PREFS };
  try {
    const text = s.getItem(PREFS_KEY);
    return text ? sanitizePrefs(JSON.parse(text)) : { ...DEFAULT_PREFS };
  } catch {
    return { ...DEFAULT_PREFS };
  }
}

export function savePrefs(prefs: UserPrefs): void {
  try {
    ls()?.setItem(PREFS_KEY, JSON.stringify(prefs));
  } catch {
    /* quota đầy hoặc bị chặn: bỏ qua, prefs vẫn còn trong bộ nhớ */
  }
}

export function clearAllLocalStorage(): void {
  const s = ls();
  if (!s) return;
  const keys: string[] = [];
  for (let i = 0; i < s.length; i++) {
    const k = s.key(i);
    if (k && k.startsWith(LS_PREFIX)) keys.push(k);
  }
  keys.forEach((k) => s.removeItem(k));
}
