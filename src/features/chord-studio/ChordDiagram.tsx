import { useMemo } from 'react';
import { getChordNotes, getGuitarVoicing, type GuitarVoicing } from '../../engines/chord';

export interface ChordDiagramProps {
  chord: string;
  showPiano?: boolean;
  showGuitar?: boolean;
  compact?: boolean;
  className?: string;
}

const WHITE_PCS = [0, 2, 4, 5, 7, 9, 11] as const;
const BLACK_KEY_OFFSETS: ReadonlyArray<{ pc: number; afterWhiteIndex: number }> = [
  { pc: 1, afterWhiteIndex: 0 }, // C#
  { pc: 3, afterWhiteIndex: 1 }, // D#
  { pc: 6, afterWhiteIndex: 3 }, // F#
  { pc: 8, afterWhiteIndex: 4 }, // G#
  { pc: 10, afterWhiteIndex: 5 }, // A#
];

const PC_LABELS = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'] as const;
const GUITAR_STRINGS = ['E', 'A', 'D', 'G', 'B', 'e'] as const;

function foldMidiToTwoOctaves(midi: number, startMidi = 60): number {
  let n = midi;
  while (n < startMidi) n += 12;
  while (n >= startMidi + 24) n -= 12;
  return n;
}

function PianoKeyboardSvg({
  chord,
  midiNotes,
  rootMidi,
  compact,
}: {
  chord: string;
  midiNotes: number[];
  rootMidi: number;
  compact?: boolean;
}) {
  const startMidi = 60; // C4..B5 (2 octaves)
  const whiteW = compact ? 18 : 22;
  const whiteH = compact ? 74 : 92;
  const blackW = compact ? 11 : 14;
  const blackH = compact ? 46 : 58;
  const totalW = whiteW * 14;

  const activeSet = useMemo(() => {
    const s = new Set<number>();
    for (const m of midiNotes) {
      s.add(foldMidiToTwoOctaves(m, startMidi));
    }
    return s;
  }, [midiNotes]);

  const foldedRoot = foldMidiToTwoOctaves(rootMidi, startMidi);
  const rootPc = ((rootMidi % 12) + 12) % 12;

  const whiteKeys: Array<{ midi: number; x: number; label: string; isActive: boolean; isRoot: boolean }> = [];
  for (let oct = 0; oct < 2; oct++) {
    for (let i = 0; i < WHITE_PCS.length; i++) {
      const pc = WHITE_PCS[i];
      const midi = startMidi + oct * 12 + pc;
      const whiteIdx = oct * 7 + i;
      const isActive = activeSet.has(midi);
      const isRoot = isActive && (midi === foldedRoot || pc === rootPc);
      whiteKeys.push({
        midi,
        x: whiteIdx * whiteW,
        label: PC_LABELS[pc],
        isActive,
        isRoot,
      });
    }
  }

  const blackKeys: Array<{ midi: number; x: number; label: string; isActive: boolean; isRoot: boolean }> = [];
  for (let oct = 0; oct < 2; oct++) {
    for (const bk of BLACK_KEY_OFFSETS) {
      const midi = startMidi + oct * 12 + bk.pc;
      const whiteIdx = oct * 7 + bk.afterWhiteIndex;
      const x = (whiteIdx + 1) * whiteW - blackW / 2;
      const isActive = activeSet.has(midi);
      const isRoot = isActive && (midi === foldedRoot || bk.pc === rootPc);
      blackKeys.push({
        midi,
        x,
        label: PC_LABELS[bk.pc],
        isActive,
        isRoot,
      });
    }
  }

  return (
    <svg
      data-diagram="piano"
      role="img"
      aria-label={`Sơ đồ phím piano 2 quãng tám cho hợp âm ${chord}`}
      viewBox={`0 0 ${totalW} ${whiteH}`}
      className="h-auto w-full max-w-[320px] select-none overflow-visible rounded-lg border border-line bg-well"
    >
      {whiteKeys.map((k) => {
        const fill = k.isRoot
          ? '#f59e0b'
          : k.isActive
            ? '#38bdf8'
            : '#f8fafc';
        return (
          <g key={k.midi}>
            <rect
              x={k.x}
              y={0}
              width={whiteW}
              height={whiteH}
              rx={2}
              fill={fill}
              stroke="#475569"
              strokeWidth={0.9}
              data-midi={k.midi}
              data-active={k.isActive ? 'true' : 'false'}
              data-root={k.isRoot ? 'true' : 'false'}
            />
            {(k.isActive || k.label === 'C') && (
              <text
                x={k.x + whiteW / 2}
                y={whiteH - 6}
                textAnchor="middle"
                fontSize={compact ? 7.5 : 8.5}
                fontWeight={k.isActive ? 700 : 500}
                fill={k.isActive ? '#0f172a' : '#64748b'}
              >
                {k.label}
              </text>
            )}
          </g>
        );
      })}

      {blackKeys.map((k) => {
        const fill = k.isRoot
          ? '#d97706'
          : k.isActive
            ? '#0284c7'
            : '#1e293b';
        return (
          <g key={k.midi}>
            <rect
              x={k.x}
              y={0}
              width={blackW}
              height={blackH}
              rx={2}
              fill={fill}
              stroke="#0f172a"
              strokeWidth={0.9}
              data-midi={k.midi}
              data-active={k.isActive ? 'true' : 'false'}
              data-root={k.isRoot ? 'true' : 'false'}
            />
            {k.isActive && (
              <circle
                cx={k.x + blackW / 2}
                cy={blackH - 8}
                r={2.5}
                fill="#ffffff"
              />
            )}
          </g>
        );
      })}
    </svg>
  );
}

function GuitarFretboardSvg({
  voicing,
  compact,
}: {
  voicing: GuitarVoicing;
  compact?: boolean;
}) {
  const stringCount = 6;
  const fretCount = 5;
  const padLeft = 24;
  const padRight = 14;
  const padTop = 22;
  const padBottom = 18;
  const stringGap = compact ? 18 : 22;
  const fretGap = compact ? 16 : 20;

  const boardW = (stringCount - 1) * stringGap;
  const boardH = fretCount * fretGap;
  const totalW = padLeft + boardW + padRight;
  const totalH = padTop + boardH + padBottom;

  const stringX = (idx: number) => padLeft + idx * stringGap;
  const fretLineY = (fretIdx: number) => padTop + fretIdx * fretGap;
  const dotY = (relativeFret: number) => padTop + (relativeFret - 0.5) * fretGap;

  return (
    <svg
      data-diagram="guitar"
      role="img"
      aria-label={`Thế bấm guitar cho hợp âm ${voicing.chord}`}
      viewBox={`0 0 ${totalW} ${totalH}`}
      className="h-auto w-full max-w-[175px] select-none rounded-lg border border-line bg-well p-1"
    >
      {/* Nut or baseFret label */}
      {voicing.baseFret === 1 ? (
        <line
          x1={padLeft - 1}
          y1={padTop}
          x2={padLeft + boardW + 1}
          y2={padTop}
          stroke="currentColor"
          strokeWidth={3.5}
          className="text-ink"
        />
      ) : (
        <text
          x={padLeft - 6}
          y={dotY(1) + 3}
          textAnchor="end"
          fontSize={9}
          fontWeight={700}
          className="fill-amber-500"
        >
          {voicing.baseFret}fr
        </text>
      )}

      {/* Horizontal fret lines */}
      {Array.from({ length: fretCount + 1 }, (_, f) => (
        <line
          key={`fret-${f}`}
          x1={padLeft}
          y1={fretLineY(f)}
          x2={padLeft + boardW}
          y2={fretLineY(f)}
          stroke="currentColor"
          strokeOpacity={0.35}
          strokeWidth={1}
          className="text-ink-2"
        />
      ))}

      {/* Vertical string lines */}
      {Array.from({ length: stringCount }, (_, s) => (
        <line
          key={`str-${s}`}
          x1={stringX(s)}
          y1={padTop}
          x2={stringX(s)}
          y2={padTop + boardH}
          stroke="currentColor"
          strokeOpacity={0.45}
          strokeWidth={1 + (5 - s) * 0.14}
          className="text-ink-2"
        />
      ))}

      {/* Barre indicator */}
      {voicing.barre && (() => {
        const relFret = voicing.barre.fret - voicing.baseFret + 1;
        if (relFret < 1 || relFret > fretCount) return null;
        const x1 = stringX(voicing.barre.fromString) - 5;
        const x2 = stringX(voicing.barre.toString) + 5;
        return (
          <rect
            data-guitar-barre="true"
            x={x1}
            y={dotY(relFret) - 5}
            width={Math.max(10, x2 - x1)}
            height={10}
            rx={5}
            fill="#f59e0b"
            fillOpacity={0.85}
          />
        );
      })()}

      {/* Open / muted markers + fretted dots */}
      {voicing.frets.map((fret, s) => {
        const x = stringX(s);
        if (fret === null) {
          return (
            <text
              key={`mark-${s}`}
              data-guitar-mute={s}
              x={x}
              y={padTop - 7}
              textAnchor="middle"
              fontSize={10}
              fontWeight={700}
              className="fill-ink-3"
            >
              ×
            </text>
          );
        }
        if (fret === 0) {
          return (
            <circle
              key={`mark-${s}`}
              data-guitar-open={s}
              cx={x}
              cy={padTop - 10}
              r={3.5}
              fill="none"
              stroke="currentColor"
              strokeWidth={1.4}
              className="text-emerald-400"
            />
          );
        }
        const relFret = fret - voicing.baseFret + 1;
        if (relFret < 1 || relFret > fretCount) return null;
        return (
          <circle
            key={`dot-${s}`}
            data-guitar-dot="true"
            data-string={s}
            data-fret={fret}
            cx={x}
            cy={dotY(relFret)}
            r={compact ? 4.5 : 5.5}
            fill="#f59e0b"
            stroke="#0f172a"
            strokeWidth={1}
          />
        );
      })}

      {/* String labels */}
      {GUITAR_STRINGS.map((label, s) => (
        <text
          key={`lbl-${s}`}
          x={stringX(s)}
          y={padTop + boardH + 13}
          textAnchor="middle"
          fontSize={8.5}
          className="fill-ink-3 font-mono"
        >
          {label}
        </text>
      ))}
    </svg>
  );
}

export function ChordDiagram({
  chord,
  showPiano = true,
  showGuitar = true,
  compact = false,
  className = '',
}: ChordDiagramProps) {
  const chordNotes = useMemo(() => getChordNotes(chord), [chord]);
  const guitarVoicing = useMemo(() => getGuitarVoicing(chord), [chord]);

  if (!chordNotes) {
    return (
      <div
        className={`rounded-xl border border-dashed border-line bg-well/60 p-3 text-xs text-ink-3 ${className}`}
      >
        Không nhận diện được hợp âm <span className="font-mono text-ink">{chord}</span>.
      </div>
    );
  }

  return (
    <div className={`space-y-2.5 ${className}`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="rounded-md border border-amber-500/35 bg-amber-500/15 px-2 py-0.5 font-mono text-sm font-bold text-amber-700 dark:border-amber-400/35 dark:bg-amber-400/15 dark:text-amber-200">
            {chord.replace(/^\[|\]$/g, '')}
          </span>
          <span className="font-mono text-xs text-ink-2">
            {chordNotes.noteNames.join(' · ')}
          </span>
        </div>
        <div className="flex items-center gap-2 text-[10px] text-ink-3">
          <span className="inline-flex items-center gap-1">
            <span className="h-2 w-2 rounded-full bg-amber-500" aria-hidden="true" />
            Âm chủ
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-2 w-2 rounded-full bg-sky-400" aria-hidden="true" />
            Nốt hợp âm
          </span>
        </div>
      </div>

      <div className="flex flex-wrap items-start gap-3">
        {showPiano && (
          <div className="min-w-0 flex-1 space-y-1">
            <p className="text-[11px] font-medium text-ink-3">Piano (2 quãng tám)</p>
            <PianoKeyboardSvg
              chord={chord}
              midiNotes={chordNotes.midiNotes}
              rootMidi={chordNotes.rootMidi}
              compact={compact}
            />
          </div>
        )}

        {showGuitar && guitarVoicing && (
          <div className="shrink-0 space-y-1">
            <p className="text-[11px] font-medium text-ink-3">Guitar (6 dây)</p>
            <GuitarFretboardSvg voicing={guitarVoicing} compact={compact} />
          </div>
        )}

        {showGuitar && !guitarVoicing && (
          <div className="flex min-w-[140px] items-center rounded-lg border border-dashed border-line bg-well/40 px-3 py-2 text-[11px] text-ink-3">
            Chưa có thế bấm guitar chuẩn cho {chord.replace(/^\[|\]$/g, '')}.
          </div>
        )}
      </div>
    </div>
  );
}
