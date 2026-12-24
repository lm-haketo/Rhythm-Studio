import { useRef, useState } from 'react';
import { Drum, Music, Trash2, Upload, Volume2 } from 'lucide-react';
import { Badge, Button } from '../../components/ui';
import {
  DRUM_PRESETS,
  computeSha256,
  validateAudioFile,
  type DrumPresetId,
} from '../../engines/flow-audio';
import { clampBpm } from '../../shared/timing';
import type { BeatGridConfig, Subdivision, TimeSignature } from '../../shared/types/flow';
import { uid } from '../../shared/unicode';
import { useFlowStore } from '../../state/useFlowStore';
import { useProjectStore } from '../../state/useProjectStore';
import { useUiStore } from '../../state/useUiStore';

const TIME_SIGS: { label: string; value: TimeSignature }[] = [
  { label: '4/4', value: { numerator: 4, denominator: 4 } },
  { label: '3/4', value: { numerator: 3, denominator: 4 } },
  { label: '6/8', value: { numerator: 6, denominator: 8 } },
  { label: '2/4', value: { numerator: 2, denominator: 4 } },
];

const SUBDIVISIONS: Subdivision[] = ['1/4', '1/8', '1/16', '1/8T'];
const DRUM_PRESET_LIST = Object.values(DRUM_PRESETS);

export function BeatAudioPanel({ grid }: { grid: BeatGridConfig }) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [tapConfidence, setTapConfidence] = useState<number | null>(null);

  const loadedAudioMeta = useFlowStore((s) => s.loadedAudioMeta);
  const isDecodingAudio = useFlowStore((s) => s.isDecodingAudio);
  const audioError = useFlowStore((s) => s.audioError);
  const attachAudioFile = useFlowStore((s) => s.attachAudioFile);
  const detachProjectAudio = useFlowStore((s) => s.detachProjectAudio);
  const syncBeatGrid = useFlowStore((s) => s.syncBeatGrid);
  const tapTempo = useFlowStore((s) => s.tapTempo);
  const setMetronome = useFlowStore((s) => s.setMetronome);
  const drumPreset = useFlowStore((s) => s.drumPreset);
  const drumVolume = useFlowStore((s) => s.drumVolume);
  const setDrumPreset = useFlowStore((s) => s.setDrumPreset);
  const setDrumVolume = useFlowStore((s) => s.setDrumVolume);

  const prefs = useUiStore((s) => s.prefs);
  const showToast = useUiStore((s) => s.showToast);
  const updateProject = useProjectStore((s) => s.updateProject);

  const commitGrid = (patch: Partial<BeatGridConfig>) => {
    const next: BeatGridConfig = {
      ...grid,
      ...patch,
      bpm: patch.bpm !== undefined ? clampBpm(patch.bpm) : grid.bpm,
    };
    syncBeatGrid(next);
    void updateProject({ beatGrid: next });
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    const check = validateAudioFile(file);
    if (!check.ok) {
      showToast(check.error ?? 'File không hợp lệ.', 'danger');
      return;
    }
    if (check.warning) {
      showToast(check.warning, 'warn');
    }

    try {
      const sha256 = await computeSha256(file);
      await attachAudioFile(
        {
          id: uid('aud'),
          name: file.name,
          mimeType: file.type || 'audio/mpeg',
          sizeBytes: file.size,
          durationSec: 0,
          sha256,
          createdAt: Date.now(),
        },
        file,
      );
      showToast(`Đã nạp beat "${file.name}" vào IndexedDB cục bộ.`, 'ok');
    } catch {
      // Lỗi đã được lưu trong store audioError
    }
  };

  const handleTap = () => {
    const res = tapTempo();
    if (res) {
      setTapConfidence(res.confidence);
    }
  };

  const sigKey = `${grid.timeSignature.numerator}/${grid.timeSignature.denominator}`;

  return (
    <section className="studio-card rounded-studio p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5 min-w-0">
          <span
            className={`studio-led ${
              loadedAudioMeta ? 'bg-ok text-ok' : 'bg-ink-3 text-ink-3'
            }`}
          />
          <Music className="h-4 w-4 text-beat shrink-0" aria-hidden="true" />
          <h2 className="text-sm font-semibold text-ink">Beat &amp; Timing Console</h2>
          {loadedAudioMeta ? (
            <Badge tone="ok" className="max-w-[260px] truncate">
              {loadedAudioMeta.name} ({(loadedAudioMeta.sizeBytes / (1024 * 1024)).toFixed(1)} MB)
            </Badge>
          ) : (
            <Badge tone="neutral">Chưa gắn beat</Badge>
          )}
        </div>

        <div className="flex items-center gap-2">
          <input
            ref={fileInputRef}
            type="file"
            accept=".mp3,.wav,.ogg,.m4a,audio/*"
            className="hidden"
            onChange={handleFileChange}
          />
          <Button
            variant="secondary"
            size="sm"
            disabled={isDecodingAudio}
            onClick={() => fileInputRef.current?.click()}
          >
            <Upload className="h-3.5 w-3.5" aria-hidden="true" />
            {isDecodingAudio ? 'Đang giải mã...' : 'Tải beat (MP3/WAV/OGG/M4A)'}
          </Button>
          {loadedAudioMeta && (
            <Button
              variant="ghost"
              size="sm"
              aria-label="Gỡ beat khỏi dự án"
              onClick={() => void detachProjectAudio()}
            >
              <Trash2 className="h-3.5 w-3.5 text-danger" aria-hidden="true" />
            </Button>
          )}
        </div>
      </div>

      {audioError && (
        <div
          role="alert"
          className="rounded-lg border border-danger/40 bg-danger/10 px-3 py-2 text-xs text-danger"
        >
          {audioError}
        </div>
      )}

      {/* Beat Maker Lite — Built-in Web Audio Drum Loop */}
      <div className="studio-well rounded-xl p-3.5 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Drum className="h-4 w-4 text-beat shrink-0" aria-hidden="true" />
            <span className="text-xs font-semibold text-ink">
              Trống nền có sẵn (Beat Maker Lite)
            </span>
            <span className="text-[11px] text-ink-3 hidden sm:inline">
              — Bấm Play để rap ngay, không cần tải file MP3
            </span>
          </div>
          <label className="flex items-center gap-2 text-[11px] text-ink-2">
            <Volume2 className="h-3.5 w-3.5 text-ink-3" aria-hidden="true" />
            <span>Trống</span>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={drumVolume}
              onChange={(e) => setDrumVolume(Number(e.target.value))}
              aria-label="Âm lượng trống nền"
              className="w-20 accent-[var(--color-beat)]"
            />
          </label>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {DRUM_PRESET_LIST.map((preset) => {
            const active = drumPreset === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                title={preset.description}
                onClick={() => {
                  setDrumPreset(preset.id as DrumPresetId);
                  if (preset.id !== 'metronome') {
                    commitGrid({ bpm: preset.bpm });
                  }
                }}
                className={`rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors ${
                  active
                    ? 'bg-beat text-void shadow-sm'
                    : 'bg-elevated text-ink-2 hover:bg-panel hover:text-ink'
                }`}
              >
                {preset.label}
                {preset.id !== 'metronome' && (
                  <span className={`ml-1 font-mono text-[10px] ${active ? 'text-void/80' : 'text-ink-3'}`}>
                    {preset.bpm}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Hardware Console Wells */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-6">
        {/* BPM + Tap Tempo */}
        <div className="studio-well rounded-xl p-3 space-y-1.5">
          <label className="studio-label block" htmlFor="flow-bpm">
            BPM (60–200)
          </label>
          <div className="flex items-center gap-1.5">
            <input
              id="flow-bpm"
              type="number"
              min={60}
              max={200}
              step={0.5}
              value={grid.bpm}
              onChange={(e) => commitGrid({ bpm: Number(e.target.value) })}
              className="studio-readout w-20 rounded-md px-2 py-1 text-xs font-semibold text-beat focus:border-beat focus:outline-none"
            />
            <Button variant="secondary" size="sm" onClick={handleTap} title="Chạm theo nhịp beat">
              Tap
            </Button>
          </div>
          {tapConfidence !== null && (
            <span className="flex items-center gap-1.5 text-[10px] text-ink-3">
              <span className="studio-led bg-ok text-ok" />
              Độ ổn định: {Math.round(tapConfidence * 100)}%
            </span>
          )}
        </div>

        {/* Nhịp */}
        <div className="studio-well rounded-xl p-3 space-y-1.5">
          <label className="studio-label block" htmlFor="flow-timesig">
            Nhịp (Time Sig)
          </label>
          <select
            id="flow-timesig"
            value={sigKey}
            onChange={(e) => {
              const found = TIME_SIGS.find((t) => t.label === e.target.value);
              if (found) {
                commitGrid({
                  timeSignature: found.value,
                  bpmBasis: found.label === '6/8' ? 'dotted-quarter' : 'quarter',
                });
              }
            }}
            className="studio-input py-1.5 font-mono text-xs"
          >
            {TIME_SIGS.map((t) => (
              <option key={t.label} value={t.label}>
                {t.label}
              </option>
            ))}
          </select>
        </div>

        {/* Subdivision */}
        <div className="studio-well rounded-xl p-3 space-y-1.5">
          <span className="studio-label block">Lưới chia (Snap)</span>
          <div className="grid grid-cols-4 gap-1 rounded-lg border border-line bg-panel p-0.5">
            {SUBDIVISIONS.map((sub) => (
              <button
                key={sub}
                type="button"
                onClick={() => commitGrid({ subdivision: sub })}
                className={`rounded-md px-1 py-1 text-center font-mono text-[11px] font-medium transition-colors ${
                  grid.subdivision === sub
                    ? 'bg-elevated text-ink shadow-sm'
                    : 'text-ink-3 hover:text-ink-2'
                }`}
              >
                {sub}
              </button>
            ))}
          </div>
        </div>

        {/* Beat Offset (ms) */}
        <div className="studio-well rounded-xl p-3 space-y-1.5">
          <label className="studio-label block" htmlFor="flow-offset">
            Beat Offset (ms)
          </label>
          <input
            id="flow-offset"
            type="number"
            step={10}
            min={0}
            value={Math.round(grid.beatOffsetSec * 1000)}
            onChange={(e) =>
              commitGrid({ beatOffsetSec: Math.max(0, Number(e.target.value) / 1000) })
            }
            className="studio-readout w-full rounded-md px-2.5 py-1.5 text-xs text-ink focus:border-beat focus:outline-none"
          />
        </div>

        {/* PlaybackRate */}
        <div className="studio-well rounded-xl p-3 space-y-1.5">
          <div className="flex items-center justify-between">
            <label className="studio-label" htmlFor="flow-rate">
              Tốc độ
            </label>
            <span className="font-mono text-[11px] font-semibold text-beat tabular-nums">
              {grid.playbackRate.toFixed(2)}x
            </span>
          </div>
          <input
            id="flow-rate"
            type="range"
            min={0.8}
            max={1.2}
            step={0.02}
            value={grid.playbackRate}
            onChange={(e) => commitGrid({ playbackRate: Number(e.target.value) })}
            className="w-full accent-beat"
          />
          <span className="block text-[10px] text-ink-3">Đổi rate sẽ đổi nhẹ pitch beat</span>
        </div>

        {/* Metronome */}
        <div className="studio-well rounded-xl p-3 space-y-1.5">
          <span className="studio-label block">Metronome</span>
          <div className="flex items-center justify-between gap-2">
            <Button
              variant={prefs.metronomeEnabled ? 'primary' : 'secondary'}
              size="sm"
              onClick={() => setMetronome(!prefs.metronomeEnabled)}
            >
              <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
              {prefs.metronomeEnabled ? 'Bật' : 'Tắt'}
            </Button>
            <label className="flex items-center gap-1.5 text-[11px] text-ink-2 cursor-pointer">
              <input
                type="checkbox"
                checked={prefs.metronomeSubdivisionClick}
                onChange={(e) =>
                  setMetronome(prefs.metronomeEnabled, {
                    subdivisionClick: e.target.checked,
                  })
                }
                className="accent-beat"
              />
              Sub
            </label>
          </div>
        </div>
      </div>
    </section>
  );
}
