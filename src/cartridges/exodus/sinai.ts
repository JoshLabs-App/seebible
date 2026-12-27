/**
 * 《出埃及记》14 & 19 & 40 章 · 西奈山何烈旷野与会幕安营 3D 实景卡带
 *
 * 严格遵循真实南西奈地质与考据规范：
 * 1. 地貌：南西奈极度干旱的红褐色花岗岩断崖与干涸砾石宽谷（拉哈平原），绝无海滨椰林绿洲；
 * 2. 建筑与营盘：会幕（Tabernacle）居中（/sprites/world/sinai_tabernacle.webp），十二支派黑山羊绒帐棚分四方安营；
 * 3. 互动：昼间云柱 ⇄ 夜间火柱（出 13:21 / 40:38），摩西手持石版下西奈山。
 */

import type { ChapterCartridge } from '../types';

export const EXODUS_CARTRIDGE: ChapterCartridge = {
  sceneId: 'exodus',
  bookId: 'EXO',
  bookName: '出埃及记',
  chapter: 19,
  title: '西奈山何烈旷野与会幕安营',
  subtitle: '红岩断崖领受十诫 · 十二支派四方安营 · 昼间云柱夜间火柱',
  returnLatLon: [28.54, 33.97],
  eraStage: 'stage3b_exodus_bronze',
  audioUrl: 'https://media.fhl.net/unvdavid/2/2_019.mp3',
  durationSec: 175,
  bigIdea:
    '出埃及不止是脱离埃及奴役，更是来到西奈山旷野与耶和华立约、按山上的样式支搭会幕，使至圣的神亲自住在十二支派营中同行四十年。',

  landmarks: [
    {
      id: 'sinai_tabernacle',
      name: '旷野会幕 · 十二支派营心',
      hebrewSub: 'מִשְׁכָּן · Mishkan（居所 · 出 40）',
      wx: -1.5,
      wz: 2.5,
      elevationMeters: 1550,
      certainty: 'mainstream',
      modernSite: '西奈山北麓开阔砾石宽谷（拉哈平原传统拟定安营地）',
      summary:
        '按西奈山上指示的样式用皂荚木、细麻帷幔、公羊皮与海狗皮建成可拆卸流动圣幕，外院设铜祭坛与洗濯盆，居全营正中。',
      biblicalAnchor: '出 25:8–9；40:34–38',
      cameraPreset: {
        offset: [15.5, 12.8, 18.2],
        lookAtOffset: [0, 1.4, 0],
      },
    },
    {
      id: 'sinai_summit',
      name: '西奈山 · 红褐色花岗岩断崖',
      hebrewSub: 'הַר סִינַי · 何烈山巅（+2,285m）',
      wx: 10.5,
      wz: -11.5,
      elevationMeters: 2285,
      certainty: 'debated',
      modernSite: '南西奈杰贝勒穆萨山（传统主流；学界亦有北西奈与米甸两说并陈）',
      summary:
        '极度干旱的红褐色花岗岩险峻断崖与砾石峡谷。出埃及后第三个月，以色列人在山下安营，摩西登此山四十昼夜领受十诫两块法版。',
      biblicalAnchor: '出 19:16–20；24:12–18',
      cameraPreset: {
        offset: [-11.5, 11.2, 14.5],
        lookAtOffset: [0, 2.5, 0],
      },
    },
    {
      id: 'twelve_tribes_camp',
      name: '十二支派四方营盘',
      hebrewSub: 'מַחֲנֶה · 黑山羊绒帐棚按支派归旗',
      wx: -11.8,
      wz: 7.5,
      elevationMeters: 1545,
      certainty: 'mainstream',
      modernSite: '干涸砾石河谷宽阔安营区',
      summary:
        '民数记 2 章详记以色列十二支派以会幕为核心分东、南、西、北四大阵营安营扎寨，见云柱停住便安营，云彩收上去便拔营起行。',
      biblicalAnchor: '出 19:2；民 2:1–34',
      cameraPreset: {
        offset: [10.5, 8.8, 12.2],
        lookAtOffset: [0, 0.8, 0],
      },
    },
    {
      id: 'sinai_covenant_altar',
      name: '山下筑坛与十二立柱',
      hebrewSub: 'מִזְבֵּחַ · 血约石坛（出 24:4）',
      wx: 4.2,
      wz: -3.2,
      elevationMeters: 1620,
      certainty: 'mainstream',
      modernSite: '西奈山麓砾石坡脚立约处',
      summary:
        '摩西清早起来，在山下筑一座原石坛，按以色列十二支派立十二根柱子，将约书念给百姓听，百姓同声回应「耶和华所吩咐的，我们都必遵行」。',
      biblicalAnchor: '出 24:4–8',
      cameraPreset: {
        offset: [8.8, 7.6, 10.6],
        lookAtOffset: [0, 1.0, 0],
      },
    },
  ],

  jacobRoutePoints: [
    [10.5, -11.5],
    [6.5, -6.4],
    [4.2, -3.2],
    [-1.5, 2.5],
  ],
  esauSeirRoutePoints: [
    [-11.8, 7.5],
    [-1.5, 2.5],
  ],

  acts: [
    {
      id: 'act_camp_sinai',
      index: 0,
      shortLabel: '山下安营',
      title: '出埃及满三月，安营在西奈红岩旷野',
      versesLabel: '出 19:1–6',
      startVerse: 1,
      endVerse: 2,
      landmarkId: 'twelve_tribes_camp',
      tagline: '你们要归我作祭司的国度，为圣洁的国民',
    },
    {
      id: 'act_sinai_law',
      index: 1,
      shortLabel: '登山领律',
      title: '西奈花岗岩峰密云角声，摩西领受法版',
      versesLabel: '出 19:16–20',
      startVerse: 3,
      endVerse: 4,
      landmarkId: 'sinai_summit',
      tagline: '摩西带着两块法版从红岩山巅下到营中',
    },
    {
      id: 'act_covenant',
      index: 2,
      shortLabel: '山下立约',
      title: '筑坛立十二根柱子，宣读约书',
      versesLabel: '出 24:4–7',
      startVerse: 5,
      endVerse: 5,
      landmarkId: 'sinai_covenant_altar',
      tagline: '耶和华所吩咐的，我们都必遵行',
    },
    {
      id: 'act_tabernacle_pillar',
      index: 3,
      shortLabel: '云柱火柱',
      title: '会幕立起，日间云柱夜间火柱常在营中',
      versesLabel: '出 40:34–38',
      startVerse: 6,
      endVerse: 7,
      landmarkId: 'sinai_tabernacle',
      tagline: '日间耶和华的云彩在帐幕以上，夜间云中有火',
      interactive: {
        kind: 'pillar_cloud_fire',
        promptTitle: '出 40:38 · 切换西奈白昼云柱与星夜火柱',
        promptHint: '点击会幕或右侧按钮，对比昼间云柱与夜间照亮十二支派营盘的火柱',
      },
    },
  ],

  verses: [
    {
      verse: 1,
      startSec: 0,
      endSec: 24,
      text: '以色列人出埃及地以后，满了三个月的那一天，就来到西奈的旷野……在那里对着山安营。（出 19:1–2）',
      actId: 'act_camp_sinai',
      landmarkId: 'twelve_tribes_camp',
      sceneFact: '干涸红岩砾石谷中，十二支派黑山羊绒帐棚井然排开。',
      routeProgress: 0.12,
    },
    {
      verse: 2,
      startSec: 24,
      endSec: 48,
      text: '「我向埃及人所行的事，你们都看见了，且看见我如鹰将你们背在翅膀上，带来归我……你们要归我作祭司的国度，为圣洁的国民。」（出 19:4, 6）',
      actId: 'act_camp_sinai',
      landmarkId: 'twelve_tribes_camp',
      sceneFact: '远眺高耸红褐色花岗岩山脊，百姓在营前洁净等候。',
      routeProgress: 0.25,
    },
    {
      verse: 3,
      startSec: 48,
      endSec: 76,
      text: '到了第三天早晨，在山上有雷轰、闪电，和密云，并且角声甚大，营中的百姓尽都发颤。（出 19:16）',
      actId: 'act_sinai_law',
      landmarkId: 'sinai_summit',
      sceneFact: '赤褐险峰笼罩威严云霭，与山下寂静砾石谷形成强烈反差。',
      routeProgress: 0.45,
    },
    {
      verse: 4,
      startSec: 76,
      endSec: 102,
      text: '摩西转身下山，手里拿着两块法版。这版是两面写的，这面那面都有字。（出 32:15）',
      actId: 'act_sinai_law',
      landmarkId: 'sinai_covenant_altar',
      sceneFact: '摩西手捧两块素雅石灰岩法版沿山径步下何烈红岩。',
      routeProgress: 0.66,
    },
    {
      verse: 5,
      startSec: 102,
      endSec: 126,
      text: '摩西将耶和华的命令都写上。清早起来，在山下筑一座坛，按以色列十二支派立十二根柱子。（出 24:4）',
      actId: 'act_covenant',
      landmarkId: 'sinai_covenant_altar',
      sceneFact: '山脚原石坛与十二块立石标记永恒之约。',
      routeProgress: 0.78,
    },
    {
      verse: 6,
      startSec: 126,
      endSec: 152,
      text: '当时，云彩遮盖会幕，耶和华的荣光就充满了帐幕。摩西不能进会幕，因为云彩停在其上。（出 40:34–35）',
      actId: 'act_tabernacle_pillar',
      landmarkId: 'sinai_tabernacle',
      sceneFact: '洁白云柱稳稳停在旷野会幕至圣所正上方。',
      routeProgress: 0.92,
    },
    {
      verse: 7,
      startSec: 152,
      endSec: 175,
      text: '日间，耶和华的云彩是在帐幕以上；夜间，云中有火，在以色列全家的眼前。在他们所行的路上都是这样。（出 40:38）',
      actId: 'act_tabernacle_pillar',
      landmarkId: 'sinai_tabernacle',
      sceneFact: '夜幕降临西奈旷野，温暖火柱照亮营心与十二支派帐棚。',
      routeProgress: 1.0,
    },
  ],

  studyCards: [
    {
      id: 'exo_geo_granite',
      category: 'geo',
      categoryLabel: '南西奈地质',
      title: '何烈山实貌：红褐色花岗岩与砾石干谷',
      verses: '出 19:2',
      certainty: 'debated',
      oneLineInsight: '南西奈海拔 1,500–2,285 米属极旱花岗岩高山旷野；西奈山确切山峰在学界存传统南西奈与米甸两说并陈。',
      detail:
        '无论具体山峰属南西奈杰贝勒穆萨或米甸山岭，其共同生态皆为极度干旱的红褐色花岗岩断崖与宽阔砾石河床，绝非海滨椰林或青葱牧场，凸显以色列民在旷野中全赖天降吗哪与磐石活水维生。',
      crossRef: '申 8:15；诗 78:15–16',
      focusLandmarkId: 'sinai_summit',
    },
    {
      id: 'exo_world_shang',
      category: 'world',
      categoryLabel: '同期世界',
      title: '约前 1450–1250 年：埃及新王国与商朝殷墟',
      verses: '出 1:11',
      certainty: 'certain',
      oneLineInsight: '以色列人出埃及安营西奈之时，东方黄河流域正迈入商代青铜礼器与甲骨文高度成熟期。',
      detail:
        '同一时期，地中海东岸正处晚青铜时代国际大博弈：埃及第十八/十九王朝修建卡纳克神庙与兰塞积货城，安纳托利亚赫梯帝国与爱琴海迈锡尼城邦鼎盛；东方中原商王朝铸造司母戊鼎并刻辞甲骨。',
      crossRef: '王上 6:1',
      focusLandmarkId: 'sinai_tabernacle',
    },
  ],

  stage: {
    id: 'sinai_ch19',
    lat: 28.54,
    lon: 33.97,
    zoom: 13.27,
    pitch: 54,
    bearing: -14,
    meterScale: 10.5,
    groundPadSize: [54, 42],
    focusLandmarkId: 'ex_sinai',
    nameTags: true,
    props: [
      { id: 'sinai_altar', kind: 'stone_altar', spriteUrl: '/sprites/scenes/exodus_covenant_altar.webp', x: 4, z: -4, size: 8.0 },
      { id: 'sinai_tent', kind: 'patriarch_tent', x: -12, z: -3, size: 11.0 },
    ],
    actors: [
      {
        id: 'moses',
        label: '摩西',
        personId: 'moses',
        lifeStage: 'elder',
        variantId: 'sinai',
        spriteUrl: '/sprites/scenes/exodus_moses.webp',
        x: -2,
        z: 3,
        size: 5.8,
        visible: true,
      },
    ],
  },
};
