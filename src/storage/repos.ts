import { LIMITS } from '../shared/limits';
import { computeSnapshotStats } from '../shared/defaults';
import { uid } from '../shared/unicode';
import type { AdlibTemplate } from '../shared/types/adlib';
import type { AudioBlobRecord, ProjectRecord, VersionKind, VersionSnapshot } from '../shared/types/project';
import type { LexiconEntry, RhymeBankGroup } from '../shared/types/phonology';
import type { LexiconStorePort } from '../shared/types/engines';
import { getDB } from './db';
import { LEXICON_META_KEY } from './prefs';

// ───────────────────────── projects ─────────────────────────
export const projectsRepo = {
  async getAll(): Promise<ProjectRecord[]> {
    const all = await (await getDB()).getAll('projects');
    return all.sort((a, b) => b.updatedAt - a.updatedAt);
  },
  async get(id: string): Promise<ProjectRecord | undefined> {
    return (await getDB()).get('projects', id);
  },
  async put(project: ProjectRecord): Promise<void> {
    await (await getDB()).put('projects', project);
  },
  /** Xóa dự án kèm version, rhyme bank của dự án và audio mồ côi. */
  async remove(id: string): Promise<void> {
    const db = await getDB();
    const project = await db.get('projects', id);
    const tx = db.transaction(['projects', 'versions', 'rhymeBanks'], 'readwrite');
    await tx.objectStore('projects').delete(id);
    for (const key of await tx.objectStore('versions').index('projectId').getAllKeys(id)) {
      await tx.objectStore('versions').delete(key);
    }
    for (const key of await tx.objectStore('rhymeBanks').index('projectId').getAllKeys(id)) {
      await tx.objectStore('rhymeBanks').delete(key);
    }
    await tx.done;
    const audioIdsToCheck = new Set<string>();
    if (project?.audioAssetId) audioIdsToCheck.add(project.audioAssetId);
    for (const stem of project?.stems ?? []) {
      if (stem.audioBlobId) audioIdsToCheck.add(stem.audioBlobId);
    }
    for (const audioId of audioIdsToCheck) {
      await audioRepo.deleteIfOrphan(audioId);
    }
  },
  async count(): Promise<number> {
    return (await getDB()).count('projects');
  },
};

// ───────────────────────── audioBlobs ─────────────────────────
export const audioRepo = {
  async put(record: AudioBlobRecord): Promise<void> {
    await (await getDB()).put('audioBlobs', record);
  },
  async get(id: string): Promise<AudioBlobRecord | undefined> {
    return (await getDB()).get('audioBlobs', id);
  },
  async findBySha256(sha: string): Promise<AudioBlobRecord | undefined> {
    return (await getDB()).getFromIndex('audioBlobs', 'sha256', sha);
  },
  async listMeta(): Promise<AudioBlobRecord['meta'][]> {
    const all = await (await getDB()).getAll('audioBlobs');
    return all.map((r) => r.meta);
  },
  async delete(id: string): Promise<void> {
    await (await getDB()).delete('audioBlobs', id);
  },
  /** Xóa audio nếu không còn dự án nào tham chiếu. */
  async deleteIfOrphan(id: string): Promise<void> {
    const projects = await projectsRepo.getAll();
    const stillReferenced = projects.some(
      (p) => p.audioAssetId === id || p.stems?.some((s) => s.audioBlobId === id) === true,
    );
    if (!stillReferenced) await audioRepo.delete(id);
  },
  async totalBytes(): Promise<number> {
    const metas = await audioRepo.listMeta();
    return metas.reduce((sum, m) => sum + m.sizeBytes, 0);
  },
};

// ───────────────────────── lexicon ─────────────────────────
export const lexiconRepo: LexiconStorePort = {
  getBuiltinSchemaVersion() {
    try {
      return localStorage.getItem(LEXICON_META_KEY);
    } catch {
      return null;
    }
  },
  setBuiltinSchemaVersion(version) {
    try {
      localStorage.setItem(LEXICON_META_KEY, version);
    } catch {
      /* bỏ qua */
    }
  },
  async countBuiltin() {
    return (await getDB()).count('builtinLexicon');
  },
  async putBuiltinChunk(entries: LexiconEntry[]) {
    const db = await getDB();
    const tx = db.transaction('builtinLexicon', 'readwrite');
    await Promise.all(entries.map((e) => tx.store.put(e)));
    await tx.done;
  },
  async getAllBuiltin() {
    return (await getDB()).getAll('builtinLexicon');
  },
  async clearBuiltin() {
    await (await getDB()).clear('builtinLexicon');
    try {
      localStorage.removeItem(LEXICON_META_KEY);
    } catch {
      /* bỏ qua */
    }
  },
  async getAllCustom() {
    return (await getDB()).getAll('customLexicon');
  },
  async putCustom(entry: LexiconEntry) {
    await (await getDB()).put('customLexicon', entry);
  },
  async deleteCustom(id: string) {
    await (await getDB()).delete('customLexicon', id);
  },
};

// ───────────────────────── rhymeBanks ─────────────────────────
export const rhymeBankRepo = {
  async getAll(): Promise<RhymeBankGroup[]> {
    return (await getDB()).getAll('rhymeBanks');
  },
  /** projectId = null → chỉ kho dùng chung; có id → kho của dự án + kho chung. */
  async getForProject(projectId: string | null): Promise<RhymeBankGroup[]> {
    const all = await rhymeBankRepo.getAll();
    return all
      .filter((g) => g.projectId === null || g.projectId === projectId)
      .sort((a, b) => b.updatedAt - a.updatedAt);
  },
  async put(group: RhymeBankGroup): Promise<void> {
    await (await getDB()).put('rhymeBanks', group);
  },
  async delete(id: string): Promise<void> {
    await (await getDB()).delete('rhymeBanks', id);
  },
};

// ───────────────────────── adlibLibrary ─────────────────────────
export const adlibLibraryRepo = {
  async getAll(): Promise<AdlibTemplate[]> {
    return (await getDB()).getAll('adlibLibrary');
  },
  async put(template: AdlibTemplate): Promise<void> {
    await (await getDB()).put('adlibLibrary', template);
  },
  async delete(id: string): Promise<void> {
    await (await getDB()).delete('adlibLibrary', id);
  },
};

// ───────────────────────── versions ─────────────────────────
export const versionsRepo = {
  async listByProject(projectId: string): Promise<VersionSnapshot[]> {
    const all = await (await getDB()).getAllFromIndex('versions', 'projectId', projectId);
    return all.sort((a, b) => b.createdAt - a.createdAt);
  },
  async get(id: string): Promise<VersionSnapshot | undefined> {
    return (await getDB()).get('versions', id);
  },
  async put(v: VersionSnapshot): Promise<void> {
    await (await getDB()).put('versions', v);
  },
  async delete(id: string): Promise<void> {
    await (await getDB()).delete('versions', id);
  },
  async getAll(): Promise<VersionSnapshot[]> {
    return (await getDB()).getAll('versions');
  },
  /** Tạo snapshot từ project hiện tại và áp dụng ring buffer cho bản auto (tối đa 30). */
  async createFromProject(
    project: ProjectRecord,
    kind: VersionKind,
    label: string,
    extra?: { note?: string; branchLabel?: string },
  ): Promise<VersionSnapshot> {
    const payload = structuredClone({
      sections: project.sections,
      storyBeats: project.storyBeats,
      adlibs: project.adlibs,
    });
    const snap: VersionSnapshot = {
      id: uid('ver'),
      projectId: project.id,
      kind,
      label,
      note: extra?.note,
      branchLabel: extra?.branchLabel,
      createdAt: Date.now(),
      payload,
      stats: computeSnapshotStats(payload),
    };
    await versionsRepo.put(snap);
    if (kind === 'auto') await versionsRepo.trimAuto(project.id);
    return snap;
  },
  async trimAuto(projectId: string): Promise<void> {
    const autos = (await versionsRepo.listByProject(projectId)).filter((v) => v.kind === 'auto');
    const extra = autos.slice(LIMITS.AUTO_VERSIONS_PER_PROJECT);
    for (const v of extra) await versionsRepo.delete(v.id);
  },
};
