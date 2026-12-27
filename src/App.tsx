/**
 * 圣经世界主舞台（上世界 · 下三段阻尼抽屉）
 * 同时挂载 window.renderAt(chapter, verse) 确定性接口，供无头验收秒级跳帧截图。
 */

import { APP_BUILD_TIME, getReleaseLabel } from './data/appVersion';
import { useEffect, useRef, useState } from 'preact/hooks';
import { ShellErrorBoundary } from './components/ShellErrorBoundary';
import { getCachedCartridge, loadCartridge } from './cartridges/loadCartridge';
import type { ChapterCartridge, SceneId } from './cartridges/types';
import { SfIcon } from './components/SfIcons';
import type { AskBibleFigureEntry } from './data/askbibleFigures';
import { BIBLE_BOOK_BY_ID, type BibleBookSpec } from './data/bibleBooks66';
import type { BibleCharacterSpec } from './data/bibleCharacters';
import type { BibleWorldScene } from './engine/BibleWorldScene';
import { LazyModalsHost } from './features/shell/LazyModalsHost';
import { SandtableStageHud } from './features/shell/SandtableStageHud';
import {
  closeAllLeftDrawers,
  selectBibleBookOnWorld,
  selectCharacterStopOnWorld,
  syncBibleAtlasEngine,
  syncBootUrlFlags,
  type NavigationCallbacks,
} from './features/shell/shellNavigation';
import { useChapterAudio } from './features/shell/useChapterAudio';
import { useGlobalShellListeners } from './features/shell/useGlobalShellListeners';
import { useWorldSceneMount } from './features/shell/useWorldSceneMount';
import { createWorldStageActions, type WorldStageActions } from './features/shell/worldActions';
import { appLocale, i18n } from './i18n';
import { applyRailSpaceEntry } from './state/scaleRailHandoff';
import {
  activeCartridge,
  activeGenesisRealmId,
  activeGenesisRouteId,
  applyThemeMode,
  architectureLabBuilding,
  architectureLabOpen,
  athensAltarFocused,
  bibleBooksPanelOpen,
  charactersDrawerOpen,
  cosmicScaleLevel,
  creationDayStep,
  currentVerseNum,
  exodusNightFire,
  exploreMenuOpen,
  galileeStormCalm,
  historyPanelOpen,
  inspectedMonument,
  isGenesisPanoramaMode,
  patmosLampsLit,
  projectedPins,
  seamlessAtlasOpen,
  selectedBibleBookId,
  selectedBibleLandmarkId,
  selectedGenesisSpotId,
  selectedLandmarkId,
  settingsOpen,
  sheetSnap,
  templeGloryActive,
  themeMode,
} from './state/worldSignals';
import { BRAND_META, parseDeepLinkParams, type DeepLinkIntent } from './utils/askbibleBridge';
import {
  checkPackUpdate,
  commitPendingPackSwap,
  getNativeShellProtocolVersion,
  getPackStatus,
  isNativeApp,
  shareContent,
  syncStatusBarStyle,
  triggerHaptic,
  type PackStatusInfo,
} from './utils/nativeBridge';
import { getCanonicalShortPath, resolveShortPath, type ShortLinkTarget } from './utils/shortLinks';
import { dismissBootCurtain } from './utils/bootCurtain';
import { warmFullBibleRoutes } from './data/bibleAllRoutes';
import './styles/app.css';
import './styles/shell/shell-layout.css';

declare global {
  interface Window {
    renderAt?: (chapter: number, verse: number) => void | Promise<void>;
    setCosmicScale?: (level: number, instant?: boolean) => void;
    showGenesisMap?: (instant?: boolean) => void;
    openScene?: (sceneId: SceneId) => void;
    __seebibleCanGoBack?: () => boolean;
  }
}


export interface AppProps {
  skipBootSeamless?: 'world' | 'deepspace';
}

export function App({ skipBootSeamless }: AppProps = {}) {
  const canvasHostRef = useRef<HTMLDivElement>(null);
  const worldRef = useRef<BibleWorldScene | null>(null);
  const pendingSwapRef = useRef<boolean>(false);
  const pendingCosmicLevelRef = useRef<number | null>(
    skipBootSeamless === 'deepspace' ? 1.5 : null,
  );
  const enterSeqRef = useRef<number>(0);

  const [packStatus, setPackStatus] = useState<PackStatusInfo>(() => {
    const initial = getPackStatus();
    pendingSwapRef.current = initial.readyToSwap;
    return initial;
  });
  const [checkingUpdate, setCheckingUpdate] = useState<boolean>(false);
  const [checkUpdateMsg, setCheckUpdateMsg] = useState<string>('');
  const [shareMsg, setShareMsg] = useState<string>('');
  const [installPromptMsg, setInstallPromptMsg] = useState<string>('');
  const deferredInstallPromptRef = useRef<{ prompt: () => Promise<void> } | null>(null);
  const [deepLink] = useState<DeepLinkIntent>(() =>
    typeof window !== 'undefined' ? parseDeepLinkParams(window.location.search) : parseDeepLinkParams(''),
  );
  const [shortTarget] = useState<ShortLinkTarget | null>(() =>
    typeof window !== 'undefined'
      ? resolveShortPath(window.location.pathname.replace(/^\/web(?=\/|$)/i, '') || '/', window.location.search)
      : null,
  );
  const [shortSeamlessTargetId, setShortSeamlessTargetId] = useState<string | undefined>(() =>
    shortTarget?.kind === 'atlas' ? shortTarget.seamlessTargetId : undefined,
  );
  const [seamlessInitialTab, setSeamlessInitialTab] = useState<
    'journey' | 'read' | 'scripture' | 'bible' | 'explore' | undefined
  >(undefined);
  const hasUrlNavigatedRef = useRef<boolean>(Boolean(shortTarget));
  const [activeDeepLinkChapter, setActiveDeepLinkChapter] = useState<number | null>(
    () => deepLink.chapter,
  );

  const bootSyncDoneRef = useRef(false);
  if (!bootSyncDoneRef.current) {
    bootSyncDoneRef.current = true;
    if (skipBootSeamless) {
      seamlessAtlasOpen.value = false;
    } else {
      syncBootUrlFlags(shortTarget);
    }
  }

  const { audioRef, resetAudio, controlAudio, togglePlayAudio } = useChapterAudio(worldRef);

  const cartridge = activeCartridge.value;
  const isDeepSpaceMode = cosmicScaleLevel.value >= 1.24;
  const isInfinityMode = cosmicScaleLevel.value >= 6.45;
  const isBibleAtlasMode = cosmicScaleLevel.value >= 0.055 && cosmicScaleLevel.value < 1.24;
  const isGenesisAtlasMode = isGenesisPanoramaMode.value && cosmicScaleLevel.value < 0.055;
  const isCosmicStageSurface =
    isDeepSpaceMode ||
    isBibleAtlasMode ||
    cartridge.sceneId === 'creation' ||
    (cartridge.sceneId === 'exodus' && exodusNightFire.value);
  const isDarkSurface = isCosmicStageSurface || themeMode.value === 'dark';

  useEffect(() => {
    dismissBootCurtain();
    void warmFullBibleRoutes();
  }, []);

  useEffect(() => {
    syncStatusBarStyle(isDarkSurface ? 'light' : 'dark');
  }, [isDarkSurface]);

  useEffect(() => {
    if (typeof window === 'undefined' || deepLink.embed) return;
    const isLabOpen = architectureLabOpen.value;
    const isSeamlessOpen = seamlessAtlasOpen.value;
    if (isLabOpen || isBibleAtlasMode) {
      hasUrlNavigatedRef.current = true;
    }
    if (!hasUrlNavigatedRef.current) return;
    const nextPath = getCanonicalShortPath({
      architectureLabOpen: isLabOpen,
      architectureLabBuilding: architectureLabBuilding.value,
      seamlessAtlasOpen: isSeamlessOpen,
      isBibleAtlasMode,
      selectedBibleLandmarkId: selectedBibleLandmarkId.value,
      selectedBibleBookId: selectedBibleBookId.value,
      sceneId: cartridge.sceneId,
      selectedLandmarkId: selectedLandmarkId.value,
    });
    if (window.location.pathname !== nextPath) {
      window.history.replaceState(null, '', nextPath);
    }
  }, [
    deepLink.embed,
    architectureLabOpen.value,
    architectureLabBuilding.value,
    seamlessAtlasOpen.value,
    isBibleAtlasMode,
    selectedBibleLandmarkId.value,
    selectedBibleBookId.value,
    cartridge.sceneId,
    selectedLandmarkId.value,
  ]);

  // 全应用只留一个声音来源：进入无缝地图（其播放条自带 useChapterPlayback）时，停掉经典舞台的整章音频。
  useEffect(() => {
    if (seamlessAtlasOpen.value) controlAudio('pause');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [seamlessAtlasOpen.value]);

  const applyCartridgeToStage = (nextCart: ChapterCartridge, instant: boolean) => {
    resetAudio();
    activeCartridge.value = nextCart;
    currentVerseNum.value = nextCart.verses[0]?.verse ?? 1;
    selectedLandmarkId.value = nextCart.landmarks[0]?.id ?? '';
    creationDayStep.value = 0;
    exodusNightFire.value = false;
    templeGloryActive.value = false;
    galileeStormCalm.value = true;
    athensAltarFocused.value = false;
    patmosLampsLit.value = false;
    inspectedMonument.value = null;
    selectedGenesisSpotId.value = null;
    activeGenesisRealmId.value = null;
    activeGenesisRouteId.value = null;
    const compactSheet =
      deepLink.embed || (typeof window !== 'undefined' && window.innerWidth <= 640);
    sheetSnap.value = compactSheet ? 'peek' : 'half';
    worldRef.current?.setBottomSheetRatio(compactSheet ? 0.16 : 0.42);
    worldRef.current?.switchSceneCartridge(nextCart, instant);
  };

  const enter3dScene = async (sceneId: SceneId, instant = false): Promise<void> => {
    if (!instant) {
      hasUrlNavigatedRef.current = true;
      triggerHaptic('light');
    }
    const seq = ++enterSeqRef.current;
    const nextCart = getCachedCartridge(sceneId) ?? (await loadCartridge(sceneId));
    if (seq !== enterSeqRef.current) return;
    applyCartridgeToStage(nextCart, instant);
  };

  const handleJumpGenesisAll = () => {
    const cached = getCachedCartridge('ch33');
    const apply = (cart: ChapterCartridge) => {
      activeCartridge.value = cart;
      sheetSnap.value = 'peek';
      worldRef.current?.setBottomSheetRatio(0.13);
      worldRef.current?.flyToGenesisPanorama(false);
    };
    if (cached) apply(cached);
    else void loadCartridge('ch33').then(apply);
  };

  const jumpToVerse = (verseNum: number, seekAudio = true) => {
    const curCart = activeCartridge.value;
    const cue = curCart.verses.find((v) => v.verse === verseNum) ?? curCart.verses[0];
    currentVerseNum.value = cue.verse;
    selectedLandmarkId.value = cue.landmarkId;
    worldRef.current?.setRouteProgress(cue.routeProgress);
    worldRef.current?.flyToLandmark(cue.landmarkId);
    if (seekAudio && audioRef.current) audioRef.current.currentTime = cue.startSec;
  };

  const flyToLandmark = (landmarkId: string) => {
    hasUrlNavigatedRef.current = true;
    triggerHaptic('selection');
    selectedLandmarkId.value = landmarkId;
    worldRef.current?.flyToLandmark(landmarkId);
  };

  const handleToggleBooksPanel = () => {
    const next = !bibleBooksPanelOpen.value;
    closeAllLeftDrawers();
    bibleBooksPanelOpen.value = next;
  };

  const handleToggleCharactersDrawer = () => {
    const next = !charactersDrawerOpen.value;
    closeAllLeftDrawers();
    charactersDrawerOpen.value = next;
  };

  const handleToggleHistoryPanel = () => {
    const next = !historyPanelOpen.value;
    closeAllLeftDrawers();
    historyPanelOpen.value = next;
  };

  const handleSelectBibleBook = (book: BibleBookSpec | null) => {
    selectBibleBookOnWorld(worldRef.current, book, false);
  };

  const handleSelectCharacterStop = (char: BibleCharacterSpec, stopIndex: number) => {
    selectCharacterStopOnWorld(worldRef.current, char, stopIndex);
  };

  const handleSelectAskBibleFigure = (figure: AskBibleFigureEntry) => {
    const book = BIBLE_BOOK_BY_ID.get(figure.primaryBookId);
    if (book) handleSelectBibleBook(book);
  };

  const stageActions = createWorldStageActions(worldRef, jumpToVerse);

  const toggleTheme = () => {
    triggerHaptic('selection');
    applyThemeMode(themeMode.value === 'light' ? 'dark' : 'light');
    worldRef.current?.refreshThemePalette();
  };

  const navCallbacksRef = useRef<NavigationCallbacks>({
    enter3dScene,
    setActiveDeepLinkChapter,
    setShortSeamlessTargetId,
    markUrlNavigated: () => {
      hasUrlNavigatedRef.current = true;
    },
  });
  navCallbacksRef.current = {
    enter3dScene,
    setActiveDeepLinkChapter,
    setShortSeamlessTargetId,
    markUrlNavigated: () => {
      hasUrlNavigatedRef.current = true;
    },
  };

  const worldActionsRef = useRef<WorldStageActions>(stageActions);
  worldActionsRef.current = stageActions;

  const controlAudioRef = useRef(controlAudio);
  controlAudioRef.current = controlAudio;

  useGlobalShellListeners({
    worldRef,
    audioRef,
    pendingSwapRef,
    deferredInstallPromptRef,
    deepLink,
    navCallbacksRef,
    controlAudioRef,
  });

  useWorldSceneMount({
    canvasHostRef,
    worldRef,
    pendingCosmicLevelRef,
    shortTarget,
    deepLink,
    navCallbacksRef,
    actionsRef: worldActionsRef,
  });

  return (
    <ShellErrorBoundary>
    <main className="world-shell">
      <div ref={canvasHostRef} className="world-canvas-host" />

      {!seamlessAtlasOpen.value && cartridge.sceneId !== 'creation' && (
        <SandtableStageHud
          cartridge={cartridge}
          hideTopHud={deepLink.hideTopHud}
          embed={deepLink.embed}
          fromAskBible={deepLink.fromAskBible}
          returnUrl={deepLink.returnUrl}
          deepLinkBookId={deepLink.bookId}
          deepLinkLang={deepLink.lang}
          activeDeepLinkChapter={activeDeepLinkChapter}
          isDeepSpaceMode={isDeepSpaceMode}
          isInfinityMode={isInfinityMode}
          isBibleAtlasMode={isBibleAtlasMode}
          isGenesisAtlasMode={isGenesisAtlasMode}
          getWorld={() => worldRef.current}
          onEnterScene={(sid) => void enter3dScene(sid)}
          onJumpGenesisAll={handleJumpGenesisAll}
          onJumpToVerse={(v) => jumpToVerse(v)}
          onFlyToLandmark={flyToLandmark}
          onSyncBibleAtlas={() => syncBibleAtlasEngine(worldRef.current)}
          onToggleBooksPanel={handleToggleBooksPanel}
          onToggleCharactersDrawer={handleToggleCharactersDrawer}
          onToggleHistoryPanel={handleToggleHistoryPanel}
          onToggleTheme={toggleTheme}
          onOpenSettings={() => {
            triggerHaptic('selection');
            setPackStatus(getPackStatus());
            setCheckUpdateMsg('');
            setShareMsg('');
            settingsOpen.value = true;
          }}
        />
      )}

      <LazyModalsHost
        isDeepSpaceMode={isDeepSpaceMode}
        isGenesisAtlasMode={isGenesisAtlasMode}
        isBibleAtlasMode={isBibleAtlasMode}
        hideTopHud={deepLink.hideTopHud}
        embed={deepLink.embed}
        embedBottomOffset={deepLink.embedBottomOffset}
        embedTopOffset={deepLink.embedTopOffset}
        deepLinkLang={deepLink.lang}
        seamlessInitialTab={seamlessInitialTab}
        shortSeamlessTargetId={shortSeamlessTargetId}
        appVersion={getReleaseLabel(appLocale.value === 'en')}
        appBuildTime={APP_BUILD_TIME}
        packStatus={packStatus}
        checkingUpdate={checkingUpdate}
        checkUpdateMsg={checkUpdateMsg}
        shareMsg={shareMsg}
        installPromptMsg={installPromptMsg}
        getWorld={() => worldRef.current}
        onSyncBibleAtlas={() => syncBibleAtlasEngine(worldRef.current)}
        onEnterScene={(sid) => void enter3dScene(sid)}
        onJumpGenesisAll={handleJumpGenesisAll}
        onSelectBibleBook={handleSelectBibleBook}
        onToggleBooksPanel={handleToggleBooksPanel}
        onToggleCharactersDrawer={handleToggleCharactersDrawer}
        onToggleHistoryPanel={handleToggleHistoryPanel}
        onSelectCharacterStop={handleSelectCharacterStop}
        onSelectAskBibleFigure={handleSelectAskBibleFigure}
        onFlyToLandmark={flyToLandmark}
        onToggleTheme={toggleTheme}
        onShare={() => {
          triggerHaptic('light');
          void shareContent({
            title: i18n.value.settings.shareBodyTitle,
            text: i18n.value.settings.shareBodyText,
            url: BRAND_META.url,
          }).then((ok) => {
            if (!isNativeApp()) {
              setShareMsg(
                ok ? i18n.value.settings.shareInvoked : i18n.value.settings.shareFallback(BRAND_META.url),
              );
            }
          });
        }}
        onInstall={() => {
          const p = deferredInstallPromptRef.current;
          if (p) {
            void p.prompt();
            deferredInstallPromptRef.current = null;
            setInstallPromptMsg(i18n.value.settings.installPrompted);
          } else {
            setInstallPromptMsg(i18n.value.settings.installManualHint);
          }
        }}
        onCheckUpdate={() => {
          if (checkingUpdate) return;
          triggerHaptic('selection');
          setCheckingUpdate(true);
          setCheckUpdateMsg(i18n.value.settings.checkingMsg);
          void checkPackUpdate()
            .then((res) => {
              const latest = getPackStatus();
              setPackStatus(latest);
              if (res.readyToSwap) {
                pendingSwapRef.current = false;
                commitPendingPackSwap();
                setCheckUpdateMsg(i18n.value.settings.readyToSwapMsg);
                if (getNativeShellProtocolVersion() < 1) {
                  window.setTimeout(() => window.location.reload(), 350);
                }
              } else if (!res.reachable) {
                setCheckUpdateMsg(i18n.value.settings.offlineCacheMsg);
              } else if (res.updated) {
                setCheckUpdateMsg(i18n.value.settings.updatedMsg());
              } else {
                setCheckUpdateMsg(i18n.value.settings.upToDateMsg(getReleaseLabel(appLocale.value === 'en')));
              }
            })
            .finally(() => {
              setCheckingUpdate(false);
            });
        }}
        onClearShortSeamlessTarget={() => setShortSeamlessTargetId(undefined)}
        onExitCreationToWorld={() => {
          setShortSeamlessTargetId(undefined);
          setSeamlessInitialTab('read');
          seamlessAtlasOpen.value = true;
          if (typeof window !== 'undefined' && window.location.pathname === '/creation') {
            hasUrlNavigatedRef.current = false;
            window.history.replaceState(null, '', `/${window.location.search}`);
          }
        }}
        onEnterDeepSpaceFromSeamless={() => {
          // 过渡遮罩按需加载，加载失败也照常切到太空（D-506）
          const go = () => {
            setShortSeamlessTargetId(undefined);
            cosmicScaleLevel.value = 1.5;
            sheetSnap.value = 'peek';
            projectedPins.value = [];
            if (worldRef.current) {
              worldRef.current.setBottomSheetRatio(0.13);
              worldRef.current.setCosmicLevel(1.5, true);
              applyRailSpaceEntry((lv, instant) => worldRef.current?.setCosmicLevel(lv, instant));
              seamlessAtlasOpen.value = false;
            } else {
              pendingCosmicLevelRef.current = 1.5;
              seamlessAtlasOpen.value = false;
            }
          };
          void import('./features/shell/deepSpaceHandoff').then((m) => m.handoffToDeepSpace(go), go);
        }}
        bottomDrawerProps={{
          onSelectVerse: (v) => jumpToVerse(v),
          onFlyToLandmark: flyToLandmark,
          onTogglePlay: togglePlayAudio,
          onToggleRanks: stageActions.toggleRanks,
          onStepBow: stageActions.stepBow,
          onBuildAltarStone: stageActions.buildAltarStone,
          onStepCreationDay: stageActions.stepCreationDay,
          onToggleExodusPillar: stageActions.toggleExodusPillar,
          onToggleTempleGlory: stageActions.toggleTempleGlory,
          onToggleGalileeStorm: stageActions.toggleGalileeStorm,
          onStepGalileeBoat: stageActions.stepGalileeBoat,
          onToggleAthensAltar: stageActions.toggleAthensAltar,
          onTogglePatmosLamps: stageActions.togglePatmosLamps,
          onSheetRatioChange: (r) => worldRef.current?.setBottomSheetRatio(r),
          embedMode: deepLink.embed,
        }}
      />

      {!seamlessAtlasOpen.value && !deepLink.embed && cartridge.sceneId !== 'creation' && (
        <nav
          className={`app-bottom-tabbar${isCosmicStageSurface ? ' is-cosmic-stage' : ''}`}
          aria-label="主导航"
        >
          {(
            [
              { id: 'journey', label: '路线', icon: 'map' },
              { id: 'read', label: '读经', icon: 'play-circle' },
              { id: 'bible', label: '旅程', icon: 'lineage' },
              { id: 'explore', label: '探索', icon: 'compass' },
            ] as const
          ).map((tab) => {
            const isActive =
              (tab.id === 'bible' && bibleBooksPanelOpen.value) ||
              (tab.id === 'explore' && (exploreMenuOpen.value || settingsOpen.value)) ||
              (tab.id === 'journey' &&
                isBibleAtlasMode &&
                !bibleBooksPanelOpen.value &&
                !exploreMenuOpen.value &&
                !settingsOpen.value);
            return (
              <button
                key={tab.id}
                type="button"
                className={`app-bottom-tabbar-item${isActive ? ' is-active' : ''}`}
                aria-current={isActive ? 'page' : undefined}
                aria-label={tab.label}
                title={tab.label}
                onClick={() => {
                  triggerHaptic('selection');
                  exploreMenuOpen.value = false;
                  settingsOpen.value = false;
                  inspectedMonument.value = null;
                  bibleBooksPanelOpen.value = false;
                  charactersDrawerOpen.value = false;
                  historyPanelOpen.value = false;
                  architectureLabOpen.value = false;
                  setSeamlessInitialTab(tab.id);
                  seamlessAtlasOpen.value = true;
                }}
              >
                <SfIcon name={tab.icon} size={27} filled />
              </button>
            );
          })}
        </nav>
      )}
    </main>
    </ShellErrorBoundary>
  );
}
