/**
 * 左侧「太初 至 未来」10 档离散磁吸年代标尺规范（圣经救赎史 × 人类文明史双坐标）
 *
 * - 太初（0.0，顶部）至 未来（1.0，底部）
 * - 每档提供宽广圣经大地图宏观视角（overviewView）与停稳后缓缓降落的重点区域（landingView）
 * - 不修改现有 BibleEraId 联合类型，向下映射以保持 66 卷卡带与门禁零破坏兼容
 */

import type { BibleEraId } from './bibleWorldTypes';

export type TimelineStopId =
  | 'creation'
  | 'patriarchs'
  | 'exodus'
  | 'kingdom'
  | 'nations'
  | 'gospels'
  | 'apostles'
  | 'spread'
  | 'today'
  | 'future';

export type TimelineAccent = 'origin' | 'biblical' | 'world' | 'today' | 'future';

export interface TimelineCameraTarget {
  lat: number;
  lon: number;
  zoom: number;
  pitch: number;
}

export interface TimelineLandingTarget extends TimelineCameraTarget {
  areaLabel: string;
}

export interface EraTimelineStop {
  id: TimelineStopId;
  /** 0 = 顶部「太初」，1 = 底部「未来」 */
  t: number;
  label: string;
  yearSpan: string;
  bibleHeadline: string;
  worldCivHint: string;
  mappedBibleEra: BibleEraId;
  accent: TimelineAccent;
  /** 拖拽/点击切换时的宽广整体圣经/世界视野 */
  overviewView: TimelineCameraTarget;
  /** 停稳后缓缓降落的核心代表区域 */
  landingView: TimelineLandingTarget;
  /** 太初/未来等无具体考古政区时引用的神学诚实经文 */
  scripturePromise?: string;
}

export const ERA_TIMELINE_STOPS: readonly EraTimelineStop[] = [
  {
    id: 'creation',
    t: 0,
    label: '太初',
    yearSpan: '创世之初',
    bibleHeadline: '创 1–2 六日创造 · 伊甸园',
    worldCivHint: '宇宙与生命起源',
    mappedBibleEra: 'before_creation',
    accent: 'origin',
    overviewView: { lat: 26.0, lon: 36.0, zoom: 1.5, pitch: 4 },
    landingView: { lat: 28.5, lon: 36.5, zoom: 2.3, pitch: 12, areaLabel: '太初穹苍与地球 · 创 1–2' },
    scripturePromise: '起初，神创造天地。——创世记 1:1',
  },
  {
    id: 'patriarchs',
    t: 1 / 9,
    label: '列祖',
    yearSpan: '约前 2100–1700',
    bibleHeadline: '亚伯拉罕出吾珥 · 雅各与约瑟',
    worldCivHint: '夏二里头 · 吉萨金字塔 · 古巴比伦',
    mappedBibleEra: 'genesis',
    accent: 'biblical',
    overviewView: { lat: 32.8, lon: 39.2, zoom: 4.1, pitch: 14 },
    landingView: { lat: 31.53, lon: 35.1, zoom: 8.8, pitch: 42, areaLabel: '迦南列祖之地 · 希伯仑与幔利' },
  },
  {
    id: 'exodus',
    t: 2 / 9,
    label: '出埃及',
    yearSpan: '约前 1450–1200',
    bibleHeadline: '摩西西奈领律法 · 约书亚与士师',
    worldCivHint: '埃及新王国 · 赫梯 · 迈锡尼 · 商殷墟',
    mappedBibleEra: 'exodus_conquest',
    accent: 'biblical',
    overviewView: { lat: 30.2, lon: 34.4, zoom: 4.4, pitch: 14 },
    landingView: { lat: 28.85, lon: 33.97, zoom: 8.2, pitch: 42, areaLabel: '西奈旷野与会幕营地' },
  },
  {
    id: 'kingdom',
    t: 3 / 9,
    label: '王国',
    yearSpan: '约前 1050–586',
    bibleHeadline: '大卫建都 · 所罗门第一圣殿',
    worldCivHint: '亚述帝国 · 古希腊城邦 · 西周春秋',
    mappedBibleEra: 'kingdom_exile',
    accent: 'biblical',
    overviewView: { lat: 32.8, lon: 37.6, zoom: 4.4, pitch: 14 },
    landingView: { lat: 31.778, lon: 35.235, zoom: 12.6, pitch: 54, areaLabel: '耶路撒冷 · 所罗门第一圣殿' },
  },
  {
    id: 'nations',
    t: 4 / 9,
    label: '列国',
    yearSpan: '前 586–前 4',
    bibleHeadline: '巴比伦被掳 · 波斯归回 · 两约之间',
    worldCivHint: '波斯 · 亚历山大 · 春秋战国至秦汉',
    mappedBibleEra: 'kingdom_exile',
    accent: 'biblical',
    overviewView: { lat: 33.6, lon: 39.2, zoom: 3.6, pitch: 12 },
    landingView: { lat: 32.54, lon: 44.42, zoom: 6.8, pitch: 32, areaLabel: '巴比伦至波斯与归回之路' },
  },
  {
    id: 'gospels',
    t: 5 / 9,
    label: '福音',
    yearSpan: '前 4–公元 33',
    bibleHeadline: '主耶稣降生 · 加利利与受难复活',
    worldCivHint: '罗马和平奥古斯都 · 两汉长安',
    mappedBibleEra: 'gospels',
    accent: 'biblical',
    overviewView: { lat: 32.6, lon: 35.3, zoom: 4.8, pitch: 16 },
    landingView: { lat: 32.82, lon: 35.58, zoom: 9.6, pitch: 46, areaLabel: '加利利海与第二圣殿耶路撒冷' },
  },
  {
    id: 'apostles',
    t: 6 / 9,
    label: '使徒',
    yearSpan: '公元 33–95',
    bibleHeadline: '保罗宣教航程 · 拔摩岛启示录',
    worldCivHint: '罗马大道与航运 · 庞贝 · 东汉洛阳',
    mappedBibleEra: 'acts_paul',
    accent: 'biblical',
    overviewView: { lat: 37.2, lon: 26.8, zoom: 3.8, pitch: 14 },
    landingView: { lat: 37.97, lon: 23.72, zoom: 7.4, pitch: 36, areaLabel: '爱琴海 · 雅典与以弗所宣教圈' },
  },
  {
    id: 'spread',
    t: 7 / 9,
    label: '传世',
    yearSpan: '公元 100–1900',
    bibleHeadline: '圣经翻译传遍万邦 · 教会大历史',
    worldCivHint: '拜占庭 · 丝路唐宋 · 印刷术 · 大航海',
    mappedBibleEra: 'acts_paul',
    accent: 'world',
    overviewView: { lat: 35.0, lon: 46.0, zoom: 2.2, pitch: 8 },
    landingView: { lat: 36.5, lon: 38.0, zoom: 3.2, pitch: 14, areaLabel: '欧亚非文明交汇与圣经传世脉络' },
  },
  {
    id: 'today',
    t: 8 / 9,
    label: '当下',
    yearSpan: '21 世纪',
    bibleHeadline: '今日圣地实景与考古遗址对照',
    worldCivHint: '现代全球格局与当代文明',
    mappedBibleEra: 'gospels',
    accent: 'today',
    overviewView: { lat: 31.8, lon: 35.2, zoom: 4.5, pitch: 16 },
    landingView: { lat: 31.778, lon: 35.235, zoom: 12.2, pitch: 50, areaLabel: '今日耶路撒冷与圣地卫星实景' },
  },
  {
    id: 'future',
    t: 1,
    label: '未来',
    yearSpan: '永恒之约',
    bibleHeadline: '新天新地 · 新耶路撒冷与万国归主',
    worldCivHint: '人类历史的终极盼望与归宿',
    mappedBibleEra: 'revelation',
    accent: 'future',
    overviewView: { lat: 31.78, lon: 35.23, zoom: 1.8, pitch: 6 },
    landingView: { lat: 31.78, lon: 35.23, zoom: 2.8, pitch: 16, areaLabel: '新天新地 · 启示录 21–22 永恒应许' },
    scripturePromise: '我又看见一个新天新地；因为先前的天地已经过去了。——启示录 21:1',
  },
];

export function getTimelineStopById(id: TimelineStopId): EraTimelineStop {
  return ERA_TIMELINE_STOPS.find((s) => s.id === id) ?? ERA_TIMELINE_STOPS[1];
}

export function nearestTimelineStop(t: number): EraTimelineStop {
  const clamped = Math.max(0, Math.min(1, t));
  let best = ERA_TIMELINE_STOPS[0];
  let bestDist = Infinity;
  for (const stop of ERA_TIMELINE_STOPS) {
    const d = Math.abs(stop.t - clamped);
    if (d < bestDist) {
      bestDist = d;
      best = stop;
    }
  }
  return best;
}

export function bibleEraToTimelineStopId(era: BibleEraId | 'all'): TimelineStopId {
  switch (era) {
    case 'before_creation':
      return 'creation';
    case 'genesis':
      return 'patriarchs';
    case 'exodus_conquest':
      return 'exodus';
    case 'kingdom_exile':
      return 'kingdom';
    case 'gospels':
      return 'gospels';
    case 'acts_paul':
    case 'revelation':
      return 'apostles';
    case 'all':
    default:
      return 'patriarchs';
  }
}

export function isBiblicalAtlasTimelineStop(stopId: TimelineStopId | null): boolean {
  return (
    stopId === 'patriarchs' ||
    stopId === 'exodus' ||
    stopId === 'kingdom' ||
    stopId === 'nations' ||
    stopId === 'gospels' ||
    stopId === 'apostles'
  );
}

export function resolveTimelineSiteFilter(
  stopId: TimelineStopId | null,
  fallbackEra: BibleEraId | 'all',
): {
  hideAncientSites: boolean;
  effectiveEra: BibleEraId | 'all';
  siteInEra: (eras?: BibleEraId[]) => boolean;
} {
  const hideAncientSites =
    stopId === 'creation' || stopId === 'spread' || stopId === 'today' || stopId === 'future';
  const allowed: BibleEraId[] | null =
    stopId === 'patriarchs'
      ? ['genesis']
      : stopId === 'exodus'
        ? ['exodus_conquest']
        : stopId === 'kingdom' || stopId === 'nations'
          ? ['kingdom_exile']
          : stopId === 'gospels'
            ? ['gospels']
            : stopId === 'apostles'
              ? ['acts_paul', 'revelation']
              : null;
  return {
    hideAncientSites,
    effectiveEra: allowed ? allowed[0] : fallbackEra,
    siteInEra: (eras) => {
      if (hideAncientSites) return false;
      if (!allowed) return true;
      return Boolean(eras && eras.some((e) => allowed.includes(e)));
    },
  };
}
