import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AudioLines,
  BookmarkPlus,
  Check,
  Copy,
  CornerDownLeft,
  HelpCircle,
  Plus,
  Search,
  SlidersHorizontal,
  Sparkles,
} from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { useRhymeStore } from '../../state/useRhymeStore';
import { useProjectStore } from '../../state/useProjectStore';
import { useUiStore } from '../../state/useUiStore';
import { analyzePhrase } from '../../engines/phonology';
import type {
  Dialect,
  RhymeMatchResult,
  RhymeSearchFilter,
  RhymeType,
} from '../../shared/types/phonology';

const TONE_NAME: Record<string, string> = {
  ngang: 'ngang',
  huyen: 'huyền',
  sac: 'sắc',
  hoi: 'hỏi',
  nga: 'ngã',
  nang: 'nặng',
};

const DIALECT_OPTIONS: Array<{ value: Dialect; label: string }> = [
  { value: 'north', label: 'Bắc' },
  { value: 'central', label: 'Trung' },
  { value: 'south', label: 'Nam' },
];

const SYLLABLE_FILTERS: Array<{ value: RhymeSearchFilter['syllableCount']; label: string }> = [
  { value: 'any', label: 'Tất cả' },
  { value: 1, label: 'Vần đơn' },
  { value: 2, label: 'Vần đôi' },
  { value: 3, label: 'Vần ba' },
  { value: 4, label: '4 âm' },
];

const TONE_FILTERS: Array<{ value: NonNullable<RhymeSearchFilter['toneFilter']>; label: string }> = [
  { value: 'any', label: 'Mọi thanh' },
  { value: 'match_input', label: 'Khớp thanh' },
  { value: 'bang', label: 'Bằng' },
  { value: 'trac', label: 'Trắc' },
];

const EXAMPLE_WORDS = ['đêm', 'giấc mơ', 'giữa đêm đen', 'thành phố', 'lặng lẽ'];

export const RHYME_TYPE_META: Record<
  RhymeType,
  { label: string; short: string; tip: string }
> = {
  perfect: {
    label: 'Vần chính xác',
    short: 'Chính xác',
    tip: 'Trùng hoàn toàn âm chính và âm cuối, nghe khớp mượt nhất.',
  },
  near: {
    label: 'Vần gần',
    short: 'Vần gần',
    tip: 'Âm chính hoặc âm cuối gần giống nhau, dễ lướt khi hát hoặc rap.',
  },
  slant: {
    label: 'Vần chệch (Slant)',
    short: 'Slant',
    tip: 'Khớp một phần vần, tạo cảm giác tự nhiên và hiện đại.',
  },
  assonance: {
    label: 'Vần nguyên âm',
    short: 'Nguyên âm',
    tip: 'Trùng âm chính (nguyên âm), khác phụ âm cuối.',
  },
  consonance: {
    label: 'Vần phụ âm',
    short: 'Phụ âm',
    tip: 'Trùng phụ âm cuối, khác nguyên âm.',
  },
  multisyllabic: {
    label: 'Vần đa âm tiết',
    short: 'Đa âm',
    tip: 'Khớp nhiều âm tiết liên tiếp (vần đôi, vần ba).',
  },
  end: {
    label: 'Vần chân',
    short: 'Vần chân',
    tip: 'Đặt ở cuối câu/bar để chốt nhịp.',
  },
  internal: {
    label: 'Vần lưng',
    short: 'Vần lưng',
    tip: 'Đặt giữa câu để tăng độ dày và flow.',
  },
  chain: {
    label: 'Vần chuỗi',
    short: 'Chuỗi',
    tip: 'Nối nhiều từ cùng vần liên tiếp.',
  },
};

export function RhymeSuggestionsPanel() {
  const results = useRhymeStore((s) => s.results);
  const searching = useRhymeStore((s) => s.isSearching);
  const query = useRhymeStore((s) => s.query);
  const setQuery = useRhymeStore((s) => s.setQuery);
  const search = useRhymeStore((s) => s.searchRhymes);
  const inspect = useRhymeStore((s) => s.inspectWord);
  const dialect = useRhymeStore((s) => s.filter.dialect);
  const setActiveRightTab = useUiStore((s) => s.setActiveRightTab);
  const [draft, setDraft] = useState(query);

  useEffect(() => setDraft(query), [query]);

  const submit = (value = draft) => {
    const clean = value.trim();
    if (!clean) return;
    setDraft(clean);
    setQuery(clean);
    void search(clean);
  };

  return (
    <div className="space-y-2 p-3">
      <form
        className="flex gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          submit();
        }}
      >
        <input
          aria-label="Tìm vần nhanh"
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          placeholder="Nhập từ hoặc cụm từ…"
          className="min-w-0 flex-1 rounded-lg border border-line bg-well px-3 py-2 text-sm text-ink placeholder:text-ink-3"
        />
        <Button type="submit" disabled={!draft.trim() || searching}>
          Tìm
        </Button>
      </form>
      {!query && (
        <div className="flex flex-wrap gap-1.5 px-1">
          {EXAMPLE_WORDS.slice(0, 3).map((word) => (
            <button
              key={word}
              type="button"
              onClick={() => submit(word)}
              className="rounded-full border border-line bg-elevated px-2.5 py-1 text-xs text-ink-2 hover:text-ink"
            >
              {word}
            </button>
          ))}
        </div>
      )}
      {searching && (
        <div className="p-2 text-sm text-ink-2" role="status">
          Đang dò kho vần cục bộ…
        </div>
      )}
      {query && !results.length && !searching && (
        <div className="p-2 text-sm text-ink-2">
          Chưa có kết quả khớp ngưỡng hiện tại. Thử hạ điểm tối thiểu hoặc chọn “Tất cả” độ dài.
        </div>
      )}
      {results.length > 0 && (
        <div className="space-y-1.5">
          {results.slice(0, 40).map((r) => (
            <button
              key={r.entryId}
              type="button"
              onClick={() => {
                void inspect(r.text, dialect);
                setActiveRightTab('word-analysis');
              }}
              className="flex w-full items-center justify-between gap-2 rounded-lg border border-line bg-panel px-3 py-2 text-left transition-colors hover:border-ink-3/50 hover:bg-elevated"
            >
              <span className="truncate text-sm font-medium text-ink">{r.text}</span>
              <span className="shrink-0 font-mono text-[11px] tabular-nums text-ink-3">
                {r.phoneticScore}%
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export function WordAnalysisPanel({ showInput = true }: { showInput?: boolean } = {}) {
  const text = useRhymeStore((s) => s.wordAnalysisText);
  const synonyms = useRhymeStore((s) => s.synonyms);
  const inspect = useRhymeStore((s) => s.inspectWord);
  const dialect = useRhymeStore((s) => s.filter.dialect);
  const [draft, setDraft] = useState(text);

  useEffect(() => setDraft(text), [text]);
  const syllables = analyzePhrase(text).filter((s) => s.isValidVietnamese);

  return (
    <section className="rounded-2xl border border-line bg-panel p-4">
      {showInput && (
        <form
          className="mb-3 flex gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            const clean = draft.trim();
            if (clean) void inspect(clean, dialect);
          }}
        >
          <input
            aria-label="Nhập từ để phân tích âm tiết"
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            placeholder="Nhập từ hoặc cụm từ…"
            className="min-w-0 flex-1 rounded-lg border border-line bg-well px-3 py-2 text-sm text-ink placeholder:text-ink-3"
          />
          <Button type="submit" disabled={!draft.trim()}>
            Phân tích
          </Button>
        </form>
      )}
      <h2 className="flex items-center gap-2 font-mono text-[11px] font-medium uppercase tracking-[0.12em] text-ink-3">
        <AudioLines className="h-3.5 w-3.5 text-ink-2" aria-hidden="true" />
        Phân tích âm tiết
      </h2>
      {text ? (
        <>
          <p className="mt-2.5 text-base font-semibold tracking-tight text-ink">{text}</p>
          <p className="mt-0.5 text-[11px] text-ink-3">
            Phần vần = Âm đệm + <span className="text-beat">Âm chính</span> + Âm cuối
          </p>
          <div className="mt-3 space-y-2">
            {syllables.map((s, i) => (
              <div
                key={`${s.normalized}-${i}`}
                className="rounded-xl border border-line bg-well p-2.5"
              >
                <div className="mb-1.5 flex items-center justify-between font-mono text-[10px] uppercase tracking-wider text-ink-3">
                  <span>
                    Âm {i + 1}: <strong className="text-ink">{s.normalized}</strong>
                  </span>
                  <span>thanh {TONE_NAME[s.orthographic.tone]}</span>
                </div>
                <div className="grid grid-cols-5 gap-1.5">
                  {[
                    { label: 'Đầu', value: s.orthographic.onset || '∅', highlight: false },
                    { label: 'Đệm', value: s.orthographic.glide || '∅', highlight: false },
                    { label: 'Chính', value: s.orthographic.nucleus, highlight: true },
                    { label: 'Cuối', value: s.orthographic.coda || '∅', highlight: false },
                    {
                      label: 'Thanh',
                      value: s.orthographic.toneGroup === 'bang' ? 'Bằng' : 'Trắc',
                      highlight: false,
                    },
                  ].map((part) => (
                    <div
                      key={part.label}
                      className={`min-w-0 rounded-lg px-1.5 py-1 ${
                        part.highlight ? 'bg-beat/10 ring-1 ring-beat/30' : ''
                      }`}
                    >
                      <span className="block text-[10px] text-ink-3">{part.label}</span>
                      <span
                        className={`font-mono text-xs ${
                          part.highlight ? 'font-semibold text-beat' : 'text-ink'
                        }`}
                      >
                        {part.value}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
          {synonyms.length > 0 && (
            <div className="mt-3">
              <p className="mb-1.5 text-[11px] font-medium text-ink-3">Từ liên quan</p>
              <div className="flex flex-wrap gap-1.5">
                {synonyms.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => void inspect(s.text, dialect)}
                    className="rounded-full border border-line bg-elevated px-2.5 py-1 text-xs text-ink-2 hover:text-ink"
                  >
                    {s.text}
                  </button>
                ))}
              </div>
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

  const project = useProjectStore(
    (s) => s.projects.find((p) => p.id === s.activeProjectId) ?? null,
  );
  const activeSectionId = useProjectStore((s) => s.activeSectionId);
  const activeLineId = useProjectStore((s) => s.activeLineId);
  const mutateProject = useProjectStore((s) => s.mutateActiveProject);
  const notify = useUiStore((s) => s.showToast);

  const [draft, setDraft] = useState(query);
  const [selected, setSelected] = useState<RhymeMatchResult | null>(null);
  const [customWord, setCustomWord] = useState('');
  const [meaning, setMeaning] = useState('');
  const [copiedId, setCopiedId] = useState('');
  const [showAddForm, setShowAddForm] = useState(false);
  const [showLegend, setShowLegend] = useState(false);
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);
  const searchInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    void init(filter.dialect);
  }, [filter.dialect, init]);

  // Debounced search as user types for instant feel
  useEffect(() => {
    const clean = draft.trim();
    if (!clean) return;
    if (clean === query && results.length > 0) return;
    const timer = window.setTimeout(() => {
      void search(clean);
    }, 180);
    return () => window.clearTimeout(timer);
  }, [draft, query, results.length, search]);

  useEffect(() => {
    setSelected((prev) =>
      prev && results.some((r) => r.entryId === prev.entryId) ? prev : (results[0] ?? null),
    );
  }, [results]);

  useEffect(() => {
    if (selected) {
      void inspect(selected.text, filter.dialect);
    }
  }, [selected?.text, filter.dialect, inspect]);

  // Keyboard shortcuts: '/' focuses search, ArrowUp/ArrowDown navigates results
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isTyping =
        target?.tagName === 'INPUT' ||
        target?.tagName === 'TEXTAREA' ||
        target?.isContentEditable;

      if (e.key === '/' && !isTyping) {
        e.preventDefault();
        searchInputRef.current?.focus();
        return;
      }

      if (!results.length || isTyping) return;

      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        const idx = selected ? results.findIndex((r) => r.entryId === selected.entryId) : -1;
        const nextIdx =
          e.key === 'ArrowDown'
            ? Math.min(results.length - 1, idx + 1)
            : Math.max(0, idx - 1);
        setSelected(results[nextIdx] ?? null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [results, selected]);

  const run = (override?: Partial<RhymeSearchFilter>, textOverride?: string) => {
    const target = (textOverride ?? draft).trim();
    if (!target) return;
    void search(target, override);
  };

  const updateFilterAndSearch = (partial: Partial<RhymeSearchFilter>) => {
    setFilter(partial);
    if (draft.trim()) {
      run(partial);
    }
  };

  const tryExample = (word: string) => {
    setDraft(word);
    setQuery(word);
    run(undefined, word);
  };

  const addToBank = async (r: RhymeMatchResult) => {
    const anchor = query || draft.trim() || r.text;
    const existing = banks.find(
      (b) => b.projectId === (project?.id ?? null) && b.anchorWord === anchor,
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
            title: `Vần: ${anchor}`,
            anchorWord: anchor,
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
    const targetSec =
      project.sections.find((s) => s.id === activeSectionId) ?? project.sections[0];
    const targetLine =
      targetSec?.lines.find((l) => l.id === activeLineId) ?? targetSec?.lines[0];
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
              lines: s.lines.map((l) =>
                l.id === targetLine.id ? { ...l, text: nextText } : l,
              ),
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
      {
        id: 'multi',
        title: 'Vần đôi & vần ba (Đa âm tiết)',
        tip: RHYME_TYPE_META.multisyllabic.tip,
        items: multi,
      },
      {
        id: 'perfect',
        title: 'Vần chính xác',
        tip: RHYME_TYPE_META.perfect.tip,
        items: perfect,
      },
      {
        id: 'near',
        title: 'Vần gần & biến thể (Slant)',
        tip: RHYME_TYPE_META.slant.tip,
        items: near,
      },
    ].filter((g) => g.items.length > 0);
  }, [results]);

  const currentLimit = filter.limit ?? 200;
  const activeFilterSummary = useMemo(() => {
    const dialectLabel =
      DIALECT_OPTIONS.find((o) => o.value === filter.dialect)?.label ?? 'Bắc';
    const syllableLabel =
      SYLLABLE_FILTERS.find((o) => o.value === (filter.syllableCount ?? 'any'))?.label ??
      'Tất cả';
    const minScore = filter.minScore ?? 55;
    return `${dialectLabel} · ${syllableLabel} · >=${minScore}%`;
  }, [filter.dialect, filter.syllableCount, filter.minScore]);

  return (
    <div className="mx-auto min-w-0 max-w-6xl space-y-6 overflow-x-hidden p-4 md:p-6">
      {/* Header tối giản */}
      <header className="flex flex-wrap items-end justify-between gap-3 border-b border-line pb-4">
        <div>
          <p className="font-mono text-[11px] font-medium uppercase tracking-[0.14em] text-ink-3">
            Rhyme Finder · Ngữ âm 3 miền
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-ink">
            Tìm vần tiếng Việt
          </h1>
        </div>
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setShowLegend((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-full border border-line bg-panel px-2.5 py-1 text-xs text-ink-2 transition-colors hover:bg-elevated hover:text-ink"
          >
            <HelpCircle className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Các loại vần</span>
          </button>
          <span className="font-mono text-xs tabular-nums text-ink-3">
            {stats
              ? `${stats.builtinCount.toLocaleString('vi-VN')} mục từ cục bộ`
              : 'Đang nạp từ điển…'}
          </span>
        </div>
      </header>

      {showLegend && (
        <section
          aria-label="Giải thích các loại vần"
          className="grid gap-2.5 rounded-2xl border border-line bg-panel p-4 sm:grid-cols-2 lg:grid-cols-4"
        >
          {(['perfect', 'multisyllabic', 'slant', 'assonance'] as RhymeType[]).map((type) => {
            const meta = RHYME_TYPE_META[type];
            return (
              <div key={type} className="rounded-xl border border-line bg-well p-3">
                <p className="text-xs font-semibold text-ink">{meta.label}</p>
                <p className="mt-1 text-[11px] leading-relaxed text-ink-3">{meta.tip}</p>
              </div>
            );
          })}
        </section>
      )}

      {/* Unified Phonology Search Desk Console */}
      <section
        aria-label="Bảng tìm vần và bộ lọc"
        className="min-w-0 space-y-3 rounded-2xl border border-line bg-panel p-3.5 shadow-sm sm:p-4"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            run();
          }}
          className="flex gap-2"
        >
          <label className="sr-only" htmlFor="rhyme-query">
            Từ hoặc cụm từ cần tìm vần
          </label>
          <div className="flex min-w-0 flex-1 items-center gap-2.5 rounded-xl border border-line bg-well px-3 sm:gap-3 sm:px-3.5">
            <Search className="h-4 w-4 shrink-0 text-ink-3" aria-hidden="true" />
            <input
              ref={searchInputRef}
              id="rhyme-query"
              value={draft}
              onChange={(e) => {
                setDraft(e.target.value);
                setQuery(e.target.value);
              }}
              placeholder="Nhập từ hoặc cụm từ (nhấn / để tìm nhanh)…"
              className="h-11 min-w-0 flex-1 bg-transparent text-sm text-ink outline-none placeholder:text-ink-3"
            />
          </div>
          <Button type="submit" variant="primary" className="h-11 shrink-0 rounded-xl px-4 sm:px-5">
            Dò vần
          </Button>
        </form>

        {/* Mobile Filter Toggle */}
        <div className="flex items-center justify-between gap-2 md:hidden">
          <button
            type="button"
            aria-expanded={mobileFiltersOpen}
            onClick={() => setMobileFiltersOpen((v) => !v)}
            className="inline-flex min-w-0 items-center gap-1.5 rounded-lg border border-line bg-well px-2.5 py-1.5 text-xs font-medium text-ink-2 transition-colors hover:bg-hover hover:text-ink"
          >
            <SlidersHorizontal className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span className="shrink-0">Bộ lọc</span>
            <span className="truncate font-mono text-[11px] text-ink-3">
              · {activeFilterSummary}
            </span>
          </button>
        </div>

        {/* Inline Filter Rail */}
        <div
          className={
            mobileFiltersOpen
              ? 'flex min-w-0 flex-wrap items-center gap-x-3 gap-y-2 border-t border-line/70 pt-2.5 text-xs'
              : 'hidden min-w-0 flex-wrap items-center gap-x-3 gap-y-2 border-t border-line/70 pt-2.5 text-xs md:flex'
          }
        >
          <div
            className="flex flex-wrap items-center gap-1 rounded-full border border-line bg-well p-0.5"
            role="group"
            aria-label="Chọn vùng miền phát âm"
          >
            {DIALECT_OPTIONS.map((opt) => {
              const active = filter.dialect === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => updateFilterAndSearch({ dialect: opt.value })}
                  className={`rounded-full px-2.5 py-0.5 transition-colors ${
                    active
                      ? 'bg-ink font-medium text-canvas'
                      : 'text-ink-2 hover:text-ink'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>

          <span className="hidden h-4 w-px bg-line sm:inline-block" aria-hidden="true" />

          <div
            className="flex flex-wrap items-center gap-1"
            role="group"
            aria-label="Lọc theo độ dài âm tiết"
          >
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
                      : 'text-ink-2 hover:bg-hover hover:text-ink'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>

          <span className="hidden h-4 w-px bg-line sm:inline-block" aria-hidden="true" />

          <div
            className="flex flex-wrap items-center gap-1"
            role="group"
            aria-label="Lọc theo thanh điệu"
          >
            {TONE_FILTERS.map((opt) => {
              const active = (filter.toneFilter ?? 'any') === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => updateFilterAndSearch({ toneFilter: opt.value })}
                  className={`rounded-full px-2.5 py-1 transition-colors ${
                    active
                      ? 'bg-elevated font-medium text-ink ring-1 ring-line'
                      : 'text-ink-3 hover:bg-hover hover:text-ink-2'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>

          <label className="flex w-full items-center justify-between gap-2 font-mono text-[11px] text-ink-2 sm:ml-auto sm:w-auto sm:justify-start">
            <span>Tối thiểu {filter.minScore ?? 55}%</span>
            <input
              aria-label="Điểm phát âm tối thiểu"
              type="range"
              min="55"
              max="100"
              value={filter.minScore ?? 55}
              onChange={(e) =>
                updateFilterAndSearch({ minScore: Number(e.target.value) })
              }
              className="w-28 accent-ink sm:w-24"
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
            <div className="rounded-2xl border border-line bg-panel p-5">
              <p className="text-sm text-ink-2">
                {query
                  ? 'Chưa có kết quả khớp bộ lọc hiện tại. Thử hạ điểm tối thiểu hoặc chọn “Tất cả” độ dài.'
                  : 'Nhập từ ở thanh tìm kiếm phía trên hoặc bấm thử một từ mẫu bên dưới:'}
              </p>
              <div className="mt-3 flex flex-nowrap items-center gap-2 overflow-x-auto no-scrollbar [scrollbar-width:none] [&::-webkit-scrollbar]:hidden sm:flex-wrap">
                <span className="inline-flex shrink-0 items-center gap-1 text-xs text-ink-3">
                  <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                  Thử nhanh:
                </span>
                {EXAMPLE_WORDS.map((word) => (
                  <button
                    key={word}
                    type="button"
                    onClick={() => tryExample(word)}
                    className="shrink-0 whitespace-nowrap rounded-full border border-line bg-elevated px-3 py-1 text-xs font-medium text-ink-2 transition-colors hover:border-ink-3/60 hover:text-ink"
                  >
                    {word}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="space-y-5">
              {grouped.map((group) => (
                <div key={group.id} className="space-y-2.5">
                  <div className="flex items-center justify-between border-b border-line pb-1.5">
                    <h3 className="text-xs font-semibold text-ink-2" title={group.tip}>
                      {group.title}
                    </h3>
                    <span className="font-mono text-[11px] tabular-nums text-ink-3">
                      {group.items.length}
                    </span>
                  </div>
                  <div className="grid grid-cols-[repeat(auto-fill,minmax(160px,1fr))] gap-2">
                    {group.items.map((r) => {
                      const isSelected = selected?.entryId === r.entryId;
                      return (
                        <div
                          key={r.entryId}
                          className={`group relative flex min-w-0 items-center justify-between gap-1.5 rounded-xl border px-3 py-2 text-left text-sm transition-all duration-150 ${
                            isSelected
                              ? 'border-ink/45 bg-elevated text-ink'
                              : 'border-line bg-panel text-ink-2 hover:border-ink-3/60 hover:bg-elevated hover:text-ink'
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => setSelected(r)}
                            onDoubleClick={() => copyWord(r)}
                            title={r.meaning ?? r.explanationVi}
                            className="min-w-0 flex-1 break-words line-clamp-2 text-left font-medium leading-snug"
                          >
                            {r.text}
                          </button>
                          <div className="flex shrink-0 items-center gap-1">
                            {project && (
                              <button
                                type="button"
                                onClick={() => void insertIntoActiveLine(r)}
                                title="Chèn vào lời"
                                aria-label={`Chèn ${r.text} vào lời`}
                                className="hidden rounded p-0.5 text-ink-3 hover:bg-well hover:text-ink group-hover:inline-flex"
                              >
                                <CornerDownLeft className="h-3 w-3" aria-hidden="true" />
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => void addToBank(r)}
                              title="Lưu vào Kho vần"
                              aria-label={`Lưu ${r.text} vào Kho vần`}
                              className="hidden rounded p-0.5 text-ink-3 hover:bg-well hover:text-ink group-hover:inline-flex"
                            >
                              <BookmarkPlus className="h-3 w-3" aria-hidden="true" />
                            </button>
                            <span className="font-mono text-[10px] tabular-nums text-ink-3">
                              {r.phoneticScore}%
                            </span>
                          </div>
                        </div>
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
            <section className="rounded-2xl border border-line bg-panel p-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h2 className="text-lg font-bold tracking-tight text-ink">
                    {selected.text}
                  </h2>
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

              {selected.rhymeTypes.length > 0 && (
                <div className="mt-2.5 flex flex-wrap gap-1.5">
                  {selected.rhymeTypes.map((type) => {
                    const meta = RHYME_TYPE_META[type];
                    return (
                      <span
                        key={type}
                        title={meta.tip}
                        className="rounded-full border border-line bg-well px-2 py-0.5 text-[11px] font-medium text-ink-2"
                      >
                        {meta.short}
                      </span>
                    );
                  })}
                </div>
              )}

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

          <WordAnalysisPanel showInput={false} />

          <section className="rounded-2xl border border-line bg-panel p-4">
            <button
              type="button"
              onClick={() => {
                setShowAddForm((v) => !v);
                if (!customWord && draft.trim()) setCustomWord(draft.trim());
              }}
              className="flex w-full items-center justify-between text-left text-xs font-semibold text-ink-2 hover:text-ink"
            >
              <span>Bổ sung từ / tiếng lóng cá nhân</span>
              <Plus
                className={`h-3.5 w-3.5 transition-transform ${showAddForm ? 'rotate-45' : ''}`}
                aria-hidden="true"
              />
            </button>
            {showAddForm && (
              <div className="mt-3 space-y-2.5 border-t border-line pt-3">
                <p className="text-[11px] text-ink-3">
                  Từ tự thêm chỉ lưu cục bộ trên trình duyệt này.
                </p>
                <label className="block text-xs text-ink-2">
                  Từ / cụm từ lóng
                  <input
                    value={customWord}
                    onChange={(e) => setCustomWord(e.target.value)}
                    className="studio-input mt-1 h-9 w-full text-sm"
                    placeholder="Ví dụ: cháy phố, flex..."
                  />
                </label>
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
                  disabled={!customWord.trim()}
                  onClick={async () => {
                    const clean = customWord.trim();
                    if (!clean) return;
                    const result = await add({
                      text: clean,
                      meaning: meaning.trim() || undefined,
                      domains: [],
                      moods: [],
                      frequencyRank: 3,
                    });
                    if (result) {
                      notify(`Đã thêm "${result.text}" vào từ điển cá nhân.`, 'ok');
                      setMeaning('');
                      setCustomWord('');
                      if (draft.trim()) run();
                    }
                  }}
                >
                  Thêm “{customWord.trim() || 'từ mới'}”
                </Button>
              </div>
            )}
          </section>
        </aside>
      </div>
    </div>
  );
}
