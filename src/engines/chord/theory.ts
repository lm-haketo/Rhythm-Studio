import { parseChordToken } from './parser';

export interface ChordNotes {
  rootMidi: number;
  midiNotes: number[];
  noteNames: string[];
  pitchClasses: number[];
}

export type DiatonicRole = 'tonic' | 'subdominant' | 'dominant';

export interface DiatonicChord {
  degree: string;
  chord: string;
  functionVi: string;
  role: DiatonicRole;
}

export interface CapoSuggestion {
  capoFret: number;
  playKey: string;
  soundingKey: string;
  label: string;
}

export interface ChordProgressionPreset {
  id: string;
  name: string;
  vibe: string;
  numerals: string[];
  mode: 'major' | 'minor';
  defaultKey: string;
}

export interface GuitarBarre {
  fret: number;
  fromString: number; // 0 = low E (6th string) .. 5 = high E (1st string)
  toString: number;
}

export interface GuitarVoicing {
  chord: string;
  frets: (number | null)[]; // [E2, A2, D3, G3, B3, E4]; null = muted, 0 = open
  baseFret: number;
  barre?: GuitarBarre;
}

const SHARP_NOTES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'] as const;
const FLAT_NOTES = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'] as const;

const NOTE_TO_PC: Record<string, number> = {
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

const FLAT_MAJOR_ROOTS = new Set(['F', 'Bb', 'Eb', 'Ab', 'Db', 'Gb', 'Cb']);
const FLAT_MINOR_ROOTS = new Set(['D', 'G', 'C', 'F', 'Bb', 'Eb', 'Ab']);

const QUALITY_INTERVALS: Record<string, number[]> = {
  '': [0, 4, 7],
  maj: [0, 4, 7],
  M: [0, 4, 7],
  m: [0, 3, 7],
  min: [0, 3, 7],
  '-': [0, 3, 7],
  '7': [0, 4, 7, 10],
  maj7: [0, 4, 7, 11],
  M7: [0, 4, 7, 11],
  'Δ': [0, 4, 7, 11],
  'Δ7': [0, 4, 7, 11],
  m7: [0, 3, 7, 10],
  min7: [0, 3, 7, 10],
  '-7': [0, 3, 7, 10],
  dim: [0, 3, 6],
  '°': [0, 3, 6],
  dim7: [0, 3, 6, 9],
  '°7': [0, 3, 6, 9],
  m7b5: [0, 3, 6, 10],
  min7b5: [0, 3, 6, 10],
  '-7b5': [0, 3, 6, 10],
  'ø': [0, 3, 6, 10],
  'ø7': [0, 3, 6, 10],
  aug: [0, 4, 8],
  '+': [0, 4, 8],
  aug7: [0, 4, 8, 10],
  '+7': [0, 4, 8, 10],
  sus2: [0, 2, 7],
  sus4: [0, 5, 7],
  sus: [0, 5, 7],
  '7sus4': [0, 5, 7, 10],
  add9: [0, 4, 7, 14],
  add2: [0, 4, 7, 14],
  madd9: [0, 3, 7, 14],
  '6': [0, 4, 7, 9],
  m6: [0, 3, 7, 9],
  min6: [0, 3, 7, 9],
  '9': [0, 4, 7, 10, 14],
  maj9: [0, 4, 7, 11, 14],
  M9: [0, 4, 7, 11, 14],
  m9: [0, 3, 7, 10, 14],
  min9: [0, 3, 7, 10, 14],
  '5': [0, 7],
  mMaj7: [0, 3, 7, 11],
  minMaj7: [0, 3, 7, 11],
};

function isMinorQuality(quality: string): boolean {
  if (!quality) return false;
  if (quality.startsWith('maj')) return false;
  return (
    quality.startsWith('m') ||
    quality.startsWith('min') ||
    quality.startsWith('-') ||
    quality.startsWith('dim') ||
    quality.startsWith('°') ||
    quality.startsWith('ø')
  );
}

function shouldPreferFlat(root: string, minor: boolean): boolean {
  if (root.includes('b')) return true;
  if (root.includes('#')) return false;
  return minor ? FLAT_MINOR_ROOTS.has(root) : FLAT_MAJOR_ROOTS.has(root);
}

function pcToNoteName(pc: number, preferFlat: boolean): string {
  const normalized = ((pc % 12) + 12) % 12;
  return preferFlat ? FLAT_NOTES[normalized] : SHARP_NOTES[normalized];
}

function resolveIntervalsForQuality(quality: string): number[] {
  const exact = QUALITY_INTERVALS[quality];
  if (exact) return exact;

  // Fallback heuristic for less common extensions accepted by parseChordToken
  const minor = isMinorQuality(quality);
  const intervals = minor ? [0, 3, 7] : [0, 4, 7];
  if (quality.includes('b5')) intervals[2] = 6;
  if (quality.includes('#5')) intervals[2] = 8;
  if (quality.includes('maj7') || quality.includes('M7')) {
    intervals.push(11);
  } else if (quality.includes('7') || quality.includes('9') || quality.includes('11') || quality.includes('13')) {
    intervals.push(10);
  }
  if (quality.includes('9')) intervals.push(14);
  return intervals;
}

/**
 * Resolves a chord token (e.g. `Am`, `[G/B]`, `Bm7b5`, `F#maj7`, `Cadd9`, `E5`)
 * into MIDI note numbers, note names, and pitch classes.
 * Returns `null` if the token is not a valid chord.
 */
export function getChordNotes(token: string): ChordNotes | null {
  const parsed = parseChordToken(token);
  if (!parsed) return null;

  const rootPc = NOTE_TO_PC[parsed.root];
  if (rootPc === undefined) return null;

  const rootMidi = 60 + rootPc; // C4 (60) .. B4 (71)
  const intervals = resolveIntervalsForQuality(parsed.quality);
  const chordMidi = intervals.map((interval) => rootMidi + interval);

  const preferFlat = shouldPreferFlat(parsed.root, isMinorQuality(parsed.quality));
  const midiNotes: number[] = [];

  if (parsed.bass) {
    const bassPc = NOTE_TO_PC[parsed.bass];
    if (bassPc !== undefined) {
      let bassMidi = 60 + bassPc;
      if (bassMidi >= rootMidi) {
        bassMidi -= 12;
      }
      midiNotes.push(bassMidi);
    }
  }

  for (const m of chordMidi) {
    if (!midiNotes.includes(m)) {
      midiNotes.push(m);
    }
  }

  midiNotes.sort((a, b) => a - b);

  const noteNames = midiNotes.map((m, idx) => {
    const pc = ((m % 12) + 12) % 12;
    // Preserve explicit root / bass accidental spelling when matching
    if (idx === 0 && parsed.bass && NOTE_TO_PC[parsed.bass] === pc) {
      return parsed.bass;
    }
    if (m === rootMidi) {
      return parsed.root;
    }
    return pcToNoteName(pc, preferFlat);
  });

  const pitchClasses: number[] = [];
  for (const m of midiNotes) {
    const pc = ((m % 12) + 12) % 12;
    if (!pitchClasses.includes(pc)) {
      pitchClasses.push(pc);
    }
  }

  return {
    rootMidi,
    midiNotes,
    noteNames,
    pitchClasses,
  };
}

interface ParsedKey {
  root: string;
  rootPc: number;
  isMinor: boolean;
  preferFlat: boolean;
  normalized: string;
}

function parseKeySignature(keySignature?: string, defaultMinor = false): ParsedKey {
  const raw = (keySignature ?? '').split('->')[0]?.trim() ?? '';
  if (!raw) {
    return defaultMinor
      ? { root: 'A', rootPc: 9, isMinor: true, preferFlat: false, normalized: 'Am' }
      : { root: 'C', rootPc: 0, isMinor: false, preferFlat: false, normalized: 'C' };
  }

  const parsed = parseChordToken(raw);
  if (!parsed || NOTE_TO_PC[parsed.root] === undefined) {
    return defaultMinor
      ? { root: 'A', rootPc: 9, isMinor: true, preferFlat: false, normalized: 'Am' }
      : { root: 'C', rootPc: 0, isMinor: false, preferFlat: false, normalized: 'C' };
  }

  const minor = isMinorQuality(parsed.quality);
  const rootPc = NOTE_TO_PC[parsed.root];
  const preferFlat = shouldPreferFlat(parsed.root, minor);
  return {
    root: parsed.root,
    rootPc,
    isMinor: minor,
    preferFlat,
    normalized: `${parsed.root}${minor ? 'm' : ''}`,
  };
}

const MAJOR_SCALE_SPEC: ReadonlyArray<{
  interval: number;
  degree: string;
  quality: string;
  functionVi: string;
  role: DiatonicRole;
}> = [
  { interval: 0, degree: 'I', quality: '', functionVi: 'Chủ âm (Tonic)', role: 'tonic' },
  { interval: 2, degree: 'ii', quality: 'm', functionVi: 'Thượng chủ âm (Supertonic)', role: 'subdominant' },
  { interval: 4, degree: 'iii', quality: 'm', functionVi: 'Trung âm (Mediant)', role: 'tonic' },
  { interval: 5, degree: 'IV', quality: '', functionVi: 'Hạ át âm (Subdominant)', role: 'subdominant' },
  { interval: 7, degree: 'V', quality: '', functionVi: 'Át âm (Dominant)', role: 'dominant' },
  { interval: 9, degree: 'vi', quality: 'm', functionVi: 'Hạ trung âm (Relative Minor)', role: 'tonic' },
  { interval: 11, degree: 'vii°', quality: 'dim', functionVi: 'Cảm âm (Leading Tone)', role: 'dominant' },
];

const MINOR_SCALE_SPEC: ReadonlyArray<{
  interval: number;
  degree: string;
  quality: string;
  functionVi: string;
  role: DiatonicRole;
}> = [
  { interval: 0, degree: 'i', quality: 'm', functionVi: 'Chủ âm thứ (Tonic)', role: 'tonic' },
  { interval: 2, degree: 'ii°', quality: 'dim', functionVi: 'Thượng chủ âm giảm (Supertonic)', role: 'subdominant' },
  { interval: 3, degree: 'III', quality: '', functionVi: 'Trung âm trưởng (Relative Major)', role: 'tonic' },
  { interval: 5, degree: 'iv', quality: 'm', functionVi: 'Hạ át âm thứ (Subdominant)', role: 'subdominant' },
  { interval: 7, degree: 'v', quality: 'm', functionVi: 'Át âm thứ (Dominant)', role: 'dominant' },
  { interval: 8, degree: 'VI', quality: '', functionVi: 'Hạ trung âm trưởng (Submediant)', role: 'subdominant' },
  { interval: 10, degree: 'VII', quality: '', functionVi: 'Hạ chủ âm trưởng (Subtonic)', role: 'dominant' },
];

/**
 * Returns the 7 diatonic chords for a Major or Minor key signature.
 * Defaults to `C` major if `keySignature` is empty.
 */
export function getDiatonicChords(keySignature?: string): DiatonicChord[] {
  const key = parseKeySignature(keySignature, false);
  const spec = key.isMinor ? MINOR_SCALE_SPEC : MAJOR_SCALE_SPEC;

  return spec.map((entry) => {
    const noteName =
      entry.interval === 0
        ? key.root
        : pcToNoteName(key.rootPc + entry.interval, key.preferFlat);
    return {
      degree: entry.degree,
      chord: `${noteName}${entry.quality}`,
      functionVi: entry.functionVi,
      role: entry.role,
    };
  });
}

const GUITAR_OPEN_MAJOR_KEYS: ReadonlyArray<{ key: string; pc: number }> = [
  { key: 'C', pc: 0 },
  { key: 'G', pc: 7 },
  { key: 'D', pc: 2 },
  { key: 'A', pc: 9 },
  { key: 'E', pc: 4 },
];

const GUITAR_OPEN_MINOR_KEYS: ReadonlyArray<{ key: string; pc: number }> = [
  { key: 'Am', pc: 9 },
  { key: 'Em', pc: 4 },
  { key: 'Dm', pc: 2 },
];

/**
 * Suggests Capo fret positions (0..7) mapping the sounding `keySignature`
 * to guitar-friendly open chord shapes (`C`, `G`, `D`, `A`, `E` for major;
 * `Am`, `Em`, `Dm` for minor).
 */
export function getCapoSuggestions(keySignature?: string): CapoSuggestion[] {
  const key = parseKeySignature(keySignature, false);
  const openKeys = key.isMinor ? GUITAR_OPEN_MINOR_KEYS : GUITAR_OPEN_MAJOR_KEYS;

  const suggestions: CapoSuggestion[] = [];
  for (let capoFret = 0; capoFret <= 7; capoFret++) {
    const shapePc = ((key.rootPc - capoFret) % 12 + 12) % 12;
    const match = openKeys.find((item) => item.pc === shapePc);
    if (match) {
      suggestions.push({
        capoFret,
        playKey: match.key,
        soundingKey: key.normalized,
        label:
          capoFret === 0
            ? `Không Capo → Thế ${match.key}`
            : `Capo ${capoFret} → Thế ${match.key}`,
      });
    }
  }

  return suggestions;
}

export const CHORD_PROGRESSIONS: readonly ChordProgressionPreset[] = [
  {
    id: 'pop-ballad',
    name: 'Pop / Ballad',
    vibe: 'Quốc dân, dễ bắt tai, hợp điệp khúc',
    numerals: ['I', 'V', 'vi', 'IV'],
    mode: 'major',
    defaultKey: 'C',
  },
  {
    id: 'vpop-canon',
    name: 'V-Pop Canon',
    vibe: 'Vòng Canon kinh điển, sâu lắng & bay bổng',
    numerals: ['I', 'V', 'vi', 'iii', 'IV', 'I', 'IV', 'V'],
    mode: 'major',
    defaultKey: 'C',
  },
  {
    id: 'sad-ballad',
    name: 'Sad Ballad',
    vibe: 'Tự sự, trầm buồn, mở đầu bằng bậc vi',
    numerals: ['vi', 'IV', 'I', 'V'],
    mode: 'major',
    defaultKey: 'C',
  },
  {
    id: 'rnb-lofi',
    name: 'R&B / Lo-fi',
    vibe: 'Chill, mượt mà với hợp âm màu 7',
    numerals: ['ii7', 'V7', 'Imaj7', 'vi7'],
    mode: 'major',
    defaultKey: 'C',
  },
  {
    id: 'indie',
    name: 'Indie',
    vibe: 'Trẻ trung, mơ màng, kiểu Indie/City Pop',
    numerals: ['IV', 'V', 'iii', 'vi'],
    mode: 'major',
    defaultKey: 'C',
  },
  {
    id: 'acoustic-minor',
    name: 'Acoustic Minor',
    vibe: 'Mộc mạc, da diết trên giọng thứ',
    numerals: ['i', 'VI', 'III', 'VII'],
    mode: 'minor',
    defaultKey: 'Am',
  },
  {
    id: 'soul-blues',
    name: 'Soul / Blues',
    vibe: 'Groovy, giàu năng lượng với hợp âm át 7',
    numerals: ['I7', 'IV7', 'V7'],
    mode: 'major',
    defaultKey: 'A',
  },
] as const;

const ROMAN_DEGREE_MAP: Record<string, number> = {
  i: 0,
  ii: 1,
  iii: 2,
  iv: 3,
  v: 4,
  vi: 5,
  vii: 6,
};

const MAJOR_INTERVALS = [0, 2, 4, 5, 7, 9, 11] as const;
const MINOR_INTERVALS = [0, 2, 3, 5, 7, 8, 10] as const;

function resolveRomanNumeral(
  numeral: string,
  rootPc: number,
  rootName: string,
  mode: 'major' | 'minor',
  preferFlat: boolean,
): string {
  const match = /^([b#]?)(vii|iii|vi|iv|ii|v|i|VII|III|VI|IV|II|V|I)(.*)$/.exec(
    numeral.trim(),
  );
  if (!match) return numeral;

  const [, accidental, roman, suffix] = match;
  const degreeIdx = ROMAN_DEGREE_MAP[roman.toLowerCase()];
  if (degreeIdx === undefined) return numeral;

  const scale = mode === 'minor' ? MINOR_INTERVALS : MAJOR_INTERVALS;
  let offset = scale[degreeIdx];
  if (accidental === 'b') offset -= 1;
  if (accidental === '#') offset += 1;

  const noteName =
    offset === 0 ? rootName : pcToNoteName(rootPc + offset, preferFlat);

  const isLower = roman === roman.toLowerCase();
  let quality = suffix;
  if (suffix === '°') {
    quality = 'dim';
  } else if (isLower && !suffix.startsWith('dim') && !suffix.startsWith('m')) {
    quality = `m${suffix}`;
  }

  return `${noteName}${quality}`;
}

/**
 * Resolves a named progression preset (from `CHORD_PROGRESSIONS`) into concrete
 * chord names for `keySignature` (defaults to the preset's `defaultKey` if empty).
 */
export function resolveProgression(
  presetId: string,
  keySignature?: string,
): string[] {
  const preset = CHORD_PROGRESSIONS.find((p) => p.id === presetId);
  if (!preset) return [];

  const trimmedKey = (keySignature ?? '').trim();
  const effectiveKey = trimmedKey || preset.defaultKey;
  const key = parseKeySignature(effectiveKey, preset.mode === 'minor');
  const preferFlat = shouldPreferFlat(key.root, preset.mode === 'minor');

  return preset.numerals.map((numeral) =>
    resolveRomanNumeral(numeral, key.rootPc, key.root, preset.mode, preferFlat),
  );
}

// Standard tuning (E2 A2 D3 G3 B3 E4) guitar voicing dictionary (75+ chords)
const GUITAR_VOICINGS: Record<string, Omit<GuitarVoicing, 'chord'>> = {
  // Major (all 12 keys)
  C: { frets: [null, 3, 2, 0, 1, 0], baseFret: 1 },
  'C#': { frets: [null, 4, 6, 6, 6, 4], baseFret: 4, barre: { fret: 4, fromString: 1, toString: 5 } },
  D: { frets: [null, null, 0, 2, 3, 2], baseFret: 1 },
  'D#': { frets: [null, 6, 8, 8, 8, 6], baseFret: 6, barre: { fret: 6, fromString: 1, toString: 5 } },
  E: { frets: [0, 2, 2, 1, 0, 0], baseFret: 1 },
  F: { frets: [1, 3, 3, 2, 1, 1], baseFret: 1, barre: { fret: 1, fromString: 0, toString: 5 } },
  'F#': { frets: [2, 4, 4, 3, 2, 2], baseFret: 2, barre: { fret: 2, fromString: 0, toString: 5 } },
  G: { frets: [3, 2, 0, 0, 0, 3], baseFret: 1 },
  'G#': { frets: [4, 6, 6, 5, 4, 4], baseFret: 4, barre: { fret: 4, fromString: 0, toString: 5 } },
  A: { frets: [null, 0, 2, 2, 2, 0], baseFret: 1 },
  Bb: { frets: [null, 1, 3, 3, 3, 1], baseFret: 1, barre: { fret: 1, fromString: 1, toString: 5 } },
  B: { frets: [null, 2, 4, 4, 4, 2], baseFret: 2, barre: { fret: 2, fromString: 1, toString: 5 } },

  // Minor (all 12 keys)
  Cm: { frets: [null, 3, 5, 5, 4, 3], baseFret: 3, barre: { fret: 3, fromString: 1, toString: 5 } },
  'C#m': { frets: [null, 4, 6, 6, 5, 4], baseFret: 4, barre: { fret: 4, fromString: 1, toString: 5 } },
  Dm: { frets: [null, null, 0, 2, 3, 1], baseFret: 1 },
  'D#m': { frets: [null, 6, 8, 8, 7, 6], baseFret: 6, barre: { fret: 6, fromString: 1, toString: 5 } },
  Em: { frets: [0, 2, 2, 0, 0, 0], baseFret: 1 },
  Fm: { frets: [1, 3, 3, 1, 1, 1], baseFret: 1, barre: { fret: 1, fromString: 0, toString: 5 } },
  'F#m': { frets: [2, 4, 4, 2, 2, 2], baseFret: 2, barre: { fret: 2, fromString: 0, toString: 5 } },
  Gm: { frets: [3, 5, 5, 3, 3, 3], baseFret: 3, barre: { fret: 3, fromString: 0, toString: 5 } },
  'G#m': { frets: [4, 6, 6, 4, 4, 4], baseFret: 4, barre: { fret: 4, fromString: 0, toString: 5 } },
  Am: { frets: [null, 0, 2, 2, 1, 0], baseFret: 1 },
  Bbm: { frets: [null, 1, 3, 3, 2, 1], baseFret: 1, barre: { fret: 1, fromString: 1, toString: 5 } },
  Bm: { frets: [null, 2, 4, 4, 3, 2], baseFret: 2, barre: { fret: 2, fromString: 1, toString: 5 } },

  // Dominant 7
  C7: { frets: [null, 3, 2, 3, 1, 0], baseFret: 1 },
  D7: { frets: [null, null, 0, 2, 1, 2], baseFret: 1 },
  E7: { frets: [0, 2, 0, 1, 0, 0], baseFret: 1 },
  F7: { frets: [1, 3, 1, 2, 1, 1], baseFret: 1, barre: { fret: 1, fromString: 0, toString: 5 } },
  G7: { frets: [3, 2, 0, 0, 0, 1], baseFret: 1 },
  A7: { frets: [null, 0, 2, 0, 2, 0], baseFret: 1 },
  Bb7: { frets: [null, 1, 3, 1, 3, 1], baseFret: 1, barre: { fret: 1, fromString: 1, toString: 5 } },
  B7: { frets: [null, 2, 1, 2, 0, 2], baseFret: 1 },

  // Major 7
  Cmaj7: { frets: [null, 3, 2, 0, 0, 0], baseFret: 1 },
  Dmaj7: { frets: [null, null, 0, 2, 2, 2], baseFret: 1 },
  Emaj7: { frets: [0, 2, 1, 1, 0, 0], baseFret: 1 },
  Fmaj7: { frets: [null, null, 3, 2, 1, 0], baseFret: 1 },
  Gmaj7: { frets: [3, 2, 0, 0, 0, 2], baseFret: 1 },
  Amaj7: { frets: [null, 0, 2, 1, 2, 0], baseFret: 1 },
  Bbmaj7: { frets: [null, 1, 3, 2, 3, 1], baseFret: 1, barre: { fret: 1, fromString: 1, toString: 5 } },
  Bmaj7: { frets: [null, 2, 4, 3, 4, 2], baseFret: 2, barre: { fret: 2, fromString: 1, toString: 5 } },

  // Minor 7
  Cm7: { frets: [null, 3, 5, 3, 4, 3], baseFret: 3, barre: { fret: 3, fromString: 1, toString: 5 } },
  'C#m7': { frets: [null, 4, 6, 4, 5, 4], baseFret: 4, barre: { fret: 4, fromString: 1, toString: 5 } },
  Dm7: { frets: [null, null, 0, 2, 1, 1], baseFret: 1 },
  Em7: { frets: [0, 2, 0, 0, 0, 0], baseFret: 1 },
  Fm7: { frets: [1, 3, 1, 1, 1, 1], baseFret: 1, barre: { fret: 1, fromString: 0, toString: 5 } },
  'F#m7': { frets: [2, 4, 2, 2, 2, 2], baseFret: 2, barre: { fret: 2, fromString: 0, toString: 5 } },
  Gm7: { frets: [3, 5, 3, 3, 3, 3], baseFret: 3, barre: { fret: 3, fromString: 0, toString: 5 } },
  Am7: { frets: [null, 0, 2, 0, 1, 0], baseFret: 1 },
  Bm7: { frets: [null, 2, 4, 2, 3, 2], baseFret: 2, barre: { fret: 2, fromString: 1, toString: 5 } },

  // Suspended
  Csus2: { frets: [null, 3, 0, 0, 1, 3], baseFret: 1 },
  Csus4: { frets: [null, 3, 3, 0, 1, 1], baseFret: 1 },
  Dsus2: { frets: [null, null, 0, 2, 3, 0], baseFret: 1 },
  Dsus4: { frets: [null, null, 0, 2, 3, 3], baseFret: 1 },
  Esus4: { frets: [0, 2, 2, 2, 0, 0], baseFret: 1 },
  Gsus4: { frets: [3, 3, 0, 0, 1, 3], baseFret: 1 },
  Asus2: { frets: [null, 0, 2, 2, 0, 0], baseFret: 1 },
  Asus4: { frets: [null, 0, 2, 2, 3, 0], baseFret: 1 },

  // Add9, 6, dim, aug, m7b5, 5
  Cadd9: { frets: [null, 3, 2, 0, 3, 0], baseFret: 1 },
  Gadd9: { frets: [3, 2, 0, 2, 0, 3], baseFret: 1 },
  Dadd9: { frets: [null, null, 0, 2, 3, 0], baseFret: 1 },
  C6: { frets: [null, 3, 2, 2, 1, 0], baseFret: 1 },
  G6: { frets: [3, 2, 0, 0, 0, 0], baseFret: 1 },
  Am6: { frets: [null, 0, 2, 2, 1, 2], baseFret: 1 },
  Bdim: { frets: [null, 2, 3, 4, 3, null], baseFret: 1 },
  Ddim: { frets: [null, null, 0, 1, 3, 1], baseFret: 1 },
  Caug: { frets: [null, 3, 2, 1, 1, 0], baseFret: 1 },
  Bm7b5: { frets: [null, 2, 3, 2, 3, null], baseFret: 1 },
  'F#m7b5': { frets: [2, null, 2, 2, 1, null], baseFret: 1 },
  E5: { frets: [0, 2, 2, null, null, null], baseFret: 1 },
  A5: { frets: [null, 0, 2, 2, null, null], baseFret: 1 },
  D5: { frets: [null, null, 0, 2, 3, null], baseFret: 1 },

  // Common slash voicings
  'G/B': { frets: [null, 2, 0, 0, 0, 3], baseFret: 1 },
  'C/G': { frets: [3, 3, 2, 0, 1, 0], baseFret: 1 },
  'C/E': { frets: [0, 3, 2, 0, 1, 0], baseFret: 1 },
  'D/F#': { frets: [2, 0, 0, 2, 3, 2], baseFret: 1 },
  'Am/G': { frets: [3, 0, 2, 2, 1, 0], baseFret: 1 },
  'F/C': { frets: [null, 3, 3, 2, 1, 1], baseFret: 1 },
  'Em/B': { frets: [null, 2, 2, 0, 0, 0], baseFret: 1 },
};

const ENHARMONIC_ROOT_MAP: Record<string, string> = {
  Db: 'C#',
  Eb: 'D#',
  Gb: 'F#',
  Ab: 'G#',
  'A#': 'Bb',
  'B#': 'C',
  'E#': 'F',
  Cb: 'B',
  Fb: 'E',
};

/**
 * Looks up a standard-tuning guitar voicing for `token` (with or without `[...]`).
 * Supports enharmonic root equivalents (e.g. `Db` -> `C#`, `Gb` -> `F#`).
 * Returns `null` gracefully when the chord is not in the voicing dictionary.
 */
export function getGuitarVoicing(token: string): GuitarVoicing | null {
  const parsed = parseChordToken(token);
  if (!parsed) return null;

  const directKey = parsed.raw;
  if (GUITAR_VOICINGS[directKey]) {
    const v = GUITAR_VOICINGS[directKey];
    return {
      chord: directKey,
      frets: [...v.frets],
      baseFret: v.baseFret,
      ...(v.barre ? { barre: { ...v.barre } } : {}),
    };
  }

  const altRoot = ENHARMONIC_ROOT_MAP[parsed.root] ?? parsed.root;
  const altBass = parsed.bass
    ? (ENHARMONIC_ROOT_MAP[parsed.bass] ?? parsed.bass)
    : undefined;
  const altKey = `${altRoot}${parsed.quality}${altBass ? `/${altBass}` : ''}`;

  if (GUITAR_VOICINGS[altKey]) {
    const v = GUITAR_VOICINGS[altKey];
    return {
      chord: parsed.raw,
      frets: [...v.frets],
      baseFret: v.baseFret,
      ...(v.barre ? { barre: { ...v.barre } } : {}),
    };
  }

  return null;
}
