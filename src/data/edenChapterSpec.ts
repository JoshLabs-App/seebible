/**
 * 《创世记》第 2 章 · 伊甸园与造男造女「所得即所见」导览规约
 *
 * 第 1–3 节第七日安息，第 4–6 节雾气上腾、野地尚无草木，第 7 节尘土造人吹生气，
 * 第 8–9 节东方伊甸立园与生命树、分别善恶树，第 10–14 节四道河流出，
 * 第 15–17 节修理看守与禁令，第 18–20 节走兽飞鸟一一命名，
 * 第 21–25 节取肋造女人、二人成为一体。
 *
 * 与第 1 章同样严守受造时序：第 4–6 节野地还没有草木时，园中树木不得抢先出现。
 */

import type { SfIconName } from './sfIconNames';

export type EdenMapPhase =
  | 'off'
  | 'eden_rest'
  | 'eden_mist_man'
  | 'eden_garden'
  | 'eden_rivers'
  | 'eden_command'
  | 'eden_animals'
  | 'eden_woman'
  | 'eden_one_flesh'
  // 创 3：同一片园子，人物按经文换造型
  | 'eden_fall_tempt'
  | 'eden_fall_hide'
  | 'eden_fall_skins'
  // 创 4–7：园外的空旷地，不摆任何伊甸景物
  | 'eden_outside';

export interface EdenMapCameraSpec {
  lat: number;
  lon: number;
  zoom: number;
  pitch: number;
  bearing: number;
  phase: Exclude<EdenMapPhase, 'off'>;
}

export interface EdenStepSpec {
  index: number;
  id: string;
  fromVerse: number;
  toVerse: number;
  /** 顶部导览胶囊短标题 */
  shortLabel: string;
  /** 空间铭牌（这一段落经文里看得见的东西） */
  scaleBadge: string;
  scaleIcon: SfIconName;
  /** 当幕经文摘要 */
  decreeLine: string;
  phase: Exclude<EdenMapPhase, 'off'>;
  camera: {
    lat: number;
    lon: number;
    zoom: number;
    pitch: number;
    bearing: number;
  };
}

/**
 * 伊甸位置经文未能确指（见分幕索引 placeNote），
 * 这组镜头沿用创 1 第六日同一片真实 30m 高程山谷作示意舞台，不宣称是伊甸。
 */
export const EDEN_STEPS: readonly EdenStepSpec[] = [
  {
    index: 0,
    id: 'step_rest',
    fromVerse: 1,
    toVerse: 3,
    shortLabel: '七日·安息',
    scaleBadge: '第七日 · 神歇了工，定为圣日',
    scaleIcon: 'sparkles',
    decreeLine: '天地万物都造齐了；到第七日，神歇了他一切的工，安息了，赐福给第七日，定为圣日',
    phase: 'eden_rest',
    camera: { lat: 32.812, lon: 34.986, zoom: 15.02, pitch: 52, bearing: 6 },
  },
  {
    index: 1,
    id: 'step_dust_man',
    fromVerse: 4,
    toVerse: 7,
    shortLabel: '尘土·生气',
    scaleBadge: '野地无草木 · 雾气上腾 · 吹生气成有灵活人',
    scaleIcon: 'waveform',
    decreeLine: '耶和华神用地上的尘土造人，将生气吹在他鼻孔里，他就成了有灵的活人',
    phase: 'eden_mist_man',
    camera: { lat: 32.8122, lon: 34.9858, zoom: 15.80, pitch: 58, bearing: -10 },
  },
  {
    index: 2,
    id: 'step_garden',
    fromVerse: 8,
    toVerse: 9,
    shortLabel: '伊甸立园',
    scaleBadge: '东方伊甸 · 悦目果树 · 生命树与分别善恶树',
    scaleIcon: 'map-pin',
    decreeLine: '耶和华神在东方的伊甸立了一个园子，使各样的树长出来，园子当中又有生命树和分别善恶的树',
    phase: 'eden_garden',
    camera: { lat: 32.8119, lon: 34.9862, zoom: 16.15, pitch: 61, bearing: -12 },
  },
  {
    index: 3,
    id: 'step_rivers',
    fromVerse: 10,
    toVerse: 14,
    shortLabel: '四道河',
    scaleBadge: '一河出伊甸浇园 · 分为四道',
    scaleIcon: 'map',
    decreeLine: '有河从伊甸流出来滋润那园子，从那里分为四道：比逊、基训、希底结、伯拉',
    phase: 'eden_rivers',
    camera: { lat: 32.8124, lon: 34.9856, zoom: 15.45, pitch: 54, bearing: 3 },
  },
  {
    index: 4,
    id: 'step_command',
    fromVerse: 15,
    toVerse: 17,
    shortLabel: '修理·禁令',
    scaleBadge: '安置修理看守 · 园中果子随意吃',
    scaleIcon: 'book-open',
    decreeLine: '园中各样树上的果子可以随意吃，只是分别善恶树上的果子不可吃，吃的日子必定死',
    phase: 'eden_command',
    camera: { lat: 32.8118, lon: 34.986, zoom: 16.35, pitch: 62, bearing: -12 },
  },
  {
    index: 5,
    id: 'step_animals',
    fromVerse: 18,
    toVerse: 20,
    shortLabel: '百兽·起名',
    scaleBadge: '野地走兽 · 空中飞鸟 · 一一命名',
    scaleIcon: 'hand-tap',
    decreeLine: '耶和华神用土所造成的野地各样走兽和空中各样飞鸟带到那人面前，那人怎样叫各样的活物，那就是它的名字',
    phase: 'eden_animals',
    camera: { lat: 32.8121, lon: 34.9865, zoom: 16.05, pitch: 59, bearing: 8 },
  },
  {
    index: 6,
    id: 'step_woman',
    fromVerse: 21,
    toVerse: 23,
    shortLabel: '取肋·造女',
    scaleBadge: '取下一条肋骨 · 骨中的骨，肉中的肉',
    scaleIcon: 'lineage',
    decreeLine: '神使他沉睡，取下他的一条肋骨造成一个女人，领她到那人跟前；那人说：这是我骨中的骨，肉中的肉',
    phase: 'eden_woman',
    camera: { lat: 32.8119, lon: 34.9861, zoom: 16.50, pitch: 63, bearing: -12 },
  },
  {
    index: 7,
    id: 'step_one_flesh',
    fromVerse: 24,
    toVerse: 25,
    shortLabel: '成为一体',
    scaleBadge: '与妻子连合 · 二人成为一体',
    scaleIcon: 'infinity',
    decreeLine: '因此，人要离开父母，与妻子连合，二人成为一体；当时夫妻二人赤身露体，并不羞耻',
    phase: 'eden_one_flesh',
    camera: { lat: 32.812, lon: 34.9862, zoom: 16.25, pitch: 58, bearing: -8 },
  },
] as const;

export function getEdenStepByVerse(verse: number): EdenStepSpec {
  const v = Math.max(1, Math.min(25, Math.round(verse)));
  return (
    EDEN_STEPS.find((s) => v >= s.fromVerse && v <= s.toVerse) ?? EDEN_STEPS[EDEN_STEPS.length - 1]
  );
}

export function getEdenMapCameraForVerse(verse: number): EdenMapCameraSpec {
  const step = getEdenStepByVerse(verse);
  return { ...step.camera, phase: step.phase };
}

/**
 * 创 3：沿用创 2 的示意园子，只换人物造型（不宣称是伊甸真实位置）。
 * 3:1–7 未堕落；3:8–19 用无花果树叶编裙子（3:7）之后；3:20–24 神用皮子作衣服（3:21）之后。
 */
export function getFallMapCameraForVerse(verse: number): EdenMapCameraSpec {
  if (verse <= 7) {
    return { lat: 32.8119, lon: 34.9861, zoom: 16.30, pitch: 60, bearing: -12, phase: 'eden_fall_tempt' };
  }
  if (verse <= 19) {
    return { lat: 32.812, lon: 34.9862, zoom: 16.40, pitch: 61, bearing: -8, phase: 'eden_fall_hide' };
  }
  return { lat: 32.8121, lon: 34.9864, zoom: 15.80, pitch: 56, bearing: 6, phase: 'eden_fall_skins' };
}

/**
 * 创 4–7（该隐亚伯、家谱、造方舟、洪水）：经文没有记下可确指的地点。
 * 借示意园子东边几公里的一片空地作中性舞台，只摆经文提到的人和物，界面注明「地点不可考」。
 */
export const PRE_FLOOD_STAGE = {
  id: '@preflood',
  lat: 32.812,
  lon: 35.03,
} as const;

