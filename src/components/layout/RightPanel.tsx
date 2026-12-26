import type { KeyboardEvent } from 'react';
import { Bookmark, BookOpen, Compass, Sparkles, X } from 'lucide-react';
import type { RightPanelTab } from '../../shared/types/project';
import { useUiStore } from '../../state/useUiStore';
import { Button } from '../ui';
import { FeatureSlot } from './FeatureSlot';

const TABS: Array<{ id: RightPanelTab; label: string; short: string; icon: typeof Sparkles }> = [
  { id: 'rhyme-suggestions', label: 'Gợi ý vần', short: 'Vần', icon: Sparkles },
  { id: 'word-analysis', label: 'Phân tích từ', short: 'Ngữ âm', icon: BookOpen },
  { id: 'rhyme-bank', label: 'Kho vần', short: 'Kho vần', icon: Bookmark },
  { id: 'contextual', label: 'Trợ lý ngữ cảnh', short: 'Ngữ cảnh', icon: Compass },
];

function RightPanelInner({ onClose }: { onClose?: () => void }) {
  const activeTab = useUiStore((s) => s.prefs.activeRightTab);
  const setActiveRightTab = useUiStore((s) => s.setActiveRightTab);

  const handleTabKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const idx = TABS.findIndex((t) => t.id === activeTab);
    if (idx === -1) return;
    let nextIdx = -1;
    if (e.key === 'ArrowRight') nextIdx = (idx + 1) % TABS.length;
    else if (e.key === 'ArrowLeft') nextIdx = (idx - 1 + TABS.length) % TABS.length;
    else if (e.key === 'Home') nextIdx = 0;
    else if (e.key === 'End') nextIdx = TABS.length - 1;
    if (nextIdx !== -1) {
      e.preventDefault();
      const nextTab = TABS[nextIdx];
      setActiveRightTab(nextTab.id);
      const el = e.currentTarget.querySelector<HTMLButtonElement>(`[data-tab-id="${nextTab.id}"]`);
      el?.focus();
    }
  };

  return (
    <div className="flex h-full min-h-0 flex-1 flex-col bg-panel">
      <div className="flex items-stretch justify-between border-b border-line bg-well/60 px-1.5">
        <div
          className="grid min-w-0 flex-1 grid-cols-4"
          role="tablist"
          aria-label="Công cụ kiểm tra ngữ cảnh"
          onKeyDown={handleTabKeyDown}
        >
          {TABS.map((t) => {
            const Icon = t.icon;
            const active = activeTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                role="tab"
                id={`right-tab-${t.id}`}
                data-tab-id={t.id}
                aria-selected={active}
                aria-controls={`right-panel-${t.id}`}
                tabIndex={active ? 0 : -1}
                onClick={() => setActiveRightTab(t.id)}
                title={t.label}
                className={`relative flex min-h-[36px] min-w-0 items-center justify-center gap-1 px-1 py-2 text-[11px] transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-beat sm:py-2.5 ${
                  active
                    ? 'font-semibold text-ink'
                    : 'font-medium text-ink-3 hover:bg-hover/50 hover:text-ink-2'
                }`}
              >
                <Icon
                  className={`h-3.5 w-3.5 shrink-0 ${active ? 'text-beat' : 'text-ink-3'}`}
                  aria-hidden="true"
                />
                <span className="truncate">{t.short}</span>
                {active && (
                  <span
                    className="absolute inset-x-1.5 bottom-0 h-[2px] rounded-t bg-beat"
                    aria-hidden="true"
                  />
                )}
              </button>
            );
          })}
        </div>
        {onClose && (
          <div className="flex items-center pl-1">
            <Button variant="ghost" size="icon" aria-label="Đóng bảng gợi ý" onClick={onClose}>
              <X className="h-4 w-4" aria-hidden="true" />
            </Button>
          </div>
        )}
      </div>

      <div
        role="tabpanel"
        id={`right-panel-${activeTab}`}
        aria-labelledby={`right-tab-${activeTab}`}
        className="flex-1 overflow-y-auto"
      >
        {activeTab === 'rhyme-suggestions' && (
          <FeatureSlot
            feature="rhyme-finder"
            exportName="RhymeSuggestionsPanel"
            fallbackLabel="Gợi ý vần"
          />
        )}
        {activeTab === 'word-analysis' && (
          <FeatureSlot
            feature="rhyme-finder"
            exportName="WordAnalysisPanel"
            fallbackLabel="Phân tích ngữ âm"
          />
        )}
        {activeTab === 'rhyme-bank' && (
          <FeatureSlot
            feature="rhyme-bank"
            exportName="RhymeBankPanel"
            fallbackLabel="Kho vần cá nhân"
          />
        )}
        {activeTab === 'contextual' && (
          <FeatureSlot
            feature="workspace"
            exportName="ContextualSuggestionsPanel"
            fallbackLabel="Trợ lý ngữ cảnh"
          />
        )}
      </div>
    </div>
  );
}

export function RightPanel() {
  const collapsed = useUiStore((s) => s.prefs.rightPanelCollapsed);
  const mobileOpen = useUiStore((s) => s.mobileRightOpen);
  const setMobileOpen = useUiStore((s) => s.setMobileRightOpen);

  return (
    <>
      {/* Desktop (>= 1280px) */}
      {!collapsed && (
        <aside
          aria-label="Bảng gợi ý & Kho vần"
          className="hidden w-[356px] shrink-0 border-l border-line xl:block"
        >
          <RightPanelInner />
        </aside>
      )}

      {/* Tablet & Mobile Drawer / Bottom Sheet */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 flex items-end justify-end bg-black/75 backdrop-blur-sm sm:items-stretch xl:hidden"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setMobileOpen(false);
          }}
        >
          <div className="flex h-[82dvh] w-full flex-col overflow-hidden rounded-t-xl border-t border-line bg-panel shadow-studio sm:h-full sm:w-[376px] sm:rounded-none sm:border-l sm:border-t-0">
            <div className="mx-auto my-2 h-1 w-9 shrink-0 rounded-full bg-line sm:hidden" aria-hidden="true" />
            <RightPanelInner onClose={() => setMobileOpen(false)} />
          </div>
        </div>
      )}
    </>
  );
}
