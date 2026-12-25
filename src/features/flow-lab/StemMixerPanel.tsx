import { useMemo, useRef, useState } from 'react';
import {
  Disc3,
  Drum,
  Layers,
  Mic,
  Music,
  Sliders,
  Sparkles,
  Trash2,
  Upload,
  Volume2,
  Waves,
} from 'lucide-react';
import { Badge, Button } from '../../components/ui';
import { tokenizeChordsAndCues } from '../../engines/chord';
import { computeStemEffectiveGains } from '../../engines/flow-audio';
import { LIMITS } from '../../shared/limits';
import { getTicksPerBar } from '../../shared/timing';
import type { TimeSignature } from '../../shared/types/flow';
import type { ProjectRecord, StemRole } from '../../shared/types/project';
import type { LyricSection } from '../../shared/types/story';
import { useFlowStore } from '../../state/useFlowStore';
import { useUiStore } from '../../state/useUiStore';

export interface SyncedLyricRow {
  sectionId: string;
  sectionTitle: string;
  lineId: string;
  text: string;
  barStart: number;
  barSpan: number;
  startTick: number;
  endTick: number;
}

/**
 * Pure helper computing the exact seek tick for a 0-based bar offset using `getTicksPerBar`.
 */
export function computeLineSeekTick(
  barStart: number,
  timeSignature: TimeSignature,
): number {
  const ticksPerBar = getTicksPerBar(timeSignature);
  return Math.max(0, Math.round(barStart * ticksPerBar));
}

/**
 * Builds sequentially placed lyric rows across project sections with exact tick boundaries.
 */
export function buildSyncedLyricRows(
  sections: ReadonlyArray<LyricSection>,
  timeSignature: TimeSignature,
): SyncedLyricRow[] {
  const ticksPerBar = getTicksPerBar(timeSignature);
  const rows: SyncedLyricRow[] = [];
  let barCursor = 0;

  for (const section of sections) {
    for (const line of section.lines) {
      const span = line.barSpan > 0 ? line.barSpan : 1;
      const startTick = computeLineSeekTick(barCursor, timeSignature);
      const endTick = Math.max(
        startTick + 1,
        Math.round((barCursor + span) * ticksPerBar),
      );
      rows.push({
        sectionId: section.id,
        sectionTitle: section.title,
        lineId: line.id,
        text: line.text,
        barStart: barCursor,
        barSpan: span,
        startTick,
        endTick,
      });
      barCursor += span;
    }
  }

  return rows;
}

const STEM_ROLES: { value: StemRole; label: string }[] = [
  { value: 'beat', label: 'Beat' },
  { value: 'drums', label: 'Trống' },
  { value: 'bass', label: 'Bass' },
  { value: 'melody', label: 'Giai điệu' },
  { value: 'vocal', label: 'Vocal' },
  { value: 'fx', label: 'FX' },
  { value: 'other', label: 'Khác' },
];

function StemRoleIcon({ role }: { role: StemRole }) {
  const cls = 'h-4 w-4 shrink-0';
  switch (role) {
    case 'beat':
      return <Disc3 className={`${cls} text-beat`} aria-hidden="true" />;
    case 'drums':
      return <Drum className={`${cls} text-warn`} aria-hidden="true" />;
    case 'bass':
      return <Waves className={`${cls} text-accent`} aria-hidden="true" />;
    case 'melody':
      return <Music className={`${cls} text-ok`} aria-hidden="true" />;
    case 'vocal':
      return <Mic className={`${cls} text-danger`} aria-hidden="true" />;
    case 'fx':
      return <Sparkles className={`${cls} text-beat`} aria-hidden="true" />;
    default:
      return <Sliders className={`${cls} text-ink-2`} aria-hidden="true" />;
  }
}

function formatDuration(sec: number): string {
  if (!Number.isFinite(sec) || sec <= 0) return '00:00';
  const total = Math.round(sec);
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function StemMixerPanel({ project }: { project: ProjectRecord }) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [selectedRole, setSelectedRole] = useState<StemRole>('beat');

  const transport = useFlowStore((s) => s.transport);
  const isLoadingStems = useFlowStore((s) => s.isLoadingStems);
  const stemError = useFlowStore((s) => s.stemError);
  const addStemFile = useFlowStore((s) => s.addStemFile);
  const updateStemMix = useFlowStore((s) => s.updateStemMix);
  const removeStem = useFlowStore((s) => s.removeStem);
  const seekToTick = useFlowStore((s) => s.seekToTick);
  const showToast = useUiStore((s) => s.showToast);

  const stems = project.stems ?? [];
  const atStemCap = stems.length >= LIMITS.MAX_STEMS_PER_PROJECT;
  const timeSig = project.beatGrid.timeSignature;
  const ticksPerBar = getTicksPerBar(timeSig);

  const effectiveGains = useMemo(
    () => computeStemEffectiveGains(stems),
    [stems],
  );

  const syncedRows = useMemo(
    () => buildSyncedLyricRows(project.sections, timeSig),
    [project.sections, timeSig],
  );

  const groupedSections = useMemo(() => {
    const map = new Map<
      string,
      { sectionId: string; sectionTitle: string; rows: SyncedLyricRow[] }
    >();
    for (const row of syncedRows) {
      let group = map.get(row.sectionId);
      if (!group) {
        group = {
          sectionId: row.sectionId,
          sectionTitle: row.sectionTitle,
          rows: [],
        };
        map.set(row.sectionId, group);
      }
      group.rows.push(row);
    }
    return Array.from(map.values());
  }, [syncedRows]);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    try {
      const added = await addStemFile(file, { role: selectedRole });
      showToast(`Đã thêm stem "${added.label}" vào bộ trộn.`, 'ok');
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Không thể thêm tệp stem.';
      showToast(msg, 'danger');
    }
  };

  return (
    <section className="studio-card rounded-studio p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5 min-w-0">
          <Layers className="h-4 w-4 text-beat shrink-0" aria-hidden="true" />
          <h2 className="text-sm font-semibold text-ink">
            Lời Đồng Bộ &amp; Bộ Trộn Stem Đa Track
          </h2>
          <Badge tone="neutral" className="font-mono tabular-nums">
            {stems.length}/{LIMITS.MAX_STEMS_PER_PROJECT} stems
          </Badge>
          <Badge tone="info" className="font-mono tabular-nums">
            {timeSig.numerator}/{timeSig.denominator} · {ticksPerBar} ticks/ô
          </Badge>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Chọn vai trò stem mới"
            value={selectedRole}
            onChange={(e) => setSelectedRole(e.target.value as StemRole)}
            className="studio-input w-auto py-1.5 text-xs"
          >
            {STEM_ROLES.map((r) => (
              <option key={r.value} value={r.value}>
                {r.label}
              </option>
            ))}
          </select>

          <input
            ref={fileInputRef}
            type="file"
            accept=".mp3,.wav,.ogg,.m4a,.webm,audio/*"
            className="hidden"
            onChange={(e) => void handleFileChange(e)}
          />
          <Button
            variant="secondary"
            size="sm"
            disabled={atStemCap || isLoadingStems}
            onClick={() => fileInputRef.current?.click()}
            title={
              atStemCap
                ? `Đã đạt tối đa ${LIMITS.MAX_STEMS_PER_PROJECT} stem mỗi dự án`
                : 'Thêm tệp âm thanh vào bộ trộn đa track'
            }
          >
            <Upload className="h-3.5 w-3.5" aria-hidden="true" />
            {isLoadingStems ? 'Đang nạp...' : 'Thêm Stem'}
          </Button>
        </div>
      </div>

      {stemError && (
        <div
          role="alert"
          className="rounded-lg border border-danger/40 bg-danger/10 px-3 py-2 text-xs text-danger"
        >
          {stemError}
        </div>
      )}

      {/* 2-Column Desktop Layout: Left = Synced Lyrics, Right = Stem Mixer */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Left Column: Synced Lyrics with Click-to-Seek + Inline Chord Badges */}
        <div className="studio-well rounded-xl p-3.5 flex flex-col min-w-0 max-h-[380px]">
          <div className="flex items-center justify-between gap-2 pb-2.5 mb-2 border-b border-line">
            <span className="studio-label">Lời bài hát đồng bộ (Click để nhảy nhịp)</span>
            <span className="font-mono text-[11px] text-ink-3 tabular-nums">
              Ô {transport.position.bar}.{transport.position.beat}
            </span>
          </div>

          {groupedSections.length === 0 ? (
            <div className="flex flex-1 items-center justify-center py-8 text-center text-xs text-ink-3">
              Chưa có dòng lời nào trong dự án. Hãy thêm lời ở Phòng viết lời để bấm nhảy nhịp tại đây.
            </div>
          ) : (
            <div className="overflow-y-auto space-y-3 pr-1">
              {groupedSections.map((group) => (
                <div key={group.sectionId} className="space-y-1">
                  <div className="text-[11px] font-semibold uppercase tracking-wide text-ink-3 px-2">
                    {group.sectionTitle}
                  </div>
                  {group.rows.map((row) => {
                    const isActive =
                      transport.currentTick >= row.startTick &&
                      transport.currentTick < row.endTick;
                    const segments = tokenizeChordsAndCues(row.text);

                    return (
                      <button
                        key={row.lineId}
                        type="button"
                        onClick={() => seekToTick(row.startTick)}
                        className={`w-full text-left rounded-lg px-2.5 py-2 transition-colors flex items-start gap-2.5 ${
                          isActive
                            ? 'bg-beat/15 border border-beat/50 text-ink'
                            : 'hover:bg-elevated/70 border border-transparent text-ink-2'
                        }`}
                      >
                        <span className="font-mono text-[10px] text-ink-3 tabular-nums shrink-0 pt-0.5 min-w-[40px]">
                          B{Math.floor(row.barStart) + 1}
                        </span>
                        <span className="text-xs leading-relaxed break-words min-w-0 flex-1">
                          {segments.length === 0 ? (
                            <span className="italic text-ink-3">(Dòng trống)</span>
                          ) : (
                            segments.map((seg, idx) => {
                              if (seg.kind === 'chord') {
                                return (
                                  <span
                                    key={idx}
                                    className="inline-flex items-center rounded bg-beat/20 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-beat mx-0.5 align-baseline"
                                  >
                                    {seg.chord.raw}
                                  </span>
                                );
                              }
                              if (seg.kind === 'cue') {
                                return (
                                  <span
                                    key={idx}
                                    className="inline-flex items-center rounded bg-elevated px-1.5 py-0.5 text-[10px] italic text-ink-3 mx-0.5 align-baseline"
                                  >
                                    {seg.value}
                                  </span>
                                );
                              }
                              return <span key={idx}>{seg.value}</span>;
                            })
                          )}
                        </span>
                      </button>
                    );
                  })}
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Right Column: Multitrack Stem Mixer */}
        <div className="studio-well rounded-xl p-3.5 flex flex-col min-w-0 max-h-[380px]">
          <div className="flex items-center justify-between gap-2 pb-2.5 mb-2 border-b border-line">
            <span className="studio-label">Bộ trộn Stem (Mute / Solo / Volume)</span>
            <span className="font-mono text-[11px] text-ink-3 tabular-nums">
              Rate {project.beatGrid.playbackRate.toFixed(2)}x
            </span>
          </div>

          {stems.length === 0 ? (
            <div className="flex flex-1 flex-col items-center justify-center py-8 text-center space-y-2">
              <p className="text-xs text-ink-2">
                Chưa có stem nào trong dự án.
              </p>
              <p className="text-[11px] text-ink-3 max-w-xs">
                Tải tách track (Beat, Drums, Bass, Melody, Vocal) bằng nút &ldquo;Thêm Stem&rdquo; hoặc thu nháp bên dưới rồi bấm &ldquo;Lưu thành Stem Vocal&rdquo;.
              </p>
            </div>
          ) : (
            <div className="overflow-y-auto space-y-2 pr-1">
              {stems.map((stem) => {
                const effGain = effectiveGains[stem.id] ?? 0;
                const isAudible = effGain > 0;
                const roleLabel =
                  STEM_ROLES.find((r) => r.value === stem.role)?.label ?? 'Khác';

                return (
                  <div
                    key={stem.id}
                    className={`rounded-lg border bg-panel px-3 py-2.5 space-y-2 transition-all duration-150 motion-reduce:transition-none ${
                      isAudible ? 'border-line opacity-100' : 'border-line/60 opacity-60'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 min-w-0">
                      <div className="flex items-center gap-2 min-w-0 flex-1">
                        <StemRoleIcon role={stem.role} />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5 min-w-0">
                            <span className="text-xs font-semibold text-ink truncate">
                              {stem.label}
                            </span>
                            <span className="rounded bg-elevated px-1.5 py-0.5 text-[10px] text-ink-3 shrink-0">
                              {roleLabel}
                            </span>
                          </div>
                          <div className="text-[10px] text-ink-3 font-mono truncate">
                            {stem.fileName} · {formatDuration(stem.durationSec)}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          aria-pressed={stem.muted}
                          aria-label={`Tắt tiếng stem ${stem.label}`}
                          onClick={() =>
                            updateStemMix(stem.id, { muted: !stem.muted })
                          }
                          className={`h-7 w-7 rounded-md font-mono text-xs font-bold transition-all duration-150 active:scale-95 motion-reduce:transition-none ${
                            stem.muted
                              ? 'bg-danger text-white shadow-sm ring-1 ring-danger/60'
                              : 'border border-line bg-elevated text-ink-2 hover:border-ink-3 hover:text-ink'
                          }`}
                        >
                          M
                        </button>
                        <button
                          type="button"
                          aria-pressed={stem.solo}
                          aria-label={`Solo stem ${stem.label}`}
                          onClick={() =>
                            updateStemMix(stem.id, { solo: !stem.solo })
                          }
                          className={`h-7 w-7 rounded-md font-mono text-xs font-bold transition-all duration-150 active:scale-95 motion-reduce:transition-none ${
                            stem.solo
                              ? 'bg-beat text-[#0A0D12] shadow-sm ring-1 ring-beat/60'
                              : 'border border-line bg-elevated text-ink-2 hover:border-ink-3 hover:text-ink'
                          }`}
                        >
                          S
                        </button>
                        <Button
                          variant="ghost"
                          size="sm"
                          aria-label={`Xóa stem ${stem.label}`}
                          onClick={() => void removeStem(stem.id)}
                          className="px-1.5"
                        >
                          <Trash2
                            className="h-3.5 w-3.5 text-danger"
                            aria-hidden="true"
                          />
                        </Button>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <Volume2
                        className="h-3.5 w-3.5 text-ink-3 shrink-0"
                        aria-hidden="true"
                      />
                      <input
                        type="range"
                        min={0}
                        max={1}
                        step={0.02}
                        value={stem.volume}
                        aria-label={`Âm lượng stem ${stem.label}`}
                        onChange={(e) =>
                          updateStemMix(stem.id, {
                            volume: Number(e.target.value),
                          })
                        }
                        className="w-full accent-beat"
                      />
                      <span className="font-mono text-[11px] text-ink-2 tabular-nums w-9 text-right shrink-0">
                        {Math.round(stem.volume * 100)}%
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
