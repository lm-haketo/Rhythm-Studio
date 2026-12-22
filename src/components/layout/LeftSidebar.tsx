import {
  AudioWaveform,
  ChevronLeft,
  ChevronRight,
  FolderKanban,
  LayoutDashboard,
  Mic2,
  PenTool,
  Settings,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';
import type { AppView } from '../../shared/types/project';
import { useUiStore } from '../../state';
import { Button } from '../ui';

interface NavItem {
  id: AppView;
  label: string;
  icon: typeof LayoutDashboard;
}

const NAV_ITEMS: NavItem[] = [
  { id: 'dashboard', label: 'Tổng quan', icon: LayoutDashboard },
  { id: 'projects', label: 'Dự án của tôi', icon: FolderKanban },
  { id: 'workspace', label: 'Phòng viết lời', icon: PenTool },
  { id: 'rhyme-finder', label: 'Tìm vần', icon: Sparkles },
  { id: 'flow-lab', label: 'Flow Lab', icon: AudioWaveform },
  { id: 'adlib-studio', label: 'Adlib Studio', icon: Mic2 },
  { id: 'settings', label: 'Cài đặt', icon: Settings },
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
      <div className="p-2">
        {showClose && (
          <div className="mb-2 flex items-center justify-between px-2 py-1">
            <span className="text-sm font-bold text-ink">Rhythm Studio</span>
            <Button variant="ghost" size="icon" aria-label="Đóng menu" onClick={onClose}>
              <X className="h-4 w-4" />
            </Button>
          </div>
        )}
        <nav aria-label="Điều hướng chính" className="space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelect(item.id)}
                title={collapsed ? item.label : undefined}
                aria-current={active ? 'page' : undefined}
                className={`group relative flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm font-medium transition-all duration-200 ease-[var(--ux-ease)] ${
                  active
                    ? 'bg-beat/15 text-beat shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]'
                    : 'text-ink-2 hover:translate-x-0.5 hover:bg-hover/80 hover:text-ink'
                } ${collapsed ? 'justify-center px-0 hover:translate-x-0' : ''}`}
              >
                {active && (
                  <span
                    aria-hidden="true"
                    className="absolute left-0 top-1.5 bottom-1.5 w-[3px] rounded-full bg-beat shadow-[0_0_10px_rgba(245,158,11,0.8)]"
                  />
                )}
                <Icon className="h-4 w-4 shrink-0 transition-transform duration-200 group-hover:scale-110" />
                {!collapsed && <span className="truncate">{item.label}</span>}
              </button>
            );
          })}
        </nav>
      </div>

      <div className="border-t border-line p-2">
        <button
          type="button"
          onClick={() => openLegalModal('privacy')}
          title="Quyền riêng tư & Pháp lý (100% cục bộ)"
          className={`flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-xs text-ink-3 transition-colors hover:bg-hover hover:text-ink-2 ${
            collapsed ? 'justify-center px-0' : ''
          }`}
        >
          <ShieldCheck className="h-4 w-4 shrink-0 text-ok" />
          {!collapsed && <span className="truncate">100% Cục bộ · Pháp lý</span>}
        </button>

        {onToggleCollapse && (
          <button
            type="button"
            onClick={onToggleCollapse}
            aria-label={collapsed ? 'Mở rộng thanh bên trái' : 'Thu gọn thanh bên trái'}
            className="mt-1 hidden w-full items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs text-ink-3 hover:bg-hover hover:text-ink-2 lg:flex"
          >
            {collapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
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
        className={`hidden shrink-0 border-r border-line transition-[width] duration-300 ease-[var(--ux-ease)] md:block ${
          collapsed ? 'w-[58px]' : 'w-[58px] lg:w-[232px]'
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
          className="fixed inset-0 z-40 flex bg-black/70 md:hidden"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setMobileOpen(false);
          }}
        >
          <div className="h-full w-64 border-r border-line shadow-studio">
            <SidebarContent
              collapsed={false}
              onSelect={setView}
              showClose
              onClose={() => setMobileOpen(false)}
            />
          </div>
        </div>
      )}
    </>
  );
}
