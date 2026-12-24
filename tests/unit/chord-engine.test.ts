import { describe, expect, it } from 'vitest';
import {
  getSemitoneDelta,
  isValidChord,
  parseChordToken,
  stripChordsForPhonology,
  tokenizeChordsAndCues,
  transposeChord,
  transposeKeySignature,
} from '../../src/engines/chord';
import {
  analyzeLineDensity,
  tokenizeVietnameseLine,
} from '../../src/engines/flow-audio/density';
import { computeSectionRhymeTokens } from '../../src/features/workspace/rhymeHighlight';
import type { BeatGridConfig } from '../../src/shared/types/flow';

const DEFAULT_GRID: BeatGridConfig = {
  bpm: 90,
  bpmBasis: 'quarter',
  timeSignature: { numerator: 4, denominator: 4 },
  subdivision: '1/16',
  beatOffsetSec: 0,
  playbackRate: 1,
  preservePitch: true,
  loopEnabled: false,
  loopStartTick: 0,
  loopEndTick: 0,
};

describe('chord-engine parser', () => {
  it('parses valid major, minor, 7th, dim, aug, sus, and slash chords', () => {
    expect(parseChordToken('C')).toEqual({ raw: 'C', root: 'C', quality: '' });
    expect(parseChordToken('[Am]')).toEqual({ raw: 'Am', root: 'A', quality: 'm' });
    expect(parseChordToken('F#maj7')).toEqual({ raw: 'F#maj7', root: 'F#', quality: 'maj7' });
    expect(parseChordToken('Bbm7b5')).toEqual({ raw: 'Bbm7b5', root: 'Bb', quality: 'm7b5' });
    expect(parseChordToken('[G/B]')).toEqual({ raw: 'G/B', root: 'G', quality: '', bass: 'B' });
    expect(parseChordToken('Csus4')).toEqual({ raw: 'Csus4', root: 'C', quality: 'sus4' });
    expect(parseChordToken('Ddim7')).toEqual({ raw: 'Ddim7', root: 'D', quality: 'dim7' });
    expect(parseChordToken('Eaug')).toEqual({ raw: 'Eaug', root: 'E', quality: 'aug' });
  });

  it('rejects non-chord section labels and empty strings', () => {
    expect(isValidChord('')).toBe(false);
    expect(isValidChord('[Verse 1]')).toBe(false);
    expect(isValidChord('[Điệp khúc]')).toBe(false);
    expect(isValidChord('[Chorus]')).toBe(false);
    expect(isValidChord('Hello')).toBe(false);
  });

  it('tokenizes text, chords, and cues properly', () => {
    const segs = tokenizeChordsAndCues('[Am] Đêm nay [G] mưa rơi (tacet) [Verse 1]');
    expect(segs.map((s) => s.kind)).toEqual([
      'chord',
      'text',
      'chord',
      'text',
      'cue',
      'text',
      'text',
    ]);
  });

  it('strips valid chords and cues for phonology while preserving plain text', () => {
    expect(stripChordsForPhonology('[Am] Đêm nay [G] mưa rơi (tacet)')).toBe(
      'Đêm nay mưa rơi',
    );
  });
});

describe('chord-engine transpose', () => {
  it('transposes slash chords and extended chords accurately', () => {
    expect(transposeChord('[G/B]', 1)).toBe('[G#/C]');
    expect(transposeChord('[G/B]', 1, true)).toBe('[Ab/C]');
    expect(transposeChord('[Bm7b5]', -2)).toBe('[Am7b5]');
    expect(transposeChord('C', 2)).toBe('D');
    expect(transposeChord('Am', 0)).toBe('Am');
  });

  it('leaves non-chord tokens untouched', () => {
    expect(transposeChord('[Verse 1]', 3)).toBe('[Verse 1]');
    expect(transposeChord('[Điệp khúc]', -2)).toBe('[Điệp khúc]');
  });

  it('transposes single and modulated key signatures', () => {
    expect(transposeKeySignature('Am', 2)).toBe('Bm');
    expect(transposeKeySignature('Fm -> Dm', 2)).toBe('Gm -> Em');
    expect(transposeKeySignature('C -> G', -1, true)).toBe('B -> Gb');
  });

  it('computes shortest signed semitone delta in [-6, 6]', () => {
    expect(getSemitoneDelta('C', 'D')).toBe(2);
    expect(getSemitoneDelta('C', 'B')).toBe(-1);
    expect(getSemitoneDelta('Am', 'Cm')).toBe(3);
    expect(getSemitoneDelta('Fm -> Dm', 'Gm')).toBe(2);
  });
});

describe('phonology & density integration', () => {
  it('masks valid [Chord] tokens with equal-length spaces preserving offsets', () => {
    const line = '[Am] Đêm nay [G] mưa rơi (tacet)';
    const tokens = tokenizeVietnameseLine(line, true);
    expect(tokens.map((t) => t.text)).toEqual(['Đêm', 'nay', 'mưa', 'rơi']);
    expect(tokens[0].startChar).toBe(line.indexOf('Đêm'));
    expect(tokens[2].startChar).toBe(line.indexOf('mưa'));
  });

  it('counts 4 syllables in analyzeLineDensity for chorded/cued line', () => {
    const report = analyzeLineDensity(
      'l1',
      '[Am] Đêm nay [G] mưa rơi (tacet)',
      1,
      DEFAULT_GRID,
    );
    expect(report.syllableCount).toBe(4);
  });

  it('skips [Chord] and (cue) tokens in computeSectionRhymeTokens', () => {
    const lines = [
      { id: '1', text: '[Am] Đêm nay (tacet)', isAdlib: false, barStart: 0, barSpan: 1, notes: '' },
      { id: '2', text: '[Am] Mưa bay (tacet)', isAdlib: false, barStart: 1, barSpan: 1, notes: '' },
    ];
    const map = computeSectionRhymeTokens(lines);
    const tokens1 = map.get('1') ?? [];
    const chordToken = tokens1.find((t) => t.text === '[Am]');
    const cueToken = tokens1.find((t) => t.text === '(tacet)');
    expect(chordToken?.colorClass).toBeUndefined();
    expect(cueToken?.colorClass).toBeUndefined();
  });
});
