import { create } from 'zustand';
import { createProjectRecord, type NewProjectInput } from '../shared/defaults';
import { uid } from '../shared/unicode';
import type { ProjectRecord, SelectionContext, VersionKind, VersionSnapshot } from '../shared/types';
import { projectsRepo, versionsRepo } from '../storage/repos';
import { useUiStore } from './useUiStore';

export interface ProjectState {
  projects: ProjectRecord[];
  activeProjectId: string | null;
  activeSectionId: string | null;
  activeLineId: string | null;
  selection: SelectionContext | null;
  versions: VersionSnapshot[];
  isLoading: boolean;
  saveStatus: 'idle' | 'saving' | 'saved' | 'error';
  lastSavedAt: number | null;

  hydrate: () => Promise<void>;
  getActiveProject: () => ProjectRecord | null;
  createProject: (input: NewProjectInput) => Promise<ProjectRecord>;
  selectProject: (id: string | null) => Promise<void>;
  updateProject: (patch: Partial<ProjectRecord>) => Promise<void>;
  mutateActiveProject: (updater: (project: ProjectRecord) => ProjectRecord) => Promise<void>;
  deleteProject: (id: string) => Promise<void>;
  setProjectPublicFlag: (id: string, isPublic: boolean) => Promise<ProjectRecord | null>;
  duplicateProject: (id: string) => Promise<ProjectRecord | null>;
  setActiveFocus: (sectionId: string | null, lineId?: string | null) => void;
  setSelection: (sel: SelectionContext | null) => void;
  saveVersion: (
    kind: VersionKind,
    label: string,
    extra?: { note?: string; branchLabel?: string },
  ) => Promise<VersionSnapshot | null>;
  restoreVersion: (versionId: string) => Promise<boolean>;
  deleteVersion: (versionId: string) => Promise<void>;
  refreshVersions: () => Promise<void>;
  handoffToFlowLab: (sectionId: string, lineId?: string) => void;
}

export const useProjectStore = create<ProjectState>((set, get) => ({
  projects: [],
  activeProjectId: null,
  activeSectionId: null,
  activeLineId: null,
  selection: null,
  versions: [],
  isLoading: true,
  saveStatus: 'idle',
  lastSavedAt: null,

  async hydrate() {
    set({ isLoading: true });
    try {
      const projects = await projectsRepo.getAll();
      const lastId = useUiStore.getState().prefs.lastProjectId;
      const chosen = projects.find((p) => p.id === lastId) ?? projects[0] ?? null;
      const versions = chosen ? await versionsRepo.listByProject(chosen.id) : [];
      set({
        projects,
        activeProjectId: chosen?.id ?? null,
        activeSectionId: chosen?.sections[0]?.id ?? null,
        activeLineId: chosen?.sections[0]?.lines[0]?.id ?? null,
        versions,
        isLoading: false,
      });
    } catch {
      set({ isLoading: false, saveStatus: 'error' });
    }
  },

  getActiveProject() {
    const { projects, activeProjectId } = get();
    return projects.find((p) => p.id === activeProjectId) ?? null;
  },

  async createProject(input) {
    const project = createProjectRecord(input);
    await projectsRepo.put(project);
    const projects = await projectsRepo.getAll();
    useUiStore.getState().updatePrefs({ lastProjectId: project.id });
    set({
      projects,
      activeProjectId: project.id,
      activeSectionId: project.sections[0]?.id ?? null,
      activeLineId: project.sections[0]?.lines[0]?.id ?? null,
      selection: null,
      versions: [],
      saveStatus: 'saved',
      lastSavedAt: project.updatedAt,
    });
    return project;
  },

  async selectProject(id) {
    if (!id) {
      useUiStore.getState().updatePrefs({ lastProjectId: null });
      set({ activeProjectId: null, activeSectionId: null, activeLineId: null, selection: null, versions: [] });
      return;
    }
    const found = get().projects.find((p) => p.id === id) ?? (await projectsRepo.get(id));
    if (!found) return;
    const versions = await versionsRepo.listByProject(found.id);
    useUiStore.getState().updatePrefs({ lastProjectId: found.id });
    set({
      activeProjectId: found.id,
      activeSectionId: found.sections[0]?.id ?? null,
      activeLineId: found.sections[0]?.lines[0]?.id ?? null,
      selection: null,
      versions,
    });
  },

  async updateProject(patch) {
    await get().mutateActiveProject((p) => ({ ...p, ...patch }));
  },

  async mutateActiveProject(updater) {
    const current = get().getActiveProject();
    if (!current) return;
    const next: ProjectRecord = { ...updater(current), id: current.id, updatedAt: Date.now() };
    set((s) => ({
      saveStatus: 'saving',
      projects: s.projects
        .map((p) => (p.id === next.id ? next : p))
        .sort((a, b) => b.updatedAt - a.updatedAt),
    }));
    try {
      await projectsRepo.put(next);
      set({ saveStatus: 'saved', lastSavedAt: next.updatedAt });
    } catch {
      set({ saveStatus: 'error' });
    }
  },

  async deleteProject(id) {
    const target = get().projects.find((p) => p.id === id);
    if (target?.isPublic) {
      void import('../firebase/sync')
        .then((m) => m.unpublishProjectFromPublic(id))
        .catch(() => {});
    }
    await projectsRepo.remove(id);
    const projects = await projectsRepo.getAll();
    const wasActive = get().activeProjectId === id;
    const nextActive = wasActive ? (projects[0] ?? null) : get().getActiveProject();
    const versions = nextActive ? await versionsRepo.listByProject(nextActive.id) : [];
    if (wasActive) {
      useUiStore.getState().updatePrefs({ lastProjectId: nextActive?.id ?? null });
    }
    set({
      projects,
      activeProjectId: nextActive?.id ?? null,
      activeSectionId: nextActive?.sections[0]?.id ?? null,
      activeLineId: nextActive?.sections[0]?.lines[0]?.id ?? null,
      versions,
    });
  },

  async setProjectPublicFlag(id, isPublic) {
    const target = get().projects.find((p) => p.id === id) ?? (await projectsRepo.get(id));
    if (!target) return null;
    const next: ProjectRecord = { ...target, isPublic, updatedAt: Date.now() };
    set((s) => {
      const exists = s.projects.some((p) => p.id === next.id);
      const updatedList = exists
        ? s.projects.map((p) => (p.id === next.id ? next : p))
        : [...s.projects, next];
      return {
        saveStatus: 'saving',
        projects: updatedList.sort((a, b) => b.updatedAt - a.updatedAt),
      };
    });
    try {
      await projectsRepo.put(next);
      set({ saveStatus: 'saved', lastSavedAt: next.updatedAt });
      return next;
    } catch {
      set({ saveStatus: 'error' });
      return null;
    }
  },

  async duplicateProject(id) {
    const src = get().projects.find((p) => p.id === id);
    if (!src) return null;
    const now = Date.now();
    const copyId = uid('prj');
    const copy: ProjectRecord = {
      ...structuredClone(src),
      id: copyId,
      title: `${src.title} (bản sao)`,
      createdAt: now,
      updatedAt: now,
      adlibs: src.adlibs.map((a) => ({ ...structuredClone(a), id: uid('adl'), projectId: copyId })),
      flowSessions: src.flowSessions.map((f) => ({ ...structuredClone(f), id: uid('flw'), projectId: copyId })),
    };
    await projectsRepo.put(copy);
    const projects = await projectsRepo.getAll();
    set({ projects });
    return copy;
  },

  setActiveFocus(sectionId, lineId = null) {
    set({ activeSectionId: sectionId, activeLineId: lineId });
  },

  setSelection(sel) {
    set({ selection: sel });
  },

  async saveVersion(kind, label, extra) {
    const active = get().getActiveProject();
    if (!active) return null;
    const snap = await versionsRepo.createFromProject(active, kind, label, extra);
    const versions = await versionsRepo.listByProject(active.id);
    set({ versions });
    return snap;
  },

  async restoreVersion(versionId) {
    const active = get().getActiveProject();
    if (!active) return false;
    const target = await versionsRepo.get(versionId);
    if (!target || target.projectId !== active.id) return false;
    // Tự chụp bản an toàn trước khi khôi phục.
    await versionsRepo.createFromProject(active, 'pre_restore', `Trước khi khôi phục "${target.label}"`);
    await get().mutateActiveProject((p) => ({
      ...p,
      sections: structuredClone(target.payload.sections),
      storyBeats: structuredClone(target.payload.storyBeats),
      adlibs: structuredClone(target.payload.adlibs),
    }));
    await get().refreshVersions();
    return true;
  },

  async deleteVersion(versionId) {
    await versionsRepo.delete(versionId);
    await get().refreshVersions();
  },

  async refreshVersions() {
    const id = get().activeProjectId;
    if (!id) {
      set({ versions: [] });
      return;
    }
    const versions = await versionsRepo.listByProject(id);
    set({ versions });
  },

  handoffToFlowLab(sectionId, lineId) {
    set({ activeSectionId: sectionId, activeLineId: lineId ?? null });
    useUiStore.getState().setView('flow-lab');
  },
}));
