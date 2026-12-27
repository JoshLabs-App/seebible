/**
 * 《列王纪上》第 8 章 · 耶路撒冷所罗门圣殿落成 3D 实景卡带（王国时代 · 约前 959 年）
 *
 * 真实圣地地理考据（31.78°N, 35.23°E）：
 * 1. 北高台：摩利亚山圣殿台地（+740m），坐落金白石灰岩与黎巴嫩香柏木筑成的所罗门第一圣殿；
 * 2. 东深谷：汲沦溪谷（Kidron Valley），隔谷遥望橄榄山；
 * 3. 南山脊：大卫城（City of David），祭司从锡安大卫城沿石阶将约柜庄严抬上圣殿山。
 */

import type { ChapterCartridge } from '../types';

export const KINGDOM_CARTRIDGE: ChapterCartridge = {
  sceneId: 'kingdom',
  bookId: '1KI',
  bookName: '列王纪上',
  chapter: 8,
  title: '耶路撒冷 · 所罗门圣殿落成',
  subtitle: '抬约柜出大卫城上摩利亚山 · 荣光云彩充满圣殿 · 万民祷告之殿',
  returnLatLon: [31.78, 35.23],
  eraStage: 'stage3c_iron_kingdom',
  audioUrl: 'https://media.fhl.net/unvdavid/11/11_008.mp3',
  durationSec: 178,
  bigIdea:
    '所罗门耗时七年建成辉煌圣殿，却在献殿祷告中清醒宣告「天和天上的天尚且不足你居住，何况我所建的这殿」——圣殿不是锁住神的宫室，而是万民仰望祷告、经历赦免与同在的记号。',

  landmarks: [
    {
      id: 'solomon_temple_main',
      name: '摩利亚山 · 所罗门第一圣殿',
      hebrewSub: 'בֵּית הַמִּקְדָּשׁ · 黎巴嫩香柏木与耶路撒冷白石（+740m）',
      wx: 3.5,
      wz: -7.5,
      elevationMeters: 740,
      certainty: 'certain',
      modernSite: '耶路撒冷圣殿山摩利亚台地（原亚劳拿禾场）',
      summary:
        '建于亚伯拉罕献以撒、大卫筑坛止瘟疫的摩利亚山巅。采耶路撒冷本地乳白石灰岩在外凿齐，殿内全以黎巴嫩香柏木包金，门前立雅斤与波阿斯两根铜柱。',
      biblicalAnchor: '王上 6:1–38；8:10–13',
      cameraPreset: {
        offset: [15.2, 13.2, 18.0],
        lookAtOffset: [-0.8, 2.0, 1.5],
      },
    },
    {
      id: 'ark_procession',
      name: '圣殿石阶 · 利未祭司抬约柜',
      hebrewSub: 'אֲרוֹן הַבְּרִית · 皂荚木包金约柜入至圣所',
      wx: -1.8,
      wz: 1.5,
      elevationMeters: 718,
      certainty: 'certain',
      modernSite: '大卫城北上圣殿山古石阶御道',
      summary:
        '七月住棚节，长老与众民云集耶路撒冷。利未祭司以杠穿环将约柜从锡安大卫城庄严抬上圣殿，放入至圣所基路伯翅膀之下，柜内唯有西奈山两块法版。',
      biblicalAnchor: '王上 8:1–9',
      cameraPreset: {
        offset: [9.2, 7.8, 11.0],
        lookAtOffset: [0, 1.0, 0],
      },
    },
    {
      id: 'bronze_sea_court',
      name: '圣殿外院 · 铜海与铜祭坛',
      hebrewSub: 'הַיָּם הַנְּחֹשֶׁת · 十二铜牛承托洗濯铜海',
      wx: 8.8,
      wz: -2.0,
      elevationMeters: 736,
      certainty: 'certain',
      modernSite: '圣殿东向内院献祭与洁净广场',
      summary:
        '圣殿东南角置巨型铸铜洗濯盆「铜海」（口径十肘）供祭司洁净，坛前所罗门向天举手为以色列民和远方外邦人献上宏伟祷告。',
      biblicalAnchor: '王上 7:23–26；8:22–53',
      cameraPreset: {
        offset: [9.8, 8.2, 11.8],
        lookAtOffset: [0, 1.0, 0],
      },
    },
    {
      id: 'city_of_david',
      name: '锡安大卫城 · 南麓阶梯石城',
      hebrewSub: 'עִיר דָּוִד · 铁器时代耶路撒冷南脊（+680m）',
      wx: -11.5,
      wz: 11.2,
      elevationMeters: 680,
      certainty: 'certain',
      modernSite: '耶路撒冷老城以南大卫城考古公园（存大型阶梯石构遗址）',
      summary:
        '大卫攻取耶布斯人保障后建立的王城山脊，紧邻东侧基训泉与汲沦溪谷。约柜曾在大卫支搭的帐幕中安放于此，直至所罗门建成圣殿迁往北巅摩利亚山。',
      biblicalAnchor: '撒下 5:7–9；王上 8:1',
      cameraPreset: {
        offset: [11.2, 9.5, 13.0],
        lookAtOffset: [0, 1.2, 0],
      },
    },
  ],

  jacobRoutePoints: [
    [-11.5, 11.2],
    [-6.2, 6.2],
    [-1.8, 1.5],
    [1.8, -3.5],
    [3.5, -7.5],
  ],
  esauSeirRoutePoints: [
    [3.5, -7.5],
    [8.8, -2.0],
  ],

  acts: [
    {
      id: 'act_city_david',
      index: 0,
      shortLabel: '大卫城起行',
      title: '众长老云集锡安，预备迎接约柜迁殿',
      versesLabel: '王上 8:1–4',
      startVerse: 1,
      endVerse: 2,
      landmarkId: 'city_of_david',
      tagline: '祭司抬耶和华的约柜，从大卫城就是锡安运上来',
    },
    {
      id: 'act_ark_ascend',
      index: 1,
      shortLabel: '抬柜入殿',
      title: '约柜安放至圣所，唯有西奈两块法版',
      versesLabel: '王上 8:6–9',
      startVerse: 3,
      endVerse: 4,
      landmarkId: 'ark_procession',
      tagline: '约柜里惟有两块石版，就是摩西在何烈山所放的',
    },
    {
      id: 'act_glory_cloud',
      index: 2,
      shortLabel: '荣光充满',
      title: '祭司出圣所时，耶和华荣光云彩充满圣殿',
      versesLabel: '王上 8:10–13',
      startVerse: 5,
      endVerse: 5,
      landmarkId: 'solomon_temple_main',
      tagline: '甚至祭司不能站立供职，因为耶和华的荣光充满了殿',
      interactive: {
        kind: 'temple_glory',
        promptTitle: '王上 8:10–11 · 见证荣光云彩充满所罗门圣殿',
        promptHint: '点击圣殿或右侧按钮，体验约柜入至圣所后温暖荣光云雾环绕摩利亚山巅',
      },
    },
    {
      id: 'act_prayer_nations',
      index: 3,
      shortLabel: '万民祷告',
      title: '所罗门举手宣告：天尚不足居住，垂听万民祷告',
      versesLabel: '王上 8:27, 41–43',
      startVerse: 6,
      endVerse: 7,
      landmarkId: 'bronze_sea_court',
      tagline: '天和天上的天尚且不足你居住的，何况我所建的这殿呢',
    },
  ],

  verses: [
    {
      verse: 1,
      startSec: 0,
      endSec: 26,
      text: '那时，所罗门将以色列的长老和各支派的首领，并以色列的族长，招聚到耶路撒冷，要把耶和华的约柜从大卫城就是锡安运上来。（王上 8:1）',
      actId: 'act_city_david',
      landmarkId: 'city_of_david',
      sceneFact: '大卫城阶梯石城人声鼎沸，十二支派代表沿石道向北汇集。',
      routeProgress: 0.08,
    },
    {
      verse: 2,
      startSec: 26,
      endSec: 50,
      text: '以色列众长老来到，祭司便抬起约柜，祭司和利未人将耶和华的约柜运上来，又将会幕和会幕的一切圣器具都带上来。（王上 8:3–4）',
      actId: 'act_city_david',
      landmarkId: 'ark_procession',
      sceneFact: '四位穿细白麻衣的利未祭司扛抬约柜步上圣殿山石阶。',
      routeProgress: 0.34,
    },
    {
      verse: 3,
      startSec: 50,
      endSec: 76,
      text: '祭司将耶和华的约柜抬进内殿，就是至圣所，放在两个基路伯的翅膀底下。（王上 8:6）',
      actId: 'act_ark_ascend',
      landmarkId: 'ark_procession',
      sceneFact: '约柜仪仗穿过外院铜柱，稳步进入内殿。',
      routeProgress: 0.65,
    },
    {
      verse: 4,
      startSec: 76,
      endSec: 100,
      text: '约柜里惟有两块石版，就是以色列人出埃及地后，耶和华与他们立约的时候摩西在何烈山所放的。除此以外，并无别物。（王上 8:9）',
      actId: 'act_ark_ascend',
      landmarkId: 'solomon_temple_main',
      sceneFact: '从西奈山到耶路撒冷，立约法版一脉相连。',
      routeProgress: 0.85,
    },
    {
      verse: 5,
      startSec: 100,
      endSec: 128,
      text: '祭司从圣所出来的时候，有云充满耶和华的殿；甚至祭司不能站立供职，因为耶和华的荣光充满了殿。（王上 8:10–11）',
      actId: 'act_glory_cloud',
      landmarkId: 'solomon_temple_main',
      sceneFact: '柔和温暖的云彩从圣殿涌出，庄严覆庇整个摩利亚高台。',
      routeProgress: 0.96,
    },
    {
      verse: 6,
      startSec: 128,
      endSec: 154,
      text: '「神果真住在地上吗？看哪，天和天上的天尚且不足你居住的，何况我所建的这殿呢？」（王上 8:27）',
      actId: 'act_prayer_nations',
      landmarkId: 'bronze_sea_court',
      sceneFact: '所罗门立于外院铜坛前仰望苍穹，与后世保罗在雅典讲章遥相呼应。',
      routeProgress: 1.0,
    },
    {
      verse: 7,
      startSec: 154,
      endSec: 178,
      text: '「论到不属你民以色列的外邦人，为你名从远方而来……求你在天上你的居所垂听，照着外邦人所祈求的而行，使天下万民都认识你的名。」（王上 8:41, 43）',
      actId: 'act_prayer_nations',
      landmarkId: 'bronze_sea_court',
      sceneFact: '金色夕阳笼罩圣殿与汲沦溪谷，祷告之声面向天下万族。',
      routeProgress: 1.0,
    },
  ],

  studyCards: [
    {
      id: 'kng_moriah_chain',
      category: 'geo',
      categoryLabel: '圣山一脉',
      title: '摩利亚山的三重历史叠印：亚伯拉罕、大卫与所罗门',
      verses: '代下 3:1；创 22:2',
      certainty: 'certain',
      oneLineInsight: '所罗门建殿的亚劳拿禾场，正是千年前亚伯拉罕献以撒并蒙赐「耶和华以勒」的摩利亚山。',
      detail:
        '大卫城位于狭长南脊，向北缓升便是宽阔的摩利亚山顶平台。这一南北地形落差（+680m 升至 +740m）完美解释了经文反复出现的动词「运上来（alah）」——从大卫城走向圣殿正是步步登高。',
      crossRef: '创 22:2, 14；撒下 24:24–25',
      focusLandmarkId: 'solomon_temple_main',
    },
    {
      id: 'kng_world_zhou',
      category: 'world',
      categoryLabel: '同期世界',
      title: '约前 960 年：以色列联合王国与西周成康之治',
      verses: '王上 6:1',
      certainty: 'certain',
      oneLineInsight: '所罗门建成圣殿时，东方中国正处周公制礼作乐之后的西周穆王/昭王盛世，青铜铭文大盛。',
      detail:
        '同期地中海东岸腓尼基推罗王希兰运来黎巴嫩香柏木与精巧铜匠助建圣殿；东方镐京与洛邑（成周）则以青铜钟鼎礼乐定邦，数百年后以色列南北分裂与先知活跃期又恰逢中国春秋孔子时代。',
      crossRef: '王上 5:1–10',
      focusLandmarkId: 'bronze_sea_court',
    },
  ],

  stage: {
    id: 'temple_1ki8',
    lat: 31.778,
    lon: 35.2354,
    zoom: 13.23,
    pitch: 54,
    bearing: -14,
    meterScale: 10.5,
    groundPadSize: [54, 42],
    focusLandmarkId: 'ke_jerusalem_temple',
    nameTags: true,
    props: [
      { id: 'ark_priests', kind: 'stone_altar', spriteUrl: '/sprites/scenes/kingdom_ark_priests.webp', x: 5, z: -3, size: 9.0 },
    ],
    actors: [
      {
        id: 'solomon',
        label: '所罗门',
        personId: 'solomon',
        lifeStage: 'prime',
        variantId: 'temple_builder',
        spriteUrl: '/sprites/persons/solomon/prime_temple_builder_stand.webp',
        x: -5,
        z: 3,
        size: 5.8,
        visible: true,
      },
    ],
  },
};
