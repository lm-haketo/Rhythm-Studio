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
import { DIALECT_LABEL, STARTER_TEMPLATES, type StarterTemplate } from '../../shared/defaults';
import { DISCLAIMER_SHORT } from '../../shared/legal';
import { importProjectFromText } from '../../storage/backup';
import { useProjectStore, useUiStore } from '../../state';
import {
  Button,
  CanvasGridBeamHero,
  EmptyState,
  MagneticArrowButton,
  MaskRevealLine,
} from '../../components/ui';
import { NewProjectModal } from './NewProjectModal';

export function DashboardPage() {
  const projects = useProjectStore((s) => s.projects);
  const selectProject = useProjectStore((s) => s.selectProject);
  const createProject = useProjectStore((s) => s.createProject);
  const hydrate = useProjectStore((s) => s.hydrate);
  const experienceMode = useUiStore((s) => s.prefs.experienceMode ?? 'beginner');
  const setView = useUiStore((s) => s.setView);
  const openLegalModal = useUiStore((s) => s.openLegalModal);
  const showToast = useUiStore((s) => s.showToast);

  const [newOpen, setNewOpen] = useState(false);
  const importRef = useRef<HTMLInputElement>(null);

  const handleOpenProject = async (id: string) => {
    await selectProject(id);
    setView('workspace');
  };

  const handleStartFromTemplate = async (tpl: StarterTemplate) => {
    const project = await createProject({
      title: tpl.name,
      theme: tpl.theme,
      mood: tpl.mood,
      dialect: tpl.dialect,
      bpm: tpl.bpm,
      numerator: 4,
      denominator: 4,
      storyEnabled: true,
      templateId: tpl.id,
    });
    setView('workspace');
    showToast(`Đã mở mẫu "${project.title}" (${tpl.bpm} BPM)`, 'ok');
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
    <div className="mx-auto max-w-5xl space-y-10 px-4 py-8 sm:px-6 sm:py-10">
      {/* Editorial Header — Lucian #226 Canvas Grid-Beam + #237 Mask Reveal + #002 Magnetic Arrow */}
      <CanvasGridBeamHero className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
        <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
          <div className="space-y-3">
            <p className="font-mono text-[11px] font-medium uppercase tracking-[0.14em] text-ink-3">
              Phòng sáng tác Rap Tiếng Việt · 100% Miễn phí · Lưu cục bộ
            </p>
            <h1 className="text-3xl font-bold tracking-[-0.035em] text-ink sm:text-4xl">
              <MaskRevealLine>Rhythm Studio</MaskRevealLine>
            </h1>
            <p className="max-w-xl pb-1 text-sm leading-relaxed text-ink-2">
              <MaskRevealLine delayMs={90}>
                Viết lời kể chuyện, tìm vần chuẩn ngữ âm 3 miền, thử nhịp trên beat và dàn adlib ngay trên trình duyệt.
              </MaskRevealLine>
            </p>
          </div>

          <div className="flex shrink-0 flex-wrap items-center gap-3">
            <MagneticArrowButton onClick={() => setNewOpen(true)}>
              Tạo dự án mới
            </MagneticArrowButton>
            <Button
              variant="ghost"
              onClick={() => importRef.current?.click()}
              className="h-11 rounded-full border border-line px-4 text-ink-2 hover:border-ink-3/60 hover:text-ink"
            >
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
      </CanvasGridBeamHero>

      {/* Hướng dẫn nhanh theo chế độ Người mới / Chuyên nghiệp */}
      {experienceMode === 'beginner' ? (
        <section className="rounded-2xl border border-beat/25 bg-beat/5 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs font-semibold text-ink">
              Lộ trình 4 bước cho người mới bắt đầu
            </p>
            <span className="font-mono text-[10px] uppercase tracking-wider text-beat">
              Chế độ Người mới
            </span>
          </div>
          <div className="mt-2.5 grid grid-cols-1 gap-2 text-xs text-ink-2 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-xl border border-line bg-panel/80 px-3 py-2">
              <span className="font-mono text-[11px] font-semibold text-beat">01.</span>{' '}
              Chọn một mẫu bên dưới hoặc tạo dự án mới.
            </div>
            <div className="rounded-xl border border-line bg-panel/80 px-3 py-2">
              <span className="font-mono text-[11px] font-semibold text-beat">02.</span>{' '}
              Viết lời & dùng Tìm vần 3 miền để nối câu.
            </div>
            <div className="rounded-xl border border-line bg-panel/80 px-3 py-2">
              <span className="font-mono text-[11px] font-semibold text-beat">03.</span>{' '}
              Thử nhịp trên Flow Lab với beat hoặc metronome.
            </div>
            <div className="rounded-xl border border-line bg-panel/80 px-3 py-2">
              <span className="font-mono text-[11px] font-semibold text-beat">04.</span>{' '}
              Thêm Adlib & sao lưu cục bộ bất cứ lúc nào.
            </div>
          </div>
        </section>
      ) : (
        <section className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line bg-panel/70 px-3.5 py-2 text-xs text-ink-2">
          <span className="font-mono text-[11px] uppercase tracking-wider text-ink-3">
            Chế độ Chuyên nghiệp
          </span>
          <div className="flex flex-wrap items-center gap-3 font-mono text-[11px]">
            <span><kbd className="rounded border border-line bg-elevated px-1.5 py-0.5 text-ink">Space</kbd> Phát / Dừng nhịp</span>
            <span><kbd className="rounded border border-line bg-elevated px-1.5 py-0.5 text-ink">Ctrl+S</kbd> Lưu phiên bản</span>
          </div>
        </section>
      )}

      {/* Mẫu khởi đầu nhanh (Starter Templates) */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="font-mono text-[11px] font-medium uppercase tracking-[0.12em] text-ink-3">
            Mẫu khởi đầu nhanh
          </h2>
          <span className="text-[11px] text-ink-3">
            Bấm để mở ngay với lời mẫu & BPM chuẩn
          </span>
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {STARTER_TEMPLATES.map((tpl) => (
            <button
              key={tpl.id}
              type="button"
              onClick={() => void handleStartFromTemplate(tpl)}
              className="group flex flex-col justify-between rounded-2xl border border-line bg-panel p-4 text-left transition-all duration-150 hover:border-beat/50 hover:bg-elevated"
            >
              <div>
                <div className="flex items-center justify-between gap-1">
                  <span className="rounded-md border border-beat/30 bg-beat/10 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-beat">
                    {tpl.bpm} BPM
                  </span>
                  <span className="text-[10px] text-ink-3">
                    {DIALECT_LABEL[tpl.dialect].replace('Miền ', '')}
                  </span>
                </div>
                <p className="mt-2.5 text-sm font-semibold text-ink group-hover:text-beat">
                  {tpl.name}
                </p>
                <p className="mt-1 line-clamp-2 text-[11px] leading-relaxed text-ink-2">
                  {tpl.description}
                </p>
              </div>
              <span className="mt-3 inline-flex items-center gap-1 font-mono text-[10px] font-medium text-ink-3 group-hover:text-ink">
                Mở mẫu <ArrowUpRight className="h-3 w-3" aria-hidden="true" />
              </span>
            </button>
          ))}
        </div>
      </section>

      {/* 4 Phòng chức năng — Monochrome Editorial Index */}
      <section className="space-y-3.5">
        <div className="flex items-center justify-between">
          <h2 className="font-mono text-[11px] font-medium uppercase tracking-[0.12em] text-ink-3">
            Không gian làm việc
          </h2>
          <span className="font-mono text-[11px] tabular-nums text-ink-3">
            {projects.length} dự án
          </span>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {[
            {
              index: '01',
              title: 'Phòng viết lời',
              desc: 'Lyrics Editor, Story Structure 8 phần, highlight vần & lịch sử phiên bản.',
              icon: PenTool,
              view: 'workspace' as const,
            },
            {
              index: '02',
              title: 'Tìm vần tiếng Việt',
              desc: 'Phân tích 5 thành phần âm vị, 3 phương ngữ Bắc/Trung/Nam & 9 loại vần.',
              icon: Sparkles,
              view: 'rhyme-finder' as const,
            },
            {
              index: '03',
              title: 'Flow Lab',
              desc: 'Tải beat cục bộ, máy đếm nhịp chính xác, kéo thả âm tiết & so sánh A/B.',
              icon: AudioWaveform,
              view: 'flow-lab' as const,
            },
            {
              index: '04',
              title: 'Adlib Studio',
              desc: '7 nhóm adlib tự nhiên, gợi ý có lý do & đồng bộ trục beat với Flow Lab.',
              icon: Mic2,
              view: 'adlib-studio' as const,
            },
          ].map((card) => {
            const Icon = card.icon;
            return (
              <button
                key={card.view}
                type="button"
                onClick={() => setView(card.view)}
                className="studio-card-interactive group flex flex-col justify-between rounded-2xl p-5 text-left"
              >
                <div>
                  <div className="flex items-center justify-between text-ink-3">
                    <span className="font-mono text-[11px] tracking-wider">{card.index}</span>
                    <ArrowUpRight
                      className="h-3.5 w-3.5 opacity-50 transition-all duration-200 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-ink group-hover:opacity-100"
                      aria-hidden="true"
                    />
                  </div>
                  <div className="mt-5 flex items-center gap-2.5">
                    <Icon
                      className="h-4 w-4 shrink-0 text-ink-2 transition-colors group-hover:text-ink"
                      aria-hidden="true"
                    />
                    <h3 className="text-sm font-semibold tracking-tight text-ink">
                      {card.title}
                    </h3>
                  </div>
                  <p className="mt-2 text-xs leading-relaxed text-ink-2">{card.desc}</p>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Dự án gần đây */}
      <section className="space-y-3.5">
        <div className="flex items-center justify-between">
          <h2 className="font-mono text-[11px] font-medium uppercase tracking-[0.12em] text-ink-3">
            Dự án gần đây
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
                      <h3 className="truncate text-sm font-semibold text-ink">
                        {p.title}
                      </h3>
                      <span className="shrink-0 font-mono text-[11px] tabular-nums text-ink-3">
                        {p.beatGrid.bpm} BPM
                      </span>
                    </div>
                    {p.theme && (
                      <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-ink-2">
                        {p.theme}
                      </p>
                    )}
                  </div>
                  <div className="mt-4 flex items-center justify-between border-t border-line pt-3 font-mono text-[11px] text-ink-3">
                    <span>{DIALECT_LABEL[p.dialect]}</span>
                    <span className="tabular-nums">{lineCount} dòng</span>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </section>

      {/* Ghi chú quyền riêng tư */}
      <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-line pt-4 text-xs text-ink-3">
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-4 w-4 shrink-0 text-ok" aria-hidden="true" />
          <span>{DISCLAIMER_SHORT}</span>
        </div>
        <button
          type="button"
          onClick={() => openLegalModal('privacy')}
          className="font-medium text-ink-2 underline-offset-2 transition-colors hover:text-ink hover:underline"
        >
          Quyền riêng tư & Điều khoản
        </button>
      </footer>

      <NewProjectModal open={newOpen} onClose={() => setNewOpen(false)} />
    </div>
  );
}
