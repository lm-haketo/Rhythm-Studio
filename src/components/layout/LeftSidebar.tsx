import {
  AudioWaveform,
  ChevronLeft,
  ChevronRight,
  FolderKanban,
  Github,
  Globe,
  LayoutDashboard,
  Mic2,
  Music2,
  PenTool,
  Settings,
  ShieldCheck,
  Sparkles,
  User,
  X,
} from 'lucide-react';
import type { AppView } from '../../shared/types/project';
import { useUiStore } from '../../state/useUiStore';
import { Button } from '../ui';
import { GITHUB_REPO_URL } from './AppFooter';

type NavGroup = 'manage' | 'studio' | 'system';

interface NavItem {
  id: AppView;
  label: string;
  icon: typeof LayoutDashboard;
  group: NavGroup;
}

const GROUP_LABEL: Record<NavGroup, string> = {
  manage: 'QUẢN LÝ',
  studio: 'PHÒNG THU',
  system: 'HỆ THỐNG',
};

const NAV_ITEMS: NavItem[] = [
  { id: 'dashboard', label: 'Tổng quan', icon: LayoutDashboard, group: 'manage' },
  { id: 'projects', label: 'Dự án của tôi', icon: FolderKanban, group: 'manage' },
  { id: 'community', label: 'Cộng đồng', icon: Globe, group: 'manage' },
  { id: 'workspace', label: 'Phòng viết lời', icon: PenTool, group: 'studio' },
  { id: 'chord-studio', label: 'Hợp âm', icon: Music2, group: 'studio' },
  { id: 'rhyme-finder', label: 'Tìm vần', icon: Sparkles, group: 'studio' },
  { id: 'flow-lab', label: 'Flow Lab', icon: AudioWaveform, group: 'studio' },
  { id: 'adlib-studio', label: 'Adlib Studio', icon: Mic2, group: 'studio' },
  { id: 'profile', label: 'Hồ sơ', icon: User, group: 'system' },
  { id: 'settings', label: 'Cài đặt', icon: Settings, group: 'system' },
];

function SidebarContent({
  collapsed,
  onSelect,
  onToggleCollapse,
  showClose,
  onClose,
}: {
  collapsed: boolean;
  onSelect: (v: AppView) => void;
  onToggleCollapse?: () => void;
  showClose?: boolean;
  onClose?: () => void;
}) {
  const activeView = useUiStore((s) => s.activeView);
  const openLegalModal = useUiStore((s) => s.openLegalModal);

  return (
    <div className="flex h-full flex-col justify-between bg-panel">
      <div className="overflow-y-auto p-2.5">
        {showClose && (
          <div className="mb-3 flex items-center justify-between border-b border-line px-2 pb-2.5">
            <span className="text-sm font-bold tracking-tight text-ink">Rhythm Studio</span>
            <Button variant="ghost" size="icon" aria-label="Đóng menu" onClick={onClose}>
              <X className="h-4 w-4" aria-hidden="true" />
            </Button>
          </div>
        )}

        <nav aria-label="Điều hướng chính" className="space-y-0.5">
          {NAV_ITEMS.map((item, idx) => {
            const Icon = item.icon;
            const active = activeView === item.id;
            const prevGroup = idx > 0 ? NAV_ITEMS[idx - 1]?.group : null;
            const isGroupStart = item.group !== prevGroup;

            return (
              <div key={item.id}>
                {isGroupStart && (
                  collapsed ? (
                    idx > 0 && <div className="my-2 border-t border-line" aria-hidden="true" />
                  ) : (
                    <div
                      className={`px-2.5 pb-1 font-mono text-[10px] font-semibold uppercase tracking-[0.09em] text-ink-3 ${
                        idx > 0 ? 'mt-3.5 border-t border-line/70 pt-2.5' : 'pt-1'
                      }`}
                      aria-hidden="true"
                    >
                      {GROUP_LABEL[item.group]}
                    </div>
                  )
                )}
                <button
                  type="button"
                  onClick={() => onSelect(item.id)}
                  title={collapsed ? item.label : undefined}
                  aria-current={active ? 'page' : undefined}
                  className={`group relative flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-[13px] transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-beat ${
                    active
                      ? 'border border-line bg-elevated font-semibold text-ink'
                      : 'border border-transparent font-medium text-ink-2 hover:bg-hover hover:text-ink'
                  } ${collapsed ? 'justify-center px-0' : ''}`}
                >
                  {active && (
                    <span
                      className="absolute bottom-1.5 left-0 top-1.5 w-[3px] rounded-r bg-beat"
                      aria-hidden="true"
                    />
                  )}
                  <Icon
                    className={`h-4 w-4 shrink-0 transition-colors ${
                      active ? 'text-beat' : 'text-ink-3 group-hover:text-ink'
                    }`}
                    aria-hidden="true"
                  />
                  {!collapsed && <span className="truncate">{item.label}</span>}
                </button>
              </div>
            );
          })}
        </nav>
      </div>

      <div className="border-t border-line p-2">
        <a
          href={GITHUB_REPO_URL}
          target="_blank"
          rel="noopener noreferrer"
          title="Mã nguồn mở trên GitHub"
          className={`flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs text-ink-3 transition-colors hover:bg-hover hover:text-ink-2 ${
            collapsed ? 'justify-center px-0' : ''
          }`}
        >
          <Github className="h-3.5 w-3.5 shrink-0 text-ink-3" aria-hidden="true" />
          {!collapsed && <span className="truncate">GitHub</span>}
        </a>

        <button
          type="button"
          onClick={() => openLegalModal('privacy')}
          title="Quyền riêng tư & Pháp lý"
          className={`flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs text-ink-3 transition-colors hover:bg-hover hover:text-ink-2 ${
            collapsed ? 'justify-center px-0' : ''
          }`}
        >
          <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-ink-3" aria-hidden="true" />
          {!collapsed && <span className="truncate">Quyền riêng tư · Pháp lý</span>}
        </button>

        {onToggleCollapse && (
          <button
            type="button"
            onClick={onToggleCollapse}
            aria-label={collapsed ? 'Mở rộng thanh bên trái' : 'Thu gọn thanh bên trái'}
            className="mt-1 hidden w-full items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs text-ink-3 transition-colors hover:bg-hover hover:text-ink-2 lg:flex"
          >
            {collapsed ? (
              <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            {!collapsed && <span>Thu gọn</span>}
          </button>
        )}
      </div>
    </div>
  );
}

export function LeftSidebar() {
  const collapsed = useUiStore((s) => s.prefs.sidebarCollapsed);
  const toggleSidebar = useUiStore((s) => s.toggleSidebar);
  const setView = useUiStore((s) => s.setView);
  const mobileOpen = useUiStore((s) => s.mobileSidebarOpen);
  const setMobileOpen = useUiStore((s) => s.setMobileSidebarOpen);

  return (
    <>
      {/* Desktop / Tablet Sidebar */}
      <aside
        className={`hidden shrink-0 border-r border-line transition-[width] duration-150 md:block ${
          collapsed ? 'w-[60px]' : 'w-[60px] lg:w-[232px]'
        }`}
      >
        <div className="hidden h-full lg:block">
          <SidebarContent
            collapsed={collapsed}
            onSelect={setView}
            onToggleCollapse={toggleSidebar}
          />
        </div>
        {/* Tablet icon rail */}
        <div className="h-full lg:hidden">
          <SidebarContent collapsed={true} onSelect={setView} />
        </div>
      </aside>

      {/* Mobile Slide-over Drawer */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 flex bg-black/75 backdrop-blur-sm md:hidden"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setMobileOpen(false);
          }}
        >
          <div className="h-full w-64 border-r border-line shadow-studio">
            <SidebarContent
              collapsed={false}
              onSelect={(v) => {
                setView(v);
                setMobileOpen(false);
              }}
              showClose
              onClose={() => setMobileOpen(false)}
            />
          </div>
        </div>
      )}
    </>
  );
}
