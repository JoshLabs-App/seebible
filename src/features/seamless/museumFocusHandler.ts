import type { Museum3DFocusRequest } from '../../data/archaeology/museumSiteCameras';
import { setReadingChapter } from '../../engine/seamless/readingChapter';
import { BIBLE_LANDMARK_BY_ID, warmFullBibleRoutes, type BibleEraId, type BibleLandmarkSpec } from '../../data/bibleAllRoutes';
import type { SeamlessTabId } from './SeamlessJourneyDock';

/**
 * 「点博物馆展品 => 3D 实景聚焦」的动作。
 *
 * 从 SeamlessAtlasView 里独立出来有两个原因：
 * 1. 该文件已逼近 800 行上限（架构门禁 check-boundaries 会拦）；
 * 2. 这是一段完整的编排逻辑，单独成文件比夹在 View 的一堆 use* 之间更可读。
 *
 * 依赖全部通过参数传入，不反向依赖 View。
 */

/** 原来按三维建筑细节推到 16 级；现在现场是图片，推太近只剩空地形（D-518） */
const PICTURE_ZOOM_MAX = 13.4;

export interface MuseumFocusDeps {
  engineRef: { current: {
    setEraFilter(era: BibleEraId | 'all'): void;
    setViewportOccluded(v: boolean): void;
    stopDirectedMotion(): void;
    flyToLatLon(
      lat: number,
      lon: number,
      zoom?: number,
      pitch?: number,
      options?: { bearing?: number; duration?: number; curve?: number },
    ): void;
  } | null };
  /** 置真后，切回旅程页那一次不把镜头拉去本章路线 */
  skipInitialJourneyFlyRef: { current: boolean };
  museumFocusActiveRef: { current: boolean };
  clearMuseumQueryParam: () => void;
  setMuseumFocus: (v: Museum3DFocusRequest | null) => void;
  setMuseumCityId: (v: string) => void;
  setActiveEra: (v: BibleEraId | 'all') => void;
  setBookId: (v: string) => void;
  setChapter: (v: number) => void;
  setSelectedLandmark: (v: BibleLandmarkSpec | null) => void;
  setSelectedRouteId: (v: string | null) => void;
  setScriptureOpen: (v: boolean) => void;
  setJourneyViewMode: (v: 'showcase' | 'atlas') => void;
  setTakenOver: (v: boolean) => void;
  setActiveTab: (v: SeamlessTabId) => void;
}

export function createMuseumFocusHandler(deps: MuseumFocusDeps) {
  return (req: Museum3DFocusRequest): void => {
    deps.museumFocusActiveRef.current = true;
    deps.clearMuseumQueryParam();
    deps.setMuseumFocus(req);
    deps.setMuseumCityId(req.cityId);
    deps.setActiveEra(req.eraId);
    deps.engineRef.current?.setEraFilter(req.eraId);
    if (req.bookId && req.chapter) {
      deps.setBookId(req.bookId);
      deps.setChapter(req.chapter);
      setReadingChapter(req.bookId, req.chapter);
    }
    deps.setSelectedLandmark(null);
    deps.setSelectedRouteId(null);
    deps.setScriptureOpen(false);
    deps.setJourneyViewMode('atlas');
    deps.setTakenOver(true);
    deps.setActiveTab('journey');
    deps.engineRef.current?.setViewportOccluded(false);
    deps.engineRef.current?.stopDirectedMotion();
    deps.engineRef.current?.flyToLatLon(req.lat, req.lon, Math.min(req.zoom, PICTURE_ZOOM_MAX), req.pitch, {
      bearing: req.bearing,
      duration: 1100,
      curve: 1.32,
    });
  };
}

/** 博物馆场景「去地图看」（D-524）：飞到那个地点并打开它的资料卡，正在读的书卷与章不动 */
export function createLandmarkShowHandler(deps: MuseumFocusDeps) {
  return (landmarkId: string): void => {
    void warmFullBibleRoutes().then(() => {
      const lm = BIBLE_LANDMARK_BY_ID.get(landmarkId);
      if (!lm) return;
      deps.museumFocusActiveRef.current = false;
      deps.skipInitialJourneyFlyRef.current = true;
      deps.clearMuseumQueryParam();
      deps.setMuseumFocus(null);
      deps.setActiveEra(lm.eraIds[0]);
      deps.engineRef.current?.setEraFilter(lm.eraIds[0]);
      deps.setSelectedRouteId(null);
      deps.setScriptureOpen(false);
      deps.setJourneyViewMode('atlas');
      deps.setTakenOver(true);
      deps.setSelectedLandmark(lm);
      deps.setActiveTab('journey');
      deps.engineRef.current?.setViewportOccluded(false);
      deps.engineRef.current?.stopDirectedMotion();
      deps.engineRef.current?.flyToLatLon(lm.lat, lm.lon, 12.6, 56);
    });
  };
}
