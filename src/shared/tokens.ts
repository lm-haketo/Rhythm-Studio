// Design tokens dạng TypeScript (khớp với src/styles/tokens.css). Không phụ thuộc React.
import type { AdlibCategory } from './types/adlib';
import type { PhoneticRhymeType } from './types/phonology';

export interface RhymeColor {
  slot: number;
  name: string;
  hex: string;
}

/** 8 slot màu vần (colorSlot 0..7). Nền highlight dùng alpha ~20%, gạch chân ~85%. */
export const RHYME_COLORS: readonly RhymeColor[] = [
  { slot: 0, name: 'Sky', hex: '#38BDF8' },
  { slot: 1, name: 'Rose', hex: '#F472B6' },
  { slot: 2, name: 'Violet', hex: '#A78BFA' },
  { slot: 3, name: 'Mint', hex: '#34D399' },
  { slot: 4, name: 'Gold', hex: '#FBBF24' },
  { slot: 5, name: 'Coral', hex: '#FB7185' },
  { slot: 6, name: 'Teal', hex: '#2DD4BF' },
  { slot: 7, name: 'Orchid', hex: '#C084FC' },
];

export function rhymeColor(slot: number): RhymeColor {
  const n = RHYME_COLORS.length;
  return RHYME_COLORS[((Math.round(slot) % n) + n) % n];
}

/** CSS var tương ứng để dùng trong style inline. */
export function rhymeVar(slot: number): string {
  return `var(--rhyme-${((Math.round(slot) % 8) + 8) % 8})`;
}

/** Gạch chân hỗ trợ mù màu: solid = perfect, dashed = near/slant, dotted = còn lại, double = đa âm tiết. */
export function rhymeUnderline(quality: PhoneticRhymeType | 'multisyllabic'): 'solid' | 'dashed' | 'dotted' | 'double' {
  switch (quality) {
    case 'perfect':
      return 'solid';
    case 'near':
    case 'slant':
      return 'dashed';
    case 'multisyllabic':
      return 'double';
    default:
      return 'dotted';
  }
}

export interface AdlibColor {
  category: AdlibCategory;
  labelVi: string;
  hex: string;
  dashed?: boolean;
}

export const ADLIB_COLORS: Record<AdlibCategory, AdlibColor> = {
  hype: { category: 'hype', labelVi: 'Hype — bốc lửa', hex: '#F59E0B' },
  echo: { category: 'echo', labelVi: 'Echo — vọng lại', hex: '#38BDF8' },
  response: { category: 'response', labelVi: 'Response — đối đáp', hex: '#A78BFA' },
  emphasis: { category: 'emphasis', labelVi: 'Emphasis — nhấn', hex: '#FB7185' },
  background: { category: 'background', labelVi: 'Background — bè nền', hex: '#94A3B8' },
  atmospheric: { category: 'atmospheric', labelVi: 'Atmospheric — không khí', hex: '#2DD4BF' },
  breath_pause: { category: 'breath_pause', labelVi: 'Breath & Pause — hơi/ngắt', hex: '#64748B', dashed: true },
};

export const ADLIB_CATEGORIES = Object.keys(ADLIB_COLORS) as AdlibCategory[];

export function adlibVar(category: AdlibCategory): string {
  return `var(--adlib-${category.replace('_', '-')})`;
}

export const BEAT_COLORS = {
  playhead: '#F59E0B',
  downbeat: '#F59E0B',
  beat: '#6B7A90',
  subdivision: '#283142',
  synced: '#10B981',
  warning: '#F97316',
  overloaded: '#EF4444',
} as const;

export const DENSITY_COLORS = {
  sparse: '#38BDF8',
  balanced: '#10B981',
  dense: '#F97316',
  overloaded: '#EF4444',
} as const;
