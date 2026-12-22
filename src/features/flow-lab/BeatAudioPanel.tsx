import { useRef, useState } from 'react';
import { Music, Trash2, Upload, Volume2 } from 'lucide-react';
import { Badge, Button } from '../../components/ui';
import { computeSha256, validateAudioFile } from '../../engines/flow-audio';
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
    <div className="rounded-studio border border-line bg-panel p-4 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Music className="h-4 w-4 text-beat" />
          <h2 className="text-sm font-semibold text-ink">Beat &amp; Timing Settings</h2>
          {loadedAudioMeta ? (
            <Badge tone="ok">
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
            <Upload className="h-3.5 w-3.5" />
            {isDecodingAudio ? 'Đang giải mã...' : 'Tải beat (MP3/WAV/OGG/M4A)'}
          </Button>
          {loadedAudioMeta && (
            <Button
              variant="ghost"
              size="sm"
              aria-label="Gỡ beat khỏi dự án"
              onClick={() => void detachProjectAudio()}
            >
              <Trash2 className="h-3.5 w-3.5 text-danger" />
            </Button>
          )}
        </div>
      </div>

      {audioError && (
        <div className="rounded-md border border-danger/40 bg-danger/10 px-3 py-2 text-xs text-danger">
          {audioError}
        </div>
      )}

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {/* BPM + Tap Tempo */}
        <div className="space-y-1">
          <label className="block text-[11px] font-medium text-ink-2" htmlFor="flow-bpm">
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
              className="w-20 rounded-md border border-line bg-canvas px-2 py-1 font-mono text-xs text-ink tabular-nums focus:border-beat focus:outline-none"
            />
            <Button variant="secondary" size="sm" onClick={handleTap} title="Chạm theo nhịp beat">
              Tap
            </Button>
          </div>
          {tapConfidence !== null && (
            <span className="block text-[10px] text-ink-3">
              Độ ổn định: {Math.round(tapConfidence * 100)}%
            </span>
          )}
        </div>

        {/* Nhịp */}
        <div className="space-y-1">
          <label className="block text-[11px] font-medium text-ink-2" htmlFor="flow-timesig">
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
            className="w-full rounded-md border border-line bg-canvas px-2 py-1 font-mono text-xs text-ink focus:border-beat focus:outline-none"
          >
            {TIME_SIGS.map((t) => (
              <option key={t.label} value={t.label}>
                {t.label}
              </option>
            ))}
          </select>
        </div>

        {/* Subdivision */}
        <div className="space-y-1">
          <span className="block text-[11px] font-medium text-ink-2">Lưới chia (Snap)</span>
          <div className="flex rounded-md border border-line bg-canvas p-0.5">
            {SUBDIVISIONS.map((sub) => (
              <button
                key={sub}
                type="button"
                onClick={() => commitGrid({ subdivision: sub })}
                className={`flex-1 rounded px-1.5 py-1 font-mono text-[11px] transition-colors ${
                  grid.subdivision === sub
                    ? 'bg-beat text-canvas font-semibold'
                    : 'text-ink-2 hover:text-ink'
                }`}
              >
                {sub}
              </button>
            ))}
          </div>
        </div>

        {/* Beat Offset (ms) */}
        <div className="space-y-1">
          <label className="block text-[11px] font-medium text-ink-2" htmlFor="flow-offset">
            Beat Offset (ms)
          </label>
          <div className="flex items-center gap-1">
            <input
              id="flow-offset"
              type="number"
              step={10}
              min={0}
              value={Math.round(grid.beatOffsetSec * 1000)}
              onChange={(e) =>
                commitGrid({ beatOffsetSec: Math.max(0, Number(e.target.value) / 1000) })
              }
              className="w-full rounded-md border border-line bg-canvas px-2 py-1 font-mono text-xs text-ink tabular-nums focus:border-beat focus:outline-none"
            />
          </div>
        </div>

        {/* PlaybackRate */}
        <div className="space-y-1">
          <label className="block text-[11px] font-medium text-ink-2" htmlFor="flow-rate">
            Tốc độ ({grid.playbackRate.toFixed(2)}x)
          </label>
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
        <div className="space-y-1">
          <span className="block text-[11px] font-medium text-ink-2">Metronome</span>
          <div className="flex items-center gap-2">
            <Button
              variant={prefs.metronomeEnabled ? 'primary' : 'secondary'}
              size="sm"
              onClick={() => setMetronome(!prefs.metronomeEnabled)}
            >
              <Volume2 className="h-3.5 w-3.5" />
              {prefs.metronomeEnabled ? 'Bật' : 'Tắt'}
            </Button>
            <label className="flex items-center gap-1 text-[11px] text-ink-2 cursor-pointer">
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
    </div>
  );
}
