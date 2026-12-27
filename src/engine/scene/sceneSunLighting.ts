/**
 * 章节场景时刻光照（D-501，样板：约 21 清晨）
 *
 * 场景 JSON 的 `time.light: true` 表示这一章的 `time.sun` 已对过经文，挂场景时把地图换成那个时刻的光：
 * - 山体阴影（hillshade）改光照方向、高度和明暗色：清晨光从东边低处来、黄昏从西边、夜里是暗蓝月光；
 * - 天空、地平线、雾换成那个时刻的颜色（保留缩放渐变，只换近景那一档）；
 * - 地图上盖一层静态调色罩（CSS multiply，缩到 3D 场景那一档才显示），连村庄、立牌一起变暖或变暗；
 * - 场景立牌乘上同一时刻的色调。
 *
 * 全部是一次性改样式（MapLibre 自带 300 ms 过渡后停画），不加逐帧动画、不常驻重绘。
 * 卸场景时恢复挂之前的样子；相邻两章都有时刻光时，新场景先挂、旧场景后卸，靠 owner 只让最后一个生效。
 * 颜色全部来自 special-tokens.css 的 `--scene-sun-<时刻>-*` 令牌。
 */
import * as THREE from 'three';
import type * as maplibregl from 'maplibre-gl';
import type { ChapterSceneSpec } from '../../data/assetLibrary/types';
import '../../styles/special-tokens.css';

type SceneSun = ChapterSceneSpec['time']['sun'];

interface SunProfile {
  /** 光从哪个方位来（0 = 正北，顺时针，按地图方位而不是屏幕） */
  dir: number;
  /** 光的高度角（度），越低影子越长 */
  alt: number;
  /** 山体阴影强度 */
  exag: number;
}

/** 正午就是平时的光，不改 */
const PROFILES: Partial<Record<SceneSun, SunProfile>> = {
  dawn: { dir: 82, alt: 16, exag: 0.78 },
  dusk: { dir: 278, alt: 14, exag: 0.78 },
  night: { dir: 205, alt: 40, exag: 0.42 },
};

const HILL = 'ancient-hillshade';
const HILL_PROPS = [
  'hillshade-illumination-direction',
  'hillshade-illumination-anchor',
  'hillshade-illumination-altitude',
  'hillshade-exaggeration',
  'hillshade-shadow-color',
  'hillshade-highlight-color',
] as const;
/** 调色罩只在 3D 场景那一档显示（与 three 按需加载门槛一致），拉远看全图时淡出 */
const GRADE_MIN_ZOOM = 7.5;

export interface SceneSunLook {
  /** 场景立牌底色乘上时刻色调 */
  spriteTint: (base: THREE.Color) => THREE.Color;
  restore: () => void;
}

const NOOP: SceneSunLook = { spriteTint: (c) => c, restore: () => {} };

let base: { paint: Partial<Record<(typeof HILL_PROPS)[number], unknown>>; sky: unknown } | null = null;
let owner = 0;
let seq = 0;
let grade: HTMLDivElement | null = null;
let unbindZoom: (() => void) | null = null;

type PaintSetter = (layer: string, prop: string, value: unknown) => void;
type SkySpec = Parameters<maplibregl.Map['setSky']>[0];

function token(cs: CSSStyleDeclaration, sun: SceneSun, name: string): string {
  return cs.getPropertyValue(`--scene-sun-${sun}-${name}`).trim();
}

/** 天空颜色是按缩放渐变的表达式：只换最后（近景）一档，拉远到太空的颜色不动 */
function withNearStop(expr: unknown, color: string): unknown {
  if (Array.isArray(expr) && expr[0] === 'interpolate') {
    const next = expr.slice();
    next[next.length - 1] = color;
    return next;
  }
  return color;
}

function setPaint(map: maplibregl.Map, prop: string, value: unknown): void {
  try {
    (map as unknown as { setPaintProperty: PaintSetter }).setPaintProperty(HILL, prop, value);
  } catch {
    /* 旧版引擎不认某个属性时跳过，其余照改 */
  }
}

function readSky(map: maplibregl.Map): unknown {
  const m = map as unknown as { getSky?: () => unknown };
  const sky = m.getSky?.() ?? map.getStyle()?.sky;
  return sky ? JSON.parse(JSON.stringify(sky)) : null;
}

function ensureGrade(map: maplibregl.Map): HTMLDivElement {
  if (grade && grade.isConnected) return grade;
  const el = document.createElement('div');
  el.setAttribute('aria-hidden', 'true');
  el.dataset.sceneSunGrade = '';
  Object.assign(el.style, {
    position: 'absolute',
    inset: '0',
    pointerEvents: 'none',
    mixBlendMode: 'multiply',
    opacity: '0',
    transition: 'opacity 1.2s ease',
  });
  // 紧贴画布之后：盖住地图本身，HTML 名牌、标记仍在上面
  map.getCanvas().after(el);
  grade = el;
  return el;
}

/** 挂场景时调用；`time.light` 不为 true、时刻是正午或地图没准备好时什么都不做 */
export function applySceneSunLook(time: ChapterSceneSpec['time'] | undefined): SceneSunLook {
  const profile = time?.light ? PROFILES[time.sun] : undefined;
  const map = (window as { __seebibleMap?: maplibregl.Map }).__seebibleMap;
  if (!time || !profile || !map || !map.getLayer(HILL)) return NOOP;

  const cs = getComputedStyle(document.documentElement);
  const sun = time.sun;
  if (!base) {
    const paint: Partial<Record<(typeof HILL_PROPS)[number], unknown>> = {};
    for (const p of HILL_PROPS) paint[p] = map.getPaintProperty(HILL, p);
    base = { paint, sky: readSky(map) };
  }
  const id = ++seq;
  owner = id;

  setPaint(map, 'hillshade-illumination-anchor', 'map');
  setPaint(map, 'hillshade-illumination-direction', profile.dir);
  setPaint(map, 'hillshade-illumination-altitude', profile.alt);
  setPaint(map, 'hillshade-exaggeration', profile.exag);
  setPaint(map, 'hillshade-shadow-color', token(cs, sun, 'hill-shadow'));
  setPaint(map, 'hillshade-highlight-color', token(cs, sun, 'hill-highlight'));

  const sky = base.sky as Record<string, unknown> | null;
  if (sky) {
    try {
      map.setSky({
        ...sky,
        'sky-color': withNearStop(sky['sky-color'], token(cs, sun, 'sky-top')),
        'horizon-color': withNearStop(sky['horizon-color'], token(cs, sun, 'sky-horizon')),
        'fog-color': token(cs, sun, 'fog'),
      } as SkySpec);
    } catch {
      /* 天空改不了不影响其余 */
    }
  }

  const el = ensureGrade(map);
  el.style.background = `linear-gradient(to bottom, ${token(cs, sun, 'grade-far')}, ${token(cs, sun, 'grade-near')})`;
  unbindZoom?.();
  const syncZoom = () => {
    el.style.opacity = map.getZoom() >= GRADE_MIN_ZOOM ? '1' : '0';
  };
  map.on('zoomend', syncZoom);
  unbindZoom = () => map.off('zoomend', syncZoom);
  syncZoom();

  const tintRaw = token(cs, sun, 'tint');
  const tint = tintRaw ? new THREE.Color(tintRaw) : new THREE.Color(1, 1, 1);
  return {
    spriteTint: (c) => c.clone().multiply(tint),
    restore: () => {
      if (owner !== id) return;
      owner = 0;
      unbindZoom?.();
      unbindZoom = null;
      if (grade) grade.style.opacity = '0';
      const saved = base;
      base = null;
      if (!saved || !map.getLayer(HILL)) return;
      for (const p of HILL_PROPS) setPaint(map, p, saved.paint[p]);
      if (saved.sky) {
        try {
          map.setSky(saved.sky as SkySpec);
        } catch {
          /* 同上 */
        }
      }
    },
  };
}
