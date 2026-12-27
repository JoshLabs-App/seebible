import type { SceneId } from '../../cartridges/types';
import { BIBLE_ERAS, computeRouteFocusView } from '../../data/bibleAllRoutes';
import type { BibleBookSpec } from '../../data/bibleBooks66';
import type { BibleWorldScene } from '../../engine/BibleWorldScene';
import {
  activeBibleEra,
  activeBibleRouteId,
  activeGenesisRealmId,
  activeGenesisRouteId,
  bibleBookSortMode,
  bibleBooksPanelOpen,
  bibleLegendOpen,
  cosmicScaleLevel,
  cosmicScripturePanelOpen,
  genesisRoutesPanelOpen,
  inspectedMonument,
  seamlessAtlasOpen,
  selectedBibleBookId,
  selectedBibleLandmarkId,
  selectedCosmicBodyId,
  selectedGenesisSpotId,
  selectedWorldCivId,
  sheetSnap,
  showAllBibleRoutes,
  showAllGenesisRoutes,
  showWorldCivilizations,
  thematicLayerFlags,
  pendingSeamlessZoom,
} from '../../state/worldSignals';
import { triggerHaptic } from '../../utils/nativeBridge';
import { setRailSpaceEntry } from '../../state/scaleRailHandoff';
import { flyCosmicTo } from '../../state/cosmicJourney';
import { useLazyModule } from './useLazyModule';

export interface LazyAtlasOverlaysProps {
  isDeepSpaceMode: boolean;
  isGenesisAtlasMode: boolean;
  isBibleAtlasMode: boolean;
  hideTopHud: boolean;
  getWorld: () => BibleWorldScene | null;
  onSyncBibleAtlas: () => void;
  onEnterScene: (sceneId: SceneId) => void;
  onJumpGenesisAll: () => void;
  onSelectBibleBook: (book: BibleBookSpec | null) => void;
  onToggleBooksPanel: () => void;
  onFlyToLandmark: (landmarkId: string) => void;
}

export function LazyAtlasOverlays({
  isDeepSpaceMode,
  isGenesisAtlasMode,
  isBibleAtlasMode,
  hideTopHud,
  getWorld,
  onSyncBibleAtlas,
  onEnterScene,
  onJumpGenesisAll,
  onSelectBibleBook,
  onToggleBooksPanel,
  onFlyToLandmark,
}: LazyAtlasOverlaysProps) {
  const CosmicHudComp = useLazyModule(isDeepSpaceMode && !seamlessAtlasOpen.value, async () => {
    const [, , mod] = await Promise.all([
      import('../../styles/shell/cosmic-starfield.css'),
      import('../../styles/seamless/scale-ruler.css'),
      import('../../components/CosmicTelemetryHud'),
    ]);
    return mod.CosmicTelemetryHud;
  });

  // 宇宙之旅（事项 216）：进了太空才下载
  const JourneyComp = useLazyModule(isDeepSpaceMode && !seamlessAtlasOpen.value, async () => {
    const mod = await import('../cosmic-journey/CosmicJourneyLayer');
    return mod.CosmicJourneyLayer;
  });

  const GenesisHudComp = useLazyModule(isGenesisAtlasMode && !seamlessAtlasOpen.value, async () => {
    const [, mod] = await Promise.all([
      import('../../styles/shell/genesis-hud.css'),
      import('../../components/GenesisAtlasHud'),
    ]);
    return mod.GenesisAtlasHud;
  });

  const BibleAtlasComp = useLazyModule(
    isBibleAtlasMode && !hideTopHud && !seamlessAtlasOpen.value,
    async () => {
      const [, , mod] = await Promise.all([
        import('../../styles/shell/atlas-hud.css'),
        import('../../styles/shell/atlas-timeline.css'),
        import('../../components/BibleAtlasHud'),
      ]);
      return mod.BibleAtlasHud;
    },
  );

  return (
    <>
      {JourneyComp && isDeepSpaceMode && !seamlessAtlasOpen.value && (
        <JourneyComp getWorld={getWorld} cosmicLevel={cosmicScaleLevel.value} />
      )}
      {CosmicHudComp && isDeepSpaceMode && !seamlessAtlasOpen.value && (
        <CosmicHudComp
          cosmicLevel={cosmicScaleLevel.value}
          selectedBodyId={selectedCosmicBodyId.value}
          scripturePanelOpen={cosmicScripturePanelOpen.value}
          onSelectBody={(bodyId) => {
            selectedCosmicBodyId.value = bodyId;
            cosmicScripturePanelOpen.value = true;
            getWorld()?.setSelectedCosmicBody(bodyId);
          }}
          onFlyToCosmicLevel={(lv) => flyCosmicTo(getWorld(), lv)}
          onOpenSources={() => void import('../cosmic-journey/JourneyPhotoSheet').then((m) => m.openSourcesSheet())}
          onScrubCosmicLevel={(lv) => {
            const world = getWorld();
            // 宇宙层还在搭：先记下手拉到的位置，搭好就直接落在那一级
            if (world) world.setCosmicLevel(lv, true);
            else setRailSpaceEntry(lv);
          }}
          onReturnToSeamless={(target) => {
            // 与滚轮回地球同一道幕布：幕盖上再换回地图，地图首帧出来再揭幕（D-506）
            const go = () => {
              pendingSeamlessZoom.value = target;
              seamlessAtlasOpen.value = true;
            };
            void import('./deepSpaceHandoff').then((m) => m.handoffToSeamlessMap(go), go);
          }}
          onReturnToCanaan={() => {
            pendingSeamlessZoom.value = { zoom: 8.0, pitch: 36, resumeFocus: true };
            seamlessAtlasOpen.value = true;
          }}
        />
      )}

      {GenesisHudComp && isGenesisAtlasMode && !seamlessAtlasOpen.value && (
        <GenesisHudComp
          visible={isGenesisAtlasMode}
          activeRealmId={activeGenesisRealmId.value}
          selectedSpotId={selectedGenesisSpotId.value}
          activeRouteId={activeGenesisRouteId.value}
          showAllRoutes={showAllGenesisRoutes.value}
          routesPanelOpen={genesisRoutesPanelOpen.value}
          onSelectRealm={(realmId) => {
            triggerHaptic('selection');
            activeGenesisRealmId.value = realmId;
            selectedGenesisSpotId.value = null;
            activeGenesisRouteId.value = null;
            getWorld()?.setGenesisRouteOverlay(null, showAllGenesisRoutes.value, false);
            getWorld()?.flyToGenesisRealm(realmId);
          }}
          onSelectSpot={(spot) => {
            triggerHaptic('selection');
            activeGenesisRealmId.value = spot.realmId;
            selectedGenesisSpotId.value = spot.id;
            getWorld()?.flyToMacroSpot(spot.id);
          }}
          onSelectRoute={(route) => {
            triggerHaptic('selection');
            const nextId = route ? route.id : null;
            activeGenesisRouteId.value = nextId;
            selectedGenesisSpotId.value = null;
            activeGenesisRealmId.value = null;
            if (nextId) {
              getWorld()?.setGenesisRouteOverlay(nextId, showAllGenesisRoutes.value, true);
            } else {
              getWorld()?.setGenesisRouteOverlay(null, showAllGenesisRoutes.value, false);
              getWorld()?.flyToGenesisPanorama(false);
            }
          }}
          onToggleShowAllRoutes={() => {
            const next = !showAllGenesisRoutes.value;
            showAllGenesisRoutes.value = next;
            getWorld()?.setGenesisRouteOverlay(activeGenesisRouteId.value, next, false);
          }}
          onToggleRoutesPanel={() => {
            selectedGenesisSpotId.value = null;
            genesisRoutesPanelOpen.value = !genesisRoutesPanelOpen.value;
          }}
          onCloseSpot={() => {
            selectedGenesisSpotId.value = null;
            if (activeGenesisRouteId.value) {
              getWorld()?.setGenesisRouteOverlay(
                activeGenesisRouteId.value,
                showAllGenesisRoutes.value,
                true,
              );
            } else {
              activeGenesisRealmId.value = null;
              getWorld()?.flyToGenesisPanorama(false);
            }
          }}
          onEnterCh33={() => {
            selectedGenesisSpotId.value = null;
            activeGenesisRealmId.value = null;
            activeGenesisRouteId.value = null;
            getWorld()?.setGenesisRouteOverlay(null, false, false);
            sheetSnap.value = 'half';
            getWorld()?.setBottomSheetRatio(0.42);
            onFlyToLandmark('penuel_jabbok');
          }}
          onOpenFullBibleAtlas={() => {
            activeBibleEra.value = 'acts_paul';
            activeBibleRouteId.value = null;
            selectedBibleLandmarkId.value = null;
            selectedWorldCivId.value = null;
            onSyncBibleAtlas();
            const paulEra = BIBLE_ERAS.find((e) => e.id === 'acts_paul');
            if (paulEra) {
              const [lat, lon, lv] = paulEra.focusView;
              getWorld()?.flyToGlobeLatLon(lat, lon, lv);
            } else {
              getWorld()?.setCosmicLevel(0.52, false);
            }
          }}
        />
      )}

      {BibleAtlasComp && isBibleAtlasMode && !hideTopHud && !seamlessAtlasOpen.value && (
        <BibleAtlasComp
          visible={isBibleAtlasMode && !hideTopHud}
          activeEra={activeBibleEra.value}
          activeRouteId={activeBibleRouteId.value}
          selectedLandmarkId={selectedBibleLandmarkId.value}
          selectedCivId={selectedWorldCivId.value}
          selectedBookId={selectedBibleBookId.value}
          bookSortMode={bibleBookSortMode.value}
          booksPanelOpen={bibleBooksPanelOpen.value}
          showAllRoutes={showAllBibleRoutes.value}
          showCivilizations={showWorldCivilizations.value}
          thematicLayers={thematicLayerFlags.value}
          legendOpen={bibleLegendOpen.value}
          onSelectEra={(era) => {
            triggerHaptic('selection');
            activeBibleEra.value = era;
            activeBibleRouteId.value = null;
            selectedBibleLandmarkId.value = null;
            selectedWorldCivId.value = null;
            selectedBibleBookId.value = null;
            onSyncBibleAtlas();
            if (era === 'all') {
              getWorld()?.flyToGlobeLatLon(34.2, 34.5, 0.56);
            } else {
              const meta = BIBLE_ERAS.find((e) => e.id === era);
              if (meta) {
                const [lat, lon, lv] = meta.focusView;
                getWorld()?.flyToGlobeLatLon(lat, lon, lv);
              }
            }
          }}
          onSelectRoute={(route) => {
            triggerHaptic('selection');
            activeBibleRouteId.value = route ? route.id : null;
            selectedBibleLandmarkId.value = null;
            selectedWorldCivId.value = null;
            onSyncBibleAtlas();
            if (route) {
              const view = computeRouteFocusView(route);
              getWorld()?.flyToGlobeLatLon(view.lat, view.lon, view.level);
            }
          }}
          onSelectLandmark={(spot) => {
            triggerHaptic('selection');
            selectedBibleLandmarkId.value = spot ? spot.id : null;
            selectedWorldCivId.value = null;
            onSyncBibleAtlas();
            if (spot) {
              getWorld()?.flyToGlobeLatLon(spot.lat, spot.lon, 0.18);
            }
          }}
          onSelectCivilization={(civ) => {
            triggerHaptic('light');
            selectedWorldCivId.value = civ ? civ.id : null;
            selectedBibleLandmarkId.value = null;
            onSyncBibleAtlas();
            if (civ) {
              getWorld()?.flyToGlobeLatLon(civ.lat, civ.lon, 0.18);
            }
          }}
          onSelectBook={onSelectBibleBook}
          onToggleBooksPanel={onToggleBooksPanel}
          onToggleShowAllRoutes={() => {
            showAllBibleRoutes.value = !showAllBibleRoutes.value;
            onSyncBibleAtlas();
          }}
          onToggleCivilizations={() => {
            showWorldCivilizations.value = !showWorldCivilizations.value;
            if (!showWorldCivilizations.value) selectedWorldCivId.value = null;
            onSyncBibleAtlas();
          }}
          onToggleThematicLayer={(key) => {
            const next = { ...thematicLayerFlags.value, [key]: !thematicLayerFlags.value[key] };
            thematicLayerFlags.value = next;
            getWorld()?.setThematicLayers(next);
            if (next[key]) {
              getWorld()?.flyToGlobeLatLon(32.0, 35.3, key === 'roads' ? 0.34 : 0.24);
            }
          }}
          onToggleLegend={() => {
            const next = !bibleLegendOpen.value;
            bibleLegendOpen.value = next;
            if (next) bibleBooksPanelOpen.value = false;
          }}
          onReturnToGenesis={() => {
            bibleBooksPanelOpen.value = false;
            onJumpGenesisAll();
          }}
          onEnter3dScene={(sceneId) => {
            bibleBooksPanelOpen.value = false;
            onEnterScene(sceneId);
          }}
          onInspectMonument={(data) => {
            inspectedMonument.value = data;
          }}
        />
      )}
    </>
  );
}
