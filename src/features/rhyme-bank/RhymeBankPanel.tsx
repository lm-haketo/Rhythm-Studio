import { useEffect, useMemo, useState } from 'react';
import { Bookmark, Check, Copy, CornerDownLeft, Search, Trash2 } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { matchesAnyViField, matchesViQuery } from '../../shared/utils/viSearch';
import { useRhymeStore } from '../../state/useRhymeStore';
import { useProjectStore } from '../../state/useProjectStore';
import { useUiStore } from '../../state/useUiStore';
import { RHYME_TYPE_META } from '../rhyme-finder/RhymeFinderPage';

export function RhymeBankPanel() {
  const project = useProjectStore(
    (s) => s.projects.find((p) => p.id === s.activeProjectId) ?? null,
  );
  const projectId = project?.id ?? null;
  const activeSectionId = useProjectStore((s) => s.activeSectionId);
  const activeLineId = useProjectStore((s) => s.activeLineId);
  const mutateProject = useProjectStore((s) => s.mutateActiveProject);

  const banks = useRhymeStore((s) => s.rhymeBanks);
  const load = useRhymeStore((s) => s.loadRhymeBanks);
  const remove = useRhymeStore((s) => s.deleteRhymeBankGroup);
  const notify = useUiStore((s) => s.showToast);

  const [filterText, setFilterText] = useState('');
  const [copiedId, setCopiedId] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  useEffect(() => {
    void load(projectId);
  }, [load, projectId]);

  const filteredBanks = useMemo(() => {
    if (!filterText.trim()) return banks;
    return banks
      .map((g) => ({
        ...g,
        items: g.items.filter((i) =>
          matchesAnyViField([i.text, g.anchorWord, g.title], filterText),
        ),
      }))
      .filter((g) => g.items.length > 0 || matchesViQuery(g.anchorWord, filterText));
  }, [banks, filterText]);

  const copyWord = (id: string, text: string) => {
    void navigator.clipboard?.writeText(text).then(() => {
      setCopiedId(id);
      window.setTimeout(() => setCopiedId(''), 1200);
    });
  };

  const insertIntoActiveLine = async (text: string) => {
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
      ? `${targetLine.text.trimEnd()} ${text}`
      : text;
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
    notify(`Đã chèn "${text}" vào dòng ${targetLine.barStart + 1}.`, 'ok');
  };

  if (!banks.length) {
    return (
      <section className="studio-card rounded-2xl p-3 sm:p-4">
        <h2 className="flex items-center gap-2 font-semibold">
          <Bookmark className="h-4 w-4 text-beat" aria-hidden="true" />
          Kho vần (Rhyme Bank)
        </h2>
        <p className="mt-3 text-sm leading-relaxed text-ink-3">
          Chưa có nhóm vần trong dự án này. Từ màn Tìm vần, bấm{' '}
          <span className="font-medium text-ink-2">Lưu Kho vần</span> để giữ lại những cặp
          vần đắt giá.
        </p>
      </section>
    );
  }

  return (
    <section className="space-y-3">
      <header className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 font-semibold">
          <Bookmark className="h-4 w-4 text-beat" aria-hidden="true" />
          Kho vần
          <span className="studio-readout text-[10px] text-ink-2">
            {banks.length} nhóm
          </span>
        </h2>
        {banks.length > 1 && (
          <div className="flex items-center gap-1.5 rounded-lg border border-line bg-well px-2.5 py-1">
            <Search className="h-3.5 w-3.5 text-ink-3" aria-hidden="true" />
            <input
              aria-label="Lọc trong Kho vần"
              value={filterText}
              onChange={(e) => setFilterText(e.target.value)}
              placeholder="Lọc từ trong kho…"
              className="w-36 bg-transparent text-xs text-ink outline-none placeholder:text-ink-3"
            />
          </div>
        )}
      </header>

      {filteredBanks.map((group) => (
        <article key={group.id} className="studio-card rounded-2xl p-3 sm:p-4">
          <header className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="studio-label">Âm neo</p>
              <h3 className="mt-1 break-words text-lg font-semibold tracking-tight">
                {group.anchorWord}
              </h3>
              <p className="mt-1 text-xs text-ink-3">
                {group.title} ·{' '}
                {group.dialect === 'north'
                  ? 'Bắc'
                  : group.dialect === 'central'
                    ? 'Trung'
                    : 'Nam'}
              </p>
            </div>
            {confirmDeleteId === group.id ? (
              <div className="flex shrink-0 items-center gap-1" role="group" aria-label={`Xác nhận xóa nhóm ${group.title}`}>
                <Button
                  variant="danger"
                  size="sm"
                  onClick={() => {
                    setConfirmDeleteId(null);
                    void remove(group.id, group.projectId).then(() =>
                      notify('Đã xóa nhóm vần.', 'ok'),
                    );
                  }}
                >
                  Xóa?
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setConfirmDeleteId(null)}
                >
                  Hủy
                </Button>
              </div>
            ) : (
              <Button
                variant="ghost"
                size="icon"
                aria-label={`Xóa nhóm ${group.title}`}
                onClick={() => setConfirmDeleteId(group.id)}
              >
                <Trash2 className="h-4 w-4 text-danger" aria-hidden="true" />
              </Button>
            )}
          </header>

          <ul className="mt-3 grid min-w-0 grid-cols-1 gap-2 sm:mt-4">
            {group.items.map((item) => (
              <li
                key={item.id}
                className="studio-well group flex min-w-0 items-center justify-between gap-2 rounded-xl px-3 py-2"
              >
                <div className="min-w-0">
                  <span className="block truncate text-sm font-medium text-ink">
                    {item.text}
                  </span>
                  <span className="block truncate text-[10px] text-ink-3">
                    {item.rhymeTypes
                      .map((t) => RHYME_TYPE_META[t]?.short ?? t)
                      .join(' · ')}
                  </span>
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  {project && (
                    <button
                      type="button"
                      onClick={() => void insertIntoActiveLine(item.text)}
                      title="Chèn vào lời"
                      aria-label={`Chèn ${item.text} vào lời`}
                      className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-ink-3 transition-colors hover:bg-panel hover:text-ink"
                    >
                      <CornerDownLeft className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => copyWord(item.id, item.text)}
                    title="Sao chép"
                    aria-label={`Sao chép ${item.text}`}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-ink-3 transition-colors hover:bg-panel hover:text-ink"
                  >
                    {copiedId === item.id ? (
                      <Check className="h-3.5 w-3.5 text-ok" aria-hidden="true" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                  </button>
                  <span className="studio-readout ml-1 text-xs text-beat">
                    {item.phoneticScore}%
                  </span>
                </div>
              </li>
            ))}
          </ul>
        </article>
      ))}
    </section>
  );
}

export default RhymeBankPanel;
