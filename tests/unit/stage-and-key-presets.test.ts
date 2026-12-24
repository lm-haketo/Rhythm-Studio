import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import {
  ChordInlineText,
  hasChordsOrCues,
  transposeLyricLine,
  transposeSections,
} from '../../src/features/workspace/ChordInlineText';
import {
  formatSemitoneDelta,
  KeyPresetsModal,
} from '../../src/features/workspace/KeyPresetsModal';
import {
  clampStageFontSize,
  DEFAULT_STAGE_FONT_SIZE,
  getStageBeatCount,
  TeleprompterModal,
} from '../../src/features/workspace/TeleprompterModal';
import { getSemitoneDelta, stripChordsForPhonology } from '../../src/engines/chord';
import { createDefaultBeatGrid } from '../../src/shared/timing';
import type { BeatGridConfig, KeyVariantPreset, LyricSection } from '../../src/shared/types';
import { useFlowStore } from '../../src/state/useFlowStore';
import { useUiStore } from '../../src/state/useUiStore';

const SAMPLE_SECTIONS: LyricSection[] = [
  {
    id: 'sec-1',
    type: 'verse',
    title: 'Verse 1',
    order: 0,
    notes: '',
    lines: [
      {
        id: 'line-1',
        text: '[Am] Đêm nay [G] mưa rơi (tacet)',
        barStart: 0,
        barSpan: 1,
        notes: '',
      },
      {
        id: 'line-2',
        text: '[F] Bước qua [E7] phố cũ [Verse 1]',
        barStart: 1,
        barSpan: 1,
        notes: '',
      },
    ],
  },
];

const SECTION_LABELS: Record<string, string> = {
  verse: 'Verse',
  hook: 'Hook',
};

function makeBeatGrid(
  bpm: number,
  numerator: 2 | 3 | 4 | 6 = 4,
  denominator: 4 | 8 = 4,
): BeatGridConfig {
  return {
    ...createDefaultBeatGrid(),
    bpm,
    timeSignature: { numerator, denominator },
  };
}

describe('ChordInlineText & transpose helpers', () => {
  afterEach(() => {
    cleanup();
  });

  it('renders [Chord] pills, (cue) badges, and leaves non-chord labels as plain text', () => {
    const { container } = render(
      React.createElement(ChordInlineText, {
        text: '[Am] Đêm nay [G/B] mưa rơi (tacet) [Verse 1]',
      }),
    );

    const chordEls = container.querySelectorAll('[data-chord]');
    expect(Array.from(chordEls).map((el) => el.getAttribute('data-chord'))).toEqual([
      'Am',
      'G/B',
    ]);

    const cueEls = container.querySelectorAll('[data-cue]');
    expect(Array.from(cueEls).map((el) => el.getAttribute('data-cue'))).toEqual([
      '(tacet)',
    ]);

    expect(container.textContent).toContain('[Verse 1]');
  });

  it('previews transposed chords non-destructively when transposeSemitones is set', () => {
    const { container } = render(
      React.createElement(ChordInlineText, {
        text: '[Am] Đêm nay [G] mưa rơi',
        transposeSemitones: 2,
      }),
    );

    const chordEls = container.querySelectorAll('[data-chord]');
    expect(Array.from(chordEls).map((el) => el.getAttribute('data-chord'))).toEqual([
      'Bm',
      'A',
    ]);
  });

  it('transposes lyric lines and sections without mutating input or non-chord tags', () => {
    const original = '[Am] Đêm nay [G/B] mưa rơi (tacet) [Điệp khúc]';
    const transposed = transposeLyricLine(original, 2);
    expect(transposed).toBe('[Bm] Đêm nay [A/C#] mưa rơi (tacet) [Điệp khúc]');

    const nextSections = transposeSections(SAMPLE_SECTIONS, 3);
    expect(nextSections[0].lines[0].text).toBe('[Cm] Đêm nay [A#] mưa rơi (tacet)');
    // Original stays untouched
    expect(SAMPLE_SECTIONS[0].lines[0].text).toBe('[Am] Đêm nay [G] mưa rơi (tacet)');
  });

  it('detects chords/cues and strips them cleanly for syllable counts', () => {
    expect(hasChordsOrCues('[Am] Đêm nay')).toBe(true);
    expect(hasChordsOrCues('Đêm nay (rall...)')).toBe(true);
    expect(hasChordsOrCues('Đêm nay mưa rơi')).toBe(false);

    const stripped = stripChordsForPhonology('[Am] Đêm nay [G] mưa rơi (tacet)');
    expect(stripped.split(/\s+/).length).toBe(4);
  });
});

describe('KeyPresetsModal & semitone delta math', () => {
  afterEach(() => {
    cleanup();
  });

  it('computes and formats semitone deltas accurately', () => {
    expect(getSemitoneDelta('Am', 'Cm')).toBe(3);
    expect(getSemitoneDelta('C', 'B')).toBe(-1);
    expect(formatSemitoneDelta(3)).toBe('+3 bán cung');
    expect(formatSemitoneDelta(-2)).toBe('-2 bán cung');
    expect(formatSemitoneDelta(0)).toBe('Cùng giọng (0)');
  });

  it('supports 1-click preset switching with computed getSemitoneDelta and CRUD', () => {
    const onApplyPreset = vi.fn();
    const onSaveVariants = vi.fn();
    const onUpdateKey = vi.fn();

    const presets: KeyVariantPreset[] = [
      { id: 'kv-1', label: 'Feat. Ca sĩ nữ', key: 'Cm', note: 'Nâng 3 bán cung' },
    ];

    render(
      React.createElement(KeyPresetsModal, {
        open: true,
        onClose: vi.fn(),
        currentKey: 'Am',
        keyVariants: presets,
        onUpdateKey,
        onSaveVariants,
        onApplyPreset,
      }),
    );

    expect(screen.getByText('+3 bán cung')).toBeInTheDocument();

    // 1-click switch
    fireEvent.click(screen.getByRole('button', { name: /Chuyển giọng/i }));
    expect(onApplyPreset).toHaveBeenCalledTimes(1);
    expect(onApplyPreset).toHaveBeenCalledWith(presets[0], 3);

    // Add a new preset
    fireEvent.change(screen.getByLabelText('Tên preset'), {
      target: { value: 'Bản Acoustic' },
    });
    fireEvent.change(screen.getByLabelText('Giọng đích của preset'), {
      target: { value: 'Gm' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Thêm preset/i }));

    expect(onSaveVariants).toHaveBeenCalledTimes(1);
    const savedList = onSaveVariants.mock.calls[0][0] as KeyVariantPreset[];
    expect(savedList).toHaveLength(2);
    expect(savedList[1].label).toBe('Bản Acoustic');
    expect(savedList[1].key).toBe('Gm');

    // Delete existing preset
    fireEvent.click(screen.getByLabelText('Xóa preset Feat. Ca sĩ nữ'));
    expect(onSaveVariants).toHaveBeenCalledTimes(2);
    expect(onSaveVariants.mock.calls[1][0]).toEqual([]);
  });
});

describe('TeleprompterModal (Stage Mode)', () => {
  beforeEach(() => {
    useUiStore.getState().updatePrefs({
      stageFontSize: DEFAULT_STAGE_FONT_SIZE,
      stageSplitColumn: true,
    });
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('calculates stage beat dot counts for 4/4, 3/4, and 6/8', () => {
    expect(getStageBeatCount({ numerator: 4, denominator: 4 })).toBe(4);
    expect(getStageBeatCount({ numerator: 3, denominator: 4 })).toBe(3);
    expect(getStageBeatCount({ numerator: 6, denominator: 8 })).toBe(6);
    expect(clampStageFontSize(10)).toBe(14);
    expect(clampStageFontSize(72)).toBe(48);
    expect(clampStageFontSize(28)).toBe(28);
  });

  it('binds real project beatGrid BPM & timeSignature and renders numerator beat dots with beat 1 accented', () => {
    const grid = makeBeatGrid(128, 6, 8);
    const { container } = render(
      React.createElement(TeleprompterModal, {
        title: 'Đêm Hà Nội',
        beatGrid: grid,
        musicalKey: 'Am',
        sections: SAMPLE_SECTIONS,
        sectionLabel: SECTION_LABELS,
        onClose: vi.fn(),
      }),
    );

    const bpmInput = screen.getByLabelText('BPM chế độ sân khấu') as HTMLInputElement;
    expect(bpmInput.value).toBe('128');
    expect(screen.getByText('6/8')).toBeInTheDocument();

    const dots = container.querySelectorAll('[data-beat-dot]');
    expect(dots).toHaveLength(6);
    expect(dots[0].getAttribute('data-accent')).toBe('true');
    expect(dots[1].getAttribute('data-accent')).toBe('false');
  });

  it('supports non-destructive preview transpose and explicit apply to project', () => {
    const onApplyTranspose = vi.fn();
    const { container } = render(
      React.createElement(TeleprompterModal, {
        title: 'Đêm Hà Nội',
        beatGrid: makeBeatGrid(110, 4, 4),
        musicalKey: 'Am',
        sections: SAMPLE_SECTIONS,
        sectionLabel: SECTION_LABELS,
        onClose: vi.fn(),
        onApplyTranspose,
      }),
    );

    // Initially Am and G
    expect(
      Array.from(container.querySelectorAll('[data-chord]')).map((el) =>
        el.getAttribute('data-chord'),
      ),
    ).toEqual(['Am', 'G', 'F', 'E7']);

    // Preview +2 semitones without mutating original sections
    const upBtn = screen.getByLabelText('Tăng nửa cung (xem trước)');
    fireEvent.click(upBtn);
    fireEvent.click(upBtn);

    expect(screen.getByTestId('stage-transpose-delta').textContent).toBe('+2');
    expect(
      Array.from(container.querySelectorAll('[data-chord]')).map((el) =>
        el.getAttribute('data-chord'),
      ),
    ).toEqual(['Bm', 'A', 'G', 'F#7']);
    // Original section data is untouched
    expect(SAMPLE_SECTIONS[0].lines[0].text).toBe('[Am] Đêm nay [G] mưa rơi (tacet)');
    expect(onApplyTranspose).not.toHaveBeenCalled();

    // Click apply button
    fireEvent.click(screen.getByRole('button', { name: /Áp dụng vào bài/i }));
    expect(onApplyTranspose).toHaveBeenCalledTimes(1);
    expect(onApplyTranspose).toHaveBeenCalledWith(2);
  });

  it('persists stage font size (14..48 + Reset 24px), 2-column split toggle, Tap Tempo, and Key modal trigger', () => {
    const onOpenKeyPresets = vi.fn();
    const onUpdateBpm = vi.fn();
    const tapSpy = vi
      .spyOn(useFlowStore.getState(), 'tapTempo')
      .mockReturnValue({ bpm: 132, confidence: 0.9 });

    render(
      React.createElement(TeleprompterModal, {
        title: 'Đêm Hà Nội',
        beatGrid: makeBeatGrid(96, 3, 4),
        musicalKey: 'Am',
        sections: SAMPLE_SECTIONS,
        sectionLabel: SECTION_LABELS,
        onClose: vi.fn(),
        onUpdateBpm,
        onOpenKeyPresets,
      }),
    );

    // Font zoom slider + Reset
    const slider = screen.getByLabelText('Cỡ chữ chế độ sân khấu') as HTMLInputElement;
    expect(slider.min).toBe('14');
    expect(slider.max).toBe('48');
    fireEvent.change(slider, { target: { value: '36' } });
    expect(useUiStore.getState().prefs.stageFontSize).toBe(36);

    fireEvent.click(screen.getByLabelText('Đặt lại cỡ chữ mặc định 24px'));
    expect(useUiStore.getState().prefs.stageFontSize).toBe(24);

    // Desktop 2-column split toggle
    const lyricsContainer = screen.getByTestId('stage-lyrics-container');
    expect(lyricsContainer.className).toContain('md:columns-2');

    const splitBtn = screen.getByRole('button', { name: /2 Cột/i });
    expect(splitBtn.className).toContain('hidden');
    expect(splitBtn.className).toContain('md:inline-flex');

    fireEvent.click(splitBtn);
    expect(useUiStore.getState().prefs.stageSplitColumn).toBe(false);
    expect(screen.getByTestId('stage-lyrics-container').className).not.toContain('md:columns-2');

    // Clickable Key badge opens KeyPresetsModal
    fireEvent.click(screen.getByRole('button', { name: /Am/i }));
    expect(onOpenKeyPresets).toHaveBeenCalledTimes(1);

    // Tap Tempo calls useFlowStore.tapTempo and updates BPM
    fireEvent.click(screen.getByRole('button', { name: /Tap Tempo/i }));
    expect(tapSpy).toHaveBeenCalledTimes(1);
    expect(onUpdateBpm).toHaveBeenCalledWith(132);
  });
});
