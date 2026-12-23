import { useState } from 'react';
import { Copy, Download, FileText, FolderOpen, Plus, Search, Trash2 } from 'lucide-react';
import { DIALECT_LABEL } from '../../shared/defaults';
import { exportLyricsTxt, exportProjectJson } from '../../storage/backup';
import { useProjectStore, useUiStore } from '../../state';
import { Badge, Button, DeleteConfirmDialog, EmptyState } from '../../components/ui';
import { NewProjectModal } from './NewProjectModal';

export function ProjectsPage() {
  const projects = useProjectStore((s) => s.projects);
  const activeProjectId = useProjectStore((s) => s.activeProjectId);
  const selectProject = useProjectStore((s) => s.selectProject);
  const deleteProject = useProjectStore((s) => s.deleteProject);
  const duplicateProject = useProjectStore((s) => s.duplicateProject);
  const setView = useUiStore((s) => s.setView);
  const showToast = useUiStore((s) => s.showToast);

  const [query, setQuery] = useState('');
  const [newOpen, setNewOpen] = useState(false);
  const [pendingDelete, setPendingDelete] = useState<{ id: string; title: string } | null>(null);

  const filtered = projects.filter((p) => {
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return (
      p.title.toLowerCase().includes(q) ||
      p.theme.toLowerCase().includes(q) ||
      p.mood.toLowerCase().includes(q)
    );
  });

  const handleOpen = async (id: string) => {
    await selectProject(id);
    setView('workspace');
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
    <div className="mx-auto max-w-5xl space-y-5 p-4 sm:p-6">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <p className="studio-label">Thư viện cục bộ</p>
          <h1 className="mt-0.5 text-xl font-bold tracking-tight text-ink">Dự án của tôi</h1>
          <p className="mt-0.5 text-xs text-ink-2">
            Quản lý, nhân bản, xuất lời TXT hoặc sao lưu JSON từng bài.
          </p>
        </div>
        <Button variant="primary" onClick={() => setNewOpen(true)}>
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
          placeholder="Tìm theo tên bài, chủ đề hoặc tông cảm xúc..."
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
        <div className="space-y-2.5">
          {filtered.map((p) => {
            const isActive = p.id === activeProjectId;
            const lineCount = p.sections.reduce((acc, s) => acc + s.lines.length, 0);
            return (
              <div
                key={p.id}
                className={`studio-card flex flex-col justify-between gap-3 rounded-2xl p-4 transition-colors sm:flex-row sm:items-center ${
                  isActive ? 'border-beat/45 shadow-[0_0_0_1px_rgba(245,158,11,0.18)]' : ''
                }`}
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => void handleOpen(p.id)}
                      className="truncate text-left text-sm font-semibold text-ink transition-colors hover:text-beat"
                    >
                      {p.title}
                    </button>
                    {isActive && <Badge tone="beat">Đang mở</Badge>}
                    <Badge>{DIALECT_LABEL[p.dialect]}</Badge>
                    <span className="studio-readout rounded-md px-1.5 py-0.5 text-[11px] text-ink-2">
                      {p.beatGrid.bpm} BPM · {p.beatGrid.timeSignature.numerator}/
                      {p.beatGrid.timeSignature.denominator}
                    </span>
                  </div>
                  {p.theme && <p className="mt-1.5 truncate text-xs text-ink-2">{p.theme}</p>}
                  <p className="mt-1.5 font-mono text-[11px] text-ink-3">
                    {p.sections.length} phần · {lineCount} dòng · {p.adlibs.length} adlib · Cập nhật{' '}
                    {new Date(p.updatedAt).toLocaleString('vi-VN')}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <Button variant="primary" size="sm" onClick={() => void handleOpen(p.id)}>
                    Mở bài
                  </Button>
                  <Button
                    variant="secondary"
                    size="sm"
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
                  <Button
                    variant="ghost"
                    size="icon"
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
                    className="hover:text-danger"
                    onClick={() => handleDelete(p.id, p.title)}
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </Button>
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
        description={`Toàn bộ lời rap, mạch truyện và lịch sử phiên bản của “${pendingDelete?.title ?? ''}” sẽ bị xóa vĩnh viễn.`}
        confirmLabel="Xóa dự án"
        onConfirm={confirmDelete}
        onClose={() => setPendingDelete(null)}
      />
    </div>
  );
}
