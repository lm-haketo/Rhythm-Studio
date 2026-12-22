import { openDB, deleteDB, type DBSchema, type IDBPDatabase } from 'idb';
import { DB_NAME, DB_VERSION } from '../shared/types/project';
import type { AudioBlobRecord, ProjectRecord, VersionSnapshot } from '../shared/types/project';
import type { LexiconEntry, RhymeBankGroup } from '../shared/types/phonology';
import type { AdlibTemplate } from '../shared/types/adlib';

export interface RhythmDB extends DBSchema {
  projects: { key: string; value: ProjectRecord; indexes: { updatedAt: number } };
  audioBlobs: { key: string; value: AudioBlobRecord; indexes: { sha256: string } };
  builtinLexicon: { key: string; value: LexiconEntry; indexes: { syllableCount: number } };
  customLexicon: { key: string; value: LexiconEntry; indexes: { normalizedText: string } };
  rhymeBanks: { key: string; value: RhymeBankGroup; indexes: { projectId: string } };
  adlibLibrary: { key: string; value: AdlibTemplate; indexes: { category: string } };
  versions: {
    key: string;
    value: VersionSnapshot;
    indexes: { projectId: string; projectCreated: [string, number] };
  };
}

export type StoreName = keyof RhythmDB;
export const ALL_STORES: StoreName[] = [
  'projects',
  'audioBlobs',
  'builtinLexicon',
  'customLexicon',
  'rhymeBanks',
  'adlibLibrary',
  'versions',
];

let dbPromise: Promise<IDBPDatabase<RhythmDB>> | null = null;

export function getDB(): Promise<IDBPDatabase<RhythmDB>> {
  if (!dbPromise) {
    dbPromise = openDB<RhythmDB>(DB_NAME, DB_VERSION, {
      upgrade(db) {
        const projects = db.createObjectStore('projects', { keyPath: 'id' });
        projects.createIndex('updatedAt', 'updatedAt');
        const audio = db.createObjectStore('audioBlobs', { keyPath: 'id' });
        audio.createIndex('sha256', 'meta.sha256');
        const builtin = db.createObjectStore('builtinLexicon', { keyPath: 'id' });
        builtin.createIndex('syllableCount', 'syllableCount');
        const custom = db.createObjectStore('customLexicon', { keyPath: 'id' });
        custom.createIndex('normalizedText', 'normalizedText');
        const banks = db.createObjectStore('rhymeBanks', { keyPath: 'id' });
        banks.createIndex('projectId', 'projectId');
        const adlib = db.createObjectStore('adlibLibrary', { keyPath: 'id' });
        adlib.createIndex('category', 'category');
        const versions = db.createObjectStore('versions', { keyPath: 'id' });
        versions.createIndex('projectId', 'projectId');
        versions.createIndex('projectCreated', ['projectId', 'createdAt']);
      },
      blocked() {
        console.warn('IndexedDB bị chặn bởi tab khác đang mở phiên bản cũ.');
      },
      terminated() {
        dbPromise = null;
      },
    });
  }
  return dbPromise;
}

/** Đóng kết nối (dùng trong test hoặc trước khi xóa DB). */
export async function closeDB(): Promise<void> {
  if (dbPromise) {
    const db = await dbPromise;
    db.close();
    dbPromise = null;
  }
}

export async function destroyDB(): Promise<void> {
  await closeDB();
  await deleteDB(DB_NAME);
}
