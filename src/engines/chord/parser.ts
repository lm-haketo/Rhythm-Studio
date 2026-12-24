export interface ParsedChord {
  raw: string;
  root: string;        // A..G + optional #/b
  quality: string;     // m, maj7, m7b5, dim7, sus4, aug, add9, 7, ...
  bass?: string;       // slash bass note e.g. G/B -> 'B'
}

export type LyricSegment =
  | { kind: 'text'; value: string }
  | { kind: 'chord'; value: string; chord: ParsedChord }
  | { kind: 'cue'; value: string }; // e.g. (tacet), (rall...)

// Strict musical chord pattern:
// - Root: A-G with optional # or b
// - Quality: optional common suffixes (m, min, maj, dim, aug, sus, add, extensions, alterations like b5, #9, b13, etc.)
// - Optional slash bass: /[A-G][#b]?
const CHORD_REGEX =
  /^([A-G][#b]?)((?:maj|min|m|M|dim|aug|sus|add|Δ|ø|°|\+|-)?[0-9]*(?:sus[24]?|add[0-9]+|maj[0-9]*|min[0-9]*|dim[0-9]*|aug[0-9]*|no[35]|b[59]|#[59]|b13|#11|\([#b0-9,+-\/]+\))*)(?:\/([A-G][#b]?))?$/;

/**
 * Parses a chord token such as `Am`, `[G/B]`, `Bm7b5`, `F#maj7`, `Csus4`.
 * Rejects non-chord bracket labels like `[Verse 1]`, `[Điệp khúc]`, `[Chorus]`.
 */
export function parseChordToken(token: string): ParsedChord | null {
  const trimmed = token.trim();
  if (!trimmed) return null;

  const unwrapped =
    trimmed.startsWith('[') && trimmed.endsWith(']')
      ? trimmed.slice(1, -1).trim()
      : trimmed;

  if (!unwrapped) return null;

  const match = CHORD_REGEX.exec(unwrapped);
  if (!match) return null;

  const [, root, quality = '', bass] = match;
  return {
    raw: unwrapped,
    root,
    quality,
    ...(bass ? { bass } : {}),
  };
}

/**
 * Returns true if the token is a valid musical chord (with or without `[...]`).
 */
export function isValidChord(token: string): boolean {
  return parseChordToken(token) !== null;
}

/**
 * Tokenizes a lyric line into plain text, valid `[Chord]` tokens, and `(cue)` tokens.
 * Invalid bracket tags like `[Verse 1]` or `[Điệp khúc]` remain plain `text` segments.
 */
export function tokenizeChordsAndCues(text: string): LyricSegment[] {
  if (!text) return [];

  const segments: LyricSegment[] = [];
  const pattern = /(\[[^\]]+\]|\([^)]*\))/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = pattern.exec(text)) !== null) {
    if (match.index > lastIndex) {
      segments.push({
        kind: 'text',
        value: text.slice(lastIndex, match.index),
      });
    }

    const rawToken = match[0];
    if (rawToken.startsWith('[')) {
      const chord = parseChordToken(rawToken);
      if (chord) {
        segments.push({ kind: 'chord', value: rawToken, chord });
      } else {
        segments.push({ kind: 'text', value: rawToken });
      }
    } else {
      segments.push({ kind: 'cue', value: rawToken });
    }

    lastIndex = pattern.lastIndex;
  }

  if (lastIndex < text.length) {
    segments.push({
      kind: 'text',
      value: text.slice(lastIndex),
    });
  }

  return segments;
}

/**
 * Removes valid `[Chord]` tokens and `(cue)` notes for clean phonology/syllable analysis.
 */
export function stripChordsForPhonology(text: string): string {
  if (!text) return '';

  return tokenizeChordsAndCues(text)
    .filter((seg) => seg.kind === 'text')
    .map((seg) => seg.value)
    .join('')
    .replace(/\s+/g, ' ')
    .trim();
}
