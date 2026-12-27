/**
 * 真实比例耶路撒冷「干活的人」选址（D-349 工作点接 D-358 新城，纯数据零 three 依赖，门禁直接加载）
 * - 模板来自 jerusalemWorkSitesSpec.ts（旧沙盘坐标，人高 WORK_SPRITE_HEIGHT）；这里整组平移到新城空地，不旋转
 *   （道具排布按轴向写死），人物按 REAL_WORK_SCALE 放大到新城人高。
 * - 目标方位沿用模板在旧城里的方位（南城窑匠仍在南、东门禾场仍在东）；西罗亚池打水优先贴西罗亚池。
 * - 空地判定与城中生活场景共用 createCityOccupancy，并避开已放好的生活场景。
 */

import type { RealJerusalemEra } from '../../../../data/jerusalem/realCityTypes';
import type { CityWaypoint } from '../livingCityTypes';
import { JERUSALEM_WORK_SITES, WORK_SPRITE_HEIGHT, type WorkSiteSpec } from '../jerusalemWorkSitesSpec';
import { createCityOccupancy, lifePhaseForRealEra, REAL_PERSON_HEIGHT, type LifeRect } from './cityLifeAnchors';
import type { CityLayout } from './cityLayout';
import { pointInPolygon, polygonBounds } from './geo';

export const REAL_WORK_SCALE = REAL_PERSON_HEIGHT / WORK_SPRITE_HEIGHT;

export interface PlacedWorkSite {
  /** 平移后的工作点（坐标仍是模板单位：世界米 = 模板单位 × REAL_WORK_SCALE） */
  spec: WorkSiteSpec;
  /** 世界米的占地矩形（含走动的人与道具，rotY 恒为 0） */
  rect: LifeRect;
}

/** 模板外接盒（占地 + 站定工人 + 走动折线），模板单位 */
export function workSiteBounds(s: WorkSiteSpec): { minX: number; maxX: number; minZ: number; maxZ: number } {
  const xs = [s.footprint.minX, s.footprint.maxX, ...s.workers.map((w) => w.at[0])];
  const zs = [s.footprint.minZ, s.footprint.maxZ, ...s.workers.map((w) => w.at[1])];
  for (const wk of s.walkers ?? []) for (const p of wk.waypoints) (xs.push(p[0]), zs.push(p[2]));
  return { minX: Math.min(...xs) - 0.6, maxX: Math.max(...xs) + 0.6, minZ: Math.min(...zs) - 0.6, maxZ: Math.max(...zs) + 0.6 };
}

function shiftSite(s: WorkSiteSpec, dx: number, dz: number, suffix: string): WorkSiteSpec {
  const mv = (p: [number, number]): [number, number] => [p[0] + dx, p[1] + dz];
  const fp = s.footprint;
  return {
    ...s,
    id: `${s.id}${suffix}`,
    pos: [s.pos[0] + dx, s.pos[1], s.pos[2] + dz],
    footprint: { ...fp, minX: fp.minX + dx, maxX: fp.maxX + dx, minZ: fp.minZ + dz, maxZ: fp.maxZ + dz },
    workers: s.workers.map((w) => ({ ...w, at: mv(w.at), faceTo: mv(w.faceTo) })),
    walkers: s.walkers?.map((wk) => ({ ...wk, waypoints: wk.waypoints.map((p): CityWaypoint => [p[0] + dx, p[1], p[2] + dz]) })),
  };
}

/** 每种工作在一个时代最多几处（城越大越多） */
function copiesFor(era: RealJerusalemEra): number {
  return era === 'herod' ? 2 : era === 'hezekiah' ? 2 : 1;
}

export function deriveRealWorkSites(layout: CityLayout, era: RealJerusalemEra, taken: readonly LifeRect[] = []): PlacedWorkSite[] {
  const S = REAL_WORK_SCALE;
  const phase = lifePhaseForRealEra(era);
  const occ = createCityOccupancy(layout);
  const rects: LifeRect[] = [...taken];
  const out: PlacedWorkSite[] = [];

  const ob = polygonBounds(layout.outer);
  const cx = (ob.minX + ob.maxX) / 2;
  const cz = (ob.minZ + ob.maxZ) / 2;
  const rx = (ob.maxX - ob.minX) / 2;
  const rz = (ob.maxZ - ob.minZ) / 2;
  // 城内候选点（10 米一格）
  const grid: Array<[number, number]> = [];
  for (let x = ob.minX; x <= ob.maxX; x += 10) for (let z = ob.minZ; z <= ob.maxZ; z += 10) if (pointInPolygon(x, z, layout.outer)) grid.push([x, z]);
  const pool = layout.monuments.find((m) => m.src.kind === 'pool' && /siloam|shelah/i.test(m.src.id));

  const copies = copiesFor(era);
  for (const tpl of JERUSALEM_WORK_SITES) {
    if (!tpl.eraPhases.includes(phase)) continue;
    const b = workSiteBounds(tpl);
    const lcx = (b.minX + b.maxX) / 2;
    const lcz = (b.minZ + b.maxZ) / 2;
    const hx = ((b.maxX - b.minX) / 2) * S;
    const hz = ((b.maxZ - b.minZ) / 2) * S;
    // 旧沙盘中心约在 (0, 0)、半径约 32：按模板方位推到新城对应方位（0.62 倍半径处）
    const len = Math.hypot(tpl.pos[0], tpl.pos[2]) || 1;
    const target: [number, number] =
      pool && tpl.id.includes('siloam') ? [pool.x, pool.z] : [cx + (tpl.pos[0] / len) * rx * 0.62, cz + (tpl.pos[2] / len) * rz * 0.62];
    const seeds = [...grid].sort((p, q) => Math.hypot(p[0] - target[0], p[1] - target[1]) - Math.hypot(q[0] - target[0], q[1] - target[1])).slice(0, 220);
    for (let copy = 0; copy < copies; copy++) {
      let done: PlacedWorkSite | null = null;
      for (const [sx, sz] of seeds) {
        for (const r of [0, 4]) {
          for (let k = 0; k < (r ? 6 : 1); k++) {
            const a = (k / 6) * Math.PI * 2;
            const rect: LifeRect = { x: sx + Math.cos(a) * r, z: sz + Math.sin(a) * r, rotY: 0, halfX: hx, halfZ: hz };
            if (!occ.free(rect, false, rects)) continue;
            // 外接盒中心对准 rect 中心：模板单位平移量
            const spec = shiftSite(tpl, rect.x / S - lcx, rect.z / S - lcz, copy ? `_${copy}` : '');
            done = { spec, rect };
            break;
          }
          if (done) break;
        }
        if (done) break;
      }
      if (!done) break;
      out.push(done);
      rects.push(done.rect);
    }
  }
  return out;
}
