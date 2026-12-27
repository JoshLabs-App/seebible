/**
 * 《路加福音》23–24 章 /《约翰福音》19–20 章 · 各各他与园中滚石空坟墓 3D 实景卡带（第一世纪 · 约主后 30–33 年）
 *
 * 真实圣地地理考据（31.78°N, 35.23°E）：
 * 1. 东侧橄榄山麓：客西马尼园（+710m），越过汲沦溪谷（+670m）通往耶路撒冷城垣；
 * 2. 城门外石崖：各各他 / 髑髅地（+755m），位于第一世纪耶路撒冷北城墙外采石场高岩；
 * 3. 园中凿石墓：紧邻各各他的园中圆盘滚石新墓，七日头一日黎明石头已经滚开。
 */

import type { ChapterCartridge } from '../types';

export const CALVARY_EXTRA_SCENE_ID = 'calvary' as const;

export const CALVARY_CARTRIDGE: ChapterCartridge = {
  // 主线程合入后将替换为 'calvary'，bookId 亦将切为 'LUK'
  sceneId: 'calvary',
  bookId: 'LUK',
  bookName: '路加福音',
  chapter: 24,
  title: '耶路撒冷 · 各各他与空坟墓清晨',
  subtitle: '出城往髑髅地 · 园中圆盘滚石新墓 · 七日头一日黎明复活',
  returnLatLon: [31.78, 35.23],
  eraStage: 'stage4_galilee_first_century',
  audioUrl: 'https://media.fhl.net/unvdavid/42/42_024.mp3',
  durationSec: 168,
  bigIdea:
    '主在耶路撒冷城外各各他亲尝十字架的死味并宣告「成了」，安葬于亚利马太约瑟新凿的园中石墓；然而七日的头一日黎明，滚开的墓石与空坟墓向历史宣告：死已被生命吞灭。',

  landmarks: [
    {
      id: 'gethsemane_olive',
      name: '客西马尼 · 橄榄山古榨油园',
      hebrewSub: 'גַּת שְׁמָנִים · 汲沦溪东麓橄榄林（+710m）',
      wx: 13.0,
      wz: 8.5,
      elevationMeters: 710,
      certainty: 'certain',
      modernSite: '耶路撒冷橄榄山西麓客西马尼园（Gethsemane）',
      summary:
        '意为「榨油坊」的橄榄园，隔汲沦溪与圣殿东墙相望。受难前夜耶稣在此俯伏祷告，汗珠如大血点滴在地上，随后被带过溪谷入城受审。',
      biblicalAnchor: '路 22:39–44；约 18:1',
      cameraPreset: {
        offset: [10.8, 8.8, 12.6],
        lookAtOffset: [0, 1.0, 0],
      },
    },
    {
      id: 'temple_mount_veil',
      name: '圣殿高台 · 幔子裂开与城垣',
      hebrewSub: 'הֵיכָל · 申初时分殿里幔子从当中裂为两半（+740m）',
      wx: 2.8,
      wz: 5.5,
      elevationMeters: 740,
      certainty: 'certain',
      modernSite: '第一世纪希律整修之耶路撒冷圣殿区',
      summary:
        '各各他受难从午正到申初遍地黑暗，正当此时，圣殿里隔开圣所与至圣所的厚重幔子从当中裂为两半，象征通往神面前的道路已然敞开。',
      biblicalAnchor: '路 23:44–45；来 10:19–20',
      cameraPreset: {
        offset: [11.5, 9.5, 13.5],
        lookAtOffset: [0, 1.4, 0],
      },
    },
    {
      id: 'calvary_skull_rock',
      name: '各各他 · 城门外髑髅地石崖',
      hebrewSub: 'גָּלְגֹּלְתָּא · 第一世纪耶路撒冷北墙外古采石高丘（+755m）',
      wx: -6.5,
      wz: -3.2,
      elevationMeters: 755,
      certainty: 'debated',
      modernSite: '圣墓教堂古采石遗址 vs 大马士革门北花园冢（两说并陈）',
      summary:
        '希伯来话叫「各各他」，意思是「髑髅地」，位于当时城门之外、靠近大路之处。主在此被钉十字架，并将灵魂交在父神手里。',
      biblicalAnchor: '路 23:33, 46；约 19:17–20, 30',
      cameraPreset: {
        offset: [12.8, 10.5, 14.8],
        lookAtOffset: [0, 1.8, 0],
      },
    },
    {
      id: 'garden_rolling_tomb',
      name: '园中石墓 · 滚开大石的空坟墓',
      hebrewSub: 'μνημεῖον λαξευτόν · 新凿磐石墓与七日头一日清晨（+750m）',
      wx: 3.5,
      wz: -6.5,
      elevationMeters: 750,
      certainty: 'certain',
      modernSite: '耶路撒冷第一世纪犹太凿石滚石墓葬区',
      summary:
        '靠近钉十字架的地方有一个园子，园里有亚利马太约瑟从磐石中凿出的新坟墓。七日头一日黎明，大石已经滚开，墓内只留整齐的细麻布。',
      biblicalAnchor: '路 23:53；24:1–6；约 19:41–42；20:1–8',
      cameraPreset: {
        offset: [11.2, 8.8, 13.0],
        lookAtOffset: [0, 1.2, 0],
      },
    },
  ],

  jacobRoutePoints: [
    [13.0, 8.5],
    [8.0, 7.0],
    [2.8, 5.5],
    [-2.0, 1.2],
    [-6.5, -3.2],
  ],
  esauSeirRoutePoints: [
    [-6.5, -3.2],
    [-1.5, -5.0],
    [3.5, -6.5],
  ],

  acts: [
    {
      id: 'act_gethsemane_via',
      index: 0,
      shortLabel: '客西马尼出城',
      title: '橄榄山祷告后被押，古利奈人西门同背十架出城',
      versesLabel: '路 22:39–44；23:26',
      startVerse: 1,
      endVerse: 1,
      landmarkId: 'gethsemane_olive',
      tagline: '不要成就我的意思，只要成就你的意思',
    },
    {
      id: 'act_calvary_cross',
      index: 1,
      shortLabel: '各各他受难',
      title: '城外髑髅地被钉，遍地黑暗中宣告「成了」',
      versesLabel: '路 23:33–46；约 19:30',
      startVerse: 2,
      endVerse: 2,
      landmarkId: 'calvary_skull_rock',
      tagline: '父啊，我将我的灵魂交在你手里！说了这话，气就断了',
    },
    {
      id: 'act_garden_tomb',
      index: 2,
      shortLabel: '园中新凿石墓',
      title: '细麻布裹好安葬新坟墓，滚大石封住墓门',
      versesLabel: '路 23:50–55；约 19:41–42',
      startVerse: 3,
      endVerse: 3,
      landmarkId: 'garden_rolling_tomb',
      tagline: '安放在石头凿成的坟墓里；那里头从来没有葬过人',
    },
    {
      id: 'act_resurrection_dawn',
      index: 3,
      shortLabel: '清晨空坟墓',
      title: '七日头一日黎明石头滚开，天使宣告主已复活',
      versesLabel: '路 24:1–7；约 20:1–8',
      startVerse: 4,
      endVerse: 4,
      landmarkId: 'garden_rolling_tomb',
      tagline: '为什么在死人中找活人呢？他不在这里，已经复活了',
      interactive: {
        kind: 'temple_glory',
        promptTitle: '路 24:1–6 · 见证清晨园中滚石空坟墓的黎明荣光',
        promptHint: '点击园中空坟墓或右侧按钮，查看第一世纪圆盘滚石石墓与复活清晨晨曦',
      },
    },
  ],

  verses: [
    {
      verse: 33,
      startSec: 0,
      endSec: 40,
      text: '到了一个地方，名叫「髑髅地」，就在那里把耶稣钉在十字架上，又钉了两个犯人：一个在右边，一个在左边。（路 23:33）',
      actId: 'act_gethsemane_via',
      landmarkId: 'calvary_skull_rock',
      sceneFact: '队伍由客西马尼与耶路撒冷北城门外沿石坡行至各各他采石高崖。',
      routeProgress: 0.35,
    },
    {
      verse: 46,
      startSec: 40,
      endSec: 84,
      text: '耶稣大声喊着说：「父啊！我将我的灵魂交在你手里。」说了这话，气就断了。（路 23:46）',
      actId: 'act_calvary_cross',
      landmarkId: 'temple_mount_veil',
      sceneFact: '申初遍地昏暗，圣殿幔子裂为两半，百夫长在山崖下惊叹见证。',
      routeProgress: 0.72,
    },
    {
      verse: 2,
      startSec: 84,
      endSec: 126,
      text: '七日的头一日，黎明的时候，那些妇女带着所预备的香料来到坟墓前，看见石头已经从坟墓滚开了，（路 24:1–2）',
      actId: 'act_garden_tomb',
      landmarkId: 'garden_rolling_tomb',
      sceneFact: '橄榄树荫环绕的花园岩壁前，圆形大石门已沿石槽向旁滚开。',
      routeProgress: 0.92,
    },
    {
      verse: 6,
      startSec: 126,
      endSec: 168,
      text: '「为什么在死人中找活人呢？他不在这里，已经复活了。当记念他还在加利利的时候怎样告诉你们，」（路 24:5–6）',
      actId: 'act_resurrection_dawn',
      landmarkId: 'garden_rolling_tomb',
      sceneFact: '空坟墓内透出温暖破晓金光，彼得与约翰奔跑来到墓前看见而信。',
      routeProgress: 1.0,
    },
  ],

  studyCards: [
    {
      id: 'calvary_location',
      category: 'geo',
      categoryLabel: '两说并陈',
      title: '各各他与空坟墓地点：圣墓教堂古采石场 vs 花园坟墓',
      verses: '约 19:20, 41；来 13:12',
      certainty: 'debated',
      oneLineInsight: '圣墓教堂所在地符合「主后 30 年第二北墙外古采石场」考古年代，而花园坟墓则完整保留了第一世纪园墓景貌。',
      detail:
        '历史与考古学界主流倾向耶路撒冷老城内的圣墓教堂遗址：发掘证实该处在希律阿格里帕扩建第三北墙（主后 41–44 年）之前确属城外废弃石灰岩采石场与墓葬区；大马士革门北的「花园坟墓」岩墓虽多定年于铁器时代晚期，却极生动地保存了当年「园中石崖与墓前石槽」的实景形态。',
      crossRef: '来 13:12；可 15:22',
      focusLandmarkId: 'calvary_skull_rock',
    },
    {
      id: 'calvary_rolling_stone',
      category: 'artifact',
      categoryLabel: '墓葬考古',
      title: '第一世纪「圆盘滚石墓（Rolling-Stone Tomb）」的机械结构',
      verses: '可 15:46；太 27:60；路 24:2',
      certainty: 'certain',
      oneLineInsight: '约 1.2–1.5 米高的磨盘形石灰岩圆石立于微斜石槽中，极易顺坡滚下封门，却需数名壮汉合力才能推开。',
      detail:
        '耶路撒冷周边仅见少数第二圣殿末期富户使用这种圆盘滚石门（如大希律家族墓与王后海伦娜墓），与福音书「亚利马太的约瑟是个财主、新凿石墓」完全吻合。墓门石槽呈轻微坡度，妇女清晨彼此问「谁给我们把石头从墓门滚开呢」正源于此物理构造。',
      crossRef: '太 27:57–60；可 16:3–4',
      focusLandmarkId: 'garden_rolling_tomb',
    },
    {
      id: 'calvary_tomb_garden',
      category: 'hebrew',
      categoryLabel: '原文细读',
      title: '「新凿磐石之墓（μνημεῖον λαξευτόν）」与逾越节安葬时序',
      verses: '路 23:53–54；约 19:41–42',
      certainty: 'certain',
      hebrewTerm: 'μνημεῖον λαξευτόν',
      hebrewTranslit: 'mnemeion laxeuton',
      hebrewMeaning: '从整块磐石凿出来的坟墓',
      oneLineInsight: '申初（约下午三点）气断，距离日落安息日开始仅余两三小时，故须就近安葬在紧邻各各他的园中新墓。',
      detail:
        '按犹太律法（申 21:23）与逾越节安息日规矩，尸体不可挂在木头上过夜。园中空墓离刑场极近，使约瑟与尼哥底母得以在日落前迅速以细麻布和沉香没药完成初葬，妇女则等到七日头一日天未亮再携香膏前来。',
      crossRef: '申 21:22–23；约 19:39–42',
      focusLandmarkId: 'garden_rolling_tomb',
    },
  ],

  stage: {
    id: 'calvary_lk24',
    lat: 31.7781,
    lon: 35.2354,
    zoom: 13.23,
    pitch: 54,
    bearing: -14,
    meterScale: 10.5,
    groundPadSize: [52, 40],
    focusLandmarkId: 'gp_jerusalem',
    nameTags: true,
    props: [
      { id: 'calvary_cross', kind: 'covenant_pillar', spriteUrl: '/sprites/scenes/calvary_golgotha_cross.webp', x: -6, z: -4, size: 10.0 },
      { id: 'garden_tomb', kind: 'stone_well', spriteUrl: '/sprites/scenes/calvary_empty_tomb.webp', x: 7, z: 0, size: 9.5 },
    ],
    actors: [],
  },
};
