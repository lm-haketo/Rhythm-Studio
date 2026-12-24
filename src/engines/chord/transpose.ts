import { parseChordToken } from './parser';

const SHARP_NOTES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'] as const;
const FLAT_NOTES = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'] as const;

const NOTE_TO_INDEX: Record<string, number> = {
  C: 0,
  'B#': 0,
  'C#': 1,
  Db: 1,
  D: 2,
  'D#': 3,
  Eb: 3,
  E: 4,
  Fb: 4,
  F: 5,
  'E#': 5,
  'F#': 6,
  Gb: 6,
  G: 7,
  'G#': 8,
  Ab: 8,
  A: 9,
  'A#': 10,
  Bb: 10,
  B: 11,
  Cb: 11,
};

function transposeNote(note: string, semitones: number, preferFlat?: boolean): string {
  const idx = NOTE_TO_INDEX[note];
  if (idx === undefined) return note;

  const normalized = ((idx + semitones) % 12 + 12) % 12;
  const useFlat = preferFlat ?? note.includes('b');
  return useFlat ? FLAT_NOTES[normalized] : SHARP_NOTES[normalized];
}

/**
 * Transposes a single chord token (with or without `[...]`) by `semitones`.
 * Preserves surrounding brackets and leaves non-chord tokens untouched.
 */
export function transposeChord(
  token: string,
  semitones: number,
  preferFlat?: boolean,
): string {
  const trimmed = token.trim();
  const hasBrackets = trimmed.startsWith('[') && trimmed.endsWith(']');
  const parsed = parseChordToken(trimmed);
  if (!parsed) return token;

  if (semitones === 0) return token;

  const newRoot = transposeNote(parsed.root, semitones, preferFlat);
  const newBass = parsed.bass
    ? transposeNote(parsed.bass, semitones, preferFlat)
    : undefined;

  const result = `${newRoot}${parsed.quality}${newBass ? `/${newBass}` : ''}`;
  return hasBrackets ? `[${result}]` : result;
}

/**
 * Transposes a key signature or modulation string such as `Am`, `Bb`, or `Fm -> Dm`.
 */
export function transposeKeySignature(
  keySig: string,
  semitones: number,
  preferFlat?: boolean,
): string {
  const trimmed = keySig.trim();
  if (!trimmed || semitones === 0) return keySig;

  if (trimmed.includes('->')) {
    return trimmed
      .split('->')
      .map((part) => transposeChord(part.trim(), semitones, preferFlat))
      .join(' -> ');
  }

  return transposeChord(trimmed, semitones, preferFlat);
}

/**
 * Computes the shortest signed semitone delta in `[-6, 6]` from `fromKey` to `toKey`.
 * Supports modulation strings by comparing the first key in each.
 */
export function getSemitoneDelta(fromKey: string, toKey: string): number {
  const fromPart = fromKey.split('->')[0]?.trim() ?? '';
  const toPart = toKey.split('->')[0]?.trim() ?? '';

  const fromParsed = parseChordToken(fromPart);
  const toParsed = parseChordToken(toPart);
  if (!fromParsed || !toParsed) return 0;

  const fromIdx = NOTE_TO_INDEX[fromParsed.root];
  const toIdx = NOTE_TO_INDEX[toParsed.root];
  if (fromIdx === undefined || toIdx === undefined) return 0;

  let delta = (toIdx - fromIdx + 12) % 12;
  if (delta > 6) delta -= 12;
  return delta;
}
