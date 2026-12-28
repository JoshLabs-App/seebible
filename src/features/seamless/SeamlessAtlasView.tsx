/**
 * 无缝 3D 圣经世界视图（总控容器：引擎初始化 + 状态编排 + 按需懒加载二级面板）
 */

import { setReadingChapter } from '../../engine/seamless/readingChapter';
import { createLandmarkShowHandler, createMuseumFocusHandler } from './museumFocusHandler';
import 'maplibre-gl/dist/maplibre-gl.css';
import '../../styles/seamless/layout-hud.css';
import '../../styles/seamless/stage-play.css';
import '../../styles/seamless/scripture-drawer.css';
import '../../styles/seamless/explore-catalog.css';
import '../../styles/seamless/responsive-embed.css';
import '../../styles/seamless/special-bridge.css';
import '../../styles/seamless/chapter-stage-panel.css';
import {
  LABEL_SCALES,
  loadLabelScaleIndex,
  saveLabelScaleIndex,
} from '../../engine/seamless/labelScale';
import {
  DEFAULT_THEMATIC_OVERLAYS,
  type ThematicOverlayState,
} from '../../engine/seamless/thematicOverlayTypes';

import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { useMuseumLandings } from './useSiteDeepLink'; import { useEmbedLandmarkPeek } from './useEmbedLandmarkPeek'; import { hasEmbedMarkersParam, useEmbedMarkers } from './useEmbedMarkers';
import type { Museum3DFocusRequest } from '../../data/archaeology/museumSiteCameras';
import type { MuseumMapPick } from '../../data/archaeology/museumMapPick';
import type { ChapterCartridge } from '../../cartridges/types';
import {
  BIBLE_LANDMARK_BY_ID,
  BIBLE_ROUTE_BY_ID,
  isBibleRoutesReady,
  type BibleEraId,
  type BibleLandmarkSpec,
} from '../../data/bibleAllRoutes';
import { BIBLE_BOOKS_66 } from '../../data/bibleBooks66';
import { chapterTableauUrl } from '../../data/tableaux';
import type { WorldCivilizationSpot } from '../../data/worldCivilizations';
import { pendingSeamlessZoom } from '../../state/worldSignals';
import { tribeTour } from '../../state/tribeTour';
import type { BookChapterRoute } from '../../data/beats/bookRoute';
import { loadSeamlessViewSnapshot } from '../../data/readingPlan';
import { findBeatIndex } from '../../data/beats/loadBeats';
import type { SceneBeat } from '../../data/beats/types';
import type {
  SeamlessAtlasEngine,
  SeamlessBasemapStyle,
  SeamlessCameraTelemetry,
} from '../../engine/SeamlessAtlasEngine';
import { useChapterPlayback } from '../../hooks/useChapterPlayback';
import { triggerHaptic } from '../../utils/nativeBridge';
import type { DrawerSnapMode } from '../../components/ScriptureAtlasDrawer';
import { StagePlayBar } from '../../components/StagePlayBar';
import { PRE_FLOOD_STAGE } from '../../data/edenChapterSpec';
import { useMapBottomInset } from './useMapBottomInset'; import { chapterShotMode } from '../../data/chapterShots'; import { activeShotStagePlace } from '../../engine/seamless/shotStageHandle';
import { SeamlessJourneyDock, type SeamlessTabId } from './SeamlessJourneyDock';
import { SeamlessOverlayPanels } from './SeamlessOverlayPanels';
import { useSpecialStageBridge } from './useSpecialStageBridge';
import {
  buildCastStageManifest, resolveBeatCastPlace,
  buildCinemaCaption,
  buildInitialTelemetry,
  clearMuseumQueryParam,
  collectChapterPlaceIds,
  computeBackdropMetrics,
  computeBeatActors,
  isPersonAssetsReady,
  isSceneKindsReady,
  parseSeamlessQueryParams,
  useLazyComponent, makeEnterSpaceTrigger,
  warmPersonAssets,
  warmSceneKinds,
} from './seamlessHelpers';
import { useAskBibleSync } from './useAskBibleSync';
import { useAskBibleReadTab } from './useAskBibleReadTab';
import { useChapterSceneLoader } from './useChapterSceneLoader';
import { useShellPlayerSync } from './useShellPlayer';
import { useSeamlessDirector, useStageCartridgeLoader } from './useSeamlessDirector';
import {
  useBookAndVersesData,
  useMapAndSoundSync,
  usePostBootReadiness,
  useSeamlessEngineMount, useShortPathLanding, type ReadPick, type ShortPathLanding,
} from './useSeamlessEffects';
import {
  createSeamlessActions,
  resolveInitialSeamlessState,
  useCloudVeilCanvas,
  useSeamlessSnapshotSync,
  useViewportRuntimeSync,
} from './useSeamlessViewportSync';
import { usePredictivePrefetch } from './usePredictivePrefetch';
import { useRouteComparison } from './useRouteComparison';
import { useSeamlessShareUrlSync } from './useSeamlessShareUrl';

declare global {
  interface Window {
    __setSeamlessChapterVerse?: (bookId: string, chapter: number, verse: number) => void;
  }
}

const THEMATIC_OVERLAYS_KEY = 'seebible:thematic-overlays';

function loadThematicOverlays(): ThematicOverlayState {
  try {
    const raw = localStorage.getItem(THEMATIC_OVERLAYS_KEY);
    if (!raw) return { ...DEFAULT_THEMATIC_OVERLAYS };
    const parsed = JSON.parse(raw) as Partial<ThematicOverlayState>;
    return {
      tradeRoads: Boolean(parsed.tradeRoads),
      tribes: Boolean(parsed.tribes),
      refugeCities: Boolean(parsed.refugeCities),
      miracles: Boolean(parsed.miracles),
      empireEpochId: typeof parsed.empireEpochId === 'string' ? parsed.empireEpochId : null,
    };
  } catch {
    return { ...DEFAULT_THEMATIC_OVERLAYS };
  }
}

interface SeamlessAtlasViewProps {
  onClose: () => void;
  onEnterDeepSpace?: () => void;
  initialTargetId?: string;
  shortPathLanding?: ShortPathLanding;
  initialTab?: SeamlessTabId;
  embedMode?: boolean;
  embedBottomOffset?: number;
  embedTopOffset?: number;
}

export function SeamlessAtlasView({
  onClose,
  onEnterDeepSpace,
  initialTargetId,
  shortPathLanding = null,
  initialTab,
  embedMode = false,
  embedBottomOffset = 0,
  embedTopOffset = 0,
}: SeamlessAtlasViewProps) {
  const [liveBottomOffset, setLiveBottomOffset] = useState<number>(embedBottomOffset); useEffect(() => setLiveBottomOffset(embedBottomOffset), [embedBottomOffset]);
  // 顶部避让也可由外壳运行中发消息改（AskBible 冷开预建的 iframe 地址不带 topOffset）
  const [liveTopOffset, setLiveTopOffset] = useState<number>(embedTopOffset); useEffect(() => setLiveTopOffset(embedTopOffset), [embedTopOffset]);
  const containerRef = useRef<HTMLDivElement>(null); const cloudCanvasRef = useRef<HTMLCanvasElement>(null);
  const engineRef = useRef<SeamlessAtlasEngine | null>(null);
  const [labelScaleIndex, setLabelScaleIndex] = useState(loadLabelScaleIndex);
  const changeLabelScaleIndex = (next: number) => {
    const clamped = Math.max(0, Math.min(LABEL_SCALES.length - 1, next));
    setLabelScaleIndex(clamped);
    saveLabelScaleIndex(clamped);
    engineRef.current?.setLabelScale(LABEL_SCALES[clamped]);
  };
  const [thematicOverlays, setThematicOverlays] = useState<ThematicOverlayState>(
    loadThematicOverlays,
  );
  const changeThematicOverlays = (next: ThematicOverlayState) => {
    setThematicOverlays(next);
    try {
      localStorage.setItem(THEMATIC_OVERLAYS_KEY, JSON.stringify(next));
    } catch {
      /* 隐私模式忽略 */
    }
  };
  useEffect(() => { engineRef.current?.setThematicOverlays(thematicOverlays); }, [thematicOverlays]);
  const savedView = useMemo(() => loadSeamlessViewSnapshot(), []); const queryParams = useMemo(() => parseSeamlessQueryParams(), []);
  const initCfg = useMemo(
    () => resolveInitialSeamlessState(savedView, queryParams),
    [savedView, queryParams],
  );
  const { hasDeepLinkOverride } = initCfg; const embedLandmark = embedMode && Boolean(queryParams.landmarkId || queryParams.routeId || hasEmbedMarkersParam()); // 嵌入页按地点（D-542）、按路线（D-548）或带宿主标点打开：都落在地图页

  const [exitingToSpace, setExitingToSpace] = useState(false);
  const [activeEra, setActiveEra] = useState<BibleEraId | 'all'>(() => initCfg.initialEra);
  const [basemapStyle, setBasemapStyle] = useState<SeamlessBasemapStyle>(
    () => savedView?.basemapStyle ?? 'parchment',
  );
  const [selectedLandmark, setSelectedLandmark] = useState<BibleLandmarkSpec | null>(null);
  const [activeStageCartridge, setActiveStageCartridge] = useState<ChapterCartridge | null>(null);
  const [activeActIndex, setActiveActIndex] = useState(0);
  /** 「本章演出」浮层是否展开（分镜 + 地点 + 考据） */

  const hasExplicitAtlasTarget = useMemo(() => {
    if (initialTargetId) return true;
    const s = typeof window !== 'undefined' ? window.location.search : '';
    return /[?&](era|route|landmark|site|markers)=/.test(s);
  }, [initialTargetId]);
  const [journeyViewMode, setJourneyViewMode] = useState<'showcase' | 'atlas'>(() => (hasExplicitAtlasTarget || shortPathLanding ? 'atlas' : 'showcase'));
  const [showcaseIdx, setShowcaseIdx] = useState<number>(() => {
    try {
      const n = (Number.parseInt(localStorage.getItem('seebible:home-showcase-cursor') ?? '-1', 10) + 1) % 9;
      const idx = n >= 0 ? n : 0;
      localStorage.setItem('seebible:home-showcase-cursor', String(idx));
      return idx;
    } catch { return 0; }
  });
  const [activeTab, setActiveTab] = useState<SeamlessTabId>(() => {
    if (queryParams.tab) return queryParams.tab;
    if (initialTab) return initialTab;
    return (embedMode && !embedLandmark) || (hasDeepLinkOverride && !embedMode) ? 'read' : 'journey'; // 嵌入页带 ?landmark= / ?route= 落在地图页（D-542、D-548）
  });
  useMapBottomInset(engineRef, `${activeTab}:${journeyViewMode}:${selectedLandmark?.id ?? ''}`, activeTab === 'read');
  const [scriptureSnap, setScriptureSnap] = useState<DrawerSnapMode>(
    () => savedView?.scriptureSnap ?? 'full',
  );
  const [pickerOpen, setPickerOpen] = useState(false);
  const [loginOpen, setLoginOpen] = useState(false);
  const [readSettingsOpen, setReadSettingsOpen] = useState(false);
  const [museumFocus, setMuseumFocus] = useState<Museum3DFocusRequest | null>(null);
  const [museumCityId, setMuseumCityId] = useState<string | undefined>(undefined);
  const [museumCardId, setMuseumCardId] = useState<string | undefined>(undefined); const [museumPick, setMuseumPick] = useState<MuseumMapPick | null>(null);
  const [textExpanded, setTextExpanded] = useState(false);
  const [personKey, setPersonKey] = useState<string | null>(null);
  const [scriptureOpen, setScriptureOpen] = useState(false); const [followMap, setFollowMap] = useState<boolean>(() => savedView?.followMap ?? true);
  const routeCompare = useRouteComparison(engineRef, () => { setTakenOver(true); setJourneyViewMode('atlas'); setActiveTab('journey'); });
  const { selectedRouteId, setSelectedRouteId } = routeCompare;
  const [selectedCiv, setSelectedCiv] = useState<WorldCivilizationSpot | null>(null);
  const [bookId, setBookId] = useState<string>(() => initCfg.initialBookId);
  const [chapter, setChapter] = useState<number>(() => initCfg.initialChapter);
  const { mapFirstFrameReady, bibleRoutesTick } = usePostBootReadiness(
    bookId !== 'gen' || chapter !== 1 || activeTab !== 'read' || pickerOpen || scriptureOpen || Boolean(selectedRouteId),
    shortPathLanding === 'pending',
  );
  const selectedRoute = useMemo(
    () => (selectedRouteId ? BIBLE_ROUTE_BY_ID.get(selectedRouteId) ?? null : null),
    [selectedRouteId, bibleRoutesTick],
  );
  const [scrollVerse, setScrollVerse] = useState<number>(() => queryParams.verse ?? savedView?.scrollVerse ?? 1);
  const [takenOver, setTakenOver] = useState<boolean>(() =>
    pendingSeamlessZoom.value ? !pendingSeamlessZoom.value.resumeFocus : initCfg.initialTakenOver,
  ); /* 诗歌、书信这类不移动的章：镜头停在作者或收信人所在地，右边胶囊也写那里（分幕写的是写信的地方） */ const [shotStillPlace, setShotStillPlace] = useState<string | null>(null);

  const skipInitialJourneyFlyRef = useRef<boolean>(
    Boolean(hasEmbedMarkersParam() || (hasExplicitAtlasTarget && savedView?.camera && !initialTargetId && !hasDeepLinkOverride && !queryParams.tab)), // 带宿主标点开图：本章路线稍后下载好也别把镜头从标点拉走
  );
  const isFirstBookChapterMountRef = useRef(true);
  const museumFocusActiveRef = useRef(false);
  const [journeyDestId, setJourneyDestId] = useState<string | null>(null);
  const lastPlaceRef = useRef<string | null>(null);
  const pendingVerseRef = useRef<number | null>(null);
  const arrivedPlaceRef = useRef<string | null>(null);
  const lastZoomRef = useRef<number | null>(null);

  const book = useMemo(
    () => BIBLE_BOOKS_66.find((b) => b.id === bookId) ?? BIBLE_BOOKS_66[0],
    [bookId],
  );
  const {
    accountSession,
    setAccountSession,
    syncedTodayPlan,
    readingPlan,
    completedChapters,
    todayPlan,
    markChapterCompleted,
  } = useAskBibleSync(book, chapter);
  const stageCartridge = useStageCartridgeLoader(book.id, chapter);
  const { verses, versesLoading, versesFailed, bookBeats, beatsReady } = useBookAndVersesData({
    bookId: book.id, chapter, queryVerse: queryParams.verse, pendingVerseRef,
    isFirstBookChapterMountRef, setScrollVerse, mapFirstFrameReady,
  });

  const stepChapterRef = useRef<(delta: number) => void>(() => {});
  const playback = useChapterPlayback(book, chapter, verses, (d) => stepChapterRef.current(d));
  const playbackRef = useRef(playback);
  playbackRef.current = playback;
  // 点播放 = 重新交给导演取景：哪怕之前拖过地图，也飞回本章区域（JOSHUA 2026-12-05 约 9 反馈）
  const wasPlayingForReframeRef = useRef(false);
  useEffect(() => {
    const started = playback.playing && !wasPlayingForReframeRef.current;
    wasPlayingForReframeRef.current = playback.playing;
    if (!started) return;
    lastPlaceRef.current = null;
    setTakenOver(false);
  }, [playback.playing]);

  const [bookRouteMod, setBookRouteMod] = useState<typeof import('../../data/beats/bookRoute') | null>(null);
  const needBookRoute = mapFirstFrameReady || book.id !== 'gen' || chapter !== 1;
  useEffect(() => {
    if (!needBookRoute || bookRouteMod) return;
    let alive = true;
    void import('../../data/beats/bookRoute').then((m) => { if (alive) setBookRouteMod(m); });
    return () => { alive = false; };
  }, [needBookRoute, bookRouteMod]);
  const chapterBeats: SceneBeat[] | null = bookBeats?.chapters[String(chapter)] ?? null;
  const bookChapterRoute: BookChapterRoute | null = useMemo(() => {
    if (!bookRouteMod) return null;
    return bookBeats && isBibleRoutesReady()
      ? bookRouteMod.buildBookChapterRoute(book.id, bookBeats, book.chapters, book.shortName, book.name)
      : book.id === 'gen' && chapter === 1 ? null : bookRouteMod.buildFallbackBookChapterRoute(book);
  }, [bookRouteMod, book, chapter, bookBeats, bibleRoutesTick]);
  // 外壳（AskBible）统一播放坞接管读经控制：嵌壳态或外壳激活时隐藏自带底部卡片，节号与起播跟外壳走
  const { shellPlayer, hideStageDock, shellDriving, shellPlaying } = useShellPlayerSync({
    embedMode, bookId: book.id, chapter, playbackPlaying: playback.playing,
    togglePlayback: () => playbackRef.current.toggle(), setBookId, setChapter, setActiveTab, lastPlaceRef, setTakenOver,
  });
  const currentVerse = (shellDriving ? shellPlayer.verse : null) ?? playback.activeVerse ?? scrollVerse;
  const narrating = playback.playing || shellPlaying;
  // 读经时本章地名作主层，其余地名淡化为二级层
  const chapterPlaceIds = useMemo(
    () => (activeTab === 'read' ? collectChapterPlaceIds(verses ?? null, chapterBeats) : null),
    [activeTab, verses, chapterBeats, bibleRoutesTick],
  );
  useEffect(() => {
    engineRef.current?.setChapterFocusPlaces(chapterPlaceIds);
  }, [chapterPlaceIds]);
  // 真实比例耶路撒冷按章节选时代与圣殿状态（D-358）；直接写模块状态，不依赖引擎是否已建好
  useEffect(() => setReadingChapter(book.id, chapter), [book.id, chapter]);
  // 雅各 / 以扫专属路线只在读创 31–33 章时出现，别的章不再误导
  useEffect(() => {
    const engine = engineRef.current;
    if (!engine || activeTab !== 'read') return;
    engine.allowJacobEsauFocus(book.id === 'gen' && chapter >= 31 && chapter <= 33);
  }, [book.id, chapter, activeTab]);
  const beatIndex = chapterBeats ? Math.max(0, findBeatIndex(chapterBeats, currentVerse)) : -1;
  const currentBeat = chapterBeats ? chapterBeats[beatIndex] ?? null : null;
  const isGenesisCh1Read = book.id === 'gen' && chapter === 1 && activeTab === 'read';
  const isGenesisCh2Read = book.id === 'gen' && chapter === 2 && activeTab === 'read';
  // 创 3 沿用伊甸示意舞台；创 4–7 地点不可考，用园外空地作中性舞台（D-309）
  const isGenesisCh3Read = book.id === 'gen' && chapter === 3 && activeTab === 'read';
  const isPreFloodRead =
    book.id === 'gen' && chapter >= 4 && chapter <= 7 && activeTab === 'read';
  const isEarlyGenesisStage = isGenesisCh2Read || isGenesisCh3Read || isPreFloodRead;
  const [creationStageActive, setCreationStageActive] = useState(false);
  useEffect(() => {
    if (book.id !== 'gen' || chapter !== 1 || activeTab !== 'read') {
      setCreationStageActive(false);
      return;
    }
    if (narrating) setCreationStageActive(true);
  }, [book.id, chapter, activeTab, narrating]);
  const showCreationSpace = isGenesisCh1Read && creationStageActive;

  const tableauUrl = activeTab === 'read' ? chapterTableauUrl(book.id, chapter) : null; // 场景大画面（过红海等）
  const [tableauVisible, setTableauVisible] = useState(false);
  const mapCovered = (scriptureOpen && scriptureSnap === 'full') || pickerOpen || readSettingsOpen || loginOpen;
  const EarlyPictureComp = useLazyComponent(isEarlyGenesisStage, () => import('./EarlyGenesisPicture').then((m) => m.EarlyGenesisPicture));
  const TableauComp = useLazyComponent(Boolean(tableauUrl), () => import('./tableau/ChapterTableau').then((m) => m.ChapterTableau));
  const CreationCanvasComp = useLazyComponent(showCreationSpace, () => import('../../components/GenesisCreationCanvas').then((m) => m.GenesisCreationCanvas));
  const hasLocalReadingProgress = Boolean(
    completedChapters.length > 0 || readingPlan.bookId !== 'gen' || (readingPlan.currentChapterByBook.gen ?? 1) > 1,
  );
  const localTodayBookId = readingPlan.bookId;
  const localTodayChapter = todayPlan.nextUnread;
  const isShowcaseHome = activeTab === 'journey' && journeyViewMode === 'showcase';
  const [readPick, setReadPick] = useState<ReadPick | null>(null);
  const hasBottomOverlayCard = Boolean(
    selectedCiv ||
      (activeTab === 'journey' && journeyViewMode === 'atlas' && (selectedLandmark || (activeStageCartridge && activeStageCartridge.acts.length > 0))) ||
      (activeTab === 'read' && readPick),
  );
  const scaleRulerVisible =
    !isShowcaseHome && !hasBottomOverlayCard &&
    (activeTab === 'read' || activeTab === 'journey') &&
    !scriptureOpen && !pickerOpen && !loginOpen && !readSettingsOpen && !personKey && !showCreationSpace;
  const TopHeaderComp = useLazyComponent(true, () => import('./SeamlessTopHeader').then((m) => m.SeamlessTopHeader));
  const ScaleOverlayComp = useLazyComponent((mapFirstFrameReady || pendingSeamlessZoom.value !== null) && (scaleRulerVisible || Boolean(selectedCiv)), () => import('./SeamlessScaleOverlay').then((m) => m.SeamlessScaleOverlay));
  const CastStripComp = useLazyComponent(activeTab === 'read', () => import('../../components/StageCastStrip').then((m) => m.StageCastStrip));
  const HomeShowcaseComp = useLazyComponent(isShowcaseHome, () => import('./HomeShowcaseOverlay').then((m) => m.HomeShowcaseOverlay));

  const [personAssetsTick, setPersonAssetsTick] = useState(0);
  const chapterHasCast = useMemo(
    () => Boolean(chapterBeats?.some((b) => b.cast.length > 0)),
    [chapterBeats],
  );
  const chapterHasScene = useMemo(
    () => Boolean(chapterBeats?.some((b) => (b.scene?.length ?? 0) > 0)),
    [chapterBeats],
  );
  useEffect(() => {
    const needCast = chapterHasCast && !isPersonAssetsReady();
    const needScene = chapterHasScene && !isSceneKindsReady();
    if (!needCast && !needScene) return;
    let alive = true;
    if (needCast) void warmPersonAssets().then((ok) => { if (alive && ok) setPersonAssetsTick((n) => n + 1); });
    if (needScene) void warmSceneKinds().then((ok) => { if (alive && ok) setPersonAssetsTick((n) => n + 1); });
    return () => { alive = false; };
  }, [chapterHasCast, chapterHasScene]);

  const beatActors = useMemo(
    () => computeBeatActors(book.id, chapter, currentBeat, bookBeats),
    [book.id, chapter, currentBeat, bookBeats, personAssetsTick],
  );
  const chapterActors = useMemo(() => {
    const seen = new Map<string, (typeof beatActors)[number]>();
    for (const b of chapterBeats ?? []) {
      for (const act of computeBeatActors(book.id, chapter, b, bookBeats)) {
        if (!seen.has(act.key)) seen.set(act.key, act);
      }
    }
    return [...seen.values()];
  }, [book.id, chapter, chapterBeats, bookBeats, personAssetsTick]);
  const activeCastKeys = useMemo(() => new Set(currentBeat?.cast ?? []), [currentBeat]);
  const beatScene = currentBeat?.scene ?? [];
  const castPlaceId = journeyDestId ?? currentBeat?.placeId ?? null;
  const castLandmark = useMemo(
    () => (castPlaceId ? BIBLE_LANDMARK_BY_ID.get(castPlaceId) ?? null : null),
    [castPlaceId, bibleRoutesTick],
  );
  // 台前布景的落点：分幕写了露天台口用台口，否则用地标；创 4–7 地点不可考，落在园外的示意空地
  const castPlace = useMemo(() => resolveBeatCastPlace(currentBeat, castLandmark, journeyDestId), [currentBeat, castLandmark, journeyDestId]) ?? (isPreFloodRead ? PRE_FLOOD_STAGE : null);
  useEffect(() => {
    setJourneyDestId(null);
  }, [book.id, chapter, beatIndex]);

  const subtitleVerse = playback.activeVerse ?? (playback.playing ? null : scrollVerse);
  const deepLinkCamera = useMemo(
    () =>
      book.id === 'gen' && chapter === 1 && (hasDeepLinkOverride || (!isShowcaseHome && !savedView?.camera && !initialTargetId))
        ? {
            // 创世记第 1 章首开（含 AskBible 嵌壳 ?book=gen&ch=1）统一对齐 boot-pack z=2/3 与纯地图封面视角
            lat: 33.6,
            lon: 37.8,
            zoom: 3.9,
            pitch: 24,
            bearing: 0,
          }
        : hasDeepLinkOverride
          ? {
              lat: book.focusView[0],
              lon: book.focusView[1],
              zoom: 6.2,
              pitch: 30,
              bearing: 0,
            }
          : null,
    [hasDeepLinkOverride, isShowcaseHome, savedView?.camera, initialTargetId, book.id, book.focusView, chapter],
  );
  const c = (
    [[31.7785, 35.2354, 13.35, 55, 22], [32.8798, 35.5753, 13.4, 58, -24], [30.24, 32.38, 12.6, 62, 16],
    [28.5392, 33.975, 13.4, 56, 18], [39.7019, 44.2983, 13.1, 58, 15], [32.148, 35.608, 13.3, 56, -8],
    [32.7392, 35.0442, 13.3, 56, -18], [37.9722, 23.7235, 13.2, 56, -28], [37.3167, 26.545, 13.1, 56, 24]] as const
  )[showcaseIdx] ?? [31.7785, 35.2354, 13.6, 58, 22];
  const initialShowcaseCamera = isShowcaseHome && !hasDeepLinkOverride && !initialTargetId
    ? { lat: c[0], lon: c[1], zoom: c[2], pitch: c[3], bearing: c[4] } : null;
  const [telemetry, setTelemetry] = useState<SeamlessCameraTelemetry>(() =>
    buildInitialTelemetry(initialShowcaseCamera ?? deepLinkCamera ?? savedView?.camera, false),
  );

  const activeTabRef = useRef(activeTab);
  activeTabRef.current = activeTab;
  useEffect(() => {
    if (activeTab !== 'read') setReadPick(null); if (activeTab !== 'read' && activeTab !== 'journey') setMuseumPick(null);
  }, [activeTab]);
  useEffect(() => {
    setReadPick(null);
  }, [book.id, chapter]);

  useShortPathLanding({ landing: shortPathLanding, hasTarget: hasExplicitAtlasTarget, embedMode, embedLandmark, activeTab, setActiveTab,
    skipInitialJourneyFlyRef, setJourneyViewMode, setTakenOver, setReadPick, setSelectedLandmark });
  useSeamlessEngineMount({
    landingWide: embedLandmark, shortPathLanding: embedMode && !queryParams.landmarkId && shortPathLanding !== 'pending' ? null : shortPathLanding, // 嵌入页只认 ?landmark=（D-542）
    onPickInRead: (pick) => {
      if (activeTabRef.current !== 'read') return false;
      setReadPick(pick);
      if (pick?.kind !== 'route') engineRef.current?.setSelectedRoute(null);
      return true;
    },
    onPickMuseum: (pick) => { setSelectedLandmark(null); setReadPick(null); setMuseumPick(pick); },
    containerRef, engineRef, initialTargetId, hasDeepLinkOverride, deepLinkCamera, initialShowcaseCamera,
    initialShowcaseClean: isShowcaseHome,
    savedView, activeEra, basemapStyle, onEnterDeepSpace, setExitingToSpace, setSelectedLandmark,
    setActiveTab, setTelemetry, setTakenOver, setChapter, setSelectedCiv, skipInitialJourneyFlyRef,
  });

  useEffect(() => {
    if (initialTab) setActiveTab(initialTab);
  }, [initialTab]);

  const { spaceOpacity, isDarkStageBackdrop, cloudOpacity } = computeBackdropMetrics({
    zoom: telemetry.zoom, activeTab, showCreationSpace, basemapStyle,
  });
  useCloudVeilCanvas(cloudCanvasRef, cloudOpacity > 0.01);
  useViewportRuntimeSync({
    engineRef,
    occluded: mapCovered || showCreationSpace || tableauVisible || isEarlyGenesisStage || Boolean(personKey) || activeTab === 'museum',
    narrating,
  });
  usePredictivePrefetch({ enabled: mapFirstFrameReady && !isShowcaseHome, bookId: book.id, chapter, bookBeats, beatIndex });

  const LandmarkCardComp = useLazyComponent(
    Boolean(selectedLandmark || museumPick || (activeTab === 'journey' && activeStageCartridge && activeStageCartridge.acts.length > 0) || (activeTab === 'read' && readPick)),
    () => import('./SeamlessLandmarkCard').then((m) => m.SeamlessLandmarkCard),
  );
  useMapAndSoundSync({
    engineRef, mapFirstFrameReady, activeTab, journeyViewMode, showcaseIdx, book, chapter, currentVerse, activeEra,
    // 只报自带朗读：这里会发 kandao:narration，报外壳的会让外壳把自己暂停
    isPlaying: playback.playing, narrating, followMap, embedMode, isDarkStageBackdrop, selectedRoute,
    bookChapterRoute, completedChapters,
    activeSoundLandmark: activeTab === 'read' ? castLandmark ?? selectedLandmark : selectedLandmark,
    currentBeat, beatScene, activeCartridgeKey: stageCartridge ? `${book.id}:${chapter}` : null,
    pendingVerseRef, skipInitialJourneyFlyRef, isFirstBookChapterMountRef, museumFocusActiveRef, lastPlaceRef, lastZoomRef,
    arrivedPlaceRef, setScrollVerse, setTakenOver, setActiveEra, setBookId, setChapter, setActiveTab,
    playbackSeekRef: playbackRef, onBottomOffsetChange: setLiveBottomOffset, onTopOffsetChange: setLiveTopOffset,
  });

  useSeamlessSnapshotSync({
    tab: activeTab, bookId: book.id, chapter, scrollVerse: currentVerse,
    scriptureSnap, era: activeEra, basemapStyle, followMap, takenOver, telemetry,
  });

  // 地址栏实时同步（分享）：书卷章 / 地名卡写进网址复制即达；?landmark= 落地飞到该地并弹资料卡
  useSeamlessShareUrlSync(() => ({ bookId: book.id, chapter, activeTab, era: activeEra, bookEraId: book.eraId, landmarkId: selectedLandmark?.id ?? (readPick?.kind === 'landmark' ? readPick.landmark.id : null) ?? null,
    routeId: (readPick?.kind === 'route' ? readPick.route.id : null) ?? routeCompare.selectedRouteId, personId: personKey, deepLinkLandmarkId: queryParams.landmarkId,
    deepLinkRouteId: queryParams.routeId, deepLinkPersonId: queryParams.personId, hasActor: (k) => beatActors.some((a) => a.key === k) || chapterActors.some((a) => a.key === k),
    enabled: mapFirstFrameReady, embedMode, engineRef, setSelectedLandmark, setReadPick, setTakenOver, setSelectedRouteId, setPersonKey }));
  const directing = followMap && !takenOver && activeTab === 'read';
  const shotMode = chapterShotMode(book.id, chapter); const chapterShots = activeTab === 'read' && shotMode !== null && !stageCartridge?.stage && !isGenesisCh1Read && !isEarlyGenesisStage; // 按章运镜（D-539）；shotMode 为 voyage 的章镜头交回分幕航行
  const ChapterShotLayer = useLazyComponent(chapterShots, () => import('./ChapterShotLayer').then((m) => m.ChapterShotLayer)); // 用到才下载：常驻会把本分包顶过体积预算（云端 44.1KB > 44KB）
  const chapterSceneActive = useChapterSceneLoader({
    engineRef,
    activeTab,
    bookId: book.id,
    chapter,
    currentVerse,
    castPlace,
    hasStageCartridgeActive: Boolean(stageCartridge?.stage),
    isGenesisPreFlood: isGenesisCh1Read || isEarlyGenesisStage,
  });
  const castManifest = useMemo(
    () =>
      buildCastStageManifest({
        bookId: book.id,
        chapter,
        beatIndex,
        castPlaceId,
        castPlace,
        beatActors,
        beatScene,
      }),
    [castPlace, castPlaceId, beatActors, beatScene, book.id, chapter, beatIndex, personAssetsTick],
  );

  useSeamlessDirector({
    engineRef,
    engineReady: mapFirstFrameReady,
    playbackRef,
    isPlaying: narrating,
    activeTab,
    book,
    chapter,
    currentVerse,
    verses,
    directing,
    isGenesisCh1Read,
    showCreationSpace,
    isGenesisCh2Read,
    isGenesisCh3Read,
    isPreFloodRead,
    stageCartridge,
    castManifest,
    chapterSceneActive,
    chapterShots: chapterShots && shotMode === 'shot',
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
  });

  const askBibleTab = useAskBibleReadTab({
    embedMode, currentBookId: book.id, currentChapter: chapter,
    isPlaying: () => playbackRef.current.playing, pausePlayback: () => playbackRef.current.toggle(),
    setActiveTab, clearOverlays: () => { setSelectedLandmark(null); setReadPick(null); },
  });
  const { matchedSpecial, specialPortal, launchSpecialChapter, skipSpecialFlight, closeSpecialPortal } = useSpecialStageBridge({
    bookId: book.id, chapter, engineRef, isPlaying: () => playbackRef.current.playing, togglePlay: () => playbackRef.current.toggle(),
    setBookId, setChapter, setActiveTab, setPickerOpen, setReadSettingsOpen, setLoginOpen,
    clearSelectedLandmark: () => { setSelectedLandmark(null); setReadPick(null); }, setTakenOver,
  });
  const SpecialStagePortalComp = useLazyComponent(Boolean(specialPortal || (matchedSpecial && activeTab === 'read')), () => import('./SpecialStagePortal').then((m) => m.SpecialStagePortal));
  const StagePanelComp = useLazyComponent(Boolean(stageCartridge?.acts.length), () => import('./ChapterStagePanelHost').then((m) => m.ChapterStagePanelHost));

  const leaveMuseum = () => { clearMuseumQueryParam(); if (activeTab === 'museum') setActiveTab('journey'); };
  const museumMapDeps = {
    engineRef, museumFocusActiveRef, skipInitialJourneyFlyRef, clearMuseumQueryParam, setMuseumFocus, setMuseumCityId,
    setActiveEra, setBookId, setChapter, setSelectedLandmark, setSelectedRouteId,
    setScriptureOpen, setJourneyViewMode, setTakenOver, setActiveTab,
  };
  const focusMuseumSiteIn3D = createMuseumFocusHandler(museumMapDeps);

  const showMuseumLandmark = createLandmarkShowHandler(museumMapDeps);
  useMuseumLandings(queryParams.siteId, mapFirstFrameReady, focusMuseumSiteIn3D, showMuseumLandmark);
  const actions = createSeamlessActions({
    engineRef, playbackRef, book, chapter, verses, bookBeats, followMap,
    isGenesisCh1Read, isGenesisCh2Read, syncedTodayPlan, nextUnreadChapter: todayPlan.nextUnread,
    lastPlaceRef, lastZoomRef, arrivedPlaceRef, pendingVerseRef,
    setBookId, setChapter, setScrollVerse, setTakenOver, setSelectedLandmark,
    setSelectedRouteId, setActiveEra, setActiveTab, setScriptureOpen, setPickerOpen,
    setPersonKey, setLoginOpen, setBasemapStyle, markChapterCompleted,
    onBeforeScriptureTab: askBibleTab.activateScriptureTab,
    onCloseMuseum: () => { museumFocusActiveRef.current = false; clearMuseumQueryParam(); setMuseumFocus(null); },
  });
  stepChapterRef.current = actions.stepChapter;

  const cinemaCaption = buildCinemaCaption({ book, chapter, currentBeat, currentVerse, selectedLandmark });

  const triggerEnterSpace = makeEnterSpaceTrigger(onEnterDeepSpace, setExitingToSpace);

  const shellOffsetStyle = (liveTopOffset > 0 || (embedMode && liveBottomOffset > 0)
    ? { ...(liveTopOffset > 0 ? { '--embed-top-offset': `${liveTopOffset}px` } : {}), ...(embedMode && liveBottomOffset > 0 ? { '--embed-bottom-offset': `${liveBottomOffset}px` } : {}) }
    : undefined) as Record<string, string> | undefined;

  const cardActions = {
    onFlyToLandmark: (lm: BibleLandmarkSpec) => engineRef.current?.flyToLatLon(lm.lat, lm.lon, 14.5, 64),
    onFlyToJacobOverview: () => engineRef.current?.flyToJacobJourneyOverview(),
    onOpenSpecialChapter: launchSpecialChapter,
    onOpenAskBibleRead: askBibleTab.openAskBibleRead,
    selectedRouteIds: routeCompare.selectedRouteIds, onToggleCompareRoute: routeCompare.toggleCompareRoute,
    museumPick, onCloseMuseumPick: () => setMuseumPick(null), // 地图点建筑弹的展品卡（D-382）
    onOpenMuseumCard: (cityId: string, cardId: string) => { setMuseumPick(null); museumFocusActiveRef.current = false; setMuseumFocus(null); setMuseumCityId(cityId); setMuseumCardId(cardId); actions.selectTab('museum'); },
  };

  const peek = useEmbedLandmarkPeek(embedLandmark, activeTab === 'journey' && journeyViewMode === 'atlas' && !selectedLandmark && !museumPick && !activeStageCartridge, shortPathLanding, book.id, chapter); useEmbedMarkers({ ready: mapFirstFrameReady, engineRef, onActivate: () => { skipInitialJourneyFlyRef.current = true; setTakenOver(true); setJourneyViewMode('atlas'); setActiveTab('journey'); } }); // 嵌入页按地点 / 路线小条（D-542、D-548）+ 宿主嵌入标点（网址 markers / kandao:set-markers，无标点不启动）
  return (
    <div
      className={`seamless-atlas-shell${exitingToSpace ? ' is-exiting-space' : ''}${embedMode ? ' is-embedded' : ''}${hideStageDock ? ' is-dock-hidden' : ''}${isEarlyGenesisStage ? ' has-site-note' : ''}${peek.on ? ' is-landmark-peek' : ''}`}
      style={shellOffsetStyle}
      role="dialog"
      aria-label="无缝 3D 圣经世界地图"
    >
      <div className="seamless-space-backdrop" style={{ opacity: spaceOpacity }} aria-hidden="true" />
      <div ref={containerRef} className="seamless-atlas-canvas" />
      <canvas ref={cloudCanvasRef} className="seamless-cloud-veil" style={{ opacity: cloudOpacity * 0.72 }} aria-hidden="true" />

      {CreationCanvasComp && <CreationCanvasComp visible={showCreationSpace} verse={currentVerse} playing={playback.playing} />}
      {TableauComp && <TableauComp url={tableauUrl} verse={currentVerse} suppressed={mapCovered || Boolean(personKey || specialPortal)} onVisibleChange={setTableauVisible} engineRef={engineRef} />}

      {ChapterShotLayer && <ChapterShotLayer engineRef={engineRef} engineReady={mapFirstFrameReady} directing={directing} enabled={chapterShots} book={book} chapter={chapter} verseCount={verses?.length ?? 0} currentVerse={currentVerse} bookBeats={bookBeats} playbackRef={playbackRef} onUserTouch={() => setTakenOver(true)} onStillPlace={setShotStillPlace} />}
      {isEarlyGenesisStage && EarlyPictureComp && <EarlyPictureComp chapter={chapter} preFlood={isPreFloodRead} />}

      {TopHeaderComp && <TopHeaderComp
        activeTab={activeTab} journeyViewMode={journeyViewMode} isDarkStageBackdrop={isDarkStageBackdrop}
        book={book} chapter={chapter} selectedRoute={selectedRoute} readingPlan={readingPlan} bearing={telemetry.bearing}
        onOpenPicker={() => setPickerOpen(true)} onClearSelectedRoute={() => setSelectedRouteId(null)}
        onSelectChapter={actions.selectChapter} onResetNorth={() => engineRef.current?.resetNorth()}
        onSwitchJourneyViewMode={(mode) => {
          setJourneyViewMode(mode);
          if (mode === 'atlas') { setSelectedLandmark(null); engineRef.current?.stopDirectedMotion(); }
        }}
        basemapStyle={basemapStyle} onChangeBasemapStyle={actions.changeBasemapStyle}
        onOpenSettings={() => setReadSettingsOpen(true)}
        onPickPlace={(p) => { if ('kind' in p) { engineRef.current?.flyToLatLon(p.lat, p.lon, p.zoom, 40); return; } setSelectedLandmark(p); engineRef.current?.flyToLatLon(p.lat, p.lon, 13.23, 54); }}
        hasStageActs={Boolean(stageCartridge && stageCartridge.acts.length > 0)}
      />}

      {isShowcaseHome && HomeShowcaseComp && (
        <HomeShowcaseComp
          activeIndex={showcaseIdx} onIndexChange={setShowcaseIdx} engine={engineRef.current} telemetry={telemetry}
          takenOver={takenOver} onProgramFlyStart={() => setTakenOver(false)} syncedTodayPlan={syncedTodayPlan}
          hasLocalReadingProgress={hasLocalReadingProgress} localTodayBookId={localTodayBookId} localTodayChapter={localTodayChapter}
          resumeBook={hasLocalReadingProgress ? { id: book.id, shortName: book.shortName, chapter } : null}
          isDarkBackdrop={isDarkStageBackdrop} embedMode={embedMode} embedBottomOffset={liveBottomOffset}
          onWatchAndListen={(sc) => { setSelectedLandmark(null); setSelectedRouteId(null); actions.selectChapter(sc.bookId, sc.chapter); actions.goToRead(); if (!playback.playing) playback.toggle(); }}
          onOpenSpecial={launchSpecialChapter}
          onOpenAtlas={(sc) => { setJourneyViewMode('atlas'); engineRef.current?.stopDirectedMotion(); engineRef.current?.flyToLatLon(sc.lat, sc.lon, 6.2, 34); }}
          onOpenAtlasAuto={() => setJourneyViewMode('atlas')} onResumeReading={() => actions.goToRead()}
        />
      )}

      {activeTab === 'journey' && journeyViewMode === 'atlas' && LandmarkCardComp && (selectedLandmark || museumPick || (activeStageCartridge && activeStageCartridge.acts.length > 0)) && (
        <LandmarkCardComp
          compact={Boolean(museumPick)} activeEra={activeEra} selectedLandmark={selectedLandmark} activeStageCartridge={activeStageCartridge} activeActIndex={activeActIndex}
          onSelectEra={(era) => { triggerHaptic('selection'); setActiveEra(era); engineRef.current?.setEraFilter(era); }}
          onSelectStageAct={(idx) => { const act = activeStageCartridge?.acts[idx]; if (!act) return; triggerHaptic('selection'); setActiveActIndex(idx); engineRef.current?.applyStageAct(act); }}
          onCloseStage={() => { setActiveStageCartridge(null); engineRef.current?.unmountStage(); }}
          onCloseLandmark={() => setSelectedLandmark(null)}
          {...cardActions}
        />
      )}

      {peek.landmark && peek.Comp && <peek.Comp landmark={peek.landmark} ready={mapFirstFrameReady} engineRef={engineRef} onOpen={() => { setSelectedLandmark(peek.landmark); engineRef.current?.flyToLatLon(peek.landmark!.lat, peek.landmark!.lon, 12.6, 56); }} />}{peek.route && peek.RouteComp && <peek.RouteComp view={peek.route} ready={mapFirstFrameReady} engineRef={engineRef} onOpen={() => { setTakenOver(false); setActiveTab('read'); }} />}
      {activeTab === 'read' && (readPick || museumPick) && LandmarkCardComp && (
        <LandmarkCardComp
          compact activeEra={activeEra} selectedLandmark={readPick?.kind === 'landmark' ? readPick.landmark : null}
          selectedRoute={readPick?.kind === 'route' ? readPick.route : null} activeStageCartridge={null} activeActIndex={0}
          onSelectEra={() => {}} onSelectStageAct={() => {}} onCloseStage={() => {}}
          onCloseLandmark={() => setReadPick(null)} onCloseRoute={() => { setReadPick(null); engineRef.current?.setSelectedRoute(null); }}
          {...cardActions}
        />
      )}

      {activeTab === 'read' && (
        <div
          style={
            embedMode && liveBottomOffset > 0 && !hideStageDock
              ? { position: 'absolute', inset: 0, bottom: `${liveBottomOffset}px`, pointerEvents: 'none' }
              : undefined
          }
        >
          <StagePlayBar
            hideDock={hideStageDock} book={book} chapter={chapter}
            verseNo={subtitleVerse} verseText={subtitleVerse !== null ? verses?.find((r) => r.verse === subtitleVerse)?.text ?? null : null}
            loading={versesLoading} loadFailed={versesFailed} playing={hideStageDock ? shellPlaying : playback.playing}
            onTogglePlay={playback.toggle} onStepChapter={actions.stepChapter} onOpenPicker={() => setPickerOpen(true)}
            textExpanded={textExpanded} onToggleTextExpanded={() => setTextExpanded((v) => !v)}
            verses={verses} activeVerseNo={currentVerse} onPickVerse={actions.versePicked} onScrollVerse={actions.verseScrolled}
            onJumpToLandmark={actions.jumpToLandmark} takenOver={takenOver && !showCreationSpace} onResumeDirector={actions.resumeDirector}
            cosmicDark={isDarkStageBackdrop} overText={scriptureOpen}
          />
        </div>
      )}

      <SeamlessOverlayPanels
        activeTab={activeTab} embedMode={embedMode} book={book} chapter={chapter} verses={verses}
        versesLoading={versesLoading} versesFailed={versesFailed} currentVerse={currentVerse} playing={playback.playing}
        followMap={followMap} scriptureOpen={scriptureOpen} scriptureSnap={scriptureSnap} pickerOpen={pickerOpen}
        loginOpen={loginOpen} settingsOpen={readSettingsOpen} labelScaleIndex={labelScaleIndex}
        thematicOverlays={thematicOverlays} personKey={personKey} bookBeats={bookBeats} beatActors={beatActors}
        chapterActors={chapterActors} selectedRouteIds={routeCompare.selectedRouteIds} accountSession={accountSession}
        completedCount={completedChapters.length} syncedTodayPlan={syncedTodayPlan}
        askBibleMounted={askBibleTab.askBibleMounted} askBibleTarget={askBibleTab.askBibleTarget}
        todayPlanSummary={{
          dayIndex: todayPlan.dayIndex, doneCount: todayPlan.doneCount,
          chaptersLength: todayPlan.chapters.length, nextUnread: todayPlan.nextUnread,
        }}
        onChangeSnap={setScriptureSnap} onCloseScripture={() => setScriptureOpen(false)}
        onSelectChapter={actions.selectChapter} onStepChapter={actions.stepChapter}
        onVerseScrolled={actions.verseScrolled} onVersePicked={actions.versePicked}
        onToggleFollowMap={() => setFollowMap((v) => !v)} onJumpToLandmark={actions.jumpToLandmark}
        onOpenPicker={() => setPickerOpen(true)} onClosePicker={() => setPickerOpen(false)}
        onOpenLogin={() => setLoginOpen(true)} onCloseLogin={() => setLoginOpen(false)}
        onCloseSettings={() => setReadSettingsOpen(false)} onChangeLabelScaleIndex={changeLabelScaleIndex}
        onChangeThematicOverlays={changeThematicOverlays} onChangeSession={setAccountSession}
        onClosePerson={() => setPersonKey(null)} onJumpPersonVerse={actions.jumpPersonVerse}
        onGoToRead={actions.goToRead} onEnterDeepSpace={triggerEnterSpace} onBackToLegacy={onClose}
        onSelectTodayPlanChapter={actions.selectPlanChapter} onSelectJourneyToRead={actions.selectJourneyToRead}
        compare={routeCompare} onCloseCatalog={() => setActiveTab('read')}
        onJumpTodayPlanDefault={actions.jumpTodayPlanDefault} onOpenSpecialChapter={launchSpecialChapter}
        museumFocus={museumFocus} museumCityId={museumCityId} museumCardId={museumCardId} onMuseumTargetOpened={() => { setMuseumCityId(undefined); setMuseumCardId(undefined); }}
        onOpenMuseumCard={cardActions.onOpenMuseumCard} onCloseMapCards={() => { setMuseumPick(null); setSelectedLandmark(null); setReadPick(null); }}
        onOpenMuseum={() => actions.selectTab('museum')} onOpenJourney={() => actions.selectTab('journey')} onCloseMuseum={leaveMuseum}
        onFocusMuseumSiteIn3D={focusMuseumSiteIn3D} onShowMuseumLandmark={showMuseumLandmark} onCloseMuseumFocus={() => { museumFocusActiveRef.current = false; setMuseumFocus(null); }}
        onReopenMuseumCity={(cityId) => { museumFocusActiveRef.current = false; setMuseumCityId(cityId); setMuseumCardId(undefined); actions.selectTab('museum'); }}
      />
      {SpecialStagePortalComp && (
        <SpecialStagePortalComp
          activeEntry={specialPortal?.entry ?? null} phase={specialPortal?.phase ?? 'idle'} matchedEntry={matchedSpecial}
          showEntryPill={activeTab === 'read' && !scriptureOpen && !pickerOpen && !loginOpen && !readSettingsOpen && !readPick && !tableauUrl}
          onLaunch={launchSpecialChapter} onSkipFlight={skipSpecialFlight} onClose={closeSpecialPortal}
        />
      )}

      {CastStripComp && <CastStripComp
        visible={scaleRulerVisible && activeTab === 'read'}
        actors={chapterActors} activeKeys={activeCastKeys}
        dark={isDarkStageBackdrop || telemetry.zoom < 3.0} onPickPerson={setPersonKey}
      />}

      {/* 「本章演出」浮层：分镜条 + 本章地点 + 考据微卡 */}
      {StagePanelComp && (
        <StagePanelComp cartridge={stageCartridge} engineRef={engineRef} activeActIndex={activeActIndex} onActiveActChange={setActiveActIndex} />
      )}

      {ScaleOverlayComp && <ScaleOverlayComp
        visible={scaleRulerVisible} telemetry={telemetry} isDarkBackdrop={isDarkStageBackdrop} selectedCiv={selectedCiv}
        canResumeDirector={activeTab === 'read' || Boolean(selectedLandmark)} takenOver={takenOver}
        stagePlaceLabel={(chapterShots ? shotStillPlace : null) ?? (currentBeat?.stage && !journeyDestId ? currentBeat.stage.label : castLandmark?.name) ?? selectedLandmark?.name ?? null} hasStageTarget={Boolean(castPlace || selectedLandmark || stageCartridge?.stage)}
        activeEra={activeEra} bookEraId={book.eraId} basemapStyle={basemapStyle} onChangeBasemapStyle={actions.changeBasemapStyle}
        onSyncEraFilter={(e) => { setActiveEra(e); engineRef.current?.setEraFilter(e); }}
        onRunTimelineAction={(s, b, fn) => engineRef.current?.setTimelineStop(s, b, fn)}
        onCloseCiv={() => setSelectedCiv(null)} onEnterDeepSpace={triggerEnterSpace} onUserTakeover={() => setTakenOver(true)}
        onResumeFocus={() => { if (activeTab === 'read' && chapterShots && shotMode === 'shot') { const at = activeShotStagePlace(); setTakenOver(true); if (at) engineRef.current?.flyToLatLon(at.lat, at.lon, 13.23, 54); } else if (activeTab === 'read') { if (!followMap) setFollowMap(true); actions.resumeDirector(); } else if (selectedLandmark) { engineRef.current?.flyToLatLon(selectedLandmark.lat, selectedLandmark.lon, 13.23, 54); } }}
        onFlyToCiv={(civ) => { setSelectedCiv(civ); setTakenOver(true); engineRef.current?.flyToLatLon(civ.lat, civ.lon, 4.8, 18); }}
        onFlyToHolyLand={() => { setSelectedCiv(null); setTakenOver(true); engineRef.current?.flyToLatLon(31.8, 35.2, 7.6, 36); }}
        onScrubCamera={(z, p) => engineRef.current?.setScaleZoom(z, p, true)} onEaseCamera={(z, p) => engineRef.current?.setScaleZoom(z, p, false)}
      />}

      <SeamlessJourneyDock
        activeTab={activeTab}
        showJourneyCard={journeyViewMode === 'atlas' && !(tribeTour.value.active && thematicOverlays.tribes)}
        embedMode={embedMode}
        embedBottomOffset={liveBottomOffset}
        isDarkStageBackdrop={isDarkStageBackdrop}
        showHalfCaption={scriptureOpen && scriptureSnap === 'half'}
        cinemaCaption={cinemaCaption}
        selectedRoute={selectedRoute}
        book={book}
        completedCount={completedChapters.length}
        nextUnreadChapter={todayPlan.nextUnread}
        cardOpen={Boolean(selectedLandmark || museumFocus || (activeStageCartridge && activeStageCartridge.acts.length > 0))}
        onClearSelectedRoute={routeCompare.clearCompareRoutes}
        onGoToRead={actions.goToRead}
        onStartNextUnread={() => { setChapter(todayPlan.nextUnread); actions.goToRead(); }}
        onSelectTab={actions.selectTab}
      />
    </div>
  );
}
