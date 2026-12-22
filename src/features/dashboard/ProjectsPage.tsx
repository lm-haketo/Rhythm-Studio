import { useState } from 'react';
import { Copy, Download, FileText, FolderOpen, Plus, Search, Trash2 } from 'lucide-react';
import { DIALECT_LABEL } from '../../shared/defaults';
import { exportLyricsTxt, exportProjectJson } from '../../storage/backup';
import { useProjectStore, useUiStore } from '../../state';
import { Badge, Button, EmptyState } from '../../components/ui';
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

  const handleDelete = async (id: string, title: string) => {
    if (!window.confirm(`Xóa vĩnh viễn dự án "${title}" cùng các phiên bản của nó?`)) return;
    await deleteProject(id);
    showToast(`Đã xóa dự án "${title}"`, 'info');
  };

  return (
    <div className="mx-auto max-w-5xl space-y-5 p-4 sm:p-6">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-lg font-bold text-ink">Dự án của tôi</h1>
          <p className="text-xs text-ink-2">
            Quản lý, nhân bản, xuất lời TXT hoặc sao lưu JSON từng bài.
          </p>
        </div>
        <Button variant="primary" onClick={() => setNewOpen(true)}>
          <Plus className="h-4 w-4" />
          Tạo dự án mới
        </Button>
      </div>

      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-3" />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Tìm theo tên bài, chủ đề hoặc tông cảm xúc..."
          className="w-full rounded-lg border border-line bg-panel py-2 pl-9 pr-3 text-sm text-ink placeholder:text-ink-3"
        />
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={<FolderOpen className="h-8 w-8" />}
          title={projects.length === 0 ? 'Chưa có dự án nào' : 'Không tìm thấy dự án phù hợp'}
          description={
            projects.length === 0
              ? 'Bấm "Tạo dự án mới" để khởi tạo không gian viết lời và nhịp.'
              : 'Thử từ khóa tìm kiếm khác hoặc xóa bộ lọc.'
          }
          action={
            projects.length === 0 ? (
              <Button variant="primary" onClick={() => setNewOpen(true)}>
                <Plus className="h-4 w-4" />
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
                className={`flex flex-col justify-between gap-3 rounded-studio border p-4 sm:flex-row sm:items-center ${
                  isActive ? 'border-beat/50 bg-elevated/60' : 'border-line bg-panel'
                }`}
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => void handleOpen(p.id)}
                      className="truncate text-left text-sm font-semibold text-ink hover:text-beat"
                    >
                      {p.title}
                    </button>
                    {isActive && <Badge tone="beat">Đang mở</Badge>}
                    <Badge>{DIALECT_LABEL[p.dialect]}</Badge>
                    <span className="font-mono text-xs text-ink-3">
                      {p.beatGrid.bpm} BPM · {p.beatGrid.timeSignature.numerator}/
                      {p.beatGrid.timeSignature.denominator}
                    </span>
                  </div>
                  {p.theme && <p className="mt-1 truncate text-xs text-ink-2">{p.theme}</p>}
                  <p className="mt-1 text-[11px] text-ink-3">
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
                    <FileText className="h-3.5 w-3.5" />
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
                    <Download className="h-3.5 w-3.5" />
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
                    <Copy className="h-3.5 w-3.5" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label={`Xóa ${p.title}`}
                    title="Xóa dự án"
                    className="hover:text-danger"
                    onClick={() => void handleDelete(p.id, p.title)}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <NewProjectModal open={newOpen} onClose={() => setNewOpen(false)} />
    </div>
  );
}
