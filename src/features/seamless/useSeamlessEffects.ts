/**
 * SeamlessAtlasView 副作用 Hooks：引擎初始化、书卷经文加载、地图路线与声景联动
 */

import { map3dModelsOn } from '../../engine/seamless/museumFocusState';
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import type { RefObject } from 'preact';
import type { MutableRef } from 'preact/hooks';
import { markOutsideTapHandled } from '../../hooks/useDismissOnOutsideTap';
import type { MuseumMapPick } from '../../data/archaeology/museumMapPick';
import { getReadingChapter } from '../../engine/seamless/readingChapter';
import { embedRouteCamera, getEmbedRouteView } from './embedRouteView';
import type { BookChapterRoute } from '../../data/beats/bookRoute';
import { GEN1_INLINE_BOOK_BEATS } from '../../data/beats/gen1InlineBeats';
import { loadBookBeats } from '../../data/beats/loadBeats';
import type { BookBeats, SceneBeat, SceneItem } from '../../data/beats/types';
import {
  BIBLE_LANDMARK_BY_ID,
  onBibleRoutesReady,
  warmFullBibleRoutes,
  type BibleEraId,
  type BibleLandmarkSpec,
  type BibleRouteSpec,
} from '../../data/bibleAllRoutes';
import type { BibleBookSpec } from '../../data/bibleBooks66';
import type { SeamlessViewSnapshot } from '../../data/readingPlan';
import type { WorldCivilizationSpot } from '../../data/worldCivilizations';
import {
  SEAMLESS_QUICK_TARGETS,
  SeamlessAtlasEngine,
  type SeamlessBasemapStyle,
  type SeamlessCameraTelemetry,
} from '../../engine/SeamlessAtlasEngine';
import { warmMaplibreWorkerBlobUrl } from '../../engine/seamless/typesAndTargets';
import { computed } from '@preact/signals';
import { cosmicScaleLevel, pendingSeamlessZoom } from '../../state/worldSignals';

/** 镜头是否已在太空段（只在跨过门槛时变，不随每一级层级变化重画） */
const inDeepSpaceSignal = computed(() => cosmicScaleLevel.value >= 1.24);
import { fetchAskBibleChapterVerses, findBookSpec, type AskBibleVerseRow } from '../../utils/askbibleBridge';
import { triggerHaptic } from '../../utils/nativeBridge';
import { postStageToneAfterFirstFrame } from '../../utils/bootCurtain';
import type { SeamlessTabId } from './SeamlessJourneyDock';

/** 短路径落地：'pending' = 还在解析（地图先不启动）；地标 = 开图就落在这里；null = 没有短路径或没解析出地标 */
export type ShortPathLanding = 'pending' | BibleLandmarkSpec | null;
/** 嵌入页按地点打开（D-542）：窗口小，开图拉远一些，读者先看见地点在哪一带 */
const LANDING_WIDE_ZOOM = 10.4;

export type ReadPick =
  | { kind: 'landmark'; landmark: BibleLandmarkSpec }
  | { kind: 'route'; route: BibleRouteSpec };

export function useSeamlessEngineMount(params: {
  containerRef: RefObject<HTMLDivElement>;
  engineRef: MutableRef<SeamlessAtlasEngine | null>;
  initialTargetId?: string;
  /** 嵌入页按地点打开：开图用拉远的镜头 */
  landingWide?: boolean;
  shortPathLanding: ShortPathLanding;
  hasDeepLinkOverride: boolean;
  deepLinkCamera: SeamlessViewSnapshot['camera'] | null;
  initialShowcaseCamera?: SeamlessViewSnapshot['camera'] | null;
  initialShowcaseClean?: boolean;
  savedView: SeamlessViewSnapshot | null;
  activeEra: BibleEraId | 'all';
  basemapStyle: SeamlessBasemapStyle;
  onEnterDeepSpace?: () => void;
  setExitingToSpace: (v: boolean) => void;
  setSelectedLandmark: (lm: BibleLandmarkSpec | null) => void;
  setActiveTab: (updater: SeamlessTabId | ((prev: SeamlessTabId) => SeamlessTabId)) => void;
  setTelemetry: (next: SeamlessCameraTelemetry) => void;
  setTakenOver: (v: boolean) => void;
  setChapter: (ch: number) => void;
  setSelectedCiv?: (civ: WorldCivilizationSpot | null) => void;
  skipInitialJourneyFlyRef?: MutableRef<boolean>;
  /** 读经页时就地显示所点的地名 / 路线并返回 true；不在读经页返回 false */
  onPickInRead: (pick: ReadPick | null) => boolean;
  /** 3D 城里点中有博物馆展品的建筑 / 地标（D-382） */
  onPickMuseum?: (pick: MuseumMapPick) => void;
}): void {
  const {
    onPickInRead,
    onPickMuseum,
    containerRef,
    engineRef,
    initialTargetId,
    shortPathLanding,
    deepLinkCamera,
    initialShowcaseCamera,
    initialShowcaseClean,
    savedView,
    activeEra,
    basemapStyle,
    onEnterDeepSpace,
    setExitingToSpace,
    setSelectedLandmark,
    setActiveTab,
    setTelemetry,
    setTakenOver,
    setChapter,
    setSelectedCiv,
    skipInitialJourneyFlyRef,
  } = params;

  useEffect(() => {
    const el = containerRef.current;
    if (!el || shortPathLanding === 'pending') return;
    const pendingZoom = pendingSeamlessZoom.value;
    if (pendingZoom) pendingSeamlessZoom.value = null;
    if (pendingZoom && !pendingZoom.resumeFocus && skipInitialJourneyFlyRef) {
      skipInitialJourneyFlyRef.current = true;
    }
    const quickTarget = initialTargetId
      ? SEAMLESS_QUICK_TARGETS.find((t) => t.id === initialTargetId)
      : undefined;
    const resolvedInitialCamera =
      pendingZoom && !pendingZoom.resumeFocus
        ? {
            lat: savedView?.camera?.lat ?? 32.35,
            lon: savedView?.camera?.lon ?? 35.42,
            zoom: pendingZoom.zoom,
            pitch: pendingZoom.pitch,
            bearing: 0,
          }
        : quickTarget
          ? {
              lat: quickTarget.lat,
              lon: quickTarget.lon,
              zoom: quickTarget.zoom,
              pitch: quickTarget.pitch,
              bearing: quickTarget.bearing,
            }
          : shortPathLanding
            ? { lat: shortPathLanding.lat, lon: shortPathLanding.lon, zoom: params.landingWide ? LANDING_WIDE_ZOOM : 12.6, pitch: params.landingWide ? 44 : 56, bearing: 0 }
            : embedRouteCamera() ?? deepLinkCamera ?? initialShowcaseCamera ?? savedView?.camera ?? null; // 嵌入页按路线取景（D-548）直接在整条路线上方开图
    const triggerDeepSpaceHandoff = () => {
      if (!onEnterDeepSpace) return;
      triggerHaptic('light');
      setExitingToSpace(true);
      setTimeout(() => onEnterDeepSpace(), 320);
    };
    let disposed = false;
    let engine: SeamlessAtlasEngine | null = null;
    // 最近一次点中地标点 / 文明点 / 人物立牌的时刻：这些比建筑展品优先；路线细线在城里近景让位给建筑（D-382）
    let pointPickAt = -1;
    void warmMaplibreWorkerBlobUrl().then(() => {
      if (disposed) return;
      engine = new SeamlessAtlasEngine(
        el,
        {
          // 读经页点地名 / 路线：就地弹资料卡，不再把人踢到旅程页（JOSHUA 2026-12-05）
          onSelectLandmark: (landmark) => {
            pointPickAt = performance.now();
            triggerHaptic('selection');
            if (landmark) markOutsideTapHandled();
            setSelectedCiv?.(null);
            if (onPickInRead(landmark ? { kind: 'landmark', landmark } : null)) return;
            setSelectedLandmark(landmark);
          },
          onSelectRoute: (route) => {
            if (route) {
              triggerHaptic('selection');
              markOutsideTapHandled();
              setSelectedCiv?.(null);
            }
            onPickInRead(route ? { kind: 'route', route } : null);
          },
          onSelectCivilization: (civ) => {
            pointPickAt = performance.now();
            triggerHaptic('selection');
            if (civ) markOutsideTapHandled();
            onPickInRead(null);
            setSelectedCiv?.(civ);
          },
          onTelemetry: setTelemetry,
          onEnterDeepSpace: triggerDeepSpaceHandoff,
          onUserGesture: () => setTakenOver(true),
          onMapTap: (lat, lon, zoom) => {
            // 点的是三维建筑；建筑不画时点空地不该弹展品，展馆从地名卡进（D-518）
            if (!onPickMuseum || !map3dModelsOn() || zoom < 12.8) return;
            const stamp = performance.now();
            // 点选表与机位表单独成小包，点地图时才加载；地标点的图层点击在本回调之后触发，被它接手了就不弹展品
            void import('../../data/archaeology/museumMapPick').then(({ pickMuseumCardAt }) => {
              if (pointPickAt >= stamp) return;
              const pick = pickMuseumCardAt(lat, lon, zoom, getReadingChapter());
              if (!pick) return;
              triggerHaptic('selection');
              markOutsideTapHandled();
              engineRef.current?.setSelectedRoute(null);
              onPickMuseum(pick);
            });
          },
          onSelectBookChapter: (pickedChapter) => {
            triggerHaptic('selection');
            setChapter(pickedChapter);
            setTakenOver(false);
            setActiveTab('read');
          },
        },
        {
          initialCamera: resolvedInitialCamera,
          initialEra: activeEra,
          initialBasemapStyle: basemapStyle,
          initialShowcaseClean,
        },
      );
      engineRef.current = engine;
      if (getEmbedRouteView()) engine.lockBottomInset(true); // 按路线取景（D-548）：整窗都是地图，开图镜头不被底部留白挤偏

      if (quickTarget?.landmarkId) {
        const lmId = quickTarget.landmarkId;
        setTimeout(() => {
          if (disposed) return;
          void warmFullBibleRoutes().then(() => {
            if (disposed) return;
            const spec = BIBLE_LANDMARK_BY_ID.get(lmId);
            if (spec) setSelectedLandmark(spec);
          });
        }, 280);
      }
    });
    return () => {
      disposed = true;
      engine?.dispose();
      engineRef.current = null;
    };
  }, [initialTargetId, shortPathLanding]);
}

/** 短路径解析完：落到地标就直接出资料卡（不等地图首帧）；什么都没解析出来就回首页精选 */
export function useShortPathLanding(params: {
  landing: ShortPathLanding;
  hasTarget: boolean;
  embedMode: boolean;
  /** 嵌入页网址带了 ?landmark=（D-542）或 ?route=（D-548）：照样落到那个地点 / 那条路线；认不出来就回到平常的读经地图 */
  embedLandmark: boolean;
  activeTab: SeamlessTabId;
  setActiveTab: (tab: SeamlessTabId) => void;
  skipInitialJourneyFlyRef: MutableRef<boolean>;
  setJourneyViewMode: (mode: 'showcase' | 'atlas') => void;
  setTakenOver: (v: boolean) => void;
  setReadPick: (pick: ReadPick | null) => void;
  setSelectedLandmark: (lm: BibleLandmarkSpec | null) => void;
}): void {
  const { landing, hasTarget, embedMode } = params;
  const wasPending = useRef(landing === 'pending');
  useEffect(() => {
    if (!wasPending.current || landing === 'pending') return;
    wasPending.current = false;
    if (!landing && !hasTarget) {
      params.setJourneyViewMode('showcase');
      return;
    }
    // 本章路线稍后才下载好，别让它把镜头从落点拉走
    params.skipInitialJourneyFlyRef.current = true;
    if (!landing) {
      if (getEmbedRouteView()) params.setTakenOver(true); // 嵌入页按路线取景（D-548）：留在地图页，镜头不交给本章
      else if (params.embedLandmark && params.activeTab === 'journey') params.setActiveTab('read');
      return;
    }
    if (embedMode && !params.embedLandmark) return;
    params.setTakenOver(true);
    if (params.embedLandmark) return; // 嵌入页先只出底部小条，资料卡点了才展开（EmbedLandmarkPeek）
    if (params.activeTab === 'read') params.setReadPick({ kind: 'landmark', landmark: landing });
    else params.setSelectedLandmark(landing);
  }, [landing]);
}

export function useBookAndVersesData(params: {
  bookId: string;
  chapter: number;
  queryVerse: number | null;
  pendingVerseRef: MutableRef<number | null>;
  isFirstBookChapterMountRef: MutableRef<boolean>;
  setScrollVerse: (v: number) => void;
  mapFirstFrameReady: boolean;
}) {
  const {
    bookId,
    chapter,
    queryVerse,
    pendingVerseRef,
    isFirstBookChapterMountRef,
    setScrollVerse,
    mapFirstFrameReady,
  } = params;
  const [verses, setVerses] = useState<AskBibleVerseRow[] | null>(null);
  const [versesLoading, setVersesLoading] = useState(true);
  const [versesFailed, setVersesFailed] = useState(false);
  const isGen1Cold = bookId === 'gen' && chapter === 1;
  const [bookBeats, setBookBeats] = useState<BookBeats | null>(() =>
    isGen1Cold ? GEN1_INLINE_BOOK_BEATS : null,
  );
  const [beatsReady, setBeatsReady] = useState<boolean>(() => isGen1Cold);

  useEffect(() => {
    let cancelled = false;
    const deferGenFetch = bookId === 'gen' && chapter === 1 && !mapFirstFrameReady;
    if (bookId === 'gen' && chapter === 1) {
      setBookBeats((prev) => prev ?? GEN1_INLINE_BOOK_BEATS);
      setBeatsReady(true);
    } else {
      setBookBeats(null);
      setBeatsReady(false);
    }
    if (deferGenFetch) {
      return () => {
        cancelled = true;
      };
    }
    loadBookBeats(bookId).then((data) => {
      if (!cancelled) {
        setBookBeats(data);
        setBeatsReady(true);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [bookId, chapter === 1 && bookId === 'gen' ? mapFirstFrameReady : true]);

  useEffect(() => {
    let cancelled = false;
    setVerses(null);
    setVersesLoading(true);
    setVersesFailed(false);
    const initialV =
      pendingVerseRef.current ??
      (isFirstBookChapterMountRef.current && queryVerse ? queryVerse : 1);
    setScrollVerse(initialV);
    pendingVerseRef.current = null;
    fetchAskBibleChapterVerses(bookId, chapter).then((rows) => {
      if (cancelled) return;
      setVersesLoading(false);
      if (!rows || rows.length === 0) setVersesFailed(true);
      else setVerses(rows);
    });
    return () => {
      cancelled = true;
    };
  }, [bookId, chapter]);

  return { verses, versesLoading, versesFailed, bookBeats, beatsReady };
}

export function useMapAndSoundSync(params: {
  engineRef: MutableRef<SeamlessAtlasEngine | null>;
  mapFirstFrameReady: boolean;
  activeTab: SeamlessTabId;
  journeyViewMode?: 'showcase' | 'atlas';
  showcaseIdx?: number;
  book: BibleBookSpec;
  chapter: number;
  currentVerse: number;
  activeEra: BibleEraId | 'all';
  isPlaying: boolean;
  narrating?: boolean;
  followMap: boolean;
  embedMode: boolean;
  isDarkStageBackdrop: boolean;
  selectedRoute: BibleRouteSpec | null;
  bookChapterRoute: BookChapterRoute | null;
  completedChapters: number[];
  activeSoundLandmark: BibleLandmarkSpec | null;
  currentBeat: SceneBeat | null;
  beatScene: readonly SceneItem[];
  activeCartridgeKey: string | null;
  pendingVerseRef: MutableRef<number | null>;
  skipInitialJourneyFlyRef: MutableRef<boolean>;
  isFirstBookChapterMountRef: MutableRef<boolean>;
  museumFocusActiveRef?: MutableRef<boolean>;
  lastPlaceRef: MutableRef<string | null>;
  lastZoomRef: MutableRef<number | null>;
  arrivedPlaceRef: MutableRef<string | null>;
  setScrollVerse: (v: number) => void;
  setTakenOver: (v: boolean) => void;
  setActiveEra: (era: BibleEraId | 'all') => void;
  setBookId: (id: string) => void;
  setChapter: (ch: number) => void;
  setActiveTab: (tab: SeamlessTabId) => void;
  playbackSeekRef: MutableRef<{ playing: boolean; seekToVerse: (v: number) => void }>;
  onBottomOffsetChange?: (px: number) => void;
  onTopOffsetChange?: (px: number) => void;
}): void {
  const {
    engineRef,
    mapFirstFrameReady,
    activeTab,
    journeyViewMode = 'atlas',
    showcaseIdx,
    book,
    chapter,
    currentVerse,
    activeEra,
    isPlaying,
    narrating,
    followMap,
    embedMode,
    isDarkStageBackdrop,
    selectedRoute,
    bookChapterRoute,
    completedChapters,
    activeSoundLandmark,
    currentBeat,
    beatScene,
    activeCartridgeKey,
    pendingVerseRef,
    skipInitialJourneyFlyRef,
    isFirstBookChapterMountRef,
    museumFocusActiveRef,
    lastPlaceRef,
    lastZoomRef,
    arrivedPlaceRef,
    setScrollVerse,
    setTakenOver,
    setActiveEra,
    setBookId,
    setChapter,
    setActiveTab,
    playbackSeekRef,
    onBottomOffsetChange,
    onTopOffsetChange,
  } = params;

  const [hostReading, setHostReading] = useState(false);
  const [soundMods, setSoundMods] = useState<{
    worldSoundscape: typeof import('../../audio/worldSoundscapeEngine').worldSoundscape;
    resolveSceneSoundProfile: typeof import('../../audio/sceneSoundProfiles').resolveSceneSoundProfile;
  } | null>(null);

  const shouldLoadSound = mapFirstFrameReady || isPlaying || hostReading;
  useEffect(() => {
    if (!shouldLoadSound || soundMods) return;
    let cancelled = false;
    void Promise.all([
      import('../../audio/worldSoundscapeEngine'),
      import('../../audio/sceneSoundProfiles'),
    ]).then(([engineMod, profileMod]) => {
      if (cancelled) return;
      engineMod.worldSoundscape.bindGlobalLifecycle();
      setSoundMods({
        worldSoundscape: engineMod.worldSoundscape,
        resolveSceneSoundProfile: profileMod.resolveSceneSoundProfile,
      });
    });
    return () => {
      cancelled = true;
    };
  }, [shouldLoadSound, soundMods]);

  const soundProfile = useMemo(() => {
    if (!soundMods) return null;
    return soundMods.resolveSceneSoundProfile({
      activeTab,
      journeyViewMode,
      showcaseIndex: showcaseIdx,
      bookId: book.id,
      bookEraId: book.eraId,
      chapter,
      verse: currentVerse,
      filterEra: activeEra,
      landmark: activeSoundLandmark,
      beat: currentBeat,
      sceneItems: beatScene,
      cartridgeKey: activeCartridgeKey,
    });
  }, [soundMods, activeTab, journeyViewMode, showcaseIdx, book.id, book.eraId, chapter, currentVerse, activeEra, activeSoundLandmark, currentBeat, beatScene, activeCartridgeKey]);

  // 外壳（AskBible）自己在读经时也会发 askbible:reading-audio，同样压低背景声
  useEffect(() => {
    const onMsg = (ev: MessageEvent) => {
      const d = ev.data as {
        type?: string;
        playing?: boolean;
        bookId?: string;
        chapter?: number;
        tab?: string;
        bottomOffset?: unknown;
        topOffset?: unknown;
      } | null;
      if (
        (d?.type === 'askbible:bottom-offset' || d?.type === 'askbible:shell-player') &&
        typeof d.bottomOffset === 'number' &&
        Number.isFinite(d.bottomOffset) &&
        d.bottomOffset >= 0
      ) {
        onBottomOffsetChange?.(Math.min(320, Math.round(d.bottomOffset)));
      }
      if (
        (d?.type === 'askbible:top-offset' || d?.type === 'askbible:bottom-offset' || d?.type === 'askbible:shell-player') &&
        typeof d.topOffset === 'number' &&
        Number.isFinite(d.topOffset) &&
        d.topOffset >= 0
      ) {
        onTopOffsetChange?.(Math.min(120, Math.round(d.topOffset)));
      }
      if (d?.type === 'askbible:reading-audio') {
        setHostReading(Boolean(d.playing));
        return;
      }
      if (d?.type === 'askbible:navigate' && typeof d.bookId === 'string') {
        const spec = findBookSpec(d.bookId);
        if (!spec) return;
        const nextCh =
          typeof d.chapter === 'number' && d.chapter >= 1
            ? Math.min(spec.chapters, Math.floor(d.chapter))
            : 1;
        setTakenOver(false);
        lastPlaceRef.current = null;
        if (spec.id !== book.id) setBookId(spec.id);
        if (nextCh !== chapter) setChapter(nextCh);
        if (d.tab === 'journey') {
          setActiveTab('journey');
        } else {
          setActiveTab('read');
        }
      }
    };
    window.addEventListener('message', onMsg);
    return () => window.removeEventListener('message', onMsg);
  }, [book.id, chapter]);
  useEffect(() => {
    soundMods?.worldSoundscape.setVoiceDucking(isPlaying || hostReading);
  }, [soundMods, isPlaying, hostReading]);
  // 告诉外壳（AskBible 网页）地图正在读经：外壳就暂停自己的音乐 / 灵修，和安卓原生做法一致
  useEffect(() => {
    if (window.parent === window) return;
    try {
      window.parent.postMessage({ type: 'kandao:narration', playing: isPlaying }, '*');
    } catch {
      // ignore cross-origin frame errors
    }
  }, [isPlaying]);
  const inDeepSpace = inDeepSpaceSignal.value;
  useEffect(() => {
    if (soundMods && soundProfile) {
      // 太空里由宇宙之旅的配乐接手（src/audio/cosmicJourneyScore.ts），站内环境声在这里静下来；开关仍是同一个
      soundMods.worldSoundscape.applyProfile(inDeepSpace ? { ...soundProfile, key: `${soundProfile.key}:space`, silence: true } : soundProfile, false);
    }
  }, [soundMods, soundProfile, inDeepSpace]);

  useEffect(() => {
    if (!embedMode || typeof window === 'undefined' || window.parent === window) return;
    // 父页收到第一条 stage-tone 才下载外壳：等真实地图首帧再发（D-351）
    return postStageToneAfterFirstFrame(isDarkStageBackdrop ? 'cosmic' : 'parchment');
  }, [embedMode, isDarkStageBackdrop]);

  useEffect(() => {
    engineRef.current?.setBookChapterRoute(bookChapterRoute, chapter, completedChapters);
  }, [bookChapterRoute]);
  useEffect(() => {
    engineRef.current?.setActiveBookChapter(chapter, completedChapters);
  }, [chapter, completedChapters]);
  useEffect(() => {
    engineRef.current?.setChapterPlaybackState(
      narrating ?? isPlaying,
      currentVerse,
      `${book.id}:${chapter}`,
    );
  }, [narrating, isPlaying, currentVerse, book.id, chapter]);
  useEffect(() => {
    engineRef.current?.setMacroEra(activeEra === 'all' ? book.eraId : activeEra);
  }, [activeEra, book.eraId]);

  useEffect(() => {
    if (activeTab !== 'journey' || journeyViewMode !== 'atlas' || museumFocusActiveRef?.current) return;
    if (skipInitialJourneyFlyRef.current) {
      skipInitialJourneyFlyRef.current = false;
      if (!selectedRoute) return;
    }
    engineRef.current?.stopDirectedMotion();
    if (selectedRoute) {
      // 多选对比时引擎已由 useRouteComparison 同步全部选中路线，这里只取景，不把多选压回单选
      engineRef.current?.flyToRouteOverview(selectedRoute);
    } else if (bookChapterRoute) {
      engineRef.current?.flyToBookRouteOverview();
    }
  }, [activeTab, journeyViewMode, bookChapterRoute, selectedRoute]);

  useEffect(() => {
    const engine = engineRef.current;
    if (isFirstBookChapterMountRef.current) {
      isFirstBookChapterMountRef.current = false;
      if (engine) {
        engine.setEraFilter(activeEra);
        if (activeTab !== 'journey' || journeyViewMode === 'atlas') {
          engine.setSelectedRoute(book.routeIds[0] ?? null);
        }
      }
      return;
    }
    lastPlaceRef.current = null;
    lastZoomRef.current = null;
    arrivedPlaceRef.current = null;
    if (museumFocusActiveRef?.current) return;
    setTakenOver(false);
    if (!engine || !followMap) return;
    setActiveEra(book.eraId);
    engine.setEraFilter(book.eraId);
    engine.setSelectedRoute(book.routeIds[0] ?? null);
  }, [book.id, chapter]);

  useEffect(() => {
    window.__setSeamlessChapterVerse = (nextBookId: string, nextCh: number, nextVerse: number) => {
      const cleanBook = nextBookId.trim().toLowerCase();
      setActiveTab('read');
      setTakenOver(false);
      lastPlaceRef.current = null;
      if (cleanBook !== book.id || nextCh !== chapter) {
        pendingVerseRef.current = nextVerse;
        setBookId(cleanBook);
        setChapter(nextCh);
      } else {
        setScrollVerse(nextVerse);
        if (playbackSeekRef.current.playing) playbackSeekRef.current.seekToVerse(nextVerse);
      }
    };
    return () => {
      delete window.__setSeamlessChapterVerse;
    };
  }, [book.id, chapter]);
}

/** 首帧就绪与全量路线数据按需预热（避免冷启前抢占地图首帧带宽） */
export function usePostBootReadiness(shouldWarmRoutes: boolean, hold = false) {
  const [mapFirstFrameReady, setMapFirstFrameReady] = useState(false);
  const [bibleRoutesTick, setBibleRoutesTick] = useState(0);

  useEffect(() => onBibleRoutesReady(() => setBibleRoutesTick((n) => n + 1)), []);
  useEffect(() => {
    if (shouldWarmRoutes) void warmFullBibleRoutes();
  }, [shouldWarmRoutes]);

  useEffect(() => {
    if (hold) return; // 地图还没启动，兜底计时也先不走
    let alive = true;
    let probe = 0;
    const finish = () => { if (alive) setMapFirstFrameReady(true); };
    let fallback = window.setTimeout(finish, 1500);
    let extended = false;
    const check = () => {
      if (!alive) return;
      const m = (window as { __seebibleMap?: { loaded?: () => boolean; once?: (e: string, cb: () => void) => void } }).__seebibleMap;
      if (!m) { probe = window.setTimeout(check, 80); return; }
      if (!extended) {
        extended = true;
        window.clearTimeout(fallback);
        fallback = window.setTimeout(finish, 8000);
      }
      if (m.loaded?.()) { window.clearTimeout(fallback); finish(); return; }
      m.once?.('idle', () => { window.clearTimeout(fallback); finish(); });
    };
    check();
    return () => { alive = false; window.clearTimeout(probe); window.clearTimeout(fallback); };
  }, [hold]);

  return { mapFirstFrameReady, bibleRoutesTick };
}
