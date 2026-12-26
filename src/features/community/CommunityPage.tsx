import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Copy,
  Download,
  ExternalLink,
  Globe,
  Loader2,
  Maximize2,
  Mic2,
  Minus,
  Music2,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  User,
  Volume2,
  WifiOff,
  X,
} from 'lucide-react';
import { Button, EmptyState } from '../../components/ui';
import { playChordPreview, transposeKeySignature } from '../../engines/chord';
import {
  createDefaultStoryBeats,
  DIALECT_LABEL,
  SECTION_LABEL,
} from '../../shared/defaults';
import {
  SCHEMA_VERSION,
  type ProjectRecord,
  type PublicProjectRecord,
} from '../../shared/types/project';
import { uid } from '../../shared/unicode';
import { matchesAnyViField } from '../../shared/utils/viSearch';
import { useProjectStore } from '../../state/useProjectStore';
import { useUiStore } from '../../state/useUiStore';
import { projectsRepo } from '../../storage/repos';
import { ChordDiagram } from '../chord-studio/ChordDiagram';
import { ChordInlineText, transposeSections } from '../workspace/ChordInlineText';
import { TeleprompterModal } from '../workspace/TeleprompterModal';

interface CommunityHashRoute {
  id: string | null;
  author: string | null;
}

function readCommunityRouteFromHash(): CommunityHashRoute {
  if (typeof window === 'undefined') return { id: null, author: null };
  const hash = window.location.hash;
  const qIndex = hash.indexOf('?');
  if (qIndex === -1) return { id: null, author: null };
  const params = new URLSearchParams(hash.slice(qIndex + 1));
  const id = params.get('id')?.trim() || null;
  const author = params.get('author')?.trim() || null;
  return { id, author };
}

function formatUpdatedTimestamp(ts: number): string {
  const d = new Date(ts);
  const datePart = d.toLocaleDateString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: '2-digit',
  });
  const timePart = d.toLocaleTimeString('vi-VN', {
    hour: '2-digit',
    minute: '2-digit',
  });
  return `${datePart} · ${timePart}`;
}

function formatSemitoneDelta(delta: number): string {
  if (delta === 0) return 'Gốc';
  return delta > 0 ? `+${delta}` : `${delta}`;
}

export function CommunityPage() {
  const setView = useUiStore((s) => s.setView);
  const showToast = useUiStore((s) => s.showToast);

  const initialRoute = readCommunityRouteFromHash();
  const [selectedId, setSelectedId] = useState<string | null>(initialRoute.id);
  const [selectedAuthor, setSelectedAuthor] = useState<string | null>(
    initialRoute.id ? null : initialRoute.author,
  );

  // Community list state
  const [items, setItems] = useState<PublicProjectRecord[]>([]);
  const [listLoading, setListLoading] = useState(false);
  const [listError, setListError] = useState<string | null>(null);
  const [hasLoadedList, setHasLoadedList] = useState(false);

  // Author profile state
  const [authorItems, setAuthorItems] = useState<PublicProjectRecord[]>([]);
  const [authorLoading, setAuthorLoading] = useState(false);
  const [authorError, setAuthorError] = useState<string | null>(null);

  // Public song detail state
  const [detailItem, setDetailItem] = useState<PublicProjectRecord | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState<string | null>(null);

  // Interactive Public Song Page states
  const [semitoneDelta, setSemitoneDelta] = useState(0);
  const [inspectedChord, setInspectedChord] = useState<string | null>(null);
  const [teleprompterOpen, setTeleprompterOpen] = useState(false);

  const [query, setQuery] = useState('');
  const [cloning, setCloning] = useState(false);

  // Lắng nghe thay đổi hash (?id=... hoặc ?author=...)
  useEffect(() => {
    const onHashChange = () => {
      const next = readCommunityRouteFromHash();
      setSelectedId(next.id);
      setSelectedAuthor(next.id ? null : next.author);
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  // Reset transpose, chord diagram, and stage mode when switching songs
  useEffect(() => {
    setSemitoneDelta(0);
    setInspectedChord(null);
    setTeleprompterOpen(false);
  }, [selectedId]);

  const fetchList = useCallback(async () => {
    setListLoading(true);
    setListError(null);
    try {
      const { listPublicProjects } = await import('../../firebase/sync');
      const data = await listPublicProjects(30);
      setItems(data);
      setHasLoadedList(true);
    } catch (err) {
      setListError(
        err instanceof Error
          ? err.message
          : 'Không thể kết nối Cloud DB. Kiểm tra kết nối mạng và thử lại.',
      );
    } finally {
      setListLoading(false);
    }
  }, []);

  // Chỉ tải danh sách công khai khi ở List Mode và chưa tải
  useEffect(() => {
    if (!selectedId && !selectedAuthor && !hasLoadedList && !listLoading) {
      void fetchList();
    }
  }, [selectedId, selectedAuthor, hasLoadedList, listLoading, fetchList]);

  // Tải danh sách bài hát công khai của tác giả khi có selectedAuthor
  useEffect(() => {
    if (!selectedAuthor || selectedId) {
      setAuthorError(null);
      setAuthorLoading(false);
      return;
    }

    let cancelled = false;
    setAuthorLoading(true);
    setAuthorError(null);

    void (async () => {
      try {
        const { listPublicProjectsByOwner } = await import('../../firebase/sync');
        const data = await listPublicProjectsByOwner(selectedAuthor, 30);
        if (cancelled) return;
        setAuthorItems(data);
      } catch (err) {
        if (cancelled) return;
        setAuthorItems([]);
        setAuthorError(
          err instanceof Error
            ? err.message
            : 'Không thể tải danh sách bài hát của tác giả này.',
        );
      } finally {
        if (!cancelled) setAuthorLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [selectedAuthor, selectedId]);

  // Tải chi tiết khi có selectedId
  useEffect(() => {
    if (!selectedId) {
      setDetailItem(null);
      setDetailError(null);
      setDetailLoading(false);
      return;
    }

    const cached =
      items.find((p) => p.id === selectedId) ??
      authorItems.find((p) => p.id === selectedId);
    if (cached) {
      setDetailItem(cached);
      setDetailError(null);
      setDetailLoading(false);
      return;
    }

    let cancelled = false;
    setDetailLoading(true);
    setDetailError(null);

    void (async () => {
      try {
        const { getPublicProject } = await import('../../firebase/sync');
        const found = await getPublicProject(selectedId);
        if (cancelled) return;
        if (!found) {
          setDetailItem(null);
          setDetailError('Không tìm thấy dự án công khai này hoặc tác giả đã chuyển về Riêng tư.');
        } else {
          setDetailItem(found);
        }
      } catch (err) {
        if (cancelled) return;
        setDetailItem(null);
        setDetailError(
          err instanceof Error
            ? err.message
            : 'Không thể tải dự án từ Cloud DB. Vui lòng kiểm tra mạng.',
        );
      } finally {
        if (!cancelled) setDetailLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [selectedId, items, authorItems]);

  const filtered = useMemo(
    () =>
      items.filter((p) =>
        matchesAnyViField(
          [p.title, p.ownerName, p.theme, p.mood, p.musicalKey ?? ''],
          query,
        ),
      ),
    [items, query],
  );

  const transposedSections = useMemo(
    () => (detailItem ? transposeSections(detailItem.sections, semitoneDelta) : []),
    [detailItem, semitoneDelta],
  );

  const transposedKey = useMemo(() => {
    if (!detailItem?.musicalKey) return undefined;
    return semitoneDelta === 0
      ? detailItem.musicalKey
      : transposeKeySignature(detailItem.musicalKey, semitoneDelta);
  }, [detailItem?.musicalKey, semitoneDelta]);

  const openDetail = (item: PublicProjectRecord) => {
    if (typeof window !== 'undefined') {
      window.history.replaceState(null, '', `#/community?id=${encodeURIComponent(item.id)}`);
    }
    setDetailItem(item);
    setSelectedAuthor(null);
    setSelectedId(item.id);
  };

  const openAuthor = (ownerUid: string) => {
    if (!ownerUid) return;
    if (typeof window !== 'undefined') {
      window.history.replaceState(
        null,
        '',
        `#/community?author=${encodeURIComponent(ownerUid)}`,
      );
    }
    setSelectedId(null);
    setDetailItem(null);
    setDetailError(null);
    setSelectedAuthor(ownerUid);
  };

  const handleBackToCommunity = () => {
    if (typeof window !== 'undefined') {
      window.history.replaceState(null, '', '#/community');
    }
    setSelectedId(null);
    setSelectedAuthor(null);
    setDetailItem(null);
    setDetailError(null);
  };

  const handleCopyLink = async (item: PublicProjectRecord) => {
    const url = `${window.location.origin}${window.location.pathname}#/community?id=${encodeURIComponent(item.id)}`;
    try {
      await navigator.clipboard.writeText(url);
      showToast('Đã sao chép liên kết dự án công khai.', 'ok');
    } catch {
      showToast('Không thể sao chép tự động. Hãy sao chép URL trên thanh địa chỉ.', 'warn');
    }
  };

  const handleCloneToLocal = async (item: PublicProjectRecord) => {
    if (cloning) return;
    setCloning(true);
    try {
      const now = Date.now();
      const copyId = uid('prj');
      const cloned: ProjectRecord = {
        id: copyId,
        schemaVersion: SCHEMA_VERSION,
        title: `${item.title} (bản sao)`,
        theme: item.theme,
        mood: item.mood,
        dialect: item.dialect,
        createdAt: now,
        updatedAt: now,
        beatGrid: structuredClone(item.beatGrid),
        ...(item.musicalKey ? { musicalKey: item.musicalKey } : {}),
        ...(item.demoUrl ? { demoUrl: item.demoUrl } : {}),
        storyEnabled: false,
        storyBeats: createDefaultStoryBeats(),
        sections: structuredClone(item.sections),
        flowSessions: [],
        adlibs: item.adlibs.map((a) => ({
          ...structuredClone(a),
          id: uid('adl'),
          projectId: copyId,
        })),
        notes: item.notes,
        isPublic: false,
      };
      await projectsRepo.put(cloned);
      await useProjectStore.getState().hydrate();
      await useProjectStore.getState().selectProject(cloned.id);
      setView('workspace');
      showToast(`Đã lưu bản sao "${cloned.title}" về máy.`, 'ok');
    } catch {
      showToast('Không thể lưu bản sao về máy. Vui lòng thử lại.', 'danger');
    } finally {
      setCloning(false);
    }
  };

  const handleChordClickInLine = (e: React.MouseEvent<HTMLElement>) => {
    const target = (e.target as HTMLElement | null)?.closest<HTMLElement>('[data-chord]');
    const ch = target?.dataset.chord;
    if (ch) {
      setInspectedChord(ch);
      playChordPreview(ch);
    }
  };

  // ── PUBLIC SONG PAGE (DETAIL MODE) ─────────────────────────────────────────
  if (selectedId) {
    if (detailLoading) {
      return (
        <div className="mx-auto max-w-4xl p-3.5 sm:p-6">
          <div className="flex min-h-[260px] flex-col items-center justify-center gap-2.5 rounded-xl border border-line bg-panel p-8 text-xs text-ink-2">
            <Loader2 className="h-5 w-5 animate-spin text-beat" aria-hidden="true" />
            <span>Đang tải bản thảo công khai...</span>
          </div>
        </div>
      );
    }

    if (detailError || !detailItem) {
      return (
        <div className="mx-auto max-w-4xl space-y-4 p-3.5 sm:p-6">
          <Button variant="ghost" size="sm" onClick={handleBackToCommunity}>
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Quay lại
          </Button>
          <EmptyState
            icon={<WifiOff className="h-6 w-6" aria-hidden="true" />}
            title="Không thể mở dự án"
            description={detailError ?? 'Dự án không tồn tại hoặc đã bị gỡ khỏi danh sách công khai.'}
            action={
              <Button variant="primary" onClick={handleBackToCommunity}>
                Về danh sách Cộng đồng
              </Button>
            }
          />
        </div>
      );
    }

    const totalLines = detailItem.sections.reduce((acc, s) => acc + s.lines.length, 0);
    const dialectLabel = DIALECT_LABEL[detailItem.dialect];
    const hasValidDemoUrl = Boolean(
      detailItem.demoUrl && detailItem.demoUrl.startsWith('https://'),
    );

    return (
      <div className="mx-auto max-w-4xl space-y-4 p-3.5 sm:space-y-5 sm:p-6">
        {/* Top Action Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-3.5">
          <Button variant="ghost" size="sm" onClick={handleBackToCommunity}>
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Quay lại
          </Button>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setTeleprompterOpen(true)}
            >
              <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
              Sân khấu
            </Button>
            {hasValidDemoUrl && (
              <a
                href={detailItem.demoUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-lg border border-beat/40 bg-beat/10 px-3 py-1.5 text-xs font-medium text-beat transition-colors hover:bg-beat/20"
              >
                <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                Nghe bản demo
              </a>
            )}
            <Button
              variant="secondary"
              size="sm"
              onClick={() => void handleCopyLink(detailItem)}
            >
              <Copy className="h-3.5 w-3.5" aria-hidden="true" />
              Sao chép link
            </Button>
            <Button
              variant="primary"
              size="sm"
              disabled={cloning}
              onClick={() => void handleCloneToLocal(detailItem)}
            >
              {cloning ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              Lưu bản sao về máy
            </Button>
          </div>
        </div>

        {/* Manuscript Header */}
        <section className="rounded-xl border border-line bg-panel p-4 sm:p-5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/35 bg-emerald-500/10 px-2.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-emerald-400">
              <Globe className="h-3 w-3" aria-hidden="true" />
              Công khai · Chỉ đọc
            </span>
            <button
              type="button"
              onClick={() => openAuthor(detailItem.ownerUid)}
              className="inline-flex items-center gap-1 rounded-full border border-line bg-well px-2.5 py-0.5 text-xs font-medium text-ink-2 transition-colors hover:border-beat/50 hover:text-beat"
              title={`Xem tất cả bài hát của ${detailItem.ownerName}`}
            >
              <User className="h-3 w-3 text-ink-3" aria-hidden="true" />
              {detailItem.ownerName}
            </button>
          </div>

          <h1 className="mt-2.5 break-words text-2xl font-bold tracking-tight text-ink">
            {detailItem.title}
          </h1>

          {detailItem.theme && (
            <p className="mt-1 text-sm text-ink-2">{detailItem.theme}</p>
          )}

          <div className="mt-3.5 flex flex-wrap items-center gap-2 font-mono text-xs tabular-nums text-ink-2">
            <span className="rounded border border-line bg-well px-2 py-1">
              {detailItem.beatGrid.bpm} BPM · {detailItem.beatGrid.timeSignature.numerator}/
              {detailItem.beatGrid.timeSignature.denominator}
            </span>
            {transposedKey && (
              <span className="inline-flex items-center gap-1 rounded border border-line bg-well px-2 py-1">
                <Music2 className="h-3 w-3 text-beat" aria-hidden="true" />
                {transposedKey}
                {semitoneDelta !== 0 && (
                  <span className="text-[10px] text-beat">
                    ({formatSemitoneDelta(semitoneDelta)})
                  </span>
                )}
              </span>
            )}
            <span className="rounded border border-line bg-well px-2 py-1">
              {dialectLabel}
            </span>
            {detailItem.mood && (
              <span className="rounded border border-line bg-well px-2 py-1">
                Tông: {detailItem.mood}
              </span>
            )}
            <span className="rounded border border-line bg-well px-2 py-1">
              {detailItem.sections.length} phần · {totalLines} dòng
            </span>
            <span className="inline-flex items-center gap-1 rounded border border-line bg-well px-2 py-1">
              <Mic2 className="h-3 w-3 text-ink-3" aria-hidden="true" />
              {detailItem.adlibs.length} adlib
            </span>
            <span className="ml-auto text-[11px] text-ink-3">
              Cập nhật {formatUpdatedTimestamp(detailItem.updatedAt)}
            </span>
          </div>

          {/* Live Transpose Bar */}
          <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-line/80 bg-well/60 px-3 py-2">
            <div className="flex items-center gap-2 text-xs text-ink-2">
              <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-ink-3">
                Đổi giọng trực tiếp
              </span>
              <span className="rounded border border-line bg-panel px-2 py-0.5 font-mono text-[11px] font-semibold tabular-nums text-ink">
                {formatSemitoneDelta(semitoneDelta)}
                {transposedKey ? ` · ${transposedKey}` : ''}
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              <Button
                variant="secondary"
                size="sm"
                aria-label="Hạ nửa cung (-1)"
                onClick={() => setSemitoneDelta((d) => Math.max(-11, d - 1))}
              >
                <Minus className="h-3.5 w-3.5" aria-hidden="true" />
                -1
              </Button>
              <Button
                variant="secondary"
                size="sm"
                aria-label="Tăng nửa cung (+1)"
                onClick={() => setSemitoneDelta((d) => Math.min(11, d + 1))}
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                +1
              </Button>
              <Button
                variant="ghost"
                size="sm"
                disabled={semitoneDelta === 0}
                onClick={() => setSemitoneDelta(0)}
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                Gốc
              </Button>
            </div>
          </div>

          {detailItem.notes && (
            <div className="mt-3.5 rounded-lg border border-line/80 bg-well/60 p-3 text-xs leading-relaxed text-ink-2">
              <p className="mb-1 font-mono text-[10px] font-semibold uppercase tracking-wider text-ink-3">
                Ghi chú tác giả
              </p>
              <p className="whitespace-pre-wrap">{detailItem.notes}</p>
            </div>
          )}
        </section>

        {/* Inline Chord Diagram Preview */}
        {inspectedChord && (
          <section className="rounded-xl border border-amber-500/35 bg-panel p-3.5 sm:p-4">
            <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="rounded-md border border-amber-500/40 bg-amber-500/15 px-2 py-0.5 font-mono text-xs font-semibold text-amber-700 dark:text-amber-200">
                  {inspectedChord}
                </span>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => playChordPreview(inspectedChord)}
                >
                  <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                  Nghe lại
                </Button>
              </div>
              <Button
                variant="ghost"
                size="sm"
                aria-label="Đóng sơ đồ hợp âm"
                onClick={() => setInspectedChord(null)}
              >
                <X className="h-4 w-4" aria-hidden="true" />
                Đóng
              </Button>
            </div>
            <div className="overflow-x-auto">
              <ChordDiagram chord={inspectedChord} compact />
            </div>
          </section>
        )}

        {/* Read-only Interactive Lyrics Manuscript */}
        <div
          className="space-y-3.5"
          onClick={handleChordClickInLine}
        >
          {transposedSections.length === 0 ? (
            <EmptyState
              icon={<Music2 className="h-6 w-6" aria-hidden="true" />}
              title="Bản thảo chưa có phần lời"
              description="Dự án này chưa có đoạn lời nào được lưu."
            />
          ) : (
            transposedSections.map((section) => (
              <article
                key={section.id}
                className="overflow-hidden rounded-xl border border-line bg-panel"
              >
                <div className="flex items-center justify-between gap-2 border-b border-line bg-well/60 px-4 py-2.5">
                  <div className="flex min-w-0 items-center gap-2">
                    <span className="rounded border border-beat/35 bg-beat/10 px-1.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-beat">
                      {SECTION_LABEL[section.type]}
                    </span>
                    <h2 className="truncate text-sm font-semibold text-ink">
                      {section.title}
                    </h2>
                  </div>
                  <span className="shrink-0 font-mono text-[11px] tabular-nums text-ink-3">
                    {section.lines.length} dòng
                  </span>
                </div>

                {section.notes && (
                  <div className="border-b border-line/60 bg-well/30 px-4 py-2 text-xs italic text-ink-2">
                    {section.notes}
                  </div>
                )}

                <div className="divide-y divide-line/50">
                  {section.lines.map((line, lineIdx) => {
                    const barNum = String(
                      Math.floor(line.barStart ?? lineIdx) + 1,
                    ).padStart(2, '0');
                    return (
                      <div
                        key={line.id}
                        className="grid grid-cols-[2.75rem_minmax(0,1fr)] items-baseline gap-2 px-4 py-2.5"
                      >
                        <span className="select-none font-mono text-[11px] tabular-nums text-ink-3">
                          B{barNum}
                        </span>
                        <div className="min-w-0">
                          <p className="whitespace-pre-wrap break-words text-[15px] leading-relaxed text-ink [&_[data-chord]]:cursor-pointer [&_[data-chord]]:transition-colors [&_[data-chord]]:hover:border-amber-400/70 [&_[data-chord]]:hover:bg-amber-500/25">
                            {line.text ? (
                              <ChordInlineText text={line.text} />
                            ) : (
                              <span className="italic text-ink-3">(dòng trống)</span>
                            )}
                          </p>
                          {line.notes && (
                            <p className="mt-0.5 text-xs text-ink-3">{line.notes}</p>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </article>
            ))
          )}
        </div>

        {teleprompterOpen && (
          <TeleprompterModal
            title={detailItem.title}
            beatGrid={detailItem.beatGrid}
            musicalKey={transposedKey}
            sections={transposedSections}
            sectionLabel={SECTION_LABEL}
            onClose={() => setTeleprompterOpen(false)}
          />
        )}
      </div>
    );
  }

  // ── PUBLIC AUTHOR PROFILE MODE ─────────────────────────────────────────────
  if (selectedAuthor) {
    const resolvedAuthorName =
      authorItems[0]?.ownerName ??
      items.find((p) => p.ownerUid === selectedAuthor)?.ownerName ??
      'Nghệ sĩ';

    return (
      <div className="mx-auto max-w-5xl space-y-4 p-3.5 sm:space-y-5 sm:p-6">
        <div className="flex flex-col justify-between gap-3 border-b border-line pb-4 sm:flex-row sm:items-end">
          <div className="min-w-0">
            <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-ink-3">
              Hồ sơ công khai · {authorItems.length} bài hát
            </p>
            <h1 className="mt-1 flex items-center gap-2 text-2xl font-bold tracking-tight text-ink">
              <User className="h-5 w-5 shrink-0 text-beat" aria-hidden="true" />
              <span className="truncate">{resolvedAuthorName}</span>
            </h1>
            <p className="mt-0.5 text-xs text-ink-2">
              Danh sách các bản thảo và bài hát được {resolvedAuthorName} chia sẻ công khai.
            </p>
          </div>
          <Button
            variant="secondary"
            size="sm"
            onClick={handleBackToCommunity}
            className="shrink-0 self-start sm:self-auto"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            Xem tất cả cộng đồng
          </Button>
        </div>

        {authorLoading ? (
          <div className="flex min-h-[220px] flex-col items-center justify-center gap-2.5 rounded-xl border border-line bg-panel p-8 text-xs text-ink-2">
            <Loader2 className="h-5 w-5 animate-spin text-beat" aria-hidden="true" />
            <span>Đang tải danh sách bài hát của tác giả...</span>
          </div>
        ) : authorError ? (
          <EmptyState
            icon={<WifiOff className="h-6 w-6" aria-hidden="true" />}
            title="Không thể tải hồ sơ tác giả"
            description={authorError}
            action={
              <Button variant="primary" onClick={handleBackToCommunity}>
                Xem tất cả cộng đồng
              </Button>
            }
          />
        ) : authorItems.length === 0 ? (
          <EmptyState
            icon={<Globe className="h-6 w-6" aria-hidden="true" />}
            title="Tác giả chưa có bài hát công khai"
            description="Tác giả này chưa chia sẻ bài hát nào ở chế độ Công khai."
            action={
              <Button variant="primary" onClick={handleBackToCommunity}>
                Xem tất cả cộng đồng
              </Button>
            }
          />
        ) : (
          <div className="divide-y divide-line overflow-hidden rounded-xl border border-line bg-panel">
            <div
              aria-hidden="true"
              className="hidden bg-well/65 px-4 py-2.5 font-mono text-[10px] font-semibold uppercase tracking-[0.1em] text-ink-3 sm:grid sm:grid-cols-[2.25rem_minmax(0,1.45fr)_minmax(0,1.35fr)_7.75rem_auto] sm:items-center sm:gap-3"
            >
              <span>#</span>
              <span>Tên bài & Chủ đề</span>
              <span>Thông số (BPM · Nhịp · Vùng · Giọng · Dòng)</span>
              <span>Cập nhật</span>
              <span className="text-right">Thao tác</span>
            </div>

            {authorItems.map((p, idx) => {
              const lineCount = p.sections.reduce((acc, s) => acc + s.lines.length, 0);
              const trackNum = String(idx + 1).padStart(2, '0');
              const dialectShort = DIALECT_LABEL[p.dialect].replace('Miền ', '');

              return (
                <div
                  key={p.id}
                  className="flex flex-col gap-2 px-3.5 py-3 transition-colors duration-150 hover:bg-hover/50 sm:grid sm:grid-cols-[2.25rem_minmax(0,1.45fr)_minmax(0,1.35fr)_7.75rem_auto] sm:items-center sm:gap-3 sm:px-4 sm:py-3.5"
                >
                  <span className="hidden font-mono text-xs tabular-nums text-ink-3 sm:inline">
                    {trackNum}
                  </span>

                  <div className="min-w-0">
                    <button
                      type="button"
                      onClick={() => openDetail(p)}
                      className="block w-full truncate text-left text-sm font-semibold text-ink transition-colors hover:text-beat"
                    >
                      {p.title}
                    </button>
                    {p.theme && (
                      <p className="mt-0.5 truncate text-xs text-ink-3">{p.theme}</p>
                    )}
                  </div>

                  <div className="flex items-center justify-between gap-2 font-mono text-[11px] tabular-nums text-ink-2 sm:block sm:truncate sm:text-xs">
                    <span className="truncate">
                      {p.beatGrid.bpm} BPM · {p.beatGrid.timeSignature.numerator}/
                      {p.beatGrid.timeSignature.denominator} · {dialectShort}
                      {p.musicalKey ? ` · ${p.musicalKey}` : ''} · {p.sections.length} phần /{' '}
                      {lineCount} dòng
                    </span>
                    <span className="shrink-0 text-[10px] text-ink-3 sm:hidden">
                      {formatUpdatedTimestamp(p.updatedAt)}
                    </span>
                  </div>

                  <div className="hidden font-mono text-[11px] tabular-nums text-ink-3 sm:block">
                    {formatUpdatedTimestamp(p.updatedAt)}
                  </div>

                  <div className="flex items-center justify-end gap-1.5 pt-0.5 sm:pt-0">
                    <Button
                      variant="primary"
                      size="sm"
                      className="shrink-0 whitespace-nowrap"
                      onClick={() => openDetail(p)}
                    >
                      Xem bài
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    );
  }

  // ── COMMUNITY LIST MODE ────────────────────────────────────────────────────
  return (
    <div className="mx-auto max-w-5xl space-y-4 p-3.5 sm:space-y-5 sm:p-6">
      <div className="flex flex-col justify-between gap-3 border-b border-line pb-4 sm:flex-row sm:items-end">
        <div className="min-w-0">
          <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-ink-3">
            Master Tape Ledger · {items.length} dự án công khai
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-ink">
            Dự án Công khai / Cộng đồng
          </h1>
          <p className="mt-0.5 text-xs text-ink-2">
            Khám phá các bài hát và bản thảo được cộng đồng chia sẻ công khai, đọc chi tiết hoặc lưu bản sao về máy.
          </p>
        </div>
        <Button
          variant="secondary"
          size="sm"
          disabled={listLoading}
          onClick={() => void fetchList()}
          className="shrink-0 self-start sm:self-auto"
        >
          <RefreshCw
            className={`h-3.5 w-3.5 ${listLoading ? 'animate-spin' : ''}`}
            aria-hidden="true"
          />
          Làm mới
        </Button>
      </div>

      <div className="relative">
        <Search
          className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-3"
          aria-hidden="true"
        />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Tìm theo tên bài, tác giả, chủ đề hoặc giọng bài..."
          aria-label="Tìm kiếm dự án công khai"
          className="studio-input py-2.5 pl-10"
        />
      </div>

      {listLoading && !hasLoadedList ? (
        <div className="flex min-h-[220px] flex-col items-center justify-center gap-2.5 rounded-xl border border-line bg-panel p-8 text-xs text-ink-2">
          <Loader2 className="h-5 w-5 animate-spin text-beat" aria-hidden="true" />
          <span>Đang tải danh sách dự án công khai từ Cloud DB...</span>
        </div>
      ) : listError ? (
        <EmptyState
          icon={<WifiOff className="h-6 w-6" aria-hidden="true" />}
          title="Không thể tải danh sách công khai"
          description={listError}
          action={
            <Button variant="primary" onClick={() => void fetchList()}>
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              Thử lại
            </Button>
          }
        />
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={<Globe className="h-6 w-6" aria-hidden="true" />}
          title={
            items.length === 0
              ? 'Chưa có dự án công khai nào'
              : 'Không tìm thấy dự án phù hợp'
          }
          description={
            items.length === 0
              ? 'Hãy bật chế độ Công khai (Public) trên dự án của bạn để chia sẻ với cộng đồng.'
              : 'Thử từ khóa tìm kiếm khác hoặc xóa bộ lọc.'
          }
        />
      ) : (
        <div className="divide-y divide-line overflow-hidden rounded-xl border border-line bg-panel">
          {/* Desktop / Tablet Master Tape Ledger Header */}
          <div
            aria-hidden="true"
            className="hidden bg-well/65 px-4 py-2.5 font-mono text-[10px] font-semibold uppercase tracking-[0.1em] text-ink-3 sm:grid sm:grid-cols-[2.25rem_minmax(0,1.45fr)_minmax(0,1.35fr)_7.75rem_auto] sm:items-center sm:gap-3"
          >
            <span>#</span>
            <span>Tên bài & Tác giả</span>
            <span>Thông số (BPM · Nhịp · Vùng · Giọng · Dòng)</span>
            <span>Cập nhật</span>
            <span className="text-right">Thao tác</span>
          </div>

          {filtered.map((p, idx) => {
            const lineCount = p.sections.reduce((acc, s) => acc + s.lines.length, 0);
            const trackNum = String(idx + 1).padStart(2, '0');
            const dialectShort = DIALECT_LABEL[p.dialect].replace('Miền ', '');

            return (
              <div
                key={p.id}
                className="flex flex-col gap-2 px-3.5 py-3 transition-colors duration-150 hover:bg-hover/50 sm:grid sm:grid-cols-[2.25rem_minmax(0,1.45fr)_minmax(0,1.35fr)_7.75rem_auto] sm:items-center sm:gap-3 sm:px-4 sm:py-3.5"
              >
                <span className="hidden font-mono text-xs tabular-nums text-ink-3 sm:inline">
                  {trackNum}
                </span>

                <div className="min-w-0">
                  <div className="flex min-w-0 items-center gap-2">
                    <button
                      type="button"
                      onClick={() => openDetail(p)}
                      className="min-w-0 truncate text-left text-sm font-semibold text-ink transition-colors hover:text-beat"
                    >
                      {p.title}
                    </button>
                  </div>
                  <div className="mt-0.5 flex items-center gap-1.5 text-xs text-ink-2">
                    <User className="h-3 w-3 shrink-0 text-ink-3" aria-hidden="true" />
                    <button
                      type="button"
                      onClick={() => openAuthor(p.ownerUid)}
                      className="truncate font-medium transition-colors hover:text-beat hover:underline"
                      title={`Xem tất cả bài hát của ${p.ownerName}`}
                    >
                      {p.ownerName}
                    </button>
                    {p.theme && (
                      <span className="hidden truncate text-ink-3 sm:inline">
                        · {p.theme}
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 font-mono text-[11px] tabular-nums text-ink-2 sm:block sm:truncate sm:text-xs">
                  <span className="truncate">
                    {p.beatGrid.bpm} BPM · {p.beatGrid.timeSignature.numerator}/
                    {p.beatGrid.timeSignature.denominator} · {dialectShort}
                    {p.musicalKey ? ` · ${p.musicalKey}` : ''} · {p.sections.length} phần /{' '}
                    {lineCount} dòng
                  </span>
                  <span className="shrink-0 text-[10px] text-ink-3 sm:hidden">
                    {formatUpdatedTimestamp(p.updatedAt)}
                  </span>
                </div>

                <div className="hidden font-mono text-[11px] tabular-nums text-ink-3 sm:block">
                  {formatUpdatedTimestamp(p.updatedAt)}
                </div>

                <div className="flex items-center justify-end gap-1.5 pt-0.5 sm:pt-0">
                  <Button
                    variant="primary"
                    size="sm"
                    className="shrink-0 whitespace-nowrap"
                    onClick={() => openDetail(p)}
                  >
                    Xem bài
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
