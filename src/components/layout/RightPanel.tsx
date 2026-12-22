import { Bookmark, BookOpen, Compass, Sparkles, X } from 'lucide-react';
import type { RightPanelTab } from '../../shared/types/project';
import { useUiStore } from '../../state';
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

  return (
    <div className="flex h-full flex-col bg-panel/95">
      <div className="flex items-center justify-between gap-2 border-b border-white/[0.08] px-2.5 py-2">
        <div className="studio-tab-rail flex-1 overflow-x-auto" role="tablist">
          {TABS.map((t) => {
            const Icon = t.icon;
            const active = activeTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveRightTab(t.id)}
                title={t.label}
                className={`flex flex-1 shrink-0 items-center justify-center gap-1 rounded-md px-2 py-1.5 text-[11px] font-semibold transition-all duration-150 ${
                  active
                    ? 'bg-elevated text-beat shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]'
                    : 'text-ink-2 hover:text-ink'
                }`}
              >
                <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{t.short}</span>
              </button>
            );
          })}
        </div>
        {onClose && (
          <Button variant="ghost" size="icon" aria-label="Đóng bảng gợi ý" onClick={onClose}>
            <X className="h-4 w-4" aria-hidden="true" />
          </Button>
        )}
      </div>

      <div className="flex-1 overflow-y-auto">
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
          className="hidden w-[356px] shrink-0 border-l border-white/[0.07] xl:block"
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
          <div className="studio-glass h-[80vh] w-full overflow-hidden rounded-t-2xl sm:h-full sm:w-[376px] sm:rounded-none sm:border-l sm:border-t-0">
            <RightPanelInner onClose={() => setMobileOpen(false)} />
          </div>
        </div>
      )}
    </>
  );
}
