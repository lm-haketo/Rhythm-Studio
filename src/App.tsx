import { useEffect } from 'react';
import {
  FeatureSlot,
  LeftSidebar,
  LegalModal,
  MobileNav,
  RightPanel,
  ToastBar,
  TopStudioBar,
} from './components/layout';
import { DashboardPage, ProjectsPage } from './features/dashboard';
import { useAdlibStore } from './state/useAdlibStore';
import { useAuthStore } from './state/useAuthStore';
import { useFlowStore } from './state/useFlowStore';
import { useProjectStore } from './state/useProjectStore';
import { useRhymeStore } from './state/useRhymeStore';
import { useUiStore } from './state/useUiStore';

export function App() {
  const activeView = useUiStore((s) => s.activeView);
  const syncFromHash = useUiStore((s) => s.syncFromHash);

  const hydrate = useProjectStore((s) => s.hydrate);
  const lastSavedAt = useProjectStore((s) => s.lastSavedAt);
  const activeProject = useProjectStore((s) =>
    s.projects.find((p) => p.id === s.activeProjectId) ?? null,
  );

  const syncBeatGrid = useFlowStore((s) => s.syncBeatGrid);
  const loadProjectAudio = useFlowStore((s) => s.loadProjectAudio);
  const loadRhymeBanks = useRhymeStore((s) => s.loadRhymeBanks);
  const loadAdlibLibrary = useAdlibStore((s) => s.loadLibrary);
  const initAuth = useAuthStore((s) => s.initAuth);
  const authUser = useAuthStore((s) => s.user);
  const authModalOpen = useAuthStore((s) => s.authModalOpen);
  const pushProjectToCloud = useAuthStore((s) => s.pushProjectToCloud);

  // Khởi tạo dữ liệu cục bộ, Firebase Auth listener & hash routing
  useEffect(() => {
    void hydrate();
    void loadAdlibLibrary();
    const unsubAuth = initAuth();
    const onHash = () => syncFromHash();
    window.addEventListener('hashchange', onHash);
    return () => {
      unsubAuth();
      window.removeEventListener('hashchange', onHash);
    };
  }, [hydrate, loadAdlibLibrary, initAuth, syncFromHash]);

  // Đồng bộ BeatGrid khi đổi project hoặc beatGrid
  useEffect(() => {
    if (!activeProject) return;
    syncBeatGrid(activeProject.beatGrid);
  }, [activeProject?.id, activeProject?.beatGrid, syncBeatGrid]);

  // Tải audio của project chỉ khi audioAssetId thay đổi
  useEffect(() => {
    void loadProjectAudio(activeProject?.audioAssetId);
  }, [activeProject?.audioAssetId, loadProjectAudio]);

  // Tải Rhyme Bank chỉ khi đổi project đang mở
  useEffect(() => {
    void loadRhymeBanks(activeProject?.id ?? null);
  }, [activeProject?.id, loadRhymeBanks]);

  // Tự đẩy project lên Cloud Firestore (debounced) khi có thay đổi đã lưu cục bộ
  useEffect(() => {
    if (!authUser || !activeProject || lastSavedAt === null) return;
    if (activeProject.updatedAt !== lastSavedAt) return;
    const timer = window.setTimeout(() => {
      void pushProjectToCloud(activeProject);
    }, 1500);
    return () => window.clearTimeout(timer);
  }, [authUser, activeProject, lastSavedAt, pushProjectToCloud]);

  return (
    <div className="flex h-full flex-col overflow-hidden bg-canvas text-ink">
      <TopStudioBar />

      <div className="flex min-h-0 flex-1 overflow-hidden">
        <LeftSidebar />

        <main className="min-w-0 flex-1 overflow-y-auto bg-canvas">
          {activeView === 'dashboard' && <DashboardPage />}
          {activeView === 'projects' && <ProjectsPage />}
          {activeView === 'workspace' && (
            <FeatureSlot
              feature="workspace"
              exportName="WorkspacePage"
              fallbackLabel="Phòng viết lời & Story Structure"
            />
          )}
          {activeView === 'chord-studio' && (
            <FeatureSlot
              feature="chord-studio"
              exportName="ChordStudioPage"
              fallbackLabel="Hợp âm & Vòng hòa thanh"
            />
          )}
          {activeView === 'rhyme-finder' && (
            <FeatureSlot
              feature="rhyme-finder"
              exportName="RhymeFinderPage"
              fallbackLabel="Tìm vần tiếng Việt"
            />
          )}
          {activeView === 'flow-lab' && (
            <FeatureSlot
              feature="flow-lab"
              exportName="FlowLabPage"
              fallbackLabel="Flow Lab & Timeline"
            />
          )}
          {activeView === 'adlib-studio' && (
            <FeatureSlot
              feature="adlib-studio"
              exportName="AdlibStudioPage"
              fallbackLabel="Adlib Studio"
            />
          )}
          {activeView === 'settings' && (
            <FeatureSlot
              feature="settings"
              exportName="SettingsPage"
              fallbackLabel="Cài đặt & Quyền riêng tư"
            />
          )}
        </main>

        <RightPanel />
      </div>

      <MobileNav />
      <LegalModal />
      {authModalOpen && (
        <FeatureSlot feature="auth" exportName="AuthModal" fallbackLabel="Tài khoản" />
      )}
      <ToastBar />
    </div>
  );
}

export default App;
