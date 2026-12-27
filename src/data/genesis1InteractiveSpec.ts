/**
 * 《创世记》第 1 章（含 2:1–3 安息结语）三维互动圣殿完整规约
 *
 * 严格遵循圣经受造时序铁律（零超前、零穿帮、父神不造像）：
 * - 第 0 幕（创 1:1–2）：渊面黑暗，唯有神的灵（流动光雾气韵）运行在水面上；无天空云层、无旱地、无草木、无日月星辰
 * - 第 1 幕（创 1:3–5）：神说「要有光」，太初圣光破暗、分出昼夜；仍无空气云层、无旱地山川、无太阳星辰
 * - 第 2 幕（创 1:6–8）：诸水之间造出空气（穹苍），将上下水分开；仍无旱地草木与日月星辰
 * - 第 3 幕（创 1:9–10）：天下诸水聚在一处成海，原始玄武岩与石灰岩山陆破浪露出；仍无草木、无日月星辰
 * - 第 4 幕（创 1:11–13）：旱地发生青草、结种子的菜蔬与各从其类的果树（零人工农田阡陌）；仍无日月星辰
 * - 第 5 幕（创 1:14–19）：穹苍造两个大光（日管昼、月管夜）并造众星，定节令日子年岁
 * - 第 6 幕（创 1:20–23）：海中滋生大鱼与游鱼群，天空飞鸟展翅翱翔
 * - 第 7 幕（创 1:24–25）：大地生出野兽、牲畜与彩蝶昆虫，和睦共生
 * - 第 8 幕（创 1:26–31）：照神形像造男造女，治理全地；神看着一切所造的都甚好（Tov Me'od）
 */

import type { SfIconName } from './sfIconNames';

export type CreationGestureKind =
  | 'glide_spirit'
  | 'ignite_light'
  | 'part_waters'
  | 'raise_land'
  | 'bloom_flora'
  | 'kindle_cosmos'
  | 'awaken_sea_sky'
  | 'awaken_beasts'
  | 'crown_humanity';

export type Genesis1VistaId = 'overview' | 'sanctuary' | 'whale_bay' | 'firmament';

export interface Genesis1CameraPreset {
  id: Genesis1VistaId;
  label: string;
  icon: SfIconName;
  azimuth: number;
  elevation: number;
  distance: number;
  target: [number, number, number];
}

export interface Genesis1WorldTargets {
  /** 神的灵流光气韵强度 (0..1) */
  spirit: number;
  /** 第一日太初圣光强度 (0..1) */
  firstLight: number;
  /** 昼夜光暗分界张力 (0..1) */
  dayNightSplit: number;
  /** 第二日空气穹苍大气散射与上水云幕 (0..1) */
  firmament: number;
  /** 第二日水汽升腾分水粒子强度 (0..1) */
  waterDivide: number;
  /** 第三日上：山陆隆起高度系数 (0..1) */
  landElevation: number;
  /** 第三日下：青草繁花与果树蔓延系数 (0..1) */
  floraBloom: number;
  /** 第四日：星海银河、黄道节令环与日月天体 (0..1) */
  cosmosLuminaries: number;
  /** 默认天体时刻（小时 0..24：6.5 晨曦、12 正午、17.6 金昏、22.2 星月夜） */
  defaultCelestialHour: number;
  /** 第五日：深海巨鲸与游鱼群、天空飞鸟群 (0..1) */
  seaAndSkyLife: number;
  /** 第六日上：园野百兽、小鹿羊羔雄狮与彩蝶 (0..1) */
  landBeasts: number;
  /** 第六日下：未堕落始祖显现与「甚好」金辉共鸣 (0..1) */
  humanityHarmony: number;
  /** 推荐机位 */
  camera: {
    azimuth: number;
    elevation: number;
    distance: number;
    target: [number, number, number];
  };
}

export interface Genesis1ActSpec {
  index: number;
  id: string;
  dayBadge: string;
  shortLabel: string;
  title: string;
  hebrewTerm: string;
  hebrewTranslit: string;
  fromVerse: number;
  toVerse: number;
  scaleBadge: string;
  scaleIcon: SfIconName;
  gestureKind: CreationGestureKind;
  gestureVerb: string;
  gestureHint: string;
  decreeQuote: string;
  absenceGuard: string;
  targets: Genesis1WorldTargets;
}

export interface Genesis1VerseItem {
  verse: number;
  startSec: number;
  endSec: number;
  text: string;
  note: string;
}

export interface Genesis1StudyNote {
  id: string;
  tag: string;
  certainty: '经文直读' | '希伯来原文' | '神学结构';
  title: string;
  body: string;
  scriptureRef: string;
}

export const GENESIS1_AUDIO_URL = 'https://media.fhl.net/unvdavid/1/1_001.mp3';

export const GENESIS1_VISTA_PRESETS: readonly Genesis1VistaId[] = [
  'overview',
  'sanctuary',
  'whale_bay',
  'firmament',
];

export const GENESIS1_CAMERA_PRESETS: Record<Genesis1VistaId, Genesis1CameraPreset> = {
  overview: {
    id: 'overview',
    label: '山河全景',
    icon: 'globe',
    azimuth: -0.16,
    elevation: 0.32,
    distance: 124,
    target: [0, 9.5, -24],
  },
  sanctuary: {
    id: 'sanctuary',
    label: '大江林海',
    icon: 'sparkles',
    azimuth: 0.24,
    elevation: 0.30,
    distance: 72,
    target: [8, 8.2, -22],
  },
  whale_bay: {
    id: 'whale_bay',
    label: '深海鲸湾',
    icon: 'waveform',
    azimuth: -0.34,
    elevation: 0.34,
    distance: 82,
    target: [-24, 1.5, 42],
  },
  firmament: {
    id: 'firmament',
    label: '星穹山海',
    icon: 'galaxy',
    azimuth: -0.12,
    elevation: 0.14,
    distance: 112,
    target: [0, 18.0, -24],
  },
};

export const GENESIS1_ACTS: readonly Genesis1ActSpec[] = [
  {
    index: 0,
    id: 'act_abyss_spirit',
    dayBadge: '太初序幕',
    shortLabel: '太初·灵',
    title: '渊面黑暗 · 神的灵运行水上',
    hebrewTerm: 'תְּהוֹם וְרוּחַ אֱלֹהִים',
    hebrewTranslit: 'Tehom & Ruach Elohim',
    fromVerse: 1,
    toVerse: 2,
    scaleBadge: '太初深渊 · 渊面活水与圣灵气韵',
    scaleIcon: 'infinity',
    gestureKind: 'glide_spirit',
    gestureVerb: '抚水引灵',
    gestureHint: '单指在幽暗水面上滑动，引导灵光微澜照亮深渊波涛',
    decreeQuote: '地是空虚混沌，渊面黑暗；神的灵运行在水面上。',
    absenceGuard: '此时尚无光、无天空云层、无旱地山川、无草木、无日月星辰',
    targets: {
      spirit: 1.0,
      firstLight: 0.0,
      dayNightSplit: 0.0,
      firmament: 0.0,
      waterDivide: 0.0,
      landElevation: 0.0,
      floraBloom: 0.0,
      cosmosLuminaries: 0.0,
      defaultCelestialHour: 0.0,
      seaAndSkyLife: 0.0,
      landBeasts: 0.0,
      humanityHarmony: 0.0,
      camera: { azimuth: 0.16, elevation: 0.30, distance: 92, target: [0, 2.0, 18] },
    },
  },
  {
    index: 1,
    id: 'act_day1_light',
    dayBadge: '头一日',
    shortLabel: '一日·光',
    title: '要有光 · 光暗分开称昼夜',
    hebrewTerm: 'יְהִי אוֹר',
    hebrewTranslit: 'Yehi Or',
    fromVerse: 3,
    toVerse: 5,
    scaleBadge: '太初圣光 · 光暗分明（尚无太阳与陆地）',
    scaleIcon: 'sun',
    gestureKind: 'ignite_light',
    gestureVerb: '唤醒圣光',
    gestureHint: '长按或向上划破黑暗，迸发太初第一道圣光并分开昼夜',
    decreeQuote: '神说：「要有光」，就有了光。神看光是好的，就把光暗分开了。',
    absenceGuard: '太初之光先于第四日太阳而立；此时仍无蓝天云层与山川陆地',
    targets: {
      spirit: 0.28,
      firstLight: 1.0,
      dayNightSplit: 1.0,
      firmament: 0.0,
      waterDivide: 0.0,
      landElevation: 0.0,
      floraBloom: 0.0,
      cosmosLuminaries: 0.0,
      defaultCelestialHour: 7.5,
      seaAndSkyLife: 0.0,
      landBeasts: 0.0,
      humanityHarmony: 0.0,
      camera: { azimuth: 0.24, elevation: 0.26, distance: 98, target: [0, 3.5, 12] },
    },
  },
  {
    index: 2,
    id: 'act_day2_firmament',
    dayBadge: '第二日',
    shortLabel: '二日·天',
    title: '诸水之间造空气 · 上下水分开',
    hebrewTerm: 'רָקִיעַ',
    hebrewTranslit: 'Raqia',
    fromVerse: 6,
    toVerse: 8,
    scaleBadge: '空气穹苍 · 水汽升腾化为上水云幕',
    scaleIcon: 'globe',
    gestureKind: 'part_waters',
    gestureVerb: '推开穹苍',
    gestureHint: '手指自海面向天穹上推，令晶莹水幕升腾、展开蔚蓝空气穹苍',
    decreeQuote: '神造出空气，将空气以下的水、空气以上的水分开了。神称空气为「天」。',
    absenceGuard: '湛蓝天穹与高空水幕已立，但水下旱地与日月众星尚未显现',
    targets: {
      spirit: 0.08,
      firstLight: 0.92,
      dayNightSplit: 0.72,
      firmament: 1.0,
      waterDivide: 1.0,
      landElevation: 0.0,
      floraBloom: 0.0,
      cosmosLuminaries: 0.0,
      defaultCelestialHour: 9.2,
      seaAndSkyLife: 0.0,
      landBeasts: 0.0,
      humanityHarmony: 0.0,
      camera: { azimuth: -0.16, elevation: 0.22, distance: 105, target: [0, 6.0, 6] },
    },
  },
  {
    index: 3,
    id: 'act_day3_land',
    dayBadge: '第三日·上',
    shortLabel: '三日·聚水露地',
    title: '天下诸水聚成海 · 原始旱地破浪露出',
    hebrewTerm: 'יַבָּשָׁה וְיַמִּים',
    hebrewTranslit: 'Yabbashah & Yammim',
    fromVerse: 9,
    toVerse: 10,
    scaleBadge: '聚水为海 · 玄武岩与石灰岩山崖瀑布涌现',
    scaleIcon: 'mountain',
    gestureKind: 'raise_land',
    gestureVerb: '隆起旱地',
    gestureHint: '按住海心向上提拉，使诸水退聚成海、层岩岛屿与清泉飞瀑破浪升起',
    decreeQuote: '神说：「天下的水要聚在一处，使旱地露出来。」事就这样成了。',
    absenceGuard: '岩石山崖与四道清泉初露，地表尚为湿润原岩，未生草木与星辰',
    targets: {
      spirit: 0.0,
      firstLight: 0.95,
      dayNightSplit: 0.45,
      firmament: 1.0,
      waterDivide: 0.18,
      landElevation: 1.0,
      floraBloom: 0.0,
      cosmosLuminaries: 0.0,
      defaultCelestialHour: 10.4,
      seaAndSkyLife: 0.0,
      landBeasts: 0.0,
      humanityHarmony: 0.0,
      camera: { azimuth: -0.20, elevation: 0.34, distance: 126, target: [0, 9.5, -24] },
    },
  },
  {
    index: 4,
    id: 'act_day3_flora',
    dayBadge: '第三日·下',
    shortLabel: '三日·草木',
    title: '青草菜蔬与佳美果木各从其类',
    hebrewTerm: 'דֶּשֶׁא וְעֵץ פְּרִי',
    hebrewTranslit: 'Deshe & Etz Peri',
    fromVerse: 11,
    toVerse: 13,
    scaleBadge: '生机绿浪 · 原生态草茵野花与圣经果木香柏',
    scaleIcon: 'sparkles',
    gestureKind: 'bloom_flora',
    gestureVerb: '遍生草木',
    gestureHint: '手指拂过裸露山岩，唤醒翡翠草浪、山谷野花与无花果香柏林',
    decreeQuote: '地发生了青草和结种子的菜蔬，并结果子的树木，各从其类，果子都包着核。',
    absenceGuard: '纯天然原生草甸果林（零人工阡陌农田），天空仍无日月星辰',
    targets: {
      spirit: 0.0,
      firstLight: 0.96,
      dayNightSplit: 0.35,
      firmament: 1.0,
      waterDivide: 0.08,
      landElevation: 1.0,
      floraBloom: 1.0,
      cosmosLuminaries: 0.0,
      defaultCelestialHour: 11.2,
      seaAndSkyLife: 0.0,
      landBeasts: 0.0,
      humanityHarmony: 0.0,
      camera: { azimuth: -0.14, elevation: 0.32, distance: 116, target: [2, 9.2, -22] },
    },
  },
  {
    index: 5,
    id: 'act_day4_cosmos',
    dayBadge: '第四日',
    shortLabel: '四日·星系日月',
    title: '造两个大光与众星 · 定节令日子年岁',
    hebrewTerm: 'מְאֹרֹת בִּרְקִיעַ הַשָּׁמַיִם',
    hebrewTranslit: "Me'orot",
    fromVerse: 14,
    toVerse: 19,
    scaleBadge: '穹苍日冕 · 银月繁星 · 可拨动昼夜节令环',
    scaleIcon: 'galaxy',
    gestureKind: 'kindle_cosmos',
    gestureVerb: '点亮星辰日月',
    gestureHint: '横掠天穹点亮银河众星与双光，并可自由拨动日晷体验晨昏星夜',
    decreeQuote: '于是神造了两个大光，大的管昼，小的管夜，又造众星，摆列在天空普照全地。',
    absenceGuard: '日月众星作受造记号定节令（非古近东星神偶像），海陆尚待动物充满',
    targets: {
      spirit: 0.0,
      firstLight: 0.0,
      dayNightSplit: 0.0,
      firmament: 1.0,
      waterDivide: 0.0,
      landElevation: 1.0,
      floraBloom: 1.0,
      cosmosLuminaries: 1.0,
      defaultCelestialHour: 18.05,
      seaAndSkyLife: 0.0,
      landBeasts: 0.0,
      humanityHarmony: 0.0,
      camera: { azimuth: -0.10, elevation: 0.15, distance: 114, target: [0, 17.5, -24] },
    },
  },
  {
    index: 6,
    id: 'act_day5_sea_sky',
    dayBadge: '第五日',
    shortLabel: '五日·鱼鸟',
    title: '深海大鱼破浪 · 天空万鸟展翅',
    hebrewTerm: 'תַּנִּינִם וְעוֹף כָּנָף',
    hebrewTranslit: 'Tanninim & Oph Kanaph',
    fromVerse: 20,
    toVerse: 23,
    scaleBadge: '碧湾巨鲸跃水 · 银鳞鱼群回旋 · 白鸽白鹳翔集',
    scaleIcon: 'waveform',
    gestureKind: 'awaken_sea_sky',
    gestureVerb: '唤起鱼鸟',
    gestureHint: '轻点海湾激起巨鲸跃浪与银鱼群，向天空滑动放飞盘旋鸟阵',
    decreeQuote: '神就造出大鱼和水中所滋生各样有生命的动物，各从其类；又造出各样飞鸟。',
    absenceGuard: '海洋与天空生机沸腾（点海面随时触发巨鲸跃水），陆地走兽尚未出场',
    targets: {
      spirit: 0.0,
      firstLight: 0.0,
      dayNightSplit: 0.0,
      firmament: 1.0,
      waterDivide: 0.0,
      landElevation: 1.0,
      floraBloom: 1.0,
      cosmosLuminaries: 1.0,
      defaultCelestialHour: 15.2,
      seaAndSkyLife: 1.0,
      landBeasts: 0.0,
      humanityHarmony: 0.0,
      camera: { azimuth: -0.28, elevation: 0.36, distance: 94, target: [-16, 2.5, 32] },
    },
  },
  {
    index: 7,
    id: 'act_day6_beasts',
    dayBadge: '第六日·上',
    shortLabel: '六日·百兽',
    title: '野兽牲畜与彩蝶各从其类 · 和睦共生',
    hebrewTerm: 'נֶפֶשׁ חַיָּה לְמִינָהּ',
    hebrewTranslit: 'Nephesh Chayyah',
    fromVerse: 24,
    toVerse: 25,
    scaleBadge: '清泉花茵 · 小鹿羊羔与温顺雄狮并卧 · 彩蝶翩跹',
    scaleIcon: 'sparkles',
    gestureKind: 'awaken_beasts',
    gestureVerb: '唤醒百兽',
    gestureHint: '轻触绿洲草甸，唤醒溪畔饮水的小鹿、洁白羊羔、温顺雄狮与彩蝶',
    decreeQuote: '神说：「地要生出活物来：牲畜、昆虫、野兽，各从其类。」事就这样成了。',
    absenceGuard: '受造万物皆以青草果子为食（创 1:30），无捕猎厮杀，正待人类加冕出场',
    targets: {
      spirit: 0.0,
      firstLight: 0.0,
      dayNightSplit: 0.0,
      firmament: 1.0,
      waterDivide: 0.0,
      landElevation: 1.0,
      floraBloom: 1.0,
      cosmosLuminaries: 1.0,
      defaultCelestialHour: 16.2,
      seaAndSkyLife: 1.0,
      landBeasts: 1.0,
      humanityHarmony: 0.0,
      camera: { azimuth: 0.18, elevation: 0.32, distance: 88, target: [4, 7.8, -18] },
    },
  },
  {
    index: 8,
    id: 'act_day6_humanity',
    dayBadge: '第六日·巅峰',
    shortLabel: '六日·伊甸造人',
    title: '照神形像造男造女 · 万物造齐甚好',
    hebrewTerm: 'צֶלֶם אֱלֹהִים · טוֹב מְאֹד',
    hebrewTranslit: "Tselem Elohim · Tov Me'od",
    fromVerse: 26,
    toVerse: 31,
    scaleBadge: '晨金圣辉 · 始祖立于清泉百果生灵中央 · 看着一切甚好',
    scaleIcon: 'person',
    gestureKind: 'crown_humanity',
    gestureVerb: '荣光造人',
    gestureHint: '轻触高原清泉圣所，凝聚晨金荣光显出未堕落始祖，奏响万物「甚好」交响',
    decreeQuote: '神就照着自己的形像造人，乃是照着他的形像造男造女……神看着一切所造的都甚好。',
    absenceGuard: '未堕落始祖纯洁无瑕（零后世裁剪华服金饰），天地海空万物和谐一体',
    targets: {
      spirit: 0.0,
      firstLight: 0.0,
      dayNightSplit: 0.0,
      firmament: 1.0,
      waterDivide: 0.0,
      landElevation: 1.0,
      floraBloom: 1.0,
      cosmosLuminaries: 1.0,
      defaultCelestialHour: 17.15,
      seaAndSkyLife: 1.0,
      landBeasts: 1.0,
      humanityHarmony: 1.0,
      camera: { azimuth: -0.12, elevation: 0.31, distance: 102, target: [6, 9.0, -20] },
    },
  },
];

export function getGenesis1ActByVerse(verse: number): Genesis1ActSpec {
  const v = Math.max(1, Math.min(31, Math.round(verse)));
  return (
    GENESIS1_ACTS.find((act) => v >= act.fromVerse && v <= act.toVerse) ??
    GENESIS1_ACTS[GENESIS1_ACTS.length - 1]
  );
}

/** 《创世记》第 1 章和合本全 31 节经文与真人朗读时间轴（对齐信望爱/AskBible 1_001.mp3） */
export const GENESIS1_VERSES: readonly Genesis1VerseItem[] = [
  { verse: 1, startSec: 0, endSec: 7.5, text: '起初，神创造天地。', note: 'Bereshit Bara Elohim：时间、空间与物质宇宙的绝对起点。' },
  { verse: 2, startSec: 7.5, endSec: 17.5, text: '地是空虚混沌，渊面黑暗；神的灵运行在水面上。', note: 'Tohu va-Vohu（尚未成形与充满），神的灵如母鹰覆雏般盘桓水面。' },
  { verse: 3, startSec: 17.5, endSec: 24.0, text: '神说：「要有光」，就有了光。', note: 'Yehi Or：神以话语创造，太初之光先于太阳而立。' },
  { verse: 4, startSec: 24.0, endSec: 31.0, text: '神看光是好的，就把光暗分开了。', note: '第一次「神看是好的」，确立光明与幽暗的秩序边界。' },
  { verse: 5, startSec: 31.0, endSec: 40.0, text: '神称光为「昼」，称暗为「夜」。有晚上，有早晨，这是头一日。', note: '命名即掌权；从晚到早的节律开启受造时间。' },
  { verse: 6, startSec: 40.0, endSec: 47.5, text: '神说：「诸水之间要有空气，将水分为上下。」', note: 'Raqia（穹苍/延展的空间）在上下诸水之间撑开。' },
  { verse: 7, startSec: 47.5, endSec: 56.5, text: '神就造出空气，将空气以下的水、空气以上的水分开了。事就这样成了。', note: '下水成洋海，上水化高空水汽云幕，地球大气层确立。' },
  { verse: 8, startSec: 56.5, endSec: 64.5, text: '神称空气为「天」。有晚上，有早晨，是第二日。', note: '第二日为天空与海空生命预备立体空间。' },
  { verse: 9, startSec: 64.5, endSec: 73.0, text: '神说：「天下的水要聚在一处，使旱地露出来。」事就这样成了。', note: '诸水退聚，原始岩基山脉与河谷自深海中隆起。' },
  { verse: 10, startSec: 73.0, endSec: 82.0, text: '神称旱地为「地」，称水的聚处为「海」。神看着是好的。', note: '海与陆的疆界立定，前三天「成形（Forming）」舞台搭建就绪。' },
  { verse: 11, startSec: 82.0, endSec: 93.0, text: '神说：「地要发生青草和结种子的菜蔬，并结果子的树木，各从其类，果子都包着核。」事就这样成了。', note: '无机岩石首次涌现有机植物生命，内含生生不息的种子。' },
  { verse: 12, startSec: 93.0, endSec: 105.0, text: '于是地发生了青草和结种子的菜蔬，各从其类；并结果子的树木，各从其类，果子都包着核。神看着是好的。', note: '「各从其类」展现受造生物界的多样秩序与稳定传承。' },
  { verse: 13, startSec: 105.0, endSec: 110.5, text: '有晚上，有早晨，是第三日。', note: '第三日双重的「神看着是好的」，为后续动物与人类备妥居所与食物。' },
  { verse: 14, startSec: 110.5, endSec: 121.0, text: '神说：「天上要有光体，可以分昼夜，作记号，定节令、日子、年岁，', note: '第四日对应第一日之光，将光体安置在穹苍作历法与节令记号。' },
  { verse: 15, startSec: 121.0, endSec: 127.5, text: '并要发光在天空，普照在地上。」事就这样成了。', note: '天体的职分是服事大地与受造之物，而非受人膜拜。' },
  { verse: 16, startSec: 127.5, endSec: 137.0, text: '于是神造了两个大光，大的管昼，小的管夜，又造众星，', note: '刻意不称古近东太阳神与月神名号，仅称「大光、小光」，破除星象崇拜。' },
  { verse: 17, startSec: 137.0, endSec: 142.0, text: '就把这些光摆列在天空，普照在地上，', note: '浩瀚银河与亿万星辰如宝石被安放在天幕之上。' },
  { verse: 18, startSec: 142.0, endSec: 149.0, text: '管理昼夜，分别明暗。神看着是好的。', note: '晨曦、正午、金昏与星夜的昼夜交替自此循环。' },
  { verse: 19, startSec: 149.0, endSec: 154.5, text: '有晚上，有早晨，是第四日。', note: '第四日开启后三天「充满（Filling）」受造领域的宏篇。' },
  { verse: 20, startSec: 154.5, endSec: 163.5, text: '神说：「水要多多滋生有生命的物；要有雀鸟飞在地面以上，天空之中。」', note: '第五日对应第二日之海与天，赋予水域与天空灵巧运动的活物。' },
  { verse: 21, startSec: 163.5, endSec: 176.5, text: '神就造出大鱼和水中所滋生各样有生命的动物，各从其类；又造出各样飞鸟，各从其类。神看着是好的。', note: '古近东视为混沌海怪的「大鱼（Tanninim）」，在此仅是神亲手所造的温顺生物。' },
  { verse: 22, startSec: 176.5, endSec: 185.5, text: '神就赐福给这一切，说：「滋生繁多，充满海中的水；雀鸟也要多生在地上。」', note: '全章第一次出现「神赐福」，赐予海空生灵繁衍生命的能力。' },
  { verse: 23, startSec: 185.5, endSec: 191.0, text: '有晚上，有早晨，是第五日。', note: '海湾鱼跃、长空鸟鸣，天地间首次响起生命的律动。' },
  { verse: 24, startSec: 191.0, endSec: 200.5, text: '神说：「地要生出活物来：牲畜、昆虫、野兽，各从其类。」事就这样成了。', note: '第六日对应第三日之旱地与草木，大地生出三类走兽活物。' },
  { verse: 25, startSec: 200.5, endSec: 211.5, text: '于是神造出野兽，各从其类；牲畜，各从其类；地上一切昆虫，各从其类。神看着是好的。', note: '狮羊同卧、小鹿饮溪，未堕落前的生物界充满和睦。' },
  { verse: 26, startSec: 211.5, endSec: 225.5, text: '神说：「我们要照着我们的形像、按着我们的样式造人，使他们管理海里的鱼、空中的鸟、地上的牲畜，和全地，并地上所爬的一切昆虫。」', note: '创造进入最高潮：神圣商议「我们要……」，赋予人类尊贵的形像与管家职分。' },
  { verse: 27, startSec: 225.5, endSec: 234.5, text: '神就照着自己的形像造人，乃是照着他的形像造男造女。', note: '三行希伯来庄严诗体，男女同具神的形像，尊严平等。' },
  { verse: 28, startSec: 234.5, endSec: 248.5, text: '神就赐福给他们，又对他们说：「要生养众多，遍满地面，治理这地，也要管理海里的鱼、空中的鸟，和地上各样行动的活物。」', note: '文化使命：以仁爱与智慧照管神所造的海陆空万物。' },
  { verse: 29, startSec: 248.5, endSec: 259.5, text: '神说：「看哪，我将遍地上一切结种子的菜蔬和一切树上所结有核的果子全赐给你们作食物。', note: '起初并无流血杀生，丰盛百果与菜蔬是神的慷慨供应。' },
  { verse: 30, startSec: 259.5, endSec: 270.5, text: '至于地上的走兽和空中的飞鸟，并各样爬在地上有生命的物，我将青草赐给它们作食物。」事就这样成了。', note: '百兽与飞鸟同享青草滋养，受造界处于完全的平安（Shalom）。' },
  { verse: 31, startSec: 270.5, endSec: 282.0, text: '神看着一切所造的都甚好。有晚上，有早晨，是第六日。', note: 'Tov Me’od（甚好）：天地宇宙、山海草木、鱼鸟百兽与人类合奏完美终章。' },
];

export const GENESIS1_STUDY_NOTES: readonly Genesis1StudyNote[] = [
  {
    id: 'triad_symmetry',
    tag: '结构精义',
    certainty: '神学结构',
    title: '前三天「成形」与后三天「充满」的对称建筑美学',
    body: '《创世记》第 1 章回应第 2 节的「空虚混沌（Tohu va-Vohu）」：第 1–3 日解决「未成形」（分出光暗领域、展开天空与海洋、露出旱地草木）；第 4–6 日一一对应充满各领域（第 4 日日月众星充满第 1 日光暗、第 5 日鱼鸟充满第 2 日海空、第 6 日走兽与人类充满第 3 日大地并享用果蔬）。',
    scriptureRef: '创 1:2–31',
  },
  {
    id: 'polemic_luminaries',
    tag: '古近东对照',
    certainty: '希伯来原文',
    title: '去神话化：大光、小光与大鱼（Tanninim）',
    body: '在古美索不达米亚与埃及神话中，太阳（Shamash/Ra）与月亮（Sin）是被崇拜的主神，深海巨兽（Tiamat/Tanninim）是与诸神厮杀的混沌魔怪。摩西在圣灵默示下刻意避开日月的神明专名，仅称「大光、小光」作报时记号（创 1:14–16），又指明「大鱼」不过是神一句话造出并赐福的生物（创 1:21–22）。',
    scriptureRef: '创 1:14–22；诗 19:1',
  },
  {
    id: 'image_of_god',
    tag: '人类定位',
    certainty: '经文直读',
    title: '神的形像（Tselem Elohim）：圣殿中的活代表',
    body: '古近东君王常在领地立起自己的雕像宣示主权，并自称唯独君王拥有神之形像。创世记则宣告：宇宙是神亲手建造的宏伟圣殿，父神不造石木偶像，而是使每一名受造的男人与女人同具「神的形像」，作神慈爱治理受造界的管家。',
    scriptureRef: '创 1:26–28；诗 8:4–8',
  },
];
