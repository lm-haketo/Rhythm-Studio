import { useEffect, useRef } from 'react';
import {
  AppFooter,
  BottomTransportBar,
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

  const pushTimersRef = useRef<Map<string, number>>(new Map());

  // Dọn toàn bộ pending cloud push timers khi đăng xuất hoặc unmount
  useEffect(() => {
    const timers = pushTimersRef.current;
    return () => {
      for (const id of timers.values()) {
        window.clearTimeout(id);
      }
      timers.clear();
    };
  }, [authUser?.uid]);

  // Tự đẩy project lên Cloud Firestore (debounced theo từng project.id) khi có thay đổi đã lưu cục bộ
  useEffect(() => {
    if (!authUser || !activeProject || lastSavedAt === null) return;
    if (activeProject.updatedAt !== lastSavedAt) return;
    const projectToPush = activeProject;
    const projectId = projectToPush.id;
    const timers = pushTimersRef.current;
    const existing = timers.get(projectId);
    if (existing !== undefined) {
      window.clearTimeout(existing);
    }
    const timer = window.setTimeout(() => {
      timers.delete(projectId);
      void pushProjectToCloud(projectToPush);
    }, 1500);
    timers.set(projectId, timer);
  }, [authUser, activeProject, lastSavedAt, pushProjectToCloud]);

  // Phím tắt toàn cục: Space (Phát/Tạm dừng) và Ctrl+S / Cmd+S (Lưu phiên bản thủ công)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName?.toLowerCase();
      const isEditable =
        tag === 'input' ||
        tag === 'textarea' ||
        tag === 'select' ||
        tag === 'button' ||
        Boolean(target?.isContentEditable);

      if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && e.key.toLowerCase() === 's') {
        e.preventDefault();
        const project = useProjectStore.getState().getActiveProject();
        if (!project) return;
        const label = `Bản lưu ${new Date().toLocaleTimeString('vi-VN', {
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
        })}`;
        void useProjectStore
          .getState()
          .saveVersion('manual', label)
          .then((snap) => {
            if (snap) {
              useUiStore.getState().showToast(`Đã lưu bản nháp "${label}".`, 'ok');
            }
          });
        return;
      }

      if (
        e.code === 'Space' &&
        !e.repeat &&
        !e.ctrlKey &&
        !e.metaKey &&
        !e.altKey &&
        !isEditable
      ) {
        e.preventDefault();
        void useFlowStore.getState().togglePlay();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  return (
    <div className="flex h-full flex-col overflow-hidden bg-canvas text-ink">
      <TopStudioBar />

      <div className="flex min-h-0 flex-1 overflow-hidden">
        <LeftSidebar />

        <main className="min-w-0 flex-1 overflow-y-auto bg-canvas">
          {activeView === 'workspace' && (
            <FeatureSlot
              feature="workspace"
              exportName="WorkspacePage"
              fallbackLabel="Phòng viết lời & Story Structure"
            />
          )}
          {activeView === 'flow-lab' && (
            <FeatureSlot
              feature="flow-lab"
              exportName="FlowLabPage"
              fallbackLabel="Flow Lab & Timeline"
            />
          )}
          {activeView !== 'workspace' && activeView !== 'flow-lab' && (
            <div className="flex min-h-full flex-col">
              <div className="flex-1">
                {activeView === 'dashboard' && <DashboardPage />}
                {activeView === 'projects' && <ProjectsPage />}
                {activeView === 'community' && (
                  <FeatureSlot
                    feature="community"
                    exportName="CommunityPage"
                    fallbackLabel="Dự án công khai"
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
                {activeView === 'adlib-studio' && (
                  <FeatureSlot
                    feature="adlib-studio"
                    exportName="AdlibStudioPage"
                    fallbackLabel="Adlib Studio"
                  />
                )}
                {activeView === 'profile' && (
                  <FeatureSlot
                    feature="profile"
                    exportName="ProfilePage"
                    fallbackLabel="Hồ sơ nghệ sĩ"
                  />
                )}
                {activeView === 'settings' && (
                  <FeatureSlot
                    feature="settings"
                    exportName="SettingsPage"
                    fallbackLabel="Cài đặt & Quyền riêng tư"
                  />
                )}
              </div>
              <AppFooter />
            </div>
          )}
        </main>

        <RightPanel />
      </div>

      <BottomTransportBar />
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
