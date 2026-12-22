import { useRef, useState } from 'react';
import {
  AudioWaveform,
  FileUp,
  FolderOpen,
  Mic2,
  PenTool,
  Plus,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { DIALECT_LABEL } from '../../shared/defaults';
import { DISCLAIMER_SHORT } from '../../shared/legal';
import { importProjectFromText } from '../../storage/backup';
import { useProjectStore, useUiStore } from '../../state';
import { Badge, Button, EmptyState } from '../../components/ui';
import { NewProjectModal } from './NewProjectModal';

export function DashboardPage() {
  const projects = useProjectStore((s) => s.projects);
  const selectProject = useProjectStore((s) => s.selectProject);
  const hydrate = useProjectStore((s) => s.hydrate);
  const setView = useUiStore((s) => s.setView);
  const openLegalModal = useUiStore((s) => s.openLegalModal);
  const showToast = useUiStore((s) => s.showToast);

  const [newOpen, setNewOpen] = useState(false);
  const importRef = useRef<HTMLInputElement>(null);

  const handleOpenProject = async (id: string) => {
    await selectProject(id);
    setView('workspace');
  };

  const handleImportProject = async (file: File | null) => {
    if (!file) return;
    try {
      const text = await file.text();
      const { project, summary } = await importProjectFromText(text);
      await hydrate();
      await selectProject(project.id);
      setView('workspace');
      const note = summary.audioToReattach.length
        ? ` (Cần chọn lại file beat: ${summary.audioToReattach[0]})`
        : '';
      showToast(`Đã nhập dự án "${project.title}"${note}`, 'ok');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Nhập dự án thất bại.', 'danger');
    }
  };

  const recent = projects.slice(0, 6);

  return (
    <div className="mx-auto max-w-5xl space-y-6 p-4 sm:p-6">
      {/* Hero */}
      <section className="rounded-studio border border-line bg-gradient-to-br from-panel via-panel to-elevated/80 p-5 sm:p-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <div className="flex items-center gap-2">
              <Badge tone="beat">Phòng sáng tác Rap Tiếng Việt</Badge>
              <Badge tone="ok">100% Cục bộ</Badge>
            </div>
            <h1 className="mt-2.5 text-xl font-bold tracking-tight text-ink sm:text-2xl">
              Rhythm Studio
            </h1>
            <p className="mt-1 max-w-2xl text-sm leading-relaxed text-ink-2">
              Không gian viết lời kể chuyện, tìm vần chuẩn ngữ âm 3 miền, thử nhịp theo beat và dàn adlib.
              Không backend, không gửi lời rap ra ngoài, không tự ý sửa sáng tác của bạn.
            </p>
          </div>
          <div className="flex shrink-0 flex-wrap gap-2">
            <Button variant="primary" onClick={() => setNewOpen(true)}>
              <Plus className="h-4 w-4" />
              Tạo dự án mới
            </Button>
            <Button variant="secondary" onClick={() => importRef.current?.click()}>
              <FileUp className="h-4 w-4" />
              Nhập JSON
            </Button>
            <input
              ref={importRef}
              type="file"
              accept=".json,application/json"
              className="hidden"
              onChange={(e) => {
                void handleImportProject(e.target.files?.[0] ?? null);
                e.target.value = '';
              }}
            />
          </div>
        </div>
      </section>

      {/* Lối tắt 4 phòng chức năng */}
      <section className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {[
          {
            title: 'Phòng viết lời',
            desc: 'Lyrics Editor, Story Structure 8 phần, highlight vần & lịch sử phiên bản.',
            icon: PenTool,
            view: 'workspace' as const,
            color: 'text-info',
          },
          {
            title: 'Tìm vần tiếng Việt',
            desc: 'Phân tích 5 thành phần âm vị, 3 phương ngữ Bắc/Trung/Nam & 9 loại vần.',
            icon: Sparkles,
            view: 'rhyme-finder' as const,
            color: 'text-beat',
          },
          {
            title: 'Flow Lab',
            desc: 'Tải beat cục bộ, máy đếm nhịp chính xác, kéo thả âm tiết & so sánh A/B.',
            icon: AudioWaveform,
            view: 'flow-lab' as const,
            color: 'text-ok',
          },
          {
            title: 'Adlib Studio',
            desc: '7 nhóm adlib tự nhiên, gợi ý có lý do & đồng bộ trục beat với Flow Lab.',
            icon: Mic2,
            view: 'adlib-studio' as const,
            color: 'text-warn',
          },
        ].map((card) => {
          const Icon = card.icon;
          return (
            <button
              key={card.view}
              type="button"
              onClick={() => setView(card.view)}
              className="group flex flex-col items-start rounded-studio border border-line bg-panel p-4 text-left transition-colors hover:border-beat/45 hover:bg-elevated/70"
            >
              <Icon className={`h-5 w-5 ${card.color}`} />
              <h2 className="mt-2.5 text-sm font-semibold text-ink group-hover:text-beat">
                {card.title}
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-ink-2">{card.desc}</p>
            </button>
          );
        })}
      </section>

      {/* Dự án gần đây */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-ink">Dự án gần đây ({projects.length})</h2>
          {projects.length > 0 && (
            <Button variant="ghost" size="sm" onClick={() => setView('projects')}>
              Xem tất cả
            </Button>
          )}
        </div>

        {recent.length === 0 ? (
          <EmptyState
            icon={<FolderOpen className="h-8 w-8" />}
            title="Chưa có dự án nào trên máy này"
            description="Tạo dự án đầu tiên để bắt đầu lập dàn ý câu chuyện, viết lời, gieo vần và thử nhịp trực tiếp trên trình duyệt."
            action={
              <Button variant="primary" onClick={() => setNewOpen(true)}>
                <Plus className="h-4 w-4" />
                Tạo dự án đầu tiên
              </Button>
            }
          />
        ) : (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {recent.map((p) => {
              const lineCount = p.sections.reduce((acc, s) => acc + s.lines.length, 0);
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => void handleOpenProject(p.id)}
                  className="flex flex-col justify-between rounded-studio border border-line bg-panel p-4 text-left transition-colors hover:border-beat/50 hover:bg-elevated/60"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="truncate text-sm font-semibold text-ink">{p.title}</h3>
                      <span className="shrink-0 font-mono text-[11px] text-beat">
                        {p.beatGrid.bpm} BPM
                      </span>
                    </div>
                    {p.theme && (
                      <p className="mt-1 line-clamp-2 text-xs text-ink-2">{p.theme}</p>
                    )}
                  </div>
                  <div className="mt-3 flex flex-wrap items-center gap-1.5 text-[11px] text-ink-3">
                    <Badge>{DIALECT_LABEL[p.dialect]}</Badge>
                    {p.mood && <Badge tone="info">{p.mood}</Badge>}
                    <span>{lineCount} dòng</span>
                    <span>·</span>
                    <span>{new Date(p.updatedAt).toLocaleDateString('vi-VN')}</span>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </section>

      {/* Ghi chú quyền riêng tư */}
      <footer className="flex flex-wrap items-center justify-between gap-2 rounded-studio border border-line/70 bg-panel/60 px-4 py-3 text-xs text-ink-3">
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-4 w-4 shrink-0 text-ok" />
          <span>{DISCLAIMER_SHORT}</span>
        </div>
        <button
          type="button"
          onClick={() => openLegalModal('privacy')}
          className="font-medium text-ink-2 underline-offset-2 hover:text-beat hover:underline"
        >
          Quyền riêng tư & Điều khoản
        </button>
      </footer>

      <NewProjectModal open={newOpen} onClose={() => setNewOpen(false)} />
    </div>
  );
}
