import { collection, doc, getDocs, setDoc } from 'firebase/firestore';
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
  const db = getFirebaseDb();
  const ref = doc(db, 'users', uid, 'projects', project.id);
  // KHÔNG bao giờ upload Audio Blob lên Firestore (chỉ đồng bộ metadata/text)
  await setDoc(ref, stripUndefined(project), { merge: true });
}

export async function syncAllWithCloud(uid: string): Promise<{
  pulled: number;
  pushed: number;
}> {
  const db = getFirebaseDb();
  let pulled = 0;
  let pushed = 0;

  // 1. Projects
  const localProjects = await projectsRepo.getAll();
  const localProjMap = new Map(localProjects.map((p) => [p.id, p]));
  const cloudProjSnap = await getDocs(collection(db, 'users', uid, 'projects'));

  for (const snap of cloudProjSnap.docs) {
    const cloud = snap.data() as ProjectRecord;
    const local = localProjMap.get(cloud.id);
    if (!local || cloud.updatedAt > local.updatedAt) {
      await projectsRepo.put(cloud);
      pulled++;
    }
  }
  for (const local of localProjects) {
    const cloudDoc = cloudProjSnap.docs.find((d) => d.id === local.id);
    const cloudData = cloudDoc?.data() as ProjectRecord | undefined;
    if (!cloudData || local.updatedAt > cloudData.updatedAt) {
      await pushProjectToCloud(uid, local);
      pushed++;
    }
  }

  // 2. Rhyme Banks
  const localBanks = await rhymeBankRepo.getAll();
  const localBankMap = new Map(localBanks.map((b) => [b.id, b]));
  const cloudBankSnap = await getDocs(collection(db, 'users', uid, 'rhymeBanks'));

  for (const snap of cloudBankSnap.docs) {
    const cloud = snap.data() as RhymeBankGroup;
    const local = localBankMap.get(cloud.id);
    if (!local || cloud.updatedAt > local.updatedAt) {
      await rhymeBankRepo.put(cloud);
      pulled++;
    }
  }
  for (const local of localBanks) {
    const cloudDoc = cloudBankSnap.docs.find((d) => d.id === local.id);
    const cloudData = cloudDoc?.data() as RhymeBankGroup | undefined;
    if (!cloudData || local.updatedAt > cloudData.updatedAt) {
      await setDoc(doc(db, 'users', uid, 'rhymeBanks', local.id), stripUndefined(local), {
        merge: true,
      });
      pushed++;
    }
  }

  // 3. Custom Lexicon
  const localLex = await lexiconRepo.getAllCustom();
  const localLexMap = new Map(localLex.map((e) => [e.id, e]));
  const cloudLexSnap = await getDocs(collection(db, 'users', uid, 'customLexicon'));

  for (const snap of cloudLexSnap.docs) {
    const cloud = snap.data() as LexiconEntry;
    if (!localLexMap.has(cloud.id)) {
      await lexiconRepo.putCustom(cloud);
      pulled++;
    }
  }
  for (const local of localLex) {
    if (!cloudLexSnap.docs.some((d) => d.id === local.id)) {
      await setDoc(doc(db, 'users', uid, 'customLexicon', local.id), stripUndefined(local), {
        merge: true,
      });
      pushed++;
    }
  }

  // 4. Adlib Library
  const localAdlibs = await adlibLibraryRepo.getAll();
  const localAdlibMap = new Map(localAdlibs.map((a) => [a.id, a]));
  const cloudAdlibSnap = await getDocs(collection(db, 'users', uid, 'adlibLibrary'));

  for (const snap of cloudAdlibSnap.docs) {
    const cloud = snap.data() as AdlibTemplate;
    if (!localAdlibMap.has(cloud.id)) {
      await adlibLibraryRepo.put(cloud);
      pulled++;
    }
  }
  for (const local of localAdlibs) {
    if (!cloudAdlibSnap.docs.some((d) => d.id === local.id)) {
      await setDoc(doc(db, 'users', uid, 'adlibLibrary', local.id), stripUndefined(local), {
        merge: true,
      });
      pushed++;
    }
  }

  return { pulled, pushed };
}
