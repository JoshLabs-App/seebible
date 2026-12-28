/**
 * 圣经博物馆资料库静态微包按需加载器（D-12 / D-341）
 * 仅从 /data/packs/archaeology/* 懒加载静态展馆索引与城市典藏，不涨主包体积。
 */

import { fetchPackJson } from '../../utils/assetUrl';
import type {
  ArchaeologyTier,
  CertaintyLevel,
  JerusalemEraPhaseId,
  MuseumArtifactCard,
  MuseumImageSource,
} from './types';

export interface MuseumCitySummary {
  cityId: string;
  cityNameZh: string;
  cityNameEn: string;
  tier: ArchaeologyTier;
  decisionRef: string;
  cardCount: number;
  certaintyCounts: Record<CertaintyLevel, number>;
  frozenSourceCount: number;
  reviewVerdict: string | null;
  centerLatLon: [number, number];
  heroImageUrl?: string;
  packPath: string;
}

export interface MuseumIndexPayload {
  version: number;
  totalCards: number;
  cities: MuseumCitySummary[];
}

export interface MuseumFrozenSourceItem {
  id: string;
  title: string;
  authority: string;
  url: string;
  file: string;
  frozenDate: string;
  sha256Short: string;
}

export interface MuseumEraEntry {
  id: JerusalemEraPhaseId | string;
  titleZh: string;
  periodLabel: string;
  summaryZh: string;
  keyScriptures: string[];
  certainty: CertaintyLevel;
}

export interface MuseumReviewMeta {
  verdict: string;
  reviewDate: string;
  reviewerRole: string;
  bundleSha256Short: string;
}

export interface MuseumCityPack {
  schemaVersion: string;
  cityId: string;
  cityNameZh: string;
  cityNameEn: string;
  kind?: 'theme';
  tier: ArchaeologyTier;
  decisionRef: string;
  centerLatLon: [number, number];
  elevationM: number | null;
  climateZone: string;
  heroImageUrl?: string;
  heroImageCaption?: string;
  heroImageSource?: MuseumImageSource;
  summaryZh: string;
  historicalArcSummary: string;
  review: MuseumReviewMeta | null;
  sources: MuseumFrozenSourceItem[];
  eras: MuseumEraEntry[];
  cards: MuseumArtifactCard[];
  /** 展馆用到的图片 url 到 [宽, 高]，打包时从文件头读出，瀑布流按宽高比预留占位（D-385） */
  imageSizes?: Record<string, [number, number]>;
}

let indexCache: Promise<MuseumIndexPayload> | null = null;
const cityPackCache = new Map<string, Promise<MuseumCityPack>>();

export function loadMuseumIndex(): Promise<MuseumIndexPayload> {
  if (!indexCache) {
    indexCache = fetchPackJson<MuseumIndexPayload>('/data/packs/archaeology/index.json');
  }
  return indexCache;
}

export function loadMuseumCityPack(cityId: string): Promise<MuseumCityPack> {
  let cached = cityPackCache.get(cityId);
  if (!cached) {
    cached = fetchPackJson<MuseumCityPack>(`/data/packs/archaeology/${cityId}.json`);
    cityPackCache.set(cityId, cached);
  }
  return cached;
}
