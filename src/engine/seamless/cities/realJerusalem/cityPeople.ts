/**
 * 真实比例城的人物（D-355 / D-358 路线，D-356 行为）：路线全从 plan 的街道派生（沿街往返，按街宽左右错开），
 * 城门 / 主街中段给驻足人群。人物身高约 5.6 米（真人放大 3 倍，AoE2 惯例）。
 * 渲染与行为统一走 cities/crowdRuntime.ts（每张图集 1 个 InstancedMesh + 全员 1 张脚底阴影）：
 * 男/女/老人/牧人（希律城加罗马服饰、渔夫工匠）混编、衣服轻染、约 10% 孩子、结伴走走停停、有人来回走，
 * 驻足点的人围成一圈面朝圈心像在说话，城门两名卫兵面朝外。全部确定性，不用 Math.random。
 */
import * as THREE from 'three';
import type { RealJerusalemEra } from '../../../../data/jerusalem/realCityTypes';
import type { AnchorBuildContext } from '../../typesAndTargets';
import type { CrowdMotionLodFrame } from '../../crowdMotionLod';
import { buildCrowdSystem } from '../crowdRuntime';
import type { CityLayout } from './cityLayout';
import { planCityPeople } from './cityPeoplePlan';
import type { TerrainGrid } from './terrainGrid';

export { PERSON_HEIGHT } from './cityPeoplePlan';

export interface CityPeopleHandle {
  group: THREE.Group;
  update: (
    t: number,
    bearingRad: number,
    grid: TerrainGrid,
    topAt: (x: number, z: number) => number | null,
    lod?: CrowdMotionLodFrame,
  ) => void;
  count: number;
}

export function buildCityPeople(ctx: AnchorBuildContext, layout: CityLayout, era: RealJerusalemEra): CityPeopleHandle {
  const group = new THREE.Group();
  group.name = `real-jlm-people-${era}`;
  const specs = planCityPeople(layout, era);
  const system = buildCrowdSystem(ctx, group, specs, ctx.shadowTex);
  const update: CityPeopleHandle['update'] = (t, bearingRad, grid, topAt, lod) => {
    system.update(t, bearingRad, 18, undefined, (x, z) => topAt(x, z) ?? grid.heightAt(x, z), lod);
  };
  return { group, update, count: system.count };
}
