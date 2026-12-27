/**
 * 右侧「远近拉杆」真源：一根杆从 3D实景 一路拉到无限（D-538）。
 * 3D实景(0) -> 创世全图 -> 圣经全图 -> 世界地图 -> 地球(0.5) -> 太阳系 -> 银河系 -> 星系群 -> 无限(1)。
 * 九档名字沿用旧沙盘页那排按钮的叫法（D-547）：中文 label、英文 labelEn 必须与 i18n 的 cosmic.tiers 逐字相同，
 * tests/scale-rail.test.mjs 把关；要改名字先改 i18n/zh.ts、en.ts 再改这里。
 * 底下仍是两套画面：地面段由无缝三维地图画，太空段由宇宙层画；两段在「地球」上方一小段重叠，
 * 往上过 RAIL_TO_SPACE_U 交给宇宙层，往下过 RAIL_TO_GROUND_U 交回地图，中间留一段回差防来回抖。
 */

export type ScaleStopId =
  | 'focus'
  | 'valley'
  | 'region'
  | 'empire'
  | 'earth'
  | 'solar'
  | 'milkyway'
  | 'nebula'
  | 'infinity';

export interface RulerStopSpec<Id extends string = string> {
  id: Id;
  /** 归一化高度位置：0 = 底端，1 = 顶端 */
  u: number;
  label: string;
  /** 英文界面下的档位名，不填则用 label */
  labelEn?: string;
  hint: string;
  /** 档位名后面的小字（如年代），可不填 */
  detail?: string;
  accent?: 'cosmos' | 'earth';
}

/** 地面段档位带 zoom / pitch，太空段档位带 level */
export interface ScaleRulerStop extends RulerStopSpec<ScaleStopId> {
  zoom?: number;
  pitch?: number;
  level?: number;
}

export const DEFAULT_STAGE_SPAN_KM = 5;

export function zoomForGroundSpanKm(km: number, lat = 31.78): number {
  const cosLat = Math.max(0.25, Math.cos((lat * Math.PI) / 180));
  const meters = Math.max(100, km * 1000);
  return Number(Math.log2((156543.03 * cosLat * 360) / meters).toFixed(2));
}

export const SCALE_RULER_STOPS: readonly ScaleRulerStop[] = [
  { id: 'focus', u: 0.0, label: '3D实景', labelEn: '3D Scene', zoom: 13.23, pitch: 54, hint: '经文舞台 · 人物与实景' },
  { id: 'valley', u: 0.125, label: '山谷', labelEn: 'Valley', zoom: 11.4, pitch: 50, hint: '30m 山谷高程与聚落' },
  { id: 'region', u: 0.25, label: '圣地', labelEn: 'Holy Land', zoom: 8.0, pitch: 36, hint: '圣地山川与古道纵览' },
  { id: 'empire', u: 0.375, label: '中东', labelEn: 'Middle East', zoom: 4.6, pitch: 18, hint: '中东大区 · 古帝国版图' },
  { id: 'earth', u: 0.5, label: '地球', labelEn: 'Earth', zoom: 1.6, pitch: 4, hint: '三维地球 · 同期世界文明', accent: 'earth' },
  { id: 'solar', u: 0.625, label: '太阳系', labelEn: 'Solar System', level: 2.45, hint: '八大行星轨道 · 90 亿 km' },
  { id: 'milkyway', u: 0.75, label: '银河系', labelEn: 'Milky Way', level: 3.45, hint: '十万光年悬臂星海' },
  { id: 'nebula', u: 0.875, label: '星系群', labelEn: 'Galaxies', level: 4.85, hint: '930 亿光年可观测宇宙' },
  { id: 'infinity', u: 1.0, label: '无限', labelEn: 'Infinity', level: 7.2, hint: '超越视界 · 从亘古到永远', accent: 'cosmos' },
] as const;

/** 地面段往上拉到这里：交给宇宙层 */
export const RAIL_TO_SPACE_U = 0.56;
/** 太空段往下拉到这里：交回无缝地图 */
export const RAIL_TO_GROUND_U = 0.535;
/** 地面段拉过这里就先预热宇宙层（引擎分包与贴图），交接时不用等 */
export const RAIL_SPACE_PREWARM_U = 0.42;

const SEAMLESS_ZOOM_ANCHORS: readonly { u: number; zoom: number; pitch: number }[] = [
  { u: 0.0, zoom: 13.23, pitch: 54 },
  { u: 0.125, zoom: 11.4, pitch: 50 },
  { u: 0.25, zoom: 8.0, pitch: 36 },
  { u: 0.375, zoom: 4.6, pitch: 18 },
  { u: 0.5, zoom: 1.6, pitch: 4 },
  { u: RAIL_TO_SPACE_U, zoom: 1.0, pitch: 0 },
];

const COSMIC_LEVEL_ANCHORS: readonly { u: number; level: number }[] = [
  // 交接段两套画面里地球差不多一样大（390 宽实测）：地图 zoom 1.25 / 1.0 约占屏宽 0.97 / 0.88，宇宙层 1.66 / 1.70 相当
  { u: RAIL_TO_GROUND_U, level: 1.66 },
  { u: RAIL_TO_SPACE_U, level: 1.7 },
  { u: 0.625, level: 2.45 },
  { u: 0.75, level: 3.45 },
  { u: 0.875, level: 4.85 },
  { u: 1.0, level: 7.2 },
];

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

export function zoomToRulerU(zoom: number): number {
  const first = SEAMLESS_ZOOM_ANCHORS[0];
  if (zoom >= first.zoom) return 0;
  const last = SEAMLESS_ZOOM_ANCHORS[SEAMLESS_ZOOM_ANCHORS.length - 1];
  if (zoom <= last.zoom) return last.u;
  for (let i = 0; i < SEAMLESS_ZOOM_ANCHORS.length - 1; i++) {
    const a = SEAMLESS_ZOOM_ANCHORS[i];
    const b = SEAMLESS_ZOOM_ANCHORS[i + 1];
    if (zoom <= a.zoom && zoom >= b.zoom) {
      const t = (a.zoom - zoom) / (a.zoom - b.zoom);
      return a.u + (b.u - a.u) * t;
    }
  }
  return first.u;
}

export function rulerUToCamera(u: number): { zoom: number; pitch: number } {
  const clamped = Math.max(0, Math.min(RAIL_TO_SPACE_U, u));
  for (let i = 0; i < SEAMLESS_ZOOM_ANCHORS.length - 1; i++) {
    const a = SEAMLESS_ZOOM_ANCHORS[i];
    const b = SEAMLESS_ZOOM_ANCHORS[i + 1];
    if (clamped <= b.u) {
      const t = (clamped - a.u) / (b.u - a.u);
      return {
        zoom: a.zoom + (b.zoom - a.zoom) * t,
        pitch: Math.round(a.pitch + (b.pitch - a.pitch) * t),
      };
    }
  }
  const last = SEAMLESS_ZOOM_ANCHORS[SEAMLESS_ZOOM_ANCHORS.length - 1];
  return { zoom: last.zoom, pitch: last.pitch };
}

export function cosmicLevelToRulerU(level: number): number {
  const first = COSMIC_LEVEL_ANCHORS[0];
  const last = COSMIC_LEVEL_ANCHORS[COSMIC_LEVEL_ANCHORS.length - 1];
  if (level <= first.level) return first.u;
  if (level >= last.level) return last.u;
  for (let i = 0; i < COSMIC_LEVEL_ANCHORS.length - 1; i++) {
    const a = COSMIC_LEVEL_ANCHORS[i];
    const b = COSMIC_LEVEL_ANCHORS[i + 1];
    if (level <= b.level) {
      const t = (level - a.level) / (b.level - a.level);
      return a.u + (b.u - a.u) * t;
    }
  }
  return last.u;
}

export function rulerUToCosmicLevel(u: number): number {
  const first = COSMIC_LEVEL_ANCHORS[0];
  const last = COSMIC_LEVEL_ANCHORS[COSMIC_LEVEL_ANCHORS.length - 1];
  const clamped = clamp01(u);
  if (clamped <= first.u) return first.level;
  if (clamped >= last.u) return last.level;
  for (let i = 0; i < COSMIC_LEVEL_ANCHORS.length - 1; i++) {
    const a = COSMIC_LEVEL_ANCHORS[i];
    const b = COSMIC_LEVEL_ANCHORS[i + 1];
    if (clamped <= b.u) {
      const t = (clamped - a.u) / (b.u - a.u);
      return a.level + (b.level - a.level) * t;
    }
  }
  return last.level;
}

/** 从拉杆交进太空时宇宙层先落在这一级：地球大小与地图交出去那一刻一致 */
export const RAIL_SPACE_ENTRY_LEVEL = rulerUToCosmicLevel(RAIL_TO_SPACE_U);

export function formatGroundSpan(zoom: number, lat: number): string {
  if (zoom <= 2.4) return '地球 · 12,742 km';
  const cosLat = Math.max(0.25, Math.cos((lat * Math.PI) / 180));
  const meters = (156543.03 * cosLat * 360) / Math.pow(2, zoom);
  if (meters < 1000) {
    return `约 ${Math.max(50, Math.round(meters / 10) * 10)} m`;
  }
  const km = meters / 1000;
  if (km < 20) return `约 ${km.toFixed(1)} km`;
  return `约 ${Math.round(km).toLocaleString('en-US')} km`;
}

export function getScaleStopByZoom(zoom: number): ScaleRulerStop {
  if (zoom >= 12.35) return SCALE_RULER_STOPS[0];
  if (zoom >= 9.6) return SCALE_RULER_STOPS[1];
  if (zoom >= 6.2) return SCALE_RULER_STOPS[2];
  if (zoom >= 3.0) return SCALE_RULER_STOPS[3];
  return SCALE_RULER_STOPS[4];
}

/** 太空段当前所在的档位（名字与拉杆刻度同一套） */
export function getCosmicBandLabel(level: number): { label: string; labelEn: string; hint: string } {
  const pick = (idx: number, hint: string) => {
    const stop = SCALE_RULER_STOPS[idx];
    return { label: stop.label, labelEn: stop.labelEn ?? stop.label, hint };
  };
  if (level < 1.9) return pick(4, '下拉回圣地 · 上拉入太阳系');
  if (level < 2.95) return pick(5, '八大行星轨道 · 光行数小时');
  if (level < 4.2) return pick(6, '十万光年悬臂星海');
  if (level < 6.45) return pick(7, '百亿光年可观测宇宙');
  return pick(8, '从亘古到永远');
}
