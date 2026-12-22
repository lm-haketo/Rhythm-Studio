// Module D public engine exports.
import type { StoryEngineContract } from '../../shared/types/engines';
import { getTransitionPrompts } from './structure';
import { diffWords, diffSections, diffVersionPayloads, DEFAULT_CHECKPOINT_POLICY, shouldUseWordDiff } from './diff';

export { STORY_BEAT_DEFAULTS, createStoryBeats, getTransitionPrompts } from './structure';
export { diffWords, diffSections, diffVersionPayloads, DEFAULT_CHECKPOINT_POLICY, shouldUseWordDiff };
export const storyEngine: StoryEngineContract = {
  getTransitionPrompts,
  diffVersions: diffVersionPayloads,
};
