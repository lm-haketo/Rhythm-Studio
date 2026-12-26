import { useRef, useState } from 'react';
import {
  ArrowUpRight,
  AudioWaveform,
  FileUp,
  FolderOpen,
  Mic2,
  Music2,
  PenTool,
  Play,
  Plus,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { DIALECT_LABEL, STARTER_TEMPLATES, type StarterTemplate } from '../../shared/defaults';
import { LIMITS } from '../../shared/limits';
import type { AppView } from '../../shared/types/project';
import { importProjectFromText } from '../../storage/backup';
import { useProjectStore } from '../../state/useProjectStore';
import { useUiStore } from '../../state/useUiStore';
import {
  Button,
  CanvasGridBeamHero,
  EmptyState,
  MagneticArrowButton,
  MaskRevealLine,
} from '../../components/ui';
import { NewProjectModal } from './NewProjectModal';

const STUDIO_ROOMS: ReadonlyArray<{
  index: string;
  code: string;
  title: string;
  desc: string;
  icon: typeof PenTool;
  view: AppView;
}> = [
  {
    index: '01',
    code: 'LYRICS',
    title: 'Phòng viết lời',
    desc: 'Bản thảo lyrics theo bar, khung tự sự 8 đoạn, tô màu vần & lịch sử phiên bản.',
    icon: PenTool,
    view: 'workspace',
  },
  {
    index: '02',
    code: 'HARMONY',
    title: 'Hợp âm & Hòa thanh',
    desc: 'Vòng hợp âm 24 giọng, sơ đồ thế bấm, nghe thử loop & gắn hợp âm trực tiếp vào câu.',
    icon: Music2,
    view: 'chord-studio',
  },
  {
    index: '03',
    code: 'PHONOLOGY',
    title: 'Tìm vần tiếng Việt',
    desc: 'Phân tích 5 thành phần âm vị, đối chiếu Bắc · Trung · Nam & dò vần đơn, đôi, ba.',
    icon: Sparkles,
    view: 'rhyme-finder',
  },
  {
    index: '04',
    code: 'TIMELINE',
    title: 'Flow Lab',
    desc: 'Lưới nhịp trên beat cục bộ, tách stem, thu nháp micro & đo mật độ âm tiết.',
    icon: AudioWaveform,
    view: 'flow-lab',
  },
  {
    index: '05',
    code: 'CUE SHEET',
    title: 'Adlib Studio',
    desc: 'Bảng cue 7 nhóm adlib thực chiến, thanh mật độ & đồng bộ trục phách với Flow Lab.',
    icon: Mic2,
    view: 'adlib-studio',
  },
];

const SIGNAL_CHAIN_STEPS: ReadonlyArray<{ step: string; label: string; detail: string }> = [
  {
    step: '01',
    label: 'Khởi tạo bản thảo',
    detail: 'Đặt BPM, nhịp và phương ngữ hoặc nạp ngay một mẫu khởi đầu.',
  },
  {
    step: '02',
    label: 'Viết lời & nối vần',
    detail: 'Triển khai câu chữ theo bar và tra vần chuẩn ngữ âm 3 miền.',
  },
  {
    step: '03',
    label: 'Dựng hợp âm & khóa flow',
    detail: 'Phối vòng hòa thanh và đặt âm tiết khớp phách trên Flow Lab.',
  },
  {
    step: '04',
    label: 'Đặt Adlib & xuất bản',
    detail: 'Chèn điểm nhấn biểu diễn và sao lưu TXT / JSON ngay trên máy.',
  },
];

export function DashboardPage() {
  const projects = useProjectStore((s) => s.projects);
  const activeProjectId = useProjectStore((s) => s.activeProjectId);
  const selectProject = useProjectStore((s) => s.selectProject);
  const createProject = useProjectStore((s) => s.createProject);
  const hydrate = useProjectStore((s) => s.hydrate);
  const experienceMode = useUiStore((s) => s.prefs.experienceMode ?? 'beginner');
  const setView = useUiStore((s) => s.setView);
  const openLegalModal = useUiStore((s) => s.openLegalModal);
  const showToast = useUiStore((s) => s.showToast);

  const [newOpen, setNewOpen] = useState(false);
  const importRef = useRef<HTMLInputElement>(null);

  const handleOpenProject = async (id: string, targetView: AppView = 'workspace') => {
    await selectProject(id);
    setView(targetView);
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
    if (file.size > LIMITS.JSON_IMPORT_MAX_BYTES) {
      showToast(
        `Tệp JSON vượt quá giới hạn ${Math.round(LIMITS.JSON_IMPORT_MAX_BYTES / (1024 * 1024))} MB.`,
        'danger',
      );
      return;
    }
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

  const activeSession =
    projects.find((p) => p.id === activeProjectId) ?? projects[0] ?? null;
  const activeSessionLines = activeSession
    ? activeSession.sections.reduce((acc, s) => acc + s.lines.length, 0)
    : 0;
  const recent = projects.slice(0, 6);

  return (
    <div className="mx-auto max-w-5xl space-y-6 px-3.5 py-5 sm:space-y-9 sm:px-6 sm:py-8">
      {/* Zone 1: Asymmetric Studio Desk Masthead */}
      <CanvasGridBeamHero>
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1.35fr_0.85fr] lg:items-stretch">
          {/* Left: Studio Identity & Primary Actions */}
          <div className="flex min-w-0 flex-col justify-between gap-6">
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-2 font-mono text-[11px] font-medium uppercase tracking-[0.12em] text-ink-3">
                <span className="inline-block h-1.5 w-1.5 rounded-full bg-beat" aria-hidden="true" />
                <span>Phòng sáng tác Nhạc & Hòa thanh · Lưu cục bộ</span>
              </div>

              <h1 className="text-3xl font-bold tracking-[-0.03em] text-ink sm:text-4xl">
                <MaskRevealLine>Rhythm Studio</MaskRevealLine>
              </h1>

              <p className="max-w-xl text-sm leading-relaxed text-ink-2">
                <MaskRevealLine>
                  Bàn làm việc viết lời theo khuôn nhịp, tra vần ngữ âm 3 miền, dựng vòng hợp âm,
                  khóa flow trên beat và đặt cue adlib ngay trên trình duyệt.
                </MaskRevealLine>
              </p>
            </div>

            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center sm:gap-2.5">
                <MagneticArrowButton
                  onClick={() => setNewOpen(true)}
                  className="w-full gap-1.5 whitespace-nowrap px-2.5 text-xs sm:w-auto sm:gap-2 sm:px-4 sm:text-sm"
                >
                  Tạo dự án mới
                </MagneticArrowButton>
                <Button
                  variant="secondary"
                  onClick={() => importRef.current?.click()}
                  className="h-10 w-full gap-1.5 whitespace-nowrap rounded-lg px-2.5 text-xs sm:w-auto sm:gap-2 sm:px-3.5 sm:text-sm"
                >
                  <FileUp className="h-4 w-4 shrink-0" aria-hidden="true" />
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

              {experienceMode === 'pro' && (
                <div className="flex flex-wrap items-center gap-3 pt-1 font-mono text-[11px] text-ink-3">
                  <span>
                    <kbd className="studio-kbd mr-1">Space</kbd>
                    Phát / Dừng nhịp
                  </span>
                  <span>
                    <kbd className="studio-kbd mr-1">Ctrl+S</kbd>
                    Lưu phiên bản
                  </span>
                </div>
              )}
            </div>
          </div>

          {/* Right: Active Session Resume Desk OR Compact Vertical 4-Step Signal Chain */}
          <div className="studio-well flex min-w-0 flex-col justify-between rounded-lg p-4 sm:p-5">
            {activeSession ? (
              <div className="flex h-full flex-col justify-between gap-4">
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-[0.12em] text-beat">
                      <span className="studio-led bg-beat text-beat" aria-hidden="true" />
                      Phiên gần nhất
                    </span>
                    <span className="font-mono text-[11px] tabular-nums text-ink-3">
                      {new Date(activeSession.updatedAt).toLocaleDateString('vi-VN')}
                    </span>
                  </div>

                  <div className="min-w-0">
                    <h2 className="truncate text-base font-semibold tracking-tight text-ink">
                      {activeSession.title}
                    </h2>
                    {activeSession.theme ? (
                      <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-ink-2">
                        {activeSession.theme}
                      </p>
                    ) : (
                      <p className="mt-1 text-xs text-ink-3">
                        {[
                          activeSession.musicalKey?.trim()
                            ? `Tông ${activeSession.musicalKey.trim()}`
                            : null,
                          activeSession.mood?.trim() || null,
                          'Sẵn sàng tiếp tục biên tập lời và nhịp.',
                        ]
                          .filter(Boolean)
                          .join(' · ')}
                      </p>
                    )}
                  </div>
                </div>

                <div className="space-y-3">
                  <dl className="grid grid-cols-3 gap-2 border-y border-line py-2.5 font-mono text-[11px] tabular-nums">
                    <div>
                      <dt className="text-[10px] uppercase text-ink-3">Nhịp</dt>
                      <dd className="mt-0.5 font-semibold text-ink">
                        {activeSession.beatGrid.bpm} · {activeSession.beatGrid.timeSignature.numerator}/
                        {activeSession.beatGrid.timeSignature.denominator}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[10px] uppercase text-ink-3">Vùng vần</dt>
                      <dd className="mt-0.5 font-semibold text-ink">
                        {DIALECT_LABEL[activeSession.dialect].replace('Miền ', '')}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[10px] uppercase text-ink-3">Bản thảo</dt>
                      <dd className="mt-0.5 font-semibold text-ink">{activeSessionLines} dòng</dd>
                    </div>
                  </dl>

                  <div className="flex flex-wrap items-center gap-2">
                    <Button
                      variant="primary"
                      size="sm"
                      className="flex-1"
                      onClick={() => void handleOpenProject(activeSession.id, 'workspace')}
                    >
                      <Play className="h-3.5 w-3.5" aria-hidden="true" />
                      Tiếp tục viết lời
                    </Button>
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => void handleOpenProject(activeSession.id, 'flow-lab')}
                    >
                      Flow Lab
                    </Button>
                  </div>
                </div>
              </div>
            ) : (
              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-2 border-b border-line pb-2">
                  <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.12em] text-ink-2">
                    Chuỗi tín hiệu sáng tác
                  </span>
                  <span className="font-mono text-[10px] uppercase tracking-wider text-beat">
                    01 → 04
                  </span>
                </div>
                <ol className="divide-y divide-line/70">
                  {SIGNAL_CHAIN_STEPS.map((item) => (
                    <li key={item.step} className="flex items-start gap-2.5 py-2 first:pt-0.5 last:pb-0">
                      <span className="mt-0.5 shrink-0 font-mono text-[11px] font-semibold tabular-nums text-beat">
                        {item.step}
                      </span>
                      <div className="min-w-0 text-xs leading-snug">
                        <span className="font-semibold text-ink">{item.label}: </span>
                        <span className="text-ink-2">{item.detail}</span>
                      </div>
                    </li>
                  ))}
                </ol>
              </div>
            )}
          </div>
        </div>
      </CanvasGridBeamHero>

      {/* Zone 2: Studio Rooms Index (All 5 Rooms — Hairline Ledger) */}
      <section aria-labelledby="studio-rooms-heading" className="space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <h2
            id="studio-rooms-heading"
            className="font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-ink-3"
          >
            Phòng chức năng · 05 khoang làm việc
          </h2>
          <span className="font-mono text-[11px] tabular-nums text-ink-3">
            {projects.length} bản thảo cục bộ
          </span>
        </div>

        <div className="border-y border-line divide-y divide-line">
          {STUDIO_ROOMS.map((room) => {
            const Icon = room.icon;
            return (
              <button
                key={room.view}
                type="button"
                onClick={() => setView(room.view)}
                className="group grid w-full grid-cols-[2rem_minmax(0,1fr)_auto] items-center gap-3 px-2 py-3 text-left transition-colors duration-150 hover:bg-hover/55 sm:grid-cols-[2.5rem_13.5rem_minmax(0,1fr)_auto] sm:px-3 sm:py-3.5"
              >
                <span className="font-mono text-xs font-medium tabular-nums text-ink-3 transition-colors group-hover:text-beat">
                  {room.index}
                </span>

                <div className="min-w-0">
                  <span className="flex items-center gap-2 text-sm font-semibold tracking-tight text-ink transition-colors group-hover:text-beat">
                    <Icon
                      className="h-4 w-4 shrink-0 text-ink-3 transition-colors group-hover:text-beat"
                      aria-hidden="true"
                    />
                    <span className="truncate">{room.title}</span>
                  </span>
                </div>

                <p className="hidden min-w-0 truncate text-xs text-ink-2 sm:block">
                  {room.desc}
                </p>

                <span className="inline-flex shrink-0 items-center gap-1.5 font-mono text-[10px] tracking-wider text-ink-3 transition-colors group-hover:text-ink">
                  <span className="hidden md:inline">{room.code}</span>
                  <ArrowUpRight
                    className="h-3.5 w-3.5 transition-transform duration-150 group-hover:-translate-y-0.5 group-hover:translate-x-0.5"
                    aria-hidden="true"
                  />
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Zone 3: Two-Column Lower Desk (Recent Tape Ledger + Compact Starter Presets) */}
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-[1.25fr_0.75fr] lg:items-start">
        {/* Left: Dự án gần đây (Master Tape Ledger) */}
        <section aria-labelledby="recent-projects-heading" className="min-w-0 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <h2
              id="recent-projects-heading"
              className="font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-ink-3"
            >
              Dự án gần đây
            </h2>
            {projects.length > 0 && (
              <Button variant="ghost" size="sm" onClick={() => setView('projects')}>
                Xem tất cả ({projects.length})
              </Button>
            )}
          </div>

          {recent.length === 0 ? (
            <EmptyState
              icon={<FolderOpen className="h-6 w-6" aria-hidden="true" />}
              title="Chưa có dự án nào trên thiết bị"
              description="Tạo dự án đầu tiên hoặc bấm vào một mẫu nhịp bên cạnh để mở ngay bàn viết lời, dò vần và lưới beat."
              action={
                <Button variant="primary" onClick={() => setNewOpen(true)}>
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  Tạo dự án đầu tiên
                </Button>
              }
            />
          ) : (
            <div className="overflow-hidden rounded-xl border border-line bg-panel divide-y divide-line">
              {recent.map((p, idx) => {
                const lineCount = p.sections.reduce((acc, s) => acc + s.lines.length, 0);
                const isCurrent = p.id === activeProjectId;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => void handleOpenProject(p.id)}
                    className="group flex w-full items-center justify-between gap-3 px-4 py-3 text-left transition-colors duration-150 hover:bg-hover/55"
                  >
                    <div className="flex min-w-0 flex-1 items-start gap-3">
                      <span className="mt-0.5 w-5 shrink-0 font-mono text-xs tabular-nums text-ink-3">
                        {String(idx + 1).padStart(2, '0')}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          {isCurrent && (
                            <span
                              className="studio-led bg-beat text-beat"
                              title="Phiên đang chọn"
                              aria-hidden="true"
                            />
                          )}
                          <h3 className="truncate text-sm font-semibold text-ink transition-colors group-hover:text-beat">
                            {p.title}
                          </h3>
                        </div>
                        <p className="mt-0.5 truncate text-xs text-ink-2">
                          {p.theme ||
                            [
                              p.musicalKey?.trim() ? `Tông ${p.musicalKey.trim()}` : null,
                              p.mood?.trim() || null,
                              `${p.sections.length} phần`,
                            ]
                              .filter(Boolean)
                              .join(' · ')}
                        </p>
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-3">
                      <div className="text-right font-mono text-[11px] tabular-nums text-ink-3">
                        <div className="text-ink-2">
                          {p.beatGrid.bpm} BPM · {DIALECT_LABEL[p.dialect].replace('Miền ', '')}
                        </div>
                        <div>{lineCount} dòng</div>
                      </div>
                      <ArrowUpRight
                        className="h-3.5 w-3.5 shrink-0 text-ink-3 transition-transform duration-150 group-hover:translate-x-0.5 group-hover:text-ink"
                        aria-hidden="true"
                      />
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </section>

        {/* Right: Mẫu khởi đầu nhanh (Compact Vertical Preset Strip) */}
        <section aria-labelledby="starter-presets-heading" className="min-w-0 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <h2
              id="starter-presets-heading"
              className="font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-ink-3"
            >
              Mẫu khởi đầu nhanh
            </h2>
            <span className="font-mono text-[10px] uppercase tracking-wider text-ink-3">
              Lời mẫu · BPM chuẩn
            </span>
          </div>

          <div className="overflow-hidden rounded-xl border border-line bg-panel divide-y divide-line">
            {STARTER_TEMPLATES.map((tpl) => (
              <button
                key={tpl.id}
                type="button"
                onClick={() => void handleStartFromTemplate(tpl)}
                className="group flex w-full items-center justify-between gap-3 px-3.5 py-2.5 text-left transition-colors duration-150 hover:bg-hover/55"
              >
                <div className="flex min-w-0 flex-1 items-center gap-3">
                  <span className="w-14 shrink-0 rounded border border-beat/30 bg-beat/10 px-1.5 py-0.5 text-center font-mono text-[10px] font-semibold tabular-nums text-beat">
                    {tpl.bpm} BPM
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xs font-semibold text-ink transition-colors group-hover:text-beat">
                      {tpl.name}
                    </p>
                    <p className="mt-0.5 truncate text-[11px] text-ink-2">
                      {tpl.description}
                    </p>
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-1.5 font-mono text-[10px] text-ink-3">
                  <span>{DIALECT_LABEL[tpl.dialect].replace('Miền ', '')}</span>
                  <ArrowUpRight
                    className="h-3 w-3 transition-transform duration-150 group-hover:translate-x-0.5 group-hover:text-ink"
                    aria-hidden="true"
                  />
                </div>
              </button>
            ))}
          </div>
        </section>
      </div>

      {/* Ghi chú quyền riêng tư */}
      <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-line pt-4 text-xs text-ink-3">
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-4 w-4 shrink-0 text-ok" aria-hidden="true" />
          <span>Mặc định lưu cục bộ · Đồng bộ tài khoản tùy chọn · File beat không rời thiết bị.</span>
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
