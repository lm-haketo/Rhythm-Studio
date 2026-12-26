import { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  Cloud,
  Database,
  Download,
  ExternalLink,
  Github,
  LogIn,
  LogOut,
  Moon,
  RefreshCw,
  ShieldCheck,
  Sun,
  Trash2,
  Upload,
  UserCheck,
} from 'lucide-react';
import { DIALECT_LABEL } from '../../shared/defaults';
import { LIMITS } from '../../shared/limits';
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
import { useAuthStore, useProjectStore, useRhymeStore, useUiStore } from '../../state';
import { Badge, Button, Modal } from '../../components/ui';

type SettingsTab = 'general' | 'account' | 'data' | 'dictionary' | 'legal';

const SETTINGS_TABS: Array<{ id: SettingsTab; label: string }> = [
  { id: 'general', label: 'Chung & Giao diện' },
  { id: 'account', label: 'Tài khoản & Đồng bộ' },
  { id: 'data', label: 'Dữ liệu & Sao lưu' },
  { id: 'dictionary', label: 'Từ điển mở' },
  { id: 'legal', label: 'Pháp lý & Quyền riêng tư' },
];

export function SettingsPage() {
  const [tab, setTab] = useState<SettingsTab>('general');
  const [audioBytes, setAudioBytes] = useState(0);
  const [restoreMode, setRestoreMode] = useState<RestoreMode>('merge');
  const [wipeModalOpen, setWipeModalOpen] = useState(false);
  const [wipeConfirmText, setWipeConfirmText] = useState('');
  const restoreInputRef = useRef<HTMLInputElement>(null);
  const tabRefs = useRef<Partial<Record<SettingsTab, HTMLButtonElement | null>>>({});

  const prefs = useUiStore((s) => s.prefs);
  const updatePrefs = useUiStore((s) => s.updatePrefs);
  const setTheme = useUiStore((s) => s.setTheme);
  const resetPrefs = useUiStore((s) => s.resetPrefs);
  const showToast = useUiStore((s) => s.showToast);

  const projects = useProjectStore((s) => s.projects);
  const hydrate = useProjectStore((s) => s.hydrate);
  const stats = useRhymeStore((s) => s.stats);
  const customEntries = useRhymeStore((s) => s.customEntries);
  const loadCustomWords = useRhymeStore((s) => s.loadCustomWords);

  const user = useAuthStore((s) => s.user);
  const syncStatus = useAuthStore((s) => s.syncStatus);
  const lastSyncedAt = useAuthStore((s) => s.lastSyncedAt);
  const signOut = useAuthStore((s) => s.signOut);
  const syncAllFromCloud = useAuthStore((s) => s.syncAllFromCloud);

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
    if (file.size > LIMITS.JSON_IMPORT_MAX_BYTES) {
      showToast(
        `Tệp sao lưu vượt quá giới hạn ${Math.round(LIMITS.JSON_IMPORT_MAX_BYTES / (1024 * 1024))} MB.`,
        'danger',
      );
      return;
    }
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

  const handleManualSync = async () => {
    const ok = await syncAllFromCloud();
    if (!ok) {
      showToast(
        useAuthStore.getState().error || 'Đồng bộ với Cloud Firestore thất bại.',
        'danger',
      );
      return;
    }
    showToast('Đã đồng bộ dữ liệu với Cloud Firestore.', 'ok');
  };

  const handleSignOut = async () => {
    await signOut();
    showToast('Đã đăng xuất. Ứng dụng chuyển về chế độ Khách cục bộ.', 'info');
  };

  const formatMb = (bytes: number) => `${(bytes / (1024 * 1024)).toFixed(2)} MB`;

  return (
    <div className="mx-auto max-w-4xl space-y-4 p-3.5 sm:space-y-5 sm:p-6">
      <div>
        <p className="studio-label">Hệ thống & Quyền riêng tư</p>
        <h1 className="mt-0.5 text-xl font-bold tracking-tight text-ink">Cài đặt & Quyền riêng tư</h1>
        <p className="mt-0.5 text-xs text-ink-2">
          Giao diện Sáng/Tối, chế độ trải nghiệm, tài khoản đồng bộ Firebase, sao lưu cục bộ, nguồn từ điển mở và minh bạch pháp lý.
        </p>
      </div>

      {/* Tabs */}
      <div
        className="studio-tab-rail flex w-full flex-nowrap overflow-x-auto no-scrollbar sm:inline-flex sm:w-auto sm:flex-wrap"
        role="tablist"
        aria-label="Danh mục cài đặt"
        onKeyDown={(e) => {
          const idx = SETTINGS_TABS.findIndex((t) => t.id === tab);
          if (idx === -1) return;
          let nextIdx: number | null = null;
          if (e.key === 'ArrowRight') {
            nextIdx = (idx + 1) % SETTINGS_TABS.length;
          } else if (e.key === 'ArrowLeft') {
            nextIdx = (idx - 1 + SETTINGS_TABS.length) % SETTINGS_TABS.length;
          } else if (e.key === 'Home') {
            nextIdx = 0;
          } else if (e.key === 'End') {
            nextIdx = SETTINGS_TABS.length - 1;
          }
          if (nextIdx !== null) {
            e.preventDefault();
            const nextTab = SETTINGS_TABS[nextIdx].id;
            setTab(nextTab);
            tabRefs.current[nextTab]?.focus();
          }
        }}
      >
        {SETTINGS_TABS.map((t) => (
          <button
            key={t.id}
            ref={(el) => {
              tabRefs.current[t.id] = el;
            }}
            id={`settings-tab-${t.id}`}
            type="button"
            role="tab"
            aria-selected={tab === t.id}
            aria-controls={`settings-panel-${t.id}`}
            tabIndex={tab === t.id ? 0 : -1}
            onClick={() => setTab(t.id)}
            className={`shrink-0 whitespace-nowrap ${tab === t.id ? 'studio-tab-active' : 'studio-tab'}`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Tab: General */}
      {tab === 'general' && (
        <div
          id="settings-panel-general"
          role="tabpanel"
          aria-labelledby="settings-tab-general"
          className="studio-card space-y-4 rounded-2xl p-4 sm:space-y-5 sm:p-5"
        >
          {/* Chọn chế độ Sáng / Tối */}
          <div className="flex flex-col justify-between gap-3 border-b border-line pb-4 sm:flex-row sm:items-center">
            <div>
              <p className="text-sm font-semibold text-ink">Chế độ màu Sáng / Tối</p>
              <p className="text-xs text-ink-2">
                Chế độ Tối Obsidian cho phòng thu đêm hoặc chế độ Sáng giấy ấm để tập trung viết lời ban ngày.
              </p>
            </div>
            <div className="studio-tab-rail shrink-0" role="group" aria-label="Chọn giao diện">
              <button
                type="button"
                onClick={(e) => setTheme('dark', { x: e.clientX, y: e.clientY })}
                className={prefs.theme === 'dark' ? 'studio-tab-active inline-flex items-center gap-1.5' : 'studio-tab inline-flex items-center gap-1.5'}
              >
                <Moon className="h-3.5 w-3.5" aria-hidden="true" />
                Tối
              </button>
              <button
                type="button"
                onClick={(e) => setTheme('light', { x: e.clientX, y: e.clientY })}
                className={prefs.theme === 'light' ? 'studio-tab-active inline-flex items-center gap-1.5' : 'studio-tab inline-flex items-center gap-1.5'}
              >
                <Sun className="h-3.5 w-3.5" aria-hidden="true" />
                Sáng
              </button>
            </div>
          </div>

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

            <label className="studio-well flex cursor-pointer items-center gap-2.5 rounded-xl p-3.5 text-xs text-ink-2 transition-colors hover:border-beat/40">
              <input
                type="checkbox"
                checked={prefs.metronomeSubdivisionClick}
                onChange={(e) => updatePrefs({ metronomeSubdivisionClick: e.target.checked })}
                className="accent-beat"
              />
              <span>Phát tiếng tick phụ theo lưới subdivision</span>
            </label>
          </div>

          <div className="border-t border-line pt-4">
            <p className="text-sm font-semibold text-ink">Chế độ trải nghiệm</p>
            <p className="mt-0.5 text-xs text-ink-2">
              Người mới hiển thị hướng dẫn nhanh và mẫu khởi đầu; Chuyên nghiệp tối ưu không gian gọn gàng.
            </p>
            <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => updatePrefs({ experienceMode: 'beginner' })}
                className={`rounded-xl border p-3 text-left transition-colors ${
                  (prefs.experienceMode ?? 'beginner') === 'beginner'
                    ? 'border-beat/50 bg-beat/10 text-ink'
                    : 'border-line bg-elevated text-ink-2 hover:bg-hover'
                }`}
              >
                <p className="text-xs font-semibold">Người mới</p>
                <p className="mt-0.5 text-[11px] text-ink-3">
                  Kèm gợi ý từng bước và mẫu bài hát dựng sẵn.
                </p>
              </button>
              <button
                type="button"
                onClick={() => updatePrefs({ experienceMode: 'pro' })}
                className={`rounded-xl border p-3 text-left transition-colors ${
                  prefs.experienceMode === 'pro'
                    ? 'border-beat/50 bg-beat/10 text-ink'
                    : 'border-line bg-elevated text-ink-2 hover:bg-hover'
                }`}
              >
                <p className="text-xs font-semibold">Chuyên nghiệp</p>
                <p className="mt-0.5 text-[11px] text-ink-3">
                  Mật độ gọn, ít chữ hướng dẫn, tập trung thao tác nhanh.
                </p>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Tab: Account & Cloud Sync */}
      {tab === 'account' && (
        <div
          id="settings-panel-account"
          role="tabpanel"
          aria-labelledby="settings-tab-account"
          className="studio-card space-y-4 rounded-2xl p-4 sm:p-5"
        >
          {user ? (
            <>
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-4">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-ok/35 bg-ok/15 text-ok">
                    <UserCheck className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-ink">
                      {user.displayName || 'Tài khoản Rhythm Studio'}
                    </p>
                    <p className="text-xs text-ink-2">{user.email}</p>
                  </div>
                </div>
                <Badge tone="ok">
                  {syncStatus === 'syncing'
                    ? 'Đang đồng bộ...'
                    : syncStatus === 'error'
                      ? 'Lỗi đồng bộ'
                      : 'Đã kết nối Firebase'}
                </Badge>
              </div>

              <p className="text-xs leading-relaxed text-ink-2">
                Dự án văn bản, kho vần, từ điển cá nhân và thư viện adlib được đồng bộ riêng dưới không gian{' '}
                <code className="font-mono text-ink">users/{user.uid.slice(0, 8)}…</code> trên Cloud Firestore.
                File beat âm thanh luôn chỉ lưu cục bộ trên máy này.
                {lastSyncedAt && (
                  <> Lần đồng bộ gần nhất: {new Date(lastSyncedAt).toLocaleString('vi-VN')}.</>
                )}
              </p>

              <div className="flex flex-wrap gap-2">
                <Button
                  variant="primary"
                  disabled={syncStatus === 'syncing'}
                  onClick={() => void handleManualSync()}
                >
                  <RefreshCw
                    className={`h-4 w-4 ${syncStatus === 'syncing' ? 'animate-spin' : ''}`}
                    aria-hidden="true"
                  />
                  Đồng bộ ngay
                </Button>
                <Button variant="secondary" onClick={() => void handleSignOut()}>
                  <LogOut className="h-4 w-4" aria-hidden="true" />
                  Đăng xuất (về chế độ Khách)
                </Button>
              </div>
            </>
          ) : (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-semibold text-ink">Đang dùng chế độ Khách (Cục bộ)</h2>
                  <p className="mt-1 text-xs leading-relaxed text-ink-2">
                    Bạn không bắt buộc đăng nhập để sáng tác. Đăng nhập bằng Email & Mật khẩu chỉ cần thiết nếu bạn muốn đồng bộ dự án, kho vần và từ điển cá nhân giữa nhiều thiết bị qua Firebase Firestore.
                  </p>
                </div>
                <Badge tone="neutral">Chế độ Khách</Badge>
              </div>
              <div className="flex flex-wrap gap-2">
                <a
                  href="./signin.html"
                  className="inline-flex h-9 items-center gap-2 rounded-lg bg-ink px-3.5 text-sm font-semibold text-canvas transition-opacity hover:opacity-90"
                >
                  <LogIn className="h-4 w-4" aria-hidden="true" />
                  Đăng nhập
                </a>
                <a
                  href="./signup.html"
                  className="inline-flex h-9 items-center gap-2 rounded-lg border border-line bg-elevated px-3.5 text-sm font-medium text-ink transition-colors hover:bg-hover"
                >
                  Tạo tài khoản mới
                </a>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Tab: Data & Backup */}
      {tab === 'data' && (
        <div
          id="settings-panel-data"
          role="tabpanel"
          aria-labelledby="settings-tab-data"
          className="space-y-4"
        >
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 sm:gap-3">
            <div className="studio-card rounded-2xl p-3.5 sm:p-4">
              <p className="studio-label">Số dự án</p>
              <p className="mt-1.5 font-mono text-xl font-bold tabular-nums text-ink">
                {projects.length}
              </p>
            </div>
            <div className="studio-card rounded-2xl p-3.5 sm:p-4">
              <p className="studio-label">Từ điển cá nhân</p>
              <p className="mt-1.5 font-mono text-xl font-bold tabular-nums text-info">
                {customEntries.length}
              </p>
            </div>
            <div className="studio-card col-span-2 rounded-2xl p-3.5 sm:col-span-1 sm:p-4">
              <p className="studio-label">Dung lượng Beat cục bộ</p>
              <p className="mt-1.5 font-mono text-xl font-bold tabular-nums text-beat">
                {formatMb(audioBytes)}
              </p>
            </div>
          </div>

          <div className="studio-card space-y-3 rounded-2xl p-4 sm:p-5">
            <h2 className="text-sm font-semibold text-ink">Sao lưu & Khôi phục JSON</h2>
            <p className="text-xs leading-relaxed text-ink-2">
              Tệp sao lưu chứa toàn bộ dự án, lịch sử phiên bản, kho vần, thư viện adlib và từ điển cá nhân.
              File beat gốc (MP3/WAV/OGG/M4A) <strong className="text-ink">không</strong> được nhúng để giữ tệp sao lưu nhẹ;
              chỉ lưu danh mục kiểm chứng (SHA-256) để bạn gắn lại beat khi đổi máy.
            </p>
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <Button
                variant="primary"
                className="h-auto min-h-9 py-2 text-xs sm:h-9 sm:py-0 sm:text-sm"
                onClick={() => void handleBackup()}
              >
                <Download className="h-4 w-4 shrink-0" aria-hidden="true" />
                Xuất sao lưu toàn bộ (.rs-backup.json)
              </Button>
              <select
                aria-label="Chế độ khôi phục"
                value={restoreMode}
                onChange={(e) => setRestoreMode(e.target.value as RestoreMode)}
                className="studio-input min-h-9 w-full py-2 text-xs leading-normal sm:w-auto"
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
          <div className="rounded-2xl border border-danger/40 bg-danger/5 p-4 sm:p-5">
            <div className="flex items-start gap-3">
              <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-danger" aria-hidden="true" />
              <div className="flex-1">
                <h2 className="text-sm font-semibold text-danger">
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
        <div
          id="settings-panel-dictionary"
          role="tabpanel"
          aria-labelledby="settings-tab-dictionary"
          className="studio-card space-y-4 rounded-2xl p-4 sm:p-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-ink">Nguồn dữ liệu & Độ bao phủ từ điển</h2>
            <Badge tone="info">CC BY-SA 4.0 + CC0</Badge>
          </div>
          <p className="text-xs leading-relaxed text-ink-2">{DICTIONARY_ATTRIBUTION}</p>
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 sm:gap-3">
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
            <div className="studio-well col-span-2 rounded-xl p-3.5 sm:col-span-1">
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
        <div
          id="settings-panel-legal"
          role="tabpanel"
          aria-labelledby="settings-tab-legal"
          className="studio-card space-y-4 rounded-2xl p-4 sm:space-y-5 sm:p-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-3.5">
            <div>
              <h2 className="text-sm font-semibold text-ink">
                Chính sách quyền riêng tư & Điều khoản sử dụng
              </h2>
              <p className="text-xs text-ink-3">
                Phiên bản {LEGAL_VERSION} · Tham chiếu Luật Bảo vệ dữ liệu cá nhân số 91/2025/QH15
              </p>
            </div>
            <Badge tone="ok">Minh bạch dữ liệu</Badge>
          </div>

          <div className="space-y-3">
            <h3 className="studio-label text-beat">A. Quyền riêng tư & Xử lý dữ liệu</h3>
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

          <div className="space-y-3 border-t border-line pt-4">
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

      {/* GitHub / Mã nguồn mở */}
      <footer className="studio-card flex flex-wrap items-center justify-between gap-2 rounded-2xl px-4 py-3 text-xs text-ink-2 sm:px-5">
        <div className="flex min-w-0 items-center gap-2">
          <Github className="h-4 w-4 shrink-0 text-ink-3" aria-hidden="true" />
          <span className="truncate font-medium text-ink">
            Mã nguồn mở trên GitHub · lm-haketo/Rhythm-Studio
          </span>
        </div>
        <a
          href="https://github.com/lm-haketo/Rhythm-Studio"
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-line bg-elevated px-3 py-1.5 font-medium text-ink transition-colors hover:border-beat/45 hover:bg-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-beat"
        >
          <span>Xem mã nguồn</span>
          <ExternalLink className="h-3.5 w-3.5 text-ink-3" aria-hidden="true" />
        </a>
      </footer>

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
            Nhập chính xác dòng chữ <strong className="font-mono text-danger">XOA TOAN BO</strong> vào ô bên dưới để xác nhận xóa toàn bộ dữ liệu Rhythm Studio trên trình duyệt này:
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
