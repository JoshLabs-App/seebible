/**
 * 真实比例耶路撒冷城外农田带构建（D-350）：选址见 farmBeltPlan.ts，外观与劳作见 farmFields.ts；
 * 整组按 FARM_UNIT 放大，贴地用 TerrainGrid.heightAt。
 */
import type { RealJerusalemEra } from '../../../../data/jerusalem/realCityTypes';
import type { AnchorBuildContext } from '../../typesAndTargets';
import type { CityLayout } from './cityLayout';
import { buildFarmFields, type FarmFieldsHandle } from './farmFields';
import { FARM_UNIT, planFarmBelt } from './farmBeltPlan';
import type { TerrainGrid } from './terrainGrid';

export interface FarmBeltHandle {
  handle: FarmFieldsHandle;
  count: number;
  resnap: (grid: TerrainGrid) => void;
}

export function buildRealFarmBelt(ctx: AnchorBuildContext, layout: CityLayout, era: RealJerusalemEra): FarmBeltHandle {
  const specs = planFarmBelt(layout, era).map((s) => ({ ...s, x: s.x / FARM_UNIT, z: s.z / FARM_UNIT, w: s.w / FARM_UNIT, d: s.d / FARM_UNIT }));
  const handle = buildFarmFields(ctx, specs, `real-jlm-farms-${era}`);
  handle.group.scale.setScalar(FARM_UNIT);
  return {
    handle,
    count: specs.length,
    resnap: (grid) => handle.resnapTerrain((x, z) => grid.heightAt(x * FARM_UNIT, z * FARM_UNIT) / FARM_UNIT),
  };
}
