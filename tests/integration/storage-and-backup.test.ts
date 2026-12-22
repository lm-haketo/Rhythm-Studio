import { beforeEach, describe, expect, it } from 'vitest';
import { createProjectRecord } from '../../src/shared/defaults';
import { LIMITS } from '../../src/shared/limits';
import {
  audioRepo,
  buildFullBackup,
  buildProjectExport,
  deleteAllLocalData,
  importProjectFromText,
  projectsRepo,
  restoreBackupFromText,
  versionsRepo,
} from '../../src/storage';

describe('Integration — IndexedDB Repositories, Ring Buffer & Backup/Restore', () => {
  beforeEach(async () => {
    await deleteAllLocalData();
  });

  it('ring buffer giữ tối đa 30 auto-version nhưng bảo toàn toàn bộ bản manual', async () => {
    const project = createProjectRecord({ title: 'Ring Buffer Test', dialect: 'north' });
    await projectsRepo.put(project);

    await versionsRepo.createFromProject(project, 'manual', 'Manual v1');
    for (let i = 0; i < LIMITS.AUTO_VERSIONS_PER_PROJECT + 5; i++) {
      await versionsRepo.createFromProject(project, 'auto', `Auto ${i}`);
    }

    const list = await versionsRepo.listByProject(project.id);
    const autos = list.filter((v) => v.kind === 'auto');
    const manuals = list.filter((v) => v.kind === 'manual');
    expect(autos.length).toBeLessThanOrEqual(LIMITS.AUTO_VERSIONS_PER_PROJECT);
    expect(manuals).toHaveLength(1);
  });

  it('export project & full backup KHÔNG nhúng raw Audio Blob và cảnh báo re-attach khi import', async () => {
    const project = createProjectRecord({ title: 'Audio Separation Test', dialect: 'north' });
    const audioId = 'aud_test_1';
    project.audioAssetId = audioId;
    await projectsRepo.put(project);

    const fakeBlob = new Blob([new Uint8Array(1024).fill(7)], { type: 'audio/mpeg' });
    await audioRepo.put({
      id: audioId,
      meta: {
        id: audioId,
        name: 'my-beat.mp3',
        mimeType: 'audio/mpeg',
        sizeBytes: fakeBlob.size,
        durationSec: 120,
        sha256: 'abc123def4567890',
        createdAt: Date.now(),
      },
      blob: fakeBlob,
    });

    const exported = await buildProjectExport(project.id, true);
    const json = JSON.stringify(exported);
    expect(exported.audioManifest).toHaveLength(1);
    expect(exported.audioManifest[0].embedded).toBe(false);
    expect(json).not.toContain('blob');

    const full = await buildFullBackup();
    expect(full.audioManifest).toHaveLength(1);
    expect(full.audioManifest[0].embedded).toBe(false);

    // Wipe DB (simulate moving to a new browser without local audio blob)
    await deleteAllLocalData();
    const { project: imported, summary } = await importProjectFromText(json);
    expect(imported.title).toBe('Audio Separation Test');
    expect(imported.audioAssetId).toBeUndefined();
    expect(summary.audioToReattach.length).toBe(1);
    expect(summary.audioToReattach[0]).toContain('my-beat.mp3');
  });

  it('restoreBackupFromText hỗ trợ cả Merge (không ghi đè) và Replace + deleteAllLocalData xóa sạch', async () => {
    const p1 = createProjectRecord({ title: 'Dự án A', dialect: 'north' });
    await projectsRepo.put(p1);
    const backupJson = JSON.stringify(await buildFullBackup());

    const p2 = createProjectRecord({ title: 'Dự án B', dialect: 'north' });
    await projectsRepo.put(p2);

    // Merge keeps both p1 and p2
    await restoreBackupFromText(backupJson, 'merge');
    expect((await projectsRepo.getAll()).map((p) => p.title).sort()).toEqual(['Dự án A', 'Dự án B']);

    // Replace wipes p2 and restores only p1
    await restoreBackupFromText(backupJson, 'replace');
    expect((await projectsRepo.getAll()).map((p) => p.title)).toEqual(['Dự án A']);

    // Delete all local data wipes everything
    await deleteAllLocalData();
    expect(await projectsRepo.getAll()).toHaveLength(0);
    expect(localStorage.length).toBe(0);
  });
});
