/**
 * 看到 · 圣经世界（SeeBible）— 简体中文语言配置 (`zh-CN`)
 * 严格实现 I18nMessages 接口，与英文基础配置保持 100% 键对齐。
 */

import type { I18nMessages } from './types';

export const ZH_MESSAGES: I18nMessages = {
  locale: 'zh-CN',
  localeLabel: '简体中文',
  brand: {
    short: '看到',
    full: '看到 · 圣经世界',
    subtitle: '3D Bible Atlas',
    docTitle: '看到 · 圣经世界 — SeeBible · 3D Bible Atlas',
    familyFooter: 'AskBible 家族（听 · 查 · 看）· 免费使用 · 圣经原典采用和合本',
  },
  common: {
    close: '关闭',
    done: '完成',
    share: '分享',
    copied: '已复制',
    loading: '加载中...',
    chapterUnit: (ch) => `${ch}章`,
    versePrefix: (v) => `第${v}节`,
    versesUnit: (count) => `共 ${count} 节`,
    certainty: {
      certain: '考古确凿',
      mainstream: '主流拟定',
      debated: '两说并陈',
    },
  },
  header: {
    backToAskBible: '返回读经',
    backToAskBibleTitle: '返回 AskBible.me 继续读经',
    shareShortUrlTitle: '复制当前场景极短直达网址',
    deepSpaceInfinity: '宇宙视界 · 无限',
    deepSpaceTour: '宇宙尺度巡礼',
    bibleAtlasTitle: '圣经世界 · 32 条路线',
    genesisAtlasTitle: '创世记 1–50 章 · 七大古邦与建筑全图',
    characters: '人物馆',
    charactersTitle: '打开圣经人物馆：选一人走完一生、同代人物、救赎家谱与 104 位 AskBible 人物总表',
    books66: '66卷书',
    books66Title: '打开全圣经 66 卷目录：以书卷找地图，一键切换历史排布与正典顺序',
    seamlessGlobe: '无缝地球',
    seamlessGlobeTitle: '打开谷歌地图级无缝 3D 圣经地球：全球 30m 真实地形平滑缩放',
    architectureLab: '建筑尺',
    architectureLabTitle: '打开建筑比例对比实验室与核心圣经建筑剖面馆',
    historyElevation: '历史剖面',
    historyElevationTitle: '打开帝国疆域演变（含两约之间 400 年）、耶路撒冷千年切片与圣地海拔剖面仪',
    dragModeAria: '触控板单指拖动模式：平移或旋转',
    dragModeTitle: '切换单指拖动为「平移」或「360° 旋转俯仰」；也可直接双指左右划旋转、双指捏合缩放',
    pan: '平移',
    orbit: '旋转',
    rotateOrbitTitle: '顺时针轻转一格视角',
    toggleThemeTitle: '切换晨光与星夜主题',
    explore: '探索',
    exploreTitle: '探索工具箱',
    openSettingsTitle: '打开设置',
    fullAtlasBtn: '全图',
    fullAtlasTitle: '升空返回该地标正上方的 4K 圣经全图',
    scenesNavAria: '3D 实景切换与分幕跳转',
  },
  settings: {
    title: '设置',
    closeAria: '关闭设置',
    languageLabel: '界面语言 · Language',
    languageSub: '英文为默认基础配置，可随时实时切换中英文',
    languageEn: 'English',
    languageZh: '简体中文',
    appearanceLabel: '界面外观',
    soundscapeLabel: '场景环境声景',
    soundscapeSub: '随地图场景与受造时序按需播放海浪、溪流、林鸟、营火与古琴，朗读经文时自动降音闪避',
    switchToDark: '切至星夜深色',
    switchToLight: '切至破晓暖光',
    openAskBible: '打开 AskBible.me',
    shareTitle: '分享「看到」给朋友',
    shareBodyTitle: '看到 · 圣经世界',
    shareBodyText: '真实 3D 圣地高程与全圣经 66 卷历史地图',
    shareInvoked: '已唤起分享或复制链接',
    shareFallback: (url) => `请复制 ${url}`,
    copyShareList: '复制分享',
    copyShareListCopied: '已复制',
    copyShareListFailed: '复制失败，请手动复制',
    shareListText: `【圣经系列软件 · 安装清单】
五款软件一页装齐：https://askbible.me/apps

寻到 · 安静读圣经
安静地，回到经文。读经、听经、每日金句与读经计划。
App Store：https://apps.apple.com/app/id6771996188
Google Play：https://play.google.com/store/apps/details?id=me.askbible
网页版：https://xd.askbible.me/web

听到 · 中文讲道
世界各地的查经与主日讲道，用中文听；按圣经书卷编排，可边听边读。
App Store：https://apps.apple.com/app/id6812104595
网页版：https://td.askbible.me/web/

查到 · 小组查经
给小组长用的归纳法查经工具：读经、备课、带组、排期，一套做完。
App Store：https://apps.apple.com/app/id6815240486
网页版：https://cd.askbible.me/web/

看到 · 3D 圣经地图
真实 3D 圣地高程、全圣经 32 条历史路线与 7 大时代微缩实景，跟着经文走进现场。
网页版：https://kd.askbible.me/web
安卓下载：https://kd.askbible.me/download

诗歌（TovCore）
像电影评级一样，看一首诗歌的神学。网页版功能更全。
App Store：https://apps.apple.com/app/id6821242796
网页版：https://sg.askbible.me/web/`,
    installTitle: '添加到手机桌面',
    installDefaultHint: '浏览器点分享或菜单，选择「添加到主屏幕」，即可像原生 App 一样桌面直开',
    installPrompted: '已唤起系统安装',
    installManualHint: '请点浏览器底部分享键或右上菜单，选择「添加到主屏幕」',
    installAction: '添加到桌面',
    androidTitle: 'Android 客户端下载',
    androidDesc: '三星等 Android 手机可直接下载安装包离线体验',
    androidAction: '下载 APK',
    versionPrefix: (ver) => `当前版本 · ${ver}`,
    platformAndroid: 'Android 原生独立 App',
    platformIos: 'iOS 原生独立 App',
    platformWeb: 'Web 独立应用',
    hotPack: '已热更离线包',
    builtinPack: '内置离线包',
    checkUpdate: '检查更新',
    checkingUpdate: '检查中',
    checkingMsg: '正在检查离线内容包...',
    readyToSwapMsg: '已静默下载新版，切回后台自动生效',
    offlineCacheMsg: '当前离线，已启用本地完整 3D 缓存',
    updatedMsg: () => '已下载新版本，重开后自动切换',
    upToDateMsg: (label) => `已是最新版本 · ${label}`,
  },
  explore: {
    title: '探索圣经世界',
    closeAria: '关闭探索工具箱',
    seamlessTitle: '无缝 3D 地球',
    seamlessSub: '谷歌地图级连续缩放与 3D 地形',
    booksTitle: '全圣经 66 卷',
    booksSub: '以书卷找地图与年代',
    charactersTitle: '圣经人物馆',
    charactersSub: '足迹、同代与家谱',
    historyTitle: '历史与海拔',
    historySub: '帝国疆域与地形剖面',
    architectureTitle: '建筑比例尺',
    architectureSub: '圣殿、方舟与会幕对比',
    themeLabel: '显示主题',
    themeLight: '晨光羊皮卷',
    themeDark: '星夜深空',
    switchDarkShort: '切星夜',
    switchLightShort: '切晨光',
    dragLabel: '单指拖动方式',
    dragSub: '双指随时支持旋转与捏合缩放',
    dragCurrentPan: '当前：平移',
    dragCurrentOrbit: '当前：旋转',
  },
  sheet: {
    tabs: {
      scripture: '经文',
      study: '考据',
      landmarks: '地标',
    },
    snapToggleAria: '切换抽屉高度',
    dragHandleAria: '上下拖动调整抽屉高度',
    playAudio: '朗读',
    pauseAudio: '暂停',
    loadingAudio: '加载音频中...',
    fullChapterRead: '整章全文',
    collapseFullChapter: '收起全文',
    openInAskBible: '在 AskBible 阅读',
    landmarksSectionTitle: '3D 实景地标',
    flyToLandmark: '飞抵此处',
    elevationLabel: (meters) => `海拔 ${meters >= 0 ? `+${meters}` : meters}m`,
  },
  hud: {
    erasTitle: '圣经时代',
    routesTitle: '路线',
    legendTitle: '图例',
    worldCivToggle: '同期世界文明',
    allRoutesToggle: '全路线',
    thematicTribes: '十二支派',
    thematicRefuge: '六座逃城',
    thematicRoads: '古商道',
    cosmicAltitude: '高度',
    cosmicTour: '宇宙巡礼',
    genesisPanorama: '创世全图',
  },
  cosmic: {
    collapse: '收起',
    playTour: '巡礼',
    playTourTitle: '从地球一镜到底飞向无限，途中配经文',
    details: '资料',
    detailsOpenTitle: '展开资料与工具',
    detailsCloseTitle: '收起资料与工具，只看画面与经文',
    names: { sun: '太阳', mercury: '水星', venus: '金星', earth: '地球', moon: '月球', mars: '火星', belt: '小行星带', jupiter: '木星', saturn: '土星', uranus: '天王星', neptune: '海王星', solarSystem: '太阳系 · 猎户臂', galacticCenter: '银河系中心', milkyWay: '银河系', andromeda: '仙女座星系', triangulum: '三角座星系', lmc: '大麦哲伦云', smc: '小麦哲伦云', proxima: '比邻星', alphaCen: '半人马座 α', sirius: '天狼星', barnard: '巴纳德星', antares: '心宿二', sagittariusArm: '人马臂' },
    zoomInTitle: '放大推进一级',
    zoomOutTitle: '缩小拉远一级',
    toggleRailAria: '展开或收起空间尺度',
    railAria: '视野空间尺度切换',
    tiers: {
      local: '3D实景',
      genesis_all: '山谷',
      middle_east: '圣地',
      world_map: '中东',
      earth: '地球',
      solar: '太阳系',
      galaxy: '银河系',
      multigalaxy: '星系群',
      abyss: '无限',
    },
  },
  scenes: {
    creation: '创世',
    moriah: '摩利亚',
    ch33: '创33',
    exodus: '出埃及',
    kingdom: '圣殿',
    carmel: '迦密山',
    galilee: '加利利',
    calvary: '各各他',
    athens: '雅典',
    patmos: '拔摩岛',
  },
  audio: {
    subtitleSuffix: '看到 · 圣经世界 · 和合本真人朗读',
    loadFailed: '音频加载受阻，请检查网络后重试',
    notReady: '音频暂未就绪，请再轻点一次重试',
  },
  monument: {
    closeAria: '关闭建筑近赏',
    enterScene: '进入 3D 历史现场',
  },
};
