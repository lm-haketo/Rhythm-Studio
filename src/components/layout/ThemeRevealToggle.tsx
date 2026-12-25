import type { MouseEvent } from 'react';
import { Moon, Sun } from 'lucide-react';
import { useUiStore } from '../../state/useUiStore';

/**
 * Lucian #219 — Circular-reveal theme toggle button.
 * Dùng View Transition API (clip-path circle từ tọa độ click) và fallback mượt cho mọi trình duyệt.
 */
export function ThemeRevealToggle({ className = '' }: { className?: string }) {
  const theme = useUiStore((s) => s.prefs.theme);
  const toggleTheme = useUiStore((s) => s.toggleTheme);
  const isDark = theme === 'dark';

  const handleClick = (e: MouseEvent<HTMLButtonElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX || rect.left + rect.width / 2;
    const y = e.clientY || rect.top + rect.height / 2;
    if (e.detail > 0) e.currentTarget.blur();
    toggleTheme({ x, y });
  };

  return (
    <button
      type="button"
      onClick={handleClick}
      aria-label={isDark ? 'Chuyển sang chế độ Sáng' : 'Chuyển sang chế độ Tối'}
      title={isDark ? 'Chuyển sang chế độ Sáng' : 'Chuyển sang chế độ Tối'}
      data-testid="theme-toggle"
      className={`inline-flex h-8 w-8 items-center justify-center rounded-lg border border-line bg-elevated text-ink-2 transition-colors duration-150 hover:border-beat/50 hover:bg-hover hover:text-beat active:translate-y-[0.5px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-beat focus-visible:ring-offset-1 focus-visible:ring-offset-canvas ${className}`}
    >
      {isDark ? (
        <Sun className="h-4 w-4 transition-transform duration-200" aria-hidden="true" />
      ) : (
        <Moon className="h-4 w-4 transition-transform duration-200" aria-hidden="true" />
      )}
    </button>
  );
}
