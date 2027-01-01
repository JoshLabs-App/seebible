/**
 * SeeBible (3D Bible Atlas) — Internationalization Types
 * English (`en`) is the base configuration and fallback locale.
 */

export type AppLocale = 'en' | 'zh-CN';

export interface I18nMessages {
  locale: AppLocale;
  localeLabel: string;
  brand: {
    short: string;
    full: string;
    subtitle: string;
    docTitle: string;
    familyFooter: string;
  };
  common: {
    close: string;
    done: string;
    share: string;
    copied: string;
    loading: string;
    chapterUnit: (ch: number) => string;
    versePrefix: (v: number) => string;
    versesUnit: (count: number) => string;
    certainty: {
      certain: string;
      mainstream: string;
      debated: string;
    };
  };
  header: {
    backToAskBible: string;
    backToAskBibleTitle: string;
    shareShortUrlTitle: string;
    deepSpaceInfinity: string;
    deepSpaceTour: string;
    bibleAtlasTitle: string;
    genesisAtlasTitle: string;
    characters: string;
    charactersTitle: string;
    books66: string;
    books66Title: string;
    seamlessGlobe: string;
    seamlessGlobeTitle: string;
    architectureLab: string;
    architectureLabTitle: string;
    historyElevation: string;
    historyElevationTitle: string;
    dragModeAria: string;
    dragModeTitle: string;
    pan: string;
    orbit: string;
    rotateOrbitTitle: string;
    toggleThemeTitle: string;
    explore: string;
    exploreTitle: string;
    openSettingsTitle: string;
    fullAtlasBtn: string;
    fullAtlasTitle: string;
    scenesNavAria: string;
  };
  settings: {
    title: string;
    closeAria: string;
    languageLabel: string;
    languageSub: string;
    languageEn: string;
    languageZh: string;
    appearanceLabel: string;
    soundscapeLabel: string;
    soundscapeSub: string;
    switchToDark: string;
    switchToLight: string;
    openAskBible: string;
    shareTitle: string;
    shareBodyTitle: string;
    shareBodyText: string;
    shareInvoked: string;
    shareFallback: (url: string) => string;
    copyShareList: string;
    copyShareListCopied: string;
    copyShareListFailed: string;
    shareListText: string;
    installTitle: string;
    installDefaultHint: string;
    installPrompted: string;
    installManualHint: string;
    installAction: string;
    androidTitle: string;
    androidDesc: string;
    androidAction: string;
    versionPrefix: (ver: string) => string;
    platformAndroid: string;
    platformIos: string;
    platformWeb: string;
    hotPack: string;
    builtinPack: string;
    checkUpdate: string;
    checkingUpdate: string;
    checkingMsg: string;
    readyToSwapMsg: string;
    offlineCacheMsg: string;
    updatedMsg: () => string;
    upToDateMsg: (releaseLabel: string) => string;
  };
  explore: {
    title: string;
    closeAria: string;
    seamlessTitle: string;
    seamlessSub: string;
    booksTitle: string;
    booksSub: string;
    charactersTitle: string;
    charactersSub: string;
    historyTitle: string;
    historySub: string;
    architectureTitle: string;
    architectureSub: string;
    themeLabel: string;
    themeLight: string;
    themeDark: string;
    switchDarkShort: string;
    switchLightShort: string;
    dragLabel: string;
    dragSub: string;
    dragCurrentPan: string;
    dragCurrentOrbit: string;
  };
  sheet: {
    tabs: {
      scripture: string;
      study: string;
      landmarks: string;
    };
    snapToggleAria: string;
    dragHandleAria: string;
    playAudio: string;
    pauseAudio: string;
    loadingAudio: string;
    fullChapterRead: string;
    collapseFullChapter: string;
    openInAskBible: string;
    landmarksSectionTitle: string;
    flyToLandmark: string;
    elevationLabel: (meters: number) => string;
  };
  hud: {
    erasTitle: string;
    routesTitle: string;
    legendTitle: string;
    worldCivToggle: string;
    allRoutesToggle: string;
    thematicTribes: string;
    thematicRefuge: string;
    thematicRoads: string;
    cosmicAltitude: string;
    cosmicTour: string;
    genesisPanorama: string;
  };
  cosmic: {
    collapse: string;
    playTour: string;
    playTourTitle: string;
    details: string;
    detailsOpenTitle: string;
    detailsCloseTitle: string;
    /** 太空段天体名称（键与 src/engine/cosmic/celestialLabels.ts 的 nameKey 对应） */
    names: Record<string, string>;
    zoomInTitle: string;
    zoomOutTitle: string;
    toggleRailAria: string;
    railAria: string;
    tiers: {
      local: string;
      genesis_all: string;
      middle_east: string;
      world_map: string;
      earth: string;
      solar: string;
      galaxy: string;
      multigalaxy: string;
      abyss: string;
    };
  };
  scenes: Record<
    | 'creation'
    | 'moriah'
    | 'ch33'
    | 'exodus'
    | 'kingdom'
    | 'carmel'
    | 'galilee'
    | 'calvary'
    | 'athens'
    | 'patmos',
    string
  >;
  audio: {
    subtitleSuffix: string;
    loadFailed: string;
    notReady: string;
  };
  monument: {
    closeAria: string;
    enterScene: string;
  };
}
