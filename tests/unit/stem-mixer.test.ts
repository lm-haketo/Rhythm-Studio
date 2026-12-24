import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  StemMixerGraph,
  clampStemPlaybackRate,
  computeStemEffectiveGains,
} from '../../src/engines/flow-audio/stemMixer';
import {
  buildSyncedLyricRows,
  computeLineSeekTick,
} from '../../src/features/flow-lab/StemMixerPanel';
import { LIMITS } from '../../src/shared/limits';
import type { LyricSection } from '../../src/shared/types/story';
import { useFlowStore } from '../../src/state/useFlowStore';
import { useProjectStore } from '../../src/state/useProjectStore';
import { audioRepo } from '../../src/storage/repos';

function createMockAudioGraph() {
  const createdGains: Array<{
    gain: { value: number; setTargetAtTime: ReturnType<typeof vi.fn> };
    connect: ReturnType<typeof vi.fn>;
    disconnect: ReturnType<typeof vi.fn>;
  }> = [];

  const createdSources: Array<{
    buffer: AudioBuffer | null;
    playbackRate: { value: number };
    onended: (() => void) | null;
    connect: ReturnType<typeof vi.fn>;
    disconnect: ReturnType<typeof vi.fn>;
    start: ReturnType<typeof vi.fn>;
    stop: ReturnType<typeof vi.fn>;
  }> = [];

  const masterGain = {
    gain: { value: 1, setTargetAtTime: vi.fn() },
    connect: vi.fn(),
    disconnect: vi.fn(),
  } as unknown as GainNode;

  const ctx = {
    currentTime: 10,
    state: 'running',
    destination: {},
    resume: vi.fn(async () => undefined),
    close: vi.fn(async () => undefined),
    decodeAudioData: vi.fn(async () => ({ duration: 120 } as AudioBuffer)),
    createGain: vi.fn(() => {
      const g = {
        gain: { value: 1, setTargetAtTime: vi.fn() },
        connect: vi.fn(),
        disconnect: vi.fn(),
      };
      createdGains.push(g);
      return g as unknown as GainNode;
    }),
    createBufferSource: vi.fn(() => {
      const s = {
        buffer: null,
        playbackRate: { value: 1 },
        onended: null,
        connect: vi.fn(),
        disconnect: vi.fn(),
        start: vi.fn(),
        stop: vi.fn(),
      };
      createdSources.push(s);
      return s as unknown as AudioBufferSourceNode;
    }),
  } as unknown as AudioContext;

  return { ctx, masterGain, createdGains, createdSources };
}

function makeBlobWithArrayBuffer(content: string, type = 'audio/mpeg'): Blob {
  const bytes = new TextEncoder().encode(content);
  const blob = new Blob([bytes], { type });
  if (typeof blob.arrayBuffer !== 'function') {
    Object.defineProperty(blob, 'arrayBuffer', {
      value: async () => bytes.buffer.slice(0),
    });
  }
  return blob;
}

function makeFakeFile(name: string, content: string, type = 'audio/mpeg'): File {
  const bytes = new TextEncoder().encode(content);
  const file = new File([bytes], name, { type });
  if (typeof file.arrayBuffer !== 'function') {
    Object.defineProperty(file, 'arrayBuffer', {
      value: async () => bytes.buffer.slice(0),
    });
  }
  return file;
}

describe('computeStemEffectiveGains', () => {
  it('returns clamped volumes when no stems are muted or soloed', () => {
    const gains = computeStemEffectiveGains([
      { id: 'beat', volume: 0.85, muted: false, solo: false },
      { id: 'vocal', volume: 1.5, muted: false, solo: false },
      { id: 'fx', volume: -0.2, muted: false, solo: false },
      { id: 'bad', volume: Number.NaN, muted: false, solo: false },
    ]);

    expect(gains).toEqual({
      beat: 0.85,
      vocal: 1,
      fx: 0,
      bad: 0,
    });
  });

  it('silences muted stems when no stem is soloed', () => {
    const gains = computeStemEffectiveGains([
      { id: 'beat', volume: 0.9, muted: true, solo: false },
      { id: 'drums', volume: 0.7, muted: false, solo: false },
    ]);

    expect(gains).toEqual({
      beat: 0,
      drums: 0.7,
    });
  });

  it('silences non-solo stems when one or more stems are soloed', () => {
    const singleSolo = computeStemEffectiveGains([
      { id: 'beat', volume: 0.9, muted: false, solo: false },
      { id: 'vocal', volume: 0.8, muted: false, solo: true },
      { id: 'bass', volume: 0.6, muted: false, solo: false },
    ]);
    expect(singleSolo).toEqual({ beat: 0, vocal: 0.8, bass: 0 });

    const multiSolo = computeStemEffectiveGains([
      { id: 'beat', volume: 0.9, muted: false, solo: true },
      { id: 'vocal', volume: 0.8, muted: false, solo: true },
      { id: 'bass', volume: 0.6, muted: false, solo: false },
    ]);
    expect(multiSolo).toEqual({ beat: 0.9, vocal: 0.8, bass: 0 });
  });

  it('keeps a soloed stem silent if explicitly muted', () => {
    const gains = computeStemEffectiveGains([
      { id: 'vocal', volume: 0.8, muted: true, solo: true },
      { id: 'beat', volume: 0.9, muted: false, solo: false },
    ]);
    expect(gains).toEqual({ vocal: 0, beat: 0 });
  });
});

describe('StemMixerGraph', () => {
  it('loads stems, applies clickless gains on solo/mute, and starts synchronously with clamped playbackRate', async () => {
    const { ctx, masterGain, createdGains, createdSources } =
      createMockAudioGraph();
    const graph = new StemMixerGraph({
      ensureAudioGraph: () => ({ ctx, masterGain }),
      getAudioContext: () => ctx,
    });

    const b1 = makeBlobWithArrayBuffer('stem-beat-audio');
    const b2 = makeBlobWithArrayBuffer('stem-vocal-audio');

    const res1 = await graph.loadStem('s1', b1, {
      volume: 0.8,
      muted: false,
      solo: false,
      offsetMs: 0,
    });
    const res2 = await graph.loadStem('s2', b2, {
      volume: 0.6,
      muted: false,
      solo: false,
      offsetMs: 500,
    });

    expect(res1.durationSec).toBe(120);
    expect(res2.durationSec).toBe(120);
    expect(graph.getLoadedStemIds()).toEqual(['s1', 's2']);

    // Solo s2 -> s1 gain becomes 0, s2 remains 0.6
    graph.setStemMix('s2', { solo: true });
    expect(createdGains[0].gain.setTargetAtTime).toHaveBeenLastCalledWith(
      0,
      10,
      0.015,
    );
    expect(createdGains[1].gain.setTargetAtTime).toHaveBeenLastCalledWith(
      0.6,
      10,
      0.015,
    );

    // Start all at songSec=0, when=10.02, playbackRate=1.5 (clamped to 1.2)
    graph.startAll(0, 10.02, 1.5);
    expect(createdSources).toHaveLength(2);
    expect(createdSources[0].playbackRate.value).toBe(1.2);
    expect(createdSources[1].playbackRate.value).toBe(1.2);
    // s1 offsetMs=0 -> starts immediately at 10.02, offset 0
    expect(createdSources[0].start).toHaveBeenCalledWith(10.02, 0);
    // s2 offsetMs=500 -> delayed by 0.5 / 1.2 sec
    expect(createdSources[1].start).toHaveBeenCalledWith(
      expect.closeTo(10.02 + 0.5 / 1.2, 5),
      0,
    );

    // Live playbackRate update clamps to 0.8..1.2
    graph.setPlaybackRate(0.5);
    expect(createdSources[0].playbackRate.value).toBe(0.8);
    expect(createdSources[1].playbackRate.value).toBe(0.8);

    // Unloading soloed stem s2 restores s1 gain to 0.8
    graph.unloadStem('s2');
    expect(graph.getLoadedStemIds()).toEqual(['s1']);
    expect(createdGains[0].gain.setTargetAtTime).toHaveBeenLastCalledWith(
      0.8,
      10,
      0.015,
    );

    graph.clearStems();
    expect(graph.getLoadedStemIds()).toEqual([]);
  });

  it('clamps playbackRate helper to 0.8..1.2', () => {
    expect(clampStemPlaybackRate(0.5)).toBe(0.8);
    expect(clampStemPlaybackRate(1.0)).toBe(1.0);
    expect(clampStemPlaybackRate(1.8)).toBe(1.2);
    expect(clampStemPlaybackRate(0)).toBe(1);
    expect(clampStemPlaybackRate(Number.NaN)).toBe(1);
  });
});

describe('Synced Lyrics click-to-seek tick calculation (getTicksPerBar)', () => {
  const sampleSections: LyricSection[] = [
    {
      id: 'sec-1',
      type: 'verse',
      title: 'Verse 1',
      order: 0,
      notes: '',
      lines: [
        { id: 'l1', text: '[Am] Dòng một', barStart: 0, barSpan: 1, notes: '' },
        { id: 'l2', text: '[G] Dòng hai', barStart: 1, barSpan: 2, notes: '' },
      ],
    },
    {
      id: 'sec-2',
      type: 'hook',
      title: 'Hook',
      order: 1,
      notes: '',
      lines: [
        { id: 'l3', text: '[F] Dòng ba (tacet)', barStart: 0, barSpan: 1, notes: '' },
      ],
    },
  ];

  it('computes exact ticks for 4/4 (384 ticks/bar)', () => {
    const sig = { numerator: 4, denominator: 4 } as const;
    expect(computeLineSeekTick(0, sig)).toBe(0);
    expect(computeLineSeekTick(1, sig)).toBe(384);
    expect(computeLineSeekTick(3, sig)).toBe(1152);

    const rows = buildSyncedLyricRows(sampleSections, sig);
    expect(rows.map((r) => [r.lineId, r.startTick, r.endTick])).toEqual([
      ['l1', 0, 384],
      ['l2', 384, 1152],
      ['l3', 1152, 1536],
    ]);
  });

  it('computes exact ticks for 3/4 (288 ticks/bar)', () => {
    const sig = { numerator: 3, denominator: 4 } as const;
    expect(computeLineSeekTick(1, sig)).toBe(288);
    expect(computeLineSeekTick(3, sig)).toBe(864);

    const rows = buildSyncedLyricRows(sampleSections, sig);
    expect(rows.map((r) => [r.lineId, r.startTick, r.endTick])).toEqual([
      ['l1', 0, 288],
      ['l2', 288, 864],
      ['l3', 864, 1152],
    ]);
  });

  it('computes exact ticks for 6/8 (288 ticks/bar)', () => {
    const sig = { numerator: 6, denominator: 8 } as const;
    expect(computeLineSeekTick(1, sig)).toBe(288);
    expect(computeLineSeekTick(3, sig)).toBe(864);

    const rows = buildSyncedLyricRows(sampleSections, sig);
    expect(rows.map((r) => [r.lineId, r.startTick, r.endTick])).toEqual([
      ['l1', 0, 288],
      ['l2', 288, 864],
      ['l3', 864, 1152],
    ]);
  });
});

describe('useFlowStore stem management & cap enforcement', () => {
  beforeEach(async () => {
    const { ctx } = createMockAudioGraph();
    vi.stubGlobal(
      'AudioContext',
      vi.fn(() => ctx),
    );

    await useProjectStore.getState().createProject({
      title: 'Stem Test Project',
      theme: 'Test',
      mood: 'chill',
      dialect: 'north',
    });
  });

  it('enforces LIMITS.MAX_STEMS_PER_PROJECT = 8, dedupes sha256, saves mic take as vocal stem, and deletes orphan blob on removeStem', async () => {
    const store = useFlowStore.getState();

    // Add 7 distinct files + 1 mic vocal take = 8 stems total
    for (let i = 0; i < LIMITS.MAX_STEMS_PER_PROJECT - 1; i++) {
      const f = makeFakeFile(`track-${i}.mp3`, `unique-audio-bytes-${i}`);
      await store.addStemFile(f, { role: i === 0 ? 'beat' : 'drums' });
    }

    const micBlob = makeBlobWithArrayBuffer('mic-vocal-take-bytes', 'audio/webm');
    const vocalStem = await store.saveMicTakeAsStem(micBlob, {
      mimeType: 'audio/webm;codecs=opus',
    });
    expect(vocalStem.role).toBe('vocal');
    expect(vocalStem.fileName.endsWith('.webm')).toBe(true);

    const active = useProjectStore.getState().getActiveProject();
    expect(active?.stems).toHaveLength(LIMITS.MAX_STEMS_PER_PROJECT);

    // 9th stem must be rejected
    const ninthFile = makeFakeFile('overflow.mp3', 'ninth-stem-bytes');
    await expect(store.addStemFile(ninthFile)).rejects.toThrow(
      `tối đa ${LIMITS.MAX_STEMS_PER_PROJECT} stem`,
    );

    // Remove the vocal stem and verify its orphan blob is deleted from IndexedDB
    const vocalBlobBefore = await audioRepo.get(vocalStem.audioBlobId);
    expect(vocalBlobBefore).toBeDefined();

    await store.removeStem(vocalStem.id);
    const afterRemove = useProjectStore.getState().getActiveProject();
    expect(afterRemove?.stems).toHaveLength(LIMITS.MAX_STEMS_PER_PROJECT - 1);

    const vocalBlobAfter = await audioRepo.get(vocalStem.audioBlobId);
    expect(vocalBlobAfter).toBeUndefined();

    // Test sha256 dedupe: adding a file with identical bytes to track-0 reuses the same audioBlobId
    const firstStem = afterRemove?.stems?.[0];
    expect(firstStem).toBeDefined();
    const dupFile = makeFakeFile('track-0-copy.mp3', 'unique-audio-bytes-0');
    const dupStem = await store.addStemFile(dupFile, { role: 'other' });
    expect(dupStem.audioBlobId).toBe(firstStem?.audioBlobId);
  });
});
