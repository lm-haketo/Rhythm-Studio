import { AudioWaveform, LayoutDashboard, Mic2, Music2, PenTool, Sparkles } from 'lucide-react';
import type { AppView } from '../../shared/types/project';
import { useUiStore } from '../../state';

const ITEMS: Array<{ id: AppView; label: string; icon: typeof PenTool }> = [
  { id: 'dashboard', label: 'Tổng quan', icon: LayoutDashboard },
  { id: 'workspace', label: 'Viết lời', icon: PenTool },
  { id: 'chord-studio', label: 'Hợp âm', icon: Music2 },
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
      className="flex h-[58px] w-full shrink-0 items-center justify-between overflow-x-hidden border-t border-line bg-panel/95 px-0.5 backdrop-blur-md md:hidden"
      style={{ paddingBottom: 'env(safe-area-inset-bottom, 0px)' }}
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
            className={`relative flex min-w-0 flex-1 flex-col items-center justify-center gap-0.5 rounded-lg px-0.5 py-1.5 text-[10px] font-medium transition-colors ${
              active ? 'text-beat' : 'text-ink-3 hover:text-ink-2'
            }`}
          >
            {active && (
              <span
                className="absolute top-0 h-0.5 w-5 rounded-full bg-beat shadow-[0_0_8px_rgba(245,158,11,0.85)]"
                aria-hidden="true"
              />
            )}
            <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span className="max-w-full truncate whitespace-nowrap leading-tight">{item.label}</span>
          </button>
        );
      })}
    </nav>
  );
}
