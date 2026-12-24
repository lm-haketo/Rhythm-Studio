export {
  isValidChord,
  parseChordToken,
  stripChordsForPhonology,
  tokenizeChordsAndCues,
  type LyricSegment,
  type ParsedChord,
} from './parser';
export {
  getSemitoneDelta,
  transposeChord,
  transposeKeySignature,
} from './transpose';
export {
  CHORD_PROGRESSIONS,
  getCapoSuggestions,
  getChordNotes,
  getDiatonicChords,
  getGuitarVoicing,
  resolveProgression,
  type CapoSuggestion,
  type ChordNotes,
  type ChordProgressionPreset,
  type DiatonicChord,
  type DiatonicRole,
  type GuitarBarre,
  type GuitarVoicing,
} from './theory';
export {
  createProgressionPlayer,
  playChordPreview,
  type ProgressionPlayer,
} from './synth';
