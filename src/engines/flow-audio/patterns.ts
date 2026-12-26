import { getTicksPerBar } from '../../shared/timing';
import type {
  FlowPatternId,
  FlowRest,
  FlowToken,
  StressLevel,
  Subdivision,
  TimeSignature,
} from '../../shared/types/flow';
import { uid } from '../../shared/unicode';

export interface FlowPatternPreset {
  id: FlowPatternId;
  nameVi: string;
  descriptionVi: string;
  recommendedSubdivision: Subdivision;
  tipVi: string;
}

export const FLOW_PATTERN_PRESETS: Record<FlowPatternId, FlowPatternPreset> = {
  straight: {
    id: 'straight',
    nameVi: 'Straight Flow',
    descriptionVi: 'Nhịp đều đặn 1/8 trên các phách chính, rõ chữ và dễ nghe.',
    recommendedSubdivision: '1/8',
    tipVi: 'Phù hợp kể chuyện (storytelling) rõ ràng, giữ mạch cảm xúc ổn định.',
  },
  'double-time': {
    id: 'double-time',
    nameVi: 'Double-time',
    descriptionVi: 'Chạy nhịp gấp đôi (1/16), mật độ cao và dồn dập năng lượng.',
    recommendedSubdivision: '1/16',
    tipVi: 'Nên chừa khoảng lấy hơi cuối mỗi 1–2 bar để tránh hụt hơi hoặc nuốt dấu.',
  },
  'half-time': {
    id: 'half-time',
    nameVi: 'Half-time',
    descriptionVi: 'Nhịp thưa (1/4), nhấn mạnh phách 1 và 3, tạo khoảng thở rộng.',
    recommendedSubdivision: '1/4',
    tipVi: 'Rất hiệu quả cho Opening, Bridge hoặc câu tự sự nặng tâm trạng.',
  },
  syncopated: {
    id: 'syncopated',
    nameVi: 'Syncopated Flow',
    descriptionVi: 'Đảo phách (lệch upbeat), tạo độ nảy (bounce) và bất ngờ.',
    recommendedSubdivision: '1/16',
    tipVi: 'Đặt âm tiết nhấn vào giữa các phách mạnh để tạo groove hiện đại.',
  },
  triplet: {
    id: 'triplet',
    nameVi: 'Triplet Flow',
    descriptionVi: 'Chia ba (1/8T — 3 âm tiết/phách), lướt mượt kiểu trap hiện đại.',
    recommendedSubdivision: '1/8T',
    tipVi: 'Giữ trọng âm nhẹ ở âm đầu mỗi cụm 3 để câu nhạc cuộn mượt.',
  },
  'pause-break': {
    id: 'pause-break',
    nameVi: 'Pause & Break',
    descriptionVi: 'Đi cụm âm tiết rồi chủ động ngắt nghỉ 1–2 phách trước punchline.',
    recommendedSubdivision: '1/8',
    tipVi: 'Khoảng lặng đúng lúc giúp câu chốt/vần cuối đâm thẳng vào tai người nghe.',
  },
};

interface PatternTemplate {
  offsets: number[];
  stepDuration: number;
  stresses: StressLevel[];
  restOffset?: number;
  restDuration?: number;
}

function getPatternTemplate(
  patternId: FlowPatternId,
  ticksPerBar: number,
): PatternTemplate {
  const scale = ticksPerBar / 384; // Chuẩn hóa theo 4/4 (384 ticks)
  const s = (v: number) => Math.round(v * scale);

  switch (patternId) {
    case 'straight':
      return {
        offsets: [0, 48, 96, 144, 192, 240, 288, 336].map(s),
        stepDuration: 48,
        stresses: [2, 0, 1, 0, 2, 0, 1, 0],
      };
    case 'double-time':
      return {
        offsets: [
          0, 24, 48, 72, 96, 120, 144, 168,
          192, 216, 240, 264, 288, 312, 336, 360,
        ].map(s),
        stepDuration: 24,
        stresses: [2, 0, 1, 0, 1, 0, 1, 0, 2, 0, 1, 0, 1, 0, 1, 0],
      };
    case 'half-time':
      return {
        offsets: [0, 96, 192, 288].map(s),
        stepDuration: 96,
        stresses: [2, 0, 2, 1],
      };
    case 'syncopated':
      return {
        offsets: [0, 72, 120, 192, 264, 312].map(s),
        stepDuration: 48,
        stresses: [2, 2, 0, 1, 2, 0],
      };
    case 'triplet':
      return {
        offsets: [0, 32, 64, 96, 128, 160, 192, 224, 256, 288, 320, 352].map(s),
        stepDuration: 32,
        stresses: [2, 0, 0, 1, 0, 0, 2, 0, 0, 1, 0, 0],
      };
    case 'pause-break':
      return {
        offsets: [0, 48, 96, 144, 288, 336].map(s),
        stepDuration: 48,
        stresses: [1, 0, 1, 2, 2, 1],
        restOffset: s(192),
        restDuration: s(96),
      };
  }
}

/**
 * Áp dụng mẫu Flow Preset lên danh sách token hiện có.
 * Không xóa token, chỉ phân bổ lại `startTick`, `durationTicks`, `stress` theo từng bar.
 */
export function applyFlowPattern(
  tokens: FlowToken[],
  patternId: FlowPatternId,
  sig: TimeSignature,
  startTick = 0,
): { tokens: FlowToken[]; rests: FlowRest[] } {
  if (tokens.length === 0) {
    return { tokens: [], rests: [] };
  }

  const ticksPerBar = getTicksPerBar(sig);
  const template = getPatternTemplate(patternId, ticksPerBar);
  const slotsPerBar = template.offsets.length;

  const nextTokens: FlowToken[] = tokens.map((token, idx) => {
    const barIndex = Math.floor(idx / slotsPerBar);
    const slotIndex = idx % slotsPerBar;
    const tick =
      Math.max(0, Math.round(startTick)) +
      barIndex * ticksPerBar +
      template.offsets[slotIndex];

    return {
      ...token,
      startTick: tick,
      durationTicks: template.stepDuration,
      stress: template.stresses[slotIndex] ?? 0,
      isAutoPlaced: true,
    };
  });

  const rests: FlowRest[] = [];
  if (template.restOffset !== undefined && template.restDuration !== undefined) {
    const totalBars = Math.ceil(tokens.length / slotsPerBar);
    for (let b = 0; b < totalBars; b++) {
      rests.push({
        id: uid('rest'),
        startTick:
          Math.max(0, Math.round(startTick)) +
          b * ticksPerBar +
          template.restOffset,
        durationTicks: template.restDuration,
        kind: 'pause',
      });
    }
  }

  return { tokens: nextTokens, rests };
}
