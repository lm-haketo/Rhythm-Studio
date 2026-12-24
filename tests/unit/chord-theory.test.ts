import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  CHORD_PROGRESSIONS,
  createProgressionPlayer,
  getCapoSuggestions,
  getChordNotes,
  getDiatonicChords,
  getGuitarVoicing,
  playChordPreview,
  resolveProgression,
} from '../../src/engines/chord';

describe('chord theory: getChordNotes', () => {
  it('resolves all core chord qualities accurately', () => {
    const cases: Array<[string, number[], string[]]> = [
      ['C', [60, 64, 67], ['C', 'E', 'G']],
      ['Cm', [60, 63, 67], ['C', 'Eb', 'G']],
      ['C7', [60, 64, 67, 70], ['C', 'E', 'G', 'A#']],
      ['Cmaj7', [60, 64, 67, 71], ['C', 'E', 'G', 'B']],
      ['Cm7', [60, 63, 67, 70], ['C', 'Eb', 'G', 'Bb']],
      ['Cdim', [60, 63, 66], ['C', 'Eb', 'Gb']],
      ['Cdim7', [60, 63, 66, 69], ['C', 'Eb', 'Gb', 'A']],
      ['Cm7b5', [60, 63, 66, 70], ['C', 'Eb', 'Gb', 'Bb']],
      ['Caug', [60, 64, 68], ['C', 'E', 'G#']],
      ['Csus2', [60, 62, 67], ['C', 'D', 'G']],
      ['Csus4', [60, 65, 67], ['C', 'F', 'G']],
      ['Cadd9', [60, 64, 67, 74], ['C', 'E', 'G', 'D']],
      ['C6', [60, 64, 67, 69], ['C', 'E', 'G', 'A']],
      ['Cm6', [60, 63, 67, 69], ['C', 'Eb', 'G', 'A']],
      ['C9', [60, 64, 67, 70, 74], ['C', 'E', 'G', 'A#', 'D']],
      ['C5', [60, 67], ['C', 'G']],
    ];

    for (const [token, expectedMidi, expectedNames] of cases) {
      const res = getChordNotes(token);
      expect(res, `Failed for ${token}`).not.toBeNull();
      expect(res!.rootMidi).toBe(60);
      expect(res!.midiNotes).toEqual(expectedMidi);
      expect(res!.noteNames).toEqual(expectedNames);
      expect(res!.pitchClasses).toEqual(
        Array.from(new Set(expectedMidi.map((m) => m % 12))),
      );
    }
  });

  it('places slash bass notes strictly below rootMidi and supports brackets', () => {
    const gb = getChordNotes('[G/B]');
    expect(gb).not.toBeNull();
    expect(gb!.rootMidi).toBe(67); // G4
    expect(gb!.midiNotes[0]).toBe(59); // B3 below G4
    expect(gb!.noteNames[0]).toBe('B');
    expect(gb!.pitchClasses).toContain(11);

    const df = getChordNotes('D/F#');
    expect(df).not.toBeNull();
    expect(df!.rootMidi).toBe(62); // D4
    expect(df!.midiNotes[0]).toBe(54); // F#3 below D4
    expect(df!.noteNames[0]).toBe('F#');

    const cg = getChordNotes('C/G');
    expect(cg).not.toBeNull();
    expect(cg!.midiNotes[0]).toBe(55); // G3 below C4
  });

  it('returns null for invalid tokens and non-chord labels', () => {
    expect(getChordNotes('')).toBeNull();
    expect(getChordNotes('[Verse 1]')).toBeNull();
    expect(getChordNotes('[Điệp khúc]')).toBeNull();
    expect(getChordNotes('not-a-chord')).toBeNull();
  });
});

describe('chord theory: getDiatonicChords', () => {
  it('returns 7 diatonic chords for Major keys with proper spelling and roles', () => {
    const cMajor = getDiatonicChords('C');
    expect(cMajor).toHaveLength(7);
    expect(cMajor.map((d) => d.degree)).toEqual(['I', 'ii', 'iii', 'IV', 'V', 'vi', 'vii°']);
    expect(cMajor.map((d) => d.chord)).toEqual(['C', 'Dm', 'Em', 'F', 'G', 'Am', 'Bdim']);
    expect(cMajor[0].role).toBe('tonic');
    expect(cMajor[3].role).toBe('subdominant');
    expect(cMajor[4].role).toBe('dominant');
    expect(cMajor.every((d) => d.functionVi.length > 0)).toBe(true);

    const gMajor = getDiatonicChords('G');
    expect(gMajor.map((d) => d.chord)).toEqual(['G', 'Am', 'Bm', 'C', 'D', 'Em', 'F#dim']);

    const fMajor = getDiatonicChords('F');
    expect(fMajor.map((d) => d.chord)).toEqual(['F', 'Gm', 'Am', 'Bb', 'C', 'Dm', 'Edim']);
  });

  it('returns 7 diatonic chords for Minor keys', () => {
    const aMinor = getDiatonicChords('Am');
    expect(aMinor).toHaveLength(7);
    expect(aMinor.map((d) => d.degree)).toEqual(['i', 'ii°', 'III', 'iv', 'v', 'VI', 'VII']);
    expect(aMinor.map((d) => d.chord)).toEqual(['Am', 'Bdim', 'C', 'Dm', 'Em', 'F', 'G']);

    const dMinor = getDiatonicChords('Dm');
    expect(dMinor.map((d) => d.chord)).toEqual(['Dm', 'Edim', 'F', 'Gm', 'Am', 'Bb', 'C']);
  });

  it('defaults to C major when keySignature is empty and handles modulation strings', () => {
    expect(getDiatonicChords('').map((d) => d.chord)).toEqual([
      'C',
      'Dm',
      'Em',
      'F',
      'G',
      'Am',
      'Bdim',
    ]);
    expect(getDiatonicChords('Em -> Gm').map((d) => d.chord)).toEqual([
      'Em',
      'F#dim',
      'G',
      'Am',
      'Bm',
      'C',
      'D',
    ]);
  });
});

describe('chord theory: getCapoSuggestions', () => {
  it('maps sounding keys to open guitar shapes within Capo 0..7', () => {
    const bb = getCapoSuggestions('Bb');
    expect(bb.every((s) => s.capoFret >= 0 && s.capoFret <= 7)).toBe(true);
    expect(bb.map((s) => [s.capoFret, s.playKey])).toEqual([
      [1, 'A'],
      [3, 'G'],
      [6, 'E'],
    ]);

    const f = getCapoSuggestions('F');
    expect(f.map((s) => [s.capoFret, s.playKey])).toEqual([
      [1, 'E'],
      [3, 'D'],
      [5, 'C'],
    ]);

    const cm = getCapoSuggestions('Cm');
    expect(cm.map((s) => [s.capoFret, s.playKey])).toEqual([[3, 'Am']]);

    const bm = getCapoSuggestions('Bm');
    expect(bm.map((s) => [s.capoFret, s.playKey])).toEqual([
      [2, 'Am'],
      [7, 'Em'],
    ]);

    const c = getCapoSuggestions('C');
    expect(c[0]).toMatchObject({ capoFret: 0, playKey: 'C', soundingKey: 'C' });
  });
});

describe('chord theory: CHORD_PROGRESSIONS & resolveProgression', () => {
  it('defines all 7 required presets', () => {
    const ids = CHORD_PROGRESSIONS.map((p) => p.id);
    expect(ids).toEqual([
      'pop-ballad',
      'vpop-canon',
      'sad-ballad',
      'rnb-lofi',
      'indie',
      'acoustic-minor',
      'soul-blues',
    ]);
  });

  it('resolves all presets accurately in target and default keys', () => {
    expect(resolveProgression('pop-ballad', 'C')).toEqual(['C', 'G', 'Am', 'F']);
    expect(resolveProgression('pop-ballad', 'G')).toEqual(['G', 'D', 'Em', 'C']);
    expect(resolveProgression('vpop-canon', 'C')).toEqual([
      'C',
      'G',
      'Am',
      'Em',
      'F',
      'C',
      'F',
      'G',
    ]);
    expect(resolveProgression('sad-ballad', 'C')).toEqual(['Am', 'F', 'C', 'G']);
    expect(resolveProgression('rnb-lofi', 'C')).toEqual([
      'Dm7',
      'G7',
      'Cmaj7',
      'Am7',
    ]);
    expect(resolveProgression('indie', 'C')).toEqual(['F', 'G', 'Em', 'Am']);
    expect(resolveProgression('acoustic-minor', 'Am')).toEqual([
      'Am',
      'F',
      'C',
      'G',
    ]);
    expect(resolveProgression('acoustic-minor', '')).toEqual([
      'Am',
      'F',
      'C',
      'G',
    ]);
    expect(resolveProgression('soul-blues', 'C')).toEqual(['C7', 'F7', 'G7']);
    expect(resolveProgression('unknown-id', 'C')).toEqual([]);
  });
});

describe('chord theory: getGuitarVoicing', () => {
  it('provides standard-tuning voicings for 40+ common chords including barre and slash chords', () => {
    const commonChords = [
      'C', 'C#', 'Db', 'D', 'D#', 'Eb', 'E', 'F', 'F#', 'Gb', 'G', 'G#', 'Ab', 'A', 'Bb', 'B',
      'Cm', 'C#m', 'Dm', 'D#m', 'Em', 'Fm', 'F#m', 'Gm', 'G#m', 'Am', 'Bbm', 'Bm',
      'C7', 'D7', 'E7', 'F7', 'G7', 'A7', 'B7',
      'Cmaj7', 'Dmaj7', 'Fmaj7', 'Gmaj7', 'Amaj7',
      'Dm7', 'Em7', 'Am7', 'Bm7',
      'Csus4', 'Dsus2', 'Dsus4', 'Asus2', 'Asus4',
      'Cadd9', 'G/B', 'D/F#', 'C/G', 'Am/G', 'Bm7b5',
    ];

    expect(commonChords.length).toBeGreaterThanOrEqual(40);

    for (const chord of commonChords) {
      const voicing = getGuitarVoicing(chord);
      expect(voicing, `Missing guitar voicing for ${chord}`).not.toBeNull();
      expect(voicing!.frets).toHaveLength(6);
      expect(voicing!.baseFret).toBeGreaterThanOrEqual(1);
    }

    const fMajor = getGuitarVoicing('[F]');
    expect(fMajor?.frets).toEqual([1, 3, 3, 2, 1, 1]);
    expect(fMajor?.barre).toEqual({ fret: 1, fromString: 0, toString: 5 });

    const bm = getGuitarVoicing('Bm');
    expect(bm?.baseFret).toBe(2);
    expect(bm?.barre).toEqual({ fret: 2, fromString: 1, toString: 5 });
  });

  it('returns null gracefully for unsupported or invalid chords', () => {
    expect(getGuitarVoicing('F#13b9')).toBeNull();
    expect(getGuitarVoicing('[Verse 1]')).toBeNull();
    expect(getGuitarVoicing('')).toBeNull();
  });
});

describe('chord synth: Web Audio polyphonic synth & progression player', () => {
  const originalAudioContext = globalThis.AudioContext;

  afterEach(() => {
    vi.useRealTimers();
    if (originalAudioContext === undefined) {
      delete (globalThis as Record<string, unknown>).AudioContext;
    } else {
      globalThis.AudioContext = originalAudioContext;
    }
  });

  it('is SSR/jsdom-safe when AudioContext is absent', () => {
    delete (globalThis as Record<string, unknown>).AudioContext;
    expect(() => playChordPreview('Am', 0.8)).not.toThrow();
    expect(playChordPreview('Am', 0.8)).toBe(false);
    expect(playChordPreview('[Verse 1]')).toBe(false);
  });

  it('schedules oscillators and gain nodes when AudioContext is available', () => {
    const startMock = vi.fn();
    const stopMock = vi.fn();
    const connectMock = vi.fn();

    class FakeAudioContext {
      state = 'running';
      currentTime = 1.0;
      destination = {};
      resume = vi.fn().mockResolvedValue(undefined);

      createOscillator() {
        return {
          type: 'sine',
          frequency: { setValueAtTime: vi.fn() },
          connect: connectMock,
          start: startMock,
          stop: stopMock,
        };
      }

      createGain() {
        return {
          gain: {
            setValueAtTime: vi.fn(),
            linearRampToValueAtTime: vi.fn(),
            exponentialRampToValueAtTime: vi.fn(),
          },
          connect: connectMock,
        };
      }

      createBiquadFilter() {
        return {
          type: 'lowpass',
          frequency: { setValueAtTime: vi.fn() },
          connect: connectMock,
        };
      }
    }

    (globalThis as Record<string, unknown>).AudioContext = FakeAudioContext;

    expect(playChordPreview('Cmaj7', 0.6)).toBe(true);
    // Cmaj7 has 4 notes -> 4 oscillators started & stopped
    expect(startMock).toHaveBeenCalledTimes(4);
    expect(stopMock).toHaveBeenCalledTimes(4);
    expect(playChordPreview('[Chorus]')).toBe(false);
  });

  it('steps through chords on beat schedule and stops cleanly', () => {
    vi.useFakeTimers();
    delete (globalThis as Record<string, unknown>).AudioContext;

    const player = createProgressionPlayer();
    const steps: Array<[number, string]> = [];

    expect(player.isPlaying()).toBe(false);

    // 120 BPM, 2 beats per chord -> 1000ms per step
    player.start(['C', 'G', 'Am', 'F'], 120, 2, (idx, chord) => {
      steps.push([idx, chord]);
    });

    expect(player.isPlaying()).toBe(true);
    expect(steps).toEqual([[0, 'C']]);

    vi.advanceTimersByTime(1000);
    expect(steps).toEqual([
      [0, 'C'],
      [1, 'G'],
    ]);

    vi.advanceTimersByTime(3000);
    expect(steps).toEqual([
      [0, 'C'],
      [1, 'G'],
      [2, 'Am'],
      [3, 'F'],
      [0, 'C'],
    ]);

    player.stop();
    expect(player.isPlaying()).toBe(false);

    vi.advanceTimersByTime(5000);
    expect(steps).toHaveLength(5);
  });
});
