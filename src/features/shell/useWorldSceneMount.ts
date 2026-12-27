import type { RefObject } from 'preact';
import { useEffect } from 'preact/hooks';
import {
  INITIAL_CARTRIDGE_STUB,
  findNearestSceneId,
  getCachedCartridge,
  loadCartridge,
} from '../../cartridges/loadCartridge';
import type { ChapterCartridge, SceneId } from '../../cartridges/types';
import { WORLD_CIVILIZATIONS } from '../../data/worldCivilizations';
import type { BibleWorldScene } from '../../engine/BibleWorldScene';
import {
  activeCartridge,
  activeGenesisRealmId,
  activeGenesisRouteId,
  bibleLegendOpen,
  cosmicAnchorPins,
  cosmicScaleLevel,
  currentVerseNum,
  genesisRoutesPanelOpen,
  isGenesisPanoramaMode,
  pendingSeamlessZoom,
  projectedPins,
  projectedRealms,
  projectedRouteLabels,
  seamlessAtlasOpen,
  selectedBibleLandmarkId,
  selectedGenesisSpotId,
  selectedLandmarkId,
  selectedWorldCivId,
  sheetSnap,
  showAllGenesisRoutes,
} from '../../state/worldSignals';
import { resolveSceneForBookChapter, type DeepLinkIntent } from '../../utils/askbibleBridge';
import { triggerHaptic } from '../../utils/nativeBridge';
import type { ShortLinkTarget } from '../../utils/shortLinks';
import {
  applyDeepLinkToWorld,
  applyShortTargetToWorld,
  syncBibleAtlasEngine,
  type NavigationCallbacks,
} from './shellNavigation';

import type { WorldStageActions } from './worldActions';
import { bindDeepSpacePrewarm } from './deepSpacePrewarm';
import { applyRailSpaceEntry } from '../../state/scaleRailHandoff';

export interface UseWorldSceneMountOptions {
  canvasHostRef: RefObject<HTMLDivElement>;
  worldRef: RefObject<BibleWorldScene | null>;
  pendingCosmicLevelRef: { current: number | null };
  shortTarget: ShortLinkTarget | null;
  deepLink: DeepLinkIntent;
  navCallbacksRef: { current: NavigationCallbacks };
  actionsRef: { current: WorldStageActions };
}

/** 按需动态加载并挂载 BibleWorldScene：首屏无缝模式绝不实例化双 WebGL */
export function useWorldSceneMount({
  canvasHostRef,
  worldRef,
  pendingCosmicLevelRef,
  shortTarget,
  deepLink,
  navCallbacksRef,
  actionsRef,
}: UseWorldSceneMountOptions): void {
  const isSeamlessOpen = seamlessAtlasOpen.value;

  // 无缝地图往外拉近地球全貌时预热宇宙层（D-505），交接到太空不再等网络
  useEffect(() => bindDeepSpacePrewarm(), []);

  useEffect(() => {
    if (isSeamlessOpen || worldRef.current) return;
    const host = canvasHostRef.current;
    if (!host) return;
    let cancelled = false;

    const initialSceneId: SceneId | null =
      shortTarget?.kind === 'scene'
        ? shortTarget.sceneId
        : deepLink.sceneId ??
          (deepLink.bookId ? resolveSceneForBookChapter(deepLink.bookId, deepLink.chapter) : null);

    void Promise.all([
      import('../../engine/BibleWorldScene'),
      loadCartridge(initialSceneId ?? activeCartridge.value.sceneId),
    ]).then(([{ BibleWorldScene: SceneCtor }, initialCart]) => {
      if (cancelled || worldRef.current || seamlessAtlasOpen.value) return;
      if (activeCartridge.value === INITIAL_CARTRIDGE_STUB || initialSceneId) {
        activeCartridge.value = initialCart;
      }

      const world = new SceneCtor(host, initialCart, {
        onPinsProject: (pins, realms, routeLabels = []) => {
          projectedPins.value = pins;
          projectedRealms.value = realms;
          projectedRouteLabels.value = routeLabels;
        },
        onSelectGenesisSpot: (spotId) => {
          if (spotId) triggerHaptic('selection');
          selectedGenesisSpotId.value = spotId;
        },
        onAutoEnterNearestScene: (lat, lon) => {
          const bestId = findNearestSceneId(lat, lon);
          if (bestId) void navCallbacksRef.current.enter3dScene(bestId);
        },
        onReturnToSeamlessFromSpace: () => {
          const go = () => {
            pendingSeamlessZoom.value = { zoom: 1.6, pitch: 4 };
            seamlessAtlasOpen.value = true;
          };
          void import('./deepSpaceHandoff').then((m) => m.handoffToSeamlessMap(go), go);
        },
        onCosmicChange: (level, cPins, _flying, isMacro) => {
          cosmicScaleLevel.value = level;
          cosmicAnchorPins.value = cPins;
          isGenesisPanoramaMode.value = isMacro;
          if (!isMacro || level >= 0.055) {
            if (selectedGenesisSpotId.value !== null) selectedGenesisSpotId.value = null;
            if (activeGenesisRealmId.value !== null) activeGenesisRealmId.value = null;
            if (activeGenesisRouteId.value !== null) {
              activeGenesisRouteId.value = null;
              world.setGenesisRouteOverlay(null, showAllGenesisRoutes.value, false);
            }
          }
          if (level > 6.6 && sheetSnap.value !== 'peek') {
            sheetSnap.value = 'peek';
            world.setBottomSheetRatio(0.13);
          }
        },
        onPickGlobeMonument: (mon) => {
          triggerHaptic('light');
          if (mon.civId) {
            selectedWorldCivId.value = mon.civId;
            selectedBibleLandmarkId.value = null;
          } else if (mon.landmarkId) {
            selectedBibleLandmarkId.value = mon.landmarkId;
            selectedWorldCivId.value = null;
          }
          syncBibleAtlasEngine(world);
          world.flyToGlobeLatLon(mon.lat, mon.lon, 0.16);
        },
        onTapActor: (actorId) => {
          triggerHaptic('light');
          const act = actionsRef.current;
          if (actorId === 'jacob') {
            act.jumpToVerse(3, false);
            act.stepBow();
          } else if (actorId === 'family_ranks') {
            act.jumpToVerse(2, false);
            act.toggleRanks();
          } else if (actorId === 'altar_site') {
            act.jumpToVerse(20, false);
            act.buildAltarStone();
          } else if (actorId === 'creation_stage') act.stepCreationDay();
          else if (actorId === 'sinai_tabernacle') act.toggleExodusPillar();
          else if (actorId === 'exodus_moses') act.jumpToVerse(4, false);
          else if (actorId === 'solomon_temple') act.toggleTempleGlory();
          else if (actorId === 'kingdom_ark') act.jumpToVerse(3, false);
          else if (actorId === 'patmos_lampstands') act.togglePatmosLamps();
          else if (actorId === 'patmos_john') act.jumpToVerse(2, false);
          else if (actorId === 'galilee_boat') act.toggleGalileeStorm();
          else if (actorId === 'galilee_teacher') act.jumpToVerse(1, false);
          else if (actorId === 'unknown_god_altar') act.toggleAthensAltar();
          else if (actorId === 'athens_paul' || actorId === 'athens_philosophers') {
            act.jumpToVerse(5, false);
          }
        },
      });

      worldRef.current = world;
      world.setGenesisRouteOverlay(activeGenesisRouteId.value, showAllGenesisRoutes.value, false);
      world.setWorldCivilizations(
        WORLD_CIVILIZATIONS.map((c) => ({
          id: c.id,
          eraIds: c.eraIds,
          civilization: c.civilization,
          landmarkName: c.landmarkName,
          yearSpan: c.yearSpan,
          lat: c.lat,
          lon: c.lon,
        })),
      );
      syncBibleAtlasEngine(world);
      if (window.innerWidth <= 720) {
        genesisRoutesPanelOpen.value = false;
        bibleLegendOpen.value = false;
      }

      window.renderAt = (chapter: number, verse: number) => {
        const applyCue = (cart: ChapterCartridge) => {
          const cue = cart.verses.find((v) => v.verse === verse) ?? cart.verses[0];
          currentVerseNum.value = cue.verse;
          selectedLandmarkId.value = cue.landmarkId;
          world.setRouteProgress(cue.routeProgress);
          world.flyToLandmark(cue.landmarkId, true);
          world.requestFrames(6);
        };
        const cur = activeCartridge.value;
        const targetScene = resolveSceneForBookChapter(cur.bookId, chapter) ?? cur.sceneId;
        const cached = getCachedCartridge(targetScene);
        if (cached && cur.sceneId === targetScene && cur !== INITIAL_CARTRIDGE_STUB) {
          applyCue(cur);
          return;
        }
        return loadCartridge(targetScene).then((loaded) => {
          if (worldRef.current !== world) return;
          if (activeCartridge.value.sceneId !== loaded.sceneId || activeCartridge.value === INITIAL_CARTRIDGE_STUB) {
            activeCartridge.value = loaded;
            world.switchSceneCartridge(loaded, true);
          }
          applyCue(loaded);
        });
      };
      window.setCosmicScale = (level: number, instant = true) => {
        if (level > 6.6 && sheetSnap.value !== 'peek') {
          sheetSnap.value = 'peek';
          world.setBottomSheetRatio(0.13);
        }
        world.setCosmicLevel(level, instant);
        world.requestFrames(12);
      };
      window.showGenesisMap = (instant = true) => {
        sheetSnap.value = 'peek';
        world.setBottomSheetRatio(0.13);
        world.flyToGenesisPanorama(instant);
        world.requestFrames(16);
      };
      window.openScene = (sceneId: SceneId) => {
        void navCallbacksRef.current.enter3dScene(sceneId, true);
      };

      if (pendingCosmicLevelRef.current !== null) {
        const targetLevel = pendingCosmicLevelRef.current;
        pendingCosmicLevelRef.current = null;
        sheetSnap.value = 'peek';
        cosmicScaleLevel.value = targetLevel;
        projectedPins.value = [];
        world.setBottomSheetRatio(0.13);
        world.setCosmicLevel(targetLevel, true);
        // 从拉杆交进来的：落在手拉到的那一级；点的是太空段档位就接着飞过去（D-538）
        applyRailSpaceEntry((lv, instant) => world.setCosmicLevel(lv, instant));
      } else if (shortTarget) {
        applyShortTargetToWorld(shortTarget, deepLink, world, navCallbacksRef.current);
      } else {
        applyDeepLinkToWorld(deepLink, world, navCallbacksRef.current);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [isSeamlessOpen]);
}
