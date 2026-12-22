import { Bookmark, BookOpen, Compass, Sparkles, X } from 'lucide-react';
import type { RightPanelTab } from '../../shared/types/project';
import { useUiStore } from '../../state';
import { Button, SlidingPillTabs } from '../ui';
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
    <div className="flex h-full flex-col bg-panel">
      <div className="flex items-center justify-between gap-1.5 border-b border-line px-2 py-1.5">
        <div className="min-w-0 flex-1 overflow-x-auto">
          <SlidingPillTabs
            role="tablist"
            ariaLabel="Công cụ trợ lý bên phải"
            size="sm"
            value={activeTab}
            onChange={setActiveRightTab}
            items={TABS.map((t) => {
              const Icon = t.icon;
              return {
                id: t.id,
                label: t.label,
                shortLabel: t.short,
                icon: <Icon className="h-3.5 w-3.5" />,
              };
            })}
          />
        </div>
        {onClose && (
          <Button variant="ghost" size="icon" aria-label="Đóng bảng gợi ý" onClick={onClose}>
            <X className="h-4 w-4" />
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
          className="hidden w-[350px] shrink-0 border-l border-line xl:block"
        >
          <RightPanelInner />
        </aside>
      )}

      {/* Tablet & Mobile Drawer / Bottom Sheet */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 flex items-end justify-end bg-black/70 sm:items-stretch xl:hidden"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setMobileOpen(false);
          }}
        >
          <div className="h-[78vh] w-full rounded-t-2xl border-t border-line shadow-studio sm:h-full sm:w-[370px] sm:rounded-none sm:border-l sm:border-t-0">
            <RightPanelInner onClose={() => setMobileOpen(false)} />
          </div>
        </div>
      )}
    </>
  );
}
