import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { useShallow } from 'zustand/react/shallow';
import { Cloud, Disc3, Keyboard, LogIn, Menu, PanelRight, UserCheck } from 'lucide-react';
import { useAuthStore } from '../../state/useAuthStore';
import { useProjectStore } from '../../state/useProjectStore';
import { useUiStore } from '../../state/useUiStore';
import { Button, Modal } from '../ui';
import { ThemeRevealToggle } from './ThemeRevealToggle';

export function TopStudioBar() {
  const activeProject = useProjectStore(
    useShallow((s) => {
      const p = s.projects.find((item) => item.id === s.activeProjectId);
      if (!p) return null;
      return { id: p.id, title: p.title };
    }),
  );

  const prefs = useUiStore((s) => s.prefs);
  const toggleRightPanel = useUiStore((s) => s.toggleRightPanel);
  const setMobileSidebarOpen = useUiStore((s) => s.setMobileSidebarOpen);
  const setMobileRightOpen = useUiStore((s) => s.setMobileRightOpen);
  const setView = useUiStore((s) => s.setView);

  const user = useAuthStore((s) => s.user);
  const syncStatus = useAuthStore((s) => s.syncStatus);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== '?' || e.ctrlKey || e.metaKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target?.isContentEditable) {
        return;
      }
      e.preventDefault();
      setShortcutsOpen((prev) => !prev);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  return (
    <header className="relative z-20 flex h-[48px] shrink-0 items-center justify-between gap-2 border-b border-line bg-panel px-2.5 sm:px-3.5 md:h-[52px]">
      {/* Trái: Menu mobile + Brand + Tên bài */}
      <div className="flex min-w-0 items-center gap-1.5 sm:gap-2">
        <Button
          variant="ghost"
          size="icon"
          className="shrink-0 md:hidden"
          aria-label="Mở thanh điều hướng"
          onClick={() => setMobileSidebarOpen(true)}
        >
          <Menu className="h-4 w-4" aria-hidden="true" />
        </Button>

        <div className="flex shrink-0 items-center gap-2">
          <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-beat/35 bg-beat/15 text-beat">
            <Disc3 className="h-4 w-4" aria-hidden="true" />
          </div>
          <span className="shrink-0 whitespace-nowrap text-[13px] font-bold tracking-tight text-ink sm:text-sm">
            Rhythm Studio
          </span>
        </div>

        {activeProject && (
          <div className="hidden min-w-0 items-center gap-2 sm:flex">
            <span className="h-4 w-px shrink-0 bg-line" aria-hidden="true" />
            <button
              type="button"
              onClick={() => setView('workspace')}
              className="min-w-0 max-w-[220px] truncate rounded-md border border-line bg-elevated px-2.5 py-0.5 text-xs font-medium text-ink-2 transition-colors duration-150 hover:border-beat/45 hover:bg-hover hover:text-ink active:translate-y-[0.5px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-beat md:max-w-[300px]"
              title={`Mở phòng viết lời: ${activeProject.title}`}
            >
              {activeProject.title}
            </button>
          </div>
        )}
      </div>

      {/* Phải: Sáng/Tối + Tài khoản + Phím tắt + Toggle Right Panel */}
      <div className="flex shrink-0 items-center gap-1 sm:gap-1.5">
        <ThemeRevealToggle />

        {user ? (
          <button
            type="button"
            onClick={() => setView('settings')}
            aria-label={`Tài khoản ${user.displayName || user.email || 'đã đăng nhập'}`}
            title={`Đang đồng bộ: ${user.email || 'Tài khoản'}`}
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-ok/35 bg-ok/10 p-0 text-xs font-medium text-ink transition-colors hover:border-ok/60 sm:w-auto sm:px-2.5"
          >
            {syncStatus === 'syncing' ? (
              <Cloud className="h-3.5 w-3.5 shrink-0 animate-pulse text-beat" aria-hidden="true" />
            ) : (
              <UserCheck className="h-3.5 w-3.5 shrink-0 text-ok" aria-hidden="true" />
            )}
            <span className="hidden max-w-[110px] truncate whitespace-nowrap sm:inline">
              {user.displayName || user.email?.split('@')[0] || 'Tài khoản'}
            </span>
          </button>
        ) : (
          <a
            href="./signin.html"
            aria-label="Đăng nhập tài khoản"
            data-testid="open-auth-btn"
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-line bg-elevated p-0 text-xs font-medium text-ink transition-colors hover:bg-hover sm:w-auto sm:px-2.5"
          >
            <LogIn className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span className="hidden shrink-0 whitespace-nowrap sm:inline">Đăng nhập</span>
          </a>
        )}

        <Button
          variant="ghost"
          size="icon"
          aria-label="Phím tắt bàn phím (?)"
          title="Phím tắt bàn phím (?)"
          onClick={() => setShortcutsOpen(true)}
          className="hidden sm:inline-flex"
        >
          <Keyboard className="h-4 w-4" aria-hidden="true" />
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

      {shortcutsOpen &&
        typeof document !== 'undefined' &&
        createPortal(
          <Modal
            open={shortcutsOpen}
            onClose={() => setShortcutsOpen(false)}
            title="Phím tắt Rhythm Studio"
            subtitle="Thao tác nhanh khi không nhập liệu trong ô văn bản."
          >
            <div className="space-y-2 text-xs">
              {[
                { key: 'Space', desc: 'Phát / Tạm dừng nhịp' },
                { key: 'Ctrl + S', desc: 'Lưu nhanh phiên bản dự án' },
                { key: '?', desc: 'Mở / Đóng bảng phím tắt này' },
                { key: 'Esc', desc: 'Đóng hộp thoại hiện tại' },
              ].map((item) => (
                <div
                  key={item.key}
                  className="flex items-center justify-between rounded-xl border border-line bg-elevated px-3 py-2"
                >
                  <span className="text-ink-2">{item.desc}</span>
                  <kbd className="rounded-md border border-line bg-panel px-2 py-0.5 font-mono text-[11px] font-semibold text-ink">
                    {item.key}
                  </kbd>
                </div>
              ))}
            </div>
          </Modal>,
          document.body,
        )}
    </header>
  );
}
