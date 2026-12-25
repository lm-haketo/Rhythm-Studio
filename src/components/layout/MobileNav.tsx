import { AudioWaveform, LayoutDashboard, Mic2, Music2, PenTool, Sparkles } from 'lucide-react';
import type { AppView } from '../../shared/types/project';
import { useUiStore } from '../../state/useUiStore';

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
      className="flex h-[56px] w-full shrink-0 items-stretch justify-between overflow-x-hidden border-t border-line bg-panel px-1 md:hidden"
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
            className={`relative flex min-w-0 flex-1 flex-col items-center justify-center gap-0.5 px-0.5 py-1.5 text-[10px] transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-beat ${
              active ? 'font-semibold text-ink' : 'font-medium text-ink-3 hover:text-ink-2'
            }`}
          >
            {active && (
              <span
                className="absolute top-0 h-[2px] w-6 rounded-b bg-beat"
                aria-hidden="true"
              />
            )}
            <Icon
              className={`h-4 w-4 shrink-0 ${active ? 'text-beat' : 'text-ink-3'}`}
              aria-hidden="true"
            />
            <span className="max-w-full truncate whitespace-nowrap leading-tight">{item.label}</span>
          </button>
        );
      })}
    </nav>
  );
}
