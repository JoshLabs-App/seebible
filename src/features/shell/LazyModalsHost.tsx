import type { ComponentType } from 'preact';
import type { SceneId } from '../../cartridges/types';
import type { ArchitectureLabModalProps } from '../architecture-lab/ArchitectureLabModal';
import type { Genesis1StandaloneViewProps } from '../genesis1/Genesis1StandaloneView';
import type { BibleCharactersDrawerProps } from '../../components/BibleCharactersDrawer';
import type { HistoryElevationPanelProps } from '../../components/HistoryElevationPanel';
import type { SeamlessAtlasView as SeamlessAtlasViewType } from '../seamless/SeamlessAtlasView';
import type { AskBibleFigureEntry } from '../../data/askbibleFigures';
import { BIBLE_ERAS } from '../../data/bibleAllRoutes';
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
  bibleBookSortMode,
  bibleBooksPanelOpen,
  characterStopIndex,
  charactersDrawerOpen,
  dragControlMode,
  exploreMenuOpen,
  historyPanelOpen,
  inspectedMonument,
  seamlessAtlasOpen,
  selectedBibleBookId,
  selectedBibleLandmarkId,
  selectedCharacterId,
  selectedWorldCivId,
  settingsOpen,
  sheetSnap,
  themeMode,
} from '../../state/worldSignals';
import { triggerHaptic, type PackStatusInfo } from '../../utils/nativeBridge';
import type { ExploreSheetModalProps } from './ExploreSheetModal';
import { LazyAtlasOverlays } from './LazyAtlasOverlays';
import type { SandtableBottomDrawerProps } from './SandtableBottomDrawer';
import type { SettingsSheetModalProps } from './SettingsSheetModal';
import { useLazyModule } from './useLazyModule';

export interface LazyModalsHostProps {
  isDeepSpaceMode: boolean;
  isGenesisAtlasMode: boolean;
  isBibleAtlasMode: boolean;
  hideTopHud: boolean;
  embed: boolean;
  embedBottomOffset: number;
  embedTopOffset: number;
  deepLinkLang: 'zh-CN' | 'zh-TW' | 'en';
  seamlessInitialTab: 'journey' | 'read' | 'scripture' | 'bible' | 'explore' | undefined;
  shortSeamlessTargetId?: string;
  appVersion: string;
  appBuildTime: string;
  packStatus: PackStatusInfo;
  checkingUpdate: boolean;
  checkUpdateMsg: string;
  shareMsg: string;
  installPromptMsg: string;
  getWorld: () => BibleWorldScene | null;
  onSyncBibleAtlas: () => void;
  onEnterScene: (sceneId: SceneId) => void;
  onJumpGenesisAll: () => void;
  onSelectBibleBook: (book: BibleBookSpec | null) => void;
  onToggleBooksPanel: () => void;
  onToggleCharactersDrawer: () => void;
  onToggleHistoryPanel: () => void;
  onSelectCharacterStop: (char: BibleCharacterSpec, stopIndex: number) => void;
  onSelectAskBibleFigure: (figure: AskBibleFigureEntry) => void;
  onFlyToLandmark: (landmarkId: string) => void;
  onToggleTheme: () => void;
  onShare: () => void;
  onInstall: () => void;
  onCheckUpdate: () => void;
  onClearShortSeamlessTarget: () => void;
  onExitCreationToWorld: () => void;
  onEnterDeepSpaceFromSeamless: () => void;
  bottomDrawerProps: SandtableBottomDrawerProps;
}

export function LazyModalsHost({
  isDeepSpaceMode,
  isGenesisAtlasMode,
  isBibleAtlasMode,
  hideTopHud,
  embed,
  embedBottomOffset,
  embedTopOffset,
  deepLinkLang,
  seamlessInitialTab,
  shortSeamlessTargetId,
  appVersion,
  appBuildTime,
  packStatus,
  checkingUpdate,
  checkUpdateMsg,
  shareMsg,
  installPromptMsg,
  getWorld,
  onSyncBibleAtlas,
  onEnterScene,
  onJumpGenesisAll,
  onSelectBibleBook,
  onToggleBooksPanel,
  onToggleCharactersDrawer,
  onToggleHistoryPanel,
  onSelectCharacterStop,
  onSelectAskBibleFigure,
  onFlyToLandmark,
  onToggleTheme,
  onShare,
  onInstall,
  onCheckUpdate,
  onClearShortSeamlessTarget,
  onExitCreationToWorld,
  onEnterDeepSpaceFromSeamless,
  bottomDrawerProps,
}: LazyModalsHostProps) {
  const isCreationInteractiveStage =
    activeCartridge.value.sceneId === 'creation' &&
    !seamlessAtlasOpen.value &&
    !isDeepSpaceMode &&
    !isGenesisAtlasMode &&
    !isBibleAtlasMode;

  const showBottomSheet =
    !hideTopHud &&
    !isDeepSpaceMode &&
    !isGenesisAtlasMode &&
    !isBibleAtlasMode &&
    !seamlessAtlasOpen.value &&
    !isCreationInteractiveStage;

  const BooksDrawerComp = useLazyModule(bibleBooksPanelOpen.value, async () => {
    const [, mod] = await Promise.all([
      import('../../styles/shell/books-drawer.css'),
      import('../../components/BibleBooksDrawer'),
    ]);
    return mod.BibleBooksDrawer;
  });

  const CharactersDrawerComp = useLazyModule<ComponentType<BibleCharactersDrawerProps>>(
    charactersDrawerOpen.value,
    async () => {
      const [, mod] = await Promise.all([
        import('../../styles/characters.css'),
        import('../../components/BibleCharactersDrawer'),
      ]);
      return mod.BibleCharactersDrawer;
    },
  );

  const HistoryPanelComp = useLazyModule<ComponentType<HistoryElevationPanelProps>>(
    historyPanelOpen.value,
    async () => (await import('../../components/HistoryElevationPanel')).HistoryElevationPanel,
  );

  const ArchitectureLabComp = useLazyModule<ComponentType<ArchitectureLabModalProps>>(
    architectureLabOpen.value,
    async () => (await import('../architecture-lab/ArchitectureLabModal')).ArchitectureLabModal,
  );

  const BottomDrawerComp = useLazyModule<ComponentType<SandtableBottomDrawerProps>>(
    showBottomSheet,
    async () => (await import('./SandtableBottomDrawer')).SandtableBottomDrawer,
  );

  const ExploreComp = useLazyModule<ComponentType<ExploreSheetModalProps>>(
    exploreMenuOpen.value || inspectedMonument.value !== null,
    async () => (await import('./ExploreSheetModal')).ExploreSheetModal,
  );

  const SettingsComp = useLazyModule<ComponentType<SettingsSheetModalProps>>(
    settingsOpen.value,
    async () => (await import('./SettingsSheetModal')).SettingsSheetModal,
  );

  const SeamlessComp = useLazyModule<typeof SeamlessAtlasViewType>(
    seamlessAtlasOpen.value,
    async () => (await import('../seamless/SeamlessAtlasView')).SeamlessAtlasView,
  );

  const Genesis1StandaloneComp = useLazyModule<ComponentType<Genesis1StandaloneViewProps>>(
    isCreationInteractiveStage,
    async () => (await import('../genesis1/Genesis1StandaloneView')).Genesis1StandaloneView,
  );

  const isDarkDrawerTheme = isBibleAtlasMode || isDeepSpaceMode || themeMode.value === 'dark';

  return (
    <>
      <LazyAtlasOverlays
        isDeepSpaceMode={isDeepSpaceMode}
        isGenesisAtlasMode={isGenesisAtlasMode}
        isBibleAtlasMode={isBibleAtlasMode}
        hideTopHud={hideTopHud}
        getWorld={getWorld}
        onSyncBibleAtlas={onSyncBibleAtlas}
        onEnterScene={onEnterScene}
        onJumpGenesisAll={onJumpGenesisAll}
        onSelectBibleBook={onSelectBibleBook}
        onToggleBooksPanel={onToggleBooksPanel}
        onFlyToLandmark={onFlyToLandmark}
      />

      {BooksDrawerComp && (
        <BooksDrawerComp
          open={bibleBooksPanelOpen.value}
          isDarkTheme={isDarkDrawerTheme}
          sortMode={bibleBookSortMode.value}
          activeEra={activeBibleEra.value}
          selectedBookId={selectedBibleBookId.value}
          onChangeSortMode={(mode) => {
            bibleBookSortMode.value = mode;
          }}
          onSelectBook={onSelectBibleBook}
          onSelectStageEra={(eraId) => {
            activeBibleEra.value = eraId;
            activeBibleRouteId.value = null;
            selectedBibleLandmarkId.value = null;
            selectedWorldCivId.value = null;
            selectedBibleBookId.value = null;
            sheetSnap.value = 'peek';
            getWorld()?.setBottomSheetRatio(0.13);
            onSyncBibleAtlas();
            const meta = BIBLE_ERAS.find((e) => e.id === eraId);
            if (meta) {
              const [lat, lon, lv] = meta.focusView;
              getWorld()?.flyToGlobeLatLon(lat, lon, lv);
            }
          }}
          onClose={() => {
            bibleBooksPanelOpen.value = false;
          }}
        />
      )}

      {CharactersDrawerComp && (
        <CharactersDrawerComp
          open={charactersDrawerOpen.value}
          isDarkTheme={isDarkDrawerTheme}
          selectedCharacterId={selectedCharacterId.value}
          activeStopIndex={characterStopIndex.value}
          onSelectCharacter={(char) => {
            selectedCharacterId.value = char ? char.id : null;
            characterStopIndex.value = 0;
          }}
          onSelectStop={onSelectCharacterStop}
          onSelectAskBibleFigure={onSelectAskBibleFigure}
          onEnter3dScene={(sceneId) => {
            charactersDrawerOpen.value = false;
            onEnterScene(sceneId);
          }}
          onClose={() => {
            charactersDrawerOpen.value = false;
          }}
        />
      )}

      {HistoryPanelComp && (
        <HistoryPanelComp
          open={historyPanelOpen.value}
          isDarkTheme={isDarkDrawerTheme}
          onFlyToLatLon={(lat, lon, level) => {
            sheetSnap.value = 'peek';
            getWorld()?.setBottomSheetRatio(0.13);
            getWorld()?.flyToGlobeLatLon(lat, lon, level);
          }}
          onSelectEra={(eraId) => {
            activeBibleEra.value = eraId;
            onSyncBibleAtlas();
          }}
          onSelectEpoch={(epochId) => {
            getWorld()?.setImperialEpoch(epochId);
          }}
          onEnter3dScene={(sceneId) => {
            historyPanelOpen.value = false;
            onEnterScene(sceneId);
          }}
          onClose={() => {
            historyPanelOpen.value = false;
          }}
        />
      )}

      {ArchitectureLabComp && (
        <ArchitectureLabComp
          open={architectureLabOpen.value}
          initialTab={architectureLabTab.value}
          initialBuilding={architectureLabBuilding.value}
          initialViewMode={architectureLabViewMode.value}
          onEnter3dScene={(sceneId) => {
            architectureLabOpen.value = false;
            onEnterScene(sceneId);
          }}
          onClose={() => {
            architectureLabOpen.value = false;
          }}
        />
      )}

      {BottomDrawerComp && showBottomSheet && <BottomDrawerComp {...bottomDrawerProps} />}

      {ExploreComp && (exploreMenuOpen.value || inspectedMonument.value !== null) && (
        <ExploreComp
          exploreOpen={exploreMenuOpen.value}
          monument={inspectedMonument.value}
          isDeepSpaceMode={isDeepSpaceMode}
          isBibleAtlasMode={isBibleAtlasMode}
          onCloseExplore={() => {
            exploreMenuOpen.value = false;
          }}
          onCloseMonument={() => {
            inspectedMonument.value = null;
          }}
          onOpenSeamless={() => {
            triggerHaptic('selection');
            exploreMenuOpen.value = false;
            seamlessAtlasOpen.value = true;
          }}
          onOpenBooks={() => {
            triggerHaptic('selection');
            exploreMenuOpen.value = false;
            onToggleBooksPanel();
          }}
          onOpenCharacters={() => {
            triggerHaptic('selection');
            exploreMenuOpen.value = false;
            onToggleCharactersDrawer();
          }}
          onOpenHistory={() => {
            triggerHaptic('selection');
            exploreMenuOpen.value = false;
            onToggleHistoryPanel();
          }}
          onOpenArchitectureLab={() => {
            triggerHaptic('selection');
            exploreMenuOpen.value = false;
            architectureLabTab.value = 'scale';
            architectureLabOpen.value = true;
          }}
          onToggleTheme={onToggleTheme}
          onToggleDragMode={() => {
            triggerHaptic('selection');
            const next = dragControlMode.value === 'pan' ? 'orbit' : 'pan';
            dragControlMode.value = next;
            getWorld()?.setPreferredDragMode(next);
          }}
          onEnterScene={(sceneId) => onEnterScene(sceneId)}
        />
      )}

      {SettingsComp && settingsOpen.value && (
        <SettingsComp
          appVersion={appVersion}
          appBuildTime={appBuildTime}
          packStatus={packStatus}
          checkingUpdate={checkingUpdate}
          checkUpdateMsg={checkUpdateMsg}
          shareMsg={shareMsg}
          installPromptMsg={installPromptMsg}
          embed={embed}
          deepLinkLang={deepLinkLang}
          bookId={activeCartridge.value.bookId}
          chapter={activeCartridge.value.chapter}
          onClose={() => {
            settingsOpen.value = false;
          }}
          onToggleTheme={onToggleTheme}
          onShare={onShare}
          onInstall={onInstall}
          onCheckUpdate={onCheckUpdate}
        />
      )}

      {Genesis1StandaloneComp && isCreationInteractiveStage && (
        <Genesis1StandaloneComp onBack={onExitCreationToWorld} />
      )}

      {SeamlessComp && seamlessAtlasOpen.value && (
        <SeamlessComp
          initialTab={seamlessInitialTab}
          embedMode={embed}
          embedBottomOffset={embedBottomOffset}
          embedTopOffset={embedTopOffset}
          initialTargetId={shortSeamlessTargetId}
          onEnterDeepSpace={onEnterDeepSpaceFromSeamless}
          onClose={() => {
            onClearShortSeamlessTarget();
            seamlessAtlasOpen.value = false;
          }}
        />
      )}
    </>
  );
}
