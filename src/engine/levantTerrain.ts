/**
 * 双层无缝真实地球高程场加载与插值采样器（《创世记》1–50 章全境大沙盘 + 33章 30m 高精核区）
 *
 * 1. 核心高精区（wx ∈ [-42, +42], wz ∈ [-26, +26]）：35.20°E..35.82°E, 31.98°N..32.32°N
 *    保持《创世记》33 章雅博河、约旦河东大平原、疏割、示剑 1:1 精确毫米级原坐标零变动！
 * 2. 创世记全境大陆区（wx ∈ [-200, +260], wz ∈ [-185, +175]，总尺寸 460 x 360 世界单位）：
 *    通过 C1 平滑连续坐标映射完整囊括整个《创世记》世界（29.20°E..49.50°E, 27.40°N..40.40°N）：
 *    - 西南：埃及尼罗河三角洲、歌珊地、孟菲斯、书珥旷野、地中海；
 *    - 正南：西奈半岛、红海双湾、巴兰旷野、加低斯、别是巴、基拉耳、西珥山（以东）；
 *    - 中枢：死海与所多玛平原、希伯仑（麦比拉洞）、伯利恒、摩利亚山（撒冷）、伯特利、示剑、多坍、雅博河与基列、加利利海、黑门山与但、大马士革；
 *    - 北与东北：哈兰（巴旦亚兰）、尼尼微、亚拉腊雪山（方舟停靠高山）；
 *    - 东与东南：幼发拉底河（伯拉河）、底格里斯河（希底结河）、示拿平原（巴别）、迦勒底的吾珥、中青铜古波斯湾北岸！
 */

import { resolveAssetUrl } from '../utils/assetUrl';

export const DEM_BOUNDS = {
  lonMin: 35.2,
  lonMax: 35.82,
  latMin: 31.98,
  latMax: 32.32,
  minElevM: -375.6,
  maxElevM: 1230.96,
  worldWidth: 84,
  worldDepth: 52,
} as const;

export const GENESIS_WORLD_BOUNDS = {
  wxMin: -1423.94,
  wxMax: 2437.35,
  wzMin: -1582.94,
  wzMax: 1170.0,
  worldWidth: 3861.29,
  worldDepth: 2752.94,
  centerX: 506.71,
  centerZ: -206.47,
  lonMin: 25.0,
  lonMax: 53.5,
  latMin: 24.5,
  latMax: 42.5,
  minElevM: -430.0,
  maxElevM: 5150.0,
} as const;

export interface DemField {
  width: number;
  height: number;
  elevMeters: Float32Array;
  waterMask: Float32Array;
}

let loadedCoreDem: DemField | null = null;
let loadedContinentDem: DemField | null = null;

async function decodeDemImage(url: string, minEl: number, maxEl: number): Promise<DemField> {
  const img = new Image();
  img.crossOrigin = 'anonymous';
  await new Promise<void>((resolve, reject) => {
    img.onload = () => resolve();
    img.onerror = (e) => reject(e);
    img.src = url;
  });

  const w = img.naturalWidth;
  const h = img.naturalHeight;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  ctx.drawImage(img, 0, 0);
  const { data } = ctx.getImageData(0, 0, w, h);

  const elevMeters = new Float32Array(w * h);
  const waterMask = new Float32Array(w * h);
  const span = maxEl - minEl;

  for (let i = 0; i < w * h; i++) {
    const r = data[i * 4];
    const g = data[i * 4 + 1];
    const b = data[i * 4 + 2];
    const norm16 = ((r << 8) | g) / 65535;
    elevMeters[i] = minEl + norm16 * span;
    waterMask[i] = b / 255;
  }

  return { width: w, height: h, elevMeters, waterMask };
}

export async function loadRealLevantDem(url = '/dem/ch33_levant_dem.png'): Promise<DemField> {
  if (loadedCoreDem && loadedContinentDem) return loadedCoreDem;

  const [core, continent] = await Promise.all([
    loadedCoreDem ??
      decodeDemImage(resolveAssetUrl(url), DEM_BOUNDS.minElevM, DEM_BOUNDS.maxElevM),
    loadedContinentDem ??
      decodeDemImage(
        resolveAssetUrl('/dem/genesis_continent_dem.png'),
        GENESIS_WORLD_BOUNDS.minElevM,
        GENESIS_WORLD_BOUNDS.maxElevM,
      ),
  ]);
  loadedCoreDem = core;
  loadedContinentDem = continent;
  return core;
}

/** 沙盘单位 => 经纬度：与 bake-genesis-continent-dem.py 同一标尺 */
export const UNITS_PER_LON_DEG = 84.0 / 0.62;
export const UNITS_PER_LAT_DEG = 52.0 / 0.34;

/**
 * 与 bake-genesis-continent-dem.py、middle_east_full_hd.webp 及 earth_marble.webp 100% 严格线性同标尺的经纬度变换！
 * 全境采用均一真实地理比例（零非线性挤压），确保海岸线、红海双湾、死海、尼罗河与两河轮廓在圣地全图 <-> 中东地图 <-> 世界地图三层之间严丝合缝重合对齐！
 */
export function wxToLon(wx: number): number {
  return 35.51 + wx / UNITS_PER_LON_DEG;
}

export function wzToLat(wz: number): number {
  return 32.15 - wz / UNITS_PER_LAT_DEG;
}

/**
 * 将《创世记》任意圣经地点的真实经纬度 (lat, lon) 精确换算为三维沙盘平面坐标 (wx, wz)
 */
export function latLonToWorld(lat: number, lon: number): [number, number] {
  const wx = (lon - 35.51) * UNITS_PER_LON_DEG;
  const wz = (32.15 - lat) * UNITS_PER_LAT_DEG;
  return [Number(wx.toFixed(2)), Number(wz.toFixed(2))];
}

function smoothstep(e0: number, e1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
}

function hash2(x: number, z: number): number {
  const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

function noise2(x: number, z: number): number {
  const ix = Math.floor(x);
  const iz = Math.floor(z);
  const fx = x - ix;
  const fz = z - iz;
  const ux = fx * fx * (3 - 2 * fx);
  const uz = fz * fz * (3 - 2 * fz);
  const a = hash2(ix, iz);
  const b = hash2(ix + 1, iz);
  const c = hash2(ix, iz + 1);
  const d = hash2(ix + 1, iz + 1);
  return a + (b - a) * ux + (c - a) * uz + (a - b - c + d) * ux * uz;
}

function sampleBilinear(arr: Float32Array, w: number, h: number, u: number, v: number): number {
  const px = Math.max(0, Math.min(w - 1.001, u * (w - 1)));
  const py = Math.max(0, Math.min(h - 1.001, v * (h - 1)));
  const ix = Math.floor(px);
  const iy = Math.floor(py);
  const fx = px - ix;
  const fy = py - iy;
  const i00 = iy * w + ix;
  const v00 = arr[i00];
  const v10 = arr[i00 + 1];
  const v01 = arr[i00 + w];
  const v11 = arr[i00 + w + 1];
  return (v00 * (1 - fx) + v10 * fx) * (1 - fy) + (v01 * (1 - fx) + v11 * fx) * fy;
}

/**
 * 给定沙盘坐标 (wx, wz)，双层无缝采样真实海拔、古河海权重以及三维世界高度 Y
 */
export function sampleDemWorld(wx: number, wz: number): {
  elevMeters: number;
  waterWeight: number;
  worldY: number;
  waterSurfaceY: number;
} {
  if (!loadedCoreDem) {
    return { elevMeters: -150, waterWeight: 0, worldY: 0, waterSurfaceY: -0.3 };
  }

  // 1. 创世记全境大底盘采样
  let contElev = -150;
  let contWater = 0;
  if (loadedContinentDem) {
    const cu = (wx - GENESIS_WORLD_BOUNDS.wxMin) / GENESIS_WORLD_BOUNDS.worldWidth;
    const cv = (wz - GENESIS_WORLD_BOUNDS.wzMin) / GENESIS_WORLD_BOUNDS.worldDepth;
    contElev = sampleBilinear(
      loadedContinentDem.elevMeters,
      loadedContinentDem.width,
      loadedContinentDem.height,
      cu,
      cv,
    );
    contWater = sampleBilinear(
      loadedContinentDem.waterMask,
      loadedContinentDem.width,
      loadedContinentDem.height,
      cu,
      cv,
    );
  }

  // 2. 创33章中心 30m 超高精核区平滑融合权重（|wx|<=35 且 |wz|<=21 时 100% 核区精度，边缘 7 单位平滑过渡至全境大陆！）
  const coreFadeX = 1 - smoothstep(35.0, 41.5, Math.abs(wx));
  const coreFadeZ = 1 - smoothstep(20.5, 25.5, Math.abs(wz));
  const coreWeight = coreFadeX * coreFadeZ;

  let elevM = contElev;
  let waterW = contWater;

  if (coreWeight > 0.001) {
    const u = wx / DEM_BOUNDS.worldWidth + 0.5;
    const v = wz / DEM_BOUNDS.worldDepth + 0.5;
    const coreElev = sampleBilinear(loadedCoreDem.elevMeters, loadedCoreDem.width, loadedCoreDem.height, u, v);
    const coreWater = sampleBilinear(loadedCoreDem.waterMask, loadedCoreDem.width, loadedCoreDem.height, u, v);
    elevM = contElev * (1 - coreWeight) + coreElev * coreWeight;
    waterW = contWater * (1 - coreWeight) + coreWater * coreWeight;
  }

  // 外海海底平顺钳制，避免深海海沟把沿岸海床拉扯成锯齿断崖，让地中海、红海与波斯湾水岸线平滑细腻
  const clampedElev = Math.max(-180, elevM);

  // 对超过 1200m 的亚拉腊山(4160m+)、黎巴嫩山、托罗斯山与扎格罗斯山脉做自然立体塑形
  const effectiveElev =
    clampedElev <= 1200 ? clampedElev : 1200 + Math.pow(clampedElev - 1200, 0.85) * 2.4;

  let y = (effectiveElev + 180) * 0.0052;

  // 山地沉积砂岩层理雕塑（平原与河海保持 100% 原野平顺）
  const hillMask = smoothstep(1.0, 2.8, y) * (1 - smoothstep(0.12, 0.45, waterW));
  if (hillMask > 0.01 && coreWeight > 0.05) {
    const stepH = 0.36;
    const warp = (noise2(wx * 0.45, wz * 0.45) - 0.5) * 0.1;
    const phase = (y + warp) / stepH;
    const base = Math.floor(phase);
    const frac = phase - base;
    const shelf = frac < 0.65 ? frac * 0.35 : 0.2275 + smoothstep(0.65, 0.97, frac) * 0.7725;
    const terracedY = (base + shelf) * stepH - warp;
    y = y * (1 - hillMask * 0.48 * coreWeight) + terracedY * (hillMask * 0.48 * coreWeight);
  }

  const baseGroundY = y;
  if (waterW > 0.24) {
    const channelDepth = smoothstep(0.24, 0.88, waterW) * 0.24;
    y -= channelDepth;
  }
  const waterSurfaceY = baseGroundY - 0.05;

  return {
    elevMeters: elevM,
    waterWeight: waterW,
    worldY: y,
    waterSurfaceY,
  };
}

export function sampleLevantElevation(wx: number, wz: number): number {
  return sampleDemWorld(wx, wz).worldY;
}
