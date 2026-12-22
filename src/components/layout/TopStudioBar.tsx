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
import { Button } from '../ui';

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
    <header className="relative z-20 flex h-[52px] shrink-0 items-center justify-between gap-2 border-b border-white/[0.08] bg-panel/95 px-3 shadow-[0_1px_0_rgba(255,255,255,0.03)] backdrop-blur-md">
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
          <div className="flex h-7 w-7 items-center justify-center rounded-lg border border-beat/35 bg-gradient-to-br from-beat/25 to-beat/5 text-beat shadow-[0_0_14px_-4px_rgba(245,158,11,0.5)]">
            <Disc3 className="h-4 w-4" aria-hidden="true" />
          </div>
          <span className="hidden text-sm font-bold tracking-tight text-ink sm:inline">
            Rhythm Studio
          </span>
        </div>

        {activeProject && (
          <div className="hidden min-w-0 items-center gap-2 sm:flex">
            <span className="h-4 w-px bg-line" aria-hidden="true" />
            <span
              className="max-w-[140px] truncate rounded-md border border-white/[0.06] bg-elevated/60 px-2 py-0.5 text-xs font-medium text-ink-2 md:max-w-[210px]"
              title={activeProject.title}
            >
              {activeProject.title}
            </span>
          </div>
        )}
      </div>

      {/* Giữa: Hardware DAW Transport Console Well */}
      <div className="studio-well flex items-center gap-1.5 rounded-xl px-2 py-1">
        <button
          type="button"
          onClick={() => void togglePlay()}
          aria-label={transport.isPlaying ? 'Tạm dừng' : 'Phát nhịp'}
          className={`flex h-7 w-7 items-center justify-center rounded-lg transition-all duration-150 ${
            transport.isPlaying
              ? 'bg-gradient-to-b from-beat to-[#D97706] text-canvas shadow-[0_0_14px_-2px_rgba(245,158,11,0.75)]'
              : 'border border-white/10 bg-elevated text-ink hover:border-beat/40 hover:text-beat'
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
          className="flex h-7 w-7 items-center justify-center rounded-lg text-ink-2 transition-colors hover:bg-white/[0.07] hover:text-ink"
        >
          <Square className="h-3 w-3" aria-hidden="true" />
        </button>

        <div className="mx-0.5 hidden h-4 w-px bg-white/10 sm:block" aria-hidden="true" />

        {/* BPM LCD Readout */}
        <div className="hidden items-center gap-1 font-mono text-xs tabular-nums sm:flex">
          <button
            type="button"
            onClick={() => handleBpmStep(-1)}
            aria-label="Giảm 1 BPM"
            className="flex h-6 w-5 items-center justify-center rounded text-ink-2 transition-colors hover:bg-white/[0.08] hover:text-ink"
          >
            -
          </button>
          <div className="flex min-w-[68px] items-baseline justify-center gap-1 rounded-md border border-white/[0.06] bg-panel/90 px-2 py-0.5">
            <span className="font-semibold text-beat">{beatGrid.bpm}</span>
            <span className="text-[9px] font-semibold tracking-wider text-ink-3">BPM</span>
          </div>
          <button
            type="button"
            onClick={() => handleBpmStep(1)}
            aria-label="Tăng 1 BPM"
            className="flex h-6 w-5 items-center justify-center rounded text-ink-2 transition-colors hover:bg-white/[0.08] hover:text-ink"
          >
            +
          </button>
        </div>

        <span className="hidden rounded-md border border-white/[0.06] bg-elevated/70 px-1.5 py-0.5 font-mono text-[11px] font-medium text-ink-2 md:inline">
          {beatGrid.timeSignature.numerator}/{beatGrid.timeSignature.denominator}
        </span>

        <span
          className="hidden min-w-[60px] rounded-md bg-panel/80 px-1.5 py-0.5 text-center font-mono text-[11px] tabular-nums text-info lg:inline"
          title="Bar.Beat.Tick"
        >
          {formatPosition(transport.currentTick, beatGrid.timeSignature)}
        </span>

        <button
          type="button"
          onClick={() => setMetronome(!prefs.metronomeEnabled)}
          aria-label={prefs.metronomeEnabled ? 'Tắt máy đếm nhịp' : 'Bật máy đếm nhịp'}
          aria-pressed={prefs.metronomeEnabled}
          className={`flex h-7 items-center gap-1.5 rounded-lg px-2 text-[11px] font-semibold transition-all duration-150 ${
            prefs.metronomeEnabled
              ? 'border border-beat/40 bg-beat/15 text-beat'
              : 'text-ink-2 hover:bg-white/[0.07] hover:text-ink'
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

      {/* Phải: Phương ngữ + LED lưu + Nút lưu phiên bản + Toggle Right Panel */}
      <div className="flex items-center gap-1.5">
        <div
          className="studio-tab-rail hidden lg:inline-flex"
          role="group"
          aria-label="Chọn phương ngữ phát âm"
        >
          {DIALECTS.map((d) => (
            <button
              key={d}
              type="button"
              onClick={() => handleDialectChange(d)}
              className={`rounded-md px-2 py-0.5 text-[11px] font-medium transition-all duration-150 ${
                currentDialect === d
                  ? 'bg-elevated text-beat shadow-sm'
                  : 'text-ink-3 hover:text-ink-2'
              }`}
            >
              {DIALECT_LABEL[d].replace('Miền ', '')}
            </button>
          ))}
        </div>

        {activeProject && (
          <span
            className="hidden items-center gap-1.5 rounded-md border border-white/[0.06] bg-canvas/70 px-2 py-1 text-[11px] text-ink-3 xl:inline-flex"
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
            {saveStatus === 'saving' ? 'Đang lưu...' : 'Đã lưu cục bộ'}
          </span>
        )}

        <Button
          variant="secondary"
          size="sm"
          onClick={() => void handleQuickSnapshot()}
          disabled={!activeProject}
          title="Lưu nhanh một mốc phiên bản"
          className="hidden sm:inline-flex"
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
