/**
 * 真实比例城墙：沿折线每 ≤9 米切一段挤出墙体（底边各自贴地、顶随段中心高度，形成顺山势的台阶墙），
 * 墙头外侧垛口、按 towerEveryMeters 出方塔、城门处断开墙体并建双塔门楼。全部进一张合批网格。
 * 塔楼 / 垛口 / 门楼尺寸读 style（希律时代来自 visualSpecs/herod_walls.json，D-377）；plain 区段（圣殿山围墙）是平墙。
 * 返回 built：实际建了多少塔、门楼、垛口、平墙段，供 check:visual-spec 和标准逐项比。
 */
import * as THREE from 'three';
import type { RealCityWallLine } from '../../../../data/jerusalem/realCityTypes';
import { buildAnchoredBatch, worldBox, type AnchoredBatch, type AnchoredPart } from './anchoredBatch';
import { distToSegment, nearestOnPolyline, pointInPolygon, type XZ } from './geo';
import type { TerrainGrid } from './terrainGrid';

export interface WallPalette {
  stone: THREE.Color;
  stoneShade: THREE.Color;
  gate: THREE.Color;
}

const PIECE = 9;
const MERLON_STEP = 2.4;

/** 本地坐标下的城墙外观（米）；不给时用以下默认值（希律以外的时代） */
export interface LocalWallStyle {
  towerSizeM?: number;
  towerRiseM?: number;
  merlonHeightM?: number;
  merlonWidthM?: number;
  gateTowerSizeM?: number;
  gateTowerRiseM?: number;
  plainNear?: XZ[];
  plainWithinM?: number;
}

export interface WallBuilt {
  towers: number;
  gatehouses: number;
  gateTowers: number;
  merlons: number;
  plainPieces: number;
  /** 每座塔 / 门楼塔的中心（本地米），门禁独立核对「圣殿山平墙上没有塔」 */
  towerAt: XZ[];
}

export type CityWallBatch = AnchoredBatch & { built: WallBuilt };

interface WallInput {
  spec: RealCityWallLine;
  line: XZ[];
  /** 闭环外墙给多边形，用来判断哪边是城外（垛口、塔楼朝外凸） */
  ring?: XZ[];
}

export function buildCityWalls(
  walls: WallInput[],
  gates: Array<{ x: number; z: number }>,
  pal: WallPalette,
  material: THREE.Material,
  /** 城被拆毁（王下 25:10）：墙段随机断开、残高三到七成，不出垛口塔楼 */
  ruined = false,
  style: LocalWallStyle = {},
): CityWallBatch {
  const built: WallBuilt = { towers: 0, gatehouses: 0, gateTowers: 0, merlons: 0, plainPieces: 0, towerAt: [] };
  const plainWithin = style.plainWithinM ?? 8;
  const isPlain = (x: number, z: number): boolean => {
    const ring = style.plainNear;
    if (!ring || ring.length < 2) return false;
    for (let i = 0; i < ring.length - 1; i++) if (distToSegment(x, z, ring[i], ring[i + 1]) < plainWithin) return true;
    return false;
  };
  const merlonH = style.merlonHeightM ?? 1.3;
  const merlonW = style.merlonWidthM ?? 1.15;
  let ruinSeed = 1;
  const ruinRand = () => {
    ruinSeed = (ruinSeed * 16807) % 2147483647;
    return ruinSeed / 2147483647;
  };
  const parts: AnchoredPart[] = [];
  const gateOnWall: Array<{ x: number; z: number; dirX: number; dirZ: number; outX: number; outZ: number; wall: WallInput; dist: number }> = [];

  for (const w of walls) {
    const H = w.spec.height;
    const T = w.spec.thickness;
    const towerEvery = w.spec.towerEveryMeters ?? 0;
    let walked = 0;
    let nextTower = towerEvery > 0 ? towerEvery * 0.5 : Infinity;
    for (const g of gates) {
      const n = nearestOnPolyline(g.x, g.z, w.line);
      if (n.dist >= 14) continue;
      // 一道门只建一座门楼：两道墙在门口重合（如艮那门在外廓与第一城墙北段交点）时取最近的那道
      const prev = gateOnWall.findIndex((q) => q.x === g.x && q.z === g.z);
      if (prev >= 0 && gateOnWall[prev].dist <= n.dist) continue;
      const out = outward(w, g.x, g.z, n.dirX, n.dirZ);
      const entry = { x: g.x, z: g.z, dirX: n.dirX, dirZ: n.dirZ, outX: out[0], outZ: out[1], wall: w, dist: n.dist };
      if (prev >= 0) gateOnWall[prev] = entry;
      else gateOnWall.push(entry);
    }
    for (let i = 0; i < w.line.length - 1; i++) {
      const a = w.line[i];
      const b = w.line[i + 1];
      const segLen = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (segLen < 0.5) continue;
      const dx = (b[0] - a[0]) / segLen;
      const dz = (b[1] - a[1]) / segLen;
      const rotY = Math.atan2(-dz, dx);
      const n = Math.max(1, Math.ceil(segLen / PIECE));
      const len = segLen / n;
      const [ox, oz] = outward(w, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, dx, dz);
      for (let k = 0; k < n; k++) {
        const mx = a[0] + dx * len * (k + 0.5);
        const mz = a[1] + dz * len * (k + 0.5);
        walked += len;
        if (gates.some((g) => Math.hypot(g.x - mx, g.z - mz) < 6.5)) continue;
        const base = (t: TerrainGrid) => t.heightAt(mx, mz);
        if (ruined) {
          if (ruinRand() < 0.3) continue;
          const rh = H * (0.3 + ruinRand() * 0.4);
          parts.push({ geo: worldBox(len + 0.7, rh, T, mx, rh / 2, mz, rotY, 0.16), color: pal.stoneShade, base, drapeSink: 4 });
          parts.push({ geo: worldBox(len * 0.6, 1.2, T * 1.8, mx + ox * T, 0.6, mz + oz * T, rotY + 0.3, 0.3), color: pal.stoneShade, base, drapeSink: 1 });
          continue;
        }
        parts.push({ geo: worldBox(len + 0.7, H, T, mx, H / 2, mz, rotY, 0.16), color: pal.stone, base, drapeSink: 4 });
        if (isPlain(mx, mz)) {
          // 圣殿山围墙：参考照片里是平墙（墙头是柱廊屋顶），不出垛口与塔楼；塔楼计数也不在这里推进
          built.plainPieces++;
          if (walked >= nextTower) nextTower = walked + towerEvery * 0.5;
          continue;
        }
        // 墙头外侧垛口
        const m = Math.max(1, Math.floor(len / MERLON_STEP));
        for (let j = 0; j < m; j++) {
          const s = -len / 2 + (len / m) * (j + 0.5);
          const px = mx + dx * s + ox * T * 0.32;
          const pz = mz + dz * s + oz * T * 0.32;
          parts.push({ geo: worldBox(merlonW, merlonH, T * 0.36, px, H + merlonH / 2, pz, rotY, 0.3), color: pal.stoneShade, base });
          built.merlons++;
        }
        if (walked >= nextTower) {
          nextTower += towerEvery;
          const ts = style.towerSizeM ?? Math.max(8, T + 5);
          const out = style.towerSizeM ? ts / 2 - T / 2 + 0.2 : 2.2; // 有标准时塔内侧与墙内侧齐平、外凸
          const tx = mx + ox * out;
          const tz = mz + oz * out;
          built.towerAt.push([tx, tz]);
          addTower(parts, tx, tz, rotY, ts, H + (style.towerRiseM ?? 4.5), pal.stone, pal.stoneShade);
          built.towers++;
        }
      }
    }
  }

  for (const g of ruined ? [] : gateOnWall) {
    const H = g.wall.spec.height;
    const T = g.wall.spec.thickness;
    const rotY = Math.atan2(-g.dirZ, g.dirX);
    if (isPlain(g.x, g.z)) {
      // 圣殿山上的门（户勒大门、巴克莱门……）是平墙上的门洞，不建城楼双塔（B. Mazar 南墙发掘、博物馆模型）
      continue;
    }
    const gs = style.gateTowerSizeM ?? Math.max(9, T + 5);
    for (const side of [-1, 1]) {
      const off = style.gateTowerSizeM ? 5.5 + gs / 2 : 9.5; // 有标准时塔贴着 11 米宽门洞两侧
      const tx = g.x + g.dirX * side * off + g.outX * 1.5;
      const tz = g.z + g.dirZ * side * off + g.outZ * 1.5;
      addTower(parts, tx, tz, rotY, gs, H + (style.gateTowerRiseM ?? 6.5), pal.stone, pal.stoneShade);
      built.gateTowers++;
      built.towerAt.push([tx, tz]);
    }
    built.gatehouses++;
    // 门洞上方门楼横梁与雪松木门（深色）
    const base = (t: TerrainGrid) => t.heightAt(g.x, g.z);
    parts.push({ geo: worldBox(11, H * 0.38, T + 2.4, g.x, H * 0.81, g.z, rotY, 0.16), color: pal.stone, base });
    parts.push({ geo: worldBox(11.6, 1.2, T + 3, g.x, H + 0.6, g.z, rotY, 0.2), color: pal.stoneShade, base });
    for (const side of [-1, 1]) {
      parts.push({
        geo: worldBox(1.0, H * 0.62, T * 0.6, g.x + g.dirX * side * 3.2, H * 0.31, g.z + g.dirZ * side * 3.2, rotY, 0.4),
        color: pal.gate,
        base,
        drapeSink: 1,
      });
    }
  }

  return Object.assign(buildAnchoredBatch(parts, material, 'real-jlm-walls'), { built });
}

function outward(w: WallInput, x: number, z: number, dx: number, dz: number): [number, number] {
  // 左法线 (dz, -dx)；在闭环里测试哪边是城外
  let nx = dz;
  let nz = -dx;
  if (w.ring && pointInPolygon(x + nx * 6, z + nz * 6, w.ring)) {
    nx = -nx;
    nz = -nz;
  }
  return [nx, nz];
}

function addTower(parts: AnchoredPart[], x: number, z: number, rotY: number, s: number, h: number, stone: THREE.Color, shadeCol: THREE.Color): void {
  const base = (t: TerrainGrid) => t.footprint(x, z, s * 0.5).max;
  parts.push({ geo: worldBox(s, h, s, x, h / 2, z, rotY, 0.16), color: stone, base, drapeSink: 6 });
  // 塔顶束腰挑檐 + 四角垛口
  parts.push({ geo: worldBox(s + 1.2, 0.8, s + 1.2, x, h - 0.4, z, rotY, 0.2), color: shadeCol, base });
  const c = Math.cos(rotY);
  const sn = Math.sin(rotY);
  for (const [ux, uz] of [[-1, -1], [1, -1], [1, 1], [-1, 1], [0, -1], [1, 0], [0, 1], [-1, 0]] as const) {
    const lx = ux * (s * 0.5 - 0.3);
    const lz = uz * (s * 0.5 - 0.3);
    parts.push({ geo: worldBox(1.3, 1.4, 1.3, x + lx * c + lz * sn, h + 0.7, z - lx * sn + lz * c, rotY, 0.3), color: shadeCol, base });
  }
}
