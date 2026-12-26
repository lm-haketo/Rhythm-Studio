import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  FilePlus2,
  Guitar,
  Maximize2,
  Music,
  Music2,
  Play,
  Plus,
  SlidersHorizontal,
  Square,
  Trash2,
  Volume2,
  X,
} from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { EmptyState } from '../../components/ui/EmptyState';
import {
  CHORD_PROGRESSIONS,
  createProgressionPlayer,
  getCapoSuggestions,
  getDiatonicChords,
  isValidChord,
  playChordPreview,
  resolveProgression,
  tokenizeChordsAndCues,
  transposeKeySignature,
  type DiatonicRole,
  type ProgressionPlayer,
} from '../../engines/chord';
import { clampBpm } from '../../shared/timing';
import { uid } from '../../shared/unicode';
import type { KeyVariantPreset, LyricLine } from '../../shared/types';
import { useFlowStore } from '../../state/useFlowStore';
import { useProjectStore } from '../../state/useProjectStore';
import { useUiStore } from '../../state/useUiStore';
import { transposeSections } from '../workspace/ChordInlineText';
import { KeyPresetsModal } from '../workspace/KeyPresetsModal';
import { TeleprompterModal } from '../workspace/TeleprompterModal';
import { ChordDiagram } from './ChordDiagram';

export const MAJOR_KEYS = [
  'C', 'Db', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B',
] as const;

export const MINOR_KEYS = [
  'Cm', 'C#m', 'Dm', 'Ebm', 'Em', 'Fm', 'F#m', 'Gm', 'G#m', 'Am', 'Bbm', 'Bm',
] as const;

export const ALL_24_KEYS = [...MAJOR_KEYS, ...MINOR_KEYS] as const;

const SECTION_LABEL: Record<string, string> = {
  intro: 'Intro',
  verse: 'Verse',
  pre_hook: 'Pre-hook',
  hook: 'Hook',
  bridge: 'Bridge',
  outro: 'Outro',
  skit: 'Skit',
};

const ROLE_STYLES: Record<DiatonicRole, string> = {
  tonic: 'border-amber-500/35 bg-amber-500/10 text-amber-700 dark:border-amber-400/35 dark:bg-amber-400/10 dark:text-amber-200',
  subdominant: 'border-sky-500/35 bg-sky-500/10 text-sky-700 dark:border-sky-400/35 dark:bg-sky-400/10 dark:text-sky-200',
  dominant: 'border-rose-500/35 bg-rose-500/10 text-rose-700 dark:border-rose-400/35 dark:bg-rose-400/10 dark:text-rose-200',
};

export function ChordStudioPage() {
  const project = useProjectStore((s) => s.getActiveProject());
  const createProject = useProjectStore((s) => s.createProject);
  const activeSectionId = useProjectStore((s) => s.activeSectionId);
  const activeLineId = useProjectStore((s) => s.activeLineId);
  const mutate = useProjectStore((s) => s.mutateActiveProject);
  const focus = useProjectStore((s) => s.setActiveFocus);
  const setView = useUiStore((s) => s.setView);
  const showToast = useUiStore((s) => s.showToast);

  const activeKey = project?.musicalKey?.trim() || 'C';
  const sections = project?.sections ?? [];
  const activeSection = sections.find((s) => s.id === activeSectionId) ?? sections[0];
  const activeLine =
    activeSection?.lines.find((l) => l.id === activeLineId) ?? activeSection?.lines[0];

  const diatonicChords = useMemo(() => getDiatonicChords(activeKey), [activeKey]);
  const capoSuggestions = useMemo(() => getCapoSuggestions(activeKey), [activeKey]);

  const [inspectedChord, setInspectedChord] = useState<string>(
    () => diatonicChords[0]?.chord ?? 'C',
  );
  const [selectedCapoFret, setSelectedCapoFret] = useState<number | null>(null);
  const [progression, setProgression] = useState<string[]>(() =>
    resolveProgression('pop-ballad', activeKey),
  );
  const [customChordInput, setCustomChordInput] = useState('');
  const [beatsPerChord, setBeatsPerChord] = useState<number>(4);
  const [isLoopPlaying, setIsLoopPlaying] = useState(false);
  const [activeStepIndex, setActiveStepIndex] = useState<number | null>(null);
  const [keyPresetsOpen, setKeyPresetsOpen] = useState(false);
  const [teleprompterOpen, setTeleprompterOpen] = useState(false);

  const playerRef = useRef<ProgressionPlayer | null>(null);

  // Ensure inspected chord defaults cleanly when key changes if previous chord is empty
  useEffect(() => {
    setSelectedCapoFret(null);
    if (diatonicChords[0]?.chord) {
      setInspectedChord(diatonicChords[0].chord);
    }
  }, [activeKey, diatonicChords]);

  // Cleanup progression player on unmount
  useEffect(() => {
    return () => {
      playerRef.current?.stop();
    };
  }, []);

  const stopLoop = () => {
    playerRef.current?.stop();
    setIsLoopPlaying(false);
    setActiveStepIndex(null);
  };

  if (!project) {
    return (
      <div className="mx-auto max-w-2xl p-6 sm:p-10">
        <EmptyState
          title="Chưa có dự án nào đang mở"
          description="Tạo nhanh một bản nháp để khám phá hợp âm, vòng hòa thanh và chèn trực tiếp vào lời bài hát."
          action={
            <div className="flex flex-wrap justify-center gap-2">
              <Button
                variant="primary"
                onClick={async () => {
                  await createProject({ title: 'Bản nháp mới', dialect: 'north' });
                  showToast('Đã tạo bản nháp mới.', 'ok');
                }}
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                Tạo bản nháp mới
              </Button>
              <Button variant="secondary" onClick={() => setView('projects')}>
                Mở dự án có sẵn
              </Button>
            </div>
          }
        />
      </div>
    );
  }

  const inspectAndPlay = (chord: string) => {
    const clean = chord.replace(/^\[|\]$/g, '').trim();
    if (!clean) return;
    setInspectedChord(clean);
    playChordPreview(clean);
  };

  const handleSelectKey = async (nextKey: string) => {
    await mutate((p) => ({ ...p, musicalKey: nextKey || undefined }));
    showToast(`Đã chọn giọng bài: ${nextKey}.`, 'ok');
  };

  const applyTransposeToProject = async (semitones: number, targetKey?: string) => {
    if (semitones === 0 && targetKey === undefined) return;
    await mutate((p) => {
      const nextSections =
        semitones !== 0 ? transposeSections(p.sections, semitones) : p.sections;
      const baseKey = p.musicalKey?.trim() || 'C';
      const nextKey =
        targetKey !== undefined
          ? targetKey
          : semitones !== 0
            ? transposeKeySignature(baseKey, semitones)
            : p.musicalKey;
      return {
        ...p,
        sections: nextSections,
        musicalKey: nextKey || undefined,
      };
    });
    if (targetKey) {
      showToast(
        semitones !== 0
          ? `Đã chuyển sang giọng ${targetKey} (${semitones > 0 ? `+${semitones}` : semitones} bán cung).`
          : `Đã chuyển giọng bài sang ${targetKey}.`,
        'ok',
      );
    } else if (semitones !== 0) {
      showToast(
        `Đã dịch toàn bộ hợp âm ${semitones > 0 ? `+${semitones}` : semitones} bán cung.`,
        'ok',
      );
    }
  };

  const handleSaveKeyVariants = async (variants: KeyVariantPreset[]) => {
    await mutate((p) => ({ ...p, keyVariants: variants }));
  };

  const handleApplyKeyPreset = async (preset: KeyVariantPreset, semitoneDelta: number) => {
    await applyTransposeToProject(semitoneDelta, preset.key);
    setKeyPresetsOpen(false);
  };

  const handleUpdateStageBpm = (bpm: number) => {
    const clamped = clampBpm(bpm);
    const nextGrid = { ...project.beatGrid, bpm: clamped };
    useFlowStore.getState().syncBeatGrid(nextGrid);
    void mutate((p) => ({ ...p, beatGrid: { ...p.beatGrid, bpm: clamped } }));
  };

  const insertChordIntoActiveLine = async (chord: string) => {
    if (!activeSection) return;
    const token = `[${chord}]`;
    const targetLine = activeLine ?? activeSection.lines[0];

    if (!targetLine) {
      const created: LyricLine = {
        id: uid('line'),
        text: `${token} `,
        barStart: 0,
        barSpan: 1,
        notes: '',
      };
      await mutate((p) => ({
        ...p,
        sections: p.sections.map((s) =>
          s.id === activeSection.id ? { ...s, lines: [created] } : s,
        ),
      }));
      focus(activeSection.id, created.id);
      showToast(`Đã chèn ${token} vào ${activeSection.title}.`, 'ok');
      return;
    }

    const prefix =
      targetLine.text.length > 0 && !targetLine.text.endsWith(' ') ? ' ' : '';
    const nextText = `${targetLine.text}${prefix}${token} `.normalize('NFC');

    await mutate((p) => ({
      ...p,
      sections: p.sections.map((s) =>
        s.id === activeSection.id
          ? {
              ...s,
              lines: s.lines.map((l) =>
                l.id === targetLine.id ? { ...l, text: nextText } : l,
              ),
            }
          : s,
      ),
    }));
    focus(activeSection.id, targetLine.id);
    showToast(`Đã chèn ${token} vào dòng ${targetLine.barStart + 1} (${activeSection.title}).`, 'ok');
  };

  const addChordToProgression = (chord: string) => {
    const clean = chord.replace(/^\[|\]$/g, '').trim();
    if (!clean) return;
    setProgression((prev) => [...prev, clean]);
    inspectAndPlay(clean);
  };

  const handleAddCustomChord = (e: React.FormEvent) => {
    e.preventDefault();
    const raw = customChordInput.trim();
    if (!raw) return;
    if (!isValidChord(raw)) {
      showToast(`"${raw}" không phải ký hiệu hợp âm hợp lệ.`, 'warn');
      return;
    }
    addChordToProgression(raw);
    setCustomChordInput('');
  };

  const removeProgressionAt = (index: number) => {
    stopLoop();
    setProgression((prev) => prev.filter((_, idx) => idx !== index));
  };

  const clearProgression = () => {
    stopLoop();
    setProgression([]);
  };

  const loadPresetProgression = (presetId: string) => {
    stopLoop();
    const resolved = resolveProgression(presetId, activeKey);
    setProgression(resolved);
    if (resolved[0]) {
      inspectAndPlay(resolved[0]);
    }
  };

  const togglePlayProgression = () => {
    if (isLoopPlaying) {
      stopLoop();
      return;
    }
    if (progression.length === 0) {
      showToast('Hãy thêm ít nhất 1 hợp âm vào vòng hòa thanh.', 'warn');
      return;
    }
    if (!playerRef.current) {
      playerRef.current = createProgressionPlayer();
    }
    setIsLoopPlaying(true);
    playerRef.current.start(
      progression,
      project.beatGrid.bpm,
      beatsPerChord,
      (stepIdx, chord) => {
        setActiveStepIndex(stepIdx);
        setInspectedChord(chord);
      },
    );
  };

  const insertProgressionIntoSection = async () => {
    if (!activeSection) return;
    if (progression.length === 0) {
      showToast('Vòng hợp âm đang trống.', 'warn');
      return;
    }
    const formatted = progression.map((c) => `[${c}]`).join('  ');
    const targetLine = activeLine;
    if (targetLine && targetLine.text.trim() === '') {
      await mutate((p) => ({
        ...p,
        sections: p.sections.map((s) =>
          s.id === activeSection.id
            ? {
                ...s,
                lines: s.lines.map((l) =>
                  l.id === targetLine.id ? { ...l, text: formatted } : l,
                ),
              }
            : s,
        ),
      }));
      focus(activeSection.id, targetLine.id);
    } else {
      const created: LyricLine = {
        id: uid('line'),
        text: formatted,
        barStart: activeSection.lines.length,
        barSpan: 1,
        notes: '',
      };
      await mutate((p) => ({
        ...p,
        sections: p.sections.map((s) =>
          s.id === activeSection.id
            ? {
                ...s,
                lines: [...s.lines, created].map((item, idx) => ({
                  ...item,
                  barStart: idx,
                })),
              }
            : s,
        ),
      }));
      focus(activeSection.id, created.id);
    }
    showToast(`Đã chèn vòng hợp âm vào ${activeSection.title}.`, 'ok');
  };

  const isCustomKey = !ALL_24_KEYS.includes(activeKey as (typeof ALL_24_KEYS)[number]);

  return (
    <div className="flex h-full min-h-0 min-w-0 flex-col overflow-x-hidden bg-canvas text-ink">
      {/* Top Key, Transpose, Capo & Stage Bar */}
      <header className="border-b border-line bg-panel/70 px-3.5 py-2.5 sm:px-6 sm:py-3">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2.5 sm:gap-3">
          <div className="flex flex-wrap items-center gap-2 sm:gap-2.5">
            <div className="flex items-center gap-2">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-amber-500/35 bg-amber-500/15 text-amber-600 dark:text-amber-300">
                <Music2 className="h-4 w-4" aria-hidden="true" />
              </div>
              <div>
                <h1 className="text-sm font-bold tracking-tight text-ink sm:text-base">
                  Hợp âm & Vòng hòa thanh
                </h1>
                <p className="text-[11px] text-ink-3">
                  {project.title} · {project.beatGrid.bpm} BPM
                </p>
              </div>
            </div>

            {/* 24-key selector + down/up transpose */}
            <div className="flex items-center gap-1 rounded-xl border border-line bg-well px-2 py-1">
              <label htmlFor="chord-studio-key-select" className="text-[11px] font-medium text-ink-3">
                Giọng:
              </label>
              <select
                id="chord-studio-key-select"
                aria-label="Chọn giọng bài"
                value={activeKey}
                onChange={(e) => void handleSelectKey(e.target.value)}
                className="bg-transparent font-mono text-xs font-semibold text-amber-700 outline-none dark:text-amber-300"
              >
                {isCustomKey && <option value={activeKey}>{activeKey}</option>}
                <optgroup label="Giọng Trưởng (Major)">
                  {MAJOR_KEYS.map((k) => (
                    <option key={k} value={k}>
                      {k}
                    </option>
                  ))}
                </optgroup>
                <optgroup label="Giọng Thứ (Minor)">
                  {MINOR_KEYS.map((k) => (
                    <option key={k} value={k}>
                      {k}
                    </option>
                  ))}
                </optgroup>
              </select>

              <span className="mx-1 h-4 w-px bg-line" aria-hidden="true" />

              <button
                type="button"
                aria-label="Hạ giọng toàn bài 1 bán cung"
                title="Hạ toàn bộ hợp âm 1 bán cung"
                onClick={() => void applyTransposeToProject(-1)}
                className="rounded p-1 text-ink-2 transition-colors hover:bg-hover hover:text-ink"
              >
                <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
              <button
                type="button"
                aria-label="Tăng giọng toàn bài 1 bán cung"
                title="Tăng toàn bộ hợp âm 1 bán cung"
                onClick={() => void applyTransposeToProject(1)}
                className="rounded p-1 text-ink-2 transition-colors hover:bg-hover hover:text-ink"
              >
                <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <Button
              size="sm"
              variant="secondary"
              className="whitespace-nowrap"
              onClick={() => setKeyPresetsOpen(true)}
            >
              <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
              Preset giọng
            </Button>
            <Button
              size="sm"
              variant="secondary"
              className="whitespace-nowrap"
              onClick={() => setTeleprompterOpen(true)}
            >
              <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
              Chế độ sân khấu
            </Button>
          </div>
        </div>

        {/* Capo Calculator chips */}
        {capoSuggestions.length > 0 && (
          <div className="mx-auto mt-2 flex max-w-6xl flex-nowrap items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5 sm:mt-2.5 sm:flex-wrap sm:overflow-visible sm:pb-0">
            <span className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap text-[11px] font-medium text-ink-3">
              <Guitar className="h-3.5 w-3.5 text-amber-500" aria-hidden="true" />
              Capo:
            </span>
            {capoSuggestions.map((s) => {
              const active = selectedCapoFret === s.capoFret;
              return (
                <button
                  key={`${s.capoFret}-${s.playKey}`}
                  type="button"
                  data-capo-chip={s.capoFret}
                  onClick={() => {
                    setSelectedCapoFret(active ? null : s.capoFret);
                    inspectAndPlay(s.playKey);
                  }}
                  className={`shrink-0 whitespace-nowrap rounded-lg border px-2 py-0.5 font-mono text-[11px] transition-colors ${
                    active
                      ? 'border-amber-500/60 bg-amber-500/20 font-semibold text-amber-800 dark:text-amber-200'
                      : 'border-line bg-well text-ink-2 hover:bg-hover hover:text-ink'
                  }`}
                >
                  {s.label}
                </button>
              );
            })}
          </div>
        )}
      </header>

      {/* Main Content */}
      <div className="min-h-0 flex-1 overflow-y-auto px-3.5 py-4 sm:px-6 sm:py-5">
        <div className="mx-auto grid min-w-0 max-w-6xl grid-cols-1 gap-4 sm:gap-5 lg:grid-cols-12">
          {/* Left / Main Column: Diatonic Palette + Progression Builder + Live Sheet */}
          <div className="min-w-0 space-y-4 sm:space-y-5 lg:col-span-7">
            {/* Diatonic Chord Palette */}
            <section className="rounded-2xl border border-line bg-panel p-3.5 sm:p-4">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-semibold text-ink">
                    Bảng hợp âm trong giọng {activeKey}
                  </h2>
                  <p className="text-xs text-ink-3">
                    Bấm vào hợp âm để nghe thử & xem thế bấm. Dùng + Vòng hoặc + Lời để thêm nhanh.
                  </p>
                </div>
                {activeSection && (
                  <span className="rounded-lg border border-line bg-well px-2 py-1 text-[11px] text-ink-2">
                    Đích: <strong className="text-ink">{activeSection.title}</strong>
                    {activeLine ? ` · Dòng ${activeLine.barStart + 1}` : ''}
                  </span>
                )}
              </div>

              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 xl:grid-cols-4 2xl:grid-cols-7">
                {diatonicChords.map((item) => {
                  const isInspected = inspectedChord === item.chord;
                  return (
                    <div
                      key={`${item.degree}-${item.chord}`}
                      data-diatonic-card={item.chord}
                      className={`flex flex-col justify-between rounded-xl border p-2 transition-all ${
                        isInspected
                          ? 'border-amber-500 bg-amber-500/15 shadow-sm'
                          : 'border-line bg-well hover:border-ink-3/50'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => inspectAndPlay(item.chord)}
                        title={item.functionVi}
                        className="flex flex-col items-start text-left"
                      >
                        <span
                          className={`rounded px-1.5 py-0.5 font-mono text-[10px] font-semibold ${ROLE_STYLES[item.role]}`}
                        >
                          {item.degree}
                        </span>
                        <span className="mt-1.5 font-mono text-base font-bold text-ink">
                          {item.chord}
                        </span>
                        <span className="mt-0.5 line-clamp-1 text-[10px] text-ink-3">
                          {item.functionVi.split(' (')[0]}
                        </span>
                      </button>

                      <div className="mt-2 flex flex-wrap items-center gap-1 border-t border-line/70 pt-1.5">
                        <button
                          type="button"
                          onClick={() => addChordToProgression(item.chord)}
                          aria-label={`Thêm ${item.chord} vào vòng`}
                          className="flex-1 whitespace-nowrap rounded bg-panel px-1 py-0.5 text-[10px] font-medium text-ink-2 hover:bg-hover hover:text-ink"
                        >
                          + Vòng
                        </button>
                        <button
                          type="button"
                          onClick={() => void insertChordIntoActiveLine(item.chord)}
                          aria-label={`Chèn ${item.chord} vào lời`}
                          className="flex-1 whitespace-nowrap rounded bg-panel px-1 py-0.5 text-[10px] font-medium text-amber-700 hover:bg-amber-500/15 dark:text-amber-300"
                        >
                          + Lời
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>

            {/* Progression Builder & Loop Player */}
            <section className="rounded-2xl border border-line bg-panel p-3.5 sm:p-4">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-semibold text-ink">
                    Vòng hòa thanh & Phát lặp ({project.beatGrid.bpm} BPM)
                  </h2>
                  <p className="text-xs text-ink-3">
                    Chọn mẫu vòng phổ biến hoặc tự ghép hợp âm rồi phát lặp theo nhịp dự án.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <label className="flex items-center gap-1 text-xs text-ink-3">
                    <span>Phách/hợp âm:</span>
                    <select
                      aria-label="Số phách mỗi hợp âm"
                      value={beatsPerChord}
                      onChange={(e) => {
                        stopLoop();
                        setBeatsPerChord(Number(e.target.value));
                      }}
                      className="rounded-lg border border-line bg-well px-1.5 py-1 font-mono text-xs text-ink outline-none"
                    >
                      <option value={2}>2</option>
                      <option value={4}>4</option>
                      <option value={8}>8</option>
                    </select>
                  </label>

                  <Button
                    size="sm"
                    variant={isLoopPlaying ? 'danger' : 'primary'}
                    onClick={togglePlayProgression}
                  >
                    {isLoopPlaying ? (
                      <>
                        <Square className="h-3.5 w-3.5" aria-hidden="true" />
                        Dừng
                      </>
                    ) : (
                      <>
                        <Play className="h-3.5 w-3.5" aria-hidden="true" />
                        Phát vòng
                      </>
                    )}
                  </Button>
                </div>
              </div>

              {/* Preset chips */}
              <div className="mb-3 flex flex-nowrap gap-1.5 overflow-x-auto no-scrollbar pb-0.5 sm:flex-wrap sm:overflow-visible sm:pb-0">
                {CHORD_PROGRESSIONS.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    title={preset.vibe}
                    onClick={() => loadPresetProgression(preset.id)}
                    className="shrink-0 whitespace-nowrap rounded-lg border border-line bg-well px-2.5 py-1 text-xs font-medium text-ink-2 transition-colors hover:border-amber-500/45 hover:bg-hover hover:text-ink"
                  >
                    {preset.name}
                  </button>
                ))}
              </div>

              {/* Active progression strip */}
              <div
                data-testid="progression-strip"
                className="flex min-h-[60px] flex-wrap items-center gap-2 rounded-xl border border-line bg-well p-2.5"
              >
                {progression.length === 0 ? (
                  <p className="text-xs text-ink-3">
                    Chưa có hợp âm nào trong vòng. Chọn mẫu ở trên hoặc bấm &ldquo;+ Vòng&rdquo;.
                  </p>
                ) : (
                  progression.map((chord, idx) => {
                    const isPlayingStep = isLoopPlaying && activeStepIndex === idx;
                    return (
                      <div
                        key={`${chord}-${idx}`}
                        data-progression-step={idx}
                        data-active-step={isPlayingStep ? 'true' : 'false'}
                        className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 font-mono text-sm font-semibold transition-all ${
                          isPlayingStep
                            ? 'scale-105 border-amber-500 bg-amber-500/25 text-amber-800 shadow-sm dark:text-amber-200'
                            : 'border-line bg-panel text-ink hover:border-amber-500/40'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => inspectAndPlay(chord)}
                          className="focus:outline-none"
                        >
                          {chord}
                        </button>
                        <button
                          type="button"
                          aria-label={`Xóa bước ${idx + 1} (${chord})`}
                          onClick={() => removeProgressionAt(idx)}
                          className="ml-0.5 rounded p-0.5 text-ink-3 hover:bg-hover hover:text-danger"
                        >
                          <X className="h-3 w-3" aria-hidden="true" />
                        </button>
                      </div>
                    );
                  })
                )}
              </div>

              {/* Custom add + Insert into section + Clear */}
              <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                <form onSubmit={handleAddCustomChord} className="flex items-center gap-1.5">
                  <input
                    type="text"
                    aria-label="Thêm hợp âm tùy chọn vào vòng"
                    placeholder="VD: G/B, Fmaj7..."
                    value={customChordInput}
                    onChange={(e) => setCustomChordInput(e.target.value)}
                    className="studio-input h-8 w-36 px-2.5 font-mono text-xs"
                  />
                  <Button type="submit" size="sm" variant="secondary">
                    <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                    Thêm
                  </Button>
                </form>

                <div className="flex flex-wrap items-center gap-1.5">
                  <Button
                    size="sm"
                    variant="secondary"
                    disabled={progression.length === 0 || !activeSection}
                    onClick={() => void insertProgressionIntoSection()}
                  >
                    <FilePlus2 className="h-3.5 w-3.5" aria-hidden="true" />
                    Chèn vòng hợp âm vào đoạn
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    disabled={progression.length === 0}
                    onClick={clearProgression}
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    Xóa vòng
                  </Button>
                </div>
              </div>
            </section>

            {/* Live Song Chord Sheet Preview */}
            <section className="rounded-2xl border border-line bg-panel p-3.5 sm:p-4">
              <div className="mb-3 flex items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-semibold text-ink">
                    Bản nháp hợp âm bài hát (Chord Sheet)
                  </h2>
                  <p className="text-xs text-ink-3">
                    Bấm vào bất kỳ thẻ hợp âm nào để nghe thử & xem sơ đồ phím/guitar. Bấm vào dòng để chọn vị trí chèn.
                  </p>
                </div>
                <Button
                  size="sm"
                  variant="ghost"
                  className="shrink-0 whitespace-nowrap"
                  onClick={() => setView('workspace')}
                >
                  Mở phòng viết lời
                </Button>
              </div>

              <div className="space-y-4">
                {sections.map((sec) => (
                  <div key={sec.id} className="space-y-1.5">
                    <div className="flex items-center gap-2 border-b border-line/60 pb-1">
                      <span className="rounded bg-elevated px-1.5 py-0.5 font-mono text-[10px] uppercase text-ink-3">
                        {SECTION_LABEL[sec.type] ?? sec.type}
                      </span>
                      <h3 className="text-xs font-semibold text-ink-2">{sec.title}</h3>
                    </div>

                    <div className="space-y-1">
                      {sec.lines.map((line) => {
                        const isTarget =
                          activeSection?.id === sec.id && activeLine?.id === line.id;
                        const segments = tokenizeChordsAndCues(line.text);
                        return (
                          <div
                            key={line.id}
                            onClick={() => focus(sec.id, line.id)}
                            className={`cursor-pointer rounded-lg px-2.5 py-1.5 text-sm leading-relaxed transition-colors ${
                              isTarget
                                ? 'border border-amber-500/35 bg-well'
                                : 'border border-transparent hover:bg-well/60'
                            }`}
                          >
                            <span className="mr-2 font-mono text-[10px] text-ink-3">
                              {String(line.barStart + 1).padStart(2, '0')}
                            </span>
                            {segments.length === 0 ? (
                              <span className="text-xs italic text-ink-3/60">(Dòng trống)</span>
                            ) : (
                              segments.map((seg, idx) => {
                                if (seg.kind === 'chord') {
                                  const rawChord = seg.chord.raw;
                                  return (
                                    <button
                                      key={idx}
                                      type="button"
                                      data-sheet-chord={rawChord}
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        inspectAndPlay(rawChord);
                                      }}
                                      className="mx-0.5 inline-flex items-baseline rounded border border-amber-500/40 bg-amber-500/15 px-1.5 py-0.5 font-mono text-xs font-semibold leading-none text-amber-800 transition-colors hover:bg-amber-500/30 dark:border-amber-400/40 dark:bg-amber-400/15 dark:text-amber-200"
                                    >
                                      {rawChord}
                                    </button>
                                  );
                                }
                                if (seg.kind === 'cue') {
                                  return (
                                    <span
                                      key={idx}
                                      className="mx-0.5 inline-flex items-baseline rounded border border-sky-500/30 bg-sky-500/10 px-1 py-0.5 font-mono text-[11px] italic leading-none text-sky-700 dark:text-sky-300"
                                    >
                                      {seg.value}
                                    </span>
                                  );
                                }
                                return <span key={idx}>{seg.value}</span>;
                              })
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            </section>
          </div>

          {/* Right Column: Chord Diagram Inspector */}
          <aside className="lg:col-span-5">
            <div className="sticky top-4 space-y-4 rounded-2xl border border-line bg-panel p-3.5 sm:p-4">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Music className="h-4 w-4 text-amber-500" aria-hidden="true" />
                  <h2 className="text-sm font-semibold text-ink">
                    Soi hợp âm (Piano & Guitar)
                  </h2>
                </div>
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => inspectAndPlay(inspectedChord)}
                >
                  <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                  Nghe thử
                </Button>
              </div>

              <ChordDiagram chord={inspectedChord} />

              <div className="flex flex-wrap items-center gap-2 border-t border-line pt-3">
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => addChordToProgression(inspectedChord)}
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  Thêm vào vòng
                </Button>
                <Button
                  size="sm"
                  variant="primary"
                  onClick={() => void insertChordIntoActiveLine(inspectedChord)}
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  Chèn [{inspectedChord}] vào lời
                </Button>
              </div>
            </div>
          </aside>
        </div>
      </div>

      {/* Key Presets Modal */}
      <KeyPresetsModal
        open={keyPresetsOpen}
        onClose={() => setKeyPresetsOpen(false)}
        currentKey={project.musicalKey}
        keyVariants={project.keyVariants ?? []}
        onUpdateKey={handleSelectKey}
        onSaveVariants={handleSaveKeyVariants}
        onApplyPreset={handleApplyKeyPreset}
      />

      {/* Stage Mode Modal */}
      {teleprompterOpen && (
        <TeleprompterModal
          title={project.title}
          beatGrid={project.beatGrid}
          musicalKey={project.musicalKey}
          sections={sections}
          sectionLabel={SECTION_LABEL}
          onClose={() => setTeleprompterOpen(false)}
          onUpdateBpm={handleUpdateStageBpm}
          onApplyTranspose={(semitones) => applyTransposeToProject(semitones)}
          onOpenKeyPresets={() => setKeyPresetsOpen(true)}
          disableEscapeClose={keyPresetsOpen}
        />
      )}
    </div>
  );
}
