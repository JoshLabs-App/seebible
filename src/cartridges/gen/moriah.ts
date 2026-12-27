/**
 * 《创世记》第 22 章 · 摩利亚山献以撒（耶和华以勒）3D 实景卡带（列祖时代 · 约前 2050 年）
 *
 * 真实圣地地理考据（31.78°N, 35.23°E）：
 * 1. 南方起点：别是巴旷野营地（+280m），亚伯拉罕携以撒与二仆清早备驴北行；
 * 2. 圣山高台：摩利亚山（+740m，后来所罗门建圣殿之处，代下 3:1），父子二人背柴拿火与刀登顶；
 * 3. 山脊丛林：稠密小树（sabek）之中预备两角扣住的公羊，显明「耶和华以勒」。
 */

import type { ChapterCartridge } from '../types';

export const MORIAH_EXTRA_SCENE_ID = 'moriah' as const;

export const MORIAH_CARTRIDGE: ChapterCartridge = {
  // 主线程合入后将替换为 'moriah'
  sceneId: 'moriah',
  bookId: 'GEN',
  bookName: '创世记',
  chapter: 22,
  title: '摩利亚山 · 耶和华以勒',
  subtitle: '别是巴三日北行 · 父子背柴登圣山 · 预备公羊立约赐福',
  returnLatLon: [31.78, 35.23],
  eraStage: 'stage2_patriarch_wool',
  audioUrl: 'https://media.fhl.net/unvdavid/01/01_022.mp3',
  durationSec: 148,
  bigIdea:
    '亚伯拉罕在摩利亚山巅以完全的顺服交出独生爱子，却经历神亲自拦阻并预备公羊代替——「耶和华以勒（在耶和华的山上必有预备）」从此成为整本圣经救赎代替的源头记号。',

  landmarks: [
    {
      id: 'beersheba_camp',
      name: '别是巴 · 列祖旷野营地',
      hebrewSub: 'בְּאֵר שֶׁבַע · 南地七井盟约之地（+280m）',
      wx: -13.5,
      wz: 12.0,
      elevationMeters: 280,
      certainty: 'certain',
      modernSite: '以色列内盖夫北缘别是巴古城遗址（Tel Be’er Sheva）',
      summary:
        '亚伯拉罕与非利士王亚比米勒立约、栽种垂丝柳树的南地营地。他清早起来备上驴，劈好燔祭的柴，携以撒与两个仆人起身北上犹大山地。',
      biblicalAnchor: '创 21:31–33；22:1–3',
      cameraPreset: {
        offset: [11.5, 9.5, 13.5],
        lookAtOffset: [0, 1.0, 0],
      },
    },
    {
      id: 'moriah_foothill',
      name: '摩利亚山麓 · 仆人与驴等候处',
      hebrewSub: 'נַעַר וַחֲמוֹר · 第三日举目望见圣山（+610m）',
      wx: -4.2,
      wz: 4.5,
      elevationMeters: 610,
      certainty: 'mainstream',
      modernSite: '耶路撒冷南郊山地古道观景点',
      summary:
        '走了三日路程，亚伯拉罕举目远远看见神所指示的地方，便吩咐两个仆人和驴在此等候，并凭信心宣告「我与童子往那里去拜一拜，就回到你们这里来」。',
      biblicalAnchor: '创 22:4–5',
      cameraPreset: {
        offset: [10.0, 8.2, 12.0],
        lookAtOffset: [0, 1.0, 0],
      },
    },
    {
      id: 'moriah_summit_altar',
      name: '摩利亚山巅 · 未凿原石祭坛',
      hebrewSub: 'מִזְבֵּחַ הַמּוֹרִיָּה · 耶和华以勒之地（+740m）',
      wx: 2.5,
      wz: -4.5,
      elevationMeters: 740,
      certainty: 'certain',
      modernSite: '耶路撒冷摩利亚山圣殿台地（代下 3:1）',
      summary:
        '父子二人同行至此。亚伯拉罕在山巅垒起原石祭坛、摆好木柴，将捆绑的以撒放在柴上；伸手拿刀之际，耶和华的使者从天上呼叫止住他的手。',
      biblicalAnchor: '创 22:9–12, 14；代下 3:1',
      cameraPreset: {
        offset: [12.5, 11.0, 14.8],
        lookAtOffset: [0, 1.6, 0],
      },
    },
    {
      id: 'thicket_ram_ridge',
      name: '圣山丛林 · 稠密小树与公羊',
      hebrewSub: 'אַיִל נֶאֱחַז בַּסְּבַךְ · 神所预备的代替羔羊',
      wx: 7.2,
      wz: -2.0,
      elevationMeters: 732,
      certainty: 'mainstream',
      modernSite: '摩利亚山脊东坡野生灌木与橡树丛',
      summary:
        '亚伯拉罕举目观看，不料有一只公羊，两角扣在稠密的小树（sabek）中。他取了那只公羊献为燔祭，代替他的儿子，并给那地方起名叫耶和华以勒。',
      biblicalAnchor: '创 22:13–14',
      cameraPreset: {
        offset: [9.5, 8.0, 11.2],
        lookAtOffset: [0, 1.0, 0],
      },
    },
  ],

  jacobRoutePoints: [
    [-13.5, 12.0],
    [-9.0, 8.5],
    [-4.2, 4.5],
    [-0.8, 0.2],
    [2.5, -4.5],
  ],
  esauSeirRoutePoints: [
    [2.5, -4.5],
    [7.2, -2.0],
  ],

  acts: [
    {
      id: 'act_depart_beersheba',
      index: 0,
      shortLabel: '别是巴起行',
      title: '清早备驴劈柴，离开别是巴往摩利亚地',
      versesLabel: '创 22:1–3',
      startVerse: 1,
      endVerse: 1,
      landmarkId: 'beersheba_camp',
      tagline: '神试验亚伯拉罕，他清早起来劈好了燔祭的柴，起身往神所指示的地方去',
    },
    {
      id: 'act_ascend_moriah',
      index: 1,
      shortLabel: '父子同登山',
      title: '第三日举目见圣山，父子背柴同行',
      versesLabel: '创 22:4–8',
      startVerse: 2,
      endVerse: 2,
      landmarkId: 'moriah_foothill',
      tagline: '我儿，神必自己预备作燔祭的羊羔。于是二人同行',
    },
    {
      id: 'act_altar_ram',
      index: 2,
      shortLabel: '筑坛与公羊',
      title: '山巅筑坛捆绑以撒，天使呼叫预备公羊',
      versesLabel: '创 22:9–13',
      startVerse: 3,
      endVerse: 3,
      landmarkId: 'moriah_summit_altar',
      tagline: '不可在这童子身上下手，一点不可害他；现在我知道你是敬畏神的了',
      interactive: {
        kind: 'build_altar',
        promptTitle: '创 22:9–13 · 叠起摩利亚山巅原石祭坛',
        promptHint: '点击山巅祭坛或右侧按钮，见证原石筑坛与稠密小树中预备公羊代替以撒',
      },
    },
    {
      id: 'act_jehovah_jireh',
      index: 3,
      shortLabel: '耶和华以勒',
      title: '起名耶和华以勒，神起誓赐福地上万国',
      versesLabel: '创 22:14–18',
      startVerse: 4,
      endVerse: 4,
      landmarkId: 'thicket_ram_ridge',
      tagline: '在耶和华的山上必有预备；地上万国都必因你的后裔得福',
    },
  ],

  verses: [
    {
      verse: 2,
      startSec: 0,
      endSec: 34,
      text: '神说：「你带着你的儿子，就是你独生的儿子，你所爱的以撒，往摩利亚地去，在我所要指示你的山上，把他献为燔祭。」（创 22:2）',
      actId: 'act_depart_beersheba',
      landmarkId: 'beersheba_camp',
      sceneFact: '晨曦初照别是巴黑羊毛帐棚，亚伯拉罕携以撒与备妥柴薪的驴队北行。',
      routeProgress: 0.12,
    },
    {
      verse: 8,
      startSec: 34,
      endSec: 72,
      text: '亚伯拉罕说：「我儿，神必自己预备作燔祭的羊羔。」于是二人同行。（创 22:8）',
      actId: 'act_ascend_moriah',
      landmarkId: 'moriah_foothill',
      sceneFact: '仆人与驴留在摩利亚山麓等候，以撒背着木柴随父亲踏上山径。',
      routeProgress: 0.52,
    },
    {
      verse: 12,
      startSec: 72,
      endSec: 112,
      text: '天使说：「你不可在这童子身上下手，一点不可害他。现在我知道你是敬畏神的了，因为你没有将你的儿子，就是你独生的儿子，留下不给我。」（创 22:12）',
      actId: 'act_altar_ram',
      landmarkId: 'moriah_summit_altar',
      sceneFact: '摩利亚山巅粗石祭坛已筑成，天上声音止住刀锋，公羊现于稠密小树中。',
      routeProgress: 0.88,
    },
    {
      verse: 14,
      startSec: 112,
      endSec: 148,
      text: '亚伯拉罕给那地方起名叫「耶和华以勒」，直到今日人还说：「在耶和华的山上必有预备。」（创 22:14）',
      actId: 'act_jehovah_jireh',
      landmarkId: 'thicket_ram_ridge',
      sceneFact: '圣山石坛余烬升起柔和金光，千年后所罗门圣殿亦将立于同一山巅。',
      routeProgress: 1.0,
    },
  ],

  studyCards: [
    {
      id: 'moriah_geo',
      category: 'geo',
      categoryLabel: '圣山纵贯',
      title: '从别是巴三日北行至摩利亚山（代下 3:1）',
      verses: '创 22:2, 4；代下 3:1',
      certainty: 'certain',
      oneLineInsight: '别是巴到耶路撒冷直线约 72 公里、沿山地脊线步行约 80 公里，恰合古近东负重驴行三日脚程。',
      detail:
        '《历代志下》3:1 明确将所罗门建殿的耶路撒冷圣殿山指认为「摩利亚山」。从南地低谷（+280m）北上犹大中央山地（+740m），第三日行至伯利恒以北高坡时，「举目远远看见那地方」在地形视线上一目了然。',
      crossRef: '代下 3:1；撒下 24:18–25',
      focusLandmarkId: 'moriah_summit_altar',
    },
    {
      id: 'moriah_hebrew',
      category: 'hebrew',
      categoryLabel: '希伯来词根',
      title: '「耶和华以勒（YHWH Yireh）」的双重词义',
      verses: '创 22:8, 14',
      certainty: 'certain',
      hebrewTerm: 'יְהוָה יִרְאֶה',
      hebrewTranslit: 'YHWH Yireh',
      hebrewMeaning: '耶和华必看见 / 耶和华必预备',
      oneLineInsight: '希伯来文动词 raah 本义是「看见」，在创 22:8 与 22:14 中延展为「看顾并亲自预备」。',
      detail:
        '亚伯拉罕先在途中对以撒说「神必自己看见（预备）羊羔」，事后又以同一动词为山巅命名。这组文字呼应揭示圣经救赎观：神先看见人的绝境，便在人无法自救处亲自提供替代的祭物。',
      crossRef: '约 1:29；罗 8:32',
      focusLandmarkId: 'thicket_ram_ridge',
    },
    {
      id: 'moriah_artifact',
      category: 'artifact',
      categoryLabel: '近东背景',
      title: '古近东献长子习俗与「以羊代子」的决裂',
      verses: '创 22:10–13',
      certainty: 'mainstream',
      oneLineInsight: '迦南与美索不达米亚周边文化常在危急时行活人献祭，唯独创世记在此划下「神绝不要人祭」的界线。',
      detail:
        '多处叙利亚—巴勒斯坦中青铜与铁器时代遗址曾发现儿童祭祀坑（如陀斐特遗址）；创世记 22 章顺着当时人所理解的最高奉献形式展开考验，却在刀落前一刻由神亲自叫停，并以公羊代替，奠定以色列律法严禁人祭的神学根基。',
      crossRef: '利 18:21；弥 6:6–8',
      focusLandmarkId: 'moriah_summit_altar',
    },
  ],

  stage: {
    id: 'moriah_ch22',
    lat: 31.78,
    lon: 35.23,
    zoom: 13.23,
    pitch: 54,
    bearing: -15,
    meterScale: 10.5,
    groundPadSize: [52, 40],
    focusLandmarkId: 'gen_moriah',
    nameTags: true,
    props: [
      { id: 'moriah_altar', kind: 'stone_altar', x: 0, z: -4, size: 6.5 },
      { id: 'moriah_ram', kind: 'sacred_oak', spriteUrl: '/sprites/scenes/moriah_ram_thicket.webp', x: 10, z: -2, size: 7.5 },
    ],
    actors: [
      {
        id: 'abraham_isaac',
        label: '亚伯拉罕与以撒',
        spriteUrl: '/sprites/scenes/moriah_abraham_isaac.webp',
        x: -3,
        z: 3,
        size: 6.2,
        visible: true,
      },
    ],
  },
};
