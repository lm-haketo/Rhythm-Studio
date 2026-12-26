import { useShallow } from 'zustand/react/shallow';
import { History, Pause, Play, Square, Volume2, VolumeX } from 'lucide-react';
import { clampBpm, formatPosition } from '../../shared/timing';
import { useFlowStore } from '../../state/useFlowStore';
import { useProjectStore } from '../../state/useProjectStore';
import { useUiStore } from '../../state/useUiStore';
import { Button } from '../ui';

export function BottomTransportBar() {
  const activeProject = useProjectStore(
    useShallow((s) => {
      const p = s.projects.find((item) => item.id === s.activeProjectId);
      if (!p) return null;
      return {
        id: p.id,
        title: p.title,
        beatGrid: p.beatGrid,
      };
    }),
  );
  const saveStatus = useProjectStore((s) => s.saveStatus);
  const updateProject = useProjectStore((s) => s.updateProject);
  const saveVersion = useProjectStore((s) => s.saveVersion);

  const prefs = useUiStore((s) => s.prefs);
  const updatePrefs = useUiStore((s) => s.updatePrefs);
  const setView = useUiStore((s) => s.setView);
  const showToast = useUiStore((s) => s.showToast);

  const transport = useFlowStore((s) => s.transport);
  const togglePlay = useFlowStore((s) => s.togglePlay);
  const stop = useFlowStore((s) => s.stop);
  const setMetronome = useFlowStore((s) => s.setMetronome);
  const syncBeatGrid = useFlowStore((s) => s.syncBeatGrid);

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
    const label = `Bản lưu ${new Date().toLocaleTimeString('vi-VN', {
      hour: '2-digit',
      minute: '2-digit',
    })}`;
    await saveVersion('manual', label);
    showToast(`Đã lưu phiên bản "${label}"`, 'ok');
  };

  return (
    <div
      role="region"
      aria-label="Thanh điều khiển phát nhịp và studio"
      className="relative z-20 flex h-[44px] w-full shrink-0 items-center border-t border-line bg-panel/95 backdrop-blur-md md:h-[56px]"
    >
      {/* Mobile Mini-Player (< md) */}
      <div className="flex h-full w-full items-center justify-between gap-2 px-3 md:hidden">
        <div className="flex min-w-0 flex-1 items-center gap-2">
          <button
            type="button"
            onClick={() => void togglePlay()}
            aria-label={transport.isPlaying ? 'Tạm dừng' : 'Phát nhịp'}
            className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-beat focus-visible:ring-offset-1 focus-visible:ring-offset-panel ${
              transport.isPlaying
                ? 'bg-beat text-[#0A0D12] shadow-sm hover:brightness-110'
                : 'bg-ink text-canvas shadow-sm hover:opacity-90'
            }`}
          >
            {transport.isPlaying ? (
              <Pause className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <Play className="ml-0.5 h-3.5 w-3.5" aria-hidden="true" />
            )}
          </button>

          <div className="flex min-w-0 flex-1 flex-col justify-center">
            {activeProject ? (
              <button
                type="button"
                onClick={() => setView('workspace')}
                title={`Mở phòng viết lời: ${activeProject.title}`}
                className="max-w-[130px] truncate text-left text-xs font-semibold leading-tight text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-beat"
              >
                {activeProject.title}
              </button>
            ) : (
              <span className="max-w-[130px] truncate text-xs font-semibold leading-tight text-ink">
                Nhịp studio
              </span>
            )}
            <span className="font-mono text-[10px] font-medium leading-tight tabular-nums text-ink-3">
              {beatGrid.bpm} BPM
            </span>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1">
          <button
            type="button"
            onClick={stop}
            aria-label="Dừng về đầu"
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-ink-2 transition-colors hover:bg-hover hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-beat"
          >
            <Square className="h-3 w-3" aria-hidden="true" />
          </button>

          <div className="flex shrink-0 items-center overflow-hidden rounded-lg border border-line bg-elevated font-mono text-xs">
            <button
              type="button"
              onClick={() => handleBpmStep(-1)}
              aria-label="Giảm 1 BPM"
              className="flex h-7 w-7 items-center justify-center text-ink-2 transition-colors hover:bg-hover hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-beat"
            >
              -
            </button>
            <span className="h-3.5 w-px bg-line" aria-hidden="true" />
            <button
              type="button"
              onClick={() => handleBpmStep(1)}
              aria-label="Tăng 1 BPM"
              className="flex h-7 w-7 items-center justify-center text-ink-2 transition-colors hover:bg-hover hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-beat"
            >
              +
            </button>
          </div>

          <button
            type="button"
            onClick={() => setMetronome(!prefs.metronomeEnabled)}
            aria-label={prefs.metronomeEnabled ? 'Tắt máy đếm nhịp' : 'Bật máy đếm nhịp'}
            aria-pressed={prefs.metronomeEnabled}
            className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-beat ${
              prefs.metronomeEnabled
                ? 'border border-beat/40 bg-beat/15 text-beat'
                : 'border border-transparent text-ink-2 hover:bg-hover hover:text-ink'
            }`}
          >
            {prefs.metronomeEnabled ? (
              <Volume2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            ) : (
              <VolumeX className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {/* Desktop 3-Column Transport (>= md) */}
      <div className="hidden h-full w-full items-center justify-between px-3.5 md:flex lg:grid lg:grid-cols-[1fr_auto_1fr] lg:gap-3">
        {/* Trái (Spotify-style Track Info + Save LED + Lưu bản) */}
        <div className="flex min-w-0 items-center gap-2">
          {activeProject ? (
            <button
              type="button"
              onClick={() => setView('workspace')}
              title={`Mở phòng viết lời: ${activeProject.title}`}
              className="min-w-0 max-w-[160px] truncate rounded-md border border-transparent px-1.5 py-1 text-left text-xs font-semibold text-ink transition-colors hover:border-line hover:bg-elevated focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-beat lg:max-w-[190px]"
            >
              {activeProject.title}
            </button>
          ) : (
            <span className="truncate px-1 text-xs font-medium text-ink-3">Chưa mở dự án</span>
          )}

          {activeProject && (
            <span
              role="status"
              aria-label={saveTitle}
              title={saveTitle}
              className="inline-flex h-7 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md border border-line bg-elevated px-2 text-[11px] font-medium text-ink-3"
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
              <span className="hidden xl:inline">{saveLabel}</span>
            </span>
          )}

          <Button
            variant="secondary"
            size="sm"
            onClick={() => void handleQuickSnapshot()}
            disabled={!activeProject}
            title="Lưu nhanh một mốc phiên bản"
            className="shrink-0 whitespace-nowrap"
          >
            <History className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span className="whitespace-nowrap">Lưu bản</span>
          </Button>
        </div>

        {/* Giữa (Spotify / Apple Music Center Player Controls) */}
        <div className="flex shrink-0 items-center justify-center gap-2">
          <button
            type="button"
            onClick={stop}
            aria-label="Dừng về đầu"
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-ink-2 transition-colors hover:bg-hover hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-beat"
          >
            <Square className="h-3 w-3" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={() => void togglePlay()}
            aria-label={transport.isPlaying ? 'Tạm dừng' : 'Phát nhịp'}
            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-beat focus-visible:ring-offset-1 focus-visible:ring-offset-panel ${
              transport.isPlaying
                ? 'bg-beat text-[#0A0D12] shadow-sm hover:brightness-110'
                : 'bg-ink text-canvas shadow-sm hover:opacity-90'
            }`}
          >
            {transport.isPlaying ? (
              <Pause className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Play className="ml-0.5 h-4 w-4" aria-hidden="true" />
            )}
          </button>

          <div className="mx-0.5 h-4 w-px shrink-0 bg-line" aria-hidden="true" />

          {/* BPM control */}
          <div className="flex shrink-0 items-center gap-1 font-mono text-xs tabular-nums">
            <button
              type="button"
              onClick={() => handleBpmStep(-1)}
              aria-label="Giảm 1 BPM"
              className="flex h-6 w-6 items-center justify-center rounded-md border border-line bg-elevated text-ink-2 transition-colors hover:bg-hover hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-beat"
            >
              -
            </button>
            <div className="flex min-w-[68px] items-baseline justify-center gap-1 rounded-md border border-line bg-well px-2 py-0.5">
              <span className="font-semibold text-ink">{beatGrid.bpm}</span>
              <span className="text-[9px] font-semibold tracking-wider text-ink-3">BPM</span>
            </div>
            <button
              type="button"
              onClick={() => handleBpmStep(1)}
              aria-label="Tăng 1 BPM"
              className="flex h-6 w-6 items-center justify-center rounded-md border border-line bg-elevated text-ink-2 transition-colors hover:bg-hover hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-beat"
            >
              +
            </button>
          </div>

          <span className="shrink-0 rounded-md border border-line bg-well px-1.5 py-0.5 font-mono text-[11px] font-medium text-ink-2">
            {beatGrid.timeSignature.numerator}/{beatGrid.timeSignature.denominator}
          </span>

          <span
            className="min-w-[60px] shrink-0 rounded-md border border-line bg-well px-1.5 py-0.5 text-center font-mono text-[11px] font-medium tabular-nums text-ink"
            title="Bar.Beat.Tick"
          >
            {formatPosition(transport.currentTick, beatGrid.timeSignature)}
          </span>

          <button
            type="button"
            onClick={() => setMetronome(!prefs.metronomeEnabled)}
            aria-label={prefs.metronomeEnabled ? 'Tắt máy đếm nhịp' : 'Bật máy đếm nhịp'}
            aria-pressed={prefs.metronomeEnabled}
            className={`flex h-7 shrink-0 items-center gap-1 whitespace-nowrap rounded-lg px-2 text-[11px] font-semibold transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-beat ${
              prefs.metronomeEnabled
                ? 'border border-beat/40 bg-beat/15 text-beat'
                : 'border border-transparent text-ink-2 hover:bg-hover hover:text-ink'
            }`}
          >
            {prefs.metronomeEnabled ? (
              <Volume2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            ) : (
              <VolumeX className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            )}
            <span>Nhịp</span>
          </button>
        </div>

        {/* Phải (Chế độ Người mới/Chuyên nghiệp) */}
        <div className="hidden min-w-0 items-center justify-end gap-2 lg:flex">
          <div
            className="studio-tab-rail shrink-0"
            role="group"
            aria-label="Chế độ trải nghiệm"
            title="Chuyển đổi giữa giao diện hướng dẫn cho Người mới và giao diện gọn cho Chuyên nghiệp"
          >
            <button
              type="button"
              onClick={() => updatePrefs({ experienceMode: 'beginner' })}
              className={`shrink-0 whitespace-nowrap rounded-md px-2 py-0.5 text-[11px] font-medium transition-all duration-150 ${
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
              className={`shrink-0 whitespace-nowrap rounded-md px-2 py-0.5 text-[11px] font-medium transition-all duration-150 ${
                experienceMode === 'pro'
                  ? 'border border-line bg-panel font-semibold text-ink shadow-sm'
                  : 'text-ink-3 hover:text-ink-2'
              }`}
            >
              Chuyên nghiệp
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
