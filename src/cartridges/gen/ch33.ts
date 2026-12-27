/**
 * 《创世记》第 33 章零运行时声明式剧本卡带（经真实圣经历史地理严格核审版）
 *
 * 真实圣地空间考据（35.20°E..35.82°E, 31.98°N..32.32°N）：
 * 1. 昨夜（创 32:22–31）：雅各已在东北侧雅博渡口/毗努伊勒（Tulul edh-Dhahab 出谷口，wx=+18.5, wz=-7.2）率全家与千畜渡过雅博河来到南岸；
 * 2. 今晨主舞台（创 33:1–16）：并非狭窄深谷，而是雅博河以南、约旦河以东宽达 8–10 公里的「约旦河东开阔冲积大平原（The Ghor / 疏割平原，海拔 -260m..-280m）」！
 *    - 东方背景是层叠基列群山，北侧身后是向西汇入约旦河的雅博河，西侧隔着蜿蜒约旦河遥望示剑双峰；
 *    - 在这片一望无际、零河流阻隔的平坦草场上：雅各得以「举目远望」正南平川大道迎面北上的以扫四百人，将家眷横向排开三列，五群580头礼物群群相离向南迎去，后营上千乳养牛羊绵延平原！
 * 3. 分道与后续（创 33:16–20）：以扫率四百人沿河东平川大道南归西珥；雅各却转身往西北疏割（Tell Deir Alla, wx=+11.2, wz=-5.6）盖房搭棚，后涉渡约旦河顺瓦迪法拉宽谷西上示剑城东（Tell Balata, wx=-30.2, wz=-9.6，+521m）。
 */

import type { ChapterCartridge } from '../types';

export const GEN_CH33_CARTRIDGE: ChapterCartridge = {
  sceneId: 'ch33',
  bookId: 'GEN',
  bookName: '创世记',
  chapter: 33,
  title: '约旦河东平原至示剑',
  subtitle: '出毗努伊勒下河东平原 · 七拜相拥 · 疏割搭棚与示剑筑坛',
  returnLatLon: [32.18, 35.55],
  eraStage: 'stage2_patriarch_wool',
  audioUrl: 'https://media.fhl.net/unvdavid/1/1_033.mp3',
  durationSec: 200.48,
  bigIdea:
    '以扫飞奔的拥抱一秒推翻了雅各整夜的恐惧算计；雅各把二十年前夺走的「祝福（berakah）」亲手归还——但他口中说往南去西珥，脚步却折向西北停在疏割与示剑。',

  landmarks: [
    {
      id: 'penuel_jabbok',
      name: '河东开阔平原 · 毗努伊勒南原',
      hebrewSub: 'Plains South of Jabbok · 两队主人当先对迎与千畜分群全景',
      wx: 12.2,
      wz: 5.4,
      elevationMeters: -265,
      certainty: 'certain',
      modernSite: '约旦河东大平原（The Ghor，北邻雅博河，东倚基列山麓毗努伊勒）',
      summary:
        '清晨走出毗努伊勒山麓后，宽达十公里的约旦河东平坦草场一览无余：主人雅各亲自走在全队最前头（创 33:3），身后依次是三列家眷与绵延十余里的 1,400 余头纯种牛羊驼驴（五群礼物已在东侧路旁肃立待收）；对面主人以扫徒步阔步走在四百壮丁最前头迎面而来（中青铜时代尚无骑马骑兵，创 33:4 以扫徒步飞奔跑来相拥）。',
      biblicalAnchor: '创 32:14–23；33:1–4、8',
      cameraPreset: {
        // 全景俯瞰：右侧两队主人当先相对，中左三列家眷与 20 余支纯种牧群（牧人领头+牧羊犬巡边）浩浩荡荡绵延山麓！
        offset: [-19.8, 10.8, -6.2],
        lookAtOffset: [0.3, 0.1, 1.2],
      },
    },
    {
      id: 'jabbok_plain',
      name: '河东会面草场 · 七拜相拥处',
      hebrewSub: 'Meeting Plain of Ghor · 五群580头礼物陈列与兄弟相拥处',
      wx: 11.1,
      wz: 11.4,
      elevationMeters: -278,
      certainty: 'mainstream',
      modernSite: '约旦河东谷疏割以南开阔牧草平原',
      summary:
        '毫无河流阻隔的平坦草甸。雅各越过三列家眷向南一连七次俯伏，前锋五礼共 580 头牲畜（220山羊、220绵羊、60母子骆驼、50牛、30驴）分群陈列于平原之上；以扫脱离四百人阵列飞奔跑来抱颈同哭。',
      biblicalAnchor: '创 33:3–11',
      cameraPreset: {
        offset: [-12.4, 6.4, -4.8],
        lookAtOffset: [0.2, 0.15, 1.4],
      },
    },
    {
      id: 'seir_fork',
      name: '河东南下大道 · 往西珥方向',
      hebrewSub: 'Rift Valley Way to Seir (שֵׂעִיר · 通往死海东南西珥高地)',
      wx: 10.6,
      wz: 16.8,
      elevationMeters: -282,
      certainty: 'certain',
      modernSite: '约旦大裂谷东侧纵贯南北的平坦古商道',
      summary:
        '顺着平坦的约旦河东谷一直向南通往死海东南西珥山的大道。以扫轻装四百人当日沿此南归；雅各因孩子们年幼娇嫩、上千头牛羊正在乳养不能催赶，在此掉头折向西北疏割。',
      biblicalAnchor: '创 33:12–16',
      cameraPreset: {
        offset: [-11.8, 6.6, -6.2],
        lookAtOffset: [0.3, 0.15, 1.4],
      },
    },
    {
      id: 'succoth',
      name: '疏割 · 约旦河东棚寨',
      hebrewSub: 'Succoth (סֻכּוֹת · 牲畜草棚)',
      wx: 9.2,
      wz: -6.0,
      elevationMeters: -268,
      certainty: 'mainstream',
      modernSite: '约旦河东谷 Tell Deir Alla 考古土丘遗址（紧邻雅博河汇入约旦河三角洲）',
      summary:
        '水草丰茂的大裂谷河东沃野（海平面下 268 米）。与以扫分道后，雅各北折至此停步，为自己盖造泥砖房屋，又为正在哺乳的牛羊群搭起座座枝叶草棚。',
      biblicalAnchor: '创 33:17',
      cameraPreset: {
        offset: [-7.8, 5.4, 6.8],
        lookAtOffset: [0.4, 0.2, -0.4],
      },
    },
    {
      id: 'shechem',
      name: '示剑城东 · 伊利伊罗伊以色列坛',
      hebrewSub: 'Shechem (שְׁכֶם · 以巴路山929m与基利心山876m双峰宽谷)',
      wx: -29.8,
      wz: -9.6,
      elevationMeters: 521,
      certainty: 'certain',
      modernSite: '纳布卢斯东侧 Tell Balata 中青铜时代巨石城门遗址',
      summary:
        '从疏割西渡约旦河浅滩，顺着天然宽缓的瓦迪法拉（Wadi Far’a）河谷一路西上爬升近 800 米，抵达以巴路山与基利心山之间的示剑城东平原。雅各以百块银子买地支帐，垒立未凿原石祭坛。',
      biblicalAnchor: '创 33:18–20（参创 35:1）',
      cameraPreset: {
        offset: [9.2, 6.2, 8.6],
        lookAtOffset: [-0.8, 0.35, -0.2],
      },
    },
  ],

  /**
   * 雅各真实行进路线：
   * 东北毗努伊勒出山口（已过北侧雅博河） -> 下到河东开阔平原南向迎见以扫 -> 分道后折返西北疏割 -> 西渡约旦河顺瓦迪法拉宽谷直抵示剑城东！
   */
  jacobRoutePoints: [
    [22.8, -4.8],
    [16.0, -4.6],
    [12.6, -1.8],
    [11.8, 3.8],
    [11.0, 11.8],
    [9.2, -6.0],
    [5.4, -6.6],
    [-3.5, -7.6],
    [-13.5, -8.9],
    [-22.5, -9.3],
    [-29.8, -9.6],
  ],

  /**
   * 以扫四百人路线：100% 沿着约旦河东一望无际的平坦大平原自南向北迎来（16节后沿原路南归西珥）
   */
  esauSeirRoutePoints: [
    [10.9, 14.0],
    [10.7, 17.2],
    [10.5, 20.4],
    [10.3, 23.2],
    [10.1, 25.4],
  ],

  acts: [
    {
      id: 'ranks',
      index: 0,
      shortLabel: '平原布阵',
      title: '第一幕 · 河东平原远望四百人与三列布阵',
      versesLabel: '创 33:1–2',
      startVerse: 1,
      endVerse: 2,
      landmarkId: 'penuel_jabbok',
      tagline: '走出毗努伊勒下到河东开阔平原，远见四百人北上，分排三列家眷',
      // 镜头落到雅博河畔毗努伊勒（真实经纬度反推，与 30m 高精 DEM 自洽）
      cameraOffset: { dLat: 0.0002, dLon: -0.0004, zoom: 15.2, pitch: 58, bearing: -12 },
      actorMoves: {
        // 雅各一家列阵于毗努伊勒渡口（真实地标 wx 1.43 / wz -1.50）
        jacob: { x: 1.4, z: -1.5 },
        // 以扫尚在东北，远处可见
        esau: { x: -0.2, z: 9.9 },
        bilhah: { x: 3.6, z: -3.4 },
        zilpah: { x: 1.2, z: -3.4 },
        leah: { x: 2.4, z: 0.2 },
        rachel: { x: 2.4, z: 3.8 },
      },
      interactive: {
        kind: 'arrange_ranks',
        promptTitle: '微互动 · 核对创 33:2 平原三列纵深站位',
        promptHint: '点按调换家眷三队前后次序，体会雅各在开阔平原上面对四百人时将拉结约瑟护在尽后头的心境',
      },
    },
    {
      id: 'embrace',
      index: 1,
      shortLabel: '七拜相拥',
      title: '第二幕 · 越众七拜与飞奔相拥',
      versesLabel: '创 33:3–7',
      startVerse: 3,
      endVerse: 7,
      landmarkId: 'jabbok_plain',
      tagline: '开阔草场上微跛越众一连七拜，哥哥飞奔跑来抱颈同哭',
      // 镜头南移到雅博河下游的会面草场
      cameraOffset: { dLat: 0.0003, dLon: -0.0002, zoom: 15.25, pitch: 57, bearing: -18 },
      actorMoves: {
        // 雅各自毗努伊勒南行七拜，抵会面草场（真实地标 wx 0.33 / wz 4.50）
        jacob: { x: 0.5, z: 3.4 },
        // 以扫自东北飞奔而来
        esau: { x: 0.4, z: 7.2 },
        // 家眷留在渡口未动
        bilhah: { x: 3.6, z: -3.4 },
        zilpah: { x: 1.2, z: -3.4 },
        leah: { x: 2.4, z: 0.2 },
        rachel: { x: 2.4, z: 3.8 },
      },
      interactive: {
        kind: 'seven_bows',
        promptTitle: '微互动 · 一步一拜走向兄长（0 / 7）',
        promptHint: '轻触平原前方的雅各，陪他微跛向南行完七次俯伏，见证以扫飞奔相拥',
      },
    },
    {
      id: 'berakah',
      index: 2,
      shortLabel: '归还祝福',
      title: '第三幕 · 五群礼物与见兄如见神面',
      versesLabel: '创 33:8–11',
      startVerse: 8,
      endVerse: 11,
      landmarkId: 'jabbok_plain',
      tagline: '和合本写「礼物」，希伯来原文换成了当年夺走的「祝福」',
      cameraOffset: { dLat: 0.0003, dLon: -0.0001, zoom: 15.35, pitch: 54, bearing: -8 },
      actorMoves: {
        // 雅各俯伏在地，以扫扶起他的肩（创 33:7），相会在会面草场
        jacob: { x: 0.5, z: 4.4 },
        esau: { x: 0.4, z: 4.8 },
        // 家眷始上前下拜
        bilhah: { x: 3.2, z: 2.6 },
        zilpah: { x: 1.0, z: 2.6 },
        leah: { x: 2.2, z: 5.4 },
        rachel: { x: 2.2, z: 8.0 },
      },
    },
    {
      id: 'pace',
      index: 3,
      shortLabel: '量力慢行',
      title: '第四幕 · 体恤乳畜慢行与西珥分道',
      versesLabel: '创 33:12–16',
      startVerse: 12,
      endVerse: 16,
      landmarkId: 'seir_fork',
      tagline: '照着幼童与哺乳母羊的脚力缓行，以扫沿河东平川南归西珥',
      // 镜头南移到大裂谷东侧古商道分岔处
      cameraOffset: { dLat: 0.0004, dLon: -0.0003, zoom: 15.1, pitch: 55, bearing: -22 },
      actorMoves: {
        // 以扫轻装当日南归西珥分岔（真实地标 wx -0.17 / wz 9.90）
        esau: { x: -0.2, z: 9.9 },
        // 雅各因孩子年幼、上千头牛羊正在乳养而不能催赶，仍在会面草场一带
        jacob: { x: 0.5, z: 3.0 },
        bilhah: { x: 3.2, z: 1.8 },
        zilpah: { x: 1.0, z: 1.8 },
        leah: { x: 2.2, z: 4.6 },
        rachel: { x: 2.2, z: 7.2 },
      },
    },
    {
      id: 'succoth_shechem',
      index: 4,
      shortLabel: '疏割与示剑',
      title: '第五幕 · 疏割搭棚、涉约旦河与示剑筑坛',
      versesLabel: '创 33:17–20',
      startVerse: 17,
      endVerse: 20,
      landmarkId: 'shechem',
      tagline: '口说往南去西珥，脚却折返西北疏割盖房、渡河上示剑买地筑坛',
      // 镜头落到疏割（雅各折返渡约旦河北上处，舞台局部 wx -1.57 / wz -12.90）
      cameraOffset: { dLat: -0.0003, dLon: 0.0005, zoom: 14.6, pitch: 58, bearing: 8 },
      actorMoves: {
        // 雅各折返西北渡约旦河，至疏割搭棚
        jacob: { x: -1.4, z: -12.2 },
        bilhah: { x: 1.6, z: -13.4 },
        zilpah: { x: -0.6, z: -13.4 },
        leah: { x: 0.4, z: -10.4 },
        rachel: { x: 0.4, z: -7.6 },
        // 以扫继续南归西珥，离场
        esau: { x: -0.4, z: 14.5 },
      },
      interactive: {
        kind: 'build_altar',
        promptTitle: '微互动 · 垒石筑立「伊利伊罗伊以色列」坛',
        promptHint: '在示剑城东摩利橡树与帐棚旁点按筑坛，以新名「以色列」称呼神',
      },
    },
  ],

  verses: [
    {
      verse: 1,
      startSec: 5.02,
      endSec: 17.64,
      text: '雅各举目观看，见以扫来了，后头跟着四百人，他就把孩子们分开交给利亚、拉结，和两个使女，',
      actId: 'ranks',
      landmarkId: 'penuel_jabbok',
      sceneFact: '约旦河东开阔平原：昨夜已渡过北侧雅博河，清晨在一望无际的河谷草场上远远望见南方四百人列阵北上。',
      routeProgress: 0.16,
    },
    {
      verse: 2,
      startSec: 17.64,
      endSec: 26.72,
      text: '并且叫两个使女和她们的孩子在前头，利亚和她的孩子在后头，拉结和约瑟在尽后头。',
      actId: 'ranks',
      landmarkId: 'penuel_jabbok',
      sceneFact: '平原三列横阵：辟拉悉帕四子在最南前线，利亚六子一女居中，拉结与约瑟护在北侧尽后头，后方跟着上千本营乳畜。',
      routeProgress: 0.19,
    },
    {
      verse: 3,
      startSec: 26.72,
      endSec: 33.96,
      text: '他自己在他们前头过去，一连七次俯伏在地才就近他哥哥。',
      actId: 'embrace',
      landmarkId: 'jabbok_plain',
      sceneFact: '转折点：微跛的雅各越过三列家眷走到开阔草场最前头，向南面朝以扫一连七次俯伏。',
      routeProgress: 0.25,
    },
    {
      verse: 4,
      startSec: 33.96,
      endSec: 44.48,
      text: '以扫跑来迎接他，将他抱住，又搂着他的颈项，与他亲嘴，两个人就哭了。',
      actId: 'embrace',
      landmarkId: 'jabbok_plain',
      sceneFact: '平坦原野毫无阻隔：以扫脱离四百人阵列飞奔跑来，抱住、搂颈、亲嘴、两人同哭。',
      routeProgress: 0.28,
    },
    {
      verse: 5,
      startSec: 44.48,
      endSec: 58.32,
      text: '以扫举目看见妇人孩子，就说：「这些和你同行的是谁呢？」雅各说：「这些孩子是神施恩给你的仆人的。」',
      actId: 'embrace',
      landmarkId: 'jabbok_plain',
      sceneFact: '以扫望向后方开阔草地上的三列家眷发问，雅各归荣耀于神的施恩。',
      routeProgress: 0.29,
    },
    {
      verse: 6,
      startSec: 58.32,
      endSec: 62.3,
      text: '于是两个使女和她们的孩子前来下拜；',
      actId: 'embrace',
      landmarkId: 'jabbok_plain',
      sceneFact: '第一梯队辟拉、悉帕领四子（但、拿弗他利、迦得、亚设）上前下拜。',
      routeProgress: 0.3,
    },
    {
      verse: 7,
      startSec: 62.3,
      endSec: 69.8,
      text: '利亚和她的孩子也前来下拜；随后约瑟和拉结也前来下拜。',
      actId: 'embrace',
      landmarkId: 'jabbok_plain',
      sceneFact: '留意经文语序细节：前文是「拉结和约瑟」，此处变为「约瑟和拉结」——年幼约瑟站在母亲身前一同下拜。',
      routeProgress: 0.31,
    },
    {
      verse: 8,
      startSec: 69.8,
      endSec: 80.96,
      text: '以扫说：「我所遇见的这些群畜是甚么意思呢？」雅各说：「是要在我主面前蒙恩的。」',
      actId: 'berakah',
      landmarkId: 'jabbok_plain',
      sceneFact: '河东大平原上分五群相离陈列的 580 余头礼物（山羊220、绵羊220、带驹母驼30、牛50、驴30）。',
      routeProgress: 0.32,
    },
    {
      verse: 9,
      startSec: 80.96,
      endSec: 88.06,
      text: '以扫说：「兄弟啊，我的已经够了，你的仍归你吧！」',
      actId: 'berakah',
      landmarkId: 'jabbok_plain',
      sceneFact: '以扫称呼「兄弟啊」，宽厚摆手推辞厚礼，显明拥抱并非因礼物收买。',
      routeProgress: 0.33,
    },
    {
      verse: 10,
      startSec: 88.06,
      endSec: 102.82,
      text: '雅各说：「不然，我若在你眼前蒙恩，就求你从我手里收下这礼物；因为我见了你的面，如同见了神的面，并且你容纳了我。',
      actId: 'berakah',
      landmarkId: 'jabbok_plain',
      sceneFact: '「见你的面如同见神的面（panim）」——直扣昨夜毗努伊勒（神之面）蒙神保全性命的经历。',
      routeProgress: 0.34,
    },
    {
      verse: 11,
      startSec: 102.82,
      endSec: 114.48,
      text: '求你收下我带来给你的礼物；因为神恩待我，使我充足。」雅各再三的求他，他才收下了。',
      actId: 'berakah',
      landmarkId: 'jabbok_plain',
      sceneFact: '第11节「礼物」希伯来原文换成了「我的祝福（birkati）」，亲手奉还二十年前夺走的名词。',
      routeProgress: 0.35,
    },
    {
      verse: 12,
      startSec: 114.48,
      endSec: 120.84,
      text: '以扫说：「我们可以起身前往，我在你前头走。」',
      actId: 'pace',
      landmarkId: 'seir_fork',
      sceneFact: '以扫提议四百猎手在前面开路，沿约旦裂谷南道接弟弟全家同回西珥山。',
      routeProgress: 0.36,
    },
    {
      verse: 13,
      startSec: 120.84,
      endSec: 133.18,
      text: '雅各对他说：「我主知道孩子们年幼娇嫩，牛羊也正在乳养的时候，若是催赶一天，群畜都必死了。',
      actId: 'pace',
      landmarkId: 'seir_fork',
      sceneFact: '后方平原上上千头春季产羔哺乳的母羊与幼童日行仅 8–10 公里，无法跟上轻装四百人的急行军。',
      routeProgress: 0.37,
    },
    {
      verse: 14,
      startSec: 133.18,
      endSec: 144.14,
      text: '求我主在仆人前头走，我要量着在我面前群畜和孩子的力量慢慢的前行，直走到西珥我主那里。」',
      actId: 'pace',
      landmarkId: 'seir_fork',
      sceneFact: '口头承诺「直走到西珥」，但地图上西珥在正南死海以南，应许之地迦南在西北。',
      routeProgress: 0.38,
    },
    {
      verse: 15,
      startSec: 144.14,
      endSec: 156.8,
      text: '以扫说：「容我把跟随我的人留几个在你这里。」雅各说：「何必呢？只要在我主眼前蒙恩就是了。」',
      actId: 'pace',
      landmarkId: 'seir_fork',
      sceneFact: '雅各再次婉谢兄长留下随从护卫，彻底卸下同行绑定。',
      routeProgress: 0.39,
    },
    {
      verse: 16,
      startSec: 156.8,
      endSec: 161.14,
      text: '于是，以扫当日起行，回往西珥去了。',
      actId: 'pace',
      landmarkId: 'seir_fork',
      sceneFact: '南方河谷大道上，以扫与四百人转身向南回往西珥去了。',
      routeProgress: 0.41,
    },
    {
      verse: 17,
      startSec: 161.14,
      endSec: 174.44,
      text: '雅各就往疏割去，在那里为自己盖造房屋，又为牲畜搭棚；因此那地方名叫疏割〔就是棚的意思〕。',
      actId: 'succoth_shechem',
      landmarkId: 'succoth',
      sceneFact: '雅各掉头向北偏西来到雅博河汇流口南畔的疏割沃野（海拔 -268m），盖造泥砖房屋与牲畜草棚。',
      routeProgress: 0.48,
    },
    {
      verse: 18,
      startSec: 174.44,
      endSec: 183.72,
      text: '雅各从巴旦亚兰回来的时候，平平安安的到了迦南地的示剑城，在城东支搭帐棚，',
      actId: 'succoth_shechem',
      landmarkId: 'shechem',
      sceneFact: '涉渡约旦河沿瓦迪法拉宽谷爬升近 800 米，抵达以巴路山（929m）与基利心山（876m）之间的示剑城东平原。',
      routeProgress: 0.92,
    },
    {
      verse: 19,
      startSec: 183.72,
      endSec: 190.8,
      text: '就用一百块银子向示剑的父亲、哈抹的子孙买了支帐棚的那块地，',
      actId: 'succoth_shechem',
      landmarkId: 'shechem',
      sceneFact: '在示剑中青铜时代城门外，以一百块银子（qesitah 称量银块）买下城东支帐棚之地。',
      routeProgress: 0.96,
    },
    {
      verse: 20,
      startSec: 190.8,
      endSec: 198.88,
      text: '在那里筑了一座坛，起名叫伊利伊罗伊以色列〔就是神、以色列神的意思〕。',
      actId: 'succoth_shechem',
      landmarkId: 'shechem',
      sceneFact: '首次以新名「以色列」筑坛称神；但距当年许愿的伯特利仍有南向一天山路（伏笔创 34–35 章）。',
      routeProgress: 1.0,
    },
  ],

  studyCards: [
    {
      id: 'card_geo_rift',
      category: 'geo',
      categoryLabel: '圣经历史地理核实',
      title: '为什么相见处在「约旦河东大平原」而非窄山谷？',
      verses: '创 32:22–23；33:1–4, 16–18',
      certainty: 'certain',
      oneLineInsight:
        '雅各昨夜已渡过雅博河；今晨走出东侧基列山口，脚下是宽达 10 公里的约旦河东冲积平原（The Ghor）——正因平川开阔，才能远望四百人、摆开五群 580 头牲畜与三列家眷。',
      detail:
        '东边基列群山（Gilead）在此陡降至海平面下 268 米的疏割平原，雅博河在北侧西注约旦河，而南侧平原一马平川直通死海与西珥。以扫南归后，雅各并未南下，而是北折疏割搭棚，再涉约旦河顺瓦迪法拉（Wadi Far’a）宽谷西上 +521 米的示剑山口。',
      crossRef: '对照创 32:22「夜间过了雅博渡口」与 33:1「雅各举目观看」',
      focusLandmarkId: 'penuel_jabbok',
    },
    {
      id: 'card_heb_berakah',
      category: 'hebrew',
      categoryLabel: '希伯来原文点睛',
      title: '和合本都译「礼物」，原文第 11 节换成了「祝福」',
      verses: '创 33:10–11 ↔ 创 27:36',
      certainty: 'certain',
      hebrewTerm: 'בִּרְכָתִי',
      hebrewTranslit: 'birkātî (源自 berakah)',
      hebrewMeaning: '我的祝福 / 福分',
      oneLineInsight:
        '第 10 节雅各还说「收下这赔礼（minḥāh）」，第 11 节再三恳求时，原文突然换成了「收下我的祝福（birkātî）」。',
      detail:
        '二十年前以扫放声痛哭说：「他从前夺了我长子的名分，你看，他现在又夺了我的福分（berakah）！」二十年后在河东草场上，雅各亲手用当年抢走的同一个词，把可见的产业奉还给哥哥。',
      crossRef: '创 27:35–36 · 路 19:8 真实的悔改带着可见的归还',
      focusLandmarkId: 'jabbok_plain',
    },
    {
      id: 'card_heb_panim',
      category: 'hebrew',
      categoryLabel: '双关叙事眼',
      title: '两张「脸（Panim）」的先后次序',
      verses: '创 32:30 ↔ 创 33:10',
      certainty: 'certain',
      hebrewTerm: 'פָּנִים',
      hebrewTranslit: 'pānîm',
      hebrewMeaning: '脸 / 面容',
      oneLineInsight:
        '昨夜在毗努伊勒（神之面）见了神的脸而存活，今晨才有勇气不躲在妇孺身后，面对得罪过的哥哥的脸。',
      detail:
        '创 32–33 章贯穿了高频词根「面（panim）」：先送礼物在「我面前」，再历经毗努伊勒「面对面见神」，最终说出「见了你的面，如同见了神的面」。真正的人际和解，起点是先在神面前被光照与破碎。',
      crossRef: '创 32:20, 30；林后 5:18–20',
      focusLandmarkId: 'penuel_jabbok',
    },
    {
      id: 'card_artifact_succoth',
      category: 'artifact',
      categoryLabel: '古近东器物考据',
      title: '黑山羊绒帐棚 vs 疏割草棚与百块称银',
      verses: '创 33:17–20',
      certainty: 'debated',
      hebrewTerm: 'קְשִׂיטָה',
      hebrewTranslit: 'qəśîṭāh',
      hebrewMeaning: '古称量银块（百块银子）',
      oneLineInsight:
        '中青铜时代（约公元前 19–18 世纪）尚无铸造硬币，「百块银子」是未铸造的称量银锭/羊形砝码银块（两说并陈）。',
      detail:
        '列祖日常居住可随时拔营的条纹毛毡与山羊绒帐棚；雅各却在疏割盖造定居泥砖房（bayit）与牲畜枝叶棚（sukkot），随后又在迦南重镇示剑城外置产筑立未凿原石坛。经文诚实记录他敬拜的真诚，也记录他停在半路、尚未履行回伯特利还愿的张力。',
      crossRef: '伯 42:11（同见 qesitah 古词）；创 35:1 神催促上伯特利',
      focusLandmarkId: 'shechem',
    },
  ],

  stage: {
    id: 'jabbok_ch33',
    // 锚点落在雅博河畔群真实重心（毗努伊勒渡口一带），不是 30m 精核区的几何中心：
    // 原来的 (32.15, 35.51) 距真实地标 10km，整场戏会落在错误地点。
    // 锚点落在雅博河畔群真实重心（毗努伊勒渡口一带）：
    // 原来的 (32.15, 35.51) 是 30m 精核区的几何中心，距各地标实存 10~23km，
    // 整场戏会落在错误地点。改成真实重心后，人物与地形才在同一处。
    lat: 32.1049,
    lon: 35.5895,
    zoom: 13.22,
    pitch: 54,
    bearing: -12,
    meterScale: 10.5,
    groundPadSize: [54, 42],
    focusLandmarkId: 'penuel_jabbok',
    nameTags: true,
    props: [
      { id: 'jabbok_tent', kind: 'patriarch_tent', x: 4.6, z: -3.4, size: 11.0 },
      { id: 'jabbok_oak', kind: 'sacred_oak', x: -2.4, z: 5.8, size: 9.0 },
    ],
    actors: [
      {
        id: 'jacob',
        label: '雅各',
        personId: 'jacob',
        lifeStage: 'prime',
        variantId: 'patriarch',
        spriteUrl: '/sprites/patriarch.webp',
        // 雅各在毗努伊勒渡口（真实地标坐标 wx 1.43 / wz -1.50）
        x: 1.4,
        z: -1.5,
        size: 5.6,
        visible: true,
      },
      {
        id: 'esau',
        label: '以扫',
        personId: 'esau',
        lifeStage: 'prime',
        variantId: 'seir_hunter',
        spriteUrl: '/sprites/esau.webp',
        // 以扫自东北、西珥方向来（真实地标坐标 wx -0.17 / wz 9.90）
        x: -0.2,
        z: 9.9,
        size: 5.6,
        visible: true,
      },
      // 创 33:2 —— 使女与孩子在最前、利亚居中、拉结与约瑟在尽后头（三列纵深）
      {
        id: 'bilhah',
        label: '辟拉',
        personId: 'bilhah',
        lifeStage: 'prime',
        variantId: 'default',
        spriteUrl: '/sprites/persons/bilhah/prime_stand.webp',
        x: 3.6,
        z: -3.4,
        size: 5.2,
        visible: true,
      },
      {
        id: 'zilpah',
        label: '悉帕',
        personId: 'zilpah',
        lifeStage: 'prime',
        variantId: 'default',
        spriteUrl: '/sprites/persons/zilpah/prime_stand.webp',
        x: 1.2,
        z: -3.4,
        size: 5.2,
        visible: true,
      },
      {
        id: 'leah',
        label: '利亚',
        personId: 'leah',
        lifeStage: 'prime',
        variantId: 'default',
        spriteUrl: '/sprites/persons/leah/prime_stand.webp',
        x: 2.4,
        z: 0.2,
        size: 5.2,
        visible: true,
      },
      {
        id: 'rachel',
        label: '拉结',
        personId: 'rachel',
        lifeStage: 'prime',
        variantId: 'default',
        spriteUrl: '/sprites/persons/rachel/prime_stand.webp',
        x: 2.4,
        z: 3.8,
        size: 5.2,
        visible: true,
      },
    ],
    herds: [
      { spriteUrl: '/sprites/sheep.webp', cx: -10, cz: 9, rx: 6, rz: 4, count: 8, size: 2.6 },
      { spriteUrl: '/sprites/camel.webp', cx: 10, cz: 9, rx: 5, rz: 3, count: 4, size: 4.4 },
    ],
  },
};
