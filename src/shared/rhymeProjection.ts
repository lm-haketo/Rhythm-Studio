// Chiếu LyricsRhymeAnalysis (Module A) thành bản đồ theo từng dòng & token cho Lyrics Editor (D) và Flow Lab (B).
import type { LyricsRhymeAnalysis, PhoneticRhymeType, StructuralRhymeType } from './types/phonology';
import type { RhymeOverlayMode } from './types/project';

export interface ProjectedRhymeSpan {
  lineId: string;
  tokenIndex: number;
  charStart: number;
  charEnd: number;
  text: string;
  clusterId: string;
  rhymeFamilyId: string;
  colorSlot: number;
  type: StructuralRhymeType;
  quality: PhoneticRhymeType;
  avgScore: number;
}

export interface ProjectedRhymeView {
  byLineId: Record<string, ProjectedRhymeSpan[]>;
  clusterColorById: Record<string, number>;
}

export function projectClustersToLineSpans(
  analysis: LyricsRhymeAnalysis | null,
  mode: RhymeOverlayMode = 'all',
): ProjectedRhymeView {
  const byLineId: Record<string, ProjectedRhymeSpan[]> = {};
  const clusterColorById: Record<string, number> = {};
  if (!analysis || mode === 'off') return { byLineId, clusterColorById };

  for (const cluster of analysis.clusters) {
    if (mode === 'end' && cluster.type !== 'end') continue;
    if (mode === 'multi' && cluster.type !== 'multisyllabic') continue;
    clusterColorById[cluster.clusterId] = cluster.colorSlot;
    for (const span of cluster.spans) {
      const list = (byLineId[span.lineId] ??= []);
      list.push({
        lineId: span.lineId,
        tokenIndex: span.tokenIndex,
        charStart: span.charStart,
        charEnd: span.charEnd,
        text: span.text,
        clusterId: cluster.clusterId,
        rhymeFamilyId: cluster.rhymeFamilyId,
        colorSlot: cluster.colorSlot,
        type: cluster.type,
        quality: cluster.quality,
        avgScore: cluster.avgScore,
      });
    }
  }

  for (const lineId of Object.keys(byLineId)) {
    byLineId[lineId].sort((a, b) => a.charStart - b.charStart);
  }
  return { byLineId, clusterColorById };
}
