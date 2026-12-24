import { beforeEach, describe, expect, it } from 'vitest';
import { DEFAULT_PREFS, createProjectRecord } from '../../src/shared/defaults';
import { LIMITS } from '../../src/shared/limits';
import { SCHEMA_VERSION, type StemTrackMeta } from '../../src/shared/types/project';
import {
  audioRepo,
  buildFullBackup,
  buildProjectExport,
  deleteAllLocalData,
  importProjectFromText,
  projectsRepo,
  restoreBackupFromText,
} from '../../src/storage';
import { sanitizePrefs } from '../../src/storage/prefs';
import { parseJsonSafe, parseProject, parseProjectExport } from '../../src/storage/validate';

function makeBlobRecord(id: string, name: string, sha256: string, mimeType = 'audio/webm') {
  const blob = new Blob([new Uint8Array(256).fill(3)], { type: mimeType });
  return {
    id,
    meta: {
      id,
      name,
      mimeType,
      sizeBytes: blob.size,
      durationSec: 42,
      sha256,
      createdAt: Date.now(),
    },
    blob,
  };
}

function makeStem(overrides: Partial<StemTrackMeta> = {}): StemTrackMeta {
  return {
    id: 'stem_1',
    label: 'Vocal Scratch',
    role: 'vocal',
    audioBlobId: 'aud_stem_1',
    sha256: '0123456789abcdef0123456789abcdef',
    fileName: 'vocal-take.webm',
    durationSec: 42,
    volume: 0.85,
    muted: false,
    solo: false,
    offsetMs: 0,
    ...overrides,
  };
}

describe('Schema v2 Limits & UserPrefs', () => {
  it('exposes stem/key limits and allows webm audio', () => {
    expect(LIMITS.MAX_STEMS_PER_PROJECT).toBe(8);
    expect(LIMITS.MAX_KEY_VARIANTS).toBe(10);
    expect(LIMITS.MAX_KEY_CHARS).toBe(32);
    expect(LIMITS.AUDIO_EXTENSIONS).toContain('webm');
    expect(LIMITS.AUDIO_MIME).toContain('audio/webm');
  });

  it('provides defaults and clamps stageFontSize and stageSplitColumn in sanitizePrefs', () => {
    expect(DEFAULT_PREFS.stageFontSize).toBe(24);
    expect(DEFAULT_PREFS.stageSplitColumn).toBe(true);

    const defaults = sanitizePrefs({});
    expect(defaults.stageFontSize).toBe(24);
    expect(defaults.stageSplitColumn).toBe(true);

    const clampedLow = sanitizePrefs({ stageFontSize: 4, stageSplitColumn: false });
    expect(clampedLow.stageFontSize).toBe(14);
    expect(clampedLow.stageSplitColumn).toBe(false);

    const clampedHigh = sanitizePrefs({ stageFontSize: 999, stageSplitColumn: 'yes' });
    expect(clampedHigh.stageFontSize).toBe(48);
    expect(clampedHigh.stageSplitColumn).toBe(true);
  });
});

describe('Schema v2 Validation & Backward Compatibility', () => {
  it('remains 100% backward-compatible with v1 projects missing additive fields', () => {
    const v1Json = JSON.stringify({
      app: 'rhythm-studio',
      kind: 'project',
      schemaVersion: SCHEMA_VERSION,
      exportedAt: Date.now(),
      project: {
        id: 'prj_v1',
        title: 'Legacy V1 Song',
        beatGrid: { bpm: 90, timeSignature: { numerator: 4, denominator: 4 } },
        sections: [],
        storyBeats: [],
        adlibs: [],
        flowSessions: [],
      },
      rhymeBanks: [],
      versions: [],
      audioManifest: [],
    });

    const parsed = parseProjectExport(parseJsonSafe(v1Json));
    expect(parsed.project.id).toBe('prj_v1');
    expect(parsed.project.musicalKey).toBeUndefined();
    expect(parsed.project.stems).toBeUndefined();
    expect(parsed.project.keyVariants).toBeUndefined();
  });

  it('validates and clamps musicalKey, stems (cap 8), keyVariants (cap 10), and strips dangerous/unknown keys', () => {
    const nfdKey = 'Đo\u0302\u0301 -> ' + 'A'.repeat(40);
    const rawStems = Array.from({ length: 12 }, (_, i) => ({
      id: `stem_${i}`,
      label: `Stem ${i}`.repeat(20),
      role: i === 0 ? 'vocal' : 'invalid-role',
      audioBlobId: `aud_${i}`,
      sha256: 'f'.repeat(200),
      fileName: `file_${i}.webm`,
      durationSec: i === 0 ? 9999 : -5,
      volume: i === 0 ? 5 : -2,
      muted: i === 0 ? true : 'nope',
      solo: i === 1 ? true : null,
      offsetMs: i === 0 ? 999999 : -999999,
      extraInjected: 'evil',
    }));

    const rawVariants = Array.from({ length: 15 }, (_, i) => ({
      id: `kv_${i}`,
      label: `Preset ${i}`.repeat(20),
      key: `Fm -> Dm ${i}`.repeat(10),
      note: 'n'.repeat(300),
      extraField: 'strip-me',
    }));

    const payload = JSON.stringify({
      id: 'prj_v2',
      title: 'V2 Project',
      musicalKey: nfdKey,
      stems: rawStems,
      keyVariants: rawVariants,
      sections: [],
      storyBeats: [],
      adlibs: [],
      flowSessions: [],
    }).replace('"stems":', '"__proto__":{"polluted":true},"stems":');

    const project = parseProject(parseJsonSafe(payload));

    expect(({} as { polluted?: boolean }).polluted).toBeUndefined();
    expect(project.musicalKey).toBe(nfdKey.normalize('NFC').slice(0, LIMITS.MAX_KEY_CHARS));

    expect(project.stems).toHaveLength(LIMITS.MAX_STEMS_PER_PROJECT);
    expect(project.stems?.[0].label.length).toBe(60);
    expect(project.stems?.[0].role).toBe('vocal');
    expect(project.stems?.[0].sha256.length).toBe(128);
    expect(project.stems?.[0].durationSec).toBe(LIMITS.AUDIO_MAX_DECODE_SEC);
    expect(project.stems?.[0].volume).toBe(1);
    expect(project.stems?.[0].muted).toBe(true);
    expect(project.stems?.[0].solo).toBe(false);
    expect(project.stems?.[0].offsetMs).toBe(120000);
    expect('extraInjected' in (project.stems?.[0] ?? {})).toBe(false);

    expect(project.stems?.[1].role).toBe('other');
    expect(project.stems?.[1].durationSec).toBe(0);
    expect(project.stems?.[1].volume).toBe(0);
    expect(project.stems?.[1].muted).toBe(false);
    expect(project.stems?.[1].solo).toBe(true);
    expect(project.stems?.[1].offsetMs).toBe(-30000);

    expect(project.keyVariants).toHaveLength(LIMITS.MAX_KEY_VARIANTS);
    expect(project.keyVariants?.[0].label.length).toBe(60);
    expect(project.keyVariants?.[0].key.length).toBe(LIMITS.MAX_KEY_CHARS);
    expect(project.keyVariants?.[0].note?.length).toBe(200);
    expect('extraField' in (project.keyVariants?.[0] ?? {})).toBe(false);
  });
});

describe('Backup & Repo Stem Handling (Manifest, Reattach, Orphan Safety)', () => {
  beforeEach(async () => {
    await deleteAllLocalData();
  });

  it('includes beat and all stem blobs in buildProjectExport manifest and reports missing stems on import/restore', async () => {
    const project = createProjectRecord({ title: 'Multitrack Song', dialect: 'north' });
    project.musicalKey = 'Am';
    project.audioAssetId = 'aud_beat';
    project.stems = [
      makeStem({
        id: 'stem_drums',
        label: 'Drums',
        role: 'drums',
        audioBlobId: 'aud_drums',
        sha256: 'aaaa1111bbbb2222cccc3333',
        fileName: 'drums.wav',
      }),
      makeStem({
        id: 'stem_vocal',
        label: 'Vocal Hook',
        role: 'vocal',
        audioBlobId: 'aud_vocal',
        sha256: 'dddd4444eeee5555ffff6666',
        fileName: 'vocal-hook.webm',
      }),
    ];
    await projectsRepo.put(project);

    await audioRepo.put(makeBlobRecord('aud_beat', 'main-beat.mp3', '1111222233334444', 'audio/mpeg'));
    await audioRepo.put(makeBlobRecord('aud_drums', 'drums.wav', 'aaaa1111bbbb2222cccc3333', 'audio/wav'));
    await audioRepo.put(makeBlobRecord('aud_vocal', 'vocal-hook.webm', 'dddd4444eeee5555ffff6666', 'audio/webm'));
    await audioRepo.put(makeBlobRecord('aud_other', 'unrelated.mp3', '9999888877776666', 'audio/mpeg'));

    const exported = await buildProjectExport(project.id, false);
    const manifestIds = exported.audioManifest.map((m) => m.meta.id).sort();
    expect(manifestIds).toEqual(['aud_beat', 'aud_drums', 'aud_vocal']);
    expect(exported.audioManifest.every((m) => m.embedded === false)).toBe(true);

    const fullBackupJson = JSON.stringify(await buildFullBackup());
    const exportJson = JSON.stringify(exported);

    // Wipe DB and keep only aud_drums locally to verify partial stem retention
    await deleteAllLocalData();
    await audioRepo.put(makeBlobRecord('aud_drums', 'drums.wav', 'aaaa1111bbbb2222cccc3333', 'audio/wav'));

    const { project: imported, summary } = await importProjectFromText(exportJson);
    expect(imported.audioAssetId).toBeUndefined();
    expect(imported.stems).toHaveLength(1);
    expect(imported.stems?.[0].id).toBe('stem_drums');
    expect(summary.audioToReattach).toContain('Vocal Hook — vocal-hook.webm (sha256 dddd4444eeee…)');
    expect(summary.audioToReattach.some((x) => x.includes('main-beat.mp3'))).toBe(true);

    // Restore full backup in replace mode (aud_drums still in audioBlobs, aud_vocal missing)
    const restoreSummary = await restoreBackupFromText(fullBackupJson, 'replace');
    const restored = (await projectsRepo.getAll())[0];
    expect(restored.stems).toHaveLength(1);
    expect(restored.stems?.[0].id).toBe('stem_drums');
    expect(restoreSummary.audioToReattach).toContain('Vocal Hook — vocal-hook.webm (sha256 dddd4444eeee…)');
  });

  it('keeps blobs still referenced by another project stem and deletes orphaned stem blobs on project remove', async () => {
    await audioRepo.put(makeBlobRecord('aud_shared', 'shared-loop.wav', '1234567890abcdef', 'audio/wav'));
    await audioRepo.put(makeBlobRecord('aud_exclusive', 'exclusive-vocal.webm', 'fedcba0987654321', 'audio/webm'));
    await audioRepo.put(makeBlobRecord('aud_beat_1', 'beat1.mp3', 'abcdef1234567890', 'audio/mpeg'));

    const p1 = createProjectRecord({ title: 'Project 1', dialect: 'north' });
    p1.audioAssetId = 'aud_beat_1';
    p1.stems = [
      makeStem({ id: 's1', audioBlobId: 'aud_shared', fileName: 'shared-loop.wav' }),
      makeStem({ id: 's2', audioBlobId: 'aud_exclusive', fileName: 'exclusive-vocal.webm' }),
    ];

    const p2 = createProjectRecord({ title: 'Project 2', dialect: 'south' });
    p2.stems = [
      makeStem({ id: 's3', audioBlobId: 'aud_shared', fileName: 'shared-loop.wav' }),
    ];

    await projectsRepo.put(p1);
    await projectsRepo.put(p2);

    // Removing p1 deletes aud_beat_1 and aud_exclusive, but keeps aud_shared referenced by p2's stem
    await projectsRepo.remove(p1.id);
    expect(await audioRepo.get('aud_beat_1')).toBeUndefined();
    expect(await audioRepo.get('aud_exclusive')).toBeUndefined();
    expect(await audioRepo.get('aud_shared')).toBeDefined();

    // Direct deleteIfOrphan must still keep aud_shared while p2 references it
    await audioRepo.deleteIfOrphan('aud_shared');
    expect(await audioRepo.get('aud_shared')).toBeDefined();

    // Removing p2 now cleans up aud_shared
    await projectsRepo.remove(p2.id);
    expect(await audioRepo.get('aud_shared')).toBeUndefined();
  });
});
