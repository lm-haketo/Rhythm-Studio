// Tự động nạp các engine Wave 2 bằng import.meta.glob để không bao giờ gây lỗi build/typecheck khi chạy song song.
import type {
  AdlibEngineContract,
  FlowAudioEngineAPI,
  IPhonologyEngine,
  IRhymeEngine,
  RhymeEngineDeps,
  StoryEngineContract,
} from '../shared/types';

type ModuleRecord = Record<string, unknown>;

const engineModules = import.meta.glob<ModuleRecord>('../engines/*/index.ts', { eager: true });

function getModule(name: string): ModuleRecord | undefined {
  return engineModules[`../engines/${name}/index.ts`];
}

export function createLoadedRhymeEngine(deps: RhymeEngineDeps): IRhymeEngine | null {
  const mod = getModule('phonology');
  const factory = mod?.createRhymeEngine;
  if (typeof factory === 'function') {
    return (factory as (d: RhymeEngineDeps) => IRhymeEngine)(deps);
  }
  return null;
}

export function getLoadedPhonologyCore(): IPhonologyEngine | null {
  const mod = getModule('phonology');
  const core = mod?.phonologyEngine;
  if (core && typeof core === 'object') {
    return core as IPhonologyEngine;
  }
  return null;
}

export function createLoadedFlowAudioEngine(): FlowAudioEngineAPI | null {
  const mod = getModule('flow-audio');
  const factory = mod?.createFlowAudioEngine;
  if (typeof factory === 'function') {
    return (factory as () => FlowAudioEngineAPI)();
  }
  return null;
}

export function getLoadedAdlibEngine(): AdlibEngineContract | null {
  const mod = getModule('adlib');
  const engine = mod?.adlibEngine;
  if (engine && typeof engine === 'object') {
    return engine as AdlibEngineContract;
  }
  return null;
}

export function getLoadedStoryEngine(): StoryEngineContract | null {
  const mod = getModule('story');
  const engine = mod?.storyEngine;
  if (engine && typeof engine === 'object') {
    return engine as StoryEngineContract;
  }
  return null;
}
