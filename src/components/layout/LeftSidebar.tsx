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
  group: 'studio' | 'system';
}

const NAV_ITEMS: NavItem[] = [
  { id: 'dashboard', label: 'Tổng quan', icon: LayoutDashboard, group: 'studio' },
  { id: 'projects', label: 'Dự án của tôi', icon: FolderKanban, group: 'studio' },
  { id: 'workspace', label: 'Phòng viết lời', icon: PenTool, group: 'studio' },
  { id: 'rhyme-finder', label: 'Tìm vần', icon: Sparkles, group: 'studio' },
  { id: 'flow-lab', label: 'Flow Lab', icon: AudioWaveform, group: 'studio' },
  { id: 'adlib-studio', label: 'Adlib Studio', icon: Mic2, group: 'studio' },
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
    <div className="flex h-full flex-col justify-between bg-panel/95">
      <div className="p-2.5">
        {showClose && (
          <div className="mb-3 flex items-center justify-between border-b border-white/[0.07] px-2 pb-2.5">
            <span className="text-sm font-bold tracking-tight text-ink">Rhythm Studio</span>
            <Button variant="ghost" size="icon" aria-label="Đóng menu" onClick={onClose}>
              <X className="h-4 w-4" aria-hidden="true" />
            </Button>
          </div>
        )}

        {!collapsed && (
          <p className="studio-label mb-2 px-2.5 pt-1">Không gian sáng tác</p>
        )}

        <nav aria-label="Điều hướng chính" className="space-y-1">
          {NAV_ITEMS.map((item, idx) => {
            const Icon = item.icon;
            const active = activeView === item.id;
            const isSystemFirst = item.group === 'system' && NAV_ITEMS[idx - 1]?.group !== 'system';
            return (
              <div key={item.id}>
                {isSystemFirst && (
                  <div className="my-2.5 border-t border-white/[0.07]" aria-hidden="true" />
                )}
                <button
                  type="button"
                  onClick={() => onSelect(item.id)}
                  title={collapsed ? item.label : undefined}
                  aria-current={active ? 'page' : undefined}
                  className={`group relative flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-sm font-medium transition-all duration-150 ${
                    active
                      ? 'border border-beat/30 bg-gradient-to-r from-beat/15 via-beat/10 to-transparent text-beat shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]'
                      : 'border border-transparent text-ink-2 hover:bg-white/[0.05] hover:text-ink'
                  } ${collapsed ? 'justify-center px-0' : ''}`}
                >
                  {active && !collapsed && (
                    <span
                      className="absolute left-0 top-1/2 h-5 w-1 -translate-y-1/2 rounded-r-full bg-beat shadow-[0_0_8px_rgba(245,158,11,0.8)]"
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

      <div className="border-t border-white/[0.07] p-2.5">
        <button
          type="button"
          onClick={() => openLegalModal('privacy')}
          title="Quyền riêng tư & Pháp lý (100% cục bộ)"
          className={`flex w-full items-center gap-2 rounded-xl border border-ok/20 bg-ok/[0.06] px-2.5 py-2 text-xs font-medium text-ink-2 transition-colors hover:border-ok/40 hover:bg-ok/10 hover:text-ink ${
            collapsed ? 'justify-center px-0' : ''
          }`}
        >
          <ShieldCheck className="h-4 w-4 shrink-0 text-ok" aria-hidden="true" />
          {!collapsed && <span className="truncate">100% Cục bộ · Pháp lý</span>}
        </button>

        {onToggleCollapse && (
          <button
            type="button"
            onClick={onToggleCollapse}
            aria-label={collapsed ? 'Mở rộng thanh bên trái' : 'Thu gọn thanh bên trái'}
            className="mt-1.5 hidden w-full items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs text-ink-3 transition-colors hover:bg-white/[0.05] hover:text-ink-2 lg:flex"
          >
            {collapsed ? (
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            ) : (
              <ChevronLeft className="h-4 w-4" aria-hidden="true" />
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
        className={`hidden shrink-0 border-r border-white/[0.07] transition-[width] duration-150 md:block ${
          collapsed ? 'w-[60px]' : 'w-[60px] lg:w-[236px]'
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
          <div className="h-full w-64 border-r border-white/10 shadow-studio">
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
