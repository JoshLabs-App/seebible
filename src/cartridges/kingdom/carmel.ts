/**
 * 《列王纪上》第 18 章 · 迦密山十二石坛与求火祈雨 3D 实景卡带（南北王国时期 · 约前 860 年）
 *
 * 真实圣地地理考据（32.66°N, 35.09°E）：
 * 1. 山巅高台：迦密山东南峰穆赫拉卡（El-Muhraqa，+482m），俯瞰耶斯列大平原；
 * 2. 西望大海：隔着迦密山脊西北可极目地中海，仆人七次观望海面云起；
 * 3. 山脚溪谷：基顺河（Kishon River）绕山脚东流，坛水顺山势而下。
 */

import type { ChapterCartridge } from '../types';

export const CARMEL_EXTRA_SCENE_ID = 'carmel' as const;

export const CARMEL_CARTRIDGE: ChapterCartridge = {
  // 主线程合入后将替换为 'carmel'
  sceneId: 'carmel',
  bookId: '1KI',
  bookName: '列王纪上',
  chapter: 18,
  title: '迦密山 · 十二石坛烈火降临',
  subtitle: '重修耶和华石坛 · 浇水满沟求火 · 七次俯伏海云降雨',
  returnLatLon: [32.66, 35.09],
  eraStage: 'stage3c_iron_kingdom',
  audioUrl: 'https://media.fhl.net/unvdavid/11/11_018.mp3',
  durationSec: 162,
  bigIdea:
    '面对巴力祭司一整日的狂呼与以色列民的摇摆，以利亚以十二块石头重立以色列合众之约，在浇透水的石坛前安静祷告，火从天降又大雨沛然，显明耶和华才是天地风雨与生命之主。',

  landmarks: [
    {
      id: 'carmel_summit_altar',
      name: '迦密山巅 · 十二石坛（穆赫拉卡）',
      hebrewSub: 'הַר הַכַּרְמֶל · 十二支派原石祭坛（+482m）',
      wx: 0.0,
      wz: -2.0,
      elevationMeters: 482,
      certainty: 'mainstream',
      modernSite: '以色列迦密山东南峰穆赫拉卡修道院高台（El-Muhraqa）',
      summary:
        '历代圣地传统与地形考察公认的迦密山对决高台，常年有泉眼可供取水浇坛。以利亚按雅各子孙十二支派数目取石重修毁坏的坛，四围挖沟蓄水。',
      biblicalAnchor: '王上 18:30–38',
      cameraPreset: {
        offset: [13.5, 11.2, 15.6],
        lookAtOffset: [0, 1.5, 0],
      },
    },
    {
      id: 'mediterranean_lookout',
      name: '观海崖巅 · 极目地中海小云',
      hebrewSub: 'יָם הַגָּדוֹל · 如人手大的一小片云从海里上来',
      wx: -11.5,
      wz: -5.8,
      elevationMeters: 445,
      certainty: 'certain',
      modernSite: '迦密山西向地中海悬崖观景脊',
      summary:
        '火降之后，以利亚独上迦密山顶屈身在地将脸伏在两膝之中，七次差仆人向西面地中海观望，终于在第七次看见一小片云从海里升起。',
      biblicalAnchor: '王上 18:42–45',
      cameraPreset: {
        offset: [11.0, 9.2, 13.0],
        lookAtOffset: [-1.5, 0.8, 0],
      },
    },
    {
      id: 'kishon_brook',
      name: '基顺河谷 · 山脚干涸溪床',
      hebrewSub: 'נַחַל קִישׁוֹן · 三年半大旱后大雨奔流之谷（+35m）',
      wx: 9.8,
      wz: 7.5,
      elevationMeters: 35,
      certainty: 'certain',
      modernSite: '耶斯列谷西缘基顺河道（Nahal Kishon）',
      summary:
        '紧贴迦密山东北峭壁脚下的季节性河谷。三年半无雨令河床干裂，然而天降大雨之时，基顺河水迅速暴涨奔腾。',
      biblicalAnchor: '王上 18:40, 45',
      cameraPreset: {
        offset: [10.5, 8.8, 12.2],
        lookAtOffset: [0, 0.5, 0],
      },
    },
    {
      id: 'jezreel_gate',
      name: '耶斯列道 · 亚哈驾车驰归平原',
      hebrewSub: 'יִזְרְעֶאל · 大雨滂沱中东行二十五公里',
      wx: 14.0,
      wz: -3.5,
      elevationMeters: 95,
      certainty: 'certain',
      modernSite: '耶斯列古城（Tel Jezreel）西向古道入口',
      summary:
        '黑云密布、狂风大雨随至，亚哈坐马车奔回耶斯列王宫，耶和华的灵降在以利亚身上，他束上腰奔在亚哈车前直入耶斯列城门。',
      biblicalAnchor: '王上 18:45–46',
      cameraPreset: {
        offset: [11.5, 9.5, 13.2],
        lookAtOffset: [0, 0.8, 0],
      },
    },
  ],

  jacobRoutePoints: [
    [-11.5, -5.8],
    [-5.5, -3.6],
    [0.0, -2.0],
    [5.2, 3.0],
    [9.8, 7.5],
  ],
  esauSeirRoutePoints: [
    [0.0, -2.0],
    [7.2, -2.8],
    [14.0, -3.5],
  ],

  acts: [
    {
      id: 'act_confrontation',
      index: 0,
      shortLabel: '召聚迦密山',
      title: '百姓心持两意，以利亚独对巴力四百五十先知',
      versesLabel: '王上 18:19–24',
      startVerse: 1,
      endVerse: 1,
      landmarkId: 'kishon_brook',
      tagline: '你们心持两意要到几时呢？若耶和华是神，就当顺从耶和华',
    },
    {
      id: 'act_twelve_stones',
      index: 1,
      shortLabel: '筑十二石坛',
      title: '按十二支派筑坛挖沟，三次浇满四大桶水',
      versesLabel: '王上 18:30–35',
      startVerse: 2,
      endVerse: 2,
      landmarkId: 'carmel_summit_altar',
      tagline: '他照雅各子孙支派的数目，取了十二块石头，为耶和华的名筑一座坛',
      interactive: {
        kind: 'build_altar',
        promptTitle: '王上 18:31–35 · 重建迦密山十二石坛并注满水沟',
        promptHint: '点击山巅石坛或右侧按钮，查看十二块原石合众筑坛与烈火降临',
      },
    },
    {
      id: 'act_fire_falls',
      index: 2,
      shortLabel: '烈火降下',
      title: '晚献祭时耶和华降火烧尽祭物、石头与沟水',
      versesLabel: '王上 18:36–39',
      startVerse: 3,
      endVerse: 3,
      landmarkId: 'carmel_summit_altar',
      tagline: '于是耶和华降下火来，烧尽燔祭、木柴、石头、尘土，又烧干沟里的水',
    },
    {
      id: 'act_sea_rain',
      index: 3,
      shortLabel: '海云降大雨',
      title: '七次俯伏观海，如掌小云化作全地大雨',
      versesLabel: '王上 18:41–46',
      startVerse: 4,
      endVerse: 4,
      landmarkId: 'mediterranean_lookout',
      tagline: '第七次仆人说，我看见有一小片云从海里上来，不过如人手那样大',
    },
  ],

  verses: [
    {
      verse: 21,
      startSec: 0,
      endSec: 38,
      text: '以利亚前来对众民说：「你们心持两意要到几时呢？若耶和华是神，就当顺从耶和华；若巴力是神，就当顺从巴力。」众民一言不答。（王上 18:21）',
      actId: 'act_confrontation',
      landmarkId: 'kishon_brook',
      sceneFact: '旱灾焦土上的迦密山脊人潮聚集，百姓沉默以对，等候天上回音。',
      routeProgress: 0.15,
    },
    {
      verse: 31,
      startSec: 38,
      endSec: 78,
      text: '以利亚照雅各子孙支派的数目，取了十二块石头，就是耶和华从前临到雅各说「你的名要叫以色列」的那雅各，（王上 18:31）',
      actId: 'act_twelve_stones',
      landmarkId: 'carmel_summit_altar',
      sceneFact: '十二块未经雕琢的灰白原石在山巅垒成方坛，四周水沟注满清水。',
      routeProgress: 0.55,
    },
    {
      verse: 38,
      startSec: 78,
      endSec: 120,
      text: '于是，耶和华降下火来，烧尽燔祭、木柴、石头、尘土，又烧干沟里的水。（王上 18:38）',
      actId: 'act_fire_falls',
      landmarkId: 'carmel_summit_altar',
      sceneFact: '金色烈火直贯石坛，浓烟与水气升腾，众民俯伏同声呼喊。',
      routeProgress: 0.78,
    },
    {
      verse: 44,
      startSec: 120,
      endSec: 162,
      text: '第七次仆人说：「我看见有一小片云从海里上来，不过如人手那样大。」以利亚说：「你上去告诉亚哈，当套车下去，免得被雨阻挡。」（王上 18:44）',
      actId: 'act_sea_rain',
      landmarkId: 'mediterranean_lookout',
      sceneFact: '蔚蓝地中海天际升起洁白小云，迅速聚拢覆盖山脊并降下甘霖。',
      routeProgress: 1.0,
    },
  ],

  studyCards: [
    {
      id: 'carmel_muhraka',
      category: 'geo',
      categoryLabel: '山海地势',
      title: '穆赫拉卡（El-Muhraqa）：俯瞰基顺河与地中海的天然剧场',
      verses: '王上 18:19, 40, 42',
      certainty: 'mainstream',
      oneLineInsight: '穆赫拉卡海拔 +482m，山下紧邻基顺河谷，登高数十步即可西望地中海天际，完全契合经文动线。',
      detail:
        '阿拉伯地名 El-Muhraqa 意为「焚烧之地」。此峰距耶斯列约 25 公里，下方基顺河与平坦的耶斯列谷可容纳大片人潮仰望山巅祭坛；而山巅西坡稍上数分钟路程即可越过山脊直望地中海面。',
      crossRef: '士 5:21；王下 2:25',
      focusLandmarkId: 'mediterranean_lookout',
    },
    {
      id: 'carmel_baal_polemic',
      category: 'world',
      categoryLabel: '考古文献',
      title: '乌加里特泥板中的巴力与「雷电风雨之神」',
      verses: '王上 18:24, 38, 45',
      certainty: 'certain',
      oneLineInsight: '迦南人心目中的巴力正是掌管闪电与甘霖的「驾云者」，以利亚却在巴力主场以烈火与大雨破除偶像。',
      detail:
        '1929 年叙利亚拉斯沙姆拉（乌加里特）出土的晚青铜时代泥板显示，巴力（Baal Hadad）的标志正是手持雷电长矛与降下秋雨。三年半旱灾加上山巅「降火与降雨」的双重神迹，直接击中迦南宗教核心。',
      crossRef: '王上 17:1；耶 14:22',
      focusLandmarkId: 'carmel_summit_altar',
    },
    {
      id: 'carmel_twelve_stones',
      category: 'hebrew',
      categoryLabel: '立约符号',
      title: '王国分裂百年后，为何仍取「十二块石头」？',
      verses: '王上 18:31',
      certainty: 'certain',
      hebrewTerm: 'שְׁתֵּים עֶשְׂרֵה אֲבָנִים',
      hebrewTranslit: 'Shtem Esreh Avanim',
      hebrewMeaning: '十二块石头（合众立约记号）',
      oneLineInsight: '北国以色列早已与南国犹大分裂，以利亚却刻意按十二支派筑坛，重申以色列在约中为一。',
      detail:
        '主前 930 年王国分裂后，北方十支派另立伯特利与但的金牛犊敬拜。以利亚不承认属灵分裂，借「十二块石头」呼应约书亚在约旦河所立的十二石（书 4:9），提醒北国百姓仍属亚伯拉罕、以撒、以色列的同一位神。',
      crossRef: '书 4:8–9；出 24:4',
      focusLandmarkId: 'carmel_summit_altar',
    },
  ],

  stage: {
    id: 'carmel_1ki18',
    lat: 32.668,
    lon: 35.075,
    zoom: 13.21,
    pitch: 54,
    bearing: -16,
    meterScale: 10.5,
    groundPadSize: [52, 40],
    focusLandmarkId: 'ke_carmel',
    nameTags: true,
    props: [
      { id: 'carmel_altar', kind: 'stone_altar', spriteUrl: '/sprites/scenes/carmel_twelve_stone_altar.webp', x: 4, z: -3, size: 8.5 },
    ],
    actors: [
      {
        id: 'elijah',
        label: '以利亚',
        spriteUrl: '/sprites/scenes/carmel_elijah_praying.webp',
        x: -4,
        z: 3,
        size: 5.8,
        visible: true,
      },
    ],
  },
};
