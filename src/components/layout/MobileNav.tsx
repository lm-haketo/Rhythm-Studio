import { AudioWaveform, LayoutDashboard, Mic2, PenTool, Sparkles } from 'lucide-react';
import type { AppView } from '../../shared/types/project';
import { useUiStore } from '../../state';

const ITEMS: Array<{ id: AppView; label: string; icon: typeof PenTool }> = [
  { id: 'dashboard', label: 'Tổng quan', icon: LayoutDashboard },
  { id: 'workspace', label: 'Viết lời', icon: PenTool },
  { id: 'rhyme-finder', label: 'Tìm vần', icon: Sparkles },
  { id: 'flow-lab', label: 'Flow', icon: AudioWaveform },
  { id: 'adlib-studio', label: 'Adlib', icon: Mic2 },
];

export function MobileNav() {
  const activeView = useUiStore((s) => s.activeView);
  const setView = useUiStore((s) => s.setView);

  return (
    <nav
      aria-label="Điều hướng nhanh trên di động"
      className="flex h-14 shrink-0 items-center justify-around border-t border-line bg-panel px-1 md:hidden"
    >
      {ITEMS.map((item) => {
        const Icon = item.icon;
        const active = activeView === item.id;
        return (
          <button
            key={item.id}
            type="button"
            onClick={() => setView(item.id)}
            aria-current={active ? 'page' : undefined}
            className={`flex flex-1 flex-col items-center justify-center gap-0.5 py-1 text-[11px] font-medium ${
              active ? 'text-beat' : 'text-ink-3'
            }`}
          >
            <Icon className="h-4 w-4" />
            <span>{item.label}</span>
          </button>
        );
      })}
    </nav>
  );
}
