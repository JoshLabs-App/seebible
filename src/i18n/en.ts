/**
 * SeeBible (3D Bible Atlas) — English Base Configuration (`en`)
 * This file is the primary source of truth for all UI strings.
 */

import type { I18nMessages } from './types';

export const EN_MESSAGES: I18nMessages = {
  locale: 'en',
  localeLabel: 'English',
  brand: {
    short: 'SeeBible',
    full: 'SeeBible · 3D Bible Atlas',
    subtitle: '3D Bible Atlas',
    docTitle: 'SeeBible · 3D Bible Atlas',
    familyFooter: 'AskBible Family (Listen · Study · See) · Free · Scripture via AskBible',
  },
  common: {
    close: 'Close',
    done: 'Done',
    share: 'Share',
    copied: 'Copied',
    loading: 'Loading...',
    chapterUnit: (ch) => `Ch. ${ch}`,
    versePrefix: (v) => `v.${v}`,
    versesUnit: (count) => `${count} verses`,
    certainty: {
      certain: 'Archaeologically Confirmed',
      mainstream: 'Mainstream Consensus',
      debated: 'Multiple Views',
    },
  },
  header: {
    backToAskBible: 'AskBible',
    backToAskBibleTitle: 'Return to AskBible.me to continue reading',
    shareShortUrlTitle: 'Copy short direct link for current scene',
    deepSpaceInfinity: 'Cosmic Horizon · Infinity',
    deepSpaceTour: 'Cosmic Scale Tour',
    bibleAtlasTitle: 'SeeBible · 32 Routes',
    genesisAtlasTitle: 'Genesis 1–50 · Seven Realms & Architecture Atlas',
    characters: 'People',
    charactersTitle: 'Open Biblical People Gallery: Life Journeys, Contemporaries, Redemptive Genealogy & 104 Key Figures',
    books66: '66 Books',
    books66Title: 'Open 66 Books Index: Find Maps by Book, Switch Chronological & Canonical Order',
    seamlessGlobe: '3D Globe',
    seamlessGlobeTitle: 'Open Seamless 3D Bible Globe: Smooth Zoom with Global 30m DEM Terrain',
    architectureLab: 'Scale Lab',
    architectureLabTitle: 'Open Biblical Architecture Scale & Cutaway Lab',
    historyElevation: 'History',
    historyElevationTitle: 'Open Imperial Eras (incl. 400 Intertestamental Years), Jerusalem Cross-Section & Holy Land Elevation Profile',
    dragModeAria: 'Touchpad single-finger drag mode: Pan or Orbit',
    dragModeTitle: 'Switch single-finger drag between Pan and 360° Orbit; or use two fingers to rotate and pinch to zoom',
    pan: 'Pan',
    orbit: 'Orbit',
    rotateOrbitTitle: 'Rotate camera clockwise',
    toggleThemeTitle: 'Switch between Dawn Light and Starlight Dark themes',
    explore: 'Explore',
    exploreTitle: 'Explore Toolbox',
    openSettingsTitle: 'Open Settings',
    fullAtlasBtn: 'Atlas',
    fullAtlasTitle: 'Ascend to the 4K Bible Atlas above this landmark',
    scenesNavAria: '3D Scene Switcher & Act Navigation',
  },
  settings: {
    title: 'Settings',
    closeAria: 'Close Settings',
    languageLabel: 'Language',
    languageSub: 'English is the base configuration; switch anytime without reloading',
    languageEn: 'English',
    languageZh: '简体中文',
    appearanceLabel: 'Appearance',
    soundscapeLabel: 'Scene Soundscape',
    soundscapeSub: 'On-demand ocean, brook, birdsong, campfire & ancient harp per scene & creation order; auto-ducks during scripture reading',
    switchToDark: 'Switch to Starlight Dark',
    switchToLight: 'Switch to Dawn Light',
    openAskBible: 'Open AskBible.me',
    shareTitle: 'Share SeeBible',
    shareBodyTitle: 'SeeBible · 3D Bible Atlas',
    shareBodyText: 'Real 3D Holy Land elevation & 66-book historical Bible atlas',
    shareInvoked: 'Share sheet opened or link copied',
    shareFallback: (url) => `Copy link: ${url}`,
    copyShareList: 'Copy & Share',
    copyShareListCopied: 'Copied',
    copyShareListFailed: 'Copy failed - please copy manually',
    shareListText: `[Bible Apps · Install List]
All five apps on one page: https://askbible.me/apps

Xundao · Quiet Bible Reading
Quietly, back to Scripture. Read, listen, daily verses and reading plans.
App Store: https://apps.apple.com/app/id6771996188
Google Play: https://play.google.com/store/apps/details?id=me.askbible
Web: https://xd.askbible.me/web

Tingdao · Sermons in Chinese
Bible studies and Sunday sermons from around the world, in Chinese; arranged by Bible book, so you can listen while you read.
App Store: https://apps.apple.com/app/id6812104595
Web: https://td.askbible.me/web/

Chadao · Group Bible Study
An inductive Bible study tool for small-group leaders: read, prepare, lead and schedule, all in one place.
App Store: https://apps.apple.com/app/id6815240486
Web: https://cd.askbible.me/web/

Kandao · 3D Bible Maps
Real 3D Holy Land elevation, all 32 historical routes of the Bible and miniature scenes of 7 great eras - walk into the scene with the text.
Web: https://kd.askbible.me/web
Android download: https://kd.askbible.me/download

Hymns (TovCore)
See the theology of a hymn, the way films are rated. The web version has more features.
App Store: https://apps.apple.com/app/id6821242796
Web: https://sg.askbible.me/web/`,
    installTitle: 'Add to Home Screen',
    installDefaultHint: 'Use your browser Share menu -> Add to Home Screen for an app-like experience',
    installPrompted: 'Install prompt opened',
    installManualHint: 'Open your browser Share or menu button and choose "Add to Home Screen"',
    installAction: 'Install App',
    androidTitle: 'Android APK Download',
    androidDesc: 'Download the standalone Android package for offline exploration',
    androidAction: 'Download APK',
    versionPrefix: (ver) => `Version · ${ver}`,
    platformAndroid: 'Android Native App',
    platformIos: 'iOS Native App',
    platformWeb: 'Web App',
    hotPack: 'Hot-Updated Offline Pack',
    builtinPack: 'Built-in Offline Pack',
    checkUpdate: 'Check Update',
    checkingUpdate: 'Checking...',
    checkingMsg: 'Checking for offline pack updates...',
    readyToSwapMsg: 'Update downloaded silently; applies automatically in background',
    offlineCacheMsg: 'Offline mode: local 3D cache active',
    updatedMsg: () => 'New version downloaded, applies on next launch',
    upToDateMsg: (label) => `Already up to date · ${label}`,
  },
  explore: {
    title: 'Explore SeeBible',
    closeAria: 'Close Explore Toolbox',
    seamlessTitle: 'Seamless 3D Globe',
    seamlessSub: 'Continuous 30m terrain zoom & landmarks',
    booksTitle: '66 Bible Books',
    booksSub: 'Find maps by book & historical timeline',
    charactersTitle: 'Biblical People',
    charactersSub: 'Life routes, contemporaries & genealogy',
    historyTitle: 'History & Elevation',
    historySub: 'Empires & Holy Land cross-section',
    architectureTitle: 'Architecture Scale',
    architectureSub: 'Temple, Ark & Tabernacle comparison',
    themeLabel: 'Display Theme',
    themeLight: 'Dawn Parchment',
    themeDark: 'Starlight Space',
    switchDarkShort: 'Dark',
    switchLightShort: 'Light',
    dragLabel: 'Single-Finger Drag',
    dragSub: 'Two fingers always support rotate & pinch zoom',
    dragCurrentPan: 'Current: Pan',
    dragCurrentOrbit: 'Current: Orbit',
  },
  sheet: {
    tabs: {
      scripture: 'Scripture',
      study: 'Study',
      landmarks: 'Landmarks',
    },
    snapToggleAria: 'Toggle drawer height',
    dragHandleAria: 'Drag to resize drawer',
    playAudio: 'Listen',
    pauseAudio: 'Pause',
    loadingAudio: 'Loading audio...',
    fullChapterRead: 'Full Chapter',
    collapseFullChapter: 'Collapse',
    openInAskBible: 'Read on AskBible',
    landmarksSectionTitle: '3D Scene Landmarks',
    flyToLandmark: 'Fly Here',
    elevationLabel: (meters) => `Elev. ${meters >= 0 ? `+${meters}` : meters}m`,
  },
  hud: {
    erasTitle: 'Biblical Eras',
    routesTitle: 'Routes',
    legendTitle: 'Legend',
    worldCivToggle: 'World Civilizations',
    allRoutesToggle: 'All Routes',
    thematicTribes: '12 Tribes',
    thematicRefuge: 'Cities of Refuge',
    thematicRoads: 'Ancient Roads',
    cosmicAltitude: 'Altitude',
    cosmicTour: 'Cosmic Tour',
    genesisPanorama: 'Genesis Panorama',
  },
  cosmic: {
    collapse: 'Collapse',
    playTour: 'Tour',
    playTourTitle: 'Fly from Earth to infinity in one continuous shot, with Scripture',
    details: 'Details',
    detailsOpenTitle: 'Show details and tools',
    detailsCloseTitle: 'Hide details and tools',
    names: { sun: 'Sun', mercury: 'Mercury', venus: 'Venus', earth: 'Earth', moon: 'Moon', mars: 'Mars', belt: 'Asteroid belt', jupiter: 'Jupiter', saturn: 'Saturn', uranus: 'Uranus', neptune: 'Neptune', solarSystem: 'Solar System · Orion Arm', galacticCenter: 'Galactic Center', milkyWay: 'Milky Way', andromeda: 'Andromeda Galaxy', triangulum: 'Triangulum Galaxy', lmc: 'Large Magellanic Cloud', smc: 'Small Magellanic Cloud', proxima: 'Proxima Centauri', alphaCen: 'Alpha Centauri', sirius: 'Sirius', barnard: "Barnard's Star", antares: 'Antares', sagittariusArm: 'Sagittarius Arm' },
    zoomInTitle: 'Zoom in one level',
    zoomOutTitle: 'Zoom out one level',
    toggleRailAria: 'Toggle spatial scale rail',
    railAria: 'Cosmic scale navigation',
    tiers: {
      local: '3D Scene',
      genesis_all: 'Valley',
      middle_east: 'Holy Land',
      world_map: 'Middle East',
      earth: 'Earth',
      solar: 'Solar System',
      galaxy: 'Milky Way',
      multigalaxy: 'Galaxies',
      abyss: 'Infinity',
    },
  },
  scenes: {
    creation: 'Creation',
    moriah: 'Moriah',
    ch33: 'Gen 33',
    exodus: 'Exodus',
    kingdom: 'Temple',
    carmel: 'Carmel',
    galilee: 'Galilee',
    calvary: 'Calvary',
    athens: 'Athens',
    patmos: 'Patmos',
  },
  audio: {
    subtitleSuffix: 'SeeBible · Scripture Audio',
    loadFailed: 'Audio failed to load. Please check your network and retry.',
    notReady: 'Audio is not ready yet. Please tap again to retry.',
  },
  monument: {
    closeAria: 'Close monument viewer',
    enterScene: 'Enter 3D Historical Scene',
  },
};
