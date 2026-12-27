/**
 * 《创世记》第 1 章 · 九幕三十一节「所得即所见」天地宇宙山海与丰饶伊甸园全尺度导览规约
 *
 * 将太初深渊、第一日圣光昼夜、第二日诸水穹苍、第三日真实海陆与草木、
 * 第四日星空银河·太阳系·地球月亮、第五日穿云下潜碧海大鱼飞鸟、
 * 以及第六日平阔绿洲上的丰饶伊甸园境（四道清泉活水·十类圣经果木香柏·百兽飞禽彩蝶和睦共生·未堕落始祖造男造女）
 * 串联为严格零超前、逐节「神说什么便显出什么」的一体化舞台。
 */

import type { SfIconName } from './sfIconNames';

export type CreationMapPhase = 'off' | 'day5_sea_sky' | 'day6_beasts' | 'day6_humanity' | 'day6_very_good';

export interface CreationMapCameraSpec {
  lat: number;
  lon: number;
  zoom: number;
  pitch: number;
  bearing: number;
  phase: Exclude<CreationMapPhase, 'off'>;
}

export interface CreationStepSpec {
  index: number;
  id: string;
  fromVerse: number;
  toVerse: number;
  /** 顶部导览胶囊短标题 */
  shortLabel: string;
  /** 空间尺度徽章（体现星空·太阳系·地月·伊甸园生态的融合层次） */
  scaleBadge: string;
  scaleIcon: SfIconName;
  /** 当幕核心神言摘要 */
  decreeLine: string;
  /** true = 太空天体渲染层主导；false = 穿云下潜真实 3D 山海与伊甸园舞台主导 */
  isCosmicLayer: boolean;
}

export const CREATION_STEPS: readonly CreationStepSpec[] = [
  {
    index: 0,
    id: 'step_abyss_spirit',
    fromVerse: 1,
    toVerse: 2,
    shortLabel: '太初·灵',
    scaleBadge: '太初深渊 · 渊面水波',
    scaleIcon: 'infinity',
    decreeLine: '地是空虚混沌，渊面黑暗；神的灵运行在水面上',
    isCosmicLayer: true,
  },
  {
    index: 1,
    id: 'step_day1_light',
    fromVerse: 3,
    toVerse: 5,
    shortLabel: '一日·光',
    scaleBadge: '太初圣光 · 光暗分昼夜',
    scaleIcon: 'sun',
    decreeLine: '神说：要有光，就有了光；神把光暗分开，称光为昼，称暗为夜',
    isCosmicLayer: true,
  },
  {
    index: 2,
    id: 'step_day2_expanse',
    fromVerse: 6,
    toVerse: 8,
    shortLabel: '二日·天',
    scaleBadge: '行星水球 · 空气穹苍',
    scaleIcon: 'globe',
    decreeLine: '神造出空气，将空气以下的水、空气以上的水分开，称空气为天',
    isCosmicLayer: true,
  },
  {
    index: 3,
    id: 'step_day3_land',
    fromVerse: 9,
    toVerse: 10,
    shortLabel: '三日·聚水露地',
    scaleBadge: '蔚蓝地球初成 · 诸水聚海 · 整块古陆渐露',
    scaleIcon: 'globe',
    decreeLine: '天下的水聚在一处成海，蔚蓝地球中央浮现五洲合一的原初整块大陆',
    isCosmicLayer: true,
  },
  {
    index: 4,
    id: 'step_day3_flora',
    fromVerse: 11,
    toVerse: 13,
    shortLabel: '三日·草木',
    scaleBadge: '生机地球 · 整块大陆遍生青草果树',
    scaleIcon: 'sparkles',
    decreeLine: '地发生了青草和结种子的菜蔬，并结果子的树木，铺满整块原初大陆',
    isCosmicLayer: true,
  },
  {
    index: 5,
    id: 'step_day4_cosmos',
    fromVerse: 14,
    toVerse: 19,
    shortLabel: '四日·星系日月',
    scaleBadge: '星空银河 · 太阳系 · 地球与月亮',
    scaleIcon: 'galaxy',
    decreeLine: '造两个大光，大的管昼，小的管夜，又造众星，定节令日子年岁',
    isCosmicLayer: true,
  },
  {
    index: 6,
    id: 'step_day5_sea_sky',
    fromVerse: 20,
    toVerse: 23,
    shortLabel: '五日·鱼鸟',
    scaleBadge: '穿云入海 · 碧湾大鱼游鱼与万鸟翔集',
    scaleIcon: 'map',
    decreeLine: '造出大鱼和水中各样有生命的动物，又造出各样飞鸟充满海空',
    isCosmicLayer: false,
  },
  {
    index: 7,
    id: 'step_day6_beasts',
    fromVerse: 24,
    toVerse: 25,
    shortLabel: '六日·百兽',
    scaleBadge: '平阔绿洲园野 · 百兽牲畜彩蝶和睦共生',
    scaleIcon: 'sparkles',
    decreeLine: '地生出活物来：野兽、牲畜、地上一切昆虫，各从其类',
    isCosmicLayer: false,
  },
  {
    index: 8,
    id: 'step_day6_humanity',
    fromVerse: 26,
    toVerse: 31,
    shortLabel: '六日·伊甸造人',
    scaleBadge: '丰饶伊甸园境 · 清泉百果 · 始祖与万物甚好',
    scaleIcon: 'person',
    decreeLine: '照着神自己的形像造男造女，安置在百果清泉与和睦生灵之中；神看一切所造的都甚好',
    isCosmicLayer: false,
  },
] as const;

export function getCreationStepByVerse(verse: number): CreationStepSpec {
  const v = Math.max(1, Math.min(31, Math.round(verse)));
  return (
    CREATION_STEPS.find((s) => v >= s.fromVerse && v <= s.toVerse) ??
    CREATION_STEPS[CREATION_STEPS.length - 1]
  );
}

/**
 * 第五至六日（20–31 节）穿云下潜至真实 30m 高程圣地碧海与一马平川的翡翠河谷绿洲（海拔 32m 平川）：
 * - 第五日俯瞰东地中海深蓝海湾大鱼破浪与海空群鸟；
 * - 第六日平滑推入平阔丰饶的伊甸园境（四道清泉溪流、十类佳美果树香木、狮羊鹿鸽彩蝶同处），彻底告别山半坡。
 */
export const CREATION_PRIMEVAL_ANCHOR = {
  lat: 32.81325,
  lon: 35.10681,
} as const;

export function getCreationMapCameraForVerse(verse: number): CreationMapCameraSpec | null {
  if (verse < 20) return null;
  if (verse <= 21) {
    return {
      lat: 32.842,
      lon: 34.966,
      zoom: 13.72,
      pitch: 62,
      bearing: 84,
      phase: 'day5_sea_sky',
    };
  }
  if (verse <= 23) {
    return {
      lat: 32.839,
      lon: 34.974,
      zoom: 13.94,
      pitch: 63,
      bearing: 80,
      phase: 'day5_sea_sky',
    };
  }
  if (verse <= 25) {
    return {
      lat: 32.81342,
      lon: 35.10728,
      zoom: 15.12,
      pitch: 53,
      bearing: 66,
      phase: 'day6_beasts',
    };
  }
  if (verse <= 28) {
    return {
      lat: 32.81346,
      lon: 35.10738,
      zoom: 15.62,
      pitch: 54,
      bearing: 64,
      phase: 'day6_humanity',
    };
  }
  if (verse <= 30) {
    return {
      lat: 32.81352,
      lon: 35.10726,
      zoom: 15.28,
      pitch: 53,
      bearing: 50,
      phase: 'day6_humanity',
    };
  }
  return {
    lat: 32.81348,
    lon: 35.10745,
    zoom: 14.92,
    pitch: 53,
    bearing: 70,
    phase: 'day6_very_good',
  };
}
