/**
 * 按章异步加载精细场景（public/data/scenes/<book>/<ch>.json + 分卷资产目录）并挂载到主地图。
 * 当某章没有精细场景或仅包含人物（地图不立人物像）时自动保持未激活，由现有 castManifest 兜底。
 */
import { useEffect, useRef, useState } from 'preact/hooks';
import type { MutableRef } from 'preact/hooks';
import {
  hasChapterScene,
  loadBookAssetCatalog,
  loadChapterSceneSpec,
} from '../../data/assetLibrary/loadCatalog';
import { BIBLE_BOOKS_66 } from '../../data/bibleBooks66';
import type { SeamlessAtlasEngine } from '../../engine/SeamlessAtlasEngine';
import { isInsideLiving3DCity, type CastPlace } from './seamlessHelpers';
import { mapDioramasOn } from '../../engine/seamless/museumFocusState';
import type { SeamlessTabId } from './SeamlessJourneyDock';

export function useChapterSceneLoader(params: {
  engineRef: MutableRef<SeamlessAtlasEngine | null>;
  activeTab: SeamlessTabId;
  bookId: string;
  chapter: number;
  currentVerse: number;
  castPlace: CastPlace | null;
  hasStageCartridgeActive: boolean;
  isGenesisPreFlood: boolean;
}): boolean {
  const {
    engineRef,
    activeTab,
    bookId,
    chapter,
    currentVerse,
    castPlace,
    hasStageCartridgeActive,
    isGenesisPreFlood,
  } = params;

  const canUse =
    mapDioramasOn() &&
    activeTab === 'read' &&
    !hasStageCartridgeActive &&
    !isGenesisPreFlood &&
    Boolean(castPlace) &&
    !isInsideLiving3DCity(castPlace);
  const targetKey = canUse && castPlace ? `${bookId}:${chapter}:${castPlace.id}` : null;
  const [mountedKey, setMountedKey] = useState<string | null>(null);
  const verseRef = useRef(currentVerse);
  verseRef.current = currentVerse;

  useEffect(() => {
    if (!canUse || !castPlace || !targetKey) {
      setMountedKey(null);
      return;
    }

    let cancelled = false;
    let mountedHere = false;
    let retryTimer: number | null = null;

    void (async () => {
      const exists = await hasChapterScene(bookId, chapter);
      if (cancelled || !exists) return;

      const [spec, catalog, mod] = await Promise.all([
        loadChapterSceneSpec(bookId, chapter),
        loadBookAssetCatalog(bookId),
        import('../../engine/scene/ChapterSceneMapStage'),
      ]);
      if (cancelled || !spec) return;

      const tryMount = () => {
        if (cancelled) return;
        const engine = engineRef.current;
        if (!engine) {
          retryTimer = window.setTimeout(tryMount, 400);
          return;
        }
        const status = engine.mountCustomStage(({ env, sunColor, hemiSky, hemiGround, renderer }) =>
          mod.buildChapterSceneStage({
            spec,
            catalog,
            lat: castPlace.lat,
            lon: castPlace.lon,
            env,
            sunColor,
            hemiSky,
            hemiGround,
            initialVerse: verseRef.current,
            renderer,
            clearKm: castPlace.clearKm,
          }),
        );
        if (status === 'mounted') {
          mountedHere = true;
          setMountedKey(targetKey);
        } else if (status === 'not_ready') {
          retryTimer = window.setTimeout(tryMount, 600);
        }
      };

      tryMount();
    })();

    return () => {
      cancelled = true;
      if (retryTimer !== null) window.clearTimeout(retryTimer);
      if (mountedHere) {
        engineRef.current?.unmountStage();
      }
    };
  }, [canUse, targetKey, bookId, chapter, castPlace?.lat, castPlace?.lon, castPlace?.clearKm]);

  const active = Boolean(targetKey && mountedKey === targetKey);
  useEffect(() => {
    if (active) {
      engineRef.current?.setStageFocusVerse(currentVerse);
    }
  }, [active, currentVerse]);

  useEffect(() => {
    if (activeTab !== 'read' || !mapDioramasOn()) return;
    const idx = BIBLE_BOOKS_66.findIndex((b) => b.id === bookId);
    if (idx < 0) return;
    const bookSpec = BIBLE_BOOKS_66[idx];
    const nextBookId = BIBLE_BOOKS_66[idx + 1]?.id;

    let cancelled = false;
    let cancelPrefetch: (() => void) | undefined;
    const conn = (navigator as Navigator & { connection?: { saveData?: boolean; type?: string; effectiveType?: string } }).connection;
    if (document.hidden || conn?.saveData || conn?.type === 'cellular' || conn?.effectiveType === '2g' || conn?.effectiveType === 'slow-2g') {
      return;
    }

    const loadPrefetch = () => {
      if (cancelled || document.hidden) return;
      void import('../../engine/scene/nextChapterPrefetch').then((mod) => {
        if (cancelled) return;
        cancelPrefetch = mod.scheduleNextChapterPrefetch(
          bookId,
          chapter,
          bookSpec.chapters,
          nextBookId,
        );
      });
    };

    const delayTimer = window.setTimeout(() => {
      if (cancelled) return;
      const map = (window as { __seebibleMap?: { loaded?: () => boolean; once?: (ev: string, cb: () => void) => void } }).__seebibleMap;
      if (map && typeof map.loaded === 'function' && !map.loaded() && typeof map.once === 'function') {
        map.once('idle', loadPrefetch);
      } else {
        loadPrefetch();
      }
    }, 2500);

    return () => {
      cancelled = true;
      window.clearTimeout(delayTimer);
      cancelPrefetch?.();
    };
  }, [activeTab, bookId, chapter]);

  return active;
}
