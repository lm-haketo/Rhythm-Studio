import { useState } from 'react';
import { Copy, Download, FileText, FolderOpen, Globe, Lock, Plus, Search, Share2, Trash2 } from 'lucide-react';
import { DIALECT_LABEL } from '../../shared/defaults';
import { matchesAnyViField } from '../../shared/utils/viSearch';
import type { ProjectRecord } from '../../shared/types';
import { exportLyricsTxt, exportProjectJson } from '../../storage/backup';
import { useAuthStore } from '../../state/useAuthStore';
import { useProjectStore } from '../../state/useProjectStore';
import { useUiStore } from '../../state/useUiStore';
import { Button, DeleteConfirmDialog, EmptyState } from '../../components/ui';
import { NewProjectModal } from './NewProjectModal';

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

export function ProjectsPage() {
  const projects = useProjectStore((s) => s.projects);
  const activeProjectId = useProjectStore((s) => s.activeProjectId);
  const selectProject = useProjectStore((s) => s.selectProject);
  const deleteProject = useProjectStore((s) => s.deleteProject);
  const duplicateProject = useProjectStore((s) => s.duplicateProject);
  const setProjectPublicFlag = useProjectStore((s) => s.setProjectPublicFlag);
  const user = useAuthStore((s) => s.user);
  const setProjectVisibility = useAuthStore((s) => s.setProjectVisibility);
  const setView = useUiStore((s) => s.setView);
  const showToast = useUiStore((s) => s.showToast);

  const [query, setQuery] = useState('');
  const [newOpen, setNewOpen] = useState(false);
  const [togglingId, setTogglingId] = useState<string | null>(null);
  const [pendingDelete, setPendingDelete] = useState<{ id: string; title: string } | null>(null);

  const filtered = projects.filter((p) =>
    matchesAnyViField([p.title, p.theme, p.mood], query),
  );

  const handleOpen = async (id: string) => {
    await selectProject(id);
    setView('workspace');
  };

  const handleTogglePublic = async (p: ProjectRecord) => {
    if (!user) {
      showToast('Đăng nhập tài khoản để bật chế độ Công khai (Public) trên Cloud DB.', 'warn');
      return;
    }
    if (togglingId === p.id) return;
    const nextPublic = !p.isPublic;
    setTogglingId(p.id);
    try {
      const updated = await setProjectPublicFlag(p.id, nextPublic);
      if (!updated) {
        showToast('Không thể cập nhật trạng thái dự án.', 'danger');
        return;
      }
      const ok = await setProjectVisibility(updated, nextPublic);
      if (!ok) {
        await setProjectPublicFlag(p.id, !nextPublic);
        showToast('Không thể đồng bộ trạng thái Công khai lên Cloud DB.', 'danger');
        return;
      }
      showToast(
        nextPublic
          ? 'Đã công khai dự án — mọi người có thể xem.'
          : 'Đã chuyển dự án về Riêng tư.',
        'ok',
      );
    } finally {
      setTogglingId(null);
    }
  };

  const handleShare = async (p: ProjectRecord) => {
    const url = `${window.location.origin}${window.location.pathname}#/community?id=${p.id}`;
    try {
      await navigator.clipboard.writeText(url);
      showToast(`Đã sao chép liên kết chia sẻ "${p.title}".`, 'ok');
    } catch {
      showToast('Không thể truy cập clipboard.', 'danger');
    }
  };

  const handleDelete = (id: string, title: string) => {
    setPendingDelete({ id, title });
  };

  const confirmDelete = async () => {
    if (!pendingDelete) return;
    await deleteProject(pendingDelete.id);
    showToast(`Đã xóa dự án "${pendingDelete.title}"`, 'info');
    setPendingDelete(null);
  };

  return (
    <div className="mx-auto max-w-5xl space-y-4 p-3.5 sm:space-y-5 sm:p-6">
      <div className="flex flex-col justify-between gap-3 border-b border-line pb-4 sm:flex-row sm:items-end">
        <div className="min-w-0">
          <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-ink-3">
            Sổ cái bản thảo · {projects.length} bài lưu cục bộ
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-ink">Dự án của tôi</h1>
          <p className="mt-0.5 text-xs text-ink-2">
            Quản lý danh mục bài viết, nhân bản phiên bản nháp, xuất lời TXT hoặc sao lưu JSON.
          </p>
        </div>
        <Button variant="primary" onClick={() => setNewOpen(true)} className="shrink-0">
          <Plus className="h-4 w-4" aria-hidden="true" />
          Tạo dự án mới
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
          placeholder="Lọc theo tên bài, chủ đề hoặc tông cảm xúc..."
          aria-label="Tìm kiếm dự án"
          className="studio-input py-2.5 pl-10"
        />
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={<FolderOpen className="h-6 w-6" aria-hidden="true" />}
          title={projects.length === 0 ? 'Chưa có dự án nào' : 'Không tìm thấy dự án phù hợp'}
          description={
            projects.length === 0
              ? 'Bấm "Tạo dự án mới" để khởi tạo không gian viết lời và nhịp.'
              : 'Thử từ khóa tìm kiếm khác hoặc xóa bộ lọc.'
          }
          action={
            projects.length === 0 ? (
              <Button variant="primary" onClick={() => setNewOpen(true)}>
                <Plus className="h-4 w-4" aria-hidden="true" />
                Tạo dự án mới
              </Button>
            ) : undefined
          }
        />
      ) : (
        <div className="overflow-hidden rounded-xl border border-line bg-panel divide-y divide-line">
          {/* Desktop / Tablet Master Track Sheet Column Header */}
          <div
            aria-hidden="true"
            className="hidden bg-well/65 px-4 py-2.5 font-mono text-[10px] font-semibold uppercase tracking-[0.1em] text-ink-3 sm:grid sm:grid-cols-[2.25rem_minmax(0,1.45fr)_minmax(0,1.25fr)_7.75rem_auto] sm:items-center sm:gap-3"
          >
            <span>#</span>
            <span>Tên bài & Chủ đề</span>
            <span>Thông số (BPM · Nhịp · Vùng · Dòng)</span>
            <span>Cập nhật</span>
            <span className="text-right">Thao tác</span>
          </div>

          {filtered.map((p, idx) => {
            const isActive = p.id === activeProjectId;
            const lineCount = p.sections.reduce((acc, s) => acc + s.lines.length, 0);
            const trackNum = String(idx + 1).padStart(2, '0');
            const dialectShort = DIALECT_LABEL[p.dialect].replace('Miền ', '');

            return (
              <div
                key={p.id}
                className={`flex flex-col gap-2 px-3.5 py-3 transition-colors duration-150 hover:bg-hover/50 sm:grid sm:grid-cols-[2.25rem_minmax(0,1.45fr)_minmax(0,1.25fr)_7.75rem_auto] sm:items-center sm:gap-3 sm:px-4 sm:py-3.5 ${
                  isActive ? 'bg-beat/[0.04]' : ''
                }`}
              >
                {/* Desktop Index # */}
                <span className="hidden font-mono text-xs tabular-nums text-ink-3 sm:inline">
                  {trackNum}
                </span>

                {/* Top line: Title + Active badge + Visibility toggle (+ Share when public) */}
                <div className="min-w-0">
                  <div className="flex min-w-0 flex-wrap items-center gap-1.5 sm:gap-2">
                    <span className="hidden font-mono text-xs tabular-nums text-ink-3">
                      {trackNum}
                    </span>
                    {isActive && (
                      <span
                        className="studio-led bg-beat text-beat"
                        title="Dự án đang mở"
                        aria-label="Đang mở"
                      />
                    )}
                    <button
                      type="button"
                      onClick={() => void handleOpen(p.id)}
                      className="min-w-0 truncate text-left text-sm font-semibold text-ink transition-colors hover:text-beat"
                    >
                      {p.title}
                    </button>
                    {isActive && (
                      <span className="shrink-0 rounded border border-beat/35 bg-beat/10 px-1.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-beat">
                        Đang mở
                      </span>
                    )}
                    <button
                      type="button"
                      aria-pressed={Boolean(p.isPublic)}
                      disabled={togglingId === p.id}
                      onClick={() => void handleTogglePublic(p)}
                      title={
                        p.isPublic
                          ? 'Đang Công khai — bấm để chuyển về Riêng tư'
                          : 'Đang Riêng tư — bấm để công khai lên Cộng đồng'
                      }
                      className={`inline-flex shrink-0 items-center gap-1 rounded-md border px-1.5 py-0.5 font-mono text-[10px] font-semibold transition-colors disabled:opacity-60 ${
                        p.isPublic
                          ? 'border-emerald-500/35 bg-emerald-500/[0.12] text-emerald-700 hover:bg-emerald-500/20 dark:border-emerald-400/35 dark:text-emerald-300 dark:hover:bg-emerald-400/20'
                          : 'border-line bg-well/80 text-ink-3 hover:bg-hover hover:text-ink-2'
                      }`}
                    >
                      {p.isPublic ? (
                        <Globe className="h-3 w-3" aria-hidden="true" />
                      ) : (
                        <Lock className="h-3 w-3" aria-hidden="true" />
                      )}
                      {p.isPublic ? 'Công khai' : 'Riêng tư'}
                    </button>
                    {p.isPublic && (
                      <button
                        type="button"
                        aria-label={`Chia sẻ ${p.title}`}
                        title="Sao chép liên kết chia sẻ"
                        onClick={() => void handleShare(p)}
                        className="inline-flex shrink-0 items-center gap-1 rounded-md border border-emerald-500/25 bg-panel px-1.5 py-0.5 font-mono text-[10px] font-medium text-emerald-700 transition-colors hover:bg-emerald-500/10 dark:border-emerald-400/25 dark:text-emerald-300 dark:hover:bg-emerald-400/15"
                      >
                        <Share2 className="h-3 w-3" aria-hidden="true" />
                        Chia sẻ
                      </button>
                    )}
                  </div>
                  <p className="mt-0.5 hidden truncate text-xs text-ink-2 sm:block">
                    {p.theme || `Tông ${p.mood} · ${p.sections.length} phần · ${p.adlibs.length} adlib`}
                  </p>
                </div>

                {/* Second line: Compact mono metadata (BPM · Dialect · Lines) */}
                <div className="flex items-center justify-between gap-2 font-mono text-[11px] tabular-nums text-ink-2 sm:block sm:truncate sm:text-xs">
                  <span className="truncate sm:hidden">
                    {p.beatGrid.bpm} BPM · {dialectShort} · {lineCount} dòng
                  </span>
                  <span className="hidden sm:inline">
                    {p.beatGrid.bpm} BPM · {p.beatGrid.timeSignature.numerator}/
                    {p.beatGrid.timeSignature.denominator} · {dialectShort} · {lineCount} dòng
                  </span>
                  <span className="shrink-0 text-[10px] text-ink-3 sm:hidden">
                    {formatUpdatedTimestamp(p.updatedAt)}
                  </span>
                </div>

                {/* Desktop Updated Timestamp */}
                <div className="hidden font-mono text-[11px] tabular-nums text-ink-3 sm:block">
                  {formatUpdatedTimestamp(p.updatedAt)}
                </div>

                {/* Bottom action row */}
                <div className="flex flex-wrap items-center gap-1.5 pt-0.5 sm:justify-end sm:pt-0">
                  <Button
                    variant="primary"
                    size="sm"
                    className="shrink-0 whitespace-nowrap"
                    onClick={() => void handleOpen(p.id)}
                  >
                    Mở bài
                  </Button>
                  <Button
                    variant="secondary"
                    size="sm"
                    className="shrink-0 whitespace-nowrap px-2 sm:px-2.5"
                    title="Xuất lời định dạng TXT"
                    onClick={() => {
                      exportLyricsTxt(p, {
                        includeSectionHeaders: true,
                        includeBarNumbers: false,
                        includeNotes: false,
                        includeAdlibs: true,
                      });
                      showToast(`Đã xuất lời "${p.title}.txt"`, 'ok');
                    }}
                  >
                    <FileText className="h-3.5 w-3.5" aria-hidden="true" />
                    TXT
                  </Button>
                  <Button
                    variant="secondary"
                    size="sm"
                    className="shrink-0 whitespace-nowrap px-2 sm:px-2.5"
                    title="Xuất dự án JSON (không gồm audio)"
                    onClick={() => {
                      void exportProjectJson(p.id).then(() =>
                        showToast(`Đã xuất dự án "${p.title}" (.rs-project.json)`, 'ok'),
                      );
                    }}
                  >
                    <Download className="h-3.5 w-3.5" aria-hidden="true" />
                    JSON
                  </Button>
                  <div className="ml-auto flex shrink-0 items-center gap-0.5 sm:ml-0 sm:gap-1.5">
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-7 w-7 sm:h-8 sm:w-8"
                      aria-label={`Nhân bản ${p.title}`}
                      title="Nhân bản dự án"
                      onClick={() => {
                        void duplicateProject(p.id).then((c) => {
                          if (c) showToast(`Đã nhân bản thành "${c.title}"`, 'ok');
                        });
                      }}
                    >
                      <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label={`Xóa ${p.title}`}
                      title="Xóa dự án"
                      className="h-7 w-7 hover:text-danger sm:h-8 sm:w-8"
                      onClick={() => handleDelete(p.id, p.title)}
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </Button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <NewProjectModal open={newOpen} onClose={() => setNewOpen(false)} />
      <DeleteConfirmDialog
        open={Boolean(pendingDelete)}
        title="Xóa dự án này?"
        description={`Toàn bộ lời bài hát, mạch truyện và lịch sử phiên bản của “${pendingDelete?.title ?? ''}” sẽ bị xóa vĩnh viễn.`}
        confirmLabel="Xóa dự án"
        onConfirm={confirmDelete}
        onClose={() => setPendingDelete(null)}
      />
    </div>
  );
}
