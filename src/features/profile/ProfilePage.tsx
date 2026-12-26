import React, { useEffect, useMemo, useRef, useState } from 'react';
import { FileUp, FolderKanban, Globe, Mic2, Music2, Sparkles } from 'lucide-react';
import { MorphActionButton, UploadProgressPanel, type UploadFileItem } from '../../components/ui';
import { useProjectStore } from '../../state/useProjectStore';
import { useUiStore } from '../../state/useUiStore';
import { ProfilePhotoCropper } from './ProfilePhotoCropper';

const PROFILE_STORAGE_KEY = 'rs_profile_v1';

export interface ArtistProfile {
  displayName: string;
  bio: string;
  genres: string[];
  avatarDataUrl: string | null;
}

const DEFAULT_PROFILE: ArtistProfile = {
  displayName: 'Nghệ sĩ Rhythm Studio',
  bio: '',
  genres: ['Rap/Hip-hop'],
  avatarDataUrl: null,
};

const GENRE_OPTIONS = [
  'Pop',
  'Ballad',
  'Rap/Hip-hop',
  'R&B',
  'Indie',
  'Lo-fi',
  'Acoustic',
] as const;

function loadLocalProfile(): ArtistProfile {
  if (typeof window === 'undefined') return DEFAULT_PROFILE;
  try {
    const raw = window.localStorage.getItem(PROFILE_STORAGE_KEY);
    if (!raw) return DEFAULT_PROFILE;
    const parsed = JSON.parse(raw) as Partial<ArtistProfile>;
    return {
      displayName:
        typeof parsed.displayName === 'string' && parsed.displayName.trim()
          ? parsed.displayName
          : DEFAULT_PROFILE.displayName,
      bio: typeof parsed.bio === 'string' ? parsed.bio : '',
      genres: Array.isArray(parsed.genres)
        ? parsed.genres.filter((g): g is string => typeof g === 'string')
        : DEFAULT_PROFILE.genres,
      avatarDataUrl: typeof parsed.avatarDataUrl === 'string' ? parsed.avatarDataUrl : null,
    };
  } catch {
    return DEFAULT_PROFILE;
  }
}

function persistLocalProfile(profile: ArtistProfile): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(profile));
    window.dispatchEvent(new Event('rs-profile-updated'));
  } catch {
    // Ignore storage quota errors
  }
}

function getFileColor(ext: string): string {
  const lower = ext.toLowerCase();
  if (lower === 'json') return '#6366F1';
  if (lower === 'mp3' || lower === 'wav' || lower === 'm4a' || lower === 'ogg') return '#10B981';
  return '#F59E0B';
}

export function ProfilePage() {
  const projects = useProjectStore((s) => s.projects);
  const showToast = useUiStore((s) => s.showToast);

  const [profile, setProfile] = useState<ArtistProfile>(() => loadLocalProfile());
  const [uploadItems, setUploadItems] = useState<UploadFileItem[]>([]);
  const importInputRef = useRef<HTMLInputElement | null>(null);
  const timersRef = useRef<ReturnType<typeof setInterval>[]>([]);

  useEffect(() => {
    return () => {
      timersRef.current.forEach((t) => clearInterval(t));
      timersRef.current = [];
    };
  }, []);

  const stats = useMemo(() => {
    const totalProjects = projects.length;
    const publicProjects = projects.filter((p) => p.isPublic).length;
    const totalLines = projects.reduce(
      (sum, p) =>
        sum + p.sections.reduce((secSum, sec) => secSum + (sec.lines?.length ?? 0), 0),
      0,
    );
    return { totalProjects, publicProjects, totalLines };
  }, [projects]);

  const toggleGenre = (genre: string) => {
    setProfile((prev) => {
      const exists = prev.genres.includes(genre);
      return {
        ...prev,
        genres: exists ? prev.genres.filter((g) => g !== genre) : [...prev.genres, genre],
      };
    });
  };

  const handleAvatarSave = (dataUrl: string) => {
    setProfile((prev) => {
      const next = { ...prev, avatarDataUrl: dataUrl };
      persistLocalProfile(next);
      return next;
    });
    showToast('Đã cập nhật ảnh đại diện nghệ sĩ', 'ok');
  };

  const handleSaveProfile = async () => {
    const cleaned: ArtistProfile = {
      ...profile,
      displayName: profile.displayName.trim() || DEFAULT_PROFILE.displayName,
      bio: profile.bio.trim(),
    };
    setProfile(cleaned);
    persistLocalProfile(cleaned);
    await new Promise((resolve) => setTimeout(resolve, 420));
    showToast('Đã lưu hồ sơ nghệ sĩ cục bộ', 'ok');
    return true;
  };

  const startSimulatedImport = (file: File) => {
    const ext = file.name.includes('.') ? file.name.split('.').pop() || 'file' : 'file';
    const id = `imp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const sizeMb = Math.max(0.01, Number((file.size / (1024 * 1024)).toFixed(2)));
    const newItem: UploadFileItem = {
      id,
      name: file.name,
      sizeMb,
      ext: ext.toUpperCase().slice(0, 4),
      color: getFileColor(ext),
      progress: 12,
      state: 'uploading',
    };
    setUploadItems((prev) => [newItem, ...prev.slice(0, 4)]);

    const interval = setInterval(() => {
      setUploadItems((prev) =>
        prev.map((item) => {
          if (item.id !== id) return item;
          const nextProgress = Math.min(100, item.progress + 22);
          if (nextProgress >= 100) {
            clearInterval(interval);
            return { ...item, progress: 100, state: 'ok' };
          }
          return { ...item, progress: nextProgress };
        }),
      );
    }, 180);
    timersRef.current.push(interval);
  };

  const handleImportFiles = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    Array.from(files).forEach(startSimulatedImport);
    e.target.value = '';
  };

  const handleRetryItem = (id: string) => {
    setUploadItems((prev) =>
      prev.map((item) => (item.id === id ? { ...item, progress: 20, state: 'uploading' } : item)),
    );
    const interval = setInterval(() => {
      setUploadItems((prev) =>
        prev.map((item) => {
          if (item.id !== id) return item;
          const nextProgress = Math.min(100, item.progress + 28);
          if (nextProgress >= 100) {
            clearInterval(interval);
            return { ...item, progress: 100, state: 'ok' };
          }
          return { ...item, progress: nextProgress };
        }),
      );
    }, 180);
    timersRef.current.push(interval);
  };

  return (
    <div className="mx-auto w-full max-w-5xl px-3 py-4 sm:px-6 sm:py-6">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-[var(--ux-ink)] sm:text-2xl">
            Hồ sơ nghệ sĩ
          </h1>
          <p className="mt-0.5 text-xs text-[var(--ux-ink-3)] sm:text-sm">
            Quản lý ảnh đại diện, nghệ danh và dữ liệu sáng tác cục bộ của bạn.
          </p>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--ux-line)] bg-[var(--ux-surface)] px-3 py-1 text-xs font-medium text-[var(--ux-ink-2)]">
          <Sparkles className="h-3.5 w-3.5 text-[var(--ux-accent)]" />
          Lưu cục bộ · Đồng bộ thanh điều hướng
        </span>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Left Column: Photo Cropper + Quick Stats */}
        <div className="flex flex-col gap-4 lg:col-span-5">
          <ProfilePhotoCropper
            initialAvatar={profile.avatarDataUrl}
            displayName={profile.displayName}
            onSave={handleAvatarSave}
          />

          <div className="grid grid-cols-3 gap-2.5">
            <div className="rounded-xl border border-[var(--ux-line)] bg-[var(--ux-surface)] p-3 text-center">
              <FolderKanban className="mx-auto mb-1 h-4 w-4 text-[var(--ux-accent)]" />
              <div className="text-lg font-bold text-[var(--ux-ink)]">{stats.totalProjects}</div>
              <div className="text-[11px] text-[var(--ux-ink-3)]">Dự án cục bộ</div>
            </div>
            <div className="rounded-xl border border-[var(--ux-line)] bg-[var(--ux-surface)] p-3 text-center">
              <Globe className="mx-auto mb-1 h-4 w-4 text-[var(--ux-mint)]" />
              <div className="text-lg font-bold text-[var(--ux-ink)]">{stats.publicProjects}</div>
              <div className="text-[11px] text-[var(--ux-ink-3)]">Đã công khai</div>
            </div>
            <div className="rounded-xl border border-[var(--ux-line)] bg-[var(--ux-surface)] p-3 text-center">
              <Mic2 className="mx-auto mb-1 h-4 w-4 text-amber-400" />
              <div className="text-lg font-bold text-[var(--ux-ink)]">{stats.totalLines}</div>
              <div className="text-[11px] text-[var(--ux-ink-3)]">Dòng lyric</div>
            </div>
          </div>
        </div>

        {/* Right Column: Artist Identity Form + Local File Import */}
        <div className="flex flex-col gap-5 lg:col-span-7">
          <section className="rounded-2xl border border-[var(--ux-line)] bg-[var(--ux-surface)] p-4 sm:p-5">
            <div className="mb-4 flex items-center gap-2">
              <Music2 className="h-4 w-4 text-[var(--ux-accent)]" />
              <h2 className="text-sm font-semibold text-[var(--ux-ink)]">Thông tin nghệ sĩ</h2>
            </div>

            <div className="flex flex-col gap-4">
              <div>
                <label
                  htmlFor="profile-display-name"
                  className="mb-1.5 block text-xs font-medium text-[var(--ux-ink-2)]"
                >
                  Nghệ danh
                </label>
                <input
                  id="profile-display-name"
                  type="text"
                  value={profile.displayName}
                  onChange={(e) => setProfile((p) => ({ ...p, displayName: e.target.value }))}
                  placeholder="Nhập nghệ danh của bạn..."
                  maxLength={60}
                  className="w-full rounded-xl border border-[var(--ux-line-2)] bg-[var(--ux-surface-2)] px-3.5 py-2.5 text-sm text-[var(--ux-ink)] outline-none transition-colors focus:border-[var(--ux-accent)]"
                />
              </div>

              <div>
                <label
                  htmlFor="profile-bio"
                  className="mb-1.5 block text-xs font-medium text-[var(--ux-ink-2)]"
                >
                  Giới thiệu ngắn
                </label>
                <textarea
                  id="profile-bio"
                  rows={3}
                  value={profile.bio}
                  onChange={(e) => setProfile((p) => ({ ...p, bio: e.target.value }))}
                  placeholder="Phong cách sáng tác, màu sắc âm nhạc hoặc thông điệp nghệ sĩ..."
                  maxLength={240}
                  className="w-full resize-none rounded-xl border border-[var(--ux-line-2)] bg-[var(--ux-surface-2)] px-3.5 py-2.5 text-sm text-[var(--ux-ink)] outline-none transition-colors focus:border-[var(--ux-accent)]"
                />
              </div>

              <div>
                <span className="mb-2 block text-xs font-medium text-[var(--ux-ink-2)]">
                  Thể loại nhạc
                </span>
                <div className="flex flex-wrap gap-2">
                  {GENRE_OPTIONS.map((genre) => {
                    const active = profile.genres.includes(genre);
                    return (
                      <button
                        key={genre}
                        type="button"
                        onClick={() => toggleGenre(genre)}
                        aria-pressed={active}
                        className={`rounded-full border px-3 py-1.5 text-xs font-medium transition-colors ${
                          active
                            ? 'border-[var(--ux-accent)] bg-[var(--ux-accent)] text-[var(--ux-accent-ink)]'
                            : 'border-[var(--ux-line)] bg-[var(--ux-surface-2)] text-[var(--ux-ink-2)] hover:border-[var(--ux-line-2)] hover:text-[var(--ux-ink)]'
                        }`}
                      >
                        {genre}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex items-center justify-end pt-1">
                <MorphActionButton
                  label="Lưu hồ sơ"
                  busyLabel="Đang lưu..."
                  okLabel="Đã lưu hồ sơ"
                  onAction={handleSaveProfile}
                />
              </div>
            </div>
          </section>

          {/* Compact Local File Import / Backup Test Section */}
          <section className="rounded-2xl border border-[var(--ux-line)] bg-[var(--ux-surface)] p-4 sm:p-5">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-semibold text-[var(--ux-ink)]">
                  Nhập tệp cục bộ / Kiểm tra sao lưu
                </h2>
                <p className="text-xs text-[var(--ux-ink-3)]">
                  Chọn nhanh tệp sao lưu JSON hoặc tệp âm thanh (MP3/WAV) để theo dõi tiến trình xử
                  lý cục bộ.
                </p>
              </div>
              <input
                ref={importInputRef}
                type="file"
                multiple
                accept=".json,audio/*"
                onChange={handleImportFiles}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => importInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--ux-line-2)] bg-[var(--ux-surface-2)] px-3 py-2 text-xs font-medium text-[var(--ux-ink)] transition-colors hover:bg-[var(--ux-surface-3)]"
              >
                <FileUp className="h-3.5 w-3.5" />
                <span>Chọn tệp JSON / Audio</span>
              </button>
            </div>

            {uploadItems.length > 0 ? (
              <UploadProgressPanel
                items={uploadItems}
                onRetry={handleRetryItem}
                onClear={() => setUploadItems([])}
              />
            ) : (
              <div className="rounded-xl border border-dashed border-[var(--ux-line-2)] bg-[var(--ux-surface-2)]/50 px-4 py-5 text-center text-xs text-[var(--ux-ink-3)]">
                Chưa có tệp nào trong hàng đợi. Nhấn &ldquo;Chọn tệp JSON / Audio&rdquo; để kiểm tra
                tiến trình nhập cục bộ.
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
