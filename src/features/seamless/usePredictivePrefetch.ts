/**
 * 按圣经卷章幕确定性顺序，在空闲窗口低优先级预热下一章分幕、场景描述与下一幕坐标 DEM 瓦片。
 */
import { useEffect } from 'preact/hooks';
import {
  hasChapterScene,
  loadBookAssetCatalog,
  loadChapterSceneSpec,
} from '../../data/assetLibrary/loadCatalog';
import { loadBookBeats } from '../../data/beats/loadBeats';
import type { BookBeats } from '../../data/beats/types';
import { BIBLE_LANDMARK_BY_ID } from '../../data/bibleAllRoutes';
import { BIBLE_BOOKS_66 } from '../../data/bibleBooks66';
import { resolveAssetUrl } from '../../utils/assetUrl';

const warmedDemTiles = new Set<string>();
const warmedChapterAudio = new Set<string>();

function isSaveDataOrCellular(): boolean {
  if (typeof navigator === 'undefined') return false;
  const conn = (navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } }).connection;
  return Boolean(conn?.saveData || conn?.effectiveType === '2g');
}

function lonLatToTileZ4(lon: number, lat: number): [number, number] {
  const n = 16; // 2^4
  const x = Math.max(0, Math.min(n - 1, Math.floor(((lon + 180) / 360) * n)));
  const rad = (Math.max(-85, Math.min(85, lat)) * Math.PI) / 180;
  const y = Math.max(0, Math.min(n - 1, Math.floor(((1 - Math.log(Math.tan(rad) + 1 / Math.cos(rad)) / Math.PI) / 2) * n)));
  return [x, y];
}

function prefetchLocalDemTileZ4(lon: number, lat: number): void {
  const [x, y] = lonLatToTileZ4(lon, lat);
  const key = `4/${x}/${y}`;
  if (warmedDemTiles.has(key)) return;
  warmedDemTiles.add(key);
  const url = resolveAssetUrl(`/dem-tiles/${key}.webp`);
  void fetch(url, { priority: 'low' } as RequestInit).catch(() => undefined);
}

export function usePredictivePrefetch(params: {
  enabled: boolean;
  bookId: string;
  chapter: number;
  bookBeats: BookBeats | null;
  beatIndex: number;
}): void {
  const { enabled, bookId, chapter, bookBeats, beatIndex } = params;

  useEffect(() => {
    if (!enabled || typeof window === 'undefined' || isSaveDataOrCellular()) return;

    let cancelled = false;
    const run = () => {
      if (cancelled || document.hidden) return;
      const idx = BIBLE_BOOKS_66.findIndex((b) => b.id === bookId);
      if (idx < 0) return;
      const curBook = BIBLE_BOOKS_66[idx];
      const hasNextInBook = chapter < curBook.chapters;
      const nextBook = hasNextInBook ? curBook : BIBLE_BOOKS_66[idx + 1];
      if (!nextBook) return;
      const nextChapter = hasNextInBook ? chapter + 1 : 1;

      if (!hasNextInBook) {
        void loadBookBeats(nextBook.id);
      }
      void hasChapterScene(nextBook.id, nextChapter).then((exists) => {
        if (cancelled || !exists) return;
        void loadChapterSceneSpec(nextBook.id, nextChapter);
        void loadBookAssetCatalog(nextBook.id);
      });

      const chKey = `${nextBook.id}-${nextChapter}`;
      if (!warmedChapterAudio.has(chKey)) {
        warmedChapterAudio.add(chKey);
        const curBeats = bookBeats?.chapters[String(chapter)];
        const nextBeat = curBeats && beatIndex >= 0 ? curBeats[beatIndex + 1] : undefined;
        const nextPlace = nextBeat?.placeId ? BIBLE_LANDMARK_BY_ID.get(nextBeat.placeId) : null;
        if (nextPlace) {
          prefetchLocalDemTileZ4(nextPlace.lon, nextPlace.lat);
        } else {
          prefetchLocalDemTileZ4(nextBook.focusView[1], nextBook.focusView[0]);
        }
      }
    };

    const ric = (window as unknown as { requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number }).requestIdleCallback;
    if (typeof ric === 'function') {
      const id = ric(run, { timeout: 2600 });
      return () => {
        cancelled = true;
        (window as unknown as { cancelIdleCallback?: (n: number) => void }).cancelIdleCallback?.(id);
      };
    }
    const timer = window.setTimeout(run, 1500);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [enabled, bookId, chapter, bookBeats, beatIndex]);
}
