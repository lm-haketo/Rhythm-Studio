import { useRef, useState } from 'react';
import {
  ArrowUpRight,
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
  const totalLines = projects.reduce(
    (sum, p) => sum + p.sections.reduce((acc, s) => acc + s.lines.length, 0),
    0,
  );
  const totalAdlibs = projects.reduce((sum, p) => sum + p.adlibs.length, 0);

  return (
    <div className="mx-auto max-w-5xl space-y-6 p-4 sm:p-6">
      {/* Hero Console Card */}
      <section className="studio-card relative overflow-hidden rounded-2xl p-6 sm:p-7">
        <div
          className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full bg-beat/15 blur-3xl"
          aria-hidden="true"
        />
        <div
          className="pointer-events-none absolute -bottom-20 left-1/3 h-44 w-44 rounded-full bg-info/10 blur-3xl"
          aria-hidden="true"
        />

        <div className="relative flex flex-col justify-between gap-5 lg:flex-row lg:items-end">
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone="beat">
                <span className="studio-led bg-beat text-beat" aria-hidden="true" />
                Phòng sáng tác Rap Tiếng Việt
              </Badge>
              <Badge tone="ok">100% Cục bộ · 0 kết nối ngoài</Badge>
            </div>
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-ink sm:text-3xl">
                Rhythm Studio
              </h1>
              <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-ink-2">
                Không gian viết lời kể chuyện, tìm vần chuẩn ngữ âm 3 miền, thử nhịp theo beat và dàn adlib.
                Không backend, không gửi lời rap ra ngoài, không tự ý sửa sáng tác của bạn.
              </p>
            </div>
          </div>

          <div className="flex shrink-0 flex-wrap gap-2.5">
            <Button variant="primary" onClick={() => setNewOpen(true)}>
              <Plus className="h-4 w-4" aria-hidden="true" />
              Tạo dự án mới
            </Button>
            <Button variant="secondary" onClick={() => importRef.current?.click()}>
              <FileUp className="h-4 w-4" aria-hidden="true" />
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

        {/* Telemetry strip */}
        <div className="relative mt-6 grid grid-cols-3 gap-2.5 border-t border-white/[0.07] pt-4 sm:max-w-md">
          <div className="studio-well rounded-xl px-3 py-2">
            <p className="studio-label">Dự án</p>
            <p className="mt-0.5 font-mono text-base font-bold tabular-nums text-ink">
              {projects.length}
            </p>
          </div>
          <div className="studio-well rounded-xl px-3 py-2">
            <p className="studio-label">Dòng lời</p>
            <p className="mt-0.5 font-mono text-base font-bold tabular-nums text-info">
              {totalLines}
            </p>
          </div>
          <div className="studio-well rounded-xl px-3 py-2">
            <p className="studio-label">Adlibs</p>
            <p className="mt-0.5 font-mono text-base font-bold tabular-nums text-beat">
              {totalAdlibs}
            </p>
          </div>
        </div>
      </section>

      {/* Bento 4 phòng chức năng */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <p className="studio-label">4 Phòng chức năng cốt lõi</p>
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {[
            {
              title: 'Phòng viết lời',
              desc: 'Lyrics Editor, Story Structure 8 phần, highlight vần & lịch sử phiên bản.',
              icon: PenTool,
              view: 'workspace' as const,
              accent: 'text-info bg-info/15 border-info/30',
            },
            {
              title: 'Tìm vần tiếng Việt',
              desc: 'Phân tích 5 thành phần âm vị, 3 phương ngữ Bắc/Trung/Nam & 9 loại vần.',
              icon: Sparkles,
              view: 'rhyme-finder' as const,
              accent: 'text-beat bg-beat/15 border-beat/30',
            },
            {
              title: 'Flow Lab',
              desc: 'Tải beat cục bộ, máy đếm nhịp chính xác, kéo thả âm tiết & so sánh A/B.',
              icon: AudioWaveform,
              view: 'flow-lab' as const,
              accent: 'text-ok bg-ok/15 border-ok/30',
            },
            {
              title: 'Adlib Studio',
              desc: '7 nhóm adlib tự nhiên, gợi ý có lý do & đồng bộ trục beat với Flow Lab.',
              icon: Mic2,
              view: 'adlib-studio' as const,
              accent: 'text-warn bg-warn/15 border-warn/30',
            },
          ].map((card) => {
            const Icon = card.icon;
            return (
              <button
                key={card.view}
                type="button"
                onClick={() => setView(card.view)}
                className="studio-card-interactive group flex flex-col justify-between rounded-2xl p-4 text-left"
              >
                <div>
                  <div className="flex items-center justify-between">
                    <div
                      className={`flex h-9 w-9 items-center justify-center rounded-xl border ${card.accent}`}
                    >
                      <Icon className="h-4 w-4" aria-hidden="true" />
                    </div>
                    <ArrowUpRight
                      className="h-4 w-4 text-ink-3 transition-transform duration-150 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-beat"
                      aria-hidden="true"
                    />
                  </div>
                  <h2 className="mt-3.5 text-sm font-semibold text-ink group-hover:text-beat">
                    {card.title}
                  </h2>
                  <p className="mt-1 text-xs leading-relaxed text-ink-2">{card.desc}</p>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Dự án gần đây */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold tracking-tight text-ink">
            Dự án gần đây <span className="font-mono text-xs text-ink-3">({projects.length})</span>
          </h2>
          {projects.length > 0 && (
            <Button variant="ghost" size="sm" onClick={() => setView('projects')}>
              Xem tất cả
            </Button>
          )}
        </div>

        {recent.length === 0 ? (
          <EmptyState
            icon={<FolderOpen className="h-6 w-6" aria-hidden="true" />}
            title="Chưa có dự án nào trên máy này"
            description="Tạo dự án đầu tiên để bắt đầu lập dàn ý câu chuyện, viết lời, gieo vần và thử nhịp trực tiếp trên trình duyệt."
            action={
              <Button variant="primary" onClick={() => setNewOpen(true)}>
                <Plus className="h-4 w-4" aria-hidden="true" />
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
                  className="studio-card-interactive group flex flex-col justify-between rounded-2xl p-4 text-left"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="truncate text-sm font-semibold text-ink group-hover:text-beat">
                        {p.title}
                      </h3>
                      <span className="studio-readout shrink-0 rounded-md px-1.5 py-0.5 text-[11px] font-semibold text-beat">
                        {p.beatGrid.bpm} BPM
                      </span>
                    </div>
                    {p.theme && (
                      <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-ink-2">
                        {p.theme}
                      </p>
                    )}
                  </div>
                  <div className="mt-4 flex flex-wrap items-center gap-1.5 border-t border-white/[0.06] pt-3 text-[11px] text-ink-3">
                    <Badge>{DIALECT_LABEL[p.dialect]}</Badge>
                    {p.mood && <Badge tone="info">{p.mood}</Badge>}
                    <span className="ml-auto font-mono tabular-nums">{lineCount} dòng</span>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </section>

      {/* Ghi chú quyền riêng tư */}
      <footer className="studio-well flex flex-wrap items-center justify-between gap-2 rounded-xl px-4 py-3 text-xs text-ink-3">
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-4 w-4 shrink-0 text-ok" aria-hidden="true" />
          <span>{DISCLAIMER_SHORT}</span>
        </div>
        <button
          type="button"
          onClick={() => openLegalModal('privacy')}
          className="font-medium text-ink-2 underline-offset-2 transition-colors hover:text-beat hover:underline"
        >
          Quyền riêng tư & Điều khoản
        </button>
      </footer>

      <NewProjectModal open={newOpen} onClose={() => setNewOpen(false)} />
    </div>
  );
}
