import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { useShallow } from 'zustand/react/shallow';
import {
  Cloud,
  Disc3,
  History,
  Keyboard,
  LogIn,
  Menu,
  PanelRight,
  Pause,
  Play,
  Square,
  UserCheck,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { DIALECT_LABEL } from '../../shared/defaults';
import { clampBpm, formatPosition } from '../../shared/timing';
import type { Dialect } from '../../shared/types/phonology';
import { useAuthStore } from '../../state/useAuthStore';
import { useFlowStore } from '../../state/useFlowStore';
import { useProjectStore } from '../../state/useProjectStore';
import { useUiStore } from '../../state/useUiStore';
import { Button, Modal } from '../ui';
import { ThemeRevealToggle } from './ThemeRevealToggle';

const DIALECTS: Dialect[] = ['north', 'central', 'south'];

export function TopStudioBar() {
  const activeProject = useProjectStore(
    useShallow((s) => {
      const p = s.projects.find((item) => item.id === s.activeProjectId);
      if (!p) return null;
      return {
        id: p.id,
        title: p.title,
        dialect: p.dialect,
        beatGrid: p.beatGrid,
      };
    }),
  );
  const saveStatus = useProjectStore((s) => s.saveStatus);
  const updateProject = useProjectStore((s) => s.updateProject);
  const saveVersion = useProjectStore((s) => s.saveVersion);

  const prefs = useUiStore((s) => s.prefs);
  const updatePrefs = useUiStore((s) => s.updatePrefs);
  const toggleRightPanel = useUiStore((s) => s.toggleRightPanel);
  const setMobileSidebarOpen = useUiStore((s) => s.setMobileSidebarOpen);
  const setMobileRightOpen = useUiStore((s) => s.setMobileRightOpen);
  const setView = useUiStore((s) => s.setView);
  const showToast = useUiStore((s) => s.showToast);

  const transport = useFlowStore((s) => s.transport);
  const togglePlay = useFlowStore((s) => s.togglePlay);
  const stop = useFlowStore((s) => s.stop);
  const setMetronome = useFlowStore((s) => s.setMetronome);
  const syncBeatGrid = useFlowStore((s) => s.syncBeatGrid);

  const user = useAuthStore((s) => s.user);
  const syncStatus = useAuthStore((s) => s.syncStatus);

  const currentDialect: Dialect = activeProject?.dialect ?? prefs.defaultDialect;
  const experienceMode = prefs.experienceMode ?? 'beginner';
  const beatGrid = activeProject?.beatGrid ?? transport.beatGrid;
  const saveLabel =
    saveStatus === 'error'
      ? 'Lỗi lưu'
      : saveStatus === 'saving'
        ? 'Đang lưu...'
        : 'Đã lưu';
  const saveTitle =
    saveStatus === 'error'
      ? 'Lỗi lưu cục bộ trên thiết bị'
      : saveStatus === 'saving'
        ? 'Đang lưu cục bộ trên thiết bị...'
        : 'Đã lưu cục bộ trên thiết bị';
  const [shortcutsOpen, setShortcutsOpen] = useState(false);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== '?' || e.ctrlKey || e.metaKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target?.isContentEditable) {
        return;
      }
      e.preventDefault();
      setShortcutsOpen((prev) => !prev);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const handleDialectChange = (d: Dialect) => {
    updatePrefs({ defaultDialect: d });
    if (activeProject) {
      void updateProject({ dialect: d });
    }
  };

  const handleBpmStep = (delta: number) => {
    const nextBpm = clampBpm(beatGrid.bpm + delta);
    const nextGrid = { ...beatGrid, bpm: nextBpm };
    syncBeatGrid(nextGrid);
    if (activeProject) {
      void updateProject({ beatGrid: nextGrid });
    }
  };

  const handleQuickSnapshot = async () => {
    if (!activeProject) {
      showToast('Hãy tạo hoặc mở một dự án trước khi lưu phiên bản.', 'warn');
      return;
    }
    const label = `Bản lưu ${new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })}`;
    await saveVersion('manual', label);
    showToast(`Đã lưu phiên bản "${label}"`, 'ok');
  };

  return (
    <header className="relative z-20 flex h-[52px] shrink-0 items-center justify-between gap-1.5 border-b border-line bg-panel px-2.5 sm:px-3">
      {/* Trái: Menu mobile + Brand + Tên bài */}
      <div className="flex min-w-0 items-center gap-1.5 sm:gap-2">
        <Button
          variant="ghost"
          size="icon"
          className="shrink-0 md:hidden"
          aria-label="Mở thanh điều hướng"
          onClick={() => setMobileSidebarOpen(true)}
        >
          <Menu className="h-4 w-4" aria-hidden="true" />
        </Button>

        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-beat/35 bg-beat/15 text-beat">
            <Disc3 className="h-4 w-4" aria-hidden="true" />
          </div>
          <span className="hidden shrink-0 whitespace-nowrap text-sm font-bold tracking-tight text-ink sm:inline">
            Rhythm Studio
          </span>
        </div>

        {activeProject && (
          <div className="hidden min-w-0 items-center gap-1.5 sm:flex">
            <span className="h-4 w-px shrink-0 bg-line" aria-hidden="true" />
            <button
              type="button"
              onClick={() => setView('workspace')}
              className="min-w-0 max-w-[140px] truncate rounded-md border border-line bg-elevated px-2 py-0.5 text-xs font-medium text-ink-2 transition-colors duration-150 hover:border-beat/45 hover:bg-hover hover:text-ink active:translate-y-[0.5px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-beat"
              title={`Mở phòng viết lời: ${activeProject.title}`}
            >
              {activeProject.title}
            </button>
          </div>
        )}
      </div>

      {/* Giữa: Hardware DAW Transport Console Well */}
      <div className="studio-well flex shrink-0 items-center gap-1 rounded-xl px-1.5 py-1 sm:gap-1.5 sm:px-2">
        <button
          type="button"
          onClick={() => void togglePlay()}
          aria-label={transport.isPlaying ? 'Tạm dừng' : 'Phát nhịp'}
          className={`flex h-7 w-7 items-center justify-center rounded-lg transition-all duration-150 ${
            transport.isPlaying
              ? 'bg-beat text-[#0A0D12] shadow-sm'
              : 'border border-line bg-panel text-ink hover:border-beat/50 hover:text-beat'
          }`}
        >
          {transport.isPlaying ? (
            <Pause className="h-3.5 w-3.5" aria-hidden="true" />
          ) : (
            <Play className="h-3.5 w-3.5" aria-hidden="true" />
          )}
        </button>
        <button
          type="button"
          onClick={stop}
          aria-label="Dừng về đầu"
          className="flex h-7 w-7 items-center justify-center rounded-lg text-ink-2 transition-colors hover:bg-hover hover:text-ink"
        >
          <Square className="h-3 w-3" aria-hidden="true" />
        </button>

        <div className="mx-0.5 hidden h-4 w-px bg-line sm:block" aria-hidden="true" />

        {/* Compact Mobile BPM Readout */}
        <span className="rounded-md border border-line bg-panel px-1.5 py-0.5 font-mono text-[11px] font-semibold tabular-nums text-ink sm:hidden">
          {beatGrid.bpm}
        </span>

        {/* BPM LCD Readout */}
        <div className="hidden items-center gap-1 font-mono text-xs tabular-nums sm:flex">
          <button
            type="button"
            onClick={() => handleBpmStep(-1)}
            aria-label="Giảm 1 BPM"
            className="flex h-6 w-6 items-center justify-center rounded-md border border-line bg-panel text-ink-2 transition-colors hover:bg-hover hover:text-ink"
          >
            -
          </button>
          <div className="flex min-w-[68px] items-baseline justify-center gap-1 rounded-md border border-line bg-panel px-2 py-0.5">
            <span className="font-semibold text-ink">{beatGrid.bpm}</span>
            <span className="text-[9px] font-semibold tracking-wider text-ink-3">BPM</span>
          </div>
          <button
            type="button"
            onClick={() => handleBpmStep(1)}
            aria-label="Tăng 1 BPM"
            className="flex h-6 w-6 items-center justify-center rounded-md border border-line bg-panel text-ink-2 transition-colors hover:bg-hover hover:text-ink"
          >
            +
          </button>
        </div>

        <span className="hidden rounded-md border border-line bg-panel px-1.5 py-0.5 font-mono text-[11px] font-medium text-ink-2 md:inline">
          {beatGrid.timeSignature.numerator}/{beatGrid.timeSignature.denominator}
        </span>

        <span
          className="hidden min-w-[60px] rounded-md border border-line bg-panel px-1.5 py-0.5 text-center font-mono text-[11px] font-medium tabular-nums text-ink lg:inline"
          title="Bar.Beat.Tick"
        >
          {formatPosition(transport.currentTick, beatGrid.timeSignature)}
        </span>

        <button
          type="button"
          onClick={() => setMetronome(!prefs.metronomeEnabled)}
          aria-label={prefs.metronomeEnabled ? 'Tắt máy đếm nhịp' : 'Bật máy đếm nhịp'}
          aria-pressed={prefs.metronomeEnabled}
          className={`flex h-7 shrink-0 items-center gap-1 whitespace-nowrap rounded-lg px-2 text-[11px] font-semibold transition-all duration-150 ${
            prefs.metronomeEnabled
              ? 'border border-beat/40 bg-beat/15 text-beat'
              : 'text-ink-2 hover:bg-hover hover:text-ink'
          }`}
        >
          {prefs.metronomeEnabled ? (
            <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
          ) : (
            <VolumeX className="h-3.5 w-3.5" aria-hidden="true" />
          )}
          <span className="hidden xl:inline">Nhịp</span>
        </button>
      </div>

      {/* Phải: Phương ngữ + LED lưu + Nút lưu phiên bản + Sáng/Tối (#219) + Tài khoản + Toggle Right Panel */}
      <div className="flex shrink-0 items-center gap-1.5">
        <div
          className="studio-tab-rail hidden shrink-0 xl:inline-flex"
          role="group"
          aria-label="Chọn phương ngữ phát âm"
        >
          {DIALECTS.map((d) => (
            <button
              key={d}
              type="button"
              onClick={() => handleDialectChange(d)}
              className={`shrink-0 whitespace-nowrap rounded-md px-1.5 py-0.5 text-[11px] font-medium transition-all duration-150 ${
                currentDialect === d
                  ? 'border border-line bg-panel font-semibold text-ink shadow-sm'
                  : 'text-ink-3 hover:text-ink-2'
              }`}
            >
              {DIALECT_LABEL[d].replace('Miền ', '')}
            </button>
          ))}
        </div>

        {activeProject && (
          <span
            role="status"
            aria-label={saveTitle}
            className="hidden h-7 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md border border-line bg-elevated px-2 text-[11px] font-medium text-ink-3 md:inline-flex"
            title={saveTitle}
          >
            <span
              className={`studio-led ${
                saveStatus === 'error'
                  ? 'bg-danger text-danger'
                  : saveStatus === 'saving'
                    ? 'bg-beat text-beat'
                    : 'bg-ok text-ok'
              }`}
              aria-hidden="true"
            />
            <span className="hidden 2xl:inline">{saveLabel}</span>
          </span>
        )}

        <Button
          variant="secondary"
          size="sm"
          onClick={() => void handleQuickSnapshot()}
          disabled={!activeProject}
          title="Lưu nhanh một mốc phiên bản"
          className="hidden shrink-0 whitespace-nowrap md:inline-flex"
        >
          <History className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span className="hidden whitespace-nowrap lg:inline">Lưu bản</span>
        </Button>

        {/* Chế độ trải nghiệm: Người mới / Chuyên nghiệp */}
        <div
          className="studio-tab-rail hidden shrink-0 lg:inline-flex"
          role="group"
          aria-label="Chế độ trải nghiệm"
          title="Chuyển đổi giữa giao diện hướng dẫn cho Người mới và giao diện gọn cho Chuyên nghiệp"
        >
          <button
            type="button"
            onClick={() => updatePrefs({ experienceMode: 'beginner' })}
            className={`shrink-0 whitespace-nowrap rounded-md px-1.5 py-0.5 text-[11px] font-medium transition-all duration-150 ${
              experienceMode === 'beginner'
                ? 'border border-line bg-panel font-semibold text-ink shadow-sm'
                : 'text-ink-3 hover:text-ink-2'
            }`}
          >
            Người mới
          </button>
          <button
            type="button"
            onClick={() => updatePrefs({ experienceMode: 'pro' })}
            className={`shrink-0 whitespace-nowrap rounded-md px-1.5 py-0.5 text-[11px] font-medium transition-all duration-150 ${
              experienceMode === 'pro'
                ? 'border border-line bg-panel font-semibold text-ink shadow-sm'
                : 'text-ink-3 hover:text-ink-2'
            }`}
          >
            Chuyên nghiệp
          </button>
        </div>

        <ThemeRevealToggle />

        {user ? (
          <button
            type="button"
            onClick={() => setView('settings')}
            aria-label={`Tài khoản ${user.displayName || user.email || 'đã đăng nhập'}`}
            title={`Đang đồng bộ: ${user.email || 'Tài khoản'}`}
            className="inline-flex h-8 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-ok/35 bg-ok/10 px-2.5 text-xs font-medium text-ink transition-colors hover:border-ok/60"
          >
            {syncStatus === 'syncing' ? (
              <Cloud className="h-3.5 w-3.5 shrink-0 animate-pulse text-beat" aria-hidden="true" />
            ) : (
              <UserCheck className="h-3.5 w-3.5 shrink-0 text-ok" aria-hidden="true" />
            )}
            <span className="hidden max-w-[96px] truncate whitespace-nowrap sm:inline">
              {user.displayName || user.email?.split('@')[0] || 'Tài khoản'}
            </span>
          </button>
        ) : (
          <a
            href="./signin.html"
            aria-label="Đăng nhập tài khoản"
            data-testid="open-auth-btn"
            className="inline-flex h-7 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md border border-line bg-elevated px-2.5 text-xs font-medium text-ink transition-colors hover:bg-hover"
          >
            <LogIn className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span className="hidden shrink-0 whitespace-nowrap sm:inline">Đăng nhập</span>
          </a>
        )}

        <Button
          variant="ghost"
          size="icon"
          aria-label="Phím tắt bàn phím (?)"
          title="Phím tắt bàn phím (?)"
          onClick={() => setShortcutsOpen(true)}
          className="hidden sm:inline-flex"
        >
          <Keyboard className="h-4 w-4" aria-hidden="true" />
        </Button>

        <Button
          variant="ghost"
          size="icon"
          aria-label={prefs.rightPanelCollapsed ? 'Mở bảng gợi ý bên phải' : 'Thu gọn bảng bên phải'}
          onClick={() => {
            if (window.innerWidth < 1280) {
              setMobileRightOpen(true);
            } else {
              toggleRightPanel();
            }
          }}
        >
          <PanelRight className="h-4 w-4" aria-hidden="true" />
        </Button>
      </div>

      {shortcutsOpen &&
        typeof document !== 'undefined' &&
        createPortal(
          <Modal
            open={shortcutsOpen}
            onClose={() => setShortcutsOpen(false)}
            title="Phím tắt Rhythm Studio"
            subtitle="Thao tác nhanh khi không nhập liệu trong ô văn bản."
          >
            <div className="space-y-2 text-xs">
              {[
                { key: 'Space', desc: 'Phát / Tạm dừng nhịp' },
                { key: 'Ctrl + S', desc: 'Lưu nhanh phiên bản dự án' },
                { key: '?', desc: 'Mở / Đóng bảng phím tắt này' },
                { key: 'Esc', desc: 'Đóng hộp thoại hiện tại' },
              ].map((item) => (
                <div
                  key={item.key}
                  className="flex items-center justify-between rounded-xl border border-line bg-elevated px-3 py-2"
                >
                  <span className="text-ink-2">{item.desc}</span>
                  <kbd className="rounded-md border border-line bg-panel px-2 py-0.5 font-mono text-[11px] font-semibold text-ink">
                    {item.key}
                  </kbd>
                </div>
              ))}
            </div>
          </Modal>,
          document.body,
        )}
    </header>
  );
}
