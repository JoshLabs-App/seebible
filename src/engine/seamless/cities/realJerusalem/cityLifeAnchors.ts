/**
 * 真实比例耶路撒冷的城中生活场景锚点（D-357 接 D-358，纯数据零 three 依赖，门禁直接加载）
 * - 场景模板来自 jerusalemCityLifeSpec.ts（只记相对锚点的排布）；这里按新城布局派生锚点：
 *   集市：主街两侧；城门议事 / 拴驴：城门内侧；孩童 / 院口 / 墙根 / 挑担：各街两侧；殿院场景：圣殿平台（所罗门期为殿院空地）内。
 * - 每个候选位置做空地检查：在外城墙内、不压内城墙、不占街（行人路线）、不压房、不压地标、不压城门驻足人群、不与别的场景重叠。
 * - 人物统一放大 REAL_CITY_LIFE_SCALE（新城人约 5.6 米 / 旧沙盘 3.6 单位）；y 由运行时按真实地形逐点贴。
 */

import type { RealJerusalemEra } from '../../../../data/jerusalem/realCityTypes';
import type { CityEraPhase } from '../livingCityTypes';
import {
  JERUSALEM_CITY_LIFE_TEMPLATES,
  LIFE_ROLE_HEIGHT,
  resolveCityLifeScene,
  type CityLifeKind,
  type CityLifeScene,
  type CityLifeSceneTemplate,
} from '../jerusalemCityLifeSpec';
import { deriveIdleSpots, REAL_JERUSALEM_FRAME, type CityLayout } from './cityLayout';
import { distToPolygonEdge, nearestOnPolyline, pointInPolygon, polygonBounds, toLocal, type XZ } from './geo';

/** 与 cityPeople.ts 的 PERSON_HEIGHT 一致（check:cities 核对） */
export const REAL_PERSON_HEIGHT = 6.6;
export const REAL_CITY_LIFE_SCALE = REAL_PERSON_HEIGHT / LIFE_ROLE_HEIGHT.man;

/** 新城时代：生活场景的服饰 / 器物分期：希律城用第二圣殿（新约）一套，其余用旧约一套 */
export function lifePhaseForRealEra(era: RealJerusalemEra): CityEraPhase {
  return era === 'herod' ? 'second_temple' : 'first_temple';
}

/** 只在某些新城时代出现的场景（利未人随约柜入殿 = 所罗门建殿） */
const REAL_ERA_ONLY: Partial<Record<CityLifeKind, RealJerusalemEra[]>> = { levite_music: ['solomon'] };

const TEMPLE_KINDS = new Set(['temple_court', 'temple_gate']);

/** 场景在世界里的朝向矩形（门禁复核用） */
export interface LifeRect {
  x: number;
  z: number;
  rotY: number;
  halfX: number;
  halfZ: number;
}

export interface PlacedCityLife {
  scene: CityLifeScene;
  rect: LifeRect;
}

/** 模板在局部坐标的外接盒（场地 + 自带摊位），已乘 scale */
function localBounds(t: CityLifeSceneTemplate, S: number): { cx: number; cz: number; hx: number; hz: number } {
  const pts: XZ[] = [];
  for (const [sx, sz] of [[-1, -1], [1, 1]]) pts.push([sx * t.area.halfX, sz * t.area.halfZ]);
  if (t.stall) {
    const c = Math.cos(t.stall.rotY);
    const s = Math.sin(t.stall.rotY);
    for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      const lx = sx * t.stall.w * 0.5;
      const lz = sz * t.stall.d * 0.5;
      pts.push([t.stall.at[0] + lx * c + lz * s, t.stall.at[1] - lx * s + lz * c]);
    }
  }
  const minX = Math.min(...pts.map((p) => p[0]));
  const maxX = Math.max(...pts.map((p) => p[0]));
  const minZ = Math.min(...pts.map((p) => p[1]));
  const maxZ = Math.max(...pts.map((p) => p[1]));
  return { cx: ((minX + maxX) / 2) * S, cz: ((minZ + maxZ) / 2) * S, hx: ((maxX - minX) / 2) * S, hz: ((maxZ - minZ) / 2) * S };
}

/** 朝向矩形内的采样点（含边，步长约 1.5 米） */
export function rectSamples(r: LifeRect, margin = 0): XZ[] {
  const c = Math.cos(r.rotY);
  const s = Math.sin(r.rotY);
  const hx = r.halfX + margin;
  const hz = r.halfZ + margin;
  const nx = Math.max(1, Math.ceil((hx * 2) / 1.5));
  const nz = Math.max(1, Math.ceil((hz * 2) / 1.5));
  const out: XZ[] = [];
  for (let i = 0; i <= nx; i++) {
    for (let k = 0; k <= nz; k++) {
      const lx = -hx + (hx * 2 * i) / nx;
      const lz = -hz + (hz * 2 * k) / nz;
      out.push([r.x + lx * c + lz * s, r.z - lx * s + lz * c]);
    }
  }
  return out;
}

export function pointInRect(x: number, z: number, r: LifeRect, margin = 0): boolean {
  const c = Math.cos(r.rotY);
  const s = Math.sin(r.rotY);
  const dx = x - r.x;
  const dz = z - r.z;
  // 世界坐标换到局部：lx = dx·c − dz·s，lz = dx·s + dz·c（resolve 的逆变换）
  const lx = dx * c - dz * s;
  const lz = dx * s + dz * c;
  return Math.abs(lx) <= r.halfX + margin && Math.abs(lz) <= r.halfZ + margin;
}

function houseHit(h: CityLayout['houses'][number], x: number, z: number, margin: number): boolean {
  const c = Math.cos(h.rotY);
  const s = Math.sin(h.rotY);
  const dx = x - h.x;
  const dz = z - h.z;
  return Math.abs(dx * c - dz * s) < h.w / 2 + margin && Math.abs(dx * s + dz * c) < h.d / 2 + margin;
}

/**
 * 新城空地判定（生活场景与干活的人共用）：在外城墙内、不压内城墙 / 街道 / 房屋 / 地标 / 城门驻足人群 / 已占矩形；
 * temple=true 时必须落在殿院范围内（希律期为圣殿平台），殿院平台本身不算障碍。
 */
export interface CityOccupancy {
  free: (r: LifeRect, temple: boolean, taken: readonly LifeRect[]) => boolean;
  idle: ReturnType<typeof deriveIdleSpots>;
  courtPoly: XZ[] | null;
  templeMon: CityLayout['monuments'][number] | undefined;
}

export function createCityOccupancy(layout: CityLayout): CityOccupancy {
  const idle = deriveIdleSpots(layout);
  const wallHalf = layout.plan.outerWall.thickness * 0.5;
  const innerHalf = layout.plan.innerWalls.map((w) => w.thickness * 0.5);

  // 房屋空间哈希（25 米一格）
  const CELL = 25;
  const hash = new Map<string, number[]>();
  layout.houses.forEach((h, i) => {
    const r = Math.max(h.w, h.d) * 0.75 + 1;
    for (let gx = Math.floor((h.x - r) / CELL); gx <= Math.floor((h.x + r) / CELL); gx++)
      for (let gz = Math.floor((h.z - r) / CELL); gz <= Math.floor((h.z + r) / CELL); gz++) {
        const k = `${gx},${gz}`;
        const list = hash.get(k);
        if (list) list.push(i);
        else hash.set(k, [i]);
      }
  });
  const nearHouse = (x: number, z: number) => (hash.get(`${Math.floor(x / CELL)},${Math.floor(z / CELL)}`) ?? []).some((i) => houseHit(layout.houses[i], x, z, 0.6));

  const monBounds = layout.monuments.map((m) => ({ m, b: polygonBounds(m.footprint) }));
  const templeMon = layout.monuments.find((m) => m.src.kind === 'temple_house');
  // 殿院范围：希律期 = 圣殿平台；所罗门 / 希西家 / 尼希米期 = plan 里的殿院 open 街区
  const containerMon = layout.monuments.find((m) => m.src.kind === 'temple_platform');
  const courtQuarter = layout.plan.quarters.find((q) => q.kind === 'open' && /court/.test(q.id));
  const courtPoly: XZ[] | null = containerMon?.footprint ?? (courtQuarter ? courtQuarter.polygon.map((q) => toLocal(REAL_JERUSALEM_FRAME, q)) : null);

  const free = (r: LifeRect, temple: boolean, taken: readonly LifeRect[]): boolean => {
    for (const [x, z] of rectSamples(r, 1)) {
      if (!pointInPolygon(x, z, layout.outer) || distToPolygonEdge(x, z, layout.outer) < wallHalf + 2.5) return false;
      for (let i = 0; i < layout.inner.length; i++) if (nearestOnPolyline(x, z, layout.inner[i]).dist < innerHalf[i] + 2) return false;
      for (const s of layout.streets) if (nearestOnPolyline(x, z, s.line).dist < s.width / 2 + 1.2) return false;
      if (nearHouse(x, z)) return false;
      if (temple && (!courtPoly || !pointInPolygon(x, z, courtPoly) || distToPolygonEdge(x, z, courtPoly) < 3)) return false;
      for (const { m, b } of monBounds) {
        if (temple && m === containerMon) continue;
        if (x < b.minX - 3 || x > b.maxX + 3 || z < b.minZ - 3 || z > b.maxZ + 3) continue;
        if (pointInPolygon(x, z, m.footprint) || distToPolygonEdge(x, z, m.footprint) < 2.5) return false;
      }
      for (const sp of idle) if (Math.hypot(sp.x - x, sp.z - z) < sp.radius + 2) return false;
      for (const p of taken) if (pointInRect(x, z, p, 1.5)) return false;
    }
    return true;
  };
  return { free, idle, courtPoly, templeMon };
}

export function deriveRealCityLife(layout: CityLayout, era: RealJerusalemEra, templeBuilt = true): PlacedCityLife[] {
  const S = REAL_CITY_LIFE_SCALE;
  const phase = lifePhaseForRealEra(era);
  const occ = createCityOccupancy(layout);
  const { idle, courtPoly, templeMon } = occ;
  const placed: PlacedCityLife[] = [];
  const takenRects: LifeRect[] = [];
  const free = (r: LifeRect, temple: boolean) => occ.free(r, temple, takenRects);

  /** 候选种子：[x, z, 局部 +z 朝向的弧度] */
  const streetSeeds = (kinds: string[], fracs: number[], hz: number): Array<[number, number, number]> => {
    const out: Array<[number, number, number]> = [];
    for (const s of layout.streets) {
      if (!kinds.includes(s.kind)) continue;
      const total = s.line.reduce((a, p, i) => (i ? a + Math.hypot(p[0] - s.line[i - 1][0], p[1] - s.line[i - 1][1]) : 0), 0);
      for (const f of fracs) {
        let d = total * f;
        for (let i = 1; i < s.line.length; i++) {
          const [ax, az] = s.line[i - 1];
          const [bx, bz] = s.line[i];
          const L = Math.hypot(bx - ax, bz - az) || 1;
          if (d > L) {
            d -= L;
            continue;
          }
          const px = ax + ((bx - ax) * d) / L;
          const pz = az + ((bz - az) * d) / L;
          const nx = -(bz - az) / L;
          const nz = (bx - ax) / L;
          for (const side of [1, -1]) {
            const off = s.width / 2 + hz + 2;
            out.push([px + nx * side * off, pz + nz * side * off, Math.atan2(-nx * side, -nz * side)]);
          }
          break;
        }
      }
    }
    return out;
  };

  const templeTarget = (id: string): XZ | null => {
    if (!templeMon) return null;
    const stoa = layout.monuments.find((m) => m.src.kind === 'colonnade' && /royal/.test(m.src.id));
    const altar = layout.monuments.find((m) => m.src.kind === 'altar');
    if ((id === 'life_money_changers' || id === 'life_dove_buyers') && stoa) return [stoa.x, stoa.z - 30];
    if (id === 'life_levite_music' && altar) return [altar.x + 22, altar.z + 14];
    return [templeMon.x + 75, templeMon.z + 10];
  };

  const ordered = [...JERUSALEM_CITY_LIFE_TEMPLATES].sort((a, b) => Number(TEMPLE_KINDS.has(b.anchor.kind)) - Number(TEMPLE_KINDS.has(a.anchor.kind)));
  const maxCopiesFor = (t: CityLifeSceneTemplate, temple: boolean): number => {
    if (temple) return 1;
    if (era === 'nehemiah') return 2;
    if (era === 'solomon') return t.kind === 'gate_elders' ? 2 : 3;
    return t.kind === 'gate_elders' ? 3 : 4;
  };
  let rot = 0;
  for (const t of ordered) {
    if (!t.eraPhases.includes(phase)) continue;
    const only = REAL_ERA_ONLY[t.kind];
    if (only && !only.includes(era)) continue;
    const temple = TEMPLE_KINDS.has(t.anchor.kind);
    if (temple && (!templeBuilt || !templeMon || !courtPoly)) continue;
    const lb = localBounds(t, S);
    const copies = maxCopiesFor(t, temple);
    for (let copyIdx = 0; copyIdx < copies; copyIdx++) {
      let seeds: Array<[number, number, number]> = [];
      if (temple) {
        const tg = templeTarget(t.id);
        const b = polygonBounds(courtPoly!);
        const grid: Array<[number, number, number]> = [];
        for (let x = b.minX; x <= b.maxX; x += 6) for (let z = b.minZ; z <= b.maxZ; z += 6) if (pointInPolygon(x, z, courtPoly!)) grid.push([x, z, 0]);
        seeds = grid.sort((p, q) => Math.hypot(p[0] - tg![0], p[1] - tg![1]) - Math.hypot(q[0] - tg![0], q[1] - tg![1])).slice(0, 160);
      } else if (t.anchor.kind === 'gate_inner') {
        const gates = idle.filter((s) => s.kind === 'gate');
        const shift = gates.length > 0 ? copyIdx % gates.length : 0;
        const rotatedGates = [...gates.slice(shift), ...gates.slice(0, shift)];
        for (const g of rotatedGates) {
          const gate = layout.gates.reduce((a, q) => (Math.hypot(q.x - g.x, q.z - g.z) < Math.hypot(a.x - g.x, a.z - g.z) ? q : a));
          const ux = g.x - gate.x;
          const uz = g.z - gate.z;
          const l = Math.hypot(ux, uz) || 1;
          for (const k of [1, 1.6, 2.4]) seeds.push([g.x + (ux / l) * (g.radius + lb.hz + 4) * k, g.z + (uz / l) * (g.radius + lb.hz + 4) * k, Math.atan2(-ux / l, -uz / l)]);
        }
      } else if (t.anchor.kind === 'market_stall') {
        const baseFr = [0.16, 0.28, 0.4, 0.52, 0.64, 0.76, 0.88];
        const fr = [...baseFr.slice(copyIdx % baseFr.length), ...baseFr.slice(0, copyIdx % baseFr.length)];
        seeds = streetSeeds(['main', 'lane'], fr, lb.hz);
      } else {
        const fr = [0.12, 0.25, 0.38, 0.5, 0.63, 0.76, 0.89].map((f) => (f + rot * 0.11 + copyIdx * 0.17) % 1);
        seeds = streetSeeds(['lane', 'main', 'road'], fr, lb.hz);
        rot++;
      }
      let done: PlacedCityLife | null = null;
      for (const [sx, sz, face] of seeds) {
        for (const radius of temple ? [0, 3] : [0, 3, 6, 10, 15, 21]) {
          for (let k = 0; k < (radius ? 8 : 1); k++) {
            const a = (k / 8) * Math.PI * 2;
            const rotY = temple ? 0 : face;
            const cx = sx + Math.cos(a) * radius;
            const cz = sz + Math.sin(a) * radius;
            const rect: LifeRect = { x: cx, z: cz, rotY, halfX: lb.hx, halfZ: lb.hz };
            if (!free(rect, temple)) continue;
            // 矩形中心 = 锚点 + R·(cx, cz)：反推锚点
            const c = Math.cos(rotY);
            const s = Math.sin(rotY);
            const ax = cx - (lb.cx * c + lb.cz * s);
            const az = cz - (-lb.cx * s + lb.cz * c);
            const scene = resolveCityLifeScene(t, { kind: t.anchor.kind, x: ax, y: 0, z: az, rotY }, S);
            if (copyIdx > 0) scene.id = `${scene.id}_${copyIdx}`;
            done = { scene, rect };
            break;
          }
          if (done) break;
        }
        if (done) break;
      }
      if (!done) break;
      placed.push(done);
      takenRects.push(done.rect);
    }
  }
  return placed;
}
