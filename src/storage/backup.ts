import { SCHEMA_VERSION } from '../shared/types/project';
import type {
  FullBackupFile,
  LyricsTxtOptions,
  ProjectExportFile,
  ProjectRecord,
} from '../shared/types/project';
import { uid } from '../shared/unicode';
import { audioRepo, adlibLibraryRepo, lexiconRepo, projectsRepo, rhymeBankRepo, versionsRepo } from './repos';
import { destroyDB } from './db';
import { clearAllLocalStorage, loadPrefs, savePrefs } from './prefs';
import { ImportError, parseFullBackup, parseJsonSafe, parseProjectExport } from './validate';
import { tickToMusicalPosition } from '../shared/timing';

export { ImportError };

// ───────────── tải file về máy ─────────────
export function downloadTextFile(filename: string, text: string, mime = 'application/json'): void {
  const blob = new Blob([text], { type: `${mime};charset=utf-8` });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.rel = 'noopener';
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

export function safeFileName(name: string): string {
  return (
    name
      .normalize('NFC')
      .replace(/[\\/:*?"<>|\u0000-\u001f]/g, '')
      .replace(/\s+/g, '-')
      .slice(0, 60)
      .replace(/^-+|-+$/g, '') || 'rhythm-studio'
  );
}

export function dateStamp(d = new Date()): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}`;
}

// ───────────── xuất ─────────────
export async function buildProjectExport(projectId: string, includeVersions = true): Promise<ProjectExportFile> {
  const project = await projectsRepo.get(projectId);
  if (!project) throw new ImportError('Không tìm thấy dự án.');
  const metas = await audioRepo.listMeta();
  const referencedAudioIds = new Set<string>();
  if (project.audioAssetId) referencedAudioIds.add(project.audioAssetId);
  for (const stem of project.stems ?? []) {
    if (stem.audioBlobId) referencedAudioIds.add(stem.audioBlobId);
  }
  const audioManifest = metas
    .filter((m) => referencedAudioIds.has(m.id))
    .map((meta) => ({ meta, embedded: false as const }));
  return {
    app: 'rhythm-studio',
    kind: 'project',
    schemaVersion: SCHEMA_VERSION,
    exportedAt: Date.now(),
    project,
    rhymeBanks: (await rhymeBankRepo.getAll()).filter((g) => g.projectId === projectId),
    versions: includeVersions ? await versionsRepo.listByProject(projectId) : [],
    audioManifest,
  };
}

export async function exportProjectJson(projectId: string, includeVersions = true): Promise<string> {
  const file = await buildProjectExport(projectId, includeVersions);
  downloadTextFile(`${safeFileName(file.project.title)}-${dateStamp()}.rs-project.json`, JSON.stringify(file));
  return file.project.title;
}

export async function buildFullBackup(): Promise<FullBackupFile> {
  return {
    app: 'rhythm-studio',
    kind: 'backup',
    schemaVersion: SCHEMA_VERSION,
    exportedAt: Date.now(),
    projects: await projectsRepo.getAll(),
    customLexicon: await lexiconRepo.getAllCustom(),
    rhymeBanks: await rhymeBankRepo.getAll(),
    adlibLibrary: (await adlibLibraryRepo.getAll()).filter((t) => !t.isBuiltIn),
    versions: await versionsRepo.getAll(),
    prefs: loadPrefs(),
    audioManifest: (await audioRepo.listMeta()).map((meta) => ({ meta, embedded: false as const })),
  };
}

export async function exportFullBackup(): Promise<void> {
  const file = await buildFullBackup();
  downloadTextFile(`rhythm-studio-backup-${dateStamp()}.rs-backup.json`, JSON.stringify(file));
}

export function buildLyricsTxt(project: ProjectRecord, opts: LyricsTxtOptions): string {
  const out: string[] = [project.title];
  if (project.theme) out.push(`Chủ đề: ${project.theme}`);
  out.push(`BPM ${project.beatGrid.bpm} · ${project.beatGrid.timeSignature.numerator}/${project.beatGrid.timeSignature.denominator}`);
  out.push('');
  const sections = [...project.sections].sort((a, b) => a.order - b.order);
  const sig = project.beatGrid.timeSignature;
  for (const s of sections) {
    if (opts.includeSectionHeaders) out.push(`[${s.title}]`);
    if (opts.includeNotes && s.notes.trim()) out.push(`# ${s.notes.trim().replace(/\n/g, '\n# ')}`);
    for (const l of s.lines) {
      const prefix = opts.includeBarNumbers ? `${String(Math.floor(l.barStart) + 1).padStart(2, '0')} | ` : '';
      let text = l.text;
      if (opts.includeAdlibs) {
        const before = project.adlibs.filter((a) => a.lineId === l.id && a.relativePosition === 'before');
        const after = project.adlibs.filter((a) => a.lineId === l.id && a.relativePosition !== 'before');
        if (before.length) text = `${before.map((a) => `(${a.text})`).join(' ')} ${text}`;
        if (after.length) text = `${text} ${after.map((a) => `(${a.text})`).join(' ')}`;
      }
      out.push(`${prefix}${text}`);
      if (opts.includeNotes && l.notes.trim()) out.push(`   # ${l.notes.trim()}`);
    }
    out.push('');
  }
  void sig;
  void tickToMusicalPosition;
  return out.join('\n').replace(/\n{3,}/g, '\n\n').trimEnd() + '\n';
}

export function exportLyricsTxt(project: ProjectRecord, opts: LyricsTxtOptions): void {
  downloadTextFile(`${safeFileName(project.title)}.txt`, buildLyricsTxt(project, opts), 'text/plain');
}

// ───────────── nhập ─────────────
export interface ImportSummary {
  projects: number;
  versions: number;
  rhymeBankGroups: number;
  customWords: number;
  audioToReattach: string[];
}

async function reconcileProjectStems(
  project: ProjectRecord,
  audioToReattach: string[],
): Promise<ProjectRecord> {
  if (!project.stems || project.stems.length === 0) return project;
  const keptStems = [];
  for (const stem of project.stems) {
    const have = await audioRepo.get(stem.audioBlobId);
    if (have) {
      keptStems.push(stem);
    } else {
      audioToReattach.push(`${stem.label} — ${stem.fileName} (sha256 ${stem.sha256.slice(0, 12)}…)`);
    }
  }
  return { ...project, stems: keptStems };
}

/** Nhập 1 dự án. Luôn cấp id mới nếu id đã tồn tại (không ghi đè dữ liệu có sẵn). */
export async function importProjectFromText(text: string): Promise<{ project: ProjectRecord; summary: ImportSummary }> {
  const data = parseProjectExport(parseJsonSafe(text));
  const existing = await projectsRepo.get(data.project.id);
  let project = data.project;
  const idMap = new Map<string, string>();
  if (existing) {
    const newId = uid('prj');
    idMap.set(project.id, newId);
    project = {
      ...project,
      id: newId,
      title: `${project.title} (bản nhập)`,
      adlibs: project.adlibs.map((a) => ({ ...a, projectId: newId })),
      flowSessions: project.flowSessions.map((f) => ({ ...f, projectId: newId })),
    };
  }
  // audio không được nhúng → bỏ tham chiếu nếu máy này chưa có blob tương ứng
  const audioToReattach: string[] = [];
  if (project.audioAssetId) {
    const have = await audioRepo.get(project.audioAssetId);
    if (!have) {
      const m = data.audioManifest.find((x) => x.meta.id === project.audioAssetId);
      audioToReattach.push(m ? `${m.meta.name} (sha256 ${m.meta.sha256.slice(0, 12)}…)` : project.audioAssetId);
      project = { ...project, audioAssetId: undefined };
    }
  }
  project = await reconcileProjectStems(project, audioToReattach);
  const newPid = project.id;
  await projectsRepo.put(project);
  const bankIdMap = new Map<string, string>();
  for (const g of data.rhymeBanks) {
    const gid = (await rhymeBankRepo.getAll()).some((x) => x.id === g.id) ? uid('bank') : g.id;
    bankIdMap.set(g.id, gid);
    await rhymeBankRepo.put({ ...g, id: gid, projectId: newPid });
  }
  for (const v of data.versions) {
    const vid = (await versionsRepo.get(v.id)) ? uid('ver') : v.id;
    await versionsRepo.put({ ...v, id: vid, projectId: newPid });
  }
  return {
    project,
    summary: {
      projects: 1,
      versions: data.versions.length,
      rhymeBankGroups: data.rhymeBanks.length,
      customWords: 0,
      audioToReattach,
    },
  };
}

export type RestoreMode = 'merge' | 'replace';

export async function restoreBackupFromText(text: string, mode: RestoreMode): Promise<ImportSummary> {
  const data = parseFullBackup(parseJsonSafe(text));
  if (mode === 'replace') await wipeUserStores();
  const audioToReattach: string[] = [];
  const existingIds = new Set((await projectsRepo.getAll()).map((p) => p.id));
  for (const p of data.projects) {
    let project = p;
    if (mode === 'merge' && existingIds.has(p.id)) continue; // merge: không ghi đè dự án đã có
    if (project.audioAssetId && !(await audioRepo.get(project.audioAssetId))) {
      const m = data.audioManifest.find((x) => x.meta.id === project.audioAssetId);
      audioToReattach.push(m ? m.meta.name : project.audioAssetId);
      project = { ...project, audioAssetId: undefined };
    }
    project = await reconcileProjectStems(project, audioToReattach);
    await projectsRepo.put(project);
  }
  const keptProjects = new Set((await projectsRepo.getAll()).map((p) => p.id));
  for (const v of data.versions) {
    if (!keptProjects.has(v.projectId)) continue;
    if (mode === 'merge' && (await versionsRepo.get(v.id))) continue;
    await versionsRepo.put(v);
  }
  const bankIds = new Set((await rhymeBankRepo.getAll()).map((g) => g.id));
  for (const g of data.rhymeBanks) {
    if (g.projectId !== null && !keptProjects.has(g.projectId)) continue;
    if (mode === 'merge' && bankIds.has(g.id)) continue;
    await rhymeBankRepo.put(g);
  }
  const lexIds = new Set((await lexiconRepo.getAllCustom()).map((e) => e.id));
  for (const e of data.customLexicon) {
    if (mode === 'merge' && lexIds.has(e.id)) continue;
    await lexiconRepo.putCustom(e);
  }
  const tplIds = new Set((await adlibLibraryRepo.getAll()).map((t) => t.id));
  for (const t of data.adlibLibrary) {
    if (mode === 'merge' && tplIds.has(t.id)) continue;
    await adlibLibraryRepo.put(t);
  }
  if (mode === 'replace') savePrefs(data.prefs);
  return {
    projects: data.projects.length,
    versions: data.versions.length,
    rhymeBankGroups: data.rhymeBanks.length,
    customWords: data.customLexicon.length,
    audioToReattach,
  };
}

async function wipeUserStores(): Promise<void> {
  const { getDB } = await import('./db');
  const db = await getDB();
  for (const s of ['projects', 'versions', 'rhymeBanks', 'customLexicon', 'adlibLibrary'] as const) {
    await db.clear(s);
  }
}

// ───────────── xóa toàn bộ dữ liệu ─────────────
/** Xóa vĩnh viễn IndexedDB + localStorage của app trên máy này. */
export async function deleteAllLocalData(): Promise<void> {
  await destroyDB();
  clearAllLocalStorage();
  try {
    if (typeof caches !== 'undefined') {
      for (const k of await caches.keys()) await caches.delete(k);
    }
  } catch {
    /* bỏ qua */
  }
}
