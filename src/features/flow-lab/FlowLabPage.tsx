import { useEffect, useMemo } from 'react';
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
    const step = syllables.length > 0 ? Math.max(24, Math.floor((span * ticksPerBar) / Math.max(1, syllables.length))) : 48;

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

export function FlowLabPage() {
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

  // Đồng bộ BeatGrid từ ProjectRecord (nguồn sự thật duy nhất)
  useEffect(() => {
    if (project?.beatGrid) {
      syncBeatGrid(project.beatGrid);
    }
  }, [project?.id, project?.beatGrid, syncBeatGrid]);

  // Phím tắt Space để Play/Pause
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.code === 'Space') {
        e.preventDefault();
        void togglePlay();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [togglePlay]);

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
    if (!activeVariation) {
      if (activeSection) handleLoadSectionToTimeline(activeSection);
      return;
    }
    const { tokens, rests } = applyFlowPattern(
      activeVariation.tokens,
      patternId,
      grid.timeSignature,
      0,
    );
    ensureSessionAndUpdate((s) => ({
      ...s,
      updatedAt: Date.now(),
      variations: s.variations.map((v) =>
        v.id === activeVariation.id
          ? { ...v, patternId, tokens, rests, updatedAt: Date.now() }
          : v,
      ),
    }));
    showToast(`Đã áp dụng mẫu "${FLOW_PATTERN_PRESETS[patternId].nameVi}".`, 'info');
  };

  const handleAddVariation = (duplicateCurrent: boolean) => {
    ensureSessionAndUpdate((s) => {
      const nextIdx = s.variations.length + 1;
      const letter = String.fromCharCode(64 + nextIdx);
      const newVar: FlowVariation = duplicateCurrent && activeVariation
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

  // Thống kê A/B cho variation đang chọn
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
    <div className="p-4 sm:p-6 space-y-4 max-w-7xl mx-auto">
      {/* Header & Transport Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-bold text-ink">Flow Lab &amp; Beat Studio</h1>
          <p className="text-xs text-ink-2">
            Thử nghiệm nhịp điệu trên lưới beat PPQ=96, so sánh A/B variations và đồng bộ beat local.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {project.sections.length > 0 && (
            <select
              aria-label="Chọn section"
              value={activeSection?.id ?? ''}
              onChange={(e) => setActiveFocus(e.target.value)}
              className="rounded-lg border border-line bg-panel px-2.5 py-1.5 text-xs text-ink focus:border-beat focus:outline-none"
            >
              {project.sections.map((sec) => (
                <option key={sec.id} value={sec.id}>
                  {sec.title} ({sec.lines.length} dòng)
                </option>
              ))}
            </select>
          )}

          <div className="flex items-center gap-1.5 rounded-lg border border-line bg-panel px-2.5 py-1">
            <Button
              variant="primary"
              size="sm"
              onClick={() => void togglePlay()}
              aria-label={transport.isPlaying ? 'Tạm dừng' : 'Phát'}
            >
              {transport.isPlaying ? (
                <Pause className="h-3.5 w-3.5" />
              ) : (
                <Play className="h-3.5 w-3.5" />
              )}
              {transport.isPlaying ? 'Tạm dừng' : 'Phát'}
            </Button>
            <Button variant="ghost" size="sm" onClick={stop} aria-label="Dừng hẳn">
              <Square className="h-3.5 w-3.5" />
            </Button>
            <span className="ml-1 font-mono text-xs text-beat tabular-nums">
              {transport.position.bar}.{transport.position.beat}.
              {String(transport.position.tickInBeat).padStart(2, '0')}
            </span>
          </div>
        </div>
      </div>

      {/* Beat & Timing Settings */}
      <BeatAudioPanel grid={grid} />

      {/* A/B Variations & 6 Flow Pattern Presets */}
      <div className="rounded-studio border border-line bg-panel p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-xs font-semibold text-ink-2 mr-1">A/B Variations:</span>
            {(session?.variations ?? []).map((v) => (
              <div key={v.id} className="inline-flex items-center">
                <button
                  type="button"
                  onClick={() =>
                    ensureSessionAndUpdate((s) => ({ ...s, activeVariationId: v.id }))
                  }
                  className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                    v.id === activeVariation?.id
                      ? 'bg-beat text-canvas font-semibold'
                      : 'bg-elevated text-ink-2 hover:text-ink'
                  }`}
                >
                  {v.name}
                </button>
                {(session?.variations.length ?? 0) > 1 && (
                  <button
                    type="button"
                    aria-label={`Xóa ${v.name}`}
                    onClick={() => handleDeleteVariation(v.id)}
                    className="ml-0.5 rounded p-1 text-ink-3 hover:text-danger"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                )}
              </div>
            ))}
            <Button variant="secondary" size="sm" onClick={() => handleAddVariation(false)}>
              <Plus className="h-3.5 w-3.5" />
              Take mới
            </Button>
            {activeVariation && (
              <Button variant="ghost" size="sm" onClick={() => handleAddVariation(true)}>
                <Copy className="h-3.5 w-3.5" />
                Nhân bản để so sánh
              </Button>
            )}
          </div>

          <div className="flex items-center gap-2 text-xs font-mono text-ink-2 tabular-nums">
            <Badge tone="neutral">{variationStats.count} âm</Badge>
            <Badge tone="info">{variationStats.avgSyllablesPerSec} âm/s</Badge>
            <Badge tone="beat">{variationStats.primaryStresses} nhấn chính</Badge>
            <Badge tone="ok">{variationStats.rests} khoảng nghỉ</Badge>
          </div>
        </div>

        {/* 6 Flow Patterns */}
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
          {PATTERN_IDS.map((pid) => {
            const preset = FLOW_PATTERN_PRESETS[pid];
            const isActive = activeVariation?.patternId === pid;
            return (
              <button
                key={pid}
                type="button"
                onClick={() => handleApplyPattern(pid)}
                title={preset.tipVi}
                className={`rounded-lg border p-2.5 text-left transition-colors ${
                  isActive
                    ? 'border-beat bg-beat/15'
                    : 'border-line bg-canvas/60 hover:border-ink-3'
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="text-xs font-semibold text-ink">{preset.nameVi}</span>
                  <Sparkles className="h-3 w-3 text-beat shrink-0" />
                </div>
                <p className="mt-1 text-[11px] leading-snug text-ink-3 line-clamp-2">
                  {preset.descriptionVi}
                </p>
              </button>
            );
          })}
        </div>
      </div>

      {/* Flow Timeline Drag & Drop */}
      <FlowTimelineGrid
        grid={grid}
        tokens={activeVariation?.tokens ?? []}
        rests={activeVariation?.rests ?? []}
        onUpdateVariation={handleUpdateTokensRests}
      />

      {/* Density Analysis */}
      <DensityPanel
        section={activeSection}
        grid={grid}
        onLoadSectionToTimeline={handleLoadSectionToTimeline}
      />
    </div>
  );
}
