/**
 * 真实比例耶路撒冷（D-355）局部坐标：1 单位 = 1 米，x 向东、z 向南（与 three 地图锚点一致），y 向上。
 * 纯函数，无 three 依赖（check:cities 门禁直接加载）。
 */
import type { LonLat } from '../../../../data/jerusalem/realCityTypes';

export type XZ = [number, number];

export interface LocalFrame {
  lon0: number;
  lat0: number;
  mPerDegLon: number;
  mPerDegLat: number;
}

export function makeFrame(lon0: number, lat0: number): LocalFrame {
  const mPerDegLat = 111320;
  return { lon0, lat0, mPerDegLat, mPerDegLon: mPerDegLat * Math.cos((lat0 * Math.PI) / 180) };
}

export function toLocal(f: LocalFrame, p: LonLat): XZ {
  return [(p[0] - f.lon0) * f.mPerDegLon, -(p[1] - f.lat0) * f.mPerDegLat];
}

export function toLonLat(f: LocalFrame, x: number, z: number): LonLat {
  return [f.lon0 + x / f.mPerDegLon, f.lat0 - z / f.mPerDegLat];
}

export function pointInPolygon(x: number, z: number, poly: readonly XZ[]): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, zi] = poly[i];
    const [xj, zj] = poly[j];
    if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi + 1e-12) + xi) inside = !inside;
  }
  return inside;
}

export function polygonArea(poly: readonly XZ[]): number {
  let a = 0;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) a += poly[j][0] * poly[i][1] - poly[i][0] * poly[j][1];
  return Math.abs(a) * 0.5;
}

export function polygonBounds(poly: readonly XZ[]): { minX: number; maxX: number; minZ: number; maxZ: number } {
  let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
  for (const [x, z] of poly) {
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (z < minZ) minZ = z;
    if (z > maxZ) maxZ = z;
  }
  return { minX, maxX, minZ, maxZ };
}

export function distToSegment(px: number, pz: number, a: XZ, b: XZ): number {
  const dx = b[0] - a[0];
  const dz = b[1] - a[1];
  const len2 = dx * dx + dz * dz;
  const t = len2 > 0 ? Math.max(0, Math.min(1, ((px - a[0]) * dx + (pz - a[1]) * dz) / len2)) : 0;
  return Math.hypot(px - (a[0] + dx * t), pz - (a[1] + dz * t));
}

/** 点到折线的距离，以及最近一段的单位方向 */
export function nearestOnPolyline(px: number, pz: number, line: readonly XZ[]): { dist: number; dirX: number; dirZ: number } {
  let best = Infinity;
  let dirX = 1;
  let dirZ = 0;
  for (let i = 0; i < line.length - 1; i++) {
    const d = distToSegment(px, pz, line[i], line[i + 1]);
    if (d < best) {
      best = d;
      const l = Math.hypot(line[i + 1][0] - line[i][0], line[i + 1][1] - line[i][1]) || 1;
      dirX = (line[i + 1][0] - line[i][0]) / l;
      dirZ = (line[i + 1][1] - line[i][1]) / l;
    }
  }
  return { dist: best, dirX, dirZ };
}

export function distToPolygonEdge(px: number, pz: number, poly: readonly XZ[]): number {
  let best = Infinity;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) best = Math.min(best, distToSegment(px, pz, poly[j], poly[i]));
  return best;
}

export function polylineLength(line: readonly XZ[]): number {
  let s = 0;
  for (let i = 0; i < line.length - 1; i++) s += Math.hypot(line[i + 1][0] - line[i][0], line[i + 1][1] - line[i][1]);
  return s;
}

/** 方位角（0=北，顺时针，度）转 three 的 rotation.y：本地 -z 轴（北）转到该方位 */
export function bearingToRotY(deg: number): number {
  return (-deg * Math.PI) / 180;
}

/** 本地矩形四角（中心 cx,cz；宽 w 沿未旋转 x、深 d 沿未旋转 z；方位角 deg 顺时针） */
export function rectCorners(cx: number, cz: number, w: number, d: number, deg: number): XZ[] {
  const t = (deg * Math.PI) / 180;
  const c = Math.cos(t);
  const s = Math.sin(t);
  const pts: XZ[] = [[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2], [-w / 2, d / 2]];
  return pts.map(([x, z]) => [cx + x * c - z * s, cz + x * s + z * c]);
}

/** 确定性伪随机（mulberry32） */
export function makeRng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
