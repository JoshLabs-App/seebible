import type { SceneId } from '../../cartridges/types';
import {
  BIBLE_ERAS,
  BIBLE_LANDMARK_BY_ID,
  BIBLE_ROUTE_BY_ID,
  computeRouteFocusView,
} from '../../data/bibleAllRoutes';
import type { BibleBookSpec } from '../../data/bibleBooks66';
import type { BibleCharacterSpec } from '../../data/bibleCharacters';
import type { BibleWorldScene } from '../../engine/BibleWorldScene';
import {
  activeBibleEra,
  activeBibleRouteId,
  activeCartridge,
  architectureLabBuilding,
  architectureLabOpen,
  architectureLabTab,
  architectureLabViewMode,
  bibleBooksPanelOpen,
  bibleLegendOpen,
  characterStopIndex,
  charactersDrawerOpen,
  cosmicRailExpanded,
  cosmicScaleLevel,
  exploreMenuOpen,
  genesisRoutesPanelOpen,
  historyPanelOpen,
  inspectedMonument,
  isGenesisPanoramaMode,
  seamlessAtlasOpen,
  selectedBibleBookId,
  selectedBibleLandmarkId,
  selectedCharacterId,
  selectedLandmarkId,
  selectedWorldCivId,
  settingsOpen,
  sheetSnap,
  showAllBibleRoutes,
  showWorldCivilizations,
} from '../../state/worldSignals';
import {
  findBookSpec,
  resolveSceneForBookChapter,
  type DeepLinkIntent,
} from '../../utils/askbibleBridge';
import { triggerHaptic } from '../../utils/nativeBridge';
import type { ShortLinkTarget } from '../../utils/shortLinks';

export function syncBootUrlFlags(_shortTarget: ShortLinkTarget | null): void {
  if (typeof window === 'undefined') return;
  const qs = new URLSearchParams(window.location.search);
  // O-37 旧界面 URL 入口已下线：不再因 ?seamless=0/?scene/?era/?route/?landmark/?lab
  // 或 scene/lab/book/landmark 深链而走旧沙盘，统一开无缝地图。原版见 TEMP 回滚目录。
  seamlessAtlasOpen.value = true;
  const labParam = qs.get('lab');
  if (labParam === 'cutaway' || labParam === 'scale') {
    const b = qs.get('building');
    if (
      b === 'tabernacle' ||
      b === 'noah_ark' ||
      b === 'solomon_vs_herod' ||
      b === 'capernaum_synagogue'
    ) {
      architectureLabBuilding.value = b;
    }
    const m = qs.get('mode');
    if (m === 'exterior' || m === 'cutaway' || m === 'exploded') {
      architectureLabViewMode.value = m;
    }
    architectureLabTab.value = labParam;
    architectureLabOpen.value = true;
  }
}

export function syncBibleAtlasEngine(world: BibleWorldScene | null): void {
  world?.setBibleAtlasFilter(
    activeBibleEra.value,
    activeBibleRouteId.value,
    showAllBibleRoutes.value,
    showWorldCivilizations.value,
    selectedBibleLandmarkId.value,
    selectedWorldCivId.value,
  );
}

export function closeAllLeftDrawers(): void {
  bibleBooksPanelOpen.value = false;
  charactersDrawerOpen.value = false;
  historyPanelOpen.value = false;
  bibleLegendOpen.value = false;
  genesisRoutesPanelOpen.value = false;
}

export function selectBibleBookOnWorld(
  world: BibleWorldScene | null,
  book: BibleBookSpec | null,
  instant = false,
): void {
  if (!book) {
    selectedBibleBookId.value = null;
    return;
  }
  selectedBibleBookId.value = book.id;
  activeBibleEra.value = book.eraId;
  activeBibleRouteId.value = book.routeIds[0] ?? null;
  selectedBibleLandmarkId.value = null;
  selectedWorldCivId.value = null;
  bibleLegendOpen.value = false;
  genesisRoutesPanelOpen.value = false;
  if (typeof window !== 'undefined' && window.innerWidth < 820) {
    bibleBooksPanelOpen.value = false;
  }
  sheetSnap.value = 'peek';
  world?.setBottomSheetRatio(0.13);
  syncBibleAtlasEngine(world);
  const [lat, lon, level] = book.focusView;
  if (instant) {
    cosmicScaleLevel.value = Math.max(0.06, Math.min(1.22, level));
  }
  world?.flyToGlobeLatLon(lat, lon, level, instant);
}

export function selectCharacterStopOnWorld(
  world: BibleWorldScene | null,
  char: BibleCharacterSpec,
  stopIndex: number,
): void {
  selectedCharacterId.value = char.id;
  characterStopIndex.value = stopIndex;
  const stop = char.stops[stopIndex] ?? char.stops[0];
  if (!stop) return;
  activeBibleEra.value = char.eraId;
  activeBibleRouteId.value = null;
  selectedBibleLandmarkId.value = null;
  selectedWorldCivId.value = null;
  selectedBibleBookId.value = null;
  sheetSnap.value = 'peek';
  world?.setBottomSheetRatio(0.13);
  syncBibleAtlasEngine(world);
  world?.flyToGlobeLatLon(stop.lat, stop.lon, 0.24);
}

export function canShellGoBack(): boolean {
  if (
    seamlessAtlasOpen.value ||
    settingsOpen.value ||
    exploreMenuOpen.value ||
    cosmicRailExpanded.value ||
    inspectedMonument.value !== null ||
    architectureLabOpen.value ||
    bibleBooksPanelOpen.value ||
    charactersDrawerOpen.value ||
    historyPanelOpen.value ||
    bibleLegendOpen.value ||
    genesisRoutesPanelOpen.value
  ) {
    return true;
  }
  return cosmicScaleLevel.value < 0.055 && !isGenesisPanoramaMode.value;
}

export function handleShellSystemBack(world: BibleWorldScene | null): boolean {
  const closers: [boolean, () => void][] = [
    [seamlessAtlasOpen.value, () => (seamlessAtlasOpen.value = false)],
    [settingsOpen.value, () => (settingsOpen.value = false)],
    [exploreMenuOpen.value, () => (exploreMenuOpen.value = false)],
    [cosmicRailExpanded.value, () => (cosmicRailExpanded.value = false)],
    [inspectedMonument.value !== null, () => (inspectedMonument.value = null)],
    [architectureLabOpen.value, () => (architectureLabOpen.value = false)],
    [bibleBooksPanelOpen.value, () => (bibleBooksPanelOpen.value = false)],
    [charactersDrawerOpen.value, () => (charactersDrawerOpen.value = false)],
    [historyPanelOpen.value, () => (historyPanelOpen.value = false)],
    [bibleLegendOpen.value, () => (bibleLegendOpen.value = false)],
    [genesisRoutesPanelOpen.value, () => (genesisRoutesPanelOpen.value = false)],
  ];
  for (const [open, close] of closers) {
    if (open) {
      close();
      return true;
    }
  }
  if (cosmicScaleLevel.value < 0.055 && !isGenesisPanoramaMode.value) {
    if (sheetSnap.value !== 'peek') {
      sheetSnap.value = 'peek';
      world?.setBottomSheetRatio(0.16);
      triggerHaptic('selection');
      return true;
    }
    const [lat, lon] = activeCartridge.value.returnLatLon;
    sheetSnap.value = 'peek';
    world?.setBottomSheetRatio(0.13);
    world?.flyToGlobeLatLon(lat, lon, 0.28);
    triggerHaptic('light');
    return true;
  }
  return false;
}

export interface NavigationCallbacks {
  enter3dScene: (sceneId: SceneId, instant?: boolean) => Promise<void>;
  setActiveDeepLinkChapter: (ch: number | null) => void;
  setShortSeamlessTargetId: (id: string | undefined) => void;
  markUrlNavigated: () => void;
}

export function applyDeepLinkToWorld(
  intent: DeepLinkIntent,
  world: BibleWorldScene,
  cb: NavigationCallbacks,
  isHotLaunch = false,
): void {
  if (isHotLaunch) {
    closeAllLeftDrawers();
    settingsOpen.value = false;
    architectureLabOpen.value = false;
    inspectedMonument.value = null;
  }
  if (intent.sceneId) {
    void cb.enter3dScene(intent.sceneId, true);
  } else if (intent.bookId) {
    const matchedScene = resolveSceneForBookChapter(intent.bookId, intent.chapter);
    if (matchedScene) {
      void cb.enter3dScene(matchedScene, true);
    } else {
      const bookSpec = findBookSpec(intent.bookId);
      if (bookSpec) {
        selectBibleBookOnWorld(world, bookSpec, !isHotLaunch);
        cb.setActiveDeepLinkChapter(intent.chapter);
      }
    }
  } else if (intent.routeId) {
    const route = BIBLE_ROUTE_BY_ID.get(intent.routeId);
    if (route) {
      activeBibleEra.value = route.eraId;
      activeBibleRouteId.value = route.id;
      sheetSnap.value = 'peek';
      world.setBottomSheetRatio(0.13);
      syncBibleAtlasEngine(world);
      const view = computeRouteFocusView(route);
      world.flyToGlobeLatLon(view.lat, view.lon, view.level);
    }
  } else if (intent.landmarkId) {
    const sp = BIBLE_LANDMARK_BY_ID.get(intent.landmarkId);
    if (sp) {
      selectedBibleLandmarkId.value = sp.id;
      sheetSnap.value = 'peek';
      world.setBottomSheetRatio(0.13);
      syncBibleAtlasEngine(world);
      world.flyToGlobeLatLon(sp.lat, sp.lon, 0.2);
    }
  } else if (intent.eraId) {
    activeBibleEra.value = intent.eraId;
    sheetSnap.value = 'peek';
    world.setBottomSheetRatio(0.13);
    syncBibleAtlasEngine(world);
    const meta = BIBLE_ERAS.find((e) => e.id === intent.eraId);
    if (meta) {
      const [lat, lon, lv] = meta.focusView;
      world.flyToGlobeLatLon(lat, lon, lv);
    }
  } else if (!isHotLaunch) {
    sheetSnap.value = 'peek';
    cosmicScaleLevel.value = 1.5;
    world.setBottomSheetRatio(0.13);
    world.setCosmicLevel(1.5, true);
  }
}

export function applyShortTargetToWorld(
  target: ShortLinkTarget,
  deepLink: DeepLinkIntent,
  world: BibleWorldScene,
  cb: NavigationCallbacks,
  isHotLaunch = false,
): void {
  cb.markUrlNavigated();
  if (isHotLaunch) {
    closeAllLeftDrawers();
    settingsOpen.value = false;
    architectureLabOpen.value = false;
    seamlessAtlasOpen.value = false;
    inspectedMonument.value = null;
  }
  if (target.kind === 'scene') {
    void cb.enter3dScene(target.sceneId, true).then(() => {
      if (target.landmarkId) {
        selectedLandmarkId.value = target.landmarkId;
        world.flyToLandmark(target.landmarkId);
      }
    });
  } else if (target.kind === 'lab') {
    architectureLabBuilding.value = target.building;
    architectureLabTab.value = 'cutaway';
    architectureLabOpen.value = true;
  } else if (target.kind === 'atlas') {
    if (target.landmarkId) {
      applyDeepLinkToWorld(
        { ...deepLink, sceneId: null, bookId: null, routeId: null, eraId: null, landmarkId: target.landmarkId },
        world,
        cb,
        isHotLaunch,
      );
    } else {
      cb.setShortSeamlessTargetId(target.seamlessTargetId);
      seamlessAtlasOpen.value = true;
    }
  } else if (target.kind === 'book') {
    applyDeepLinkToWorld(
      { ...deepLink, sceneId: null, bookId: target.bookId, chapter: null, routeId: null, landmarkId: null, eraId: null },
      world,
      cb,
      isHotLaunch,
    );
  }
}
