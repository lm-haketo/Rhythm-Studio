import type { ProjectRecord, PublicProjectRecord } from '../shared/types/project';
import {
  adlibLibraryRepo,
  lexiconRepo,
  projectsRepo,
  rhymeBankRepo,
} from '../storage/repos';
import {
  parseAdlibTemplate,
  parseLexicon,
  parseProject,
  parsePublicProject,
  parseRhymeGroup,
} from '../storage/validate';
import { getFirebaseDb } from './config';

const lastSyncedProjectUpdatedAt = new Map<string, number>();

function syncKey(uid: string, projectId: string): string {
  return `${uid}:${projectId}`;
}

export function clearSyncCache(): void {
  lastSyncedProjectUpdatedAt.clear();
}

/**
 * Firestore không chấp nhận giá trị `undefined` (kể cả trong các field tùy chọn như
 * `musicalKey`, `stems`, `keyVariants` hoặc phần tử mảng); lọc đệ quy trước khi ghi.
 */
function stripUndefined<T>(value: T): T {
  if (Array.isArray(value)) {
    return value
      .filter((item) => item !== undefined)
      .map((item) => stripUndefined(item)) as unknown as T;
  }
  if (value !== null && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (v !== undefined) {
        out[k] = stripUndefined(v);
      }
    }
    return out as T;
  }
  return value;
}

export async function publishProjectToPublic(
  uid: string,
  ownerName: string,
  project: ProjectRecord,
): Promise<void> {
  const [{ doc, setDoc }, db] = await Promise.all([
    import('firebase/firestore'),
    getFirebaseDb(),
  ]);
  const now = Math.round(Date.now());
  const clean = parsePublicProject({
    id: project.id,
    ownerUid: uid,
    ownerName: (ownerName || '').trim() || 'Nghệ sĩ',
    title: project.title,
    theme: project.theme,
    mood: project.mood,
    dialect: project.dialect,
    musicalKey: project.musicalKey,
    ...(project.demoUrl ? { demoUrl: project.demoUrl } : {}),
    beatGrid: project.beatGrid,
    sections: project.sections,
    adlibs: project.adlibs,
    notes: project.notes,
    updatedAt: Math.round(project.updatedAt || now),
    publishedAt: now,
  });
  const ref = doc(db, 'publicProjects', clean.id);
  // KHÔNG bao giờ upload Audio Blob lên Firestore (chỉ đồng bộ metadata/text công khai).
  await setDoc(ref, stripUndefined(clean));
}

export async function unpublishProjectFromPublic(projectId: string): Promise<void> {
  const [{ deleteDoc, doc }, db] = await Promise.all([
    import('firebase/firestore'),
    getFirebaseDb(),
  ]);
  await deleteDoc(doc(db, 'publicProjects', projectId));
}

export async function listPublicProjects(maxCount = 30): Promise<PublicProjectRecord[]> {
  const [{ collection, getDocs, limit, orderBy, query }, db] = await Promise.all([
    import('firebase/firestore'),
    getFirebaseDb(),
  ]);
  const safeMax = Math.min(100, Math.max(1, Math.round(maxCount)));
  const q = query(
    collection(db, 'publicProjects'),
    orderBy('updatedAt', 'desc'),
    limit(safeMax),
  );
  const querySnap = await getDocs(q);
  const results: PublicProjectRecord[] = [];
  for (const snap of querySnap.docs) {
    try {
      const parsed = parsePublicProject(snap.data());
      if (parsed.id === snap.id) {
        results.push(parsed);
      }
    } catch {
      continue;
    }
  }
  return results;
}

export async function listPublicProjectsByOwner(
  ownerUid: string,
  maxCount = 30,
): Promise<PublicProjectRecord[]> {
  const cleanOwnerUid = ownerUid.trim();
  if (!cleanOwnerUid) return [];
  const [{ collection, getDocs, limit, query, where }, db] = await Promise.all([
    import('firebase/firestore'),
    getFirebaseDb(),
  ]);
  const safeMax = Math.min(100, Math.max(1, Math.round(maxCount)));
  const q = query(
    collection(db, 'publicProjects'),
    where('ownerUid', '==', cleanOwnerUid),
    limit(safeMax),
  );
  const querySnap = await getDocs(q);
  const results: PublicProjectRecord[] = [];
  for (const snap of querySnap.docs) {
    try {
      const parsed = parsePublicProject(snap.data());
      if (parsed.id === snap.id) {
        results.push(parsed);
      }
    } catch {
      continue;
    }
  }
  results.sort((a, b) => b.updatedAt - a.updatedAt);
  return results;
}

export async function getPublicProject(projectId: string): Promise<PublicProjectRecord | null> {
  const [{ doc, getDoc }, db] = await Promise.all([
    import('firebase/firestore'),
    getFirebaseDb(),
  ]);
  const snap = await getDoc(doc(db, 'publicProjects', projectId));
  if (!snap.exists()) return null;
  try {
    const parsed = parsePublicProject(snap.data());
    return parsed.id === snap.id ? parsed : null;
  } catch {
    return null;
  }
}

export async function pushProjectToCloud(
  uid: string,
  project: ProjectRecord,
  ownerName?: string,
): Promise<void> {
  const key = syncKey(uid, project.id);
  if (lastSyncedProjectUpdatedAt.get(key) === project.updatedAt) {
    return;
  }
  const [{ doc, setDoc }, db] = await Promise.all([
    import('firebase/firestore'),
    getFirebaseDb(),
  ]);
  const ref = doc(db, 'users', uid, 'projects', project.id);
  // KHÔNG bao giờ upload Audio Blob lên Firestore (chỉ đồng bộ metadata/text).
  // Ghi đè toàn bộ ProjectRecord (không merge) để các field tùy chọn đã xóa không hồi sinh.
  await setDoc(ref, stripUndefined(project));
  lastSyncedProjectUpdatedAt.set(key, project.updatedAt);
  if (project.isPublic) {
    await publishProjectToPublic(uid, ownerName || 'Nghệ sĩ', project);
  }
}

export async function syncAllWithCloud(uid: string): Promise<{
  pulled: number;
  pushed: number;
}> {
  const [{ collection, doc, getDocs, writeBatch }, db] = await Promise.all([
    import('firebase/firestore'),
    getFirebaseDb(),
  ]);
  let pulled = 0;
  let pushed = 0;

  const pendingWrites: Array<{
    ref: ReturnType<typeof doc>;
    data: Record<string, unknown>;
    onCommitted?: () => void;
  }> = [];

  // 1. Projects
  const localProjects = await projectsRepo.getAll();
  const localProjMap = new Map(localProjects.map((p) => [p.id, p]));
  const cloudProjSnap = await getDocs(collection(db, 'users', uid, 'projects'));
  const cloudProjMap = new Map<string, ProjectRecord>();

  for (const snap of cloudProjSnap.docs) {
    let cloud: ProjectRecord;
    try {
      cloud = parseProject(snap.data());
      if (cloud.id !== snap.id) continue;
    } catch {
      continue;
    }
    cloudProjMap.set(cloud.id, cloud);
    const local = localProjMap.get(cloud.id);
    if (!local || cloud.updatedAt > local.updatedAt) {
      await projectsRepo.put(cloud);
      lastSyncedProjectUpdatedAt.set(syncKey(uid, cloud.id), cloud.updatedAt);
      pulled++;
    } else if (cloud.updatedAt === local.updatedAt) {
      lastSyncedProjectUpdatedAt.set(syncKey(uid, cloud.id), cloud.updatedAt);
    }
  }
  for (const local of localProjects) {
    const cloudData = cloudProjMap.get(local.id);
    if (!cloudData || local.updatedAt > cloudData.updatedAt) {
      pendingWrites.push({
        ref: doc(db, 'users', uid, 'projects', local.id),
        data: stripUndefined(local) as unknown as Record<string, unknown>,
        onCommitted: () => {
          lastSyncedProjectUpdatedAt.set(syncKey(uid, local.id), local.updatedAt);
        },
      });
      pushed++;
    }
  }

  // 2. Rhyme Banks
  const localBanks = await rhymeBankRepo.getAll();
  const localBankMap = new Map(localBanks.map((b) => [b.id, b]));
  const cloudBankSnap = await getDocs(collection(db, 'users', uid, 'rhymeBanks'));
  const cloudBankMap = new Map<string, ReturnType<typeof parseRhymeGroup>>();

  for (const snap of cloudBankSnap.docs) {
    let cloud: ReturnType<typeof parseRhymeGroup>;
    try {
      cloud = parseRhymeGroup(snap.data());
      if (cloud.id !== snap.id) continue;
    } catch {
      continue;
    }
    cloudBankMap.set(cloud.id, cloud);
    const local = localBankMap.get(cloud.id);
    if (!local || cloud.updatedAt > local.updatedAt) {
      await rhymeBankRepo.put(cloud);
      pulled++;
    }
  }
  for (const local of localBanks) {
    const cloudData = cloudBankMap.get(local.id);
    if (!cloudData || local.updatedAt > cloudData.updatedAt) {
      pendingWrites.push({
        ref: doc(db, 'users', uid, 'rhymeBanks', local.id),
        data: stripUndefined(local) as unknown as Record<string, unknown>,
      });
      pushed++;
    }
  }

  // 3. Custom Lexicon
  const localLex = await lexiconRepo.getAllCustom();
  const localLexMap = new Map(localLex.map((e) => [e.id, e]));
  const cloudLexSnap = await getDocs(collection(db, 'users', uid, 'customLexicon'));
  const cloudLexIds = new Set<string>();

  for (const snap of cloudLexSnap.docs) {
    let cloud: ReturnType<typeof parseLexicon>;
    try {
      cloud = parseLexicon(snap.data());
      if (cloud.id !== snap.id) continue;
    } catch {
      continue;
    }
    cloudLexIds.add(cloud.id);
    if (!localLexMap.has(cloud.id)) {
      await lexiconRepo.putCustom(cloud);
      pulled++;
    }
  }
  for (const local of localLex) {
    if (!cloudLexIds.has(local.id)) {
      pendingWrites.push({
        ref: doc(db, 'users', uid, 'customLexicon', local.id),
        data: stripUndefined(local) as unknown as Record<string, unknown>,
      });
      pushed++;
    }
  }

  // 4. Adlib Library
  const localAdlibs = await adlibLibraryRepo.getAll();
  const localAdlibMap = new Map(localAdlibs.map((a) => [a.id, a]));
  const cloudAdlibSnap = await getDocs(collection(db, 'users', uid, 'adlibLibrary'));
  const cloudAdlibIds = new Set<string>();

  for (const snap of cloudAdlibSnap.docs) {
    let cloud: ReturnType<typeof parseAdlibTemplate>;
    try {
      cloud = parseAdlibTemplate(snap.data());
      if (cloud.id !== snap.id) continue;
    } catch {
      continue;
    }
    cloudAdlibIds.add(cloud.id);
    if (!localAdlibMap.has(cloud.id)) {
      await adlibLibraryRepo.put(cloud);
      pulled++;
    }
  }
  for (const local of localAdlibs) {
    if ((!local.isBuiltIn || local.usageCount > 0) && !cloudAdlibIds.has(local.id)) {
      pendingWrites.push({
        ref: doc(db, 'users', uid, 'adlibLibrary', local.id),
        data: stripUndefined(local) as unknown as Record<string, unknown>,
      });
      pushed++;
    }
  }

  // Commit batched writes in chunks <= 400 ops (full-doc overwrite so cleared optional fields do not resurrect)
  const BATCH_LIMIT = 400;
  for (let i = 0; i < pendingWrites.length; i += BATCH_LIMIT) {
    const chunk = pendingWrites.slice(i, i + BATCH_LIMIT);
    const batch = writeBatch(db);
    for (const op of chunk) {
      batch.set(op.ref, op.data);
    }
    await batch.commit();
    for (const op of chunk) {
      op.onCommitted?.();
    }
  }

  return { pulled, pushed };
}
