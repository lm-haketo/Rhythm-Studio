import { useEffect, useMemo, useState } from 'react';
import { ArrowRight, BookOpen, Clock3, Plus, Sparkles } from 'lucide-react';
import { useProjectStore } from '../../state/useProjectStore';
import { useUiStore } from '../../state/useUiStore';
import { useRhymeStore } from '../../state/useRhymeStore';
import { useAdlibStore } from '../../state/useAdlibStore';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { EmptyState } from '../../components/ui/EmptyState';
import { diffVersionPayloads } from '../../engines/story';
import { uid } from '../../shared/unicode';
import type { LyricLine, LyricSection, StoryBeat } from '../../shared/types';

const SECTION_TYPES = ['intro', 'verse', 'pre_hook', 'hook', 'bridge', 'outro', 'skit'] as const;
const SECTION_LABEL: Record<string, string> = {
  intro: 'Intro',
  verse: 'Verse',
  pre_hook: 'Pre-hook',
  hook: 'Hook',
  bridge: 'Bridge',
  outro: 'Outro',
  skit: 'Skit',
};

export function WorkspacePage() {
  const project = useProjectStore((s) => s.getActiveProject());
  const createProject = useProjectStore((s) => s.createProject);
  const activeSectionId = useProjectStore((s) => s.activeSectionId);
  const activeLineId = useProjectStore((s) => s.activeLineId);
  const mutate = useProjectStore((s) => s.mutateActiveProject);
  const focus = useProjectStore((s) => s.setActiveFocus);
  const versions = useProjectStore((s) => s.versions);
  const restoreVersion = useProjectStore((s) => s.restoreVersion);
  const setView = useUiStore((s) => s.setView);
  const showToast = useUiStore((s) => s.showToast);

  const [drawer, setDrawer] = useState<'none' | 'story' | 'versions'>('none');
  const [diffIds, setDiffIds] = useState<[string, string] | null>(null);
  const [lastDraft, setLastDraft] = useState('');

  const sections = project?.sections ?? [];
  const activeSection = sections.find((s) => s.id === activeSectionId) ?? sections[0];
  const activeLine =
    activeSection?.lines.find((l) => l.id === activeLineId) ?? activeSection?.lines[0];

  const diff = useMemo(() => {
    if (!diffIds) return [];
    const left = versions.find((v) => v.id === diffIds[0]);
    const right = versions.find((v) => v.id === diffIds[1]);
    return left && right ? diffVersionPayloads(left.payload, right.payload) : [];
  }, [diffIds, versions]);

  useEffect(() => {
    if (!project) return;
    const timer = window.setTimeout(() => {
      void useProjectStore.getState().saveVersion('auto', 'Tự lưu điểm kiểm tra');
    }, 180_000);
    return () => window.clearTimeout(timer);
  }, [project]);

  if (!project) {
    return (
      <div className="mx-auto max-w-2xl p-6 sm:p-10">
        <EmptyState
          title="Chưa có dự án nào đang mở"
          description="Tạo nhanh một bản nháp để bắt đầu viết lời, dò vần và thử nhịp ngay."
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
                Viết ngay bản nháp mới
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

  const updateSection = async (sectionId: string, updater: (s: LyricSection) => LyricSection) => {
    await mutate((p) => ({
      ...p,
      sections: p.sections.map((s) => (s.id === sectionId ? updater(s) : s)),
    }));
  };

  const updateLine = async (lineId: string, text: string) => {
    if (!activeSection) return;
    await updateSection(activeSection.id, (s) => ({
      ...s,
      lines: s.lines.map((l) => (l.id === lineId ? { ...l, text: text.normalize('NFC') } : l)),
    }));
  };

  const addSection = async () => {
    const type = 'verse';
    const line: LyricLine = { id: uid('line'), text: '', barStart: 0, barSpan: 1, notes: '' };
    const section: LyricSection = {
      id: uid('section'),
      type,
      title: `Verse ${sections.filter((s) => s.type === type).length + 1}`,
      order: sections.length,
      notes: '',
      lines: [line],
    };
    await mutate((p) => ({ ...p, sections: [...p.sections, section] }));
    focus(section.id, line.id);
  };

  const addLineAfter = async (afterIndex?: number) => {
    if (!activeSection) return;
    const insertAt = afterIndex !== undefined ? afterIndex + 1 : activeSection.lines.length;
    const line: LyricLine = {
      id: uid('line'),
      text: '',
      barStart: insertAt,
      barSpan: 1,
      notes: '',
    };
    await updateSection(activeSection.id, (s) => {
      const next = [...s.lines];
      next.splice(insertAt, 0, line);
      return {
        ...s,
        lines: next.map((item, idx) => ({ ...item, barStart: idx })),
      };
    });
    focus(activeSection.id, line.id);
  };

  const changeStoryBeat = async (beatId: string, patch: Partial<StoryBeat>) => {
    await mutate((p) => ({
      ...p,
      storyBeats: p.storyBeats.map((b) => (b.id === beatId ? { ...b, ...patch } : b)),
    }));
  };

  const selectVersion = (id: string) =>
    setDiffIds((old) => (old ? [old[1], id] : [id, id]));

  return (
    <div className="flex h-full min-h-0 flex-col bg-canvas text-ink">
      {/* Sub-header gọn: Section tabs + 2 công cụ phụ (Mạch truyện / Phiên bản) */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.07] bg-panel/60 px-4 py-2">
        <nav aria-label="Sections" className="flex min-w-0 flex-1 items-center gap-1 overflow-x-auto">
          {sections.map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => focus(s.id, s.lines[0]?.id)}
              className={`whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                activeSection?.id === s.id
                  ? 'bg-elevated text-ink'
                  : 'text-ink-3 hover:bg-white/[0.05] hover:text-ink-2'
              }`}
            >
              {s.title}
            </button>
          ))}
          <button
            type="button"
            aria-label="Thêm section"
            onClick={() => void addSection()}
            className="rounded-lg p-1.5 text-ink-3 transition-colors hover:bg-white/[0.06] hover:text-ink"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
          </button>
        </nav>

        <div className="flex shrink-0 items-center gap-1.5">
          <Button
            size="sm"
            variant={drawer === 'story' ? 'secondary' : 'ghost'}
            onClick={() => setDrawer((d) => (d === 'story' ? 'none' : 'story'))}
          >
            <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
            Mạch truyện
          </Button>
          <Button
            size="sm"
            variant={drawer === 'versions' ? 'secondary' : 'ghost'}
            onClick={() => setDrawer((d) => (d === 'versions' ? 'none' : 'versions'))}
          >
            <Clock3 className="h-3.5 w-3.5" aria-hidden="true" />
            Phiên bản ({versions.length})
          </Button>
        </div>
      </div>

      {/* Không gian viết chính rộng thoáng + Drawer phụ chỉ mở khi cần */}
      <div className="flex min-h-0 flex-1 overflow-hidden">
        <section className="min-w-0 flex-1 overflow-y-auto px-4 py-6 sm:px-8 lg:px-12">
          {!activeSection ? (
            <div className="py-12 text-center text-sm text-ink-3">Chưa có section nào.</div>
          ) : (
            <div className="mx-auto max-w-3xl">
              <div className="mb-6 border-b border-white/[0.07] pb-4">
                <div className="flex items-center gap-2.5">
                  <select
                    aria-label="Loại section"
                    className="rounded-lg border border-white/[0.08] bg-panel px-2.5 py-1 text-xs text-ink-2 outline-none"
                    value={activeSection.type}
                    onChange={(e) =>
                      void updateSection(activeSection.id, (s) => ({
                        ...s,
                        type: e.target.value as LyricSection['type'],
                      }))
                    }
                  >
                    {SECTION_TYPES.map((t) => (
                      <option key={t} value={t}>
                        {SECTION_LABEL[t]}
                      </option>
                    ))}
                  </select>
                  <input
                    aria-label="Tiêu đề section"
                    className="min-w-0 flex-1 bg-transparent text-2xl font-bold tracking-tight text-ink outline-none"
                    value={activeSection.title}
                    onChange={(e) =>
                      void updateSection(activeSection.id, (s) => ({ ...s, title: e.target.value }))
                    }
                  />
                </div>
                <input
                  aria-label="Ghi chú section"
                  className="mt-2 w-full bg-transparent text-xs text-ink-3 outline-none placeholder:text-ink-3/70"
                  placeholder="Ghi chú cảm xúc, bối cảnh hoặc ý đồ kể chuyện…"
                  value={activeSection.notes}
                  onChange={(e) =>
                    void updateSection(activeSection.id, (s) => ({ ...s, notes: e.target.value }))
                  }
                />
              </div>

              <div className="space-y-1">
                {activeSection.lines.map((line, i) => {
                  const syllableCount = line.text.trim() ? line.text.trim().split(/\s+/).length : 0;
                  const isFocused = activeLine?.id === line.id;
                  return (
                    <div
                      key={line.id}
                      onFocus={() => focus(activeSection.id, line.id)}
                      className={`group flex items-baseline gap-3 rounded-xl px-3 py-1.5 transition-colors ${
                        isFocused ? 'bg-panel' : 'hover:bg-panel/50'
                      }`}
                    >
                      <span className="w-6 shrink-0 text-right font-mono text-[11px] tabular-nums text-ink-3">
                        {String(line.barStart + 1).padStart(2, '0')}
                      </span>
                      <input
                        aria-label={`Bar ${line.barStart + 1} lyrics`}
                        className="min-w-0 flex-1 bg-transparent py-1 text-base leading-[1.8] text-ink outline-none placeholder:text-ink-3/45"
                        placeholder="Viết câu rap tại đây (nhấn Enter để xuống dòng mới)…"
                        value={line.text}
                        onChange={(e) => void updateLine(line.id, e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' && !e.shiftKey) {
                            e.preventDefault();
                            void addLineAfter(i);
                          }
                        }}
                        onSelect={(e) => {
                          const t = e.currentTarget;
                          const value = t.value.slice(t.selectionStart ?? 0, t.selectionEnd ?? 0);
                          useProjectStore.getState().setSelection(
                            value
                              ? {
                                  sectionId: activeSection.id,
                                  lineId: line.id,
                                  selectedText: value,
                                  charStart: t.selectionStart ?? 0,
                                  charEnd: t.selectionEnd ?? 0,
                                }
                              : null,
                          );
                        }}
                      />
                      <span className="shrink-0 font-mono text-[11px] tabular-nums text-ink-3">
                        {syllableCount > 0 ? `${syllableCount} âm` : ''}
                      </span>
                    </div>
                  );
                })}
              </div>

              <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-white/[0.06] pt-4">
                <Button size="sm" variant="secondary" onClick={() => void addLineAfter()}>
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  Thêm dòng
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => {
                    useProjectStore.getState().handoffToFlowLab(activeSection.id, activeLine?.id);
                  }}
                >
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  Đẩy sang Flow Lab
                </Button>
              </div>
            </div>
          )}
        </section>

        {/* Drawer phụ bên phải: chỉ hiện khi bấm Mạch truyện hoặc Phiên bản */}
        {drawer !== 'none' && (
          <aside className="w-80 shrink-0 overflow-y-auto border-l border-white/[0.07] bg-panel p-4">
            {drawer === 'story' && (
              <div>
                <div className="mb-3 flex items-center justify-between">
                  <h2 className="text-sm font-semibold text-ink">Mạch truyện (8 phần)</h2>
                  <button
                    type="button"
                    className="text-xs text-ink-3 hover:text-ink"
                    onClick={() => setDrawer('none')}
                  >
                    Đóng
                  </button>
                </div>
                <p className="mb-3 text-xs text-ink-3">
                  Khung tham khảo — tùy chỉnh, bật/tắt hoặc liên kết với section.
                </p>
                <ol className="space-y-2">
                  {project.storyBeats
                    .slice()
                    .sort((a, b) => a.order - b.order)
                    .map((beat) => (
                      <li
                        key={beat.id}
                        className="rounded-xl border border-white/[0.07] bg-well p-3"
                      >
                        <label className="flex items-center gap-2 text-xs font-medium text-ink">
                          <input
                            type="checkbox"
                            checked={beat.enabled}
                            onChange={(e) =>
                              void changeStoryBeat(beat.id, { enabled: e.target.checked })
                            }
                          />
                          <input
                            aria-label="Tên phần truyện"
                            className="min-w-0 flex-1 bg-transparent outline-none"
                            value={beat.label}
                            onChange={(e) =>
                              void changeStoryBeat(beat.id, { label: e.target.value })
                            }
                          />
                        </label>
                        <textarea
                          aria-label={`Ghi chú ${beat.label}`}
                          className="mt-2 w-full resize-y bg-transparent text-xs text-ink-2 outline-none placeholder:text-ink-3"
                          rows={2}
                          placeholder="Ghi chú ý tưởng…"
                          value={beat.promptNote}
                          onChange={(e) =>
                            void changeStoryBeat(beat.id, { promptNote: e.target.value })
                          }
                        />
                        <div className="mt-1.5 flex flex-wrap gap-1">
                          {sections.map((s) => (
                            <button
                              key={s.id}
                              type="button"
                              aria-pressed={beat.linkedSectionIds.includes(s.id)}
                              className={`rounded px-1.5 py-0.5 text-[10px] ${
                                beat.linkedSectionIds.includes(s.id)
                                  ? 'bg-ink text-canvas'
                                  : 'bg-elevated text-ink-3'
                              }`}
                              onClick={() =>
                                void changeStoryBeat(beat.id, {
                                  linkedSectionIds: beat.linkedSectionIds.includes(s.id)
                                    ? beat.linkedSectionIds.filter((id) => id !== s.id)
                                    : [...beat.linkedSectionIds, s.id],
                                })
                              }
                            >
                              {s.title}
                            </button>
                          ))}
                        </div>
                      </li>
                    ))}
                </ol>
              </div>
            )}

            {drawer === 'versions' && (
              <div>
                <div className="mb-3 flex items-center justify-between">
                  <h2 className="text-sm font-semibold text-ink">Lịch sử phiên bản</h2>
                  <button
                    type="button"
                    className="text-xs text-ink-3 hover:text-ink"
                    onClick={() => setDrawer('none')}
                  >
                    Đóng
                  </button>
                </div>
                <p className="mb-3 text-xs text-ink-3">
                  Chọn 2 mốc để đối chiếu khác biệt. Khôi phục sẽ tự tạo bản sao an toàn trước.
                </p>
                <div className="space-y-1.5">
                  {versions.slice(0, 15).map((v) => (
                    <div
                      key={v.id}
                      className="flex items-center gap-2 rounded-xl border border-white/[0.06] bg-well p-2 text-xs"
                    >
                      <button
                        type="button"
                        className="min-w-0 flex-1 truncate text-left text-ink-2 hover:text-ink"
                        onClick={() => selectVersion(v.id)}
                      >
                        {v.label}
                      </button>
                      <Badge tone={v.kind === 'manual' ? 'beat' : 'neutral'}>{v.kind}</Badge>
                      <Button size="sm" onClick={() => void restoreVersion(v.id)}>
                        Khôi phục
                      </Button>
                    </div>
                  ))}
                </div>
                {diffIds && (
                  <div
                    className="mt-4 space-y-1 border-t border-white/[0.07] pt-3"
                    aria-label="So sánh phiên bản"
                  >
                    {diff.map((item, i) => (
                      <div key={i} className="text-xs">
                        {item.status === 'removed' && (
                          <del className="text-danger">{item.oldLine}</del>
                        )}
                        {item.status === 'added' && (
                          <ins className="text-ok no-underline">{item.newLine}</ins>
                        )}
                        {item.status === 'modified' && (
                          <span>
                            {item.wordDiffs?.map((w, j) => (
                              <span
                                key={j}
                                className={
                                  w.type === 'del'
                                    ? 'bg-danger/20 text-danger'
                                    : w.type === 'add'
                                      ? 'bg-ok/20 text-ok'
                                      : ''
                                }
                              >
                                {w.value}
                              </span>
                            ))}
                          </span>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </aside>
        )}
      </div>

      {lastDraft && (
        <div className="studio-glass fixed bottom-4 right-4 max-w-sm rounded-xl border border-white/[0.12] p-3 shadow-studio">
          <button
            type="button"
            className="float-right text-xs text-ink-3 hover:text-ink"
            onClick={() => setLastDraft('')}
          >
            Đóng
          </button>
          <p className="text-xs text-ink-3">Gợi ý nối ý</p>
          <p className="mt-1 text-sm text-ink">{lastDraft}</p>
        </div>
      )}
    </div>
  );
}

export function ContextualSuggestionsPanel({ onDraft }: { onDraft?: (value: string) => void }) {
  const selection = useProjectStore((s) => s.selection);
  const project = useProjectStore((s) => s.getActiveProject());
  const handoff = useProjectStore((s) => s.handoffToFlowLab);
  const setSelection = useProjectStore((s) => s.setSelection);
  const setView = useUiStore((s) => s.setView);
  const searchRhymes = useRhymeStore((s) => s.searchRhymes);
  const saveGroup = useRhymeStore((s) => s.saveRhymeBankGroup);
  const compute = useAdlibStore((s) => s.computeSuggestions);
  const [results, setResults] = useState<string[]>([]);
  const selected = selection?.selectedText ?? '';
  const linkedBeat = project?.storyBeats.find((b) =>
    b.linkedSectionIds.includes(selection?.sectionId ?? ''),
  );
  const runRhymes = async () => {
    if (!selected.trim()) return;
    const list = await searchRhymes(selected);
    setResults(list.slice(0, 8).map((r) => r.text));
  };
  return (
    <section className="space-y-3 p-3">
      <div className="flex items-center justify-between">
        <h3 className="flex items-center gap-1.5 text-sm font-semibold text-ink">
          <Sparkles className="h-3.5 w-3.5 text-ink-2" aria-hidden="true" />
          Trợ lý ngữ cảnh
        </h3>
        {selected && (
          <button
            type="button"
            className="text-xs text-ink-3 hover:text-ink"
            onClick={() => setSelection(null)}
          >
            Bỏ chọn
          </button>
        )}
      </div>
      {!selected ? (
        <p className="text-xs leading-relaxed text-ink-3">
          Bôi đen một từ hoặc cụm từ trong lời để tìm vần, gợi ý nối ý, adlib hoặc đẩy sang Flow Lab.
        </p>
      ) : (
        <div className="space-y-2.5">
          <div className="rounded-xl border border-white/[0.08] bg-well px-3 py-2 text-xs">
            <span className="text-ink-3">Đang chọn: </span>
            <strong className="text-ink">{selected}</strong>
            {linkedBeat && <span className="ml-2 text-ink-3">· {linkedBeat.label}</span>}
          </div>
          <div className="flex flex-wrap gap-1.5">
            <Button size="sm" onClick={() => void runRhymes()}>
              Tìm vần
            </Button>
            <Button
              size="sm"
              variant="ghost"
              onClick={() =>
                onDraft?.(
                  `Ý chuyển tiếp (${linkedBeat?.label ?? 'câu sau'}): thử đối lập hình ảnh với "${selected}".`,
                )
              }
            >
              Gợi ý nối câu
            </Button>
            <Button
              size="sm"
              variant="ghost"
              onClick={() => {
                if (project) {
                  compute(project);
                  setView('adlib-studio');
                }
              }}
            >
              Gợi ý adlib
            </Button>
            <Button
              size="sm"
              variant="ghost"
              onClick={() => {
                if (selection) handoff(selection.sectionId, selection.lineId);
              }}
            >
              Flow Lab
            </Button>
          </div>
          {results.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {results.map((item) => (
                <button
                  key={item}
                  type="button"
                  onClick={() =>
                    void saveGroup({
                      id: uid('rb'),
                      projectId: project?.id ?? null,
                      title: `Nhóm ${selected}`,
                      anchorWord: selected,
                      dialect: project?.dialect ?? 'north',
                      items: [
                        {
                          id: uid('rbi'),
                          text: item,
                          rhymeTypes: ['near'],
                          phoneticScore: 80,
                          addedAt: Date.now(),
                        },
                      ],
                      updatedAt: Date.now(),
                    })
                  }
                  className="rounded-lg border border-white/[0.08] bg-panel px-2.5 py-1 text-xs text-ink-2 hover:bg-elevated hover:text-ink"
                >
                  {item}
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
