import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  ImportError,
  parseAdlibTemplate,
  parseLexicon,
  parseProject,
  parseRhymeGroup,
} from '../../src/storage/validate';
import {
  clearSyncCache,
  pushProjectToCloud,
  syncAllWithCloud,
} from '../../src/firebase/sync';
import {
  createDefaultBeatGrid,
  getTicksPerBar,
  getTicksPerBeat,
} from '../../src/shared/timing';
import { SCHEMA_VERSION, type ProjectRecord } from '../../src/shared/types/project';

type MockSnapDoc = { id: string; data: () => unknown };

const mocks = vi.hoisted(() => {
  const cloudDocs: Record<string, MockSnapDoc[]> = {};
  const setDoc = vi.fn().mockResolvedValue(undefined);
  const batchSet = vi.fn();
  const batchCommit = vi.fn().mockResolvedValue(undefined);
  const writeBatch = vi.fn(() => ({ set: batchSet, commit: batchCommit }));
  const doc = vi.fn((_db: unknown, _users: string, uid: string, col: string, id: string) => ({
    path: `users/${uid}/${col}/${id}`,
  }));
  const collection = vi.fn((_db: unknown, _users: string, _uid: string, col: string) => ({
    name: col,
  }));
  const getDocs = vi.fn(async (colRef: { name: string }) => ({
    docs: cloudDocs[colRef.name] ?? [],
  }));
  const getFirebaseDb = vi.fn().mockResolvedValue({ __mockDb: true });

  const projectsRepo = {
    getAll: vi.fn().mockResolvedValue([]),
    put: vi.fn().mockResolvedValue(undefined),
  };
  const rhymeBankRepo = {
    getAll: vi.fn().mockResolvedValue([]),
    put: vi.fn().mockResolvedValue(undefined),
  };
  const lexiconRepo = {
    getAllCustom: vi.fn().mockResolvedValue([]),
    putCustom: vi.fn().mockResolvedValue(undefined),
  };
  const adlibLibraryRepo = {
    getAll: vi.fn().mockResolvedValue([]),
    put: vi.fn().mockResolvedValue(undefined),
  };

  return {
    cloudDocs,
    setDoc,
    batchSet,
    batchCommit,
    writeBatch,
    doc,
    collection,
    getDocs,
    getFirebaseDb,
    projectsRepo,
    rhymeBankRepo,
    lexiconRepo,
    adlibLibraryRepo,
  };
});

vi.mock('firebase/firestore', () => ({
  collection: mocks.collection,
  doc: mocks.doc,
  getDocs: mocks.getDocs,
  setDoc: mocks.setDoc,
  writeBatch: mocks.writeBatch,
}));

vi.mock('../../src/firebase/config', () => ({
  getFirebaseDb: mocks.getFirebaseDb,
}));

vi.mock('../../src/storage/repos', () => ({
  projectsRepo: mocks.projectsRepo,
  rhymeBankRepo: mocks.rhymeBankRepo,
  lexiconRepo: mocks.lexiconRepo,
  adlibLibraryRepo: mocks.adlibLibraryRepo,
}));

function makeProject(overrides: Partial<ProjectRecord> = {}): ProjectRecord {
  return {
    id: 'proj_123-ABC',
    schemaVersion: SCHEMA_VERSION,
    title: 'Test Track',
    theme: '',
    mood: '',
    dialect: 'north',
    createdAt: 1000,
    updatedAt: 2000,
    beatGrid: createDefaultBeatGrid(),
    storyEnabled: true,
    storyBeats: [],
    sections: [],
    flowSessions: [],
    adlibs: [],
    notes: '',
    ...overrides,
  };
}

describe('validate ID hardening', () => {
  const invalidIds = [
    ['slash', 'a/b'],
    ['dot-dot traversal', '../etc/passwd'],
    ['dot-dot only', '..'],
    ['space', 'bad id'],
    ['null control char', 'bad\x00id'],
    ['newline control char', 'bad\nid'],
    ['empty string', ''],
  ] as const;

  const parsers = [
    ['parseProject', parseProject],
    ['parseRhymeGroup', parseRhymeGroup],
    ['parseLexicon', parseLexicon],
    ['parseAdlibTemplate', parseAdlibTemplate],
  ] as const;

  for (const [name, parse] of parsers) {
    describe(name, () => {
      it.each(invalidIds)('rejects ID containing %s', (_label, badId) => {
        expect(() => parse({ id: badId })).toThrow(ImportError);
      });

      it('accepts valid [A-Za-z0-9_-]{1,120} IDs', () => {
        expect(parse({ id: 'a' }).id).toBe('a');
        expect(parse({ id: 'valid_ID-09' }).id).toBe('valid_ID-09');
        const maxLenId = 'x'.repeat(120);
        expect(parse({ id: maxLenId }).id).toBe(maxLenId);
      });
    });
  }
});

describe('firebase sync cache and validation', () => {
  beforeEach(() => {
    clearSyncCache();
    vi.clearAllMocks();
    for (const key of Object.keys(mocks.cloudDocs)) {
      delete mocks.cloudDocs[key];
    }
    mocks.projectsRepo.getAll.mockResolvedValue([]);
    mocks.rhymeBankRepo.getAll.mockResolvedValue([]);
    mocks.lexiconRepo.getAllCustom.mockResolvedValue([]);
    mocks.adlibLibraryRepo.getAll.mockResolvedValue([]);
  });

  it('isolates lastSyncedProjectUpdatedAt per uid:project.id', async () => {
    const project = makeProject({ id: 'proj-shared', updatedAt: 5000 });

    await pushProjectToCloud('uidA', project);
    await pushProjectToCloud('uidA', project);
    expect(mocks.setDoc).toHaveBeenCalledTimes(1);
    expect(mocks.setDoc).toHaveBeenLastCalledWith(
      { path: 'users/uidA/projects/proj-shared' },
      expect.objectContaining({ id: 'proj-shared', updatedAt: 5000 }),
    );

    await pushProjectToCloud('uidB', project);
    expect(mocks.setDoc).toHaveBeenCalledTimes(2);
    expect(mocks.setDoc).toHaveBeenLastCalledWith(
      { path: 'users/uidB/projects/proj-shared' },
      expect.objectContaining({ id: 'proj-shared', updatedAt: 5000 }),
    );
  });

  it('clears cached timestamps on clearSyncCache so the next push writes again', async () => {
    const project = makeProject({ id: 'proj-clear', updatedAt: 7000 });

    await pushProjectToCloud('uidA', project);
    await pushProjectToCloud('uidA', project);
    expect(mocks.setDoc).toHaveBeenCalledTimes(1);

    clearSyncCache();

    await pushProjectToCloud('uidA', project);
    expect(mocks.setDoc).toHaveBeenCalledTimes(2);
  });

  it('skips malformed cloud docs and docs where cloud.id !== snap.id without crashing or writing to IndexedDB', async () => {
    const validProject = makeProject({ id: 'valid-proj', updatedAt: 3000 });

    mocks.cloudDocs.projects = [
      { id: 'bad-proj', data: () => ({ id: '../escape' }) },
      { id: 'snap-mismatch', data: () => makeProject({ id: 'other-id', updatedAt: 9000 }) },
      { id: 'valid-proj', data: () => validProject },
    ];
    mocks.cloudDocs.rhymeBanks = [
      { id: 'bank-bad', data: () => ({ id: 'bad/id' }) },
      { id: 'bank-snap', data: () => ({ id: 'bank-other', title: 'Mismatch' }) },
    ];
    mocks.cloudDocs.customLexicon = [
      { id: 'lex-bad', data: () => ({ id: 'bad id' }) },
      { id: 'lex-snap', data: () => ({ id: 'lex-other', text: 'tu' }) },
    ];
    mocks.cloudDocs.adlibLibrary = [
      { id: 'adlib-bad', data: () => ({ id: 'bad\x00id' }) },
      { id: 'adlib-snap', data: () => ({ id: 'adlib-other', text: 'yeah' }) },
    ];

    const result = await syncAllWithCloud('uidA');

    expect(result).toEqual({ pulled: 1, pushed: 0 });
    expect(mocks.projectsRepo.put).toHaveBeenCalledTimes(1);
    expect(mocks.projectsRepo.put).toHaveBeenCalledWith(
      expect.objectContaining({ id: 'valid-proj', updatedAt: 3000 }),
    );
    expect(mocks.rhymeBankRepo.put).not.toHaveBeenCalled();
    expect(mocks.lexiconRepo.putCustom).not.toHaveBeenCalled();
    expect(mocks.adlibLibraryRepo.put).not.toHaveBeenCalled();
  });
});

describe('timing bar and beat calculations', () => {
  it.each([
    [{ numerator: 4, denominator: 4 }, 384, 96],
    [{ numerator: 3, denominator: 4 }, 288, 96],
    [{ numerator: 6, denominator: 8 }, 288, 48],
    [{ numerator: 2, denominator: 4 }, 192, 96],
  ] as const)(
    'returns %i ticks/bar and %i ticks/beat for %o',
    (sig, expectedBar, expectedBeat) => {
      expect(getTicksPerBar(sig)).toBe(expectedBar);
      expect(getTicksPerBeat(sig)).toBe(expectedBeat);
    },
  );
});
