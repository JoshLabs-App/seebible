/**
 * 无缝 3D 圣经世界地球引擎（总控类）
 *
 * 将样式构建、古水系与矢量层、GeoJSON 曲线、HiDPI 铭牌、9 大 3D 锚点 + 创世聚落
 * 与 Three.js CustomLayer 下沉至 src/engine/seamless/* 子模块。
 */

import { bindDeepSpacePull } from './seamless/deepSpacePull';
import * as maplibregl from 'maplibre-gl';
import { applyMapLabelAppearance, bindMapLabelTheme } from './seamless/mapLabelTheme';
import { installMapLabelProbe } from './seamless/mapLabelProbe';
import { applyEdenVoid } from './seamless/edenVoid';
import { applyScaleZoomOnMap, POST_CREATION_LAYER_IDS, runApproachShot, runDriftOrbit, sameIdSet, syncMacroLayersState, type MacroLayerState } from './seamless/cameraApproach';
import type { TimelineStopId } from '../data/eraRulerSpec';
import type * as THREE from 'three';
import type { ChapterAct, StageManifest } from '../cartridges/types';
import type { MountedStageRuntime, StageBuildEnv } from './StageDirector';
import type { CreationMapPhase } from '../data/creationChapterSpec';
import type { EdenMapPhase } from '../data/edenChapterSpec';
import type { BookChapterRoute } from '../data/beats/bookRoute';
import { warmFullBibleRoutes, type BibleEraId, type BibleRouteSpec } from '../data/bibleAllRoutes';
import { applyLabelScale } from './seamless/labelScale';
import { DEFAULT_THEMATIC_OVERLAYS, type ThematicOverlayState } from './seamless/thematicOverlayTypes';
import {
  computeLonLatBounds, ensurePmtilesProtocol, formatScaleLabel, THREE_ANCHOR_TELEMETRY, transformDemTileRequest,
  type ActiveAnchorRuntime, type AnchorBuildEnv, type SeamlessAtlasCallbacks, type SeamlessBasemapStyle, type SeamlessEngineInitOptions, type SeamlessQuickTarget,
} from './seamless/typesAndTargets';
import { buildSeamlessBasemapStyle } from './seamless/basemapStyleBuilder';
import { BasemapTransitionController } from './seamless/basemapTransition';
import { map3dModelsOn, onMuseumFocusChange } from './seamless/museumFocusState';
import { flightTargetOf, setDemFlightFreeze, warmOpeningDem } from './seamless/demPackProtocol';
import { announceMapFirstFrame, bootFirstFrame, dismissBootCurtain } from '../utils/bootCurtain';
import type { RouteTransitionSpec } from '../data/journeys/types';
import type { VoyageDebugState, VoyageRunOptions } from './seamless/voyageDirector';
import type { VoyageSlot } from './seamless/voyageSlot';
import type { ThreeStageContext, ThreeStageController } from './seamless/threeStageBridge';
import { startAtlasMotionLoop } from './seamless/motionLoopController';

type PostBootLayersApi = typeof import('./seamless/postBootLayers');
type ChapterOverlayCtrl = InstanceType<PostBootLayersApi['BookChapterOverlayController']>;

export {
  SEAMLESS_QUICK_TARGETS, type SeamlessAtlasCallbacks, type SeamlessBasemapStyle,
  type SeamlessCameraTelemetry, type SeamlessEngineInitOptions, type SeamlessInitialCamera, type SeamlessQuickTarget,
} from './seamless/typesAndTargets';

export class SeamlessAtlasEngine {
  private map: maplibregl.Map;
  private callbacks: SeamlessAtlasCallbacks;
  private isDisposed = false;
  private currentEra: BibleEraId | 'all' = 'all';
  private timelineStop: TimelineStopId | null = null;
  private chapterFocusIds: Set<string> | null = null;
  private selectedRouteIds: string[] = [];
  private hoveredRouteId: string | null = null;
  private chapterOverlay: ChapterOverlayCtrl | null = null;
  private postBootApi: PostBootLayersApi | null = null;
  private pendingOverlay: {
    route?: { route: BookChapterRoute | null; activeChapter: number; completedChapters?: readonly number[] };
    active?: { activeChapter: number; completedChapters?: readonly number[] };
    playback?: { playing: boolean; verse: number; chapterKey: string };
  } = {};
  private motionCleanup: (() => void) | null = null;
  private directedMoveToken = 0;
  private lastInteractionMs = performance.now();
  private viewportOccluded = false;
  private narratingActive = false;
  private basemapStyle: SeamlessBasemapStyle = 'parchment';
  private threeRenderer: THREE.WebGLRenderer | null = null;
  private threeCamera: THREE.Camera | null = null;
  private anchorRuntimes: ActiveAnchorRuntime[] = [];
  private genericSettlementCache = new Map<string, ActiveAnchorRuntime>();
  private mountedStage: MountedStageRuntime | null = null;
  private creationPhase: CreationMapPhase | EdenMapPhase = 'off';
  private showcaseCleanMode = false;
  private hasUserInteracted = false;
  private stageContext: ThreeStageContext | null = null;
  private threeBridge: ThreeStageController | null = null;
  private unwatchMuseumFocus: (() => void) | null = null;
  private threeBridgePromise: Promise<ThreeStageController | null> | null = null;
  private threeLayerMounted = false;
  private pendingStageMount: { manifest: StageManifest; initialAct?: ChapterAct; flyCamera?: boolean } | null = null;
  private animStartMs = performance.now();
  private deepSpaceTriggered = false;
  private wheelCleanup: (() => void) | null = null;
  private themeCleanup: (() => void) | null = null;
  private thematicOverlays: ThematicOverlayState = { ...DEFAULT_THEMATIC_OVERLAYS };
  private thematicOverlaysLoaded = false;
  private macroState: MacroLayerState = { ctrl: null, loading: false, era: 'genesis', visible: true };
  private syncMacro = () => {
    syncMacroLayersState(this.macroState, this.map, this.map.getZoom(), () => this.isDisposed, (c) => this.callbacks.onSelectCivilization?.(c));
  };

  private flyMap(opts: maplibregl.FlyToOptions): void {
    this.lastInteractionMs = performance.now();
    setDemFlightFreeze(true, flightTargetOf(opts));
    this.map.flyTo(opts);
  }

  private imageryUrl: string;
  private basemapTransition = new BasemapTransitionController();
  private voyageSlot: VoyageSlot | null = null;
  private voyageLoading = false;
  private postBootPromise: Promise<void> | null = null;
  private firstFrameReady = false;

  constructor(
    container: HTMLElement,
    callbacks: SeamlessAtlasCallbacks = {},
    options?: SeamlessEngineInitOptions,
  ) {
    this.callbacks = callbacks;
    if (options?.initialEra) { this.currentEra = options.initialEra; if (options.initialEra !== 'all') this.macroState.era = options.initialEra; }
    if (options?.initialShowcaseClean) this.showcaseCleanMode = true;
    ensurePmtilesProtocol();
    warmOpeningDem(options?.initialCamera);

    this.imageryUrl =
      (import.meta.env.VITE_SEAMLESS_IMAGERY_URL as string | undefined) ??
      'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}';
    const demUrl =
      (import.meta.env.VITE_SEAMLESS_DEM_URL as string | undefined) ??
      'dempack://{z}/{x}/{y}';

    const isCompactDevice =
      typeof window !== 'undefined' &&
      (window.innerWidth <= 900 || /Android|iPhone|iPad/i.test(navigator.userAgent));
    const bigPhoneCache = ((navigator as { deviceMemory?: number }).deviceMemory || 0) >= 4;
    const styleSpec = buildSeamlessBasemapStyle(this.imageryUrl, demUrl, 12);
    const initCam = options?.initialCamera;
    this.map = new maplibregl.Map({
      container,
      style: styleSpec,
      center: initCam ? [initCam.lon, initCam.lat] : [35.2354, 31.778],
      zoom: initCam ? initCam.zoom : 13.23,
      pitch: initCam ? initCam.pitch : 54,
      bearing: initCam ? initCam.bearing : 0,
      maxPitch: 74,
      // 缩小可一直退到太空（-2 为 MapLibre 下限，地球缩成星空里一颗小球）
      minZoom: -2,
      maxZoom: 18.5,
      pixelRatio: Math.min(window.devicePixelRatio || 1, isCompactDevice ? 1.65 : 2),
      // 手机按内存分档：4 GB 以上留 32 张瓦片 3 层，来回缩放少重下（D-506）
      maxTileCacheSize: isCompactDevice ? (bigPhoneCache ? 32 : 18) : 56,
      maxTileCacheZoomLevels: isCompactDevice ? (bigPhoneCache ? 3 : 2) : 5,
      fadeDuration: 150,
      dragPan: { linearity: 0.3, maxSpeed: 450, deceleration: 7000 },
      attributionControl: false,
      transformRequest: (url) => transformDemTileRequest(url),
      localIdeographFontFamily:
        "'PingFang SC', -apple-system, 'Hiragino Sans GB', 'Noto Sans SC', 'Microsoft YaHei', sans-serif",
    });
    this.setBottomInset(0); installMapLabelProbe(this.map); // 开图就带好底部边距，免得首屏画好后再整屏重排一次
    this.themeCleanup = bindMapLabelTheme(this.map, () => this.isDisposed, () => this.basemapStyle);

    this.wheelCleanup = bindDeepSpacePull(container, {
      getZoom: () => this.map.getZoom(),
      isBlocked: () => this.isDisposed || this.deepSpaceTriggered,
      onTrigger: () => { this.deepSpaceTriggered = true; this.callbacks.onEnterDeepSpace?.(); },
    });

    (window as unknown as { __seebibleMap?: maplibregl.Map }).__seebibleMap = this.map; // 调试 / 自动验收用
    this.map.on('style.load', () => {
      if (this.isDisposed) return;
      void import('./seamless/ancientWaterwaysLayers').then(({ addAncientWaterwaysLayers }) => {
        if (!this.isDisposed && this.map.getStyle()) addAncientWaterwaysLayers(this.map, this.basemapStyle === 'parchment' && !this.creationPhase.startsWith('eden_'));
      });
      try {
        if (this.map.getZoom() > 5.0 && this.creationPhase === 'off') this.syncVisibleLayers();
      } catch (err) { console.error('[SeamlessAtlas] vector layers init failed:', err); }
      try {
        if (this.shouldWarmThreeLayer()) { if (this.creationPhase !== 'off' || this.pendingStageMount) this.ensureThreeBridge(); else void bootFirstFrame.then(() => this.ensureThreeBridge()); } // 缩放近不再拉 three（D-518），创世 / 舞台 / 载具要用时才拉
      } catch (err) { console.error('[SeamlessAtlas] 3D anchor layer init failed:', err); }
      if (options?.initialBasemapStyle && options.initialBasemapStyle !== 'parchment') this.setBasemapStyle(options.initialBasemapStyle);
      if (this.creationPhase !== 'off') this.setCreationPrimevalPhase(this.creationPhase);
      this.applyThematicOverlays(); void import('./seamless/apostleMissionWatch').then((m) => m.watchApostleMission(this.map, () => this.isDisposed));
      this.emitTelemetry();
      const onFirstLoaded = () => {
        if (this.isDisposed || !this.map.loaded()) return;
        this.map.off('render', onFirstLoaded);
        dismissBootCurtain();
        announceMapFirstFrame();
      };
      this.map.on('render', onFirstLoaded);
      this.map.once('idle', () => {
        if (this.isDisposed) return;
        this.firstFrameReady = true; this.map.off('render', onFirstLoaded); dismissBootCurtain(); announceMapFirstFrame();
        this.syncVisibleLayers();
        this.startMotionLoop();
      });
    });
    this.map.on('move', () => {
      if (this.isDisposed) return;
      this.lastInteractionMs = performance.now();
      if (this.firstFrameReady && !this.showcaseCleanMode) this.syncMacro();
      this.emitTelemetry();
    });
    this.map.on('moveend', () => setDemFlightFreeze(false));
    this.unwatchMuseumFocus = onMuseumFocusChange(() => { if (map3dModelsOn()) this.ensureThreeBridge(); this.map.triggerRepaint(); });
    this.map.on('zoomend', () => { if (this.map.getZoom() > 5.0) this.syncVisibleLayers(false); });

    const notifyUserGesture = (e: { type?: string; originalEvent?: unknown }) => {
      if (e.type === 'dragstart') setDemFlightFreeze(false);
      if (this.isDisposed || !e.originalEvent) return;
      this.hasUserInteracted = true; this.lastInteractionMs = performance.now(); this.directedMoveToken++;
      this.callbacks.onUserGesture?.();
    };
    this.map.on('click', (e) => {
      this.lastInteractionMs = performance.now();
      // 地图上的人物立牌不接点击，点击穿透给地图；看人物只从下方人物栏点名字（JOSHUA 2026-12-16）
      if (!this.isDisposed) this.callbacks.onMapTap?.(e.lngLat.lat, e.lngLat.lng, this.map.getZoom());
    });
    for (const ev of ['dragstart', 'zoomstart', 'rotatestart', 'pitchstart'] as const) this.map.on(ev, notifyUserGesture);

    (window as unknown as {
      __jumpSeamlessCamera?: (lat: number, lon: number, zoom: number, pitch?: number, bearing?: number) => void;
    }).__jumpSeamlessCamera = (lat, lon, zoom, pitch = 28, bearing = 0) => {
      if (this.isDisposed) return;
      this.stopDirectedMotion();
      this.callbacks.onUserGesture?.();
      this.map.jumpTo({ center: [lon, lat], zoom, pitch, bearing });
    };
  }

  private ensurePostBootLayers(): Promise<void> {
    if (this.postBootPromise) return this.postBootPromise;
    this.postBootPromise = Promise.all([warmFullBibleRoutes(), import('./seamless/postBootLayers')])
      .then(([, api]) => {
        if (this.isDisposed || !this.map.getStyle()) return;
        this.postBootApi = api;
        api.addAncientWaterwaysLayers(
          this.map,
          this.basemapStyle === 'parchment' && !this.creationPhase.startsWith('eden_'),
        );
        api.addModernReferenceLayers(this.map, () => this.basemapStyle);
        api.addSettlementLayers(this.map, this.currentEra);
        this.setupRoutesAndLandmarks(api);
        applyMapLabelAppearance(this.map, this.basemapStyle);
        const marksSrc = this.map.getSource('bible-landmarks') as maplibregl.GeoJSONSource | undefined;
        marksSrc?.setData(api.buildLandmarksGeoJson(this.currentEra, this.chapterFocusIds));
        api.watchLandmarkPictures(this.map, () => this.mountedStage !== null);
        api.watchRouteEmphasis(this.map, () => this.refreshRoutesSource()); // 换章 / 开关时重建路线：本章醒目、其余细淡（D-399）
        if (!this.chapterOverlay) {
          this.chapterOverlay = new api.BookChapterOverlayController(this.map, (ch) =>
            this.callbacks.onSelectBookChapter?.(ch),
          );
        }
        this.chapterOverlay.setup();
        const { route: pr, active: pa, playback: pp } = this.pendingOverlay;
        this.pendingOverlay = {};
        if (pr) this.chapterOverlay.setBookChapterRoute(pr.route, pr.activeChapter, pr.completedChapters);
        if (pa) this.chapterOverlay.setActiveBookChapter(pa.activeChapter, pa.completedChapters);
        if (pp) this.chapterOverlay.setPlaybackState(pp.playing, pp.verse, pp.chapterKey);
        this.syncPostCreationVisibility();
        this.setJacobEsauFocusVisible(this.jacobFocusAllowed);
        this.map.triggerRepaint();
      })
      .catch((err) => {
        this.postBootPromise = null;
        console.error('[SeamlessAtlas] lazy postBootLayers failed:', err);
      });
    return this.postBootPromise;
  }

  private syncPostCreationVisibility(): void {
    const hide = this.creationPhase !== 'off' || this.showcaseCleanMode;
    const vis = hide ? 'none' : 'visible';
    for (const id of POST_CREATION_LAYER_IDS) if (this.map.getLayer(id)) this.map.setLayoutProperty(id, 'visibility', vis);
    this.chapterOverlay?.setSuppressed(hide);
  }
  private syncVisibleLayers(includeMacro = true): void {
    if (this.isDisposed || this.showcaseCleanMode) return;
    if (!this.postBootPromise) void this.ensurePostBootLayers();
    if (includeMacro) this.syncMacro();
  }
  public withMap(fn: (map: maplibregl.Map) => void): void { // 样式就绪后执行，给首页图片层用（D-518）
    if (this.firstFrameReady && !this.isDisposed) fn(this.map); else this.map.once('load', () => { if (!this.isDisposed) fn(this.map); });
  }

  public setShowcaseCleanMode(clean: boolean): void {
    if (this.showcaseCleanMode === clean) return;
    this.showcaseCleanMode = clean;
    if (!clean && this.firstFrameReady) this.syncVisibleLayers();
    this.syncPostCreationVisibility();
    this.map.triggerRepaint();
  }

  private setupRoutesAndLandmarks(api: PostBootLayersApi): void {
    api.addRoutesAndLandmarksLayers(this.map, this.currentEra, this.selectedRouteIds, this.hoveredRouteId, this.basemapStyle);
    api.bindRoutesAndLandmarksInteractions(this.map, {
      getSelectedRouteIds: () => this.selectedRouteIds,
      getHoveredRouteId: () => this.hoveredRouteId,
      setHoveredRouteId: (id) => { this.hoveredRouteId = id; },
      setSelectedRoute: (id) => this.setSelectedRoute(id),
      refreshRoutesSource: () => this.refreshRoutesSource(),
      flyToLandmark: (spec) => this.flyToLatLon(spec.lat, spec.lon, 13.23, 54),
      onSelectLandmark: (spec) => this.callbacks.onSelectLandmark?.(spec),
      onSelectRoute: (spec) => this.callbacks.onSelectRoute?.(spec),
    });
  }

  private shouldWarmThreeLayer(): boolean {
    return map3dModelsOn() || this.creationPhase !== 'off' || this.pendingStageMount !== null || Boolean(this.voyageSlot?.isActive());
  }

  private ensureThreeBridge(): void {
    if (this.isDisposed || this.threeBridgePromise) return;
    this.threeBridgePromise = import('./seamless/threeStageBridge')
      .then(({ createThreeStageController }) => {
        if (this.isDisposed) return null;
        const bridge = createThreeStageController();
        this.threeBridge = bridge;
        this.mountThreeLayerIfReady();
        return bridge;
      })
      .catch((err) => {
        this.threeBridgePromise = null;
        console.error('[SeamlessAtlas] lazy threeStageBridge load failed:', err);
        return null;
      });
  }

  private mountThreeLayerIfReady(): void {
    if (this.isDisposed || !this.threeBridge || this.threeLayerMounted || !this.map.getStyle()) {
      return;
    }
    this.threeLayerMounted = true;
    this.threeBridge.mountLayer({
      map: this.map,
      isDisposed: () => this.isDisposed,
      getCurrentEra: () => this.currentEra,
      getTimelineStop: () => this.timelineStop,
      getBasemapStyle: () => this.basemapStyle,
      getChapterFocusIds: () => this.chapterFocusIds,
      getCreationPhase: () => this.creationPhase,
      getAnimStartMs: () => this.animStartMs,
      getGenericCache: () => this.genericSettlementCache,
      getMountedStage: () => this.mountedStage,
      onSetRenderer: (renderer, camera) => { this.threeRenderer = renderer; this.threeCamera = camera; },
      onSetAnchorRuntimes: (runtimes) => { this.anchorRuntimes = runtimes; },
      getAnchorRuntimes: () => this.anchorRuntimes,
      onMounted: (ctx, _env: AnchorBuildEnv) => { this.stageContext = ctx; },
      isViewportOccluded: () => this.viewportOccluded || document.hidden,
      isActiveMotionWindow: () => this.narratingActive || performance.now() - this.lastInteractionMs < 6000,
      isShowcaseClean: () => this.showcaseCleanMode && !this.hasUserInteracted,
      renderVoyageVehicle: (ctx) => this.voyageSlot?.renderThreeVehicle(ctx) ?? false,
    });
    if (this.pendingStageMount) {
      const pending = this.pendingStageMount;
      this.pendingStageMount = null;
      this.mountStage(pending.manifest, pending.initialAct, pending.flyCamera);
    }
    this.map.triggerRepaint();
  }

  public setBasemapStyle(style: SeamlessBasemapStyle): void {
    this.basemapStyle = style;
    // 委托给 basemapTransition 同步切换 ancient-ocean-vector / ancient-ocean-shore 等古沙盘层与卫星层
    this.basemapTransition.apply(this.map, style, this.imageryUrl, () => this.isDisposed, () => {
      applyMapLabelAppearance(this.map, style);
    });
  }

  public getBasemapStyle(): SeamlessBasemapStyle {
    return this.basemapStyle;
  }

  public setCreationPrimevalPhase(phase: CreationMapPhase | EdenMapPhase): void {
    const prev = this.creationPhase; this.creationPhase = phase;
    const isEden = phase.startsWith('eden_');
    if (phase !== 'off') this.ensureThreeBridge();
    this.threeBridge?.syncCreationPhase(phase);
    applyEdenVoid(this.map, isEden ? (phase as EdenMapPhase) : null);
    const hidePostCreation = phase !== 'off';
    this.macroState.visible = !hidePostCreation; this.macroState.ctrl?.setVisible(!hidePostCreation);
    const wasHidden = prev !== 'off';
    if (hidePostCreation !== wasHidden || hidePostCreation) {
      if (this.map.isStyleLoaded()) this.syncPostCreationVisibility();
      else this.map.once('style.load', () => this.syncPostCreationVisibility());
    }
    this.map.triggerRepaint();
  }

  public setViewportOccluded(occluded: boolean): void {
    if (this.viewportOccluded === occluded) return;
    this.viewportOccluded = occluded;
    if (!occluded && !this.isDisposed) { this.lastInteractionMs = performance.now(); this.map.triggerRepaint(); }
  }

  public setNarratingActive(active: boolean): void {
    if (this.narratingActive === active) return;
    this.narratingActive = active;
    if (active && !this.isDisposed) { this.lastInteractionMs = performance.now(); this.map.triggerRepaint(); }
  }

  private startMotionLoop(): void {
    if (this.motionCleanup) return;
    this.motionCleanup = startAtlasMotionLoop({
      map: this.map, isDisposed: () => this.isDisposed, isOccluded: () => this.viewportOccluded,
      isNarrating: () => this.narratingActive, getLastInteractionMs: () => this.lastInteractionMs,
      getBasemapStyle: () => this.basemapStyle, getAnimStartMs: () => this.animStartMs, getPostBootApi: () => this.postBootApi,
    });
  }

  private refreshRoutesSource(): void {
    if (!this.postBootApi) return;
    (this.map.getSource('bible-routes') as maplibregl.GeoJSONSource | undefined)?.setData(
      this.postBootApi.buildRoutesGeoJson(this.currentEra, this.selectedRouteIds, this.hoveredRouteId, this.chapterFocusIds),
    );
    (this.map.getSource('bible-routes-endpoints') as maplibregl.GeoJSONSource | undefined)?.setData(this.postBootApi.buildRouteEndpointsGeoJson(this.selectedRouteIds));
  }

  public setSelectedRoutes(routeIds: readonly string[]): void { // 多路线对比：最多 4 条，按顺序占对比色槽位 0–3
    const next = [...new Set(routeIds)].slice(0, 4);
    if (next.length === this.selectedRouteIds.length && next.every((id, i) => id === this.selectedRouteIds[i])) return;
    this.selectedRouteIds = next; this.refreshRoutesSource();
    if (this.firstFrameReady && !this.showcaseCleanMode && !this.postBootPromise) void this.ensurePostBootLayers();
  }

  public setSelectedRoute(routeId: string | null): void { this.setSelectedRoutes(routeId ? [routeId] : []); }

  public setEraFilter(era: BibleEraId | 'all'): void {
    this.currentEra = era;
    this.hoveredRouteId = null;
    if (this.firstFrameReady && !this.showcaseCleanMode && !this.postBootPromise) void this.ensurePostBootLayers();
    if (!this.postBootApi) return;
    this.refreshRoutesSource();
    const marksSrc = this.map.getSource('bible-landmarks') as maplibregl.GeoJSONSource | undefined;
    marksSrc?.setData(this.postBootApi.buildLandmarksGeoJson(era, this.chapterFocusIds));
    this.postBootApi.syncSettlementEmblemsForEra(this.map, era);
  }

  /** 读经时本章地名作主层，其余地名退成二级弱化层；传 null 回到按时代分层 */
  public setChapterFocusPlaces(ids: readonly string[] | null): void {
    const next = ids && ids.length > 0 ? new Set(ids) : null;
    if (sameIdSet(next, this.chapterFocusIds)) return;
    this.chapterFocusIds = next;
    if (!this.postBootApi) return;
    const marksSrc = this.map.getSource('bible-landmarks') as maplibregl.GeoJSONSource | undefined;
    marksSrc?.setData(this.postBootApi.buildLandmarksGeoJson(this.currentEra, next));
    this.refreshRoutesSource();
  }

  public setBookChapterRoute(route: BookChapterRoute | null, activeChapter: number, completedChapters?: readonly number[]): void {
    if (!this.chapterOverlay) { this.pendingOverlay.route = { route, activeChapter, completedChapters }; return; }
    this.chapterOverlay.setBookChapterRoute(route, activeChapter, completedChapters);
  }

  public setActiveBookChapter(activeChapter: number, completedChapters?: readonly number[]): void {
    if (!this.chapterOverlay) { this.pendingOverlay.active = { activeChapter, completedChapters }; return; }
    this.chapterOverlay.setActiveBookChapter(activeChapter, completedChapters);
  }

  public setChapterPlaybackState(playing: boolean, verse: number, chapterKey: string): void {
    if (!this.chapterOverlay) { this.pendingOverlay.playback = { playing, verse, chapterKey }; return; }
    this.chapterOverlay.setPlaybackState(playing, verse, chapterKey);
  }

  public flyToBookRouteOverview(instant = false): void {
    const route = this.chapterOverlay?.getRoute() ?? this.pendingOverlay.route?.route ?? null;
    const bounds = route ? computeLonLatBounds(route.nodes.map((n) => [n.lon, n.lat] as const)) : null;
    if (!bounds) return;
    this.directedMoveToken++;
    this.map.fitBounds(bounds, { padding: { top: 88, bottom: 220, left: 36, right: 36 }, pitch: 24, bearing: 0, duration: instant ? 0 : 1050, essential: true });
  }

  public flyToRoutesOverview(routes: readonly BibleRouteSpec[]): void {
    const bounds = computeLonLatBounds(routes.flatMap((r) => (r.wayPoints ?? []).map(([lat, lon]) => [lon, lat] as const)));
    if (!bounds) return;
    this.directedMoveToken++; this.map.fitBounds(bounds, { padding: { top: 96, bottom: 220, left: 36, right: 36 }, pitch: 24, bearing: 0, duration: 1050, essential: true });
  }

  public flyToRouteOverview(route: BibleRouteSpec): void { this.flyToRoutesOverview([route]); }

  public flyToTarget(target: SeamlessQuickTarget): void {
    this.setJacobEsauFocusVisible(target.id === 'jabbok_ch33' || target.id === 'holy_land');
    this.flyMap({ center: [target.lon, target.lat], zoom: target.zoom, pitch: target.pitch, bearing: target.bearing, speed: 1.35, curve: 1.55, essential: true });
  }

  public mountStage(manifest: StageManifest, initialAct?: ChapterAct, flyCamera = true): void {
    const flyToStage = () => {
      if (!flyCamera) return;
      const cam = initialAct?.cameraOffset;
      this.flyMap({ center: [manifest.lon + (cam?.dLon ?? 0), manifest.lat + (cam?.dLat ?? 0)], zoom: cam?.zoom ?? manifest.zoom, pitch: cam?.pitch ?? manifest.pitch, bearing: cam?.bearing ?? manifest.bearing, speed: 1.35, curve: 1.55, essential: true });
    };
    if (!this.stageContext || !this.threeBridge) {
      this.pendingStageMount = { manifest, initialAct, flyCamera };
      this.ensureThreeBridge();
      flyToStage();
      return;
    }
    this.pendingStageMount = null;
    this.mountedStage?.dispose?.();
    this.mountedStage = this.threeBridge.buildStageRuntime(
      manifest,
      this.stageContext.env,
      this.stageContext.sunColor,
      this.stageContext.hemiSky,
      this.stageContext.hemiGround,
    );
    if (initialAct) this.threeBridge.applyActToMountedStage(this.mountedStage, initialAct);
    flyToStage();
    this.map.triggerRepaint();
  }

  /** reframe：重新接管镜头时（点播放 / 取消接管），即使本幕没有镜头偏移也飞回舞台 */
  public applyStageAct(act: ChapterAct, reframe = false): void {
    if (!this.mountedStage || !this.threeBridge) {
      if (this.pendingStageMount) this.pendingStageMount.initialAct = act;
      return;
    }
    this.threeBridge.applyActToMountedStage(this.mountedStage, act);
    const { manifest } = this.mountedStage;
    const cam = act.cameraOffset;
    if (cam || reframe) {
      this.flyMap({ center: [manifest.lon + (cam?.dLon ?? 0), manifest.lat + (cam?.dLat ?? 0)], zoom: cam?.zoom ?? manifest.zoom, pitch: cam?.pitch ?? manifest.pitch, bearing: cam?.bearing ?? manifest.bearing, speed: 0.95, curve: 1.15, essential: true });
    }
    this.map.triggerRepaint();
  }

  public setCastStage(manifest: StageManifest | null): boolean {
    if (!manifest) {
      this.pendingStageMount = null;
      this.unmountStage();
    this.basemapTransition.dispose();
      return true;
    }
    if (!this.stageContext || !this.threeBridge) {
      this.ensureThreeBridge();
      return false;
    }
    this.mountedStage?.dispose?.();
    this.mountedStage = this.threeBridge.buildStageRuntime(
      manifest, this.stageContext.env, this.stageContext.sunColor,
      this.stageContext.hemiSky, this.stageContext.hemiGround,
    );
    this.map.triggerRepaint();
    return true;
  }

  public mountCustomStage(
    builder: (ctx: {
      env: StageBuildEnv; sunColor: THREE.Color; hemiSky: THREE.Color;
      hemiGround: THREE.Color; renderer: THREE.WebGLRenderer | null;
    }) => MountedStageRuntime | null,
  ): 'not_ready' | 'mounted' | 'empty' {
    if (!this.stageContext || !this.threeBridge) {
      this.ensureThreeBridge();
      return 'not_ready';
    }
    const next = builder({ ...this.stageContext, renderer: this.threeRenderer });
    if (!next) return 'empty';
    this.mountedStage?.dispose?.();
    this.mountedStage = next;
    this.map.triggerRepaint();
    return 'mounted';
  }

  public setStageFocusVerse(verse: number): void {
    this.mountedStage?.setFocusVerse?.(verse);
  }

  public unmountStage(): void {
    if (!this.mountedStage) return;
    this.mountedStage.dispose?.();
    this.mountedStage = null;
    this.map.triggerRepaint();
  }

  private jacobFocusAllowed = false;
  /** 读经页：只有创 31–33 章才允许雅各 / 以扫专属路线出现 */
  public allowJacobEsauFocus(allowed: boolean): void {
    this.jacobFocusAllowed = allowed;
    this.setJacobEsauFocusVisible(allowed);
  }

  public setJacobEsauFocusVisible(visible: boolean): void {
    const v = visible && this.jacobFocusAllowed && this.creationPhase === 'off' ? 'visible' : 'none';
    for (const id of ['bible-focus-routes-glow', 'bible-focus-routes-core', 'bible-focus-routes-esau']) {
      if (this.map.getLayer(id)) {
        this.map.setLayoutProperty(id, 'visibility', v);
      }
    }
  }

  public flyToJacobJourneyOverview(): void {
    this.jacobFocusAllowed = true;
    this.setJacobEsauFocusVisible(true);
    this.flyMap({ center: [36.2, 33.4], zoom: 5.8, pitch: 34, bearing: 0, speed: 1.35, curve: 1.5, essential: true });
  }

  public flyToLatLon(lat: number, lon: number, zoom = 13.0, pitch = 58, options?: { speed?: number; curve?: number; bearing?: number; duration?: number }): void { this.flyMap({ center: [lon, lat], zoom, pitch, bearing: options?.bearing, ...(options?.duration !== undefined ? { duration: options.duration } : { speed: options?.speed ?? 1.35 }), curve: options?.curve ?? 1.48, essential: true }); }
  /** 章节大画面与地图衔接（D-492）：经纬度在页面上的像素位置；以它为不动点推近 / 拉远（打开推进画面、关闭拉回地图） */
  public projectLatLonToClient(lat: number, lon: number): { x: number; y: number } | null { if (this.isDisposed) return null; const p = this.map.project([lon, lat]), r = this.map.getContainer().getBoundingClientRect(); return { x: r.left + p.x, y: r.top + p.y }; }
  public zoomAroundLatLon(lat: number, lon: number, dz: number, ms: number): void { if (!this.isDisposed) { this.directedMoveToken++; this.map.easeTo({ zoom: Math.min(16.2, Math.max(-2, this.map.getZoom() + dz)), around: [lon, lat], duration: ms, essential: true }); } }
  /** 底部浮层（经文卡 + 底栏）挡住的高度：地图把可视中心上移到露出的区域 */
  private insetLocked = false; public lockBottomInset(on: boolean): void { this.insetLocked = on; if (on && !this.isDisposed) this.map.setPadding({ top: 0, left: 0, right: 0, bottom: 0 }); } // 嵌入页按路线取景（D-548）：整窗都是地图，底部不留浮层的位置
  public setBottomInset(px: number, smooth = false, minShare = 0.4): void {
    if (this.isDisposed || this.insetLocked) return;
    if (this.map.isMoving()) { this.map.once('moveend', () => this.setBottomInset(px, true, minShare)); return; } // 飞行中改边距会让镜头停在半路：等落地后再缓移
    // 焦点放在离顶部约 30% 处：底部留 40% 视口高（底部浮层更高时按浮层）；读经页上方有经文，留少些让图片落在经文与人物之间
    const bottom = Math.max(0, Math.round(px), Math.round((this.map.getContainer().clientHeight || 0) * minShare));
    if (Math.abs((this.map.getPadding().bottom ?? 0) - bottom) < 4) return;
    const padding = { top: 0, left: 0, right: 0, bottom }; if (smooth) this.map.easeTo({ padding, duration: 320 }); else this.map.setPadding(padding);
  }

  public flyThenDrift(
    lat: number,
    lon: number,
    zoom: number,
    pitch: number,
    options?: {
      bearing?: number;
      instant?: boolean;
      speed?: number;
      curve?: number;
      durationMs?: number;
      drift?: boolean;
      onArrive?: () => void;
      /** 换章进场：远处 / 开书先拉到宏观再飞进；同一地区内只平移，不再拉远重来 */
      approach?: boolean;
    },
  ): void {
    if (options?.approach && !options.instant) {
      const { approach: _a, ...rest } = options;
      setDemFlightFreeze(true, [lon, lat, zoom]);
      runApproachShot(this.map, lat, lon, zoom, pitch, {
        nextToken: () => ++this.directedMoveToken,
        isLive: (t) => !this.isDisposed && t === this.directedMoveToken,
        arrive: () => {
          if (rest.drift !== false) this.driftBearing();
          rest.onArrive?.();
        },
        flyIn: () => this.flyThenDrift(lat, lon, zoom, pitch, { ...rest, speed: 0.55, curve: 1.1 }),
      });
      return;
    }
    const token = ++this.directedMoveToken;
    if (options?.instant) {
      this.map.jumpTo({
        center: [lon, lat],
        zoom,
        pitch,
        ...(options.bearing !== undefined ? { bearing: options.bearing } : {}),
      });
      if (options.drift !== false) this.driftBearing();
      options.onArrive?.();
      return;
    }
    this.flyMap({ center: [lon, lat], zoom, pitch, ...(options?.bearing !== undefined ? { bearing: options.bearing } : {}), speed: options?.speed ?? 0.8, curve: options?.curve ?? 1.3, ...(options?.durationMs ? { duration: options.durationMs } : {}), essential: true });
    const onEnd = () => {
      if (this.isDisposed || token !== this.directedMoveToken) return;
      window.setTimeout(() => {
        if (this.isDisposed || token !== this.directedMoveToken) return;
        if (this.map.isMoving()) {
          this.map.once('moveend', onEnd);
          return;
        }
        if (options?.drift !== false) this.driftBearing();
        options?.onArrive?.();
      }, 0);
    };
    this.map.once('moveend', onEnd);
  }

  public driftBearing(): void {
    const token = ++this.directedMoveToken;
    runDriftOrbit(this.map, () => !this.isDisposed && token === this.directedMoveToken);
  }

  public stopDirectedMotion(): void { this.directedMoveToken++; this.voyageSlot?.pauseCameraFollow(); this.map.stop(); } public claimDirectedCamera(): { map: maplibregl.Map; isLive: () => boolean } | null { if (this.isDisposed) return null; const t = ++this.directedMoveToken; this.voyageSlot?.stop(); return { map: this.map, isLive: () => !this.isDisposed && t === this.directedMoveToken }; } // 按章运镜（D-539）接管镜头：别的运镜或用户一动，isLive 就失效
  public startRouteVoyage(spec: RouteTransitionSpec, opts?: Omit<VoyageRunOptions, 'token'>): void {
    if (this.isDisposed) return;
    if (this.voyageSlot) { this.voyageSlot.start(spec, opts); return; }
    if (this.voyageLoading) return;
    this.voyageLoading = true;
    void import('./seamless/voyageSlot').then(({ VoyageSlot }) => {
      this.voyageLoading = false;
      if (this.isDisposed) return;
      this.voyageSlot ??= new VoyageSlot(this.map, () => this.isDisposed, () => this.directedMoveToken, () => ++this.directedMoveToken, () => this.ensureThreeBridge());
      this.voyageSlot.start(spec, opts);
    });
  }
  public stopRouteVoyage(): void { this.voyageSlot?.stop(); } public resumeRouteVoyageCamera(): boolean { return this.voyageSlot?.resumeCameraFollow() ?? false; }
  public getVoyageDebugState(): VoyageDebugState | null { return this.voyageSlot?.getDebugState() ?? null; }

  public zoomBy(delta: number): void {
    const curZoom = this.map.getZoom();
    if (delta < 0 && curZoom <= -1.9 && !this.deepSpaceTriggered) {
      this.deepSpaceTriggered = true;
      this.callbacks.onEnterDeepSpace?.();
      return;
    }
    const nextZoom = Math.min(16.2, Math.max(-2, curZoom + delta));
    const nextPitch = nextZoom < 3.6 ? 8 : nextZoom < 9 ? 38 : 60;
    this.map.easeTo({ zoom: nextZoom, pitch: nextPitch, duration: 480 });
  }

  public setMacroEra(era: BibleEraId): void { this.macroState.era = era; this.macroState.ctrl?.setEra(era); }
  public setTimelineStop(stopId: TimelineStopId | null, bumpMove: boolean, applyFn: (map: maplibregl.Map, macro: MacroLayerState, phaseOff: boolean, setEra: (e: BibleEraId) => void) => void): void {
    this.timelineStop = stopId;
    if (bumpMove) this.directedMoveToken++;
    applyFn(this.map, this.macroState, this.creationPhase === 'off', (e) => this.setEraFilter(e));
  }
  public setScaleZoom(zoom: number, pitch?: number, instant = false): void { if (!this.isDisposed) { this.directedMoveToken++; applyScaleZoomOnMap(this.map, zoom, pitch, instant); } }

  public setLabelScale(scale: number): void { if (!this.isDisposed) applyLabelScale(this.map, scale); }
  public resetNorth(): void { this.map.easeTo({ bearing: 0, duration: 420 }); }

  public setThematicOverlays(next: ThematicOverlayState): void {
    this.thematicOverlays = { ...next }; this.applyThematicOverlays();
  }

  private applyThematicOverlays(): void {
    const t = this.thematicOverlays;
    const active = Boolean(t.tradeRoads || t.tribes || t.refugeCities || t.miracles || t.empireEpochId);
    if ((!active && !this.thematicOverlaysLoaded) || this.isDisposed || !this.map.isStyleLoaded()) return;
    void import('./seamless/thematicOverlayLayers').then(({ applyThematicOverlaysToMap }) => {
      if (this.isDisposed || !this.map.isStyleLoaded()) return;
      this.thematicOverlaysLoaded = true;
      applyThematicOverlaysToMap(this.map, this.thematicOverlays, { beforeFly: () => { this.stopDirectedMotion(); this.callbacks.onUserGesture?.(); } });
      this.map.triggerRepaint();
    });
  }

  private emitTelemetry(): void {
    if (!this.callbacks.onTelemetry) return;
    const center = this.map.getCenter();
    const zoom = this.map.getZoom();
    const hit = zoom >= 10.6
      ? THREE_ANCHOR_TELEMETRY.find((s) => Math.abs(center.lat - s.lat) < 0.08 && Math.abs(center.lng - s.lon) < 0.08)
      : undefined;
    this.callbacks.onTelemetry({
      zoom, pitch: this.map.getPitch(), bearing: this.map.getBearing(),
      lat: center.lat, lon: center.lng, scaleLabel: formatScaleLabel(zoom), activeAnchorName: hit?.name ?? null,
    });
  }

  public dispose(): void {
    this.isDisposed = true;
    this.motionCleanup?.(); this.motionCleanup = null;
    this.unmountStage();
    this.basemapTransition.dispose();
    this.chapterOverlay?.dispose(); this.chapterOverlay = null;
    this.postBootApi = null;
    this.wheelCleanup?.(); this.wheelCleanup = null;
    this.themeCleanup?.(); this.themeCleanup = null;

    setDemFlightFreeze(false);
    this.macroState.ctrl?.dispose();
    void this.threeCamera;
    this.threeRenderer = null; this.threeCamera = null;
    this.anchorRuntimes = []; this.genericSettlementCache.clear(); this.stageContext = null;
    this.unwatchMuseumFocus?.(); this.threeBridge?.dispose(); this.threeBridge = null;
    this.voyageSlot?.dispose(); this.voyageSlot = null;
    delete (window as unknown as { __jumpSeamlessCamera?: unknown }).__jumpSeamlessCamera;
    this.map.remove();
  }
}
