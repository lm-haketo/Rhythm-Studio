import {
  CheckCircle2,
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
    <header className="flex h-12 shrink-0 items-center justify-between gap-2 border-b border-line bg-panel/85 px-3 backdrop-blur-md">
      {/* Trái: Menu mobile + Brand + Tên bài */}
      <div className="flex min-w-0 items-center gap-2">
        <Button
          variant="ghost"
          size="icon"
          className="md:hidden"
          aria-label="Mở thanh điều hướng"
          onClick={() => setMobileSidebarOpen(true)}
        >
          <Menu className="h-4 w-4" />
        </Button>

        <div className="flex items-center gap-2">
          <div
            className={`flex h-7 w-7 items-center justify-center rounded-lg border transition-all duration-300 ${
              transport.isPlaying
                ? 'border-beat/45 bg-beat/20 text-beat shadow-[0_0_16px_-4px_rgba(245,158,11,0.55)]'
                : 'border-beat/20 bg-beat/10 text-beat'
            }`}
          >
            <Disc3 className={`h-4 w-4 ${transport.isPlaying ? 'ux-spin-slow' : ''}`} />
          </div>
          <span className="hidden text-sm font-bold tracking-tight text-ink sm:inline">
            Rhythm Studio
          </span>
        </div>

        {activeProject && (
          <>
            <span className="hidden text-ink-3 sm:inline">/</span>
            <span
              className="max-w-[140px] truncate text-xs font-medium text-ink-2 sm:max-w-[220px]"
              title={activeProject.title}
            >
              {activeProject.title}
            </span>
          </>
        )}
      </div>

      {/* Giữa: Mini Transport DAW */}
      <div className="flex items-center gap-1.5 rounded-lg border border-line/90 bg-canvas/85 px-2 py-1 shadow-[inset_0_1px_0_rgba(255,255,255,0.04)]">
        <button
          type="button"
          onClick={() => void togglePlay()}
          aria-label={transport.isPlaying ? 'Tạm dừng' : 'Phát nhịp'}
          className={`flex h-6 w-6 items-center justify-center rounded-md transition-all duration-200 active:scale-90 ${
            transport.isPlaying
              ? 'bg-beat text-canvas shadow-[0_0_14px_-2px_rgba(245,158,11,0.75)]'
              : 'bg-elevated text-ink hover:bg-hover'
          }`}
        >
          {transport.isPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
        </button>

        <LiveEqualizer active={transport.isPlaying} />
        <button
          type="button"
          onClick={stop}
          aria-label="Dừng về đầu"
          className="flex h-6 w-6 items-center justify-center rounded-md text-ink-2 hover:bg-hover hover:text-ink"
        >
          <Square className="h-3 w-3" />
        </button>

        <div className="mx-1 hidden h-4 w-px bg-line sm:block" />

        <div className="hidden items-center gap-1 font-mono text-xs tabular-nums sm:flex">
          <button
            type="button"
            onClick={() => handleBpmStep(-1)}
            aria-label="Giảm 1 BPM"
            className="h-5 w-5 rounded text-ink-2 hover:bg-hover hover:text-ink"
          >
            -
          </button>
          <span className="min-w-[56px] text-center font-semibold text-beat">
            {beatGrid.bpm} <span className="text-[10px] font-normal text-ink-3">BPM</span>
          </span>
          <button
            type="button"
            onClick={() => handleBpmStep(1)}
            aria-label="Tăng 1 BPM"
            className="h-5 w-5 rounded text-ink-2 hover:bg-hover hover:text-ink"
          >
            +
          </button>
        </div>

        <span className="hidden rounded bg-elevated px-1.5 py-0.5 font-mono text-[11px] text-ink-2 md:inline">
          {beatGrid.timeSignature.numerator}/{beatGrid.timeSignature.denominator}
        </span>

        <span
          className="hidden min-w-[54px] text-right font-mono text-[11px] tabular-nums text-ink-3 lg:inline"
          title="Bar.Beat.Tick"
        >
          {formatPosition(transport.currentTick, beatGrid.timeSignature)}
        </span>

        <button
          type="button"
          onClick={() => setMetronome(!prefs.metronomeEnabled)}
          aria-label={prefs.metronomeEnabled ? 'Tắt máy đếm nhịp' : 'Bật máy đếm nhịp'}
          aria-pressed={prefs.metronomeEnabled}
          className={`flex h-6 items-center gap-1 rounded-md px-1.5 text-[11px] font-medium transition-colors ${
            prefs.metronomeEnabled
              ? 'bg-beat/20 text-beat'
              : 'text-ink-2 hover:bg-hover hover:text-ink'
          }`}
        >
          {prefs.metronomeEnabled ? (
            <Volume2 className="h-3.5 w-3.5" />
          ) : (
            <VolumeX className="h-3.5 w-3.5" />
          )}
          <span className="hidden xl:inline">Nhịp</span>
        </button>
      </div>

      {/* Phải: Phương ngữ + Trạng thái lưu + Nút lưu phiên bản + Toggle Right Panel */}
      <div className="flex items-center gap-1.5">
        <SlidingPillTabs
          role="group"
          ariaLabel="Chọn phương ngữ phát âm"
          size="sm"
          className="hidden lg:inline-flex"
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
            className="hidden items-center gap-1 text-[11px] text-ink-3 xl:flex"
            title="Lưu cục bộ trên thiết bị"
          >
            <CheckCircle2
              className={`h-3.5 w-3.5 ${saveStatus === 'error' ? 'text-danger' : 'text-ok'}`}
            />
            {saveStatus === 'saving' ? 'Đang lưu...' : 'Đã lưu cục bộ'}
          </span>
        )}

        <Button
          variant="ghost"
          size="sm"
          onClick={() => void handleQuickSnapshot()}
          disabled={!activeProject}
          title="Lưu nhanh một mốc phiên bản"
          className="hidden sm:inline-flex"
        >
          <History className="h-3.5 w-3.5" />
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
          <PanelRight className="h-4 w-4" />
        </Button>
      </div>
    </header>
  );
}
