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
import { SettingsPage } from './features/settings';
import {
  useAdlibStore,
  useAuthStore,
  useFlowStore,
  useProjectStore,
  useRhymeStore,
  useUiStore,
} from './state';

export function App() {
  const activeView = useUiStore((s) => s.activeView);
  const syncFromHash = useUiStore((s) => s.syncFromHash);

  const hydrate = useProjectStore((s) => s.hydrate);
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

  // Đồng bộ BeatGrid, Audio và Rhyme Bank khi đổi project đang mở
  useEffect(() => {
    if (!activeProject) {
      void loadProjectAudio(undefined);
      void loadRhymeBanks(null);
      return;
    }
    syncBeatGrid(activeProject.beatGrid);
    void loadProjectAudio(activeProject.audioAssetId);
    void loadRhymeBanks(activeProject.id);
  }, [
    activeProject?.id,
    activeProject?.audioAssetId,
    activeProject?.beatGrid,
    syncBeatGrid,
    loadProjectAudio,
    loadRhymeBanks,
  ]);

  // Tự đẩy project lên Cloud Firestore (debounced) khi đã đăng nhập
  useEffect(() => {
    if (!authUser || !activeProject) return;
    const timer = window.setTimeout(() => {
      void pushProjectToCloud(activeProject);
    }, 1500);
    return () => window.clearTimeout(timer);
  }, [authUser, activeProject, pushProjectToCloud]);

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
              feature={'chord-studio' as never}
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
          {activeView === 'settings' && <SettingsPage />}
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
