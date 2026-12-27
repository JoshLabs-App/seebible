/**
 * 《启示录》第 1 & 21 章 · 拔摩海岛与亚细亚七教会 3D 实景卡带（新约完成 · 约公元 95 年）
 *
 * 真实爱琴海地理与考古考据（37.31°N, 26.55°E）：
 * 1. 爱琴海东南火山石灰岩小岛拔摩（Patmos），罗马帝国流放犯人的偏远孤岛；
 * 2. 东北方向隔海约 60–110 公里即亚细亚省首府以弗所及环形邮路上的七大教会；
 * 3. 人物：约公元 95 年年迈使徒约翰在海崖石洞执笔书卷，忠实记录全本圣经压轴启示与新天新地盼望。
 */

import type { ChapterCartridge } from '../types';

export const PATMOS_CARTRIDGE: ChapterCartridge = {
  sceneId: 'patmos',
  bookId: 'REV',
  bookName: '启示录',
  chapter: 1,
  title: '拔摩海岛 · 七教会书信与新约完成',
  subtitle: '爱琴海火山岩崖石洞 · 老约翰执笔书卷 · 七金灯台与新天新地',
  returnLatLon: [37.31, 26.55],
  eraStage: 'stage5_greco_roman_acts',
  audioUrl: 'https://media.fhl.net/unvdavid/66/66_001.mp3',
  durationSec: 172,
  bigIdea:
    '流放爱琴海孤岛的老使徒约翰并未被孤立吞没，反而在主日领受横贯古今的终极启示——从「起初神创造天地」到「看哪，我将一切都更新了」，66 卷圣经在拔摩海风中庄严合璧。',

  landmarks: [
    {
      id: 'patmos_grotto',
      name: '拔摩海岛 · 启示录石洞',
      hebrewSub: 'Πάτμος · 爱琴海火山岩海崖（+145m）',
      wx: -6.5,
      wz: -5.2,
      elevationMeters: 145,
      certainty: 'mainstream',
      modernSite: '希腊多德卡尼斯群岛拔摩岛启示录石洞遗址（岛屿本身为考古确凿）',
      summary:
        '爱琴海东岸狭长多岩的火山石灰岩岛屿。多米田皇帝年间，年迈的使徒约翰因神的道与耶稣的见证被流放于此，在岩崖避风处领受异象并写下启示录。',
      biblicalAnchor: '启 1:9–11',
      cameraPreset: {
        offset: [11.0, 8.8, 12.6],
        lookAtOffset: [0, 1.0, 0],
      },
    },
    {
      id: 'patmos_john_terrace',
      name: '石台书案 · 老约翰执笔致信',
      hebrewSub: 'Ἰωάννης · 达与亚细亚七个教会',
      wx: -1.8,
      wz: -1.5,
      elevationMeters: 142,
      certainty: 'certain',
      modernSite: '拔摩岛面向东北小亚细亚海岸的石台',
      summary:
        '年迈却目光澄澈的使徒约翰手持蒲苇笔与羊皮卷，把主在七金灯台中间行走的启示忠实记录下来，交予渡海往以弗所的送信者依次传阅七教会。',
      biblicalAnchor: '启 1:10–11, 19',
      cameraPreset: {
        offset: [8.8, 7.2, 10.4],
        lookAtOffset: [0, 1.1, 0],
      },
    },
    {
      id: 'seven_lampstands',
      name: '七座金灯台 · 遥望亚细亚七教会',
      hebrewSub: 'ἑπτὰ λυχνίαι χρυσαῖ · 以弗所至老底嘉',
      wx: 6.2,
      wz: -7.8,
      elevationMeters: 118,
      certainty: 'certain',
      modernSite: '东北隔海遥望以弗所、士每拿、别迦摩、推雅推喇、撒狄、非拉铁非、老底嘉',
      summary:
        '七个金灯台象征亚细亚七个教会，沿着罗马行省官方环形邮路排布：以弗所、士每拿、别迦摩、推雅推喇、撒狄、非拉铁非与老底嘉。',
      biblicalAnchor: '启 1:12, 20；2:1–3:22',
      cameraPreset: {
        offset: [-10.0, 9.0, 13.0],
        lookAtOffset: [0, 1.2, 0],
      },
    },
    {
      id: 'new_jerusalem_horizon',
      name: '爱琴海东晓 · 新天新地盼望',
      hebrewSub: 'οὐρανὸν καινὸν καὶ γῆν καινήν · 启 21:1–5',
      wx: 12.8,
      wz: 8.6,
      elevationMeters: 0,
      certainty: 'certain',
      modernSite: '拔摩岛以东湛蓝爱琴海面与晨曦天际',
      summary:
        '从创世记第一章起初创造天地，到启示录二十一章「神要擦去他们一切的眼泪，不再有死亡……我将一切都更新了」，全本圣经救赎历史在此圆满收官。',
      biblicalAnchor: '启 21:1–5；22:20',
      cameraPreset: {
        offset: [-12.5, 8.6, 11.8],
        lookAtOffset: [0, 1.4, 0],
      },
    },
  ],

  jacobRoutePoints: [
    [-6.5, -5.2],
    [-1.8, -1.5],
    [6.2, -7.8],
  ],
  esauSeirRoutePoints: [
    [-1.8, -1.5],
    [12.8, 8.6],
  ],

  acts: [
    {
      id: 'act_patmos_exile',
      index: 0,
      shortLabel: '流放拔摩',
      title: '为神的道流放爱琴海拔摩海岛',
      versesLabel: '启 1:9–11',
      startVerse: 1,
      endVerse: 2,
      landmarkId: 'patmos_grotto',
      tagline: '我约翰就是你们的弟兄，为神的道曾在那名叫拔摩的海岛上',
    },
    {
      id: 'act_seven_churches',
      index: 1,
      shortLabel: '七金灯台',
      title: '当主日被圣灵感动，看见七个金灯台',
      versesLabel: '启 1:12–20',
      startVerse: 3,
      endVerse: 4,
      landmarkId: 'seven_lampstands',
      tagline: '那七个灯台就是七个教会',
      interactive: {
        kind: 'seven_lampstands',
        promptTitle: '启 1:12 & 21:1 · 点亮七金灯台，遥望新天新地晨光',
        promptHint: '点击灯台或右侧按钮，在静谧黄昏与七金灯台暖光照亮爱琴海晨晓之间切换',
      },
    },
    {
      id: 'act_new_creation',
      index: 2,
      shortLabel: '新天新地',
      title: '看见一个新天新地，圣城新耶路撒冷',
      versesLabel: '启 21:1–5',
      startVerse: 5,
      endVerse: 6,
      landmarkId: 'new_jerusalem_horizon',
      tagline: '看哪，神的帐幕在人间……我将一切都更新了',
      interactive: {
        kind: 'seven_lampstands',
        promptTitle: '启 21:5 · 点亮七灯与爱琴海破晓晨曦',
        promptHint: '与创世记第一章「要有光」首尾呼应',
      },
    },
    {
      id: 'act_amen_come',
      index: 3,
      shortLabel: '新约合璧',
      title: '阿们！主耶稣啊，我愿你来',
      versesLabel: '启 22:13, 20–21',
      startVerse: 7,
      endVerse: 7,
      landmarkId: 'patmos_john_terrace',
      tagline: '我是阿拉法，我是俄梅戛；我是首先的，我是末后的',
    },
  ],

  verses: [
    {
      verse: 1,
      startSec: 0,
      endSec: 24,
      text: '我约翰就是你们的弟兄，和你们在耶稣的患难、国度、忍耐里一同有分，为神的道，并为给耶稣作的见证，曾在那名叫拔摩的海岛上。（启 1:9）',
      actId: 'act_patmos_exile',
      landmarkId: 'patmos_grotto',
      sceneFact: '爱琴海风拂过火山岩洞与野橄榄灌木，孤岛四周碧波环绕。',
      routeProgress: 0.12,
    },
    {
      verse: 2,
      startSec: 24,
      endSec: 50,
      text: '当主日，我被圣灵感动，听见在我后面有大声音如吹号，说：「你所看见的当写在书上，达与以弗所、士每拿、别迦摩、推雅推喇、撒狄、非拉铁非、老底嘉那七个教会。」（启 1:10–11）',
      actId: 'act_patmos_exile',
      landmarkId: 'patmos_john_terrace',
      sceneFact: '老约翰展开羊皮卷，面朝东北隔海相望的亚细亚七座名城。',
      routeProgress: 0.34,
    },
    {
      verse: 3,
      startSec: 50,
      endSec: 76,
      text: '我转过身来，要看是谁发声与我说话；既转过来，就看见七个金灯台。（启 1:12）',
      actId: 'act_seven_churches',
      landmarkId: 'seven_lampstands',
      sceneFact: '七盏庄严纯金灯台按弧线静立岩台，象征亚细亚七间教会。',
      routeProgress: 0.56,
    },
    {
      verse: 4,
      startSec: 76,
      endSec: 100,
      text: '「不要惧怕！我是首先的，我是末后的，又是那存活的；我曾死过，现在又活了，直活到永永远远。」（启 1:17–18）',
      actId: 'act_seven_churches',
      landmarkId: 'seven_lampstands',
      sceneFact: '七盏灯火温暖明亮，在爱琴海暮色中穿透风浪。',
      routeProgress: 0.72,
    },
    {
      verse: 5,
      startSec: 100,
      endSec: 126,
      text: '我又看见一个新天新地；因为先前的天地已经过去了，海也不再有了。我又看见圣城新耶路撒冷由神那里从天而降。（启 21:1–2）',
      actId: 'act_new_creation',
      landmarkId: 'new_jerusalem_horizon',
      sceneFact: '东方爱琴海天际渐泛破晓暖金微光，海天相接澄澈无垠。',
      routeProgress: 0.86,
    },
    {
      verse: 6,
      startSec: 126,
      endSec: 150,
      text: '「看哪，神的帐幕在人间。他要与人同住，他们要作他的子民……神要擦去他们一切的眼泪；不再有死亡，也不再有悲哀、哭号、疼痛，因为以前的事都过去了。」（启 21:3–4）',
      actId: 'act_new_creation',
      landmarkId: 'new_jerusalem_horizon',
      sceneFact: '从西奈山「会幕」到新天新地「神的帐幕在人间」，整本圣经一线贯通。',
      routeProgress: 0.95,
    },
    {
      verse: 7,
      startSec: 150,
      endSec: 172,
      text: '证明这事的说：「是了，我必快来！」阿们！主耶稣啊，我愿你来！愿主耶稣的恩惠常与众圣徒同在。阿们！（启 22:20–21）',
      actId: 'act_amen_come',
      landmarkId: 'patmos_john_terrace',
      sceneFact: '老约翰落笔封卷，全本新约六十六卷圣经圆满落成。',
      routeProgress: 1.0,
    },
  ],

  studyCards: [
    {
      id: 'pat_postal_loop',
      category: 'geo',
      categoryLabel: '罗马邮路',
      title: '七教会顺序正是亚细亚行省顺时针官方邮路',
      verses: '启 1:11',
      certainty: 'certain',
      oneLineInsight: '从拔摩岛坐船到以弗所，再向北绕行士每拿、别迦摩，东折推雅推喇、撒狄、非拉铁非，南下老底嘉，刚好一个顺时针闭环。',
      detail:
        '考古与罗马里程碑证实，启示录 2–3 章七封书信的排列绝非随机，而是严格依循公元 1 世纪罗马帝国亚细亚行省驿道顺时针派送次序。回到 4K 圣经全图选「新约完成」即可清晰看见整条闭环邮路。',
      crossRef: '启 2:1–3:22',
      focusLandmarkId: 'seven_lampstands',
    },
    {
      id: 'pat_world_95ad',
      category: 'world',
      categoryLabel: '同期世界',
      title: '公元 95 年：罗马多米田与东汉班超定西域',
      verses: '启 1:9',
      certainty: 'certain',
      oneLineInsight: '老约翰在拔摩海岛完成《启示录》的几乎同一年，东汉班超已被封定远侯，派甘英出使大秦（罗马）。',
      detail:
        '公元 95–97 年，罗马帝国大斗兽场已落成十余年，皇帝多米田推行皇帝崇拜令亚细亚教会备受试炼；遥远的东方东汉和帝永元年间，班超经营西域三十一年，其副使甘英于公元 97 年西抵波斯湾（条支海），东西两大帝国第一次无限接近彼此。',
      crossRef: '启 7:9',
      focusLandmarkId: 'patmos_grotto',
    },
  ],

  stage: {
    id: 'patmos_rev1',
    lat: 37.3089,
    lon: 26.5472,
    zoom: 13.13,
    pitch: 54,
    bearing: -14,
    meterScale: 10.5,
    groundPadSize: [52, 40],
    focusLandmarkId: 'ap_patmos',
    nameTags: true,
    props: [
      { id: 'patmos_grotto', kind: 'patriarch_tent', spriteUrl: '/sprites/scenes/patmos_grotto.webp', x: -8, z: -4, size: 11.0 },
      { id: 'patmos_lampstand', kind: 'covenant_pillar', spriteUrl: '/sprites/scenes/patmos_lampstand.webp', x: 7, z: -2, size: 8.5 },
    ],
    actors: [
      {
        id: 'john',
        label: '约翰',
        spriteUrl: '/sprites/scenes/patmos_john.webp',
        x: 0,
        z: 3,
        size: 5.8,
        visible: true,
      },
    ],
  },
};
