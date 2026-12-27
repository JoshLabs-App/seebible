/**
 * 设备自适应画质档位（D-327 第 13 条）：按硬件并发、内存、省流模式、最大纹理尺寸与像素比
 * 自动划分 high / medium / low 三档（支持 `?quality=` URL 覆写），统一收敛像素比、贴图上限、
 * 大规模实例数量与流式并发数，避免低端移动端显存溢出或首屏拥堵。
 */
import type * as THREE from 'three';
import type { AssetTier } from '../../data/assetLibrary/types';

export type QualityTier = 'high' | 'medium' | 'low';

export interface DeviceQualityProfile {
  tier: QualityTier;
  maxPixelRatio: number;
  maxTier: AssetTier;
  instanceScale: number;
  streamConcurrency: number;
  /** 地图同时渲染的村庄数 / 其中用近景精模的个数（每座村每帧单独一次绘制，手机 CPU 扛不住 8 座） */
  maxActiveVillages: number;
  nearVillages: number;
}

const PROFILES: Record<QualityTier, DeviceQualityProfile> = {
  high: {
    tier: 'high',
    maxPixelRatio: 2,
    maxTier: 'near',
    instanceScale: 1,
    streamConcurrency: 4,
    maxActiveVillages: 8,
    nearVillages: 4,
  },
  medium: {
    tier: 'medium',
    maxPixelRatio: 1.5,
    maxTier: 'mid',
    instanceScale: 0.75,
    streamConcurrency: 3,
    maxActiveVillages: 4,
    nearVillages: 2,
  },
  low: {
    tier: 'low',
    maxPixelRatio: 1.25,
    maxTier: 'mid',
    instanceScale: 0.5,
    streamConcurrency: 2,
    maxActiveVillages: 2,
    nearVillages: 1,
  },
};

const TIER_ORDER: Record<AssetTier, number> = {
  far: 0,
  mid: 1,
  near: 2,
};

interface NavigatorExt extends Navigator {
  deviceMemory?: number;
  connection?: { saveData?: boolean };
}

function readQualityOverride(): QualityTier | null {
  if (typeof location === 'undefined') return null;
  const q = new URLSearchParams(location.search).get('quality');
  if (q === 'high' || q === 'medium' || q === 'low') return q;
  return null;
}

export function getDeviceQualityProfile(renderer?: THREE.WebGLRenderer): DeviceQualityProfile {
  const override = readQualityOverride();
  if (override) return PROFILES[override];

  const nav = typeof navigator !== 'undefined' ? (navigator as NavigatorExt) : undefined;
  const cores = typeof nav?.hardwareConcurrency === 'number' ? nav.hardwareConcurrency : 4;
  const mem = typeof nav?.deviceMemory === 'number' ? nav.deviceMemory : undefined;
  const saveData = Boolean(nav?.connection?.saveData);
  const maxTextureSize = renderer?.capabilities?.maxTextureSize;
  const isMobile = /Android|iPhone|iPad|iPod|Mobile/i.test(nav?.userAgent ?? '');
  const dpr = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;

  if (
    saveData ||
    cores <= 2 ||
    (mem !== undefined && mem <= 2) ||
    (typeof maxTextureSize === 'number' && maxTextureSize < 4096)
  ) {
    return PROFILES.low;
  }

  if (
    isMobile ||
    cores <= 4 ||
    (mem !== undefined && mem <= 4) ||
    dpr > 2 ||
    (typeof maxTextureSize === 'number' && maxTextureSize < 8192)
  ) {
    return PROFILES.medium;
  }

  return PROFILES.high;
}

export function clampAssetTier(want: AssetTier, maxTier: AssetTier): AssetTier {
  return TIER_ORDER[want] <= TIER_ORDER[maxTier] ? want : maxTier;
}

export function scaleInstanceCount(count: number, scale: number): number {
  if (count <= 3) return count;
  return Math.max(3, Math.round(count * scale));
}
