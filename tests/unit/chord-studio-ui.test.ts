import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { LeftSidebar } from '../../src/components/layout/LeftSidebar';
import { MobileNav } from '../../src/components/layout/MobileNav';
import * as chordEngine from '../../src/engines/chord';
import { ChordDiagram } from '../../src/features/chord-studio/ChordDiagram';
import { ALL_24_KEYS, ChordStudioPage } from '../../src/features/chord-studio/ChordStudioPage';
import { WorkspacePage } from '../../src/features/workspace/WorkspacePage';
import { createProjectRecord } from '../../src/shared/defaults';
import type { ProjectRecord } from '../../src/shared/types';
import { useProjectStore } from '../../src/state/useProjectStore';
import { useUiStore } from '../../src/state/useUiStore';
import { projectsRepo } from '../../src/storage/repos';

function makeTestProject(overrides: Partial<ProjectRecord> = {}): ProjectRecord {
  const base = createProjectRecord({ title: 'Đêm Mưa Sài Gòn', dialect: 'north' });
  return {
    ...base,
    id: 'prj-chord-test',
    musicalKey: 'Am',
    beatGrid: { ...base.beatGrid, bpm: 120 },
    sections: [
      {
        id: 'sec-1',
        type: 'verse',
        title: 'Verse 1',
        order: 0,
        notes: '',
        lines: [
          {
            id: 'line-1',
            text: '[Am] Đêm nay [G] mưa rơi bên thềm',
            barStart: 0,
            barSpan: 1,
            notes: '',
          },
          {
            id: 'line-2',
            text: '[F] Bước chân [Em] nghe quen thuộc',
            barStart: 1,
            barSpan: 1,
            notes: '',
          },
        ],
      },
    ],
    ...overrides,
  };
}

function seedActiveProject(project: ProjectRecord) {
  useProjectStore.setState({
    projects: [project],
    activeProjectId: project.id,
    activeSectionId: project.sections[0]?.id ?? null,
    activeLineId: project.sections[0]?.lines[0]?.id ?? null,
    selection: null,
    versions: [],
    isLoading: false,
    saveStatus: 'saved',
  });
}

describe('Chord Studio routing & navigation', () => {
  beforeEach(() => {
    window.location.hash = '#/dashboard';
    useUiStore.getState().setView('dashboard');
  });

  afterEach(() => {
    cleanup();
  });

  it('accepts chord-studio in useUiStore hash routing and navigation', () => {
    useUiStore.getState().setView('chord-studio');
    expect(useUiStore.getState().activeView).toBe('chord-studio');
    expect(window.location.hash).toBe('#/chord-studio');

    window.location.hash = '#/chord-studio';
    useUiStore.getState().syncFromHash();
    expect(useUiStore.getState().activeView).toBe('chord-studio');
  });

  it('renders Hợp âm nav item in LeftSidebar and MobileNav and navigates to chord-studio', () => {
    render(
      React.createElement(
        React.Fragment,
        null,
        React.createElement(LeftSidebar),
        React.createElement(MobileNav),
      ),
    );

    const chordButtons = screen.getAllByRole('button', { name: 'Hợp âm' });
    expect(chordButtons.length).toBeGreaterThanOrEqual(2);

    fireEvent.click(chordButtons[0]);
    expect(useUiStore.getState().activeView).toBe('chord-studio');
  });
});

describe('ChordDiagram SVG component', () => {
  afterEach(() => {
    cleanup();
  });

  it('renders a 2-octave SVG Piano highlighting chord tones & root and SVG Guitar fretboard for Am', () => {
    const { container } = render(React.createElement(ChordDiagram, { chord: 'Am' }));

    const pianoSvg = container.querySelector('svg[data-diagram="piano"]');
    expect(pianoSvg).not.toBeNull();
    const activeKeys = pianoSvg!.querySelectorAll('[data-active="true"]');
    const rootKeys = pianoSvg!.querySelectorAll('[data-root="true"]');
    expect(activeKeys.length).toBeGreaterThanOrEqual(3);
    expect(rootKeys.length).toBeGreaterThanOrEqual(1);

    const guitarSvg = container.querySelector('svg[data-diagram="guitar"]');
    expect(guitarSvg).not.toBeNull();
    const dots = guitarSvg!.querySelectorAll('[data-guitar-dot="true"]');
    expect(dots.length).toBe(3); // Am open voicing has 3 fretted fingers
    expect(guitarSvg!.querySelectorAll('[data-guitar-mute]').length).toBe(1);
    expect(guitarSvg!.querySelectorAll('[data-guitar-open]').length).toBe(2);
  });

  it('renders barre indicator for F major and omits guitar SVG gracefully when voicing is unavailable', () => {
    const { container, rerender } = render(React.createElement(ChordDiagram, { chord: 'F' }));
    expect(container.querySelector('[data-guitar-barre="true"]')).not.toBeNull();

    // F#m9 has valid piano notes but no entry in guitar voicing dictionary
    rerender(React.createElement(ChordDiagram, { chord: 'F#m9' }));
    expect(container.querySelector('svg[data-diagram="piano"]')).not.toBeNull();
    expect(container.querySelector('svg[data-diagram="guitar"]')).toBeNull();
  });
});

describe('ChordStudioPage', () => {
  beforeEach(() => {
    vi.spyOn(projectsRepo, 'put').mockResolvedValue(undefined);
    seedActiveProject(makeTestProject());
  });

  afterEach(() => {
    cleanup();
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('renders 24-key selector, Capo suggestions, and 7 diatonic chords for active key', () => {
    const { container } = render(React.createElement(ChordStudioPage));

    const select = screen.getByLabelText('Chọn giọng bài') as HTMLSelectElement;
    expect(select.value).toBe('Am');
    expect(select.querySelectorAll('option').length).toBe(ALL_24_KEYS.length);

    // 7 diatonic chords of Am
    const cards = container.querySelectorAll('[data-diatonic-card]');
    expect(cards).toHaveLength(7);
    expect(Array.from(cards).map((c) => c.getAttribute('data-diatonic-card'))).toEqual([
      'Am',
      'Bdim',
      'C',
      'Dm',
      'Em',
      'F',
      'G',
    ]);

    // Capo suggestions for Am (Capo 0 -> Am, Capo 5 -> Em, Capo 7 -> Dm)
    const capoChips = container.querySelectorAll('[data-capo-chip]');
    expect(capoChips.length).toBeGreaterThanOrEqual(2);
  });

  it('plays audio preview & updates diagram when clicking diatonic chord or song sheet pill', () => {
    const playSpy = vi.spyOn(chordEngine, 'playChordPreview').mockReturnValue(true);
    const { container } = render(React.createElement(ChordStudioPage));

    // Click F in diatonic palette
    const fCard = container.querySelector('[data-diatonic-card="F"]')!;
    fireEvent.click(fCard.querySelector('button')!);
    expect(playSpy).toHaveBeenCalledWith('F');
    expect(
      container.querySelector('svg[data-diagram="piano"]')?.getAttribute('aria-label'),
    ).toContain('F');

    // Click [G] pill in live song chord sheet
    const sheetG = container.querySelector('[data-sheet-chord="G"]')!;
    fireEvent.click(sheetG);
    expect(playSpy).toHaveBeenCalledWith('G');
    expect(
      container.querySelector('svg[data-diagram="piano"]')?.getAttribute('aria-label'),
    ).toContain('G');
  });

  it('builds progression from presets & + Vòng, plays/stops loop synced to BPM, and inserts into section', async () => {
    vi.useFakeTimers();
    const playSpy = vi.spyOn(chordEngine, 'playChordPreview').mockReturnValue(true);
    const { container } = render(React.createElement(ChordStudioPage));

    // Load Acoustic Minor preset in Am -> Am, F, C, G
    fireEvent.click(screen.getByRole('button', { name: 'Acoustic Minor' }));
    const steps = () =>
      Array.from(container.querySelectorAll('[data-progression-step]')).map(
        (el) => el.querySelector('button')?.textContent,
      );
    expect(steps()).toEqual(['Am', 'F', 'C', 'G']);

    // Add Dm via + Vòng
    fireEvent.click(screen.getByLabelText('Thêm Dm vào vòng'));
    expect(steps()).toEqual(['Am', 'F', 'C', 'G', 'Dm']);

    // Play loop at 120 BPM, 4 beats/chord => 2000ms per step
    fireEvent.click(screen.getByRole('button', { name: /Phát vòng/i }));
    expect(
      container.querySelector('[data-progression-step="0"]')?.getAttribute('data-active-step'),
    ).toBe('true');

    vi.advanceTimersByTime(2000);
    await vi.runOnlyPendingTimersAsync().catch(() => undefined);
    expect(playSpy).toHaveBeenCalled();

    // Stop loop
    fireEvent.click(screen.getByRole('button', { name: /Dừng/i }));

    // Insert progression into section
    vi.useRealTimers();
    fireEvent.click(screen.getByRole('button', { name: /Chèn vòng hợp âm vào đoạn/i }));
    await waitFor(() => {
      const lines = useProjectStore.getState().getActiveProject()?.sections[0].lines ?? [];
      expect(lines.some((l) => l.text === '[Am]  [F]  [C]  [G]  [Dm]')).toBe(true);
    });

    // Clear progression
    fireEvent.click(screen.getByRole('button', { name: /Xóa vòng/i }));
    expect(steps()).toEqual([]);
  });

  it('inserts [Chord] into active lyric line via + Lời and transposes entire project', async () => {
    vi.spyOn(chordEngine, 'playChordPreview').mockReturnValue(true);
    render(React.createElement(ChordStudioPage));

    // + Lời on C
    fireEvent.click(screen.getByLabelText('Chèn C vào lời'));
    await waitFor(() => {
      const line1 = useProjectStore.getState().getActiveProject()?.sections[0].lines[0].text;
      expect(line1).toContain('[C]');
    });

    // Transpose +1 semitone: Am -> Bbm / A#m
    fireEvent.click(screen.getByLabelText('Tăng giọng toàn bài 1 bán cung'));
    await waitFor(() => {
      const proj = useProjectStore.getState().getActiveProject();
      expect(proj?.musicalKey).toBe('A#m');
      expect(proj?.sections[0].lines[0].text).toContain('[A#m]');
    });
  });

  it('opens KeyPresetsModal and Stage Mode (TeleprompterModal) from header actions', () => {
    render(React.createElement(ChordStudioPage));

    fireEvent.click(screen.getByRole('button', { name: /Preset giọng/i }));
    expect(screen.getByText('Giọng bài & Preset chuyển giọng')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Chế độ sân khấu/i }));
    expect(screen.getByRole('dialog', { name: 'Chế độ sân khấu' })).toBeInTheDocument();
  });
});

describe('WorkspacePage Quick Chord Bar ("Thanh hợp âm")', () => {
  beforeEach(() => {
    vi.spyOn(projectsRepo, 'put').mockResolvedValue(undefined);
    seedActiveProject(makeTestProject());
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('toggles Quick Chord Bar, displays 7 diatonic chords, plays audio and inserts [Chord] into active line', async () => {
    const playSpy = vi.spyOn(chordEngine, 'playChordPreview').mockReturnValue(true);
    const { container } = render(React.createElement(WorkspacePage));

    // Initially hidden
    expect(screen.queryByTestId('quick-chord-bar')).toBeNull();

    // Toggle on
    fireEvent.click(screen.getByRole('button', { name: /Thanh hợp âm/i }));
    const bar = screen.getByTestId('quick-chord-bar');
    expect(bar).toBeInTheDocument();

    const buttons = bar.querySelectorAll('[data-quick-chord]');
    expect(buttons).toHaveLength(7);

    // Click Dm to insert [Dm] into active line + preview audio
    fireEvent.click(container.querySelector('[data-quick-chord="Dm"]')!);
    expect(playSpy).toHaveBeenCalledWith('Dm');
    await waitFor(() => {
      const line1 = useProjectStore.getState().getActiveProject()?.sections[0].lines[0].text;
      expect(line1).toContain('[Dm]');
    });
  });
});
