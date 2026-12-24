import { isValidChord } from '../../engines/chord';
import type { LyricLine } from '../../shared/types';

export interface RhymeToken {
  text: string;
  colorClass?: string;
}

function isSkippableToken(token: string): boolean {
  const trimmed = token.trim();
  if (!trimmed) return true;
  if (trimmed.startsWith('(') && trimmed.endsWith(')')) return true;
  if (trimmed.startsWith('[') && trimmed.endsWith(']') && isValidChord(trimmed)) return true;
  return false;
}

const RHYME_PALETTE = [
  'bg-amber-500/15 text-amber-900 dark:bg-amber-400/20 dark:text-amber-200 rounded px-0.5',
  'bg-sky-500/15 text-sky-900 dark:bg-sky-400/20 dark:text-sky-200 rounded px-0.5',
  'bg-emerald-500/15 text-emerald-900 dark:bg-emerald-400/20 dark:text-emerald-200 rounded px-0.5',
  'bg-violet-500/15 text-violet-900 dark:bg-violet-400/20 dark:text-violet-200 rounded px-0.5',
  'bg-rose-500/15 text-rose-900 dark:bg-rose-400/20 dark:text-rose-200 rounded px-0.5',
  'bg-cyan-500/15 text-cyan-900 dark:bg-cyan-400/20 dark:text-cyan-200 rounded px-0.5',
] as const;

const TONE_MAP: Record<string, string> = {
  à: 'a', á: 'a', ạ: 'a', ả: 'a', ã: 'a',
  ằ: 'ă', ắ: 'ă', ặ: 'ă', ẳ: 'ă', ẵ: 'ă',
  ầ: 'â', ấ: 'â', ậ: 'â', ẩ: 'â', ẫ: 'â',
  è: 'e', é: 'e', ẹ: 'e', ẻ: 'e', ẽ: 'e',
  ề: 'ê', ế: 'ê', ệ: 'ê', ể: 'ê', ễ: 'ê',
  ì: 'i', í: 'i', ị: 'i', ỉ: 'i', ĩ: 'i',
  ò: 'o', ó: 'o', ọ: 'o', ỏ: 'o', õ: 'o',
  ồ: 'ô', ố: 'ô', ộ: 'ô', ổ: 'ô', ỗ: 'ô',
  ờ: 'ơ', ớ: 'ơ', ợ: 'ơ', ở: 'ơ', ỡ: 'ơ',
  ù: 'u', ú: 'u', ụ: 'u', ủ: 'u', ũ: 'u',
  ừ: 'ư', ứ: 'ư', ự: 'ư', ử: 'ư', ữ: 'ư',
  ỳ: 'y', ý: 'y', ỵ: 'y', ỷ: 'y', ỹ: 'y',
};

const VOWELS = new Set([
  'a', 'ă', 'â', 'e', 'ê', 'i', 'o', 'ô', 'ơ', 'u', 'ư', 'y',
]);

function stripTone(word: string): string {
  let out = '';
  for (const ch of word.toLowerCase().normalize('NFC')) {
    out += TONE_MAP[ch] ?? ch;
  }
  return out;
}

/**
 * Extracts a lightweight rhyme key (vần) from a Vietnamese or English word.
 * Returns null for punctuation or single-consonant tokens.
 */
export function extractRhymeKey(rawWord: string): string | null {
  const cleaned = rawWord.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '');
  if (!cleaned) return null;
  const base = stripTone(cleaned);

  // Handle "qu" and "gi" onsets in Vietnamese
  let start = 0;
  if (base.startsWith('qu') && base.length > 2) {
    start = 2;
  } else if (base.startsWith('gi') && base.length > 2 && VOWELS.has(base[2])) {
    start = 2;
  }

  for (let i = start; i < base.length; i++) {
    if (VOWELS.has(base[i])) {
      const key = base.slice(i);
      return key.length >= 1 ? key : null;
    }
  }
  return null;
}

/**
 * Computes color-coded rhyme tokens for each line in a section.
 * Highlights matching end rhymes and internal rhymes (appearing 2+ times).
 */
export function computeSectionRhymeTokens(
  lines: LyricLine[],
): Map<string, RhymeToken[]> {
  const keyCounts = new Map<string, number>();

  for (const line of lines) {
    const parts = line.text.split(/(\s+)/);
    for (const part of parts) {
      if (!part || isSkippableToken(part)) continue;
      const key = extractRhymeKey(part);
      if (key) {
        keyCounts.set(key, (keyCounts.get(key) ?? 0) + 1);
      }
    }
  }

  const keyColor = new Map<string, string>();
  let colorIdx = 0;
  for (const [key, count] of keyCounts.entries()) {
    if (count >= 2) {
      keyColor.set(key, RHYME_PALETTE[colorIdx % RHYME_PALETTE.length]);
      colorIdx++;
    }
  }

  const result = new Map<string, RhymeToken[]>();
  for (const line of lines) {
    const parts = line.text.split(/(\s+)/);
    const tokens: RhymeToken[] = parts.map((part) => {
      if (!part || isSkippableToken(part)) return { text: part };
      const key = extractRhymeKey(part);
      const colorClass = key ? keyColor.get(key) : undefined;
      return colorClass ? { text: part, colorClass } : { text: part };
    });
    result.set(line.id, tokens);
  }

  return result;
}
