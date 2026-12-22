// LCS-based line and word diff. Output remains plain text; UI must render text nodes, never HTML.
import type { LineDiffItem, LyricSection, StoryBeat } from '../../shared/types/story';
import type { VersionSnapshot } from '../../shared/types/project';

function lcsTable(a: string[], b: string[]): Uint32Array[] {
  const table = Array.from({ length: a.length + 1 }, () => new Uint32Array(b.length + 1));
  for (let i = a.length - 1; i >= 0; i--) {
    for (let j = b.length - 1; j >= 0; j--) {
      table[i][j] = a[i] === b[j] ? table[i + 1][j + 1] + 1 : Math.max(table[i + 1][j], table[i][j + 1]);
    }
  }
  return table;
}

export function diffWords(oldText: string, newText: string): Array<{ type: 'same' | 'add' | 'del'; value: string }> {
  const a = oldText.match(/\s+|[^\s]+/gu) ?? [];
  const b = newText.match(/\s+|[^\s]+/gu) ?? [];
  const table = lcsTable(a, b);
  const result: Array<{ type: 'same' | 'add' | 'del'; value: string }> = [];
  let i = 0;
  let j = 0;
  const push = (type: 'same' | 'add' | 'del', value: string) => {
    const previous = result[result.length - 1];
    if (previous?.type === type) previous.value += value;
    else result.push({ type, value });
  };
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) { push('same', a[i]); i++; j++; }
    else if (table[i + 1][j] >= table[i][j + 1]) { push('del', a[i]); i++; }
    else { push('add', b[j]); j++; }
  }
  while (i < a.length) push('del', a[i++]);
  while (j < b.length) push('add', b[j++]);
  return result;
}

interface IndexedLine { sectionTitle: string; lineId: string; text: string }
function flatten(sections: LyricSection[]): IndexedLine[] {
  return [...sections].sort((a, b) => a.order - b.order).flatMap((section) =>
    section.lines.map((line) => ({ sectionTitle: section.title, lineId: line.id, text: line.text.normalize('NFC') })),
  );
}

export function diffSections(leftSections: LyricSection[], rightSections: LyricSection[]): LineDiffItem[] {
  const left = flatten(leftSections);
  const right = flatten(rightSections);
  const oldLines = left.map((line) => line.text);
  const newLines = right.map((line) => line.text);
  const table = lcsTable(oldLines, newLines);
  const result: LineDiffItem[] = [];
  let i = 0;
  let j = 0;
  while (i < left.length && j < right.length) {
    if (left[i].text === right[j].text) {
      result.push({ status: 'unchanged', sectionTitle: right[j].sectionTitle, oldLine: left[i].text, newLine: right[j].text });
      i++;
      j++;
      continue;
    }

    // Collect one LCS edit hunk. Adjacent removals/additions are paired as
    // modifications so the UI can provide a useful word-level diff.
    const removed: IndexedLine[] = [];
    const added: IndexedLine[] = [];
    while (i < left.length && j < right.length && left[i].text !== right[j].text) {
      if (table[i + 1][j] >= table[i][j + 1]) removed.push(left[i++]);
      else added.push(right[j++]);
    }
    const paired = Math.min(removed.length, added.length);
    for (let k = 0; k < paired; k++) {
      result.push({
        status: 'modified',
        sectionTitle: added[k].sectionTitle,
        oldLine: removed[k].text,
        newLine: added[k].text,
        wordDiffs: diffWords(removed[k].text, added[k].text),
      });
    }
    for (let k = paired; k < removed.length; k++) {
      result.push({ status: 'removed', sectionTitle: removed[k].sectionTitle, oldLine: removed[k].text });
    }
    for (let k = paired; k < added.length; k++) {
      result.push({ status: 'added', sectionTitle: added[k].sectionTitle, newLine: added[k].text });
    }
  }
  while (i < left.length) result.push({ status: 'removed', sectionTitle: left[i].sectionTitle, oldLine: left[i++].text });
  while (j < right.length) result.push({ status: 'added', sectionTitle: right[j].sectionTitle, newLine: right[j++].text });

  // Pair neighboring removal/addition records left by an edit hunk that reached
  // the end of either sequence before the inner loop could consume both sides.
  const normalized: LineDiffItem[] = [];
  for (let k = 0; k < result.length; k++) {
    const current = result[k];
    const next = result[k + 1];
    if (current.status === 'removed' && next?.status === 'added') {
      normalized.push({
        status: 'modified',
        sectionTitle: next.sectionTitle,
        oldLine: current.oldLine,
        newLine: next.newLine,
        wordDiffs: diffWords(current.oldLine ?? '', next.newLine ?? ''),
      });
      k++;
    } else {
      normalized.push(current);
    }
  }
  return normalized;
}

export function diffVersionPayloads(
  left: VersionSnapshot['payload'],
  right: VersionSnapshot['payload'],
): LineDiffItem[] {
  return diffSections(left.sections, right.sections);
}

export interface CheckpointPolicy {
  minCharactersChanged: number;
  minLinesChanged: number;
  idleMs: number;
  maxAutomaticVersions: number;
}
export const DEFAULT_CHECKPOINT_POLICY: CheckpointPolicy = {
  minCharactersChanged: 20,
  minLinesChanged: 1,
  idleMs: 180_000,
  maxAutomaticVersions: 30,
};

/** Bounded LCS guard prevents pathological memory use on malformed/huge imported projects. */
export function shouldUseWordDiff(oldText: string, newText: string, maxCombinedChars = 20_000): boolean {
  return oldText.length + newText.length <= maxCombinedChars;
}

export type StoryVersionSections = Pick<VersionSnapshot['payload'], 'sections' | 'storyBeats'>;
export type StoryBeatsOnly = StoryBeat[];
