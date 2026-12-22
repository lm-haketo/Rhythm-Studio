import { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  Database,
  Download,
  ShieldCheck,
  Trash2,
  Upload,
} from 'lucide-react';
import { DIALECT_LABEL } from '../../shared/defaults';
import {
  DICTIONARY_ATTRIBUTION,
  LEGAL_VERSION,
  PRIVACY_SECTIONS,
  TERMS_SECTIONS,
} from '../../shared/legal';
import type { Dialect } from '../../shared/types/phonology';
import { audioRepo } from '../../storage/repos';
import {
  deleteAllLocalData,
  exportFullBackup,
  restoreBackupFromText,
  type RestoreMode,
} from '../../storage/backup';
import { useProjectStore, useRhymeStore, useUiStore } from '../../state';
import { Badge, Button, Modal } from '../../components/ui';

type SettingsTab = 'general' | 'data' | 'dictionary' | 'legal';

export function SettingsPage() {
  const [tab, setTab] = useState<SettingsTab>('general');
  const [audioBytes, setAudioBytes] = useState(0);
  const [restoreMode, setRestoreMode] = useState<RestoreMode>('merge');
  const [wipeModalOpen, setWipeModalOpen] = useState(false);
  const [wipeConfirmText, setWipeConfirmText] = useState('');
  const restoreInputRef = useRef<HTMLInputElement>(null);

  const prefs = useUiStore((s) => s.prefs);
  const updatePrefs = useUiStore((s) => s.updatePrefs);
  const resetPrefs = useUiStore((s) => s.resetPrefs);
  const showToast = useUiStore((s) => s.showToast);

  const projects = useProjectStore((s) => s.projects);
  const hydrate = useProjectStore((s) => s.hydrate);
  const stats = useRhymeStore((s) => s.stats);
  const customEntries = useRhymeStore((s) => s.customEntries);
  const loadCustomWords = useRhymeStore((s) => s.loadCustomWords);

  useEffect(() => {
    void audioRepo.totalBytes().then(setAudioBytes);
    void loadCustomWords();
  }, [loadCustomWords]);

  const handleBackup = async () => {
    await exportFullBackup();
    showToast('Đã tải xuống tệp sao lưu toàn bộ dữ liệu (.rs-backup.json)', 'ok');
  };

  const handleRestore = async (file: File | null) => {
    if (!file) return;
    try {
      const text = await file.text();
      const summary = await restoreBackupFromText(text, restoreMode);
      await hydrate();
      await loadCustomWords();
      showToast(
        `Khôi phục xong: ${summary.projects} dự án, ${summary.rhymeBankGroups} nhóm vần, ${summary.customWords} từ cá nhân.`,
        'ok',
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Khôi phục dữ liệu thất bại.', 'danger');
    }
  };

  const handleWipeAll = async () => {
    if (wipeConfirmText.trim().toUpperCase() !== 'XOA TOAN BO') return;
    await deleteAllLocalData();
    resetPrefs();
    setWipeModalOpen(false);
    setWipeConfirmText('');
    await hydrate();
    setAudioBytes(0);
    showToast('Đã xóa vĩnh viễn toàn bộ dữ liệu cục bộ trên thiết bị này.', 'info');
  };

  const formatMb = (bytes: number) => `${(bytes / (1024 * 1024)).toFixed(2)} MB`;

  return (
    <div className="mx-auto max-w-4xl space-y-5 p-4 sm:p-6">
      <div>
        <p className="studio-label">Hệ thống & Quyền riêng tư</p>
        <h1 className="mt-0.5 text-xl font-bold tracking-tight text-ink">Cài đặt & Quyền riêng tư</h1>
        <p className="mt-0.5 text-xs text-ink-2">
          Cấu hình phòng viết, quản lý sao lưu cục bộ, nguồn từ điển mở và minh bạch pháp lý.
        </p>
      </div>

      {/* Tabs */}
      <div className="studio-tab-rail flex flex-wrap" role="tablist">
        {[
          { id: 'general' as const, label: 'Chung & Giao diện' },
          { id: 'data' as const, label: 'Dữ liệu & Sao lưu', icon: Database },
          { id: 'dictionary' as const, label: 'Từ điển mở', icon: BookOpen },
          { id: 'legal' as const, label: 'Pháp lý & Quyền riêng tư', icon: ShieldCheck },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={tab === t.id}
            onClick={() => setTab(t.id)}
            className={tab === t.id ? 'studio-tab-active' : 'studio-tab'}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Tab: General */}
      {tab === 'general' && (
        <div className="studio-card space-y-5 rounded-2xl p-5">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="pref-dialect" className="studio-label mb-1.5 block">
                Phương ngữ mặc định cho dự án mới
              </label>
              <select
                id="pref-dialect"
                value={prefs.defaultDialect}
                onChange={(e) => updatePrefs({ defaultDialect: e.target.value as Dialect })}
                className="studio-input"
              >
                {(['north', 'central', 'south'] as Dialect[]).map((d) => (
                  <option key={d} value={d}>
                    {DIALECT_LABEL[d]}
                  </option>
                ))}
              </select>
            </div>

            <div className="studio-well rounded-xl p-3.5">
              <div className="mb-2 flex items-center justify-between">
                <label htmlFor="pref-font-size" className="studio-label">
                  Cỡ chữ trình soạn lời
                </label>
                <span className="font-mono text-xs font-semibold text-beat">
                  {prefs.editorFontSize}px
                </span>
              </div>
              <input
                id="pref-font-size"
                type="range"
                min={14}
                max={24}
                value={prefs.editorFontSize}
                onChange={(e) => updatePrefs({ editorFontSize: Number(e.target.value) })}
                className="w-full accent-beat"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="studio-well rounded-xl p-3.5">
              <div className="mb-2 flex items-center justify-between">
                <label htmlFor="pref-metro-vol" className="studio-label">
                  Âm lượng máy đếm nhịp
                </label>
                <span className="font-mono text-xs font-semibold text-beat">
                  {Math.round(prefs.metronomeVolume * 100)}%
                </span>
              </div>
              <input
                id="pref-metro-vol"
                type="range"
                min={0}
                max={100}
                value={Math.round(prefs.metronomeVolume * 100)}
                onChange={(e) => updatePrefs({ metronomeVolume: Number(e.target.value) / 100 })}
                className="w-full accent-beat"
              />
            </div>

            <label className="studio-well flex cursor-pointer items-center gap-2.5 rounded-xl p-3.5 text-xs text-ink-2 transition-colors hover:border-beat/35">
              <input
                type="checkbox"
                checked={prefs.metronomeSubdivisionClick}
                onChange={(e) => updatePrefs({ metronomeSubdivisionClick: e.target.checked })}
                className="accent-beat"
              />
              <span>Phát tiếng tick phụ theo lưới subdivision</span>
            </label>
          </div>
        </div>
      )}

      {/* Tab: Data & Backup */}
      {tab === 'data' && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            <div className="studio-card rounded-2xl p-4">
              <p className="studio-label">Số dự án</p>
              <p className="mt-1.5 font-mono text-xl font-bold tabular-nums text-ink">
                {projects.length}
              </p>
            </div>
            <div className="studio-card rounded-2xl p-4">
              <p className="studio-label">Từ điển cá nhân</p>
              <p className="mt-1.5 font-mono text-xl font-bold tabular-nums text-info">
                {customEntries.length}
              </p>
            </div>
            <div className="studio-card rounded-2xl p-4">
              <p className="studio-label">Dung lượng Beat cục bộ</p>
              <p className="mt-1.5 font-mono text-xl font-bold tabular-nums text-beat">
                {formatMb(audioBytes)}
              </p>
            </div>
          </div>

          <div className="studio-card space-y-3 rounded-2xl p-5">
            <h2 className="text-sm font-semibold text-ink">Sao lưu & Khôi phục JSON</h2>
            <p className="text-xs leading-relaxed text-ink-2">
              Tệp sao lưu chứa toàn bộ dự án, lịch sử phiên bản, kho vần, thư viện adlib và từ điển cá nhân.
              File beat gốc (MP3/WAV/OGG/M4A) <strong className="text-ink">không</strong> được nhúng để giữ tệp sao lưu nhẹ;
              chỉ lưu danh mục kiểm chứng (SHA-256) để bạn gắn lại beat khi đổi máy.
            </p>
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <Button variant="primary" onClick={() => void handleBackup()}>
                <Download className="h-4 w-4" aria-hidden="true" />
                Xuất sao lưu toàn bộ (.rs-backup.json)
              </Button>
              <select
                aria-label="Chế độ khôi phục"
                value={restoreMode}
                onChange={(e) => setRestoreMode(e.target.value as RestoreMode)}
                className="studio-input h-9 w-auto py-0 text-xs"
              >
                <option value="merge">Khôi phục kiểu Gộp (giữ dữ liệu hiện có)</option>
                <option value="replace">Khôi phục kiểu Thay thế toàn bộ</option>
              </select>
              <Button variant="secondary" onClick={() => restoreInputRef.current?.click()}>
                <Upload className="h-4 w-4" aria-hidden="true" />
                Khôi phục từ tệp
              </Button>
              <input
                ref={restoreInputRef}
                type="file"
                accept=".json,application/json"
                className="hidden"
                onChange={(e) => {
                  void handleRestore(e.target.files?.[0] ?? null);
                  e.target.value = '';
                }}
              />
            </div>
          </div>

          {/* Xóa toàn bộ dữ liệu (Quyền xóa — Luật BVDLCN 91/2025/QH15) */}
          <div className="rounded-2xl border border-danger/40 bg-gradient-to-br from-danger/10 via-danger/5 to-transparent p-5">
            <div className="flex items-start gap-3">
              <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-danger" aria-hidden="true" />
              <div className="flex-1">
                <h2 className="text-sm font-semibold text-[#FCA5A5]">
                  Xóa toàn bộ dữ liệu trên thiết bị này
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-ink-2">
                  Thực hiện quyền xóa dữ liệu cục bộ: xóa vĩnh viễn toàn bộ dự án, lịch sử phiên bản,
                  file beat trong IndexedDB, từ điển cá nhân và cài đặt trên trình duyệt này.
                  Thao tác không thể hoàn tác.
                </p>
                <div className="mt-3.5">
                  <Button variant="danger" onClick={() => setWipeModalOpen(true)}>
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                    Xóa toàn bộ dữ liệu trên máy này
                  </Button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Tab: Dictionary */}
      {tab === 'dictionary' && (
        <div className="studio-card space-y-4 rounded-2xl p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-ink">Nguồn dữ liệu & Độ bao phủ từ điển</h2>
            <Badge tone="info">CC BY-SA 4.0 + CC0</Badge>
          </div>
          <p className="text-xs leading-relaxed text-ink-2">{DICTIONARY_ATTRIBUTION}</p>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            <div className="studio-well rounded-xl p-3.5">
              <p className="studio-label">Từ điển tích hợp</p>
              <p className="mt-1.5 font-mono text-base font-bold tabular-nums text-ink">
                {stats ? stats.builtinCount.toLocaleString('vi-VN') : 'Nạp khi tìm vần'}
              </p>
            </div>
            <div className="studio-well rounded-xl p-3.5">
              <p className="studio-label">Từ điển cá nhân</p>
              <p className="mt-1.5 font-mono text-base font-bold tabular-nums text-beat">
                {customEntries.length.toLocaleString('vi-VN')}
              </p>
            </div>
            <div className="studio-well rounded-xl p-3.5">
              <p className="studio-label">Phiên bản dữ liệu</p>
              <p className="mt-1.5 font-mono text-base font-bold text-info">
                {stats?.schemaVersion ?? 'v1'}
              </p>
            </div>
          </div>
          <p className="text-xs leading-relaxed text-ink-3">
            Giới hạn minh bạch: Bộ từ điển ưu tiên tiếng Việt phổ thông và storytelling, có thể chưa bao gồm
            tiếng lóng mới hoặc từ mượn song ngữ. Bạn có thể tự thêm cụm từ riêng trong mục Tìm vần hoặc
            từ trình soạn lời — dữ liệu cá nhân luôn được giữ nguyên khi cập nhật ứng dụng.
          </p>
        </div>
      )}

      {/* Tab: Legal & Privacy (vn-law-check) */}
      {tab === 'legal' && (
        <div className="studio-card space-y-5 rounded-2xl p-5">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.08] pb-3.5">
            <div>
              <h2 className="text-sm font-semibold text-ink">
                Chính sách quyền riêng tư & Điều khoản sử dụng
              </h2>
              <p className="text-xs text-ink-3">
                Phiên bản {LEGAL_VERSION} · Tham chiếu Luật Bảo vệ dữ liệu cá nhân số 91/2025/QH15
              </p>
            </div>
            <Badge tone="ok">0 kết nối ra ngoài</Badge>
          </div>

          <div className="space-y-3">
            <h3 className="studio-label text-beat">A. Quyền riêng tư & Xử lý cục bộ</h3>
            {PRIVACY_SECTIONS.map((sec) => (
              <section key={sec.id} className="studio-well rounded-xl p-3.5">
                <h4 className="text-sm font-semibold text-ink">{sec.title}</h4>
                {sec.paragraphs.map((p, i) => (
                  <p key={i} className="mt-1 text-xs leading-relaxed text-ink-2">
                    {p}
                  </p>
                ))}
                {sec.bullets && (
                  <ul className="mt-1.5 list-disc space-y-1 pl-5 text-xs text-ink-2">
                    {sec.bullets.map((b, i) => (
                      <li key={i}>{b}</li>
                    ))}
                  </ul>
                )}
              </section>
            ))}
          </div>

          <div className="space-y-3 border-t border-white/[0.08] pt-4">
            <h3 className="studio-label text-beat">B. Điều khoản sử dụng & Bản quyền</h3>
            {TERMS_SECTIONS.map((sec) => (
              <section key={sec.id} className="studio-well rounded-xl p-3.5">
                <h4 className="text-sm font-semibold text-ink">{sec.title}</h4>
                {sec.paragraphs.map((p, i) => (
                  <p key={i} className="mt-1 text-xs leading-relaxed text-ink-2">
                    {p}
                  </p>
                ))}
              </section>
            ))}
          </div>
        </div>
      )}

      {/* Modal xác nhận xóa toàn bộ dữ liệu */}
      <Modal
        open={wipeModalOpen}
        onClose={() => {
          setWipeModalOpen(false);
          setWipeConfirmText('');
        }}
        title="Xác nhận xóa toàn bộ dữ liệu cục bộ"
        subtitle="Hành động này không thể hoàn tác. Hãy xuất sao lưu JSON trước nếu bạn muốn giữ lại."
      >
        <div className="space-y-4">
          <p className="text-xs leading-relaxed text-ink-2">
            Nhập chính xác dòng chữ <strong className="font-mono text-[#FCA5A5]">XOA TOAN BO</strong> vào ô bên dưới để xác nhận xóa toàn bộ dữ liệu Rhythm Studio trên trình duyệt này:
          </p>
          <input
            type="text"
            value={wipeConfirmText}
            onChange={(e) => setWipeConfirmText(e.target.value)}
            placeholder="XOA TOAN BO"
            className="studio-input font-mono"
          />
          <div className="flex justify-end gap-2">
            <Button
              variant="ghost"
              onClick={() => {
                setWipeModalOpen(false);
                setWipeConfirmText('');
              }}
            >
              Hủy
            </Button>
            <Button
              variant="danger"
              disabled={wipeConfirmText.trim().toUpperCase() !== 'XOA TOAN BO'}
              onClick={() => void handleWipeAll()}
            >
              Xóa vĩnh viễn
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
