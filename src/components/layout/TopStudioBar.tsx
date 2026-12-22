import {
  Disc3,
  History,
  Menu,
  PanelRight,
  Pause,
  Play,
  Square,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { DIALECT_LABEL } from '../../shared/defaults';
import { clampBpm, formatPosition } from '../../shared/timing';
import type { Dialect } from '../../shared/types/phonology';
import { useFlowStore, useProjectStore, useUiStore } from '../../state';
import { Button, LiveEqualizer, SlidingPillTabs } from '../ui';

const DIALECTS: Dialect[] = ['north', 'central', 'south'];

export function TopStudioBar() {
  const activeProject = useProjectStore((s) =>
    s.projects.find((p) => p.id === s.activeProjectId) ?? null,
  );
  const saveStatus = useProjectStore((s) => s.saveStatus);
  const updateProject = useProjectStore((s) => s.updateProject);
  const saveVersion = useProjectStore((s) => s.saveVersion);

  const prefs = useUiStore((s) => s.prefs);
  const updatePrefs = useUiStore((s) => s.updatePrefs);
  const toggleRightPanel = useUiStore((s) => s.toggleRightPanel);
  const setMobileSidebarOpen = useUiStore((s) => s.setMobileSidebarOpen);
  const setMobileRightOpen = useUiStore((s) => s.setMobileRightOpen);
  const showToast = useUiStore((s) => s.showToast);

  const transport = useFlowStore((s) => s.transport);
  const togglePlay = useFlowStore((s) => s.togglePlay);
  const stop = useFlowStore((s) => s.stop);
  const setMetronome = useFlowStore((s) => s.setMetronome);
  const syncBeatGrid = useFlowStore((s) => s.syncBeatGrid);

  const currentDialect: Dialect = activeProject?.dialect ?? prefs.defaultDialect;
  const beatGrid = activeProject?.beatGrid ?? transport.beatGrid;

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
    <header className="relative z-20 flex h-12 shrink-0 items-center justify-between gap-3 border-b border-white/[0.07] bg-panel/90 px-3.5 backdrop-blur-md">
      {/* Trái: Menu mobile + Brand + Tên bài */}
      <div className="flex min-w-0 items-center gap-2.5">
        <Button
          variant="ghost"
          size="icon"
          className="md:hidden"
          aria-label="Mở thanh điều hướng"
          onClick={() => setMobileSidebarOpen(true)}
        >
          <Menu className="h-4 w-4" aria-hidden="true" />
        </Button>

        <div className="flex items-center gap-2">
          <div
            className={`flex h-7 w-7 items-center justify-center rounded-lg transition-colors duration-200 ${
              transport.isPlaying
                ? 'bg-beat/20 text-beat'
                : 'bg-white/[0.06] text-ink'
            }`}
          >
            <Disc3
              className={`h-4 w-4 ${transport.isPlaying ? 'ux-spin-slow' : ''}`}
              aria-hidden="true"
            />
          </div>
          <span className="hidden text-sm font-bold tracking-tight text-ink sm:inline">
            Rhythm Studio
          </span>
        </div>

        {activeProject && (
          <div className="hidden min-w-0 items-center gap-2 sm:flex">
            <span className="text-ink-3/60" aria-hidden="true">/</span>
            <span
              className="max-w-[140px] truncate text-xs font-medium text-ink-2 md:max-w-[210px]"
              title={activeProject.title}
            >
              {activeProject.title}
            </span>
          </div>
        )}
      </div>

      {/* Giữa: 1 viên thuốc Transport gọn gàng, không hộp lồng hộp */}
      <div className="flex h-8 items-center gap-1 rounded-full border border-white/[0.08] bg-white/[0.03] px-1.5">
        <button
          type="button"
          onClick={() => void togglePlay()}
          aria-label={transport.isPlaying ? 'Tạm dừng' : 'Phát nhịp'}
          className={`flex h-6 w-6 items-center justify-center rounded-full transition-all duration-150 active:scale-90 ${
            transport.isPlaying
              ? 'bg-beat text-canvas'
              : 'bg-white/[0.09] text-ink hover:bg-white/[0.16]'
          }`}
        >
          {transport.isPlaying ? (
            <Pause className="h-3 w-3" aria-hidden="true" />
          ) : (
            <Play className="h-3 w-3 translate-x-[0.5px]" aria-hidden="true" />
          )}
        </button>
        <button
          type="button"
          onClick={stop}
          aria-label="Dừng về đầu"
          className="flex h-6 w-6 items-center justify-center rounded-full text-ink-3 transition-colors hover:bg-white/[0.07] hover:text-ink"
        >
          <Square className="h-2.5 w-2.5" aria-hidden="true" />
        </button>

        <LiveEqualizer active={transport.isPlaying} />

        <div className="mx-0.5 hidden h-3.5 w-px bg-white/[0.08] sm:block" aria-hidden="true" />

        {/* BPM phẳng */}
        <div className="hidden items-center gap-0.5 font-mono text-xs tabular-nums sm:flex">
          <button
            type="button"
            onClick={() => handleBpmStep(-1)}
            aria-label="Giảm 1 BPM"
            className="flex h-5 w-5 items-center justify-center rounded-full text-ink-3 transition-colors hover:bg-white/[0.08] hover:text-ink"
          >
            -
          </button>
          <span className="min-w-[54px] text-center font-semibold text-ink">
            {beatGrid.bpm}{' '}
            <span className="text-[10px] font-medium tracking-wider text-ink-3">BPM</span>
          </span>
          <button
            type="button"
            onClick={() => handleBpmStep(1)}
            aria-label="Tăng 1 BPM"
            className="flex h-5 w-5 items-center justify-center rounded-full text-ink-3 transition-colors hover:bg-white/[0.08] hover:text-ink"
          >
            +
          </button>
        </div>

        <div className="mx-0.5 hidden h-3.5 w-px bg-white/[0.08] md:block" aria-hidden="true" />

        <span className="hidden px-1 font-mono text-[11px] font-medium text-ink-2 md:inline">
          {beatGrid.timeSignature.numerator}/{beatGrid.timeSignature.denominator}
        </span>

        <span
          className="hidden min-w-[48px] px-1 text-center font-mono text-[11px] tabular-nums text-ink-3 lg:inline"
          title="Bar.Beat.Tick"
        >
          {formatPosition(transport.currentTick, beatGrid.timeSignature)}
        </span>

        <div className="mx-0.5 hidden h-3.5 w-px bg-white/[0.08] md:block" aria-hidden="true" />

        <button
          type="button"
          onClick={() => setMetronome(!prefs.metronomeEnabled)}
          aria-label={prefs.metronomeEnabled ? 'Tắt máy đếm nhịp' : 'Bật máy đếm nhịp'}
          aria-pressed={prefs.metronomeEnabled}
          className={`flex h-6 items-center gap-1 rounded-full px-2 text-[11px] font-medium transition-colors duration-150 ${
            prefs.metronomeEnabled
              ? 'bg-beat/15 text-beat'
              : 'text-ink-3 hover:bg-white/[0.06] hover:text-ink'
          }`}
        >
          {prefs.metronomeEnabled ? (
            <Volume2 className="h-3 w-3" aria-hidden="true" />
          ) : (
            <VolumeX className="h-3 w-3" aria-hidden="true" />
          )}
          <span className="hidden xl:inline">Nhịp</span>
        </button>
      </div>

      {/* Phải: Phương ngữ SlidingPillTabs + LED lưu + Lưu bản + Toggle Right Panel */}
      <div className="flex items-center gap-2">
        <SlidingPillTabs
          role="group"
          ariaLabel="Chọn phương ngữ phát âm"
          size="sm"
          className="hidden h-8 rounded-full border-white/[0.08] bg-white/[0.03] px-1 lg:inline-flex"
          pillClassName="rounded-full bg-white/[0.11] ring-0 shadow-none"
          value={currentDialect}
          onChange={handleDialectChange}
          items={DIALECTS.map((d) => ({
            id: d,
            label: DIALECT_LABEL[d],
            shortLabel: DIALECT_LABEL[d].replace('Miền ', ''),
          }))}
        />

        {activeProject && (
          <span
            className="hidden items-center gap-1.5 px-1 text-[11px] text-ink-3 xl:inline-flex"
            title="Lưu cục bộ trên thiết bị"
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
            {saveStatus === 'saving' ? 'Đang lưu...' : 'Đã lưu'}
          </span>
        )}

        <Button
          variant="ghost"
          size="sm"
          onClick={() => void handleQuickSnapshot()}
          disabled={!activeProject}
          title="Lưu nhanh một mốc phiên bản"
          className="hidden h-8 rounded-full px-2.5 sm:inline-flex"
        >
          <History className="h-3.5 w-3.5" aria-hidden="true" />
          <span className="hidden md:inline">Lưu bản</span>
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
    </header>
  );
}
