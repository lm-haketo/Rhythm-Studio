import { useEffect, useMemo, useState } from 'react';
import { Copy, Pause, Play, Plus, Sparkles, Square, Trash2 } from 'lucide-react';
import { Badge, Button, EmptyState } from '../../components/ui';
import {
  applyFlowPattern,
  FLOW_PATTERN_PRESETS,
  tokenizeVietnameseLine,
} from '../../engines/flow-audio';
import { getTicksPerBar, ticksToSeconds } from '../../shared/timing';
import type {
  FlowPatternId,
  FlowRest,
  FlowSession,
  FlowToken,
  FlowVariation,
} from '../../shared/types/flow';
import type { LyricSection } from '../../shared/types/story';
import { uid } from '../../shared/unicode';
import { useFlowStore } from '../../state/useFlowStore';
import { useProjectStore } from '../../state/useProjectStore';
import { useUiStore } from '../../state/useUiStore';
import { BeatAudioPanel } from './BeatAudioPanel';
import { DensityPanel } from './DensityPanel';
import { FlowTimelineGrid } from './FlowTimelineGrid';
import { MicScratchRecorder } from './MicScratchRecorder';
import { StemMixerPanel } from './StemMixerPanel';

const PATTERN_IDS = Object.keys(FLOW_PATTERN_PRESETS) as FlowPatternId[];

function buildInitialTokensFromSection(
  section: LyricSection,
  ticksPerBar: number,
): FlowToken[] {
  const tokens: FlowToken[] = [];
  let barCursor = 0;

  for (const line of section.lines) {
    const syllables = tokenizeVietnameseLine(line.text, true);
    const span = line.barSpan > 0 ? line.barSpan : 1;
    const step =
      syllables.length > 0
        ? Math.max(24, Math.floor((span * ticksPerBar) / Math.max(1, syllables.length)))
        : 48;

    syllables.forEach((syl, idx) => {
      tokens.push({
        id: uid('ftok'),
        syllable: syl.text,
        sourceLineId: line.id,
        sourceTokenIndex: idx,
        startTick: barCursor * ticksPerBar + idx * step,
        durationTicks: Math.min(48, step),
        stress: idx === 0 ? 2 : 0,
        isAutoPlaced: true,
      });
    });

    barCursor += span;
  }

  return tokens;
}

type FlowMobileTab = 'timeline' | 'beat' | 'record';

export function FlowLabPage() {
  const [mobileTab, setMobileTab] = useState<FlowMobileTab>('timeline');
  const project = useProjectStore((s) =>
    s.projects.find((p) => p.id === s.activeProjectId) ?? null,
  );
  const activeSectionId = useProjectStore((s) => s.activeSectionId);
  const setActiveFocus = useProjectStore((s) => s.setActiveFocus);
  const mutateActiveProject = useProjectStore((s) => s.mutateActiveProject);
  const setView = useUiStore((s) => s.setView);
  const showToast = useUiStore((s) => s.showToast);

  const transport = useFlowStore((s) => s.transport);
  const togglePlay = useFlowStore((s) => s.togglePlay);
  const stop = useFlowStore((s) => s.stop);
  const syncBeatGrid = useFlowStore((s) => s.syncBeatGrid);
  const loadProjectStems = useFlowStore((s) => s.loadProjectStems);

  // Đồng bộ BeatGrid từ ProjectRecord (nguồn sự thật duy nhất)
  useEffect(() => {
    if (project?.beatGrid) {
      syncBeatGrid(project.beatGrid);
    }
  }, [project?.id, project?.beatGrid, syncBeatGrid]);

  // Nạp các stem của dự án vào StemMixerGraph khi mở hoặc đổi dự án
  useEffect(() => {
    void loadProjectStems(project?.stems);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [project?.id, loadProjectStems]);

  // Đã bỏ phím tắt Space trùng lặp — App.tsx xử lý Play/Pause toàn cục.

  const activeSection = useMemo(() => {
    if (!project) return undefined;
    return (
      project.sections.find((s) => s.id === activeSectionId) ??
      project.sections[0]
    );
  }, [project, activeSectionId]);

  const session: FlowSession | undefined = useMemo(() => {
    if (!project) return undefined;
    if (activeSection) {
      const found = project.flowSessions.find(
        (fs) => fs.sectionId === activeSection.id,
      );
      if (found) return found;
    }
    return project.flowSessions[0];
  }, [project, activeSection]);

  const activeVariation: FlowVariation | undefined = useMemo(() => {
    if (!session) return undefined;
    return (
      session.variations.find((v) => v.id === session.activeVariationId) ??
      session.variations[0]
    );
  }, [session]);

  if (!project) {
    return (
      <div className="p-6">
        <EmptyState
          title="Chưa có dự án nào đang mở"
          description="Tạo hoặc mở một dự án sáng tác để sử dụng Flow Lab, Beat Metronome và Flow Timeline."
          action={
            <Button variant="primary" onClick={() => setView('projects')}>
              Đi tới Quản lý Dự án
            </Button>
          }
        />
      </div>
    );
  }

  const grid = project.beatGrid;

  const ensureSessionAndUpdate = (
    updater: (s: FlowSession) => FlowSession,
  ) => {
    void mutateActiveProject((p) => {
      const targetSectionId = activeSection?.id;
      const existing = p.flowSessions.find(
        (fs) => fs.sectionId === targetSectionId,
      );
      if (existing) {
        return {
          ...p,
          flowSessions: p.flowSessions.map((fs) =>
            fs.id === existing.id ? updater(fs) : fs,
          ),
        };
      }
      const createdId = uid('flw');
      const baseVarId = uid('var');
      const fresh: FlowSession = {
        id: createdId,
        projectId: p.id,
        sectionId: targetSectionId,
        activeVariationId: baseVarId,
        variations: [
          {
            id: baseVarId,
            name: 'Take A — Gốc',
            sourceLineIds: activeSection?.lines.map((l) => l.id) ?? [],
            tokens: activeSection
              ? buildInitialTokensFromSection(
                  activeSection,
                  getTicksPerBar(grid.timeSignature),
                )
              : [],
            rests: [],
            updatedAt: Date.now(),
          },
        ],
        updatedAt: Date.now(),
      };
      return {
        ...p,
        flowSessions: [...p.flowSessions, updater(fresh)],
      };
    });
  };

  const handleLoadSectionToTimeline = (sec: LyricSection) => {
    const tokens = buildInitialTokensFromSection(
      sec,
      getTicksPerBar(grid.timeSignature),
    );
    ensureSessionAndUpdate((s) => ({
      ...s,
      updatedAt: Date.now(),
      variations: s.variations.map((v) =>
        v.id === (activeVariation?.id ?? s.activeVariationId)
          ? {
              ...v,
              sourceLineIds: sec.lines.map((l) => l.id),
              tokens,
              rests: [],
              updatedAt: Date.now(),
            }
          : v,
      ),
    }));
    showToast(`Đã nạp ${tokens.length} âm tiết từ "${sec.title}" vào Flow Timeline.`, 'ok');
  };

  const handleApplyPattern = (patternId: FlowPatternId) => {
    const ticksPerBar = getTicksPerBar(grid.timeSignature);
    const hasExistingTokens =
      Boolean(activeVariation) && (activeVariation?.tokens.length ?? 0) > 0;
    const baseTokens = hasExistingTokens
      ? activeVariation!.tokens
      : activeSection
        ? buildInitialTokensFromSection(activeSection, ticksPerBar)
        : [];
    if (baseTokens.length === 0) {
      showToast('Hãy thêm lời bài hát vào section trước khi áp dụng mẫu flow.', 'info');
      return;
    }
    const { tokens, rests } = applyFlowPattern(
      baseTokens,
      patternId,
      grid.timeSignature,
      0,
    );
    ensureSessionAndUpdate((s) => {
      const targetVarId =
        s.variations.find((v) => v.id === activeVariation?.id)?.id ??
        s.activeVariationId;
      return {
        ...s,
        updatedAt: Date.now(),
        variations: s.variations.map((v) =>
          v.id === targetVarId
            ? {
                ...v,
                sourceLineIds: hasExistingTokens
                  ? v.sourceLineIds
                  : activeSection?.lines.map((l) => l.id) ?? v.sourceLineIds,
                patternId,
                tokens,
                rests,
                updatedAt: Date.now(),
              }
            : v,
        ),
      };
    });
    showToast(`Đã áp dụng mẫu "${FLOW_PATTERN_PRESETS[patternId].nameVi}".`, 'info');
  };

  const handleAddVariation = (duplicateCurrent: boolean) => {
    ensureSessionAndUpdate((s) => {
      const nextIdx = s.variations.length + 1;
      const letter = String.fromCharCode(64 + nextIdx);
      const newVar: FlowVariation =
        duplicateCurrent && activeVariation
          ? {
              ...structuredClone(activeVariation),
              id: uid('var'),
              name: `Take ${letter} (Nhân bản)`,
              updatedAt: Date.now(),
            }
          : {
              id: uid('var'),
              name: `Take ${letter}`,
              sourceLineIds: activeSection?.lines.map((l) => l.id) ?? [],
              tokens: activeSection
                ? buildInitialTokensFromSection(
                    activeSection,
                    getTicksPerBar(grid.timeSignature),
                  )
                : [],
              rests: [],
              updatedAt: Date.now(),
            };
      return {
        ...s,
        activeVariationId: newVar.id,
        variations: [...s.variations, newVar],
        updatedAt: Date.now(),
      };
    });
  };

  const handleDeleteVariation = (varId: string) => {
    if (!session || session.variations.length <= 1) return;
    ensureSessionAndUpdate((s) => {
      const remaining = s.variations.filter((v) => v.id !== varId);
      return {
        ...s,
        variations: remaining,
        activeVariationId:
          s.activeVariationId === varId ? remaining[0].id : s.activeVariationId,
        updatedAt: Date.now(),
      };
    });
  };

  const handleUpdateTokensRests = (nextTokens: FlowToken[], nextRests: FlowRest[]) => {
    ensureSessionAndUpdate((s) => ({
      ...s,
      updatedAt: Date.now(),
      variations: s.variations.map((v) =>
        v.id === (activeVariation?.id ?? s.activeVariationId)
          ? { ...v, tokens: nextTokens, rests: nextRests, updatedAt: Date.now() }
          : v,
      ),
    }));
  };

  const variationStats = useMemo(() => {
    if (!activeVariation || activeVariation.tokens.length === 0) {
      return { count: 0, rests: 0, primaryStresses: 0, avgSyllablesPerSec: 0 };
    }
    const maxTick = activeVariation.tokens.reduce(
      (m, t) => Math.max(m, t.startTick + t.durationTicks),
      0,
    );
    const durSec = Math.max(0.5, ticksToSeconds(maxTick, grid));
    return {
      count: activeVariation.tokens.length,
      rests: activeVariation.rests.length,
      primaryStresses: activeVariation.tokens.filter((t) => t.stress === 2).length,
      avgSyllablesPerSec: Math.round((activeVariation.tokens.length / durSec) * 100) / 100,
    };
  }, [activeVariation, grid]);

  return (
    <div className="mx-auto min-w-0 max-w-7xl space-y-4 overflow-x-hidden p-3.5 sm:space-y-5 sm:p-6">
      {/* Header & Hardware Transport Pod */}
      <header className="flex flex-wrap items-center justify-between gap-3 sm:gap-4">
        <div>
          <span className="studio-label block">Phòng Thử Nhịp &amp; Beat</span>
          <h1 className="text-xl font-bold tracking-tight text-ink">
            Flow Lab &amp; Beat Studio
          </h1>
          <p className="mt-0.5 text-xs text-ink-2">
            Thử nghiệm nhịp điệu trên lưới beat PPQ=96, so sánh A/B variations và đồng bộ beat local.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 sm:gap-2.5">
          {project.sections.length > 0 && (
            <select
              aria-label="Chọn section"
              value={activeSection?.id ?? ''}
              onChange={(e) => setActiveFocus(e.target.value)}
              className="studio-input w-auto py-1.5 text-xs"
            >
              {project.sections.map((sec) => (
                <option key={sec.id} value={sec.id}>
                  {sec.title} ({sec.lines.length} dòng)
                </option>
              ))}
            </select>
          )}

          <div className="studio-well flex items-center gap-2 rounded-xl px-2.5 py-1.5">
            <Button
              variant="primary"
              size="sm"
              onClick={() => void togglePlay()}
              aria-label={transport.isPlaying ? 'Tạm dừng' : 'Phát'}
            >
              {transport.isPlaying ? (
                <Pause className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <Play className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              {transport.isPlaying ? 'Tạm dừng' : 'Phát'}
            </Button>
            <Button variant="ghost" size="sm" onClick={stop} aria-label="Dừng hẳn">
              <Square className="h-3.5 w-3.5" aria-hidden="true" />
            </Button>
            <div className="studio-readout flex items-center gap-2 rounded-md px-2.5 py-1 text-xs text-beat">
              <span
                className={`studio-led ${
                  transport.isPlaying ? 'bg-beat text-beat' : 'bg-ink-3 text-ink-3'
                }`}
              />
              <span>
                {transport.position.bar}.{transport.position.beat}.
                {String(transport.position.tickInBeat).padStart(2, '0')}
              </span>
            </div>
          </div>
        </div>
      </header>

      {/* Mobile Section Switcher */}
      <nav
        aria-label="Chọn khu vực Flow Lab"
        className="flex items-center gap-1 overflow-x-auto no-scrollbar rounded-xl border border-line bg-well p-1 md:hidden"
      >
        {(
          [
            ['timeline', 'Timeline'],
            ['beat', 'Beat & Stems'],
            ['record', 'Thu âm & Mật độ'],
          ] as const
        ).map(([tabId, label]) => {
          const active = mobileTab === tabId;
          return (
            <button
              key={tabId}
              type="button"
              aria-pressed={active}
              onClick={() => setMobileTab(tabId)}
              className={`shrink-0 flex-1 whitespace-nowrap rounded-lg px-2.5 py-2 text-xs font-medium transition-colors ${
                active
                  ? 'border border-line bg-panel font-semibold text-beat shadow-sm'
                  : 'text-ink-2 hover:text-ink'
              }`}
            >
              {label}
            </button>
          );
        })}
      </nav>

      {/* Beat & Stems Panel Group */}
      <div className={mobileTab === 'beat' ? 'block space-y-4 sm:space-y-5' : 'hidden md:block md:space-y-5'}>
        {/* Beat & Timing Console */}
        <BeatAudioPanel grid={grid} />

        {/* Synced Lyrics + Multitrack Stem Mixer */}
        <StemMixerPanel project={project} />
      </div>

      {/* Timeline Panel Group */}
      <div className={mobileTab === 'timeline' ? 'block space-y-4 sm:space-y-5' : 'hidden md:block md:space-y-5'}>
        {/* A/B Variations & 6 Flow Pattern Presets */}
        <section className="studio-card min-w-0 space-y-3.5 rounded-studio p-3.5 sm:space-y-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-2.5 sm:gap-3">
            <div className="flex min-w-0 max-w-full flex-wrap items-center gap-2">
              <span className="studio-label mr-1 shrink-0">A/B Variations</span>
              <div className="studio-tab-rail max-w-full flex-nowrap overflow-x-auto no-scrollbar sm:flex-wrap">
                {(session?.variations ?? []).map((v) => (
                  <div key={v.id} className="inline-flex shrink-0 items-center">
                    <button
                      type="button"
                      onClick={() =>
                        ensureSessionAndUpdate((s) => ({ ...s, activeVariationId: v.id }))
                      }
                      className={`whitespace-nowrap ${
                        v.id === activeVariation?.id ? 'studio-tab-active' : 'studio-tab'
                      }`}
                    >
                      {v.name}
                    </button>
                    {(session?.variations.length ?? 0) > 1 && (
                      <button
                        type="button"
                        aria-label={`Xóa ${v.name}`}
                        onClick={() => handleDeleteVariation(v.id)}
                        className="ml-0.5 rounded p-1 text-ink-3 transition-colors hover:text-danger"
                      >
                        <Trash2 className="h-3 w-3" aria-hidden="true" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
              <Button variant="secondary" size="sm" onClick={() => handleAddVariation(false)}>
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                Take mới
              </Button>
              {activeVariation && (
                <Button variant="ghost" size="sm" onClick={() => handleAddVariation(true)}>
                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                  Nhân bản để so sánh
                </Button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
              <Badge tone="neutral" className="font-mono tabular-nums">
                {variationStats.count} âm
              </Badge>
              <Badge tone="info" className="font-mono tabular-nums">
                {variationStats.avgSyllablesPerSec} âm/s
              </Badge>
              <Badge tone="beat" className="font-mono tabular-nums">
                {variationStats.primaryStresses} nhấn chính
              </Badge>
              <Badge tone="ok" className="font-mono tabular-nums">
                {variationStats.rests} khoảng nghỉ
              </Badge>
            </div>
          </div>

          {/* 6 Flow Patterns */}
          <div className="flex flex-nowrap gap-2 overflow-x-auto no-scrollbar pb-1 sm:grid sm:grid-cols-2 sm:gap-2.5 sm:overflow-visible sm:pb-0 lg:grid-cols-3">
            {PATTERN_IDS.map((pid) => {
              const preset = FLOW_PATTERN_PRESETS[pid];
              const isActive = activeVariation?.patternId === pid;
              return (
                <button
                  key={pid}
                  type="button"
                  onClick={() => handleApplyPattern(pid)}
                  title={preset.tipVi}
                  className={`studio-card-interactive w-[200px] shrink-0 rounded-xl p-3 text-left sm:w-auto ${
                    isActive ? 'border-beat/80 ring-1 ring-beat/40' : ''
                  }`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="whitespace-nowrap text-xs font-semibold text-ink sm:whitespace-normal">
                      {preset.nameVi}
                    </span>
                    <Sparkles className="h-3 w-3 shrink-0 text-beat" aria-hidden="true" />
                  </div>
                  <p className="mt-1 line-clamp-2 text-[11px] leading-snug text-ink-3">
                    {preset.descriptionVi}
                  </p>
                </button>
              );
            })}
          </div>
        </section>

        {/* Flow Timeline Drag & Drop */}
        <FlowTimelineGrid
          grid={grid}
          tokens={activeVariation?.tokens ?? []}
          rests={activeVariation?.rests ?? []}
          onUpdateVariation={handleUpdateTokensRests}
        />
      </div>

      {/* Mic Recorder & Density Panel Group */}
      <div className={mobileTab === 'record' ? 'block space-y-4 sm:space-y-5' : 'hidden md:block md:space-y-5'}>
        {/* Local-only Mic Scratch Recorder */}
        <MicScratchRecorder />

        {/* Density Analysis */}
        <DensityPanel
          section={activeSection}
          grid={grid}
          onLoadSectionToTimeline={handleLoadSectionToTimeline}
        />
      </div>
    </div>
  );
}
