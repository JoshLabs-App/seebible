/**
 * 真实比例耶路撒冷布局（纯函数，无 three，check:cities 门禁直接加载）：
 * - 时代选 plan；plan 经纬度 转 本地米；
 * - 在街区多边形里按 housesPerHa 程序化铺房（避开街道缓冲、地标、城门、城墙内侧）；
 * - 人物路线 / 驻足点从街道、城门、集市派生。
 */
import type { RealCityEraPlan, RealCityMonument, RealJerusalemEra } from '../../../../data/jerusalem/realCityTypes';
import {
  distToPolygonEdge,
  makeFrame,
  makeRng,
  nearestOnPolyline,
  pointInPolygon,
  polygonArea,
  polygonBounds,
  rectCorners,
  toLocal,
  type LocalFrame,
  type XZ,
} from './geo';
import { REAL_JERUSALEM_PLANS } from '../../../../data/jerusalem/realCityPlans';
import { eraForChapter, templeStateForChapter, type RealTempleState } from '../../../../data/jerusalem/realCityEra';

/** 场景原点：城区中心（推罗坡谷北段），与 dioramaSiteBuilders 的 jerusalem 锚点一致 */
export const REAL_JERUSALEM_ORIGIN = { lon: 35.233, lat: 31.7758 } as const;
export const REAL_JERUSALEM_FRAME: LocalFrame = makeFrame(REAL_JERUSALEM_ORIGIN.lon, REAL_JERUSALEM_ORIGIN.lat);

/** 选时代：有读经章节就按 eraForChapter；否则按地图时代兜底（列王纪时代 转 所罗门，福音书 / 使徒行传 转 希律） */
export function resolveRealEra(reading: { bookId: string; chapter: number } | null, bibleEra?: string): RealJerusalemEra {
  if (reading) return eraForChapter(reading.bookId, reading.chapter);
  if (bibleEra === 'gospels' || bibleEra === 'acts_paul' || bibleEra === 'revelation') return 'herod';
  return 'solomon';
}

/** 圣殿状态按数据线 templeStateForChapter（JOSHUA 已定）：none 不画圣殿王宫区；building 只画地基与祭坛；ruins 画废墟 */
export function templeStateAt(reading: { bookId: string; chapter: number } | null): RealTempleState {
  return reading ? templeStateForChapter(reading.bookId, reading.chapter) : 'standing';
}

/** 未建时去掉的圣殿与王宫区地标 */
const TEMPLE_AREA_KINDS = new Set(['temple_house', 'temple_platform', 'altar', 'palace', 'colonnade']);
/** 在建时只留地基（temple_house 由引擎画成地基）、平台与祭坛 */
const BUILDING_KEEP = new Set(['temple_house', 'temple_platform', 'altar']);
const isPalaceArea = (m: RealCityMonument) => !m.predatesTemple && (TEMPLE_AREA_KINDS.has(m.kind) || m.id.includes('sea') || m.id.includes('court'));

export function planForEra(era: RealJerusalemEra, state: RealTempleState = 'standing'): RealCityEraPlan {
  const plan = REAL_JERUSALEM_PLANS[era];
  if (state === 'none') {
    return {
      ...plan,
      innerWalls: plan.innerWalls.filter((w) => !w.id.includes('court')),
      monuments: plan.monuments.filter((m) => !isPalaceArea(m)),
    };
  }
  if (state === 'building') {
    return { ...plan, monuments: plan.monuments.filter((m) => !isPalaceArea(m) || BUILDING_KEEP.has(m.kind)) };
  }
  if (state === 'ruins') {
    // 城被焚毁（王下 25:9–10）：民居只剩三成
    return { ...plan, quarters: plan.quarters.map((q) => ({ ...q, housesPerHa: Math.round(q.housesPerHa * 0.3) })) };
  }
  return plan;
}

export type HouseVariantKind = 'dwelling' | 'courtyard' | 'market';

export interface HouseSlot {
  x: number;
  z: number;
  /** three rotation.y */
  rotY: number;
  w: number;
  d: number;
  kind: HouseVariantKind;
  seed: number;
  quarterId: string;
}

export interface LocalStreet {
  id: string;
  line: XZ[];
  width: number;
  kind: string;
}

export interface LocalMonument {
  src: RealCityMonument;
  x: number;
  z: number;
  footprint: XZ[];
}

export interface CityLayout {
  plan: RealCityEraPlan;
  outer: XZ[];
  inner: XZ[][];
  streets: LocalStreet[];
  monuments: LocalMonument[];
  gates: Array<{ id: string; name: string; x: number; z: number }>;
  houses: HouseSlot[];
  /** 城墙外观（plan.wallStyle 转本地米；没有标准的时代为空对象，用引擎默认值） */
  wallStyle: {
    towerSizeM?: number;
    towerRiseM?: number;
    merlonHeightM?: number;
    merlonWidthM?: number;
    gateTowerSizeM?: number;
    gateTowerRiseM?: number;
    plainNear?: XZ[];
    plainWithinM?: number;
  };
}

export function monumentFootprint(f: LocalFrame, m: RealCityMonument): XZ[] {
  if (m.polygon && m.polygon.length >= 3) return m.polygon.map((p) => toLocal(f, p));
  const [x, z] = toLocal(f, m.at);
  return rectCorners(x, z, m.size[0], m.size[1], m.rotDeg);
}

export const SIZE_RANGE: Record<HouseVariantKind, [number, number]> = {
  dwelling: [8, 12.5],
  courtyard: [14, 19],
  market: [9, 12],
};

export function buildCityLayout(plan: RealCityEraPlan, f: LocalFrame = REAL_JERUSALEM_FRAME): CityLayout {
  const outer = plan.outerWall.line.map((p) => toLocal(f, p));
  const inner = plan.innerWalls.map((w) => w.line.map((p) => toLocal(f, p)));
  const streets: LocalStreet[] = plan.streets.map((s) => ({ id: s.id, line: s.line.map((p) => toLocal(f, p)), width: s.width, kind: s.kind }));
  const monuments: LocalMonument[] = plan.monuments.map((m) => {
    const [x, z] = toLocal(f, m.at);
    return { src: m, x, z, footprint: monumentFootprint(f, m) };
  });
  const gates = plan.gates.map((g) => {
    const [x, z] = toLocal(f, g.at);
    return { id: g.id, name: g.name, x, z };
  });
  const wallClear = plan.outerWall.thickness * 0.5 + 5;
  const houses: HouseSlot[] = [];
  let seedBase = 1;
  for (const q of plan.quarters) {
    if (q.kind === 'open' || q.housesPerHa <= 0) continue;
    const poly = q.polygon.map((p) => toLocal(f, p));
    const areaHa = polygonArea(poly) / 10000;
    const spacing = Math.sqrt(10000 / q.housesPerHa);
    const b = polygonBounds(poly);
    const rng = makeRng(seedBase * 7919 + q.housesPerHa);
    seedBase++;
    const target = Math.round(areaHa * q.housesPerHa);
    let placed = 0;
    for (let gz = b.minZ + spacing * 0.5; gz < b.maxZ; gz += spacing) {
      for (let gx = b.minX + spacing * 0.5; gx < b.maxX; gx += spacing) {
        if (placed >= target * 1.05) break;
        const x = gx + (rng() - 0.5) * spacing * 0.45;
        const z = gz + (rng() - 0.5) * spacing * 0.45;
        const kind: HouseVariantKind =
          q.kind === 'elite' || q.kind === 'royal' ? (rng() < 0.7 ? 'courtyard' : 'dwelling') : q.kind === 'market' ? (rng() < 0.55 ? 'market' : 'dwelling') : 'dwelling';
        const [lo, hi] = SIZE_RANGE[kind];
        const maxSide = Math.max(lo * 0.85, spacing * 0.94);
        const w = Math.min(maxSide, lo + rng() * (hi - lo));
        const d = Math.min(maxSide, lo + rng() * (hi - lo));
        const half = Math.max(w, d) * 0.5;
        if (!pointInPolygon(x, z, poly) || distToPolygonEdge(x, z, poly) < half * 0.4) continue;
        if (!pointInPolygon(x, z, outer) || distToPolygonEdge(x, z, outer) < wallClear + half) continue;
        if (inner.some((ln) => nearestOnPolyline(x, z, ln).dist < wallClear + half)) continue;
        let dir: { dist: number; dirX: number; dirZ: number } | null = null;
        let blocked = false;
        for (const s of streets) {
          const n = nearestOnPolyline(x, z, s.line);
          if (n.dist < s.width * 0.5 + half + 0.8) {
            blocked = true;
            break;
          }
          if (!dir || n.dist < dir.dist) dir = n;
        }
        if (blocked) continue;
        if (monuments.some((m) => pointInPolygon(x, z, m.footprint) || distToPolygonEdge(x, z, m.footprint) < half + 4)) continue;
        if (gates.some((g) => Math.hypot(g.x - x, g.z - z) < 22 + half)) continue;
        // 朝最近街道（门朝街）；离街远的随机 0/90° 加小抖动
        const streetAng = dir ? Math.atan2(dir.dirX, dir.dirZ) : 0;
        const rotY = (dir && dir.dist < 70 ? streetAng : Math.floor(rng() * 4) * (Math.PI / 2)) + (rng() - 0.5) * 0.12;
        houses.push({ x, z, rotY, w, d, kind, seed: Math.floor(rng() * 1e6), quarterId: q.id });
        placed++;
      }
    }
  }
  const ws = plan.wallStyle;
  const wallStyle = ws ? { ...ws, plainNear: ws.plainNear?.map((p) => toLocal(f, p)) } : {};
  return { plan, outer, inner, streets, monuments, gates, houses, wallStyle };
}

export interface WalkRoute {
  /** 往返折线（已闭合） */
  points: XZ[];
  streetId: string;
  width: number;
}

const SOLID_KINDS = new Set(['temple_house', 'altar', 'fortress', 'tower', 'palace']);

/** 街道走进实心地标（王宫、塔、堡垒）就在门前截断 */
function clipAtSolids(line: XZ[], solids: LocalMonument[]): XZ[] {
  const out: XZ[] = [line[0]];
  for (let i = 0; i < line.length - 1; i++) {
    const [ax, az] = line[i];
    const [bx, bz] = line[i + 1];
    const steps = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az)));
    for (let k = 1; k <= steps; k++) {
      const x = ax + ((bx - ax) * k) / steps;
      const z = az + ((bz - az) * k) / steps;
      if (solids.some((m) => pointInPolygon(x, z, m.footprint) || distToPolygonEdge(x, z, m.footprint) < 1.5)) {
        const px = ax + ((bx - ax) * (k - 2)) / steps;
        const pz = az + ((bz - az) * (k - 2)) / steps;
        if (k > 2) out.push([px, pz]);
        return out;
      }
    }
    out.push(line[i + 1]);
  }
  return out;
}

/** 行人路线：每条街往返一圈（遇实心地标截断）；城门、集市、广场给驻足点 */
export function deriveWalkRoutes(layout: CityLayout): WalkRoute[] {
  const solids = layout.monuments.filter((m) => SOLID_KINDS.has(m.src.kind));
  const out: WalkRoute[] = [];
  for (const s of layout.streets) {
    const line = clipAtSolids(s.line, solids);
    if (line.length < 2) continue;
    out.push({ points: [...line, ...line.slice(0, -1).reverse()], streetId: s.id, width: s.width });
  }
  return out;
}

export interface IdleSpot {
  x: number;
  z: number;
  radius: number;
  kind: 'gate' | 'market' | 'temple';
}

export function deriveIdleSpots(layout: CityLayout): IdleSpot[] {
  const out: IdleSpot[] = [];
  for (const g of layout.gates) {
    // 驻足点放在城门内侧（朝城区中心挪 12 米），不压城墙
    const c = layout.outer.reduce((a, p) => [a[0] + p[0] / layout.outer.length, a[1] + p[1] / layout.outer.length], [0, 0]);
    const l = Math.hypot(c[0] - g.x, c[1] - g.z) || 1;
    out.push({ x: g.x + ((c[0] - g.x) / l) * 12, z: g.z + ((c[1] - g.z) / l) * 12, radius: 4.5, kind: 'gate' });
  }
  for (const s of layout.streets) {
    if (s.kind !== 'main') continue;
    const mid = s.line[Math.floor(s.line.length / 2)];
    out.push({ x: mid[0], z: mid[1], radius: s.width * 0.4, kind: 'market' });
  }
  return out;
}

/** 门禁脚本用的几何函数出口（check:cities 直接加载本文件） */
export function nearestOnPolylineForCheck(x: number, z: number, line: XZ[]): number {
  return nearestOnPolyline(x, z, line).dist;
}
export { pointInPolygon as pointInPolygonForCheck, distToSegment as distToSegmentForCheck } from './geo';
