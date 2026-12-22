import { useRef, useState } from 'react';
import {
  ArrowRight,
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
import { Badge, Button, EmptyState, GridBeamHero, SpotlightCard, SpotlightGrid } from '../../components/ui';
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
      {/* Hero (Lucian #226 Grid-Beam + #252 Shimmer Pill + #263 Flowing Headline) */}
      <GridBeamHero>
        <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-center">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone="beat" className="ux-shimmer-pill">
                Phòng sáng tác Rap Tiếng Việt
              </Badge>
              <Badge tone="ok">100% Cục bộ</Badge>
            </div>
            <h1 className="ux-grad-text mt-3 text-2xl font-bold tracking-tight sm:text-3xl">
              Rhythm Studio
            </h1>
            <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-ink-2">
              Không gian viết lời kể chuyện, tìm vần chuẩn ngữ âm 3 miền, thử nhịp theo beat và dàn adlib.
              Không backend, không gửi lời rap ra ngoài, không tự ý sửa sáng tác của bạn.
            </p>
          </div>
          <div className="flex shrink-0 flex-wrap gap-2.5">
            <Button variant="primary" className="group" onClick={() => setNewOpen(true)}>
              <Plus className="h-4 w-4 transition-transform duration-200 group-hover:rotate-90" />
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
      </GridBeamHero>

      {/* Lối tắt 4 phòng chức năng (Lucian #228 Cursor-lit Spotlight Cards) */}
      <SpotlightGrid className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {[
          {
            title: 'Phòng viết lời',
            desc: 'Lyrics Editor, Story Structure 8 phần, highlight vần & lịch sử phiên bản.',
            icon: PenTool,
            view: 'workspace' as const,
            color: 'text-info bg-info/10 border-info/25',
          },
          {
            title: 'Tìm vần tiếng Việt',
            desc: 'Phân tích 5 thành phần âm vị, 3 phương ngữ Bắc/Trung/Nam & 9 loại vần.',
            icon: Sparkles,
            view: 'rhyme-finder' as const,
            color: 'text-beat bg-beat/10 border-beat/25',
          },
          {
            title: 'Flow Lab',
            desc: 'Tải beat cục bộ, máy đếm nhịp chính xác, kéo thả âm tiết & so sánh A/B.',
            icon: AudioWaveform,
            view: 'flow-lab' as const,
            color: 'text-ok bg-ok/10 border-ok/25',
          },
          {
            title: 'Adlib Studio',
            desc: '7 nhóm adlib tự nhiên, gợi ý có lý do & đồng bộ trục beat với Flow Lab.',
            icon: Mic2,
            view: 'adlib-studio' as const,
            color: 'text-warn bg-warn/10 border-warn/25',
          },
        ].map((card, idx) => {
          const Icon = card.icon;
          return (
            <SpotlightCard
              key={card.view}
              delayMs={idx * 55}
              onClick={() => setView(card.view)}
            >
              <div className="flex w-full items-center justify-between">
                <span
                  className={`inline-flex h-8 w-8 items-center justify-center rounded-lg border transition-transform duration-300 group-hover:scale-110 ${card.color}`}
                >
                  <Icon className="h-4 w-4" />
                </span>
                <ArrowRight className="h-3.5 w-3.5 text-ink-3 opacity-0 -translate-x-1 transition-all duration-200 group-hover:translate-x-0 group-hover:text-beat group-hover:opacity-100" />
              </div>
              <h2 className="mt-3 text-sm font-semibold text-ink transition-colors group-hover:text-beat">
                {card.title}
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-ink-2">{card.desc}</p>
            </SpotlightCard>
          );
        })}
      </SpotlightGrid>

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
            {recent.map((p, idx) => {
              const lineCount = p.sections.reduce((acc, s) => acc + s.lines.length, 0);
              return (
                <button
                  key={p.id}
                  type="button"
                  style={{ animationDelay: `${idx * 45}ms` }}
                  onClick={() => void handleOpenProject(p.id)}
                  className="ux-rise group flex flex-col justify-between rounded-studio border border-line bg-panel p-4 text-left shadow-[inset_0_1px_0_rgba(255,255,255,0.04)] transition-all duration-200 ease-[var(--ux-ease)] hover:-translate-y-0.5 hover:border-beat/50 hover:bg-elevated/70 hover:shadow-studio"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="truncate text-sm font-semibold text-ink transition-colors group-hover:text-beat">
                        {p.title}
                      </h3>
                      <span className="shrink-0 font-mono text-[11px] tabular-nums text-beat">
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
