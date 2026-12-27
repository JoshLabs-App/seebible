/**
 * SeamlessAtlasView 舞台导演运镜与卡带/布景同步 Hooks
 * （严格保留创 1/2 drift: playbackRef.current.playing 与 wasPlayingRef 守卫）
 */

import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import type { MutableRef } from 'preact/hooks';
import {
  getStageCartridge,
  hasStageCartridge,
  loadStageCartridge,
} from '../../cartridges/stageRegistry';
import type { ChapterCartridge, StageManifest } from '../../cartridges/types';
import type { BookChapterRoute } from '../../data/beats/bookRoute';
import type { BookBeats, SceneBeat } from '../../data/beats/types';
import { BIBLE_LANDMARK_BY_ID, type BibleLandmarkSpec } from '../../data/bibleAllRoutes';
import type { BibleBookSpec } from '../../data/bibleBooks66';
import {
  getEdenMapCameraForVerse,
  getFallMapCameraForVerse,
  PRE_FLOOD_STAGE,
} from '../../data/edenChapterSpec';
import { DEFAULT_STAGE_SPAN_KM, zoomForGroundSpanKm } from '../../data/scaleRulerSpec';
import type { SeamlessAtlasEngine } from '../../engine/SeamlessAtlasEngine';
import type { AskBibleVerseRow } from '../../utils/askbibleBridge';
import { mapDioramasOn } from '../../engine/seamless/museumFocusState';
import { detectFirstLandmarkInVerses } from './seamlessHelpers';
import type { SeamlessTabId } from './SeamlessJourneyDock';

export interface DirectorPlaybackRef {
  playing: boolean;
  spanSeconds: (from: number, to: number) => number | null;
  spanProgress?: (from: number, to: number) => number | null;
}

/** 精品舞台也是搭在地图里的小场景：总开关关着时这几章和其它章一样走「飞到本章地点看图片」 */
const stageCartridgeOn = (bookId: string, chapter: number): boolean =>
  mapDioramasOn() && hasStageCartridge(bookId, chapter);

export function useStageCartridgeLoader(bookId: string, chapter: number): ChapterCartridge | null {
  const [stageCartridge, setStageCartridge] = useState<ChapterCartridge | null>(() =>
    stageCartridgeOn(bookId, chapter) ? getStageCartridge(bookId, chapter) : null,
  );
  useEffect(() => {
    const cached = stageCartridgeOn(bookId, chapter) ? getStageCartridge(bookId, chapter) : null;
    setStageCartridge(cached);
    if (cached || !stageCartridgeOn(bookId, chapter)) return;
    let cancelled = false;
    void loadStageCartridge(bookId, chapter).then((loaded) => {
      if (!cancelled) setStageCartridge(loaded);
    });
    return () => {
      cancelled = true;
    };
  }, [bookId, chapter]);
  return stageCartridge;
}

export function useSeamlessDirector(params: {
  engineRef: MutableRef<SeamlessAtlasEngine | null>;
  /** 引擎首帧就绪：引擎是异步初始化的，stage 挂载 effect 必须等它就绪后再跑 */
  engineReady?: boolean;
  playbackRef: MutableRef<DirectorPlaybackRef>;
  isPlaying: boolean;
  activeTab: SeamlessTabId;
  book: BibleBookSpec;
  chapter: number;
  currentVerse: number;
  verses: AskBibleVerseRow[] | null;
  directing: boolean;
  isGenesisCh1Read: boolean;
  showCreationSpace?: boolean;
  isGenesisCh2Read: boolean;
  isGenesisCh3Read: boolean;
  isPreFloodRead: boolean;
  stageCartridge: ChapterCartridge | null;
  castManifest: StageManifest | null;
  chapterSceneActive?: boolean;
  /** 本卷走按章运镜（D-539）：镜头交给 ChapterShotLayer，这里只管资料卡跟着分幕换 */
  chapterShots?: boolean;
  currentBeat: SceneBeat | null;
  beatIndex: number;
  beatsReady: boolean;
  bookBeats: BookBeats | null;
  bookChapterRoute: BookChapterRoute | null;
  lastPlaceRef: MutableRef<string | null>;
  lastZoomRef: MutableRef<number | null>;
  arrivedPlaceRef: MutableRef<string | null>;
  setSelectedLandmark: (lm: BibleLandmarkSpec | null) => void;
  setActiveStageCartridge: (c: ChapterCartridge | null) => void;
  setActiveActIndex: (idx: number) => void;
  setJourneyDestId: (id: string | null) => void;
}): void {
  const {
    engineRef,
    engineReady = false,
    playbackRef,
    isPlaying,
    activeTab,
    book,
    chapter,
    currentVerse,
    verses,
    directing,
    isGenesisCh1Read,
    showCreationSpace = false,
    isGenesisCh2Read,
    isGenesisCh3Read,
    isPreFloodRead,
    stageCartridge,
    castManifest,
    chapterSceneActive = false,
    chapterShots = false,
    currentBeat,
    beatIndex,
    beatsReady,
    bookBeats,
    bookChapterRoute,
    lastPlaceRef,
    lastZoomRef,
    arrivedPlaceRef,
    setSelectedLandmark,
    setActiveStageCartridge,
    setActiveActIndex,
    setJourneyDestId,
  } = params;

  const journeyTimerRef = useRef<number | null>(null);
  const directRunRef = useRef(0);
  const onArriveRef = useRef<(() => void) | null>(null);
  const stageMountedRef = useRef(false);
  const mountedCartridgeRef = useRef<unknown>(null);
  const wasDirectingRef = useRef(directing);
  const castMountedRef = useRef(false);
  const castZoomRef = useRef<number | null>(null);
  castZoomRef.current = castManifest?.zoom ?? null;
  const runnerRef = useRef<typeof import('../../engine/seamless/voyageBeatRunner') | null>(null);
  const [journeysReady, setJourneysReady] = useState(false);

  useEffect(() => {
    let cancelled = false;
    void import('../../engine/seamless/voyageBeatRunner').then((mod) =>
      mod.warmJourneyData().then(() => {
        if (cancelled) return;
        runnerRef.current = mod;
        setJourneysReady(true);
      }),
    );
    return () => {
      cancelled = true;
    };
  }, []);

  const stageActIndex = useMemo(() => {
    if (!stageCartridge || stageCartridge.acts.length === 0) return -1;
    const acts = stageCartridge.acts;
    const maxEnd = Math.max(...acts.map((a) => a.endVerse));
    const totalVerses = verses?.length ?? 0;
    if (maxEnd <= 8 && totalVerses > 10) {
      return Math.min(acts.length - 1, Math.max(0, Math.floor(((currentVerse - 1) / totalVerses) * acts.length)));
    }
    return Math.max(0, acts.findIndex((a) => currentVerse >= a.startVerse && currentVerse <= a.endVerse));
  }, [stageCartridge, currentVerse, verses]);

  useEffect(() => {
    const engine = engineRef.current;
    if (!engine) return;
    if (!stageCartridge?.stage || activeTab !== 'read') {
      if (stageMountedRef.current) {
        stageMountedRef.current = false;
        mountedCartridgeRef.current = null;
        engine.unmountStage();
        setActiveStageCartridge(null);
      }
      return;
    }
    const act = stageCartridge.acts[stageActIndex];
    // 换章换了舞台卡：必须重新搭台并重新取景，不能沿用上一章的台子只换幕
    if (!stageMountedRef.current || mountedCartridgeRef.current !== stageCartridge) {
      stageMountedRef.current = true;
      mountedCartridgeRef.current = stageCartridge;
      setActiveStageCartridge(stageCartridge);
      engine.mountStage(stageCartridge.stage, act, directing);
    } else if (act && directing) {
      engine.applyStageAct(act, !wasDirectingRef.current);
    }
    wasDirectingRef.current = directing;
    setActiveActIndex(stageActIndex);
  }, [stageCartridge, stageActIndex, activeTab, directing, engineReady]);

  // 创世记第 1–2 章原生态大地舞台运镜
  useEffect(() => {
    const engine = engineRef.current;
    if (!engine) return;
    if (!isGenesisCh1Read && !isGenesisCh2Read && !isGenesisCh3Read && !isPreFloodRead) {
      engine.setCreationPrimevalPhase('off');
      return;
    }
    if (!mapDioramasOn() && !isGenesisCh1Read) {
      // 创 2–7 由 EarlyGenesisPicture 铺整幅画，地图不搭园子也不运镜
      engine.setCreationPrimevalPhase('off');
      lastPlaceRef.current = null;
      return;
    }
    if (isGenesisCh3Read) {
      // 创 3：同一片示意园子，按节换人物造型
      const cam = getFallMapCameraForVerse(currentVerse);
      engine.setCreationPrimevalPhase(cam.phase);
      if (!directing) return;
      const camKey = `@gen3:${cam.phase}`;
      if (lastPlaceRef.current !== camKey) {
        lastPlaceRef.current = camKey;
        setSelectedLandmark(null);
        engine.flyThenDrift(cam.lat, cam.lon, cam.zoom, cam.pitch, {
          bearing: cam.bearing,
          instant: false,
          durationMs: 4600,
          speed: 0.32,
          curve: 0.96,
          drift: true,
        });
      }
      return;
    }
    if (isPreFloodRead) {
      // 创 4–7：地点不可考，园外空地作中性舞台；人物与物件由台前布景摆出
      engine.setCreationPrimevalPhase('eden_outside');
      if (!directing) return;
      const zoom = castManifest?.zoom ?? zoomForGroundSpanKm(DEFAULT_STAGE_SPAN_KM, PRE_FLOOD_STAGE.lat);
      const camKey = `@preflood:${zoom}`;
      if (lastPlaceRef.current !== camKey) {
        lastPlaceRef.current = camKey;
        setSelectedLandmark(null);
        engine.flyThenDrift(PRE_FLOOD_STAGE.lat, PRE_FLOOD_STAGE.lon, zoom, 54, {
          speed: 0.7,
          drift: playbackRef.current.playing,
        });
      }
      return;
    }
    if (isGenesisCh2Read) {
      const cam = getEdenMapCameraForVerse(currentVerse);
      engine.setCreationPrimevalPhase(cam.phase);
      if (!directing) return;
      const camKey = `@gen2:${cam.phase}`;
      if (lastPlaceRef.current !== camKey) {
        lastPlaceRef.current = camKey;
        setSelectedLandmark(null);
        engine.flyThenDrift(cam.lat, cam.lon, cam.zoom, cam.pitch, {
          bearing: cam.bearing,
          instant: false,
          durationMs: 4600,
          speed: 0.32,
          curve: 0.96,
          drift: true,
        });
      }
      return;
    }
    if (isGenesisCh1Read) {
      engine.setCreationPrimevalPhase('off');
      if (!showCreationSpace && directing && bookChapterRoute) {
        const camKey = '@gen1-overview';
        if (lastPlaceRef.current !== camKey) {
          const isColdMount = lastPlaceRef.current === null;
          lastPlaceRef.current = camKey;
          setSelectedLandmark(null);
          engine.flyToBookRouteOverview(isColdMount);
        }
      }
      return;
    }
  }, [
    isGenesisCh1Read,
    showCreationSpace,
    isGenesisCh2Read,
    isGenesisCh3Read,
    isPreFloodRead,
    currentVerse,
    directing,
    bookChapterRoute,
    castManifest?.zoom,
  ]);

  useEffect(() => {
    if (journeyTimerRef.current !== null) {
      window.clearTimeout(journeyTimerRef.current);
      journeyTimerRef.current = null;
    }
    const runId = ++directRunRef.current;
    const engine = engineRef.current;
    if (
      !engine ||
      !directing ||
      stageCartridge?.stage ||
      (stageCartridgeOn(book.id, chapter) && !stageCartridge) ||
      isGenesisCh1Read ||
      isGenesisCh2Read ||
      isGenesisCh3Read ||
      isPreFloodRead
    ) {
      return;
    }

    if (chapterShots) {
      engine.stopRouteVoyage();
      const lm = currentBeat?.placeId ? BIBLE_LANDMARK_BY_ID.get(currentBeat.placeId) ?? null : null;
      lastPlaceRef.current = lm ? lm.id : '@shot';
      setSelectedLandmark(lm);
      return;
    }

    if (currentBeat) {
      if (!journeysReady || !runnerRef.current) return;
      runnerRef.current.directCurrentBeat({
        engine, book, chapter, beatIndex, beat: currentBeat, bookChapterRoute,
        castZoom: castZoomRef.current, runId, directRunRef, journeyTimerRef, onArriveRef,
        lastPlaceRef, lastZoomRef, arrivedPlaceRef, playbackRef,
        setSelectedLandmark, setJourneyDestId,
      });
      return;
    }

    if (!beatsReady || bookBeats || !verses) return;
    const lm = detectFirstLandmarkInVerses(verses);
    const key = lm ? lm.id : '@book';
    if (lastPlaceRef.current === key) return;
    lastPlaceRef.current = key;
    setSelectedLandmark(lm);
    if (lm) {
      engine.flyThenDrift(lm.lat, lm.lon, zoomForGroundSpanKm(DEFAULT_STAGE_SPAN_KM, lm.lat), 54, {
        speed: 0.8,
        approach: true,
        drift: playbackRef.current.playing,
      });
    } else {
      const [lat, lon, cosmicLevel] = book.focusView;
      const zoom = Math.max(4.8, Math.min(9.2, 9.6 - cosmicLevel * 2.1));
      engine.flyThenDrift(lat, lon, zoom, 42, {
        speed: 0.8,
        drift: playbackRef.current.playing,
      });
    }
  }, [book.id, chapter, beatIndex, currentBeat, beatsReady, journeysReady, bookBeats, verses, directing, stageCartridge, chapterShots]);

  useEffect(() => {
    const engine = engineRef.current;
    if (!engine || stageCartridge?.stage) return;
    if (chapterSceneActive) {
      castMountedRef.current = false;
      return;
    }
    if (activeTab !== 'read' || !castManifest) {
      if (castMountedRef.current) {
        castMountedRef.current = false;
        engine.setCastStage(null);
      }
      return;
    }
    let timer: number | null = null;
    const mount = () => {
      if (engineRef.current?.setCastStage(castManifest)) castMountedRef.current = true;
      else timer = window.setTimeout(mount, 600);
    };
    mount();
    return () => {
      if (timer !== null) window.clearTimeout(timer);
    };
  }, [activeTab, castManifest, stageCartridge, chapterSceneActive]);

  // 暂停时不再缓慢环绕（静止即不渲染，省电）；重新播放时接着环绕（首次挂载未播放时绝不打断进场飞镜！）
  const wasPlayingRef = useRef<boolean>(isPlaying);
  useEffect(() => {
    const wasPlaying = wasPlayingRef.current;
    wasPlayingRef.current = isPlaying;
    const engine = engineRef.current;
    if (!engine || !directing || chapterShots) return;
    // 船正在走（航行分幕）：开始朗读时镜头接着跟船，不改成原地环绕
    if (isPlaying) { if (!engine.resumeRouteVoyageCamera()) engine.driftBearing(); }
    else if (wasPlaying) engine.stopDirectedMotion();
  }, [isPlaying]);

  useEffect(() => {
    return () => {
      if (journeyTimerRef.current !== null) window.clearTimeout(journeyTimerRef.current);
    };
  }, []);
}
