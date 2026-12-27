/**
 * 全圣经地理与全部 32 条历史路线统一总库轻壳（创世记至启示录）
 * 真实全量经纬度与路线表由 ./bibleAllRoutesData 按需动态加载（warmFullBibleRoutes），
 * 避免 140 KB+ 历史路线数据打入首屏 app-*.js。
 */

import { BIBLE_BOOKS_66 } from './bibleBooks66';
import {
  BIBLE_ERAS,
  type BibleEraId,
  type BibleLandmarkSpec,
  type BibleRouteSpec,
} from './bibleWorldTypes';

export { BIBLE_ERAS, type BibleEraId, type BibleLandmarkSpec, type BibleRouteSpec };

export const ALL_BIBLE_LANDMARKS: BibleLandmarkSpec[] = [];
export const ALL_BIBLE_ROUTES: BibleRouteSpec[] = [];
export const BIBLE_LANDMARK_BY_ID = new Map<string, BibleLandmarkSpec>();
export const BIBLE_ROUTE_BY_ID = new Map<string, BibleRouteSpec>();
/** 路线对比最多同屏几条（对比色令牌 --route-compare-0..3 与之对应） */
export const MAX_COMPARE_ROUTES = 4;

let routesWarmed = false;
let warmPromise: Promise<void> | null = null;
const readyListeners = new Set<() => void>();

export function isBibleRoutesReady(): boolean {
  return routesWarmed;
}

export function onBibleRoutesReady(fn: () => void): () => void {
  if (routesWarmed) {
    fn();
    return () => {};
  }
  readyListeners.add(fn);
  return () => {
    readyListeners.delete(fn);
  };
}

export function warmFullBibleRoutes(): Promise<void> {
  if (routesWarmed) return Promise.resolve();
  if (!warmPromise) {
    warmPromise = import('./bibleAllRoutesData').then((mod) => {
      if (routesWarmed) return;
      ALL_BIBLE_LANDMARKS.push(...mod.ALL_BIBLE_LANDMARKS);
      ALL_BIBLE_ROUTES.push(...mod.ALL_BIBLE_ROUTES);
      for (const sp of mod.ALL_BIBLE_LANDMARKS) BIBLE_LANDMARK_BY_ID.set(sp.id, sp);
      for (const r of mod.ALL_BIBLE_ROUTES) BIBLE_ROUTE_BY_ID.set(r.id, r);
      routesWarmed = true;
      for (const listener of [...readyListeners]) listener();
      readyListeners.clear();
    });
  }
  return warmPromise;
}

export function getRoutesForEra(eraId: BibleEraId | 'all'): BibleRouteSpec[] {
  if (eraId === 'all') return ALL_BIBLE_ROUTES;
  return ALL_BIBLE_ROUTES.filter((r) => r.eraId === eraId);
}

export function getLandmarksForEra(eraId: BibleEraId | 'all'): BibleLandmarkSpec[] {
  if (eraId === 'all') return ALL_BIBLE_LANDMARKS;
  return ALL_BIBLE_LANDMARKS.filter((sp) => sp.eraIds.includes(eraId));
}

export function computeRouteFocusView(route: BibleRouteSpec): {
  lat: number;
  lon: number;
  level: number;
} {
  let minLat = Infinity;
  let maxLat = -Infinity;
  let minLon = Infinity;
  let maxLon = -Infinity;
  for (const [lat, lon] of route.wayPoints) {
    if (lat < minLat) minLat = lat;
    if (lat > maxLat) maxLat = lat;
    if (lon < minLon) minLon = lon;
    if (lon > maxLon) maxLon = lon;
  }
  const lat = (minLat + maxLat) * 0.5;
  const lon = (minLon + maxLon) * 0.5;
  const spanDeg = Math.max(maxLat - minLat, (maxLon - minLon) * 0.72);
  // 按路线地理跨度自动计算最舒展的球面缩放层级（巴勒斯坦短程 ~0.34，地中海保罗赴罗马长程 ~0.62）
  const level = Math.max(0.34, Math.min(0.66, 0.31 + spanDeg * 0.0145));
  return { lat, lon, level };
}

const BOOK_BY_SHORT_DESC = [...BIBLE_BOOKS_66].sort(
  (a, b) => b.shortName.length - a.shortName.length,
);

/**
 * 从路线经文标签（如「创 11–13」「撒上 19–撒下 2」「徒 15:36–18:22」）解析起始书卷与章号，
 * 供用户在旅程目录中点选任意旅程直接跳进对应经文读经。
 */
export function parseRouteStartRef(bookTag: string): { bookId: string; chapter: number } {
  const cleaned = bookTag.trim();
  for (const book of BOOK_BY_SHORT_DESC) {
    if (cleaned.startsWith(book.shortName)) {
      const rest = cleaned.slice(book.shortName.length).trim();
      const m = rest.match(/^(\d+)/);
      const rawChap = m ? Number.parseInt(m[1], 10) : 1;
      const chapter = Math.max(1, Math.min(book.chapters, Number.isFinite(rawChap) ? rawChap : 1));
      return { bookId: book.id, chapter };
    }
  }
  return { bookId: 'gen', chapter: 1 };
}
