import { BRAND_META } from '../../utils/askbibleBridge';

export const SCENE_NAV_IDS: readonly (
  | 'creation'
  | 'moriah'
  | 'ch33'
  | 'exodus'
  | 'kingdom'
  | 'carmel'
  | 'galilee'
  | 'calvary'
  | 'athens'
  | 'patmos'
)[] = [
  'creation',
  'moriah',
  'ch33',
  'exodus',
  'kingdom',
  'carmel',
  'galilee',
  'calvary',
  'athens',
  'patmos',
];

export const COSMIC_TIERS = [
  { id: 'local', level: 0 },
  { id: 'genesis_all', level: -1 },
  { id: 'middle_east', level: 0.48 },
  { id: 'world_map', level: 0.96 },
  { id: 'earth', level: 1.5 },
  { id: 'solar', level: 2.45 },
  { id: 'galaxy', level: 3.45 },
  { id: 'multigalaxy', level: 4.85 },
  { id: 'abyss', level: 7.5 },
] as const;

export function extractSearchFromUrl(rawUrl: string): string {
  const trimmed = rawUrl.trim();
  if (!trimmed) return '';
  if (trimmed.startsWith('?')) return trimmed;
  try {
    const parsed = new URL(trimmed, BRAND_META.url);
    return parsed.search;
  } catch {
    const qIdx = trimmed.indexOf('?');
    return qIdx >= 0 ? trimmed.slice(qIdx) : '';
  }
}
