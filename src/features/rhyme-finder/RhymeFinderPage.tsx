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
  huyen: 'huyá»n',
  sac: 'sáº¯c',
  hoi: 'há»i',
  nga: 'ngÃ£',
  nang: 'náº·ng',
};

const SYLLABLE_FILTERS: Array<{ value: RhymeSearchFilter['syllableCount']; label: string }> = [
  { value: 'any', label: 'Táº¥t cáº£' },
  { value: 1, label: 'Váº§n Ä‘Æ¡n' },
  { value: 2, label: 'Váº§n Ä‘Ã´i' },
  { value: 3, label: 'Váº§n ba' },
  { value: 4, label: '4 Ã¢m' },
];

const TONE_FILTERS: Array<{ value: NonNullable<RhymeSearchFilter['toneFilter']>; label: string }> = [
  { value: 'any', label: 'Má»i thanh' },
  { value: 'match_input', label: 'CÃ¹ng thanh' },
  { value: 'bang', label: 'Báº±ng' },
  { value: 'trac', label: 'Tráº¯c' },
];

const DIALECT_FILTERS: Array<{ value: Dialect; label: string }> = [
  { value: 'north', label: 'Báº¯c' },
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
        Äang dÃ² kho váº§n cá»¥c bá»™â€¦
      </div>
    );
  }
  if (!query) {
    return (
      <div className="p-4 text-sm text-ink-3">
        Nháº­p má»™t tá»« hoáº·c cá»¥m tá»« (vd: <span className="text-ink-2">Ä‘Ãªm</span>,{' '}
        <span className="text-ink-2">giáº¥c mÆ¡</span>,{' '}
        <span className="text-ink-2">giá»¯a Ä‘Ãªm Ä‘en</span>) Ä‘á»ƒ tÃ¬m váº§n Ä‘Æ¡n, váº§n Ä‘Ã´i vÃ  váº§n ba.
      </div>
    );
  }
  if (!results.length) {
    return (
      <div className="p-4 text-sm text-ink-2">
        ChÆ°a cÃ³ káº¿t quáº£ khá»›p ngÆ°á»¡ng hiá»‡n táº¡i. Thá»­ háº¡ Ä‘iá»ƒm tá»‘i thiá»ƒu hoáº·c chá»n â€œTáº¥t cáº£â€ Ä‘á»™ dÃ i.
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
          className="flex w-full items-center justify-between gap-2 rounded-lg border border-line bg-panel px-3 py-2 text-left transition-colors hover:border-line hover:bg-elevated"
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
    <section className="rounded-2xl border border-line bg-panel p-4">
      <h2 className="flex items-center gap-2 font-mono text-[11px] font-medium uppercase tracking-[0.12em] text-ink-3">
        <AudioLines className="h-3.5 w-3.5 text-ink-2" aria-hidden="true" />
        PhÃ¢n tÃ­ch Ã¢m tiáº¿t
      </h2>
      {text ? (
        <>
          <p className="mt-2.5 text-base font-semibold tracking-tight text-ink">{text}</p>
          <div className="mt-3 space-y-2">
            {syllables.map((s, i) => (
              <div
                key={`${s.normalized}-${i}`}
                className="rounded-xl border border-line bg-well p-2.5"
              >
                <div className="mb-1.5 font-mono text-[10px] uppercase tracking-wider text-ink-3">
                  Ã‚m {i + 1} Â· thanh {TONE_NAME[s.orthographic.tone]}
                </div>
                <div className="grid grid-cols-5 gap-1.5">
                  {[
                    ['Äáº§u', s.orthographic.onset || 'âˆ…'],
                    ['Äá»‡m', s.orthographic.glide || 'âˆ…'],
                    ['ChÃ­nh', s.orthographic.nucleus],
                    ['Cuá»‘i', s.orthographic.coda || 'âˆ…'],
                    ['Thanh', s.orthographic.toneGroup === 'bang' ? 'Báº±ng' : 'Tráº¯c'],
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
                  className="rounded-full border border-line bg-elevated px-2.5 py-1 text-xs text-ink-2 hover:text-ink"
                >
                  {s.text}
                </button>
              ))}
            </div>
          )}
        </>
      ) : (
        <p className="mt-2.5 text-xs leading-relaxed text-ink-3">
          Báº¥m vÃ o má»™t tá»« gá»£i Ã½ Ä‘á»ƒ xem cáº¥u trÃºc Ã¢m Ä‘áº§u, Ã¢m Ä‘á»‡m, Ã¢m chÃ­nh, Ã¢m cuá»‘i vÃ  thanh Ä‘iá»‡u.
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
            title: `Váº§n: ${query}`,
            anchorWord: query,
            dialect: filter.dialect,
            items: [item],
            updatedAt: Date.now(),
          },
    );
    notify(`ÄÃ£ lÆ°u "${r.text}" vÃ o Kho váº§n.`, 'ok');
  };

  const copyWord = (r: RhymeMatchResult) => {
    void navigator.clipboard?.writeText(r.text).then(() => {
      setCopiedId(r.entryId);
      window.setTimeout(() => setCopiedId(''), 1200);
    });
  };

  const insertIntoActiveLine = async (r: RhymeMatchResult) => {
    if (!project) {
      notify('HÃ£y má»Ÿ má»™t dá»± Ã¡n trÆ°á»›c khi chÃ¨n tá»« vÃ o lá»i.', 'warn');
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
    notify(`ÄÃ£ chÃ¨n "${r.text}" vÃ o dÃ²ng ${targetLine.barStart + 1}.`, 'ok');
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
      { id: 'multi', title: 'Váº§n Ä‘Ã´i & váº§n ba (Äa Ã¢m tiáº¿t)', items: multi },
      { id: 'perfect', title: 'Váº§n chÃ­nh xÃ¡c', items: perfect },
      { id: 'near', title: 'Váº§n gáº§n & biáº¿n thá»ƒ', items: near },
    ].filter((g) => g.items.length > 0);
  }, [results]);

  const currentLimit = filter.limit ?? 200;

  return (
    <div className="mx-auto max-w-6xl space-y-6 p-4 md:p-6">
      {/* Header tá»‘i giáº£n */}
      <header className="flex flex-wrap items-end justify-between gap-3 border-b border-line pb-4">
        <div>
          <p className="font-mono text-[11px] font-medium uppercase tracking-[0.14em] text-ink-3">
            Rhyme Finder Â· Ngá»¯ Ã¢m 3 miá»n
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-ink">TÃ¬m váº§n tiáº¿ng Viá»‡t</h1>
        </div>
        <span className="font-mono text-xs tabular-nums text-ink-3">
          {stats ? `${stats.builtinCount.toLocaleString('vi-VN')} má»¥c tá»« cá»¥c bá»™` : 'Äang náº¡p tá»« Ä‘iá»ƒnâ€¦'}
        </span>
      </header>

      {/* Command Search Bar + Chip Filters */}
      <section className="space-y-3 rounded-2xl border border-line bg-panel p-3.5 sm:p-4">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            run();
          }}
          className="flex flex-col gap-2.5 sm:flex-row"
        >
          <label className="sr-only" htmlFor="rhyme-query">
            Tá»« hoáº·c cá»¥m tá»« cáº§n tÃ¬m váº§n
          </label>
          <div className="flex min-w-0 flex-1 items-center gap-3 rounded-xl border border-line bg-well px-3.5">
            <Search className="h-4 w-4 shrink-0 text-ink-3" aria-hidden="true" />
            <input
              id="rhyme-query"
              value={draft}
              onChange={(e) => {
                setDraft(e.target.value);
                setQuery(e.target.value);
              }}
              placeholder="Nháº­p tá»« hoáº·c cá»¥m tá»« (vd: Ä‘Ãªm, giáº¥c mÆ¡, bÆ°á»›c qua giÃ´ng bÃ£o)â€¦"
              className="h-11 min-w-0 flex-1 bg-transparent text-sm text-ink outline-none placeholder:text-ink-3"
            />
          </div>
          <Button type="submit" variant="primary" className="h-11 rounded-xl px-5">
            DÃ² váº§n
          </Button>
        </form>

        {/* Chip Filters 1 cháº¡m */}
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 pt-1 text-xs">
          <div className="flex flex-wrap items-center gap-1" role="group" aria-label="Lá»c theo Ä‘á»™ dÃ i Ã¢m tiáº¿t">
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
                      : 'text-ink-2 bg-hover hover:text-ink'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>

          <span className="hidden h-4 w-px bg-hover sm:inline-block" aria-hidden="true" />

          <div className="flex flex-wrap items-center gap-1" role="group" aria-label="Lá»c theo thanh Ä‘iá»‡u">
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
                      : 'text-ink-3 bg-hover hover:text-ink-2'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>

          <span className="hidden h-4 w-px bg-hover sm:inline-block" aria-hidden="true" />

          <div className="flex items-center gap-1" role="group" aria-label="Chá»n phÆ°Æ¡ng ngá»¯">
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
                      : 'text-ink-3 bg-hover hover:text-ink-2'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>

          <label className="ml-auto flex items-center gap-2 font-mono text-[11px] text-ink-3">
            <span>Tá»‘i thiá»ƒu {filter.minScore ?? 55}%</span>
            <input
              aria-label="Äiá»ƒm phÃ¡t Ã¢m tá»‘i thiá»ƒu"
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

      {/* Káº¿t quáº£ dáº¡ng Chip/LÆ°á»›i gá»n + Inspector bÃªn pháº£i */}
      <div className="grid min-w-0 gap-5 lg:grid-cols-[minmax(0,1.5fr)_320px]">
        <section className="min-w-0 space-y-5">
          <div className="flex items-center justify-between">
            <h2 className="font-mono text-[11px] font-medium uppercase tracking-[0.12em] text-ink-3">
              Káº¿t quáº£ gá»£i Ã½ ({results.length})
            </h2>
            {isSearching && (
              <span className="font-mono text-[11px] text-ink-3">Äang tÃ¬mâ€¦</span>
            )}
          </div>

          {grouped.length === 0 ? (
            <div className="rounded-2xl border border-line bg-panel">
              <RhymeSuggestionsPanel />
            </div>
          ) : (
            <div className="space-y-5">
              {grouped.map((group) => (
                <div key={group.id} className="space-y-2.5">
                  <div className="flex items-center justify-between border-b border-line pb-1.5">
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
                              : 'border-line bg-panel text-ink-2 hover:border-line hover:bg-elevated hover:text-ink'
                          }`}
                        >
                          <span className="font-medium">{r.text}</span>
                          <span className="font-mono text-[10px] tabular-nums text-ink-3">
                            {r.phoneticScore}%
                          </span>
                          {!r.isNaturalPhrase && (
                            <span className="rounded bg-hover px-1 text-[9px] text-ink-3">
                              ghÃ©p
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
                    Táº£i thÃªm gá»£i Ã½ (+200)
                  </Button>
                </div>
              )}
            </div>
          )}
        </section>

        {/* Cá»™t pháº£i: Chi tiáº¿t tá»« Ä‘ang chá»n + PhÃ¢n tÃ­ch Ã¢m tiáº¿t + ThÃªm tá»« cÃ¡ nhÃ¢n */}
        <aside className="min-w-0 space-y-4">
          {selected && (
            <section className="rounded-2xl border border-line bg-panel p-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h2 className="text-lg font-bold tracking-tight text-ink">{selected.text}</h2>
                  <p className="mt-0.5 font-mono text-[11px] text-ink-3">
                    PhÃ¡t Ã¢m {selected.phoneticScore}% Â· ChÃ­nh táº£ {selected.orthographicScore}%
                  </p>
                </div>
                <Button
                  size="icon"
                  variant="ghost"
                  aria-label={`Sao chÃ©p ${selected.text}`}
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
                {selected.meaning ?? 'ChÆ°a cÃ³ giáº£i nghÄ©a ngáº¯n trong kho tá»« Ä‘iá»ƒn.'}
              </p>
              <p className="mt-2 rounded-lg bg-well px-2.5 py-2 text-[11px] leading-relaxed text-ink-3">
                {selected.explanationVi}
              </p>

              <div className="mt-3 flex flex-wrap gap-2">
                <Button size="sm" variant="primary" onClick={() => void addToBank(selected)}>
                  <BookmarkPlus className="h-3.5 w-3.5" aria-hidden="true" />
                  LÆ°u Kho váº§n
                </Button>
                {project && (
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => void insertIntoActiveLine(selected)}
                  >
                    <CornerDownLeft className="h-3.5 w-3.5" aria-hidden="true" />
                    ChÃ¨n vÃ o lá»i
                  </Button>
                )}
              </div>
            </section>
          )}

          <WordAnalysisPanel />

          <section className="rounded-2xl border border-line bg-panel p-4">
            <button
              type="button"
              onClick={() => setShowAddForm((v) => !v)}
              className="flex w-full items-center justify-between text-left text-xs font-semibold text-ink-2 hover:text-ink"
            >
              <span>Bá»• sung tá»« / tiáº¿ng lÃ³ng cÃ¡ nhÃ¢n</span>
              <Plus
                className={`h-3.5 w-3.5 transition-transform ${showAddForm ? 'rotate-45' : ''}`}
                aria-hidden="true"
              />
            </button>
            {showAddForm && (
              <div className="mt-3 space-y-2.5 border-t border-line pt-3">
                <p className="text-[11px] text-ink-3">
                  Tá»« tá»± thÃªm chá»‰ lÆ°u cá»¥c bá»™ trÃªn trÃ¬nh duyá»‡t nÃ y.
                </p>
                <label className="block text-xs text-ink-2">
                  NghÄ©a / ngá»¯ cáº£nh (khÃ´ng báº¯t buá»™c)
                  <input
                    value={meaning}
                    onChange={(e) => setMeaning(e.target.value)}
                    className="studio-input mt-1 h-9 w-full text-sm"
                    placeholder="VÃ­ dá»¥: tiáº¿ng lÃ³ng..."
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
                      notify(`ÄÃ£ thÃªm "${result.text}" vÃ o tá»« Ä‘iá»ƒn cÃ¡ nhÃ¢n.`, 'ok');
                      setMeaning('');
                      run();
                    }
                  }}
                >
                  ThÃªm â€œ{draft.trim() || 'tá»« má»›i'}â€
                </Button>
              </div>
            )}
          </section>
        </aside>
      </div>
    </div>
  );
}

