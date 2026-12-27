/**
 * 地名文字字号档位（标准 / 大 / 特大），存本机。地名用 MapLibre 矢量文字，
 * 中文字由浏览器本地字体渲染（localIdeographFontFamily），不下载字体文件。
 */
import type * as maplibregl from 'maplibre-gl';

export const LABEL_SCALES = [1, 1.25, 1.5] as const;
const KEY = 'seebible:map-label-scale';

export function loadLabelScaleIndex(): number {
  try {
    const n = Number(localStorage.getItem(KEY));
    return n >= 0 && n < LABEL_SCALES.length ? n : 0;
  } catch {
    return 0;
  }
}

export function saveLabelScaleIndex(i: number): void {
  try {
    localStorage.setItem(KEY, String(i));
  } catch {
    /* 隐私模式忽略 */
  }
}

/** 只留纯 CJK 中文主名：去掉副名、括号、符号与 ASCII，杜绝触发外网 pbf 拉取。 */
export function landmarkLabelText(name: string): string {
  return name
    .split(/[·（(—–-]/)[0]
    .replace(/[^\u4e00-\u9fff]/g, '')
    .trim()
    .slice(0, 8);
}

const PRIMARY_NAME_ALIASES: Record<string, string> = {
  亚拉腊高山: '亚拉腊山',
  亚拉腊雪山: '亚拉腊山',
  迦南应许之地: '迦南',
  古埃及王国: '埃及',
  迦勒底的吾珥: '吾珥',
  埃及歌珊地: '歌珊',
  但: '但城',
  约旦河伯大尼受洗处: '约旦河伯大尼',
  加利利迦拿: '迦拿',
  叙加雅各井: '叙加',
  克里特佳澳: '佳澳',
  马耳他米利大: '马耳他',
  示巴马里卜: '示巴',
  哈博河歌散: '歌散',
  拔摩海岛: '拔摩岛',
};

/** 收敛地标为 Apple Maps 风格极简权威单主名（去掉「与…」副名、跨时代前缀和描述后缀）。 */
export function landmarkPrimaryName(name: string): string {
  const head = name
    .split(/[·（(—–\-/与]/)[0]
    .replace(/[^\u4e00-\u9fff]/g, '')
    .trim();
  const stripped = head
    .replace(/^新约/, '')
    .replace(/(所罗门圣殿|古港|海港|王都)$/, '');
  return (PRIMARY_NAME_ALIASES[stripped] ?? stripped).slice(0, 8);
}

/** Apple Maps 1:1 精准三级字号（按 labelTier 1=焦点 / 2=重要 / 3=次要）。 */
export function landmarkTextSize(scale: number): maplibregl.ExpressionSpecification {
  return [
    'interpolate',
    ['linear'],
    ['zoom'],
    3,
    ['*', scale, ['match', ['get', 'labelTier'], 1, 12.5, 2, 11, 10]],
    7,
    ['*', scale, ['match', ['get', 'labelTier'], 1, 14, 2, 12, 11]],
    11,
    ['*', scale, ['match', ['get', 'labelTier'], 1, 15.5, 2, 13.5, 12]],
    14,
    ['*', scale, ['match', ['get', 'labelTier'], 1, 16.5, 2, 14.5, 12.5]],
  ];
}

/** 路线名：7 级起出现，克制融入线条（本章相关 11–12.5px，其余 10–11.5px）。 */
export function routeTextSize(scale: number): maplibregl.ExpressionSpecification {
  return [
    'interpolate',
    ['linear'],
    ['zoom'],
    7,
    ['*', scale, ['case', ['==', ['get', 'rel'], 1], 11, 10]],
    11,
    ['*', scale, ['case', ['==', ['get', 'rel'], 1], 12, 11]],
    14,
    ['*', scale, ['case', ['==', ['get', 'rel'], 1], 12.5, 11.5]],
  ];
}

export function applyLabelScale(map: maplibregl.Map, scale: number): void {
  if (map.getLayer('bible-landmarks-label-icons')) {
    map.setLayoutProperty('bible-landmarks-label-icons', 'text-size', landmarkTextSize(scale));
  }
  if (map.getLayer('bible-routes-labels')) {
    map.setLayoutProperty('bible-routes-labels', 'text-size', routeTextSize(scale));
  }
}
