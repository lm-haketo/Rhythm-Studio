import { useEffect, useMemo, useRef, useState } from 'react';
import { AlertTriangle, Plus, Search, Sparkles, Trash2 } from 'lucide-react';
import { matchesAnyViField } from '../../shared/utils/viSearch';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { EmptyState } from '../../components/ui/EmptyState';
import { useAdlibStore } from '../../state/useAdlibStore';
import { useProjectStore } from '../../state/useProjectStore';
import { useUiStore } from '../../state/useUiStore';
import { ADLIB_CATEGORY_LABEL, acceptAdlibSuggestion } from '../../engines/adlib';
import { getTicksPerBar, getTicksPerBeat } from '../../shared/timing';
import { uid } from '../../shared/unicode';
import type { AdlibCategory, AdlibEntry, AdlibTemplate } from '../../shared/types';

const CATEGORIES: AdlibCategory[] = [
  'hype',
  'echo',
  'response',
  'emphasis',
  'background',
  'atmospheric',
  'breath_pause',
];

const COLORS: Record<AdlibCategory, string> = {
  hype: 'border-line text-ink',
  echo: 'border-line text-ink',
  response: 'border-line text-ink',
  emphasis: 'border-line text-ink',
  background: 'border-line text-ink-2',
  atmospheric: 'border-line text-ink',
  breath_pause: 'border-line border-dashed text-ink-2',
};

const COLOR_STYLE: Record<AdlibCategory, { color: string; borderColor: string }> = {
  hype: { color: 'var(--adlib-hype)', borderColor: 'var(--adlib-hype)' },
  echo: { color: 'var(--adlib-echo)', borderColor: 'var(--adlib-echo)' },
  response: { color: 'var(--adlib-response)', borderColor: 'var(--adlib-response)' },
  emphasis: { color: 'var(--adlib-emphasis)', borderColor: 'var(--adlib-emphasis)' },
  background: { color: 'var(--adlib-background)', borderColor: 'var(--adlib-background)' },
  atmospheric: { color: 'var(--adlib-atmospheric)', borderColor: 'var(--adlib-atmospheric)' },
  breath_pause: { color: 'var(--adlib-breath-pause)', borderColor: 'var(--adlib-breath-pause)' },
};

const STARTER_ADLIB_PACKS: Array<{ text: string; category: AdlibCategory }> = [
  { text: 'Ey!', category: 'hype' },
  { text: 'Yeah!', category: 'hype' },
  { text: 'Skrrt!', category: 'hype' },
  { text: 'Real talk!', category: 'emphasis' },
  { text: 'Nghe nè!', category: 'response' },
  { text: 'Chất!', category: 'emphasis' },
  { text: 'Uh-huh!', category: 'background' },
  { text: 'Brr!', category: 'atmospheric' },
  { text: 'Đúng rồi!', category: 'response' },
  { text: '(Thở)', category: 'breath_pause' },
];

const DENSITY_THRESHOLD: Record<'minimal' | 'balanced' | 'energetic', number> = {
  minimal: 0.75,
  balanced: 1.5,
  energetic: 2.5,
};

export function AdlibStudioPage() {
  const project = useProjectStore((s) => s.getActiveProject());
  const setView = useUiStore((s) => s.setView);
  const library = useAdlibStore((s) => s.library);
  const suggestions = useAdlibStore((s) => s.suggestions);
  const density = useAdlibStore((s) => s.densityPreset);
  const setDensity = useAdlibStore((s) => s.setDensityPreset);
  const compute = useAdlibStore((s) => s.computeSuggestions);
  const dismiss = useAdlibStore((s) => s.dismissSuggestion);
  const addEntry = useAdlibStore((s) => s.addAdlibToProject);
  const removeEntry = useAdlibStore((s) => s.removeAdlibFromProject);
  const saveTemplate = useAdlibStore((s) => s.saveTemplate);

  const [filter, setFilter] = useState<AdlibCategory | 'all'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [newText, setNewText] = useState('');
  const [newCategory, setNewCategory] = useState<AdlibCategory>('hype');
  const [targetLineId, setTargetLineId] = useState<string>('');
  const [message, setMessage] = useState('');
  const [lastInsertedPack, setLastInsertedPack] = useState<string | null>(null);
  const insertTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (insertTimerRef.current !== null) {
        window.clearTimeout(insertTimerRef.current);
      }
    };
  }, []);

  const allLines = useMemo(() => {
    if (!project) return [];
    return project.sections.flatMap((sec) =>
      sec.lines.map((line) => ({ sectionId: sec.id, sectionTitle: sec.title, line })),
    );
  }, [project]);

  const effectiveTargetLineId = useMemo(() => {
    if (targetLineId && allLines.some((item) => item.line.id === targetLineId)) {
      return targetLineId;
    }
    return allLines[0]?.line.id ?? '';
  }, [targetLineId, allLines]);

  const entries = project?.adlibs ?? [];
  const totalBars = Math.max(1, allLines.length);
  const adlibsPerBar = entries.length / totalBars;
  const densityLimit = DENSITY_THRESHOLD[density];
  const isOvercrowded = adlibsPerBar > densityLimit;
  const lineLookup = useMemo(() => {
    const map = new Map<string, string>();
    if (!project) return map;
    for (const sec of project.sections) {
      for (const line of sec.lines) {
        map.set(line.id, line.text);
      }
    }
    return map;
  }, [project]);

  const visibleEntries = useMemo(
    () =>
      entries
        .filter(
          (a) =>
            (filter === 'all' || a.category === filter) &&
            matchesAnyViField([a.text, lineLookup.get(a.lineId)], searchQuery),
        )
        .slice()
        .sort((a, b) => a.startTick - b.startTick),
    [entries, filter, lineLookup, searchQuery],
  );

  if (!project) {
    return (
      <div className="mx-auto max-w-2xl p-6 sm:p-10">
        <EmptyState
          title="Chưa có dự án nào đang mở"
          description="Mở hoặc tạo một dự án viết lời để gợi ý và sắp xếp adlib theo nhịp bar/beat."
          action={
            <Button variant="primary" onClick={() => setView('projects')}>
              Đi tới Dự án của tôi
            </Button>
          }
        />
      </div>
    );
  }

  const ticksPerBar = getTicksPerBar(project.beatGrid.timeSignature);
  const ticksPerBeat = getTicksPerBeat(project.beatGrid.timeSignature);

  const accept = async (id: string) => {
    const suggestion = suggestions.find((s) => s.id === id);
    if (!suggestion) return;
    await addEntry(acceptAdlibSuggestion(suggestion, project.id));
    dismiss(id);
  };

  const addQuickAdlib = async (text: string, category: AdlibCategory) => {
    const target =
      allLines.find((item) => item.line.id === effectiveTargetLineId) ?? allLines[0];
    if (!target) {
      setMessage('Hãy thêm section và dòng rap trước khi đặt adlib.');
      return;
    }
    const now = Date.now();
    const entry: AdlibEntry = {
      id: uid('adlib'),
      projectId: project.id,
      sectionId: target.sectionId,
      lineId: target.line.id,
      text,
      category,
      relativePosition: 'after',
      startTick: Math.round(target.line.barStart * ticksPerBar) + ticksPerBar,
      durationTicks: 24,
      followLine: true,
      intensity: 1,
      source: 'manual',
      createdAt: now,
      updatedAt: now,
    };
    await addEntry(entry);
    if (insertTimerRef.current !== null) {
      window.clearTimeout(insertTimerRef.current);
    }
    setLastInsertedPack(text);
    setMessage(`Đã thêm "${text}" vào bar ${target.line.barStart + 1}.`);
    insertTimerRef.current = window.setTimeout(() => {
      setLastInsertedPack((prev) => (prev === text ? null : prev));
      insertTimerRef.current = null;
    }, 1200);
  };

  const addManual = async () => {
    const text = newText.trim();
    if (!text) return;
    await addQuickAdlib(text, newCategory);
    setNewText('');
  };

  const saveAsTemplate = async (entry: AdlibEntry) => {
    const template: AdlibTemplate = {
      id: uid('adlib_tpl'),
      text: entry.text,
      category: entry.category,
      language: /\p{Script=Latin}/u.test(entry.text) ? 'vi' : 'symbol',
      defaultPosition: entry.relativePosition,
      tags: ['cá nhân'],
      isBuiltIn: false,
      usageCount: 0,
      createdAt: Date.now(),
    };
    await saveTemplate(template);
    setMessage('Đã lưu vào thư viện cá nhân.');
  };

  return (
    <div className="mx-auto max-w-6xl space-y-4 p-3.5 sm:space-y-5 sm:p-6">
      <header className="flex flex-wrap items-end justify-between gap-3 border-b border-line pb-3 sm:pb-4">
        <div>
          <p className="font-mono text-[11px] font-medium uppercase tracking-[0.14em] text-ink-3">
            Adlib Studio · {project.title}
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-ink">Adlib Studio</h1>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="text-xs text-ink-3">Mật độ:</span>
          <div className="flex items-center gap-1 rounded-full border border-line bg-panel p-0.5 text-xs">
            {(
              [
                ['minimal', 'Tối giản'],
                ['balanced', 'Cân bằng'],
                ['energetic', 'Năng lượng'],
              ] as const
            ).map(([val, label]) => (
              <button
                key={val}
                type="button"
                aria-pressed={density === val}
                onClick={() => setDensity(val)}
                className={`rounded-full px-2.5 py-1 transition-colors ${
                  density === val ? 'bg-elevated font-medium text-ink' : 'text-ink-3 hover:text-ink-2'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
          <Button size="sm" variant="primary" onClick={() => compute(project)}>
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            Phân tích gợi ý
          </Button>
        </div>
      </header>

      {/* Density Meter Bar */}
      <div className="rounded-xl border border-line bg-panel px-3.5 py-2.5 sm:px-4 sm:py-3">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2">
            <span
              className={`h-2 w-2 rounded-full transition-colors duration-150 ${
                isOvercrowded ? 'bg-amber-400' : 'bg-ok'
              }`}
              aria-hidden="true"
            />
            <span className="font-medium text-ink">Mật độ adlib</span>
            <span className="font-mono tabular-nums text-ink-3">
              {adlibsPerBar.toFixed(2)} / {densityLimit.toFixed(2)} adlib/bar
            </span>
          </div>
          <span className="font-mono text-[11px] tabular-nums text-ink-3">
            {entries.length} cue · {totalBars} bar
          </span>
        </div>
        <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-well">
          <div
            className={`h-full rounded-full transition-[width,background-color] duration-150 motion-reduce:transition-none ${
              isOvercrowded ? 'bg-amber-400' : 'bg-ok'
            }`}
            style={{
              width: `${Math.min(100, Math.round((adlibsPerBar / Math.max(0.1, densityLimit)) * 100))}%`,
            }}
          />
        </div>
      </div>

      {isOvercrowded && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-xs text-amber-900 dark:border-amber-400/40 dark:bg-amber-400/10 dark:text-amber-200"
        >
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-300" aria-hidden="true" />
          <div>
            <p className="font-semibold">
              Cảnh báo mật độ dày ({adlibsPerBar.toFixed(1)} adlib/bar · ngưỡng {densityLimit}/bar)
            </p>
            <p className="mt-0.5 text-amber-800/90 dark:text-amber-200/80">
              Quá nhiều adlib có thể lấn vocal chính. Hãy cân nhắc giữ khoảng thở hoặc chuyển sang chế độ Năng lượng nếu muốn giữ dày.
            </p>
          </div>
        </div>
      )}

      <div className="grid gap-4 sm:gap-5 xl:grid-cols-[minmax(0,1fr)_320px]">
        <section className="min-w-0 space-y-4">
          {/* Chip lọc 7 nhóm với LED dot indicator */}
          <div
            className="flex flex-nowrap gap-1.5 overflow-x-auto no-scrollbar pb-0.5 sm:flex-wrap sm:overflow-visible sm:pb-0"
            role="group"
            aria-label="Lọc loại adlib"
          >
            <button
              type="button"
              aria-pressed={filter === 'all'}
              className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-xs transition-all duration-150 motion-reduce:transition-none ${
                filter === 'all'
                  ? 'bg-ink font-medium text-canvas shadow-sm'
                  : 'border border-line bg-panel text-ink-2 hover:border-ink-3 hover:text-ink'
              }`}
              onClick={() => setFilter('all')}
            >
              Tất cả ({entries.length})
            </button>
            {CATEGORIES.map((c) => (
              <button
                key={c}
                type="button"
                aria-pressed={filter === c}
                className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-xs transition-all duration-150 motion-reduce:transition-none ${
                  filter === c
                    ? 'bg-elevated font-medium text-ink ring-1 ring-line'
                    : 'border border-line bg-panel text-ink-3 hover:border-ink-3 hover:text-ink-2'
                }`}
                onClick={() => setFilter(c)}
              >
                <span
                  className="h-2 w-2 shrink-0 rounded-full"
                  style={{ backgroundColor: COLOR_STYLE[c].color }}
                  aria-hidden="true"
                />
                {ADLIB_CATEGORY_LABEL[c]}
              </button>
            ))}
          </div>

          {/* Gợi ý cục bộ kèm lý do */}
          <div className="rounded-2xl border border-line bg-panel p-3.5 sm:p-4">
            <h2 className="mb-2.5 text-sm font-semibold text-ink">Gợi ý theo nội dung lyrics</h2>
            {suggestions.length ? (
              <ul className="space-y-2">
                {suggestions.map((s) => (
                  <li
                    key={s.id}
                    className="flex flex-wrap items-start gap-3 rounded-xl border border-line bg-well p-3"
                  >
                    <Badge className={COLORS[s.category]}>
                      {ADLIB_CATEGORY_LABEL[s.category]}
                    </Badge>
                    <div className="min-w-[160px] flex-1">
                      <p className="text-sm font-semibold text-ink">{s.suggestedText}</p>
                      <p className="mt-1 text-xs text-ink-2">{s.reason}</p>
                      <p className="mt-1 font-mono text-[10px] text-ink-3">
                        {s.relativePosition} · bar {Math.floor(s.startTick / ticksPerBar) + 1} ·{' '}
                        {Math.round(s.confidence * 100)}%
                      </p>
                    </div>
                    <div className="flex gap-1.5">
                      <Button size="sm" onClick={() => void accept(s.id)}>
                        Đưa vào timeline
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        aria-label="Bỏ qua gợi ý"
                        onClick={() => dismiss(s.id)}
                      >
                        Bỏ qua
                      </Button>
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-xs text-ink-3">
                Bấm “Phân tích gợi ý” để quét dấu câu, từ khóa nhấn và nhịp nghỉ trong bài viết.
              </p>
            )}
          </div>

          {/* Adlib Timeline đối chiếu trực tiếp câu rap */}
          <div className="overflow-hidden rounded-2xl border border-line bg-panel">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-4 py-3">
              <h2 className="text-sm font-semibold text-ink">Adlib Timeline</h2>
              <div className="flex items-center gap-2">
                <div className="flex items-center gap-1.5 rounded-lg border border-line bg-well px-2.5 py-1">
                  <Search className="h-3.5 w-3.5 text-ink-3" aria-hidden="true" />
                  <input
                    type="search"
                    aria-label="Tìm adlib hoặc câu rap"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Tìm adlib…"
                    className="w-32 bg-transparent text-xs text-ink outline-none placeholder:text-ink-3 sm:w-40"
                  />
                </div>
                <span className="font-mono text-xs text-ink-3">
                  {entries.length} cue · PPQ 96
                </span>
              </div>
            </div>
            {visibleEntries.length ? (
              <div className="divide-y divide-line">
                {visibleEntries.map((entry) => {
                  const refLine = lineLookup.get(entry.lineId);
                  return (
                    <div key={entry.id} className="space-y-1.5 px-3.5 py-3 sm:px-4">
                      {refLine && (
                        <p className="truncate font-mono text-[11px] text-ink-3">
                          Câu rap: “{refLine}”
                        </p>
                      )}
                      <div className="grid grid-cols-[44px_minmax(0,1fr)] items-center gap-2 text-sm sm:grid-cols-[56px_minmax(0,1fr)_110px_auto]">
                        <span className="font-mono text-xs tabular-nums text-ink-3">
                          {Math.floor(entry.startTick / ticksPerBar) + 1}.
                          {Math.floor((entry.startTick % ticksPerBar) / ticksPerBeat) + 1}
                        </span>
                        <input
                          aria-label="Nội dung adlib"
                          className="studio-input min-w-0 bg-well px-2.5 py-1 text-sm text-ink outline-none"
                          value={entry.text}
                          onChange={(e) =>
                            void useAdlibStore
                              .getState()
                              .updateAdlibInProject(entry.id, { text: e.target.value })
                          }
                        />
                        <div className="col-span-2 flex items-center justify-between gap-2 sm:contents">
                          <select
                            aria-label="Loại adlib"
                            className={`rounded-lg border bg-elevated px-2 py-1 text-[11px] ${COLORS[entry.category]}`}
                            value={entry.category}
                            onChange={(e) =>
                              void useAdlibStore.getState().updateAdlibInProject(entry.id, {
                                category: e.target.value as AdlibCategory,
                              })
                            }
                          >
                            {CATEGORIES.map((c) => (
                              <option key={c} value={c}>
                                {ADLIB_CATEGORY_LABEL[c]}
                              </option>
                            ))}
                          </select>
                          <div className="flex shrink-0 gap-1">
                            <Button
                              size="sm"
                              variant="ghost"
                              aria-label="Lưu mẫu vào thư viện"
                              onClick={() => void saveAsTemplate(entry)}
                            >
                              Lưu mẫu
                            </Button>
                            <Button
                              size="icon"
                              variant="ghost"
                              aria-label="Xóa adlib"
                              onClick={() => void removeEntry(entry.id)}
                            >
                              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                            </Button>
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <p className="p-6 text-center text-xs text-ink-3">
                Timeline đang trống. Thêm adlib thủ công bên phải hoặc áp dụng gợi ý ở trên.
              </p>
            )}
          </div>
        </section>

        <aside className="min-w-0 self-start divide-y divide-line overflow-hidden rounded-2xl border border-line bg-panel">
          <section className="p-3.5 sm:p-4">
            <h2 className="mb-1.5 text-sm font-semibold text-ink">Bộ Adlib Khởi Đầu (1-click)</h2>
            <p className="mb-2.5 text-[11px] text-ink-3">
              Bấm để chèn nhanh vào bar đang chọn:
            </p>
            <div className="flex flex-nowrap gap-1.5 overflow-x-auto no-scrollbar pb-0.5 sm:flex-wrap sm:overflow-visible sm:pb-0">
              {STARTER_ADLIB_PACKS.map((pack) => {
                const isInserted = lastInsertedPack === pack.text;
                return (
                  <button
                    key={pack.text}
                    type="button"
                    onClick={() => void addQuickAdlib(pack.text, pack.category)}
                    style={COLOR_STYLE[pack.category]}
                    className={`inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full border px-2.5 py-1 text-xs font-medium transition-all duration-150 active:scale-95 motion-reduce:transition-none ${
                      isInserted ? 'bg-elevated ring-1 ring-ok/60' : 'bg-well hover:bg-elevated'
                    } ${COLORS[pack.category]}`}
                  >
                    <span
                      className="h-1.5 w-1.5 shrink-0 rounded-full"
                      style={{ backgroundColor: COLOR_STYLE[pack.category].color }}
                      aria-hidden="true"
                    />
                    {isInserted ? `✓ ${pack.text}` : pack.text}
                  </button>
                );
              })}
            </div>
          </section>

          <section className="p-3.5 sm:p-4">
            <h2 className="mb-3 text-sm font-semibold text-ink">Thêm thủ công</h2>
            {allLines.length > 0 && (
              <label className="mb-2.5 block text-xs text-ink-2">
                Đặt tại bar
                <select
                  className="studio-input mt-1 h-9 w-full px-2 text-xs"
                  value={effectiveTargetLineId}
                  onChange={(e) => setTargetLineId(e.target.value)}
                >
                  {allLines.map((item) => (
                    <option key={item.line.id} value={item.line.id}>
                      [{item.sectionTitle}] Bar {item.line.barStart + 1}: {item.line.text.slice(0, 24) || '…'}
                    </option>
                  ))}
                </select>
              </label>
            )}
            <label className="mb-2.5 block text-xs text-ink-2">
              Nội dung
              <input
                className="studio-input mt-1 h-9 w-full px-2.5 text-sm"
                value={newText}
                onChange={(e) => setNewText(e.target.value)}
                placeholder="vd: Đúng rồi!"
              />
            </label>
            <label className="mb-3 block text-xs text-ink-2">
              Loại
              <select
                className="studio-input mt-1 h-9 w-full px-2 text-xs"
                value={newCategory}
                onChange={(e) => setNewCategory(e.target.value as AdlibCategory)}
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {ADLIB_CATEGORY_LABEL[c]}
                  </option>
                ))}
              </select>
            </label>
            <Button size="sm" variant="secondary" className="w-full" onClick={() => void addManual()}>
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              Thêm adlib
            </Button>
            {message && (
              <p role="status" className="mt-2 text-xs text-ok">
                {message}
              </p>
            )}
          </section>

          <section className="p-4">
            <h2 className="mb-2.5 text-sm font-semibold text-ink">Thư viện cá nhân</h2>
            {library
              .filter((x) => !x.isBuiltIn)
              .slice(0, 8)
              .map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className="mb-1.5 flex w-full items-center justify-between rounded-lg border border-line bg-well px-2.5 py-1.5 text-left text-xs hover:bg-elevated"
                  onClick={() => {
                    setNewText(item.text);
                    setNewCategory(item.category);
                  }}
                >
                  <span className="text-ink">{item.text}</span>
                  <span className="text-ink-3">{ADLIB_CATEGORY_LABEL[item.category]}</span>
                </button>
              ))}
            {!library.some((x) => !x.isBuiltIn) && (
              <p className="text-xs text-ink-3">Lưu cue từ Timeline để tạo thư viện riêng.</p>
            )}
          </section>
        </aside>
      </div>
    </div>
  );
}

