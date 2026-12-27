/**
 * 下一章空闲预取（D-326 第 4 条）：
 * 仅在页面可见、非省流、非蜂窝网络且停留 2.5 秒后静默预热下一章场景与首镜头前 3 个非人物资产，
 * 末章时改为预取下一卷经文分幕 JSON。
 */
import {
  hasChapterScene,
  loadBookAssetCatalog,
  loadChapterSceneSpec,
} from '../../data/assetLibrary/loadCatalog';
import { fetchPackJson, resolveAssetUrl } from '../../utils/assetUrl';
import { BIBLE_LANDMARK_BY_ID, warmFullBibleRoutes } from '../../data/bibleAllRoutes';
import { loadBookBeats } from '../../data/beats/loadBeats';
import { clampAssetTier, getDeviceQualityProfile } from './deviceQuality';

const PREFETCH_DELAY_MS = 2500;
const MAX_FOCUS_ASSETS = 3;

interface NavigatorWithConnection extends Navigator {
  connection?: {
    saveData?: boolean;
    type?: string;
    effectiveType?: string;
  };
}

function isPrefetchBlocked(): boolean {
  if (typeof window === 'undefined') return true;
  if (typeof document !== 'undefined' && document.hidden) return true;
  const conn = (navigator as NavigatorWithConnection).connection;
  return Boolean(
    conn?.saveData ||
      conn?.type === 'cellular' ||
      conn?.effectiveType === '2g' ||
      conn?.effectiveType === 'slow-2g',
  );
}

export function scheduleNextChapterPrefetch(
  bookId: string,
  chapter: number,
  totalChapters: number,
  nextBookId?: string,
): () => void {
  if (isPrefetchBlocked()) return () => {};

  let cancelled = false;
  let timer = 0;

  const startPrefetch = () => {
    if (cancelled || isPrefetchBlocked()) return;
    const map = (window as { __seebibleMap?: { loaded?: () => boolean; once?: (ev: string, fn: () => void) => void } }).__seebibleMap;
    if (map && typeof map.loaded === 'function' && !map.loaded() && typeof map.once === 'function') {
      map.once('idle', () => {
        if (!cancelled) timer = window.setTimeout(run, 400);
      });
      return;
    }
    void run();
  };

  const run = async () => {
    if (cancelled || isPrefetchBlocked()) return;
    if (chapter < totalChapters) {
      const nextChapter = chapter + 1;
      void Promise.all([loadBookBeats(bookId).catch(() => null), warmFullBibleRoutes()]).then(
        ([beats]) => {
          if (cancelled || isPrefetchBlocked()) return;
          const placeId = beats?.chapters?.[String(nextChapter)]?.[0]?.placeId;
          const lm = placeId ? BIBLE_LANDMARK_BY_ID.get(placeId) : null;
          if (!lm) return;
          const x = Math.floor(((lm.lon + 180) / 360) * 16);
          const latRad = (lm.lat * Math.PI) / 180;
          const y = Math.floor(
            ((1 - Math.log(Math.tan(latRad) + 1 / Math.cos(latRad)) / Math.PI) / 2) * 16,
          );
          if (x >= 7 && x <= 12 && y >= 4 && y <= 8) {
            void fetch(resolveAssetUrl(`/dem-tiles/4/${x}/${y}.webp`), {
              priority: 'low',
            } as RequestInit).catch(() => {});
          }
        },
      );
      const exists = await hasChapterScene(bookId, nextChapter).catch(() => false);
      if (cancelled || !exists) return;

      const [spec, catalog] = await Promise.all([
        loadChapterSceneSpec(bookId, nextChapter),
        loadBookAssetCatalog(bookId).catch(() => null),
      ]);
      if (cancelled || !spec || !catalog) return;

      const focusIds = spec.shots?.[0]?.focus ?? [];
      const elementById = new Map(spec.elements.map((el) => [el.id, el]));
      const tier = clampAssetTier('near', getDeviceQualityProfile().maxTier);
      const warmed = new Set<string>();

      for (const id of focusIds) {
        if (warmed.size >= MAX_FOCUS_ASSETS || cancelled) break;
        const el = elementById.get(id);
        if (!el) continue;
        const assetId = catalog.assets[el.asset] ? el.asset : catalog.aliases?.[el.asset];
        if (!assetId || warmed.has(assetId)) continue;
        const asset = catalog.assets[assetId];
        if (!asset || asset.kind === 'person') continue;
        const file = asset.tiers[tier] ?? asset.tiers.near ?? asset.tiers.mid;
        if (!file?.url) continue;
        warmed.add(assetId);
        void fetch(resolveAssetUrl(file.url), { priority: 'low' } as RequestInit).catch(() => {});
      }
    } else if (chapter === totalChapters && nextBookId) {
      void fetchPackJson(`/data/beats/${nextBookId}.json`).catch(() => {});
    }
  };

  timer = window.setTimeout(startPrefetch, PREFETCH_DELAY_MS);

  return () => {
    cancelled = true;
    window.clearTimeout(timer);
  };
}
