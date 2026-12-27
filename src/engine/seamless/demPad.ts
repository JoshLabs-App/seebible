/**
 * 地名图片的地形底座（D-559）：手绘地名图是立在屏幕上的贴片，原样放在山脊 / 陡坡上，
 * 图片一半悬空、一半像插在山里。这里在高程瓦片里把图片脚下一圈地面压平成一块缓坡台地，
 * 图就坐在台地上，台地四周再平滑接回原来的山势。
 * - 只改高程数据（地形网格和山影一起变），原图和地名数据都不动；
 * - 躺平图的台地盖住整块沙地、直立图的台地小一些，两种半径见下面常量；
 * - 位置与压平高度来自 src/data/landmarkPads.ts（scripts/gen-landmark-pads.py 生成，起伏小的平地不做）；
 * - 按地理坐标逐像素算，相邻瓦片、不同缩放级在同一处结果一致，接缝不会裂；
 * - 纯函数：输入 / 输出是 Terrarium 编码的 RGBA（高程 = R*256 + G + B/256 − 32768）。
 */

import { LANDMARK_PADS } from '../../data/landmarkPads';
import { flatIconSize, LANDMARK_ICON_CSS_PX, landmarkIconSize } from './landmarkPictureGround';

/** 小于这个缩放级的瓦片不处理：图片在远景里只有指甲盖大，台地小于一个像素 */
export const PAD_MIN_TILE_ZOOM = 10.5;
/**
 * 台地大小按哪一级缩放下的图片大小定。高程瓦片最高只有 12 级，放大到 15 以上用的还是同一张，台地是死的；
 * 图片在屏幕上却放得慢（直立图缩放 12.6~15.5 只放大 1.5 倍），定得太低，近景里台地就比图大一圈（D-561 收了一档）。
 */
const FLAT_REF_ZOOM = 13.7;
const TALL_REF_ZOOM = 14.4;
/** 沙地约占图宽 9 成：图宽的一半乘 0.9 就是底座半宽（直立图改按每张图实测的底座宽，见 gen-landmark-pads.py） */
const SAND_HALF_OF_ICON = 0.45;

/**
 * 躺平图（贴在地面上、随地图缩放，大小是固定的地面范围）：台地完全压平的圆盘要盖住沙地，
 * 再加一圈缓坡接回山势，图的四周都落在同一高度。
 */
const FLAT_CORE = 0.8;
const FLAT_SKIRT = 0.55;
const FLAT_STRENGTH = 0.97;
/** 直立图（建筑 / 山体 / 塔）：压平的圆盘就是建筑底面（按图里底座实测宽度），外面一圈缓坡 */
const TALL_CORE = 1;
const TALL_SKIRT = 0.7;
const TALL_STRENGTH = 0.9;
const TALL_HALF_MAX_M = 1500;

function mpp(zoom: number, lat: number): number {
  return (156543.03392 * Math.cos((lat * Math.PI) / 180)) / 2 ** zoom;
}

/** 某缩放级的瓦片上，手绘图底座半宽对应的地面米数；baseFrac 是底座半宽占图宽的比例（直立图每张实测，躺平图用 0.45） */
export function halfIconMeters(tileZoom: number, lat: number, flat = false, baseFrac = SAND_HALF_OF_ICON): number {
  if (flat) return SAND_HALF_OF_ICON * LANDMARK_ICON_CSS_PX * flatIconSize(FLAT_REF_ZOOM) * mpp(FLAT_REF_ZOOM, lat);
  const zoom = tileZoom >= 12 ? TALL_REF_ZOOM : tileZoom;
  return Math.min(TALL_HALF_MAX_M, baseFrac * LANDMARK_ICON_CSS_PX * landmarkIconSize(zoom) * mpp(zoom, lat));
}

export function padRadii(tileZoom: number, lat: number, flat = false, baseFrac = SAND_HALF_OF_ICON): { flat: number; reach: number; strength: number } {
  const half = halfIconMeters(tileZoom, lat, flat, baseFrac);
  const core = flat ? FLAT_CORE : TALL_CORE;
  const skirt = flat ? FLAT_SKIRT : TALL_SKIRT;
  return { flat: half * core, reach: half * (core + skirt), strength: flat ? FLAT_STRENGTH : TALL_STRENGTH };
}

const M_PER_DEG_LAT = 110574;
const M_PER_DEG_LON_EQ = 111320;

/** [经度, 纬度, 压平高度（米）, 躺平图 1 / 直立图 0, 直立图底座半宽占图宽的比例] */
type Pad = readonly [number, number, number, number, number?];

function tileLon(x: number, z: number): number {
  return (x / 2 ** z) * 360 - 180;
}

function tileLat(y: number, z: number): number {
  const n = Math.PI - (2 * Math.PI * y) / 2 ** z;
  return (180 / Math.PI) * Math.atan(Math.sinh(n));
}

/** 哪些底座会碰到这张瓦片（含过渡带） */
export function padsTouchingTile(z: number, x: number, y: number, pads: readonly Pad[] = LANDMARK_PADS): Pad[] {
  if (z < PAD_MIN_TILE_ZOOM) return [];
  const west = tileLon(x, z);
  const east = tileLon(x + 1, z);
  const north = tileLat(y, z);
  const south = tileLat(y + 1, z);
  return pads.filter(([lon, lat, , flat, base]) => {
    const reach = padRadii(z, lat, flat === 1, base).reach;
    const dLat = reach / M_PER_DEG_LAT;
    const dLon = reach / (M_PER_DEG_LON_EQ * Math.cos((lat * Math.PI) / 180));
    return lon + dLon >= west && lon - dLon <= east && lat + dLat >= south && lat - dLat <= north;
  });
}

function smooth(t: number): number {
  const c = t < 0 ? 0 : t > 1 ? 1 : t;
  return c * c * (3 - 2 * c);
}

/**
 * 原地改写一张 256×256（或任意方形）Terrarium RGBA 瓦片；返回是否改动。
 * 各像素按像素中心的经纬度到底座中心的距离，在原高程和压平高度之间平滑过渡。
 */
export function applyPadsToTerrarium(
  rgba: Uint8ClampedArray,
  size: number,
  z: number,
  x: number,
  y: number,
  pads: readonly Pad[] = padsTouchingTile(z, x, y),
): boolean {
  if (pads.length === 0) return false;
  let changed = false;
  const radii = pads.map(([, plat, , flat, base]) => padRadii(z, plat, flat === 1, base));
  const lonStep = 360 / 2 ** z / size;
  const west = tileLon(x, z);
  for (let j = 0; j < size; j++) {
    const lat = tileLat(y + (j + 0.5) / size, z);
    const dy0 = lat * M_PER_DEG_LAT;
    const cosLat = Math.cos((lat * Math.PI) / 180);
    for (let i = 0; i < size; i++) {
      const lon = west + (i + 0.5) * lonStep;
      const idx = (j * size + i) * 4;
      let elev = rgba[idx] * 256 + rgba[idx + 1] + rgba[idx + 2] / 256 - 32768;
      let hit = false;
      for (let k = 0; k < pads.length; k++) {
        const [plon, plat, target] = pads[k];
        const { flat, reach, strength } = radii[k];
        const dx = (lon - plon) * M_PER_DEG_LON_EQ * cosLat;
        const dy = dy0 - plat * M_PER_DEG_LAT;
        const d = Math.hypot(dx, dy);
        if (d >= reach) continue;
        const w = strength * (d <= flat ? 1 : 1 - smooth((d - flat) / (reach - flat)));
        elev += (target - elev) * w;
        hit = true;
      }
      if (!hit) continue;
      const v = Math.max(0, Math.min(65535.99, elev + 32768));
      const hi = Math.floor(v / 256);
      const lo = Math.floor(v - hi * 256);
      rgba[idx] = hi;
      rgba[idx + 1] = lo;
      rgba[idx + 2] = Math.floor((v - Math.floor(v)) * 256);
      changed = true;
    }
  }
  return changed;
}

/** 先解码、压平，再编码成 PNG；任何一步不可用或失败就返回 null，调用方用原瓦片 */
export async function padTileBytes(bytes: ArrayBuffer, z: number, x: number, y: number): Promise<ArrayBuffer | null> {
  const pads = padsTouchingTile(z, x, y);
  if (pads.length === 0) return null;
  try {
    const bmp = await createImageBitmap(new Blob([bytes]), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
    const size = bmp.width;
    const canvas = typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(size, bmp.height) : null;
    if (!canvas) return null;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return null;
    ctx.drawImage(bmp, 0, 0);
    bmp.close();
    const img = ctx.getImageData(0, 0, size, size);
    if (!applyPadsToTerrarium(img.data, size, z, x, y, pads)) return null;
    ctx.putImageData(img, 0, 0);
    const blob = await canvas.convertToBlob({ type: 'image/png' });
    return await blob.arrayBuffer();
  } catch {
    return null;
  }
}
