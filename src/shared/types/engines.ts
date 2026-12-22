// Ports & contracts dùng để cắm các module Wave 2 vào hạ tầng mà không sửa src/state/* hay App.tsx.
import type { AdlibEngineContract } from './adlib';
import type { LexiconEntry } from './phonology';
import type { LineDiffItem, StoryBeatType, TransitionPrompt } from './story';
import type { VersionSnapshot } from './project';

/** Cổng lưu trữ từ vựng — do storage/lexiconRepo hiện thực, inject vào engine phonology. */
export interface LexiconStorePort {
  getBuiltinSchemaVersion(): string | null;
  setBuiltinSchemaVersion(version: string): void;
  countBuiltin(): Promise<number>;
  putBuiltinChunk(entries: LexiconEntry[]): Promise<void>;
  getAllBuiltin(): Promise<LexiconEntry[]>;
  clearBuiltin(): Promise<void>;
  getAllCustom(): Promise<LexiconEntry[]>;
  putCustom(entry: LexiconEntry): Promise<void>;
  deleteCustom(id: string): Promise<void>;
}

export interface RhymeEngineDeps {
  lexiconStore: LexiconStorePort;
  /** URL gốc cho tài nguyên tĩnh (import.meta.env.BASE_URL). */
  baseUrl: string;
}

/** Thuần logic (không React) của Module D mà store/UI gọi. */
export interface StoryEngineContract {
  getTransitionPrompts(from: StoryBeatType, to?: StoryBeatType): TransitionPrompt[];
  diffVersions(
    left: VersionSnapshot['payload'],
    right: VersionSnapshot['payload'],
  ): LineDiffItem[];
}

export type { AdlibEngineContract };
