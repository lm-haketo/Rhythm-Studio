import { describe, expect, it } from 'vitest';
import {
  ImportError,
  parseFullBackup,
  parseJsonSafe,
  parseProjectExport,
} from '../../src/storage/validate';
import { buildLyricsTxt } from '../../src/storage/backup';
import { createProjectRecord } from '../../src/shared/defaults';
import { LIMITS } from '../../src/shared/limits';
import { SCHEMA_VERSION } from '../../src/shared/types/project';

describe('Security & Validation — JSON Import, Prototype Pollution & Sanitization', () => {
  it('chặn JSON vượt quá 10 MB và JSON sai cú pháp', () => {
    const huge = 'a'.repeat(LIMITS.JSON_IMPORT_MAX_BYTES + 10);
    expect(() => parseJsonSafe(huge)).toThrow(ImportError);
    expect(() => parseJsonSafe('{invalid json')).toThrow(ImportError);
  });

  it('loại bỏ key nguy hiểm (__proto__, constructor, prototype) chống Prototype Pollution', () => {
    const malicious = JSON.stringify({
      app: 'rhythm-studio',
      kind: 'project',
      schemaVersion: SCHEMA_VERSION,
      exportedAt: Date.now(),
      project: {
        id: 'prj_test',
        title: 'Test <script>alert(1)</script>',
        beatGrid: { bpm: 9999, timeSignature: { numerator: 4, denominator: 4 } },
        sections: [],
        storyBeats: [],
        adlibs: [],
        flowSessions: [],
      },
      rhymeBanks: [],
      versions: [],
      audioManifest: [],
    }).replace('"title":', '"__proto__":{"polluted":true},"constructor":{"bad":1},"title":');

    const parsed = parseProjectExport(parseJsonSafe(malicious));
    expect(({} as { polluted?: boolean }).polluted).toBeUndefined();
    expect(Object.prototype.hasOwnProperty.call(parsed.project, '__proto__')).toBe(false);
    // Clamps out-of-range BPM safely
    expect(parsed.project.beatGrid.bpm).toBeLessThanOrEqual(200);
    // Keeps literal text (rendered via React text nodes, never HTML)
    expect(parsed.project.title).toContain('<script>');
  });

  it('từ chối schemaVersion không hợp lệ hoặc sai loại file', () => {
    expect(() =>
      parseProjectExport({ app: 'other-app', kind: 'project', schemaVersion: 1 }),
    ).toThrow(ImportError);
    expect(() =>
      parseFullBackup({ app: 'rhythm-studio', kind: 'project', schemaVersion: 1 }),
    ).toThrow(ImportError);
    expect(() =>
      parseFullBackup({ app: 'rhythm-studio', kind: 'backup', schemaVersion: 999 }),
    ).toThrow(ImportError);
  });

  it('buildLyricsTxt xuất UTF-8 thuần, hỗ trợ section/bar/adlib/notes', () => {
    const prj = createProjectRecord({ title: 'Đêm Sài Gòn', bpm: 92, dialect: 'south' });
    prj.sections[0].lines = [
      { id: 'l1', text: 'Ánh đèn vàng trải dài con phố', barStart: 0, barSpan: 1, notes: 'nhả chậm' },
    ];
    prj.adlibs = [
      {
        id: 'a1',
        projectId: prj.id,
        sectionId: prj.sections[0].id,
        lineId: 'l1',
        text: 'yeah',
        category: 'hype',
        relativePosition: 'after',
        startTick: 384,
        durationTicks: 48,
        followLine: true,
        intensity: 2,
        source: 'manual',
        createdAt: Date.now(),
        updatedAt: Date.now(),
      },
    ];
    const txt = buildLyricsTxt(prj, {
      includeSectionHeaders: true,
      includeBarNumbers: true,
      includeNotes: true,
      includeAdlibs: true,
    });
    expect(txt).toContain('Đêm Sài Gòn');
    expect(txt).toContain('01 | Ánh đèn vàng trải dài con phố (yeah)');
    expect(txt).toContain('# nhả chậm');
  });
});
