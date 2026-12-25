import type { AdlibTemplate } from '../shared/types/adlib';
import type { LexiconEntry, RhymeBankGroup } from '../shared/types/phonology';
import type { ProjectRecord } from '../shared/types/project';
import {
  adlibLibraryRepo,
  lexiconRepo,
  projectsRepo,
  rhymeBankRepo,
} from '../storage/repos';
import { getFirebaseDb } from './config';

const lastSyncedProjectUpdatedAt = new Map<string, number>();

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

export async function pushProjectToCloud(
  uid: string,
  project: ProjectRecord,
): Promise<void> {
  if (lastSyncedProjectUpdatedAt.get(project.id) === project.updatedAt) {
    return;
  }
  const [{ doc, setDoc }, db] = await Promise.all([
    import('firebase/firestore'),
    getFirebaseDb(),
  ]);
  const ref = doc(db, 'users', uid, 'projects', project.id);
  // KHÔNG bao giờ upload Audio Blob lên Firestore (chỉ đồng bộ metadata/text)
  await setDoc(ref, stripUndefined(project), { merge: true });
  lastSyncedProjectUpdatedAt.set(project.id, project.updatedAt);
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
  const cloudProjMap = new Map(
    cloudProjSnap.docs.map((d) => [d.id, d.data() as ProjectRecord]),
  );

  for (const snap of cloudProjSnap.docs) {
    const cloud = snap.data() as ProjectRecord;
    const local = localProjMap.get(cloud.id);
    if (!local || cloud.updatedAt > local.updatedAt) {
      await projectsRepo.put(cloud);
      lastSyncedProjectUpdatedAt.set(cloud.id, cloud.updatedAt);
      pulled++;
    } else if (cloud.updatedAt === local.updatedAt) {
      lastSyncedProjectUpdatedAt.set(cloud.id, cloud.updatedAt);
    }
  }
  for (const local of localProjects) {
    const cloudData = cloudProjMap.get(local.id);
    if (!cloudData || local.updatedAt > cloudData.updatedAt) {
      pendingWrites.push({
        ref: doc(db, 'users', uid, 'projects', local.id),
        data: stripUndefined(local) as unknown as Record<string, unknown>,
        onCommitted: () => {
          lastSyncedProjectUpdatedAt.set(local.id, local.updatedAt);
        },
      });
      pushed++;
    }
  }

  // 2. Rhyme Banks
  const localBanks = await rhymeBankRepo.getAll();
  const localBankMap = new Map(localBanks.map((b) => [b.id, b]));
  const cloudBankSnap = await getDocs(collection(db, 'users', uid, 'rhymeBanks'));
  const cloudBankMap = new Map(
    cloudBankSnap.docs.map((d) => [d.id, d.data() as RhymeBankGroup]),
  );

  for (const snap of cloudBankSnap.docs) {
    const cloud = snap.data() as RhymeBankGroup;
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
  const cloudLexIds = new Set(cloudLexSnap.docs.map((d) => d.id));

  for (const snap of cloudLexSnap.docs) {
    const cloud = snap.data() as LexiconEntry;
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
  const cloudAdlibIds = new Set(cloudAdlibSnap.docs.map((d) => d.id));

  for (const snap of cloudAdlibSnap.docs) {
    const cloud = snap.data() as AdlibTemplate;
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

  // Commit batched writes in chunks <= 400 ops
  const BATCH_LIMIT = 400;
  for (let i = 0; i < pendingWrites.length; i += BATCH_LIMIT) {
    const chunk = pendingWrites.slice(i, i + BATCH_LIMIT);
    const batch = writeBatch(db);
    for (const op of chunk) {
      batch.set(op.ref, op.data, { merge: true });
    }
    await batch.commit();
    for (const op of chunk) {
      op.onCommitted?.();
    }
  }

  return { pulled, pushed };
}
