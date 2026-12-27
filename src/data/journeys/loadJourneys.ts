/**
 * 按需加载全书 66 卷固定路线转场表（public/data/packs/journey-transitions.json）
 */

import { resolveAssetUrl } from '../../utils/assetUrl';
import type { JourneyTransitionsPack, RouteTransitionSpec } from './types';

let cachedMap: Map<string, RouteTransitionSpec> | null = null;
let inflight: Promise<ReadonlyMap<string, RouteTransitionSpec>> | null = null;

/**
 * 行程包沿用分幕文件的书卷写法（exo / deu），应用内书卷表写 exod / deut。
 * 查行程一律先换成行程包的写法，否则出埃及记的行程永远对不上号（D-551）。
 */
const JOURNEY_BOOK_ID: Record<string, string> = { exod: 'exo', deut: 'deu' };
export const journeyBookId = (bookId: string): string => JOURNEY_BOOK_ID[bookId] ?? bookId;

export function makeJourneyKey(bookId: string, chapter: number, beatIndex: number): string {
  return `${journeyBookId(bookId)}:${chapter}:${beatIndex}`;
}

export async function loadJourneyTransitions(): Promise<ReadonlyMap<string, RouteTransitionSpec>> {
  if (cachedMap) return cachedMap;
  if (inflight) return inflight;
  inflight = fetch(resolveAssetUrl('/data/packs/journey-transitions.json'))
    .then(async (res) => {
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const pack = (await res.json()) as JourneyTransitionsPack;
      const map = new Map<string, RouteTransitionSpec>();
      for (const entry of pack.entries ?? []) {
        map.set(makeJourneyKey(entry.bookId, entry.chapter, entry.beatIndex), entry);
      }
      cachedMap = map;
      return map;
    })
    .catch(() => {
      const empty = new Map<string, RouteTransitionSpec>();
      cachedMap = empty;
      return empty;
    })
    .finally(() => {
      inflight = null;
    });
  return inflight;
}

export function getCachedJourneyTransition(
  bookId: string,
  chapter: number,
  beatIndex: number,
): RouteTransitionSpec | null {
  if (!cachedMap) return null;
  return cachedMap.get(makeJourneyKey(bookId, chapter, beatIndex)) ?? null;
}
