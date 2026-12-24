import { useMemo } from 'react';
import { tokenizeChordsAndCues, transposeChord } from '../../engines/chord';
import type { LyricSection } from '../../shared/types';

export interface ChordInlineTextProps {
  text: string;
  transposeSemitones?: number;
  preferFlat?: boolean;
  className?: string;
  compact?: boolean;
}

/**
 * Transposes all valid `[Chord]` tokens in a single lyric line by `semitones`,
 * leaving plain text, `(cue)` notes, and non-chord labels like `[Verse 1]` untouched.
 */
export function transposeLyricLine(
  text: string,
  semitones: number,
  preferFlat?: boolean,
): string {
  if (!text || semitones === 0) return text;
  return tokenizeChordsAndCues(text)
    .map((seg) =>
      seg.kind === 'chord'
        ? transposeChord(seg.value, semitones, preferFlat)
        : seg.value,
    )
    .join('');
}

/**
 * Returns a new sections array with every line's valid `[Chord]` tokens transposed.
 */
export function transposeSections(
  sections: LyricSection[],
  semitones: number,
  preferFlat?: boolean,
): LyricSection[] {
  if (semitones === 0) return sections;
  return sections.map((sec) => ({
    ...sec,
    lines: sec.lines.map((line) => ({
      ...line,
      text: transposeLyricLine(line.text, semitones, preferFlat),
    })),
  }));
}

/**
 * Returns true if a lyric line contains at least one valid `[Chord]` or `(cue)` token.
 */
export function hasChordsOrCues(text: string): boolean {
  if (!text) return false;
  return tokenizeChordsAndCues(text).some(
    (seg) => seg.kind === 'chord' || seg.kind === 'cue',
  );
}

/**
 * Renders lyric text with `[Chord]` pills and `(cue)` badges.
 * Supports non-destructive live preview transposition via `transposeSemitones`.
 */
export function ChordInlineText({
  text,
  transposeSemitones = 0,
  preferFlat,
  className,
  compact = false,
}: ChordInlineTextProps) {
  const segments = useMemo(() => tokenizeChordsAndCues(text), [text]);

  if (segments.length === 0) return null;

  const chordPillClass = compact
    ? 'mx-0.5 inline-flex items-baseline rounded border border-amber-500/35 bg-amber-500/15 px-1 py-0.5 font-mono text-[11px] font-semibold leading-none text-amber-800 dark:border-amber-400/35 dark:bg-amber-400/15 dark:text-amber-200'
    : 'mx-0.5 inline-flex items-baseline rounded-md border border-amber-500/35 bg-amber-500/15 px-1.5 py-0.5 font-mono text-[0.76em] font-semibold leading-none text-amber-800 dark:border-amber-400/35 dark:bg-amber-400/15 dark:text-amber-200';

  const cueBadgeClass = compact
    ? 'mx-0.5 inline-flex items-baseline rounded border border-sky-500/30 bg-sky-500/10 px-1 py-0.5 font-mono text-[10px] italic leading-none text-sky-700 dark:border-sky-400/30 dark:bg-sky-400/10 dark:text-sky-300'
    : 'mx-0.5 inline-flex items-baseline rounded-md border border-sky-500/30 bg-sky-500/10 px-1.5 py-0.5 font-mono text-[0.72em] italic leading-none text-sky-700 dark:border-sky-400/30 dark:bg-sky-400/10 dark:text-sky-300';

  return (
    <span className={className}>
      {segments.map((seg, idx) => {
        if (seg.kind === 'chord') {
          const displayed =
            transposeSemitones !== 0
              ? transposeChord(seg.chord.raw, transposeSemitones, preferFlat)
              : seg.chord.raw;
          return (
            <span key={idx} data-chord={displayed} className={chordPillClass}>
              {displayed}
            </span>
          );
        }
        if (seg.kind === 'cue') {
          return (
            <span key={idx} data-cue={seg.value} className={cueBadgeClass}>
              {seg.value}
            </span>
          );
        }
        return <span key={idx}>{seg.value}</span>;
      })}
    </span>
  );
}
