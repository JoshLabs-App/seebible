import { resolveAssetUrl } from '../../utils/assetUrl';
import type { SfIconName } from '../sfIconNames';
import type { SpecialChapterSpec } from './types';

export interface SpecialChapterCatalogEntry {
  id: string;
  bookId: string;
  chapter: number;
  /** 可触发该特别章的连续章节列表 */
  chapters: readonly number[];
  /** 对应的真实大地图地标 ID 列表 */
  landmarkIds: readonly string[];
  /** 真实圣地大地图坐标与飞抵镜头参数 */
  lat: number;
  lon: number;
  flyZoom: number;
  flyPitch: number;
  placeLabel: string;
  chapterLabel: string;
  title: string;
  subtitle: string;
  actsCount: number;
  icon: SfIconName;
  specUrl: string;
}

export const SPECIAL_CHAPTER_CATALOG: readonly SpecialChapterCatalogEntry[] = [
  {
    id: 'gen-flood',
    bookId: 'gen',
    chapter: 7,
    chapters: [6, 7, 8, 9],
    landmarkIds: ['gen_ararat'],
    lat: 39.70,
    lon: 44.30,
    flyZoom: 12.2,
    flyPitch: 64,
    placeLabel: '亚拉腊山脉',
    chapterLabel: '创世记 6–8 章',
    title: '挪亚方舟与大洪水',
    subtitle: '造舟入双 · 渊裂降霖 · 淹没群山 · 鸽衔橄榄叶 · 虹立诸天',
    actsCount: 6,
    icon: 'mountain',
    specUrl: '/data/specials/gen-flood.json',
  },
  {
    id: 'exo-redsea',
    bookId: 'exod',
    chapter: 14,
    chapters: [14],
    landmarkIds: ['ex_red_sea'],
    lat: 30.24,
    lon: 32.38,
    flyZoom: 12.4,
    flyPitch: 64,
    placeLabel: '芦苇海渡口',
    chapterLabel: '出埃及记 14 章',
    title: '以色列人过红海',
    subtitle: '云火隔营 · 伸杖东风 · 水立左右 · 干地穿行 · 合水灭兵',
    actsCount: 6,
    icon: 'sparkles',
    specUrl: '/data/specials/exo-redsea.json',
  },
  {
    id: 'mrk-storm',
    bookId: 'mark',
    chapter: 4,
    chapters: [4],
    landmarkIds: ['gp_capernaum', 'gp_magdala', 'gp_bethsaida'],
    lat: 32.825,
    lon: 35.585,
    flyZoom: 12.6,
    flyPitch: 64,
    placeLabel: '加利利海',
    chapterLabel: '马可福音 4:35–41',
    title: '加利利平静风浪',
    subtitle: '傍晚渡湖 · 暴风狂浪 · 船尾呼求 · 一声斥责 · 大大平静',
    actsCount: 5,
    icon: 'compass',
    specUrl: '/data/specials/mrk-storm.json',
  },
];

const specCache = new Map<string, SpecialChapterSpec>();

export function findSpecialCatalogEntry(id: string): SpecialChapterCatalogEntry | undefined {
  return SPECIAL_CHAPTER_CATALOG.find((item) => item.id === id);
}

export function findSpecialByBookChapter(
  bookId: string,
  chapter: number,
): SpecialChapterCatalogEntry | undefined {
  return SPECIAL_CHAPTER_CATALOG.find(
    (item) => item.bookId === bookId && item.chapters.includes(chapter),
  );
}

export function findSpecialByLandmarkId(
  landmarkId: string,
): SpecialChapterCatalogEntry | undefined {
  return SPECIAL_CHAPTER_CATALOG.find((item) => item.landmarkIds.includes(landmarkId));
}

export async function loadSpecialChapterSpec(id: string): Promise<SpecialChapterSpec> {
  const cached = specCache.get(id);
  if (cached) return cached;
  const entry = findSpecialCatalogEntry(id);
  if (!entry) {
    throw new Error(`未知特别章 ID: ${id}`);
  }
  const url = resolveAssetUrl(entry.specUrl);
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`加载特别章剧本失败 (${res.status}): ${url}`);
  }
  const parsed = (await res.json()) as SpecialChapterSpec;
  specCache.set(id, parsed);
  return parsed;
}
