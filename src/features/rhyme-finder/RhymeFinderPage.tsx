import { useEffect, useMemo, useState } from 'react';
import { AudioLines, BookmarkPlus, Check, Copy, CornerDownLeft, Plus, Search } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { useRhymeStore } from '../../state/useRhymeStore';
import { useProjectStore } from '../../state/useProjectStore';
import { useUiStore } from '../../state/useUiStore';
import { analyzePhrase } from '../../engines/phonology';
import type { Dialect, RhymeMatchResult, RhymeSearchFilter } from '../../shared/types/phonology';

const TONE_NAME: Record<string, string> = {
  ngang: 'ngang',
  huyen: 'huyền',
  sac: 'sắc',
  hoi: 'hỏi',
  nga: 'ngã',
  nang: 'nặng',
};

const SYLLABLE_FILTERS: Array<{ value: RhymeSearchFilter['syllableCount']; label: string }> = [
  { value: 'any', label: 'Tất cả' },
  { value: 1, label: 'Vần đơn' },
  { value: 2, label: 'Vần đôi' },
  { value: 3, label: 'Vần ba' },
  { value: 4, label: '4 âm' },
];

const TONE_FILTERS: Array<{ value: NonNullable<RhymeSearchFilter['toneFilter']>; label: string }> = [
  { value: 'any', label: 'Mọi thanh' },
  { value: 'match_input', label: 'Cùng thanh' },
  { value: 'bang', label: 'Bằng' },
  { value: 'trac', label: 'Trắc' },
];

const DIALECT_FILTERS: Array<{ value: Dialect; label: string }> = [
  { value: 'north', label: 'Bắc' },
  { value: 'central', label: 'Trung' },
  { value: 'south', label: 'Nam' },
];

export function RhymeSuggestionsPanel() {
  const results = useRhymeStore((s) => s.results);
  const searching = useRhymeStore((s) => s.isSearching);
  const query = useRhymeStore((s) => s.query);
  const inspect = useRhymeStore((s) => s.inspectWord);
  const dialect = useRhymeStore((s) => s.filter.dialect);

  if (searching) {
    return (
      <div className="flex items-center gap-2 p-4 text-sm text-ink-2" role="status">
        <span className="studio-led bg-beat text-beat" aria-hidden="true" />
        Đang dò kho vần cục bộ…
      </div>
    );
  }
  if (!query) {
    return (
      <div className="p-4 text-sm text-ink-3">
        Nhập một từ hoặc cụm từ (vd: <span className="text-ink-2">đêm</span>,{' '}
        <span className="text-ink-2">giấc mơ</span>,{' '}
        <span className="text-ink-2">giữa đêm đen</span>) để tìm vần đơn, vần đôi và vần ba.
      </div>
    );
  }
  if (!results.length) {
    return (
      <div className="p-4 text-sm text-ink-2">
        Chưa có kết quả khớp ngưỡng hiện tại. Thử hạ điểm tối thiểu hoặc chọn “Tất cả” độ dài.
      </div>
    );
  }
  return (
    <div className="space-y-1.5 p-2">
      {results.slice(0, 40).map((r) => (
        <button
          key={r.entryId}
          type="button"
          onClick={() => void inspect(r.text, dialect)}
          className="flex w-full items-center justify-between gap-2 rounded-lg border border-white/[0.06] bg-panel px-3 py-2 text-left transition-colors hover:border-white/[0.16] hover:bg-elevated"
        >
          <span className="truncate text-sm font-medium text-ink">{r.text}</span>
          <span className="shrink-0 font-mono text-[11px] tabular-nums text-ink-3">
            {r.phoneticScore}%
          </span>
        </button>
      ))}
    </div>
  );
}

export function WordAnalysisPanel() {
  const text = useRhymeStore((s) => s.wordAnalysisText);
  const synonyms = useRhymeStore((s) => s.synonyms);
  const inspect = useRhymeStore((s) => s.inspectWord);
  const dialect = useRhymeStore((s) => s.filter.dialect);
  const syllables = analyzePhrase(text).filter((s) => s.isValidVietnamese);

  return (
    <section className="rounded-2xl border border-white/[0.07] bg-panel p-4">
      <h2 className="flex items-center gap-2 font-mono text-[11px] font-medium uppercase tracking-[0.12em] text-ink-3">
        <AudioLines className="h-3.5 w-3.5 text-ink-2" aria-hidden="true" />
        Phân tích âm tiết
      </h2>
      {text ? (
        <>
          <p className="mt-2.5 text-base font-semibold tracking-tight text-ink">{text}</p>
          <div className="mt-3 space-y-2">
            {syllables.map((s, i) => (
              <div
                key={`${s.normalized}-${i}`}
                className="rounded-xl border border-white/[0.06] bg-well p-2.5"
              >
                <div className="mb-1.5 font-mono text-[10px] uppercase tracking-wider text-ink-3">
                  Âm {i + 1} · thanh {TONE_NAME[s.orthographic.tone]}
                </div>
                <div className="grid grid-cols-5 gap-1.5">
                  {[
                    ['Đầu', s.orthographic.onset || '∅'],
                    ['Đệm', s.orthographic.glide || '∅'],
                    ['Chính', s.orthographic.nucleus],
                    ['Cuối', s.orthographic.coda || '∅'],
                    ['Thanh', s.orthographic.toneGroup === 'bang' ? 'Bằng' : 'Trắc'],
                  ].map(([label, value]) => (
                    <div key={label} className="min-w-0">
                      <span className="block text-[10px] text-ink-3">{label}</span>
                      <span className="font-mono text-xs text-ink">{value}</span>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
          {synonyms.length > 0 && (
            <div className="mt-3 flex flex-wrap gap-1.5">
              {synonyms.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => void inspect(s.text, dialect)}
                  className="rounded-full border border-white/[0.08] bg-elevated px-2.5 py-1 text-xs text-ink-2 hover:text-ink"
                >
                  {s.text}
                </button>
              ))}
            </div>
          )}
        </>
      ) : (
        <p className="mt-2.5 text-xs leading-relaxed text-ink-3">
          Bấm vào một từ gợi ý để xem cấu trúc âm đầu, âm đệm, âm chính, âm cuối và thanh điệu.
        </p>
      )}
    </section>
  );
}

export function RhymeFinderPage() {
  const query = useRhymeStore((s) => s.query);
  const setQuery = useRhymeStore((s) => s.setQuery);
  const filter = useRhymeStore((s) => s.filter);
  const setFilter = useRhymeStore((s) => s.setFilter);
  const search = useRhymeStore((s) => s.searchRhymes);
  const inspect = useRhymeStore((s) => s.inspectWord);
  const add = useRhymeStore((s) => s.addCustomWord);
  const stats = useRhymeStore((s) => s.stats);
  const init = useRhymeStore((s) => s.initEngine);
  const banks = useRhymeStore((s) => s.rhymeBanks);
  const saveBank = useRhymeStore((s) => s.saveRhymeBankGroup);
  const results = useRhymeStore((s) => s.results);
  const isSearching = useRhymeStore((s) => s.isSearching);

  const project = useProjectStore((s) =>
    s.projects.find((p) => p.id === s.activeProjectId) ?? null,
  );
  const activeSectionId = useProjectStore((s) => s.activeSectionId);
  const activeLineId = useProjectStore((s) => s.activeLineId);
  const mutateProject = useProjectStore((s) => s.mutateActiveProject);
  const notify = useUiStore((s) => s.showToast);

  const [draft, setDraft] = useState(query);
  const [selected, setSelected] = useState<RhymeMatchResult | null>(null);
  const [meaning, setMeaning] = useState('');
  const [copiedId, setCopiedId] = useState('');
  const [showAddForm, setShowAddForm] = useState(false);

  useEffect(() => {
    void init(filter.dialect);
  }, [filter.dialect, init]);

  useEffect(() => {
    setSelected((prev) => {
      if (prev && results.some((r) => r.entryId === prev.entryId)) return prev;
      return results[0] ?? null;
    });
  }, [results]);

  const run = (override?: Partial<RhymeSearchFilter>) => void search(draft, override);

  const updateFilterAndSearch = (partial: Partial<RhymeSearchFilter>) => {
    setFilter(partial);
    if (draft.trim()) {
      run(partial);
    }
  };

  const addToBank = async (r: RhymeMatchResult) => {
    const existing = banks.find(
      (b) => b.projectId === (project?.id ?? null) && b.anchorWord === query,
    );
    const item = {
      id: `rb-${Date.now()}`,
      text: r.text,
      rhymeTypes: r.rhymeTypes,
      phoneticScore: r.phoneticScore,
      addedAt: Date.now(),
    };
    await saveBank(
      existing
        ? { ...existing, items: [...existing.items, item] }
        : {
            id: `rbg-${Date.now()}`,
            projectId: project?.id ?? null,
            title: `Vần: ${query}`,
            anchorWord: query,
            dialect: filter.dialect,
            items: [item],
            updatedAt: Date.now(),
          },
    );
    notify(`Đã lưu "${r.text}" vào Kho vần.`, 'ok');
  };

  const copyWord = (r: RhymeMatchResult) => {
    void navigator.clipboard?.writeText(r.text).then(() => {
      setCopiedId(r.entryId);
      window.setTimeout(() => setCopiedId(''), 1200);
    });
  };

  const insertIntoActiveLine = async (r: RhymeMatchResult) => {
    if (!project) {
      notify('Hãy mở một dự án trước khi chèn từ vào lời.', 'warn');
      return;
    }
    const targetSec = project.sections.find((s) => s.id === activeSectionId) ?? project.sections[0];
    const targetLine = targetSec?.lines.find((l) => l.id === activeLineId) ?? targetSec?.lines[0];
    if (!targetSec || !targetLine) return;

    const nextText = targetLine.text.trimEnd()
      ? `${targetLine.text.trimEnd()} ${r.text}`
      : r.text;
    await mutateProject((p) => ({
      ...p,
      sections: p.sections.map((s) =>
        s.id === targetSec.id
          ? {
              ...s,
              lines: s.lines.map((l) => (l.id === targetLine.id ? { ...l, text: nextText } : l)),
            }
          : s,
      ),
    }));
    notify(`Đã chèn "${r.text}" vào dòng ${targetLine.barStart + 1}.`, 'ok');
  };

  const grouped = useMemo(() => {
    const multi: RhymeMatchResult[] = [];
    const perfect: RhymeMatchResult[] = [];
    const near: RhymeMatchResult[] = [];
    for (const r of results) {
      if (r.rhymeTypes.includes('multisyllabic')) multi.push(r);
      else if (r.primaryType === 'perfect') perfect.push(r);
      else near.push(r);
    }
    return [
      { id: 'multi', title: 'Vần đôi & vần ba (Đa âm tiết)', items: multi },
      { id: 'perfect', title: 'Vần chính xác', items: perfect },
      { id: 'near', title: 'Vần gần & biến thể', items: near },
    ].filter((g) => g.items.length > 0);
  }, [results]);

  const currentLimit = filter.limit ?? 200;

  return (
    <div className="mx-auto max-w-6xl space-y-6 p-4 md:p-6">
      {/* Header tối giản */}
      <header className="flex flex-wrap items-end justify-between gap-3 border-b border-white/[0.07] pb-4">
        <div>
          <p className="font-mono text-[11px] font-medium uppercase tracking-[0.14em] text-ink-3">
            Rhyme Finder · Ngữ âm 3 miền
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-ink">Tìm vần tiếng Việt</h1>
        </div>
        <span className="font-mono text-xs tabular-nums text-ink-3">
          {stats ? `${stats.builtinCount.toLocaleString('vi-VN')} mục từ cục bộ` : 'Đang nạp từ điển…'}
        </span>
      </header>

      {/* Command Search Bar + Chip Filters */}
      <section className="space-y-3 rounded-2xl border border-white/[0.08] bg-panel p-3.5 sm:p-4">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            run();
          }}
          className="flex flex-col gap-2.5 sm:flex-row"
        >
          <label className="sr-only" htmlFor="rhyme-query">
            Từ hoặc cụm từ cần tìm vần
          </label>
          <div className="flex min-w-0 flex-1 items-center gap-3 rounded-xl border border-white/[0.08] bg-well px-3.5">
            <Search className="h-4 w-4 shrink-0 text-ink-3" aria-hidden="true" />
            <input
              id="rhyme-query"
              value={draft}
              onChange={(e) => {
                setDraft(e.target.value);
                setQuery(e.target.value);
              }}
              placeholder="Nhập từ hoặc cụm từ (vd: đêm, giấc mơ, bước qua giông bão)…"
              className="h-11 min-w-0 flex-1 bg-transparent text-sm text-ink outline-none placeholder:text-ink-3"
            />
          </div>
          <Button type="submit" variant="primary" className="h-11 rounded-xl px-5">
            Dò vần
          </Button>
        </form>

        {/* Chip Filters 1 chạm */}
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 pt-1 text-xs">
          <div className="flex flex-wrap items-center gap-1" role="group" aria-label="Lọc theo độ dài âm tiết">
            {SYLLABLE_FILTERS.map((opt) => {
              const active = (filter.syllableCount ?? 'any') === opt.value;
              return (
                <button
                  key={String(opt.value)}
                  type="button"
                  onClick={() => updateFilterAndSearch({ syllableCount: opt.value })}
                  className={`rounded-full px-2.5 py-1 transition-colors ${
                    active
                      ? 'bg-ink font-medium text-canvas'
                      : 'text-ink-2 hover:bg-white/[0.06] hover:text-ink'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>

          <span className="hidden h-4 w-px bg-white/[0.08] sm:inline-block" aria-hidden="true" />

          <div className="flex flex-wrap items-center gap-1" role="group" aria-label="Lọc theo thanh điệu">
            {TONE_FILTERS.map((opt) => {
              const active = (filter.toneFilter ?? 'any') === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => updateFilterAndSearch({ toneFilter: opt.value })}
                  className={`rounded-full px-2.5 py-1 transition-colors ${
                    active
                      ? 'bg-elevated font-medium text-ink ring-1 ring-white/[0.15]'
                      : 'text-ink-3 hover:bg-white/[0.06] hover:text-ink-2'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>

          <span className="hidden h-4 w-px bg-white/[0.08] sm:inline-block" aria-hidden="true" />

          <div className="flex items-center gap-1" role="group" aria-label="Chọn phương ngữ">
            {DIALECT_FILTERS.map((opt) => {
              const active = filter.dialect === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => updateFilterAndSearch({ dialect: opt.value })}
                  className={`rounded-full px-2.5 py-1 transition-colors ${
                    active
                      ? 'bg-elevated font-medium text-ink ring-1 ring-white/[0.15]'
                      : 'text-ink-3 hover:bg-white/[0.06] hover:text-ink-2'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>

          <label className="ml-auto flex items-center gap-2 font-mono text-[11px] text-ink-3">
            <span>Tối thiểu {filter.minScore ?? 55}%</span>
            <input
              aria-label="Điểm phát âm tối thiểu"
              type="range"
              min="55"
              max="100"
              value={filter.minScore ?? 55}
              onChange={(e) => updateFilterAndSearch({ minScore: Number(e.target.value) })}
              className="w-20 accent-ink"
            />
          </label>
        </div>
      </section>

      {/* Kết quả dạng Chip/Lưới gọn + Inspector bên phải */}
      <div className="grid min-w-0 gap-5 lg:grid-cols-[minmax(0,1.5fr)_320px]">
        <section className="min-w-0 space-y-5">
          <div className="flex items-center justify-between">
            <h2 className="font-mono text-[11px] font-medium uppercase tracking-[0.12em] text-ink-3">
              Kết quả gợi ý ({results.length})
            </h2>
            {isSearching && (
              <span className="font-mono text-[11px] text-ink-3">Đang tìm…</span>
            )}
          </div>

          {grouped.length === 0 ? (
            <div className="rounded-2xl border border-white/[0.07] bg-panel">
              <RhymeSuggestionsPanel />
            </div>
          ) : (
            <div className="space-y-5">
              {grouped.map((group) => (
                <div key={group.id} className="space-y-2.5">
                  <div className="flex items-center justify-between border-b border-white/[0.06] pb-1.5">
                    <h3 className="text-xs font-semibold text-ink-2">{group.title}</h3>
                    <span className="font-mono text-[11px] tabular-nums text-ink-3">
                      {group.items.length}
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {group.items.map((r) => {
                      const isSelected = selected?.entryId === r.entryId;
                      return (
                        <button
                          key={r.entryId}
                          type="button"
                          onClick={() => {
                            setSelected(r);
                            void inspect(r.text, filter.dialect);
                          }}
                          onDoubleClick={() => copyWord(r)}
                          title={r.meaning ?? r.explanationVi}
                          className={`group inline-flex items-center gap-2 rounded-xl border px-3 py-1.5 text-sm transition-all duration-150 ${
                            isSelected
                              ? 'border-ink/40 bg-elevated text-ink'
                              : 'border-white/[0.08] bg-panel text-ink-2 hover:border-white/[0.2] hover:bg-elevated hover:text-ink'
                          }`}
                        >
                          <span className="font-medium">{r.text}</span>
                          <span className="font-mono text-[10px] tabular-nums text-ink-3">
                            {r.phoneticScore}%
                          </span>
                          {!r.isNaturalPhrase && (
                            <span className="rounded bg-white/[0.06] px-1 text-[9px] text-ink-3">
                              ghép
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}

              {results.length >= currentLimit && currentLimit < 1000 && (
                <div className="pt-2 text-center">
                  <Button
                    variant="secondary"
                    onClick={() => {
                      const next = Math.min(1000, currentLimit + 200);
                      setFilter({ limit: next });
                      run({ limit: next });
                    }}
                  >
                    Tải thêm gợi ý (+200)
                  </Button>
                </div>
              )}
            </div>
          )}
        </section>

        {/* Cột phải: Chi tiết từ đang chọn + Phân tích âm tiết + Thêm từ cá nhân */}
        <aside className="min-w-0 space-y-4">
          {selected && (
            <section className="rounded-2xl border border-white/[0.08] bg-panel p-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h2 className="text-lg font-bold tracking-tight text-ink">{selected.text}</h2>
                  <p className="mt-0.5 font-mono text-[11px] text-ink-3">
                    Phát âm {selected.phoneticScore}% · Chính tả {selected.orthographicScore}%
                  </p>
                </div>
                <Button
                  size="icon"
                  variant="ghost"
                  aria-label={`Sao chép ${selected.text}`}
                  onClick={() => copyWord(selected)}
                >
                  {copiedId === selected.entryId ? (
                    <Check className="h-4 w-4 text-ok" aria-hidden="true" />
                  ) : (
                    <Copy className="h-4 w-4" aria-hidden="true" />
                  )}
                </Button>
              </div>

              <p className="mt-2.5 text-xs leading-relaxed text-ink-2">
                {selected.meaning ?? 'Chưa có giải nghĩa ngắn trong kho từ điển.'}
              </p>
              <p className="mt-2 rounded-lg bg-well px-2.5 py-2 text-[11px] leading-relaxed text-ink-3">
                {selected.explanationVi}
              </p>

              <div className="mt-3 flex flex-wrap gap-2">
                <Button size="sm" variant="primary" onClick={() => void addToBank(selected)}>
                  <BookmarkPlus className="h-3.5 w-3.5" aria-hidden="true" />
                  Lưu Kho vần
                </Button>
                {project && (
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => void insertIntoActiveLine(selected)}
                  >
                    <CornerDownLeft className="h-3.5 w-3.5" aria-hidden="true" />
                    Chèn vào lời
                  </Button>
                )}
              </div>
            </section>
          )}

          <WordAnalysisPanel />

          <section className="rounded-2xl border border-white/[0.07] bg-panel p-4">
            <button
              type="button"
              onClick={() => setShowAddForm((v) => !v)}
              className="flex w-full items-center justify-between text-left text-xs font-semibold text-ink-2 hover:text-ink"
            >
              <span>Bổ sung từ / tiếng lóng cá nhân</span>
              <Plus
                className={`h-3.5 w-3.5 transition-transform ${showAddForm ? 'rotate-45' : ''}`}
                aria-hidden="true"
              />
            </button>
            {showAddForm && (
              <div className="mt-3 space-y-2.5 border-t border-white/[0.06] pt-3">
                <p className="text-[11px] text-ink-3">
                  Từ tự thêm chỉ lưu cục bộ trên trình duyệt này.
                </p>
                <label className="block text-xs text-ink-2">
                  Nghĩa / ngữ cảnh (không bắt buộc)
                  <input
                    value={meaning}
                    onChange={(e) => setMeaning(e.target.value)}
                    className="studio-input mt-1 h-9 w-full text-sm"
                    placeholder="Ví dụ: tiếng lóng..."
                  />
                </label>
                <Button
                  size="sm"
                  className="w-full"
                  onClick={async () => {
                    if (!draft.trim()) return;
                    const result = await add({
                      text: draft.trim(),
                      meaning: meaning.trim() || undefined,
                      domains: [],
                      moods: [],
                      frequencyRank: 3,
                    });
                    if (result) {
                      notify(`Đã thêm "${result.text}" vào từ điển cá nhân.`, 'ok');
                      setMeaning('');
                      run();
                    }
                  }}
                >
                  Thêm “{draft.trim() || 'từ mới'}”
                </Button>
              </div>
            )}
          </section>
        </aside>
      </div>
    </div>
  );
}
