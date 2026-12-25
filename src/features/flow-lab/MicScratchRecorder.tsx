import { useEffect, useRef, useState } from 'react';
import { Download, Layers, Mic, Square, Trash2 } from 'lucide-react';
import { Badge, Button } from '../../components/ui';
import { useFlowStore } from '../../state/useFlowStore';
import { useProjectStore } from '../../state/useProjectStore';
import { useUiStore } from '../../state/useUiStore';

type RecorderStatus = 'idle' | 'recording' | 'recorded';

function formatElapsed(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function MicScratchRecorder() {
  const [status, setStatus] = useState<RecorderStatus>('idle');
  const [elapsedSec, setElapsedSec] = useState(0);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [recordedBlob, setRecordedBlob] = useState<Blob | null>(null);
  const [isSavingStem, setIsSavingStem] = useState(false);
  const [mimeType, setMimeType] = useState('audio/webm');
  const [error, setError] = useState<string | null>(null);
  const [autoPlayBeat, setAutoPlayBeat] = useState(true);

  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);

  const activeProjectId = useProjectStore((s) => s.activeProjectId);
  const showToast = useUiStore((s) => s.showToast);

  const isPlaying = useFlowStore((s) => s.transport.isPlaying);
  const play = useFlowStore((s) => s.play);
  const pause = useFlowStore((s) => s.pause);
  const saveMicTakeAsStem = useFlowStore((s) => s.saveMicTakeAsStem);

  const cleanupStream = () => {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    recorderRef.current = null;
  };

  useEffect(() => {
    return () => {
      cleanupStream();
      if (audioUrl) {
        URL.revokeObjectURL(audioUrl);
      }
    };
  }, [audioUrl]);

  const startRecording = async () => {
    setError(null);

    if (
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices?.getUserMedia ||
      typeof MediaRecorder === 'undefined'
    ) {
      setError('Trình duyệt hiện tại không hỗ trợ ghi âm cục bộ (MediaRecorder).');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;

      const preferredMime = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
        ? 'audio/webm;codecs=opus'
        : MediaRecorder.isTypeSupported('audio/webm')
          ? 'audio/webm'
          : '';

      const recorder = preferredMime
        ? new MediaRecorder(stream, { mimeType: preferredMime })
        : new MediaRecorder(stream);

      setMimeType(recorder.mimeType || 'audio/webm');
      chunksRef.current = [];

      recorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) {
          chunksRef.current.push(e.data);
        }
      };

      recorder.onstop = () => {
        const blob = new Blob(chunksRef.current, {
          type: recorder.mimeType || 'audio/webm',
        });
        if (audioUrl) {
          URL.revokeObjectURL(audioUrl);
        }
        const url = URL.createObjectURL(blob);
        setRecordedBlob(blob);
        setAudioUrl(url);
        setStatus('recorded');
        cleanupStream();
      };

      recorderRef.current = recorder;
      recorder.start(250);
      setElapsedSec(0);
      setStatus('recording');

      timerRef.current = window.setInterval(() => {
        setElapsedSec((prev) => prev + 1);
      }, 1000);

      if (autoPlayBeat && !isPlaying) {
        void play();
      }
    } catch (err) {
      cleanupStream();
      if (err instanceof DOMException && (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError')) {
        setError('Bạn chưa cấp quyền Micro. Hãy cho phép quyền Micro trên trình duyệt để thu âm nháp.');
      } else if (err instanceof DOMException && err.name === 'NotFoundError') {
        setError('Không tìm thấy thiết bị Micro nào đang kết nối.');
      } else {
        setError('Không thể khởi động Micro. Vui lòng kiểm tra thiết bị âm thanh.');
      }
    }
  };

  const stopRecording = () => {
    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      recorderRef.current.stop();
    } else {
      cleanupStream();
      setStatus('idle');
    }
    if (autoPlayBeat && isPlaying) {
      pause();
    }
  };

  const discardTake = () => {
    if (audioUrl) {
      URL.revokeObjectURL(audioUrl);
    }
    setAudioUrl(null);
    setRecordedBlob(null);
    setElapsedSec(0);
    setStatus('idle');
    setError(null);
  };

  const handleSaveAsStem = async () => {
    if (!recordedBlob || isSavingStem) return;
    setIsSavingStem(true);
    setError(null);
    try {
      const stem = await saveMicTakeAsStem(recordedBlob, { mimeType });
      showToast(`Đã lưu "${stem.label}" vào Stem Mixer.`, 'ok');
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Không thể lưu bản thu thành Stem Vocal.';
      setError(msg);
      showToast(msg, 'danger');
    } finally {
      setIsSavingStem(false);
    }
  };

  const downloadTake = () => {
    if (!audioUrl) return;
    const ext = mimeType.includes('ogg') ? 'ogg' : 'webm';
    const a = document.createElement('a');
    a.href = audioUrl;
    a.download = `rhythm-studio-scratch-${Date.now()}.${ext}`;
    a.click();
  };

  return (
    <section className="studio-card rounded-studio p-5 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <span
            className={`studio-led ${
              status === 'recording'
                ? 'bg-danger text-danger animate-pulse motion-reduce:animate-none'
                : status === 'recorded'
                  ? 'bg-ok text-ok'
                  : 'bg-ink-3 text-ink-3'
            }`}
          />
          <Mic className="h-4 w-4 text-beat shrink-0" aria-hidden="true" />
          <h3 className="text-sm font-semibold text-ink">
            Thu âm nháp tại chỗ (Local Mic Scratch)
          </h3>
          <Badge tone="neutral">100% cục bộ · Không tải lên server</Badge>
        </div>

        <label className="flex items-center gap-2 text-xs text-ink-2 cursor-pointer">
          <input
            type="checkbox"
            checked={autoPlayBeat}
            onChange={(e) => setAutoPlayBeat(e.target.checked)}
            className="rounded border-line accent-beat"
          />
          Tự phát beat khi thu
        </label>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-lg border border-danger/40 bg-danger/10 px-3 py-2 text-xs text-danger"
        >
          {error}
        </div>
      )}

      <div
        className={`studio-well flex flex-wrap items-center justify-between gap-3 rounded-xl border px-4 py-3 transition-colors duration-150 motion-reduce:transition-none ${
          status === 'recording' ? 'border-danger/50 bg-danger/5' : 'border-line'
        }`}
      >
        <div className="flex items-center gap-3">
          {status !== 'recording' ? (
            <Button
              variant="primary"
              size="sm"
              onClick={() => void startRecording()}
            >
              <Mic className="h-3.5 w-3.5" aria-hidden="true" />
              {status === 'recorded' ? 'Thu lại bản mới' : 'Bắt đầu thu nháp'}
            </Button>
          ) : (
            <Button
              variant="danger"
              size="sm"
              onClick={stopRecording}
            >
              <Square className="h-3.5 w-3.5" aria-hidden="true" />
              Dừng thu ({formatElapsed(elapsedSec)})
            </Button>
          )}

          {status === 'recording' && (
            <span className="inline-flex items-center gap-1.5 text-xs font-mono tabular-nums text-danger">
              <span className="h-2 w-2 rounded-full bg-danger animate-pulse motion-reduce:animate-none" aria-hidden="true" />
              Đang thu âm · {formatElapsed(elapsedSec)}
            </span>
          )}
        </div>

        {status === 'recorded' && audioUrl && (
          <div className="flex flex-wrap items-center gap-2 flex-1 justify-end min-w-[240px]">
            <audio
              controls
              src={audioUrl}
              className="h-8 max-w-[260px]"
            />
            <Button
              variant="primary"
              size="sm"
              disabled={!recordedBlob || isSavingStem || !activeProjectId}
              onClick={() => void handleSaveAsStem()}
              title="Lưu bản thu này thành một track Vocal trong Stem Mixer"
            >
              <Layers className="h-3.5 w-3.5" aria-hidden="true" />
              {isSavingStem ? 'Đang lưu...' : 'Lưu thành Stem Vocal'}
            </Button>
            <Button
              variant="secondary"
              size="sm"
              onClick={downloadTake}
              title="Tải file thu âm về máy"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              Tải .webm
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={discardTake}
              aria-label="Xóa bản thu nháp"
            >
              <Trash2 className="h-3.5 w-3.5 text-danger" aria-hidden="true" />
            </Button>
          </div>
        )}
      </div>
    </section>
  );
}
